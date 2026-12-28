// Heat that comes from the lower left, with a halo of smoke around it, in an empty dark room.
//
// Every movement answers one question for a place in the panel. heat: 0 where it begins, 1 where it
// is hottest, and below 0 in the dark. The colors follow the temperature. puff is smoke by itself.

const moves = {
	flame: {
		name: "Flame",
		move: `
	// One tall flame against the left side, with a foot that spreads along the bottom.
	float lick = 0.16 * soft(vec2(p.x * 0.8 + 3.0, p.y * 2.1 + T * 0.16)) + 0.05 * sin(p.y * 6.0 + T * 0.55);
	float lean = exp(-pow((p.y - at.y) / 0.26, 2.0)) * (0.52 + 0.26 * uPress);
	float side = -0.36 + 0.10 * sin(T * 0.21) + lick + 0.98 * pow(smoothstep(0.58, 1.06, p.y), 1.4) - 0.30 * smoothstep(0.34, 0.0, p.y);
	side = mix(side, max(side, at.x + 0.10), lean);
	float crest = 0.10 + 0.05 * sin(T * 0.33) + 0.34 * pow(abs(p.x + 0.52), 1.7) + 0.14 * soft(vec2(p.x * 1.6, T * 0.13));
	float a = (side + 0.12 - p.x) / 1.22, b = (p.y - crest + 0.05) / 0.86;
	heat = low(a, b, 0.30) * 1.12 + 0.50 * exp(-pow((p.x + 1.04) / 0.24, 2.0)) * smoothstep(0.42, 0.92, p.y); // hottest in the corner
	vec2 loose = (p - vec2(side + 0.62 + 0.08 * sin(T * 0.31), 0.70 + 0.04 * sin(T * 0.24))) / vec2(0.42, 0.13);
	puff = 0.80 * exp(-dot(loose, loose)); // a puff of smoke that has come away`,
	},
	rise: {
		name: "Rise",
		move: `
	// Tongues that climb from the whole of the bottom, highest where the pointer calls them.
	float call = exp(-pow((p.x - at.x) / 0.42, 2.0)) * (0.30 + 0.16 * uPress) * smoothstep(1.0, 0.2, at.y);
	float x = p.x + 0.20 * soft(vec2(p.x * 1.2, p.y * 2.4 + T * 0.20));
	float tongue = 0.50 + 0.17 * sin(x * 3.1 + T * 0.27) + 0.10 * sin(x * 6.7 - T * 0.36) + 0.20 * soft(vec2(x * 1.7, T * 0.15)) - call + 0.26 * smoothstep(-0.3, 1.0, p.x);
	heat = (p.y - tongue + 0.06) / 0.66;`,
	},
	smoke: {
		name: "Smoke",
		move: `
	// Heat that folds into itself and drifts, like something seen through closed eyes.
	vec2 q = p * vec2(0.9, 1.5) + vec2(0.0, T * 0.045);
	vec2 w = vec2(soft(q * 1.1 + 2.0), soft(q * 1.1 + 9.0 - T * 0.03));
	float cloud = soft(q * 0.75 + 0.95 * w + T * 0.02);
	float near = length((p - at) * vec2(0.62, 1.0));
	heat = 0.24 + 0.92 * cloud - 0.44 * p.x + 0.62 * (p.y - 0.60) + (0.42 + 0.25 * uPress) * exp(-near * near / 0.035) - 0.55 * smoothstep(0.30, 0.0, p.y);`,
	},
	beam: {
		name: "Beam",
		move: `
	// A wide beam from beyond the corner, that turns after the pointer.
	vec2 square = vec2(0.62, 1.0), from = vec2(-1.35, 1.10), q = (p - from) * square, way = (at - from) * square;
	float turn = atan(-q.y, q.x) - atan(-way.y, way.x) + 0.10 * sin(T * 0.19) + 0.16 * soft(p * 1.3 + T * 0.06), far = length(q);
	float open = 0.52 + 0.20 * uPress;
	heat = 1.42 - 1.05 * far - 0.62 * pow(abs(turn) / open, 1.7) + 0.12 * soft(vec2(turn * 5.0, far * 1.2 - T * 0.12));`,
	},
};

// room: the dark. smoke: the halo. haze: where smoke and heat meet. Then hotter and hotter.
const colors = {
	ember: { name: "Ember", tones: ["#242322", "#40597c", "#83677f", "#e9624e", "#f0b660", "#fdfcb2"] },
	orchid: { name: "Orchid", tones: ["#211f25", "#3b4f9a", "#7a5aa6", "#d94fa0", "#f7a38c", "#ffe9c4"] },
	acid: { name: "Acid", tones: ["#20231f", "#2f6a63", "#4f8a5c", "#8cc63f", "#dfe95a", "#fbffd2"] },
	glacier: { name: "Glacier", tones: ["#1f2326", "#4b4f86", "#4f77b4", "#46a8d8", "#a4e3e4", "#f6fff4"] },
};
const parts = ["uRoom", "uSmoke", "uHaze", "uHot", "uGold", "uWhite"];

export default {
	moves, colors, parts,
	grain: [0.075, 0.165],
	rest: (t) => [-0.34 + 0.16 * Math.sin(t * 0.17), 0.42 + 0.10 * Math.sin(t * 0.23 + 2)],
	reach: [0.14, 0.92],
	helpers: `
// The lower of two, without a crease where they meet.
float low(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
`,
	paint: (move) => `
	float heat, puff = 0.0;
	{${move}
	}
	// None of it reaches up into the words, or down to the year.
	vec2 raw = vec2(vUv.x, 1.0 - vUv.y) * uSize, year = (uSize - raw) / vec2(210.0, 130.0);
	heat -= 1.5 * smoothstep(0.27, -0.05, p.y) + 1.4 * exp(-dot(year, year));

	// The halo is not the same all around: it gathers in places, as smoke does.
	float drift = 0.55 + 1.35 * soft(p * vec2(1.1, 1.7) + vec2(4.0, -T * 0.05));
	vec3 c = mix(uRoom, uSmoke, max(clamp(drift, 0.06, 1.0) * smoothstep(-0.50, 0.06, heat), puff));
	c = mix(c, uHaze, 0.62 * smoothstep(-0.06, 0.20, heat));
	c = mix(c, uHot, smoothstep(0.00, 0.44, heat));
	c = mix(c, uGold, smoothstep(0.34, 0.92, heat));
	c = mix(c, uWhite, smoothstep(0.80, 1.30, heat));
`,
};
