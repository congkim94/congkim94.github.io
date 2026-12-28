// Heat that comes from the lower left, with a halo of smoke around it, in an empty dark room.
//
// Every movement answers one question for a place in the panel. heat: 0 where it begins, 1 where it
// is hottest, and below 0 in the dark. The colors follow the temperature. puff is smoke by
// itself, and veil lets the dark through: 1 is none of it.

const moves = {
	flame: {
		name: "Flame",
		move: `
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
	// A plume that winds up from embers in the corner and cools on its way. The pointer draws it aside.
	float up = smoothstep(1.02, 0.12, p.y), near = (p.y - at.y) / 0.30;
	float line = -0.92 + 1.05 * up + 0.34 * sin(p.y * 7.0 + T * 0.30) * smoothstep(0.0, 0.5, up) + 0.16 * soft(vec2(p.y * 2.6 + T * 0.12, 3.0));
	line = mix(line, at.x, 0.45 * exp(-near * near) * smoothstep(0.0, 0.3, up));
	float side = (p.x - line) / (0.40 + 0.34 * smoothstep(0.55, 1.0, p.y) + 0.12 * up + 0.10 * uPress), body = exp(-side * side);
	float wisp = (p.x - line - 0.62 + 0.30 * sin(p.y * 5.0 - T * 0.22)) / 0.34;
	heat = 1.85 * smoothstep(0.30, 1.12, p.y) + 0.25 * uPress * body - 0.40 - 0.55 * side * side;
	puff = (0.95 * body + 0.34 * exp(-wisp * wisp)) * smoothstep(0.06, 0.40, p.y);`,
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
	eclipse: {
		name: "Eclipse",
		move: `
	// A dark disc before a light. The pointer slides the disc, and the light shows past its edge.
	vec2 sun = vec2(-0.24 + 0.05 * sin(T * 0.17), 0.68 + 0.02 * sin(T * 0.23));
	vec2 disc = sun + vec2(0.24, -0.07) + (at - vec2(-0.34, 0.42)) * vec2(0.24, 0.34);
	float far = length((p - sun) * even) + 0.05 * soft(p * 1.4 + T * 0.06), dark = length((p - disc) * even);
	heat = 1.42 + 0.22 * uPress - far / 0.335 - 2.0 * smoothstep(0.32, 0.08, dark);`,
	},
	horizon: {
		name: "Horizon",
		move: `
	// The edge of a planet, with the sun about to come up where the pointer is.
	vec2 q = (p - vec2(-0.24, 0.66 + 0.22 * (at.y - 0.42))) * even;
	float d = length(q - vec2(0.0, 1.25)) - 1.25 + 0.03 * soft(vec2(p.x * 1.5, T * 0.10));
	float away = sqrt(d * d + 0.0006) * mix(9.0, 3.1, smoothstep(-0.06, 0.06, d)), along = (p.x - at.x) / 1.15;
	heat = 1.42 + 0.20 * uPress - away - 1.15 * (1.0 - exp(-along * along));`,
	},
	ribbon: {
		name: "Ribbon",
		move: `
	// A band of silk across the panel, crisp along the top and soft below. The pointer lifts it.
	float line = 0.66 + 0.13 * sin(p.x * 2.1 + T * 0.24) - 0.10 * p.x + 0.09 * soft(vec2(p.x * 1.3 + 7.0, T * 0.09));
	line = mix(line, at.y, 0.48 * exp(-pow((p.x - at.x) / 0.80, 2.0)));
	float thick = 0.15 + 0.05 * sin(p.x * 1.9 - T * 0.21) + 0.05 * uPress, d = (p.y - line) / thick;
	heat = 1.30 - sqrt(d * d + 0.04) * mix(1.15, 0.52, smoothstep(-0.8, 0.8, d)) - 0.62 * smoothstep(-0.3, 1.1, p.x);`,
	},
	lava: {
		name: "Lava",
		move: `
	// Drops that rise from a pool, sink, and join when they meet. The pointer carries one more.
	vec2 q = (p - vec2(-0.95, 1.10)) * even;
	float all = 1.5 * exp(-dot(q, q) / 0.105);
	for (int i = 0; i < 4; i++) {
		float k = float(i), size = 0.150 + 0.035 * sin(k * 2.6 + 1.0);
		q = (p - vec2(-0.66 + 0.33 * k + 0.12 * sin(T * 0.13 + k * 2.1), 0.70 - 0.26 * sin(T * (0.19 + 0.03 * k) + k * 2.4))) * even;
		all += exp(-dot(q, q) / (size * size));
	}
	q = (p - at) * even;
	all += (0.9 + 0.5 * uPress) * exp(-dot(q, q) / 0.024);
	heat = 2.45 * all / (0.80 + all) - 0.54;`,
	},
	swirl: {
		name: "Swirl",
		move: `
	// Heat wound up like a shell, slowly turning, with its middle drawn to the pointer.
	vec2 q = (p - mix(vec2(-0.30, 0.68), at, 0.55)) * even;
	float far = length(q), turn = atan(q.y, q.x + 0.0001);
	heat = 1.10 + 0.20 * uPress - far / 0.40 + 0.55 * cos(turn - 0.9 + far * 9.0 - T * 0.24) * smoothstep(0.0, 0.20, far);`,
	},
	folds: {
		name: "Folds",
		move: `
	// Light on pleated cloth: each fold is crisp on one side and falls away on the other.
	float part = p.x - at.x, x = p.x - 0.26 * part * exp(-part * part * 3.0) * (1.0 + uPress) + 0.15 * soft(vec2(p.y * 1.1, T * 0.08)) + 0.20 * p.y;
	float fold = x * 1.12 + 0.05 * sin(T * 0.19) + 0.12, n = fract(fold), lit = smoothstep(1.25, 0.05, n) * smoothstep(0.0, 0.16, n) * smoothstep(1.0, 0.84, n);
	heat = 1.55 * lit - 0.20 - 0.40 * smoothstep(-0.9, 1.0, p.x) + 0.24 * smoothstep(0.4, 1.0, p.y) - 0.62 * smoothstep(0.82, 0.10, p.y);
	veil = smoothstep(0.04, 0.52, p.y + 0.05 * sin(x * 3.0 + T * 0.2)) * smoothstep(1.10, 0.20, p.x);`,
	},
};

// room: the dark. smoke: the halo. haze: where smoke and heat meet. Then hotter and hotter.
const colors = {
	ember: { name: "Ember", tones: ["#242322", "#40597c", "#83677f", "#e9624e", "#f0b660", "#fdfcb2"] },
	orchid: { name: "Orchid", tones: ["#211f25", "#3b4f9a", "#7a5aa6", "#d94fa0", "#f7a38c", "#ffe9c4"] },
	acid: { name: "Acid", tones: ["#20231f", "#2f6a63", "#4f8a5c", "#8cc63f", "#dfe95a", "#fbffd2"] },
	amber: { name: "Amber", tones: ["#231f1a", "#4d5a4c", "#80704a", "#cb7a22", "#f3b83e", "#fff3c0"] },
	copper: { name: "Copper", tones: ["#1f2322", "#2c6a68", "#7a7766", "#c8663c", "#eba87e", "#fff0da"] },
	ruby: { name: "Ruby", tones: ["#241e20", "#54416f", "#85395c", "#d32e45", "#ff8c69", "#ffe7c8"] },
	blush: { name: "Blush", tones: ["#242022", "#58608f", "#95739b", "#e6808f", "#fac0a3", "#fff5e2"] },
	jade: { name: "Jade", tones: ["#1d2322", "#35507e", "#3b7688", "#24a283", "#96deae", "#f8ffe0"] },
	cobalt: { name: "Cobalt", tones: ["#1e2027", "#5b3b7a", "#4b4bba", "#2f63ec", "#82b8ff", "#f2fbff"] },
	pearl: { name: "Pearl", tones: ["#232323", "#4b5664", "#78787e", "#aaa39b", "#ded5c7", "#fffdf5"] },
	glacier: { name: "Glacier", tones: ["#1f2326", "#4b4f86", "#4f77b4", "#46a8d8", "#a4e3e4", "#f6fff4"] },
};
const parts = ["uRoom", "uSmoke", "uHaze", "uHot", "uGold", "uWhite"];

export default {
	moves, colors, parts,
	chosen: "flame", // in the colors of the page's theme
	swatch: ([, smoke, , hot, gold]) => `linear-gradient(45deg, ${gold} 20%, ${hot} 52%, ${smoke} 88%)`,
	grain: [0.062, 0.092],
	grainOnPhone: 0.8,
	coarse: 0.26,
	least: 312,
	pace: 2.25, // a sway takes about thirteen seconds
	rest: (t) => [-0.34 + 0.16 * Math.sin(t * 0.17), 0.42 + 0.10 * Math.sin(t * 0.23 + 2)],
	reach: [0.14, 0.92],
	helpers: `
// The lower of two, without a crease where they meet.
float low(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
`,
	paint: (move) => `
	float heat, puff = 0.0, veil = 1.0, wide = uSize.x * 0.5 / tall;
	vec2 even = vec2(wide, 1.0) / clamp(wide * 1.9, 0.7, 1.0); // makes round things round
	{${move}
	}
	// None of it reaches up into the words, or down to the year.
	vec2 raw = vec2(vUv.x, 1.0 - vUv.y) * uSize, year = (uSize - raw) / vec2(210.0, 130.0);
	heat -= 1.5 * smoothstep(0.27, -0.05, p.y) + 1.4 * exp(-dot(year, year));
	veil *= 1.0 - 0.82 * smoothstep(0.0, 0.35, heat) * smoothstep(0.80, 0.35, length(year)); // and where it is pushed there it is dimmed

	// The halo is not the same all around: it gathers in places, as smoke does.
	float drift = 0.55 + 1.35 * soft(p * vec2(1.1, 1.7) + vec2(4.0, -T * 0.05));
	vec3 c = mix(uRoom, uSmoke, max(clamp(drift, 0.06, 1.0) * smoothstep(-0.66, 0.06, heat), puff));
	c = mix(c, uHaze, 0.62 * smoothstep(-0.20, 0.20, heat));
	c = mix(c, uHot, smoothstep(-0.10, 0.50, heat));
	c = mix(c, uGold, smoothstep(0.34, 0.92, heat));
	c = mix(c, uWhite, smoothstep(0.80, 1.30, heat));
	c = mix(uRoom, c, veil);
`,
};
