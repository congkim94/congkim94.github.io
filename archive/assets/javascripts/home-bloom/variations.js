// Other shapes and colors for the form, to choose from. Only loaded with ?explore in the address.
const { sin, cos, PI } = Math;

// Every shape is a different line for the centers to stand on. Because each circle still has to go
// through the point, that line decides the outline. at(a, t, i): a goes once around, t is the time.
export const SHAPES = {
	bloom: { name: "Bloom" },
	eclipse: { // the point stands far outside the ring, so that nearly all of it is heart
		name: "Eclipse",
		shape: {
			rest: [1.46, 0.10], stand: 1.52, size: 0.50, gain: 1, pull: 2.0,
			at: (a, t) => { const r = 1 + 0.08 * sin(a * 2 + t * 0.2) + 0.05 * sin(a * 3 - t * 0.16); return [cos(a) * r, sin(a) * r]; },
		},
	},
	petals: { // a rose around the point
		name: "Petals",
		shape: {
			rest: [0, 0.15], stand: 2.0, size: 1.22, gain: 2.05, pull: 1.3, lines: 1.5, upright: true,
			at: (a, t) => { const b = a + 0.12 * sin(t * 0.11) - PI / 2, r = 0.34 + 0.72 * Math.abs(cos(a * 2.5)) ** 1.6 * (1 + 0.10 * sin(a * 3 + t * 0.21)); return [cos(b) * r, sin(b) * r]; },
		},
	},
	wings: { // four small loops, two large and two small
		name: "Wings",
		shape: {
			rest: [0, 0.12], stand: 1.95, size: 1.06, gain: 2.3, pull: 1.3, lines: 1.5, upright: true,
			at: (a, t, i) => {
				const side = i % 2 ? 1 : -1, fore = i % 5 < 3, beat = 0.09 * sin(t * 0.55), lift = fore ? 0.62 + beat : -0.86 + beat * 0.6, far = fore ? 1.0 : 0.66, own = fore ? 0.27 : 0.17;
				return [side * (cos(lift) * far + cos(a * 3) * own), -(sin(lift) * far + sin(a * 3) * own * 0.8)];
			},
		},
	},
	shell: { // a spiral: each circle a little larger than the last
		name: "Shell",
		shape: {
			rest: [0, 0.12], stand: 1.25, size: 0.98, gain: 1.75, pull: 1.3, lines: 2.4, upright: true,
			at: (a, t) => { const r = 0.17 * Math.exp(0.335 * a) * (1 + 0.03 * sin(t * 0.2)), b = a * 0.94 - 2.75 + 0.10 * sin(t * 0.13); return [-cos(b) * r, sin(b) * r]; },
		},
	},
	seed: { // a straight line: all circles meet again on its other side
		name: "Seed",
		shape: {
			rest: [1.15, 0.12], stand: 1.35, size: 1.0, sway: 0.08, gain: 1, pull: 1.8, lines: 1.6,
			at: (a, t) => { const s = a / PI - 1; return [0.05 * sin(a * 2 + t * 0.2), 1.0 * s * (0.35 + 0.65 * s * s)]; },
		},
	},
};

// From the rim inward: rim, mid, warm. Then deep and hollow, or flush and light. Then the thin
// outlines, and what the bubbles are filled with.
export const COLORS = {
	hours: { name: "Sky" },
	citrus: {
		name: "Citrus",
		colors: {
			day: ["#8fd9bd", "#ffe66b", "#ff9a3d", "#a34a10", "#2a1005", "#ffb35c", "#fffbd6", "#58b795", "#cdeee0"],
			night: ["#1f7a63", "#e8d264", "#f9903c", "#5e2808", "#0b0805", "#ffb868", "#fffbe0", "#7fd0b4", "#1c4a40"],
		},
	},
	ember: {
		name: "Ember",
		colors: {
			day: ["#f2a08a", "#ffd9a0", "#ff6a3a", "#8f1f12", "#22060a", "#ff9a5c", "#fff3c4", "#d9705a", "#fbd9cf"],
			night: ["#7a1c22", "#e98a4a", "#ffb452", "#6a140c", "#0c0506", "#ffd27a", "#fff6dc", "#d9786a", "#421820"],
		},
	},
	iris: {
		name: "Iris",
		colors: {
			day: ["#a9b0f5", "#f3c6ee", "#c55fd6", "#4a1f86", "#120a2c", "#f58fd0", "#fff0fb", "#7f7bd6", "#d9daf9"],
			night: ["#3d3fb0", "#c79be6", "#e069c4", "#3a1470", "#09061a", "#f79ad6", "#fff0fb", "#9f9df0", "#2b2a66"],
		},
	},
	aurora: {
		name: "Aurora",
		colors: {
			day: ["#8ec5f0", "#b5f0d0", "#3fc9a4", "#0f5a66", "#04181f", "#c8f58a", "#fbffe0", "#4c9fc4", "#d0ebf7"],
			night: ["#3a3fa0", "#3fb7b0", "#9af0a8", "#0c4a50", "#040c14", "#d8f89a", "#fbffe6", "#7fc4e0", "#24366e"],
		},
	},
	ink: {
		name: "Ink",
		colors: {
			day: ["#c3c8d0", "#8f97a5", "#4b5362", "#1f2530", "#0a0d13", "#d6dae0", "#ffffff", "#7a828f", "#e4e7ec"],
			night: ["#343a48", "#7c8596", "#c9cfd9", "#2a303c", "#07090d", "#e9ecf1", "#ffffff", "#9aa3b3", "#262b37"],
		},
	},
};
