// The drawings that the rippled glass turns into light. Each is a list of pen strokes, and
// each stroke is a start point followed by curves: two pulls and an end.
//
// A pane is 1024 across and 512 down. pen: how wide the line is. veil: how much light is
// left to wander around the drawing; a drawing with few lines needs less.
// nib: how much thinner the line is where the pen moves along its edge, 0 for a round pen.
// loose: how much more light wanders far from the drawing than close to it.

// "xin chào" and "hello", in one hand. Letters are drawn on a line at 0, with small letters 1 tall,
// then set along it. Where one letter ends the next begins, so the pen rarely lifts.
const LETTERS = {
	x: { wide: 1.02, strokes: [[[0.02, 0.8], [[0.12, 1.08], [0.3, 1.06], [0.38, 0.78]], [[0.44, 0.54], [0.48, 0.3], [0.58, 0.1]], [[0.68, -0.08], [0.88, 0.02], [1.02, 0.3]]], [[0.86, 1.0], [[0.62, 0.86], [0.24, 0.26], [0.0, 0.0]]]] },
	i: { wide: 0.62, strokes: [[[0.0, 0.3], [[0.1, 0.55], [0.18, 0.78], [0.22, 1.0]], [[0.18, 0.7], [0.12, 0.4], [0.16, 0.16]], [[0.2, -0.06], [0.44, -0.02], [0.62, 0.3]]], [[0.27, 1.42], [[0.28, 1.45], [0.29, 1.47], [0.3, 1.5]]]] },
	n: { wide: 1.16, strokes: [[[0.0, 0.3], [[0.08, 0.6], [0.14, 0.84], [0.2, 1.0]], [[0.2, 0.7], [0.16, 0.34], [0.14, 0.0]], [[0.18, 0.5], [0.36, 1.04], [0.58, 1.02]], [[0.82, 1.0], [0.62, 0.42], [0.68, 0.14]], [[0.72, -0.06], [0.98, 0.0], [1.16, 0.3]]]] },
	c: { wide: 0.9, strokes: [[[0.7, 0.8], [[0.62, 1.06], [0.3, 1.1], [0.14, 0.78]], [[-0.02, 0.44], [0.08, 0.0], [0.38, -0.02]], [[0.58, -0.02], [0.72, 0.08], [0.82, 0.24]]]] },
	h: { wide: 1.2, strokes: [[[0.2, 1.88], [[0.18, 1.2], [0.16, 0.6], [0.14, 0.0]], [[0.2, 0.5], [0.4, 1.04], [0.62, 1.02]], [[0.86, 1.0], [0.66, 0.42], [0.72, 0.14]], [[0.76, -0.06], [1.02, 0.0], [1.2, 0.3]]]] },
	a: { wide: 1.14, strokes: [[[0.78, 0.84], [[0.6, 1.12], [0.2, 1.1], [0.1, 0.6]], [[0.02, 0.16], [0.24, -0.06], [0.46, 0.06]], [[0.64, 0.18], [0.74, 0.5], [0.8, 0.98]], [[0.74, 0.62], [0.66, 0.34], [0.7, 0.14]], [[0.74, -0.06], [0.98, 0.0], [1.14, 0.3]]], [[0.18, 1.74], [[0.3, 1.62], [0.44, 1.48], [0.58, 1.34]]]] },
	e: { wide: 0.84, strokes: [[[0.02, 0.36], [[0.3, 0.42], [0.66, 0.56], [0.66, 0.8]], [[0.66, 1.08], [0.24, 1.1], [0.14, 0.66]], [[0.04, 0.2], [0.24, -0.04], [0.46, -0.02]], [[0.64, 0.0], [0.76, 0.14], [0.84, 0.32]]]] },
	l: { wide: 0.62, strokes: [[[0.22, 1.88], [[0.19, 1.2], [0.14, 0.6], [0.15, 0.2]], [[0.17, -0.06], [0.44, -0.04], [0.62, 0.3]]]] },
	o: { wide: 1.0, strokes: [[[0.56, 1.0], [[0.2, 1.08], [0.02, 0.62], [0.12, 0.28]], [[0.22, -0.08], [0.6, -0.08], [0.74, 0.3]], [[0.86, 0.66], [0.72, 1.0], [0.5, 1.0]], [[0.52, 0.8], [0.76, 0.74], [1.0, 0.9]]]] },
};

function write(words, { size, slant, gap, base, middle = 512, ...rest }) {
	const strokes = [];
	let x = 0;
	for (const letter of words) {
		if (letter === " ") { x += gap; continue; }
		const { wide, strokes: drawn } = LETTERS[letter];
		const place = ([px, py]) => [(x + px + py * slant) * size, base - py * size];
		for (const [start, ...curves] of drawn) strokes.push([place(start), ...curves.map((curve) => curve.map(place))]);
		x += wide;
	}
	const all = strokes.flatMap(([start, ...curves]) => [start, ...curves.map((curve) => curve[2])]).map(([px]) => px);
	const shift = middle - (Math.min(...all) + Math.max(...all)) / 2;
	const move = ([px, py]) => [px + shift, py];
	return { ...rest, strokes: strokes.map(([start, ...curves]) => [move(start), ...curves.map((curve) => curve.map(move))]) };
}

export const DRAWINGS = {
	"xin-chao": write("xin chao", { size: 103, slant: 0.2, gap: 0.42, base: 326, pen: 19, nib: 0.45, veil: 0.07, loose: 2.2 }),
	hello: write("hello", { size: 138, slant: 0.2, gap: 0, base: 350, pen: 21, nib: 0.45, veil: 0.07, loose: 2.2 }),
};

// The drawing as gray levels, 1024 by 512: the share of each pixel the pen covers.
export function ink({ pen, nib = 0, strokes }) {
	const W = 1024, H = 512, near = new Float64Array(W * H).fill(1e9); // to the edge of the line, in pixels
	for (const [start, ...curves] of strokes) {
		let from = start;
		for (const [a, b, to] of curves) {
			const steps = 160;
			let [wasX, wasY] = from, r = pen / 2;
			for (let k = 0; k <= steps; k++) {
				const t = k / steps, u = 1 - t;
				const x = u * u * u * from[0] + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * to[0];
				const y = u * u * u * from[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * to[1];
				if (nib && k) r = (pen / 2) * (1 - nib * Math.abs(Math.cos(Math.atan2(y - wasY, x - wasX) + 0.7)));
				[wasX, wasY] = [x, y];
				for (let j = Math.max(0, Math.floor(y - r - 2)); j <= Math.min(H - 1, Math.ceil(y + r + 2)); j++) {
					for (let i = Math.max(0, Math.floor(x - r - 2)); i <= Math.min(W - 1, Math.ceil(x + r + 2)); i++) {
						const d = Math.hypot(i + 0.5 - x, j + 0.5 - y) - r;
						if (d < near[j * W + i]) near[j * W + i] = d;
					}
				}
			}
			from = to;
		}
	}
	return near.map((d) => Math.min(1, Math.max(0, 0.5 - d)));
}
