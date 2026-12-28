// A light far out of focus over a dark horizon: cool on the side of the dark above it, and warm on
// the side of the ground below.
//
// Every movement answers three questions for a place in the panel. ground: how far down into the
// warm ground it is, 0 to 1. far: how far from the light, 1 at its edge. warm: 0 on the cool side
// of the light, 1 on the warm one. The colors follow from these.

// p: a place, x from -1 to 1 across the panel, y from 0 under the words to 1 at the bottom.
// at: where the light is led to, in the same terms. T: the time.
const moves = {
	halo: {
		name: "Halo",
		move: `
	// One long light over a horizon that sags beneath it.
	vec2 c = at, r = vec2(0.61 + 0.05 * sin(T * 0.31), 0.150 + 0.018 * sin(T * 0.43 + 1.0)) * (1.0 + 0.22 * uPress);
	vec2 q = (p - c) / r;
	q.y += 0.10 * sin(p.x * 2.2 + T * 0.37);
	far = pow(pow(abs(q.x), 2.5) + pow(abs(q.y), 2.5), 0.4);
	warm = smoothstep(-0.55, 0.75, q.y + 0.25 * abs(q.x));
	ground = smoothstep(0.02, 0.66, p.y - c.y - 0.20 + 0.20 * (p.x - c.x) * (p.x - c.x) + 0.02 * sin(p.x * 3.0 - T * 0.3));`,
	},
	tide: {
		name: "Tide",
		move: `
	// Bands of light that roll in, one behind the other.
	float wave = 0.10 * sin(p.x * 1.7 + T * 0.42) + 0.055 * sin(p.x * 3.4 - T * 0.31 + 1.3), y = p.y + wave * (0.4 + p.y) + 0.10 * soft(vec2(p.x * 0.9, p.y * 1.6 - T * 0.05));
	float lift = 0.16 * exp(-pow((p.x - at.x) * 1.5, 2.0)) * (1.0 + uPress);
	y += lift * smoothstep(0.0, 0.4, p.y);
	float roll = y * 1.75 - T * 0.055, n = fract(roll), band = abs(n - 0.42);
	far = band / 0.165 + 0.9 * smoothstep(0.30, 0.0, p.y);
	warm = smoothstep(0.30, 0.56, n) * smoothstep(1.0, 0.90, n);
	ground = smoothstep(0.16, 1.0, p.y - 0.17 * sin(6.2831853 * (n + 0.08)));`,
	},
	echo: {
		name: "Echo",
		move: `
	// Rings that open from the light, each wider and fainter than the last.
	vec2 q = (p - at) * vec2(0.62, 1.25);
	float d = length(q) + 0.05 * soft(p * 1.6 + T * 0.05), n = fract(d * 1.85 - T * 0.075 - 0.5 * uPress);
	float ring = sqrt((n - 0.5) * (n - 0.5) + 0.010) / 0.27 + 0.12 + d * 1.25 + 2.4 * smoothstep(0.30, 0.16, d) + 1.9 * smoothstep(0.46, 0.06, p.y);
	float core = d / 0.150, k = clamp(0.5 + 0.5 * (ring - core) / 0.5, 0.0, 1.0);
	far = mix(ring, core, k) - 0.25 * k * (1.0 - k);
	warm = smoothstep(-0.10, 0.22, q.y + 0.05 * sin(6.2831853 * n));
	ground = smoothstep(0.10, 0.92, p.y - 0.12 + 0.10 * p.x * p.x);`,
	},
	aurora: {
		name: "Aurora",
		move: `
	// Curtains of light. They hang, sway, and part for the pointer.
	float part = (p.x - at.x), x = p.x + 0.34 * part * exp(-part * part * 5.0) * (1.0 + 1.4 * uPress) * -1.0 + 0.22 * soft(vec2(p.y * 1.3, T * 0.09)) + 0.10 * sin(p.y * 3.0 - T * 0.4);
	float slant = x + 0.22 * p.y, fold = 0.5 + 0.30 * sin(slant * 5.6 + 1.6 * soft(vec2(x * 1.1, T * 0.07)) + T * 0.14) + 0.20 * sin(slant * 11.0 - 1.4 * soft(vec2(x * 1.7 + 4.0, T * 0.06)) - T * 0.10);
	float hem = 0.66 + 0.10 * sin(x * 2.1 + T * 0.23) + 0.035 * sin(x * 4.4 - T * 0.3);
	float up = (hem - p.y) / 0.46;
	far = mix(1.52, 0.18, smoothstep(0.02, 0.95, fold)) + 1.5 * smoothstep(0.30, 1.12, up + 0.25 * (0.5 - fold)) + 2.3 * smoothstep(0.12, -0.40, up);
	warm = smoothstep(0.52, -0.12, up);
	ground = smoothstep(-0.06, 0.56, p.y - hem + 0.05);`,
	},
	orbs: {
		name: "Orbs",
		move: `
	// Lights that drift, and run together where they meet. One of them is yours.
	float sum = 0.0, low = 0.0;
	for (int i = 0; i < 5; i++) {
		float k = float(i);
		vec2 c = i == 0 ? vec2(at.x, max(at.y, 0.40)) : vec2(0.72 * sin(T * (0.13 + 0.025 * k) + k * 2.4), 0.60 + 0.20 * cos(T * (0.11 + 0.02 * k) + k * 1.7));
		float r = (i == 0 ? 0.180 + 0.08 * uPress : 0.092 + 0.035 * sin(k * 3.1)), near = r * r / (dot((p - c) * vec2(0.62, 1.0), (p - c) * vec2(0.62, 1.0)) + 0.0012);
		sum += near; low += near * (p.y - c.y) / r;
	}
	far = 1.0 / sqrt(sum);
	warm = smoothstep(-0.75, 0.85, low / sum);
	ground = smoothstep(0.10, 0.95, p.y - 0.16 + 0.05 * sin(p.x * 2.0 + T * 0.2));`,
	},
};

