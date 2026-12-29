// The flame: heat that comes from the lower left, with a halo of smoke around it, in an empty room.
// scene.js draws it. Its colors are those of the page's theme (--flame-… in _themes.scss).
//
// In the shader p is a place, x from -1 to 1 across the panel (or further, where the flame is drawn more
// slender) and y from 0 where it begins to 1 at the bottom. at is where the light is led to, in the same
// terms, and T is the time. heat is 0 where it begins, 1 where it is hottest, and below 0 in the dark. The
// colors follow it. puff is smoke by itself, and veil lets the dark through: 1 is none of it. uFlares are
// what taps leave: where, how strong, how wide. uShown goes from 0, an empty room, to 1 as the page lands.

export const parts = ["room", "smoke", "haze", "hot", "gold", "white"];
export const pace = 1.87; // how fast its time goes by. A sway takes 16 seconds
// px. With less room it is drawn as tall as this and its foot is cut off, not squashed. On a phone it stays
// slender, so it can be smaller.
export const least = 312, leastOnPhone = 220;
// Where the light wanders when nobody leads it, and how high it may go.
export const rest = (t) => [-0.34 + 0.16 * Math.sin(t * 0.17), 0.42 + 0.10 * Math.sin(t * 0.23 + 2)];
export const reach = [0.14, 0.92];

export const helpers = `
// The lower of two, without a crease where they meet.
float low(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
`;

// Sets c, the color of a place.
export const paint = `
	float heat, puff;
	// One tall flame against the left side, with a foot that spreads along the bottom.
	float lick = 0.16 * soft(vec2(p.x * 0.8 + 3.0, p.y * 2.1 + T * 0.16)) + 0.05 * sin(p.y * 6.0 + T * 0.55);
	float lean = exp(-pow((p.y - at.y) / 0.26, 2.0)) * (0.52 + 0.26 * uPress);
	float side = -0.36 + 0.10 * sin(T * 0.21) + lick + 0.98 * pow(smoothstep(0.58, 1.06, p.y), 1.4) - 0.30 * smoothstep(0.34, 0.0, p.y);
	side = mix(side, max(side, at.x + 0.10), lean);
	float crest = 0.07 + 0.03 * sin(T * 0.33) + 0.34 * pow(abs(p.x + 0.52), 1.7) + 0.14 * soft(vec2(p.x * 1.6, T * 0.13));
	float a = (side + 0.12 - p.x) / 1.22, b = (p.y - crest + 0.05) / 0.86;
	heat = low(a, b, 0.30) * 1.12 + 0.50 * exp(-pow((p.x + 1.04) / 0.24, 2.0)) * smoothstep(0.42, 0.92, p.y); // hottest in the corner
	heat = low(heat, (p.y - crest) * 2.1 - 0.42, 0.42); // and cooling slowly on the way up, so that its top has no edge
	vec2 loose = (p - vec2(side + 0.62 + 0.08 * sin(T * 0.31), 0.70 + 0.04 * sin(T * 0.24))) / vec2(0.42, 0.13);
	puff = 0.80 * exp(-dot(loose, loose)); // a puff of smoke that has come away
	vec2 raw = vec2(vUv.x, 1.0 - vUv.y) * uSize, year = (uSize - raw) / vec2(210.0, 130.0);
	// Where it is tapped it flares up, in the dark as well as in the fire.
	for (int i = 0; i < 3; i++) {
		vec2 away = (p - uFlares[i].xy) * vec2(1.0, 2.0 * uSlim * tall / uSize.x) / uFlares[i].w;
		heat += uFlares[i].z * exp(-dot(away, away)) * (0.34 + 0.55 * max(0.30 - heat, 0.0)) * smoothstep(0.4, 1.2, length(year)) * smoothstep(-4.0, 60.0, raw.y - uEnd);
	}
	// None of it reaches up into the words, or down to the year.
	heat -= 1.5 * smoothstep(0.27, -0.05, p.y) + 1.4 * exp(-dot(year, year));
	// As the page lands it catches in the corner and climbs from there.
	heat -= (1.0 - uShown) * (2.4 + 1.2 * max(1.0 - p.y, 0.0));
	puff *= smoothstep(0.6, 1.0, uShown);
	float near = smoothstep(0.80, 0.35, length(year)), veil = 1.0 - 0.82 * smoothstep(0.0, 0.35, heat) * near; // and where it is pushed there it is dimmed
	puff *= 1.0 - 0.7 * near * smoothstep(8.0, 40.0, distance(px, raw)); // the smoke as well

	// The halo is not the same all around: it gathers in places, as smoke does.
	float drift = 0.55 + 1.35 * soft(p * vec2(1.1, 1.7) + vec2(4.0, -T * 0.05));
	vec3 c = mix(uRoom, uSmoke, max(clamp(drift, 0.06, 1.0) * smoothstep(-0.66, 0.06, heat), puff));
	c = mix(c, uHaze, 0.62 * smoothstep(-0.20, 0.20, heat));
	c = mix(c, uHot, smoothstep(-0.10, 0.50, heat));
	c = mix(c, uGold, smoothstep(0.34, 0.92, heat));
	c = mix(c, uWhite, smoothstep(0.80, 1.30, heat));
	c = mix(uRoom, c, veil);
`;
