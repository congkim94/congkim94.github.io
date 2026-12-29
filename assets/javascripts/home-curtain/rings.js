// The rings of light. All of it is the same across a row of the picture, so it is worked out here once for each
// row: what the rings were like when the light that is there now left them.
export const RINGS = 6; // as many as can be seen at once
export const ROWS = 256, LINES = RINGS * 2; // of the table: two lines for each ring
const TAKES = 4.4; // seconds from the rings to the other end of the panel
const LIFTS = 0.56; // below 1 it sets out slowly and gets faster on its way
const PACE = [1.08, 1.0, 0.93]; // how much of that red, green and blue take
const EVERY = 3.5, UNEVEN = 2.0; // seconds between two rings, and by how much that differs

const { exp, min, max, floor, sin } = Math;
const smooth = (low, high, x) => { const t = min(max((x - low) / (high - low), 0), 1); return t * t * (3 - 2 * t); };
const chance = (i, k) => { const x = sin(i * 127.1 + k * 311.7) * 43758.5453; return x - floor(x); };

// A ring opens from the middle, fast at first and then slower and slower, and dies down as it gets wide. age: seconds
const wide = (age, most) => (age <= 0 ? 0 : most * (1 - exp(-age / 2.0)) + 0.03 * age);
const bright = (age) => smooth(0.05, 1.4, age) * (1 - smooth(1.6, 6.6, age));

const values = new Float32Array(ROWS * LINES * 4);

// For each ring and row a line with how wide it was for red, green and blue, and one with how bright, and a number
// of its own. clock: seconds
export function table(clock, { height, base, reach, way }) {
	values.fill(0);
	const latest = floor(clock / EVERY);
	for (let k = 0; k < RINGS; k++) {
		const i = latest - k, age = clock - i * EVERY - chance(i, 1) * UNEVEN, most = 0.58 + 0.62 * chance(i, 2), strong = 0.55 + 0.6 * chance(i, 3), own = ((i % 60) + 60) % 60;
		for (let row = 0; row < ROWS; row++) {
			const far = max((((row + 0.5) / ROWS) * height - base) * way, 0) / reach, since = TAKES * far ** LIFTS;
			const at = (k * 2 * ROWS + row) * 4, below = at + ROWS * 4;
			for (let c = 0; c < 3; c++) {
				const then = age - since * PACE[c], was = wide(then, most);
				values[at + c] = was;
				values[below + c] = strong * bright(then) * smooth(0.04, 0.3, was); // a small one is still faint
			}
			values[below + 3] = own;
		}
	}
	return values;
}