// void: the dark above. deep, cool: the cool side of the light. light. cream, ember, shade: its warm
// side, down into the valley before the ground. amber: the ground.
const colors = {
	amber: { name: "Amber", tones: ["#030b0c", "#17404f", "#8ca2ce", "#c0d7e5", "#dcc49a", "#c8640e", "#47200c", "#dfac32"] },
	rose: { name: "Rose", tones: ["#0c0611", "#41206a", "#b48fdc", "#f8dfe9", "#f8b7a2", "#dd4463", "#4f1030", "#f59a78"] },
	lagoon: { name: "Lagoon", tones: ["#020c12", "#0c3f63", "#62b4da", "#dcf4ee", "#a9e4bd", "#1c9784", "#06362f", "#a5da86"] },
	violet: { name: "Violet", tones: ["#07060f", "#1d1f70", "#7381f2", "#e1e6ff", "#e4bbff", "#8a30de", "#250a58", "#f071b6"] },
	bone: { name: "Bone", tones: ["#0a0a0a", "#2b2c2f", "#8d9095", "#ebe8e1", "#d2cabb", "#8e8375", "#29241f", "#cabfad"] },
};
const parts = ["uVoid", "uDeep", "uCool", "uLight", "uCream", "uEmber", "uShade", "uAmber"];

export default {
	moves, colors, parts,
	grain: [0.050, 0.150],
	// Where the light wanders by itself, and how high and low it may be led.
	rest: (t) => [0.30 * Math.sin(t * 0.19), 0.43 + 0.055 * Math.sin(t * 0.27 + 1)],
	reach: [0.26, 0.74],
	helpers: `
vec3 steps(float x, vec3 a, vec3 b, vec3 c, vec3 d, vec3 stops) {
	vec3 o = mix(a, b, smoothstep(0.0, stops.x, x));
	o = mix(o, c, smoothstep(stops.x, stops.y, x));
	return mix(o, d, smoothstep(stops.y, stops.z, x));
}
`,
	paint: (move) => `
	float ground, far, warm;
	{${move}
	}
	// Nothing of it reaches up into the words.
	float below = smoothstep(-0.02, 0.24, p.y);
	far += 2.2 * (1.0 - below);
	ground *= below;

	vec3 c = steps(ground, uVoid, uShade, uEmber, uAmber, vec3(0.26, 0.62, 1.0));
	vec3 cold = steps(far, uLight, uCool, uDeep, uVoid, vec3(1.02, 1.52, 2.15));
	vec3 hot = steps(far, uLight, uCream, uEmber, uShade, vec3(0.98, 1.40, 2.05));
	c = mix(c, mix(cold, hot, warm), smoothstep(2.35, 1.15, far) * mix(1.0, smoothstep(2.3, 1.5, far), warm * ground));

	// Light that leaks in at the sides, as in an old camera.
	float side = min(vUv.x, 1.0 - vUv.x) * uSize.x;
	c = mix(c, mix(uLight, uCream, clamp(p.y, 0.0, 1.0)), 0.26 * exp(-side / 7.0) * smoothstep(0.05, 0.5, p.y));

	// The bottom is always ground, for the year to stand on.
	c = mix(c, uAmber, 0.82 * smoothstep(uSize.y - 104.0, uSize.y - 30.0, (1.0 - vUv.y) * uSize.y));
`,
};
