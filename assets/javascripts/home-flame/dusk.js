// Dusk: two broad sheets of light that cross the dark at a slant. Each goes through the colors of a late
// sky, from rust and gold on one side to pale blue and deep teal on the other. scene.js draws it. For p, at
// and T see flame.js.

export const parts = ["room", "rust", "gold", "cream", "sky", "teal", "deep"];
// The room is the panel's own color, from _themes.scss.
export const colors = { rust: "#8a3608", gold: "#e9a93f", cream: "#fbeec2", sky: "#93b7c0", teal: "#41707e", deep: "#0c2f40" };
export const pace = 1.5;
export const least = 312, leastOnPhone = 220;
export const rest = (t) => [-0.10 + 0.34 * Math.sin(t * 0.13), 0.46 + 0.08 * Math.sin(t * 0.19 + 1)];
export const reach = [0.16, 0.90];
export const rise = 0.14, slender = false;

export const helpers = `
float bell(float x, float wide) { x /= wide; return exp(-x * x); }
// Light on light: it adds up, and never past white.
vec3 shine(vec3 under, vec3 color, float much) { return 1.0 - (1.0 - under) * (1.0 - color * clamp(much, 0.0, 1.0)); }
`;

export const paint = `
	float left = smoothstep(0.95, -0.85, p.x), right = 1.0 - left;
	float pull = exp(-pow((p.x - at.x) / 0.62, 2.0)) * (0.30 + 0.25 * uPress);
	float flare = 0.0;
	for (int i = 0; i < 3; i++) {
		vec2 away = (p - uFlares[i].xy) * vec2(1.0, 2.0 * tall / uSize.x) / (uFlares[i].w * 1.2);
		flare += uFlares[i].z * exp(-dot(away, away));
	}

	// The first comes up from the left and thins out to the right.
	float line = 0.40 - 0.21 * p.x + 0.045 * sin(p.x * 2.4 + T * 0.19) + 0.11 * soft(vec2(p.x * 0.9 + 2.0, T * 0.11));
	line = mix(line, at.y, pull);
	float d = (p.y - line) / (mix(0.115, 0.225, left) * (1.0 + 0.25 * flare));
	vec3 c = uRoom;
	c = shine(c, uRust, 0.44 * bell(d + 1.65, 0.95) * smoothstep(1.2, -0.3, p.x + 0.5 * soft(p * 1.3 + 4.0)));
	c = shine(c, uDeep, 0.80 * bell(d - 1.25, 0.80) * smoothstep(0.55, -0.7, p.x));
	c = shine(c, uTeal, 0.78 * bell(d - 0.72, 0.58) * smoothstep(0.65, -0.55, p.x));
	c = shine(c, uSky, 0.72 * bell(d - 0.12, 0.60) * smoothstep(-1.1, 0.05, p.x) * smoothstep(1.25, -0.05, p.x));
	c = shine(c, uGold, 0.80 * bell(d + 0.10, 0.62) * left * left);
	c = shine(c, uCream, 0.62 * bell(d + 0.18, 0.46) * smoothstep(0.75, -0.8, p.x));

	// The second bows up from the lower left corner, with its colors the other way round.
	float bow = 1.02 - 0.20 * (p.x + 1.0) + 0.05 * p.x * p.x + 0.035 * sin(p.x * 1.9 - T * 0.16) + 0.08 * soft(vec2(p.x * 0.8 - 3.0, T * 0.09 + 7.0));
	bow = mix(bow, at.y + 0.30, 0.45 * pull);
	float e = (p.y - bow) / (mix(0.130, 0.120, right) * (1.0 + 0.25 * flare));
	c = shine(c, uDeep, 0.80 * bell(e + 1.70, 0.75) * smoothstep(-0.9, 0.6, p.x));
	c = shine(c, uSky, 0.58 * bell(e + 1.10, 0.80) * smoothstep(-0.7, 0.7, p.x));
	c = shine(c, uCream, 0.88 * bell(e + 0.16, 0.78) * smoothstep(-0.75, 0.45, p.x));
	c = shine(c, uGold, 0.85 * bell(e - 0.65, 0.62) * smoothstep(-0.95, 0.35, p.x));
	c = shine(c, uRust, 0.90 * bell(e - 1.10, 1.05));
	c = shine(c, uRust, 0.75 * bell(length((p - vec2(-1.02, 1.04)) * vec2(1.0, 2.2)), 0.62)); // and embers in the corner
	c = shine(c, uGold, 0.22 * flare);

	// Dark under the words, and where the year is.
	vec2 raw = vec2(vUv.x, 1.0 - vUv.y) * uSize, year = (uSize - raw) / vec2(190.0, 92.0);
	c = mix(uRoom, c, smoothstep(-0.04, 0.30, p.y + 0.07 * p.x + 0.12 * soft(vec2(p.x * 1.1, T * 0.08 + 3.0))) * (1.0 - 0.96 * smoothstep(1.25, 0.45, length(year))));
`;
