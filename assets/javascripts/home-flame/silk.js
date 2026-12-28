// Silk: a ribbon of pale mauve that folds over itself in the dark, a thin rose fold under it, and a little
// teal in the air between. scene.js draws it. For p, at and T see flame.js.

export const parts = ["room", "pale", "mauve", "rose", "teal"];
// The room is the panel's own color, from _themes.scss.
export const colors = { pale: "#bfb6be", mauve: "#908790", rose: "#6b494e", teal: "#1e373e" };
export const pace = 1.5;
export const least = 312, leastOnPhone = 220;
export const rest = (t) => [0.10 + 0.30 * Math.sin(t * 0.14), 0.44 + 0.08 * Math.sin(t * 0.21 + 1)];
export const reach = [0.16, 0.90];
export const rise = 0, slender = false;

export const helpers = `
float bell(float x, float wide) { x /= wide; return exp(-x * x); }
vec3 shine(vec3 under, vec3 color, float much) { return 1.0 - (1.0 - under) * (1.0 - color * clamp(much, 0.0, 1.0)); }
// Across a fold: it falls off slowly on the side the light comes from, and quickly on the other.
float fold(float x, float slow, float quick) { return bell(x, x < 0.0 ? slow : quick); }
`;

export const paint = `
	float span = uSize.x * 0.5 / tall; // half the panel's width, as a share of the height
	float right = smoothstep(-1.0, 1.0, p.x);
	float pull = exp(-pow((p.x - at.x) / 0.55, 2.0)) * (0.26 + 0.25 * uPress);
	float flare = 0.0;
	for (int i = 0; i < 3; i++) {
		vec2 away = (p - uFlares[i].xy) * vec2(1.0, 2.0 * tall / uSize.x) / (uFlares[i].w * 1.3);
		flare += uFlares[i].z * exp(-dot(away, away));
	}

	// The ribbon comes in wide from the left, sags, and leaves thin at the upper right.
	float line = 0.25 + 0.13 * bell(p.x - 0.22, 0.62) - 0.15 * smoothstep(0.35, 1.25, p.x) + 0.03 * sin(p.x * 2.1 + T * 0.20) + 0.09 * soft(vec2(p.x * 0.8 + 1.0, T * 0.12));
	line = mix(line, at.y, pull);
	float d = (p.y - line) / mix(0.130, 0.040, right);
	float ribbon = fold(d, 1.30, 0.95) * mix(1.0, 0.58, right);

	// The one under it leaves it at the right and falls to the lower left.
	float fall = -0.52 + 1.75 * exp(-(p.y - 0.20) / 0.25) + 0.05 * sin(p.y * 3.0 - T * 0.18) + 0.16 * soft(vec2(p.y * 1.3 - 4.0, T * 0.10));
	fall += (at.x - fall) * bell(p.y - at.y, 0.30) * (0.16 + 0.2 * uPress);
	float steep = 1.75 / 0.25 * exp(-(p.y - 0.20) / 0.25) * span;
	float f = (p.x - fall) * span / sqrt(1.0 + steep * steep);
	float under = smoothstep(line + 0.02, line + 0.16, p.y); // it comes out from beneath the first
	float rose = fold(-f / mix(0.032, 0.072, smoothstep(0.3, 1.0, p.y)), 1.0, 1.2) * under;
	float third = fold(-(f + 0.20 + 0.03 * sin(T * 0.15)) / 0.075, 1.3, 0.9) * under * smoothstep(0.34, 0.75, p.y);

	vec3 c = uRoom;
	c = shine(c, uTeal, 0.55 * bell(p.x - 0.35, 0.75) * bell(p.y - line + 0.20, 0.17)); // the air above
	c = shine(c, uTeal, 0.85 * bell(d, 2.1) * (1.0 - 0.45 * right));
	c = shine(c, uTeal, 0.80 * under * bell(f + 0.06, 0.17));
	c = shine(c, uMauve, 0.34 * third);
	c = shine(c, uRose, 0.88 * rose);
	c = mix(c, uRoom, 0.55 * bell(d - 1.75, 0.75) * smoothstep(-0.9, 0.0, p.x)); // the shadow of the first
	c = shine(c, uMauve, 0.80 * ribbon);
	c = shine(c, uPale, 0.32 * fold(d + 0.15, 0.68, 0.55) * (1.0 - 0.55 * right));
	c = shine(c, uRose, 0.30 * bell(d - 0.95, 0.45) * right);
	c = shine(c, uPale, 0.20 * flare + 0.35 * flare * (ribbon + rose));

	// Dark under the words, and where the year is.
	vec2 raw = vec2(vUv.x, 1.0 - vUv.y) * uSize, year = (uSize - raw) / vec2(190.0, 110.0);
	c = mix(uRoom, c, smoothstep(-0.02, 0.20, p.y) * (1.0 - 0.9 * smoothstep(1.2, 0.4, length(year))));
`;
