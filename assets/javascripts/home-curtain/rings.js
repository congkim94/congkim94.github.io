// The rings of light, and the hand in what comes from them. All of it is the same across a row of the picture, so
// it is worked out here once for each row: what the rings were like when the light that is there now left them.
export const RINGS = 6, DROPS = 3; // that open by themselves, as many as can be seen at once, and that a press leaves
export const ROWS = 256, LINES = (RINGS + DROPS) * 2 + 1; // of the table: two lines for each ring, and one for the hand
const TAKES = 4.4; // seconds from the rings to the other end of the panel
const LIFTS = 0.56; // below 1 it sets out slowly and gets faster on its way
const PACE = [1.08, 1.0, 0.93]; // how much of that red, green and blue take
const EVERY = 3.5, UNEVEN = 2.0; // seconds between two rings, and by how much that differs
const LASTS = 12; // seconds after which nothing of a drop is left
const OFTEN = 0.07, TRAIL = 38; // seconds between the places that are kept of the hand, and how many

const { exp, min, max, floor, sin } = Math;
const smooth = (low, high, x) => { const t = min(max((x - low) / (high - low), 0), 1); return t * t * (3 - 2 * t); };
const chance = (i, k) => { const x = sin(i * 127.1 + k * 311.7) * 43758.5453; return x - floor(x); };

// A ring opens from the middle, fast at first and then slower and slower, and dies down as it gets wide. age: seconds
const wide = (age, most) => (age <= 0 ? 0 : most * (1 - exp(-age / 2.0)) + 0.03 * age);
const bright = (age) => smooth(0.05, 1.4, age) * (1 - smooth(1.6, 6.6, age));

export function createRings() {
	const table = new Float32Array(ROWS * LINES * 4);
	let hand = null, much = 0, trail = [], drops = [], next = 0;

	return {
		hold(at) { hand = at; }, // px, or null
		drop(x) { drops = [{ x, age: 0, own: chance(performance.now(), 1) * 60 }, ...drops].slice(0, DROPS); }, // across, from -1 to 1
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
		// how bright, and a number of its own. The last line: where across the hand was when this light went by, and how
		// much it was there.
		table(clock, { width, height, base, reach, way }) {
			table.fill(0);
			const latest = floor(clock / EVERY);
			const all = Array.from({ length: RINGS }, (_, k) => {
				const i = latest - k;
				return { age: clock - (i + chance(i, 1) * UNEVEN / EVERY) * EVERY, most: 0.58 + 0.62 * chance(i, 2), strong: 0.55 + 0.6 * chance(i, 3), x: 0, own: ((i % 60) + 60) % 60 };
			}).concat(drops.map((one) => ({ ...one, most: 0.66, strong: 1.15 })));

			for (let row = 0; row < ROWS; row++) {
				const y = ((row + 0.5) / ROWS) * height, far = max((y - base) * way, 0) / reach, since = TAKES * far ** LIFTS;
				const put = (line, k, value) => { table[(line * ROWS + row) * 4 + k] = value; };
				all.forEach(({ age, most, strong, x, own }, i) => {
					for (let k = 0; k < 3; k++) {
						const then = age - since * PACE[k], was = wide(then, most);
						put(i * 2, k, was);
						put(i * 2 + 1, k, strong * bright(then) * smooth(0.04, 0.3, was)); // a small one is still faint
					}
					put(i * 2, 3, x);
					put(i * 2 + 1, 3, own);
				});
				let there = 0, across = 0, holds = 0;
				trail.forEach((one, i) => {
					const before = since - one.age;
					if (before < 0) return; // it had not set out yet
					const off = reach * (before / TAKES) ** (1 / LIFTS) - (one.at[1] - base) * way;
					const near = one.much * exp(-((off / (i === 0 && off < 0 ? 62 : 20)) ** 2)); // it begins to close in a little before
					there += near;
					across += near * one.at[0];
					holds += near * exp(-one.age / 1.5);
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
