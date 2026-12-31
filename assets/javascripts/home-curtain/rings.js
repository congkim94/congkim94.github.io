// The rings of light. All of it is the same across a row of the picture, so it is worked out here once for each
// row: what the rings were like when the light that is there now left them.
export const RINGS = 3; // as many as can be seen at once
export const ROWS = 256, LINES = RINGS * 2; // of the table: two lines for each ring
export const BAND = 13; // rows of the threads that are for one ring
const TAKES = 4.4; // seconds from the rings to the other end of the panel
const LIFTS = 0.56; // below 1 it sets out slowly and gets faster on its way
const PACE = [1.08, 1.0, 0.93]; // how much of that red, green and blue take
const EVERY = 5.4, UNEVEN = 1.4; // seconds between two rings, and by how much that differs. Long enough that one has opened before the next begins
const FLOWS = 1.15; // rows of the threads that go by in a second

const { exp, min, max, floor, sin } = Math;
const smooth = (low, high, x) => { const t = min(max((x - low) / (high - low), 0), 1); return t * t * (3 - 2 * t); };
const chance = (i, k) => { const x = sin(i * 127.1 + k * 311.7) * 43758.5453; return x - floor(x); };
const wander = (t, k) => { const i = floor(t), f = t - i, a = chance(i, k); return a + (chance(i + 1, k) - a) * f * f * (3 - 2 * f); }; // by chance, from 0 to 1, without a jump

// Each ring has a character of its own. It opens from a spark in the middle, some at once and small, some slowly and
// wide. It lingers, and then it draws together again, some a little and some by half, while it dies down.
const ring = (i) => {
	const calm = chance(i, 2); // the wider the slower
	return {
		born: i * EVERY + chance(i, 1) * UNEVEN,
		most: 0.5 + 0.72 * calm,
		opens: 1.2 + 1.7 * calm + 0.5 * chance(i, 5),
		closes: 0.12 + 0.42 * chance(i, 4),
		lives: 6.8 + 2.2 * calm + chance(i, 6),
		strong: 0.5 + 0.55 * chance(i, 3),
	};
};
const wide = (age, { most, opens, closes, lives }) => (age <= 0 ? 0 : most * (1 - exp(-((age / opens) ** 1.25))) * (1 - closes * smooth(opens * 1.5, lives, age)));
// The light in it swells and ebbs.
const bright = (age, { strong, lives }, i) => (age <= 0 ? 0 : strong * smooth(0.05, 1.5, age) * (1 - smooth(lives * 0.34, lives, age)) * (0.62 + 0.76 * wander(age * 0.95 + 0.4, i)));

const values = new Float32Array(ROWS * LINES * 4);

// For each ring and row a line with how wide it was for red, green and blue, and how far to the side it was, and one
// with how bright, and which row of the threads it is at. clock: seconds
export function table(clock, { height, base, reach, way }) {
	values.fill(0);
	const latest = floor(clock / EVERY);
	for (let k = 0; k < RINGS; k++) {
		const i = latest - k, own = ring(i), age = clock - own.born, band = (((i % RINGS) + RINGS) % RINGS) * BAND + 1;
		for (let row = 0; row < ROWS; row++) {
			const far = max((((row + 0.5) / ROWS) * height - base) * way, 0) / reach, since = TAKES * far ** LIFTS;
			const at = (k * 2 * ROWS + row) * 4, below = at + ROWS * 4;
			for (let c = 0; c < 3; c++) {
				const then = age - since * PACE[c], was = wide(then, own);
				values[at + c] = was;
				values[below + c] = bright(then, own, i) * smooth(0.04, 0.3, was); // a small one is still faint
			}
			values[at + 3] = 0.13 * (wander((clock - since) * 0.21, 7) - 0.5) + 0.07 * (wander((clock - since) * 0.34, i + 90) - 0.5);
			values[below + 3] = band + min(max(age - since, 0) * FLOWS, BAND - 1.6);
		}
	}
	return values;
}
