// The rings of light, and the hand in what falls from them. All of it is the same across a row of the picture, so
// it is worked out here once for each row: what the rings were like when the light that is there now left them.
export const RINGS = 3, DROPS = 3; // that breathe by themselves, and that a press leaves
export const ROWS = 256, LINES = (RINGS + DROPS) * 2 + 1; // of the table: two lines for each ring, and one for the hand
const FALLS = 3.6; // seconds from the rings to the end of the panel
const PACE = [1.24, 1.0, 0.8]; // how much of that red, green and blue take
const LASTS = 9; // seconds after which nothing of a drop is left
const OFTEN = 0.07, TRAIL = 38; // seconds between the places that are kept of the hand, and how many

const { sin, exp, min, max } = Math;
const smooth = (low, high, x) => { const t = min(max((x - low) / (high - low), 0), 1); return t * t * (3 - 2 * t); };

// How wide each ring is at a time, in halves of the panel, and how bright.
const WIDE = [
	(t) => 0.6 + 0.34 * sin(t * 0.47) + 0.07 * sin(t * 1.03 + 1),
	(t) => 0.94 + 0.24 * sin(t * 0.33 + 2.4) + 0.05 * sin(t * 0.91),
	(t) => 0.34 + 0.28 * sin(t * 0.39 + 4.4),
];
const BRIGHT = [[0.55, 0.75, 0.61], [0.3, 0.7, 0.43], [0.16, 0.6, 0.52]]; // at least, how much more, and how fast that changes
const bright = (ring, t) => { const [least, more, fast] = BRIGHT[ring]; return least + more * (0.5 + 0.5 * sin(t * fast + ring * 2.3)) ** 2; };

export function createRings() {
	const table = new Float32Array(ROWS * LINES * 4);
	let hand = null, much = 0, trail = [], drops = [], next = 0;

	return {
		hold(at) { hand = at; }, // px, or null
		drop(x) { drops = [{ x, age: 0 }, ...drops].slice(0, DROPS); }, // across, from -1 to 1
		step(elapsed) {
			much += ((hand ? 1 : 0) - much) * (1 - exp(-elapsed / 0.18));
			for (const one of trail) one.age += elapsed;
			next -= elapsed;
			// The first is where the hand is now. The others stay where it was.
			if (hand) {
				if (next <= 0 || !trail.length) { trail.unshift({}); next = OFTEN; }
				Object.assign(trail[0], { at: hand, age: 0, much });
			}
			trail = trail.filter((one) => one.age < TRAIL * OFTEN).slice(0, TRAIL);
			drops = drops.filter((one) => (one.age += elapsed) < LASTS);
		},
		// For each ring and row a line with how wide it was for red, green and blue, and where its middle is, and one with
		// how bright. The last line: where across the hand was when this light went by, and how much it was there.
		table(clock, { width, height, top, fall }) {
			table.fill(0);
			const speed = fall / FALLS;
			for (let row = 0; row < ROWS; row++) {
				const y = ((row + 0.5) / ROWS) * height, drift = max(y - top, 0) / fall;
				const put = (line, k, value) => { table[(line * ROWS + row) * 4 + k] = value; };
				for (let k = 0; k < 3; k++) {
					const late = drift * FALLS * PACE[k], left = clock - late;
					for (let ring = 0; ring < RINGS; ring++) {
						const wide = WIDE[ring](left);
						put(ring * 2, k, wide);
						put(ring * 2 + 1, k, bright(ring, left) * smooth(0.08, 0.34, wide)); // a small one is still faint
					}
					drops.forEach(({ x, age }, i) => {
						const old = max(age - late, 0), line = (RINGS + i) * 2;
						put(line, k, 0.62 * (1 - exp(-old / 1.1)));
						put(line, 3, x);
						put(line + 1, k, 2.6 * smooth(0, 1.1, old) * exp(-old / 1.5));
					});
				}
				let there = 0, across = 0, holds = 0;
				trail.forEach((one, i) => {
					const off = y - speed * one.age - one.at[1], near = one.much * exp(-((off / (i === 0 && off < 0 ? 62 : 20)) ** 2)); // it begins to close in a little above
					there += near;
					across += near * one.at[0];
					holds += near * exp(-one.age / 1.7);
				});
				if (there > 0.0001) {
					put(LINES - 1, 0, (across / there / width) * 2 - 1);
					put(LINES - 1, 1, min(holds, 1));
				}
			}
			return table;
		},
	};
}
