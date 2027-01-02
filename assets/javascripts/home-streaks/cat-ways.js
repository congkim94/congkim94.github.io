// Where the cat can go among the things that lie on the floor, and what there is for her to do. She walks over what is low, and around the rest.
// In decimeters: x from the middle of the floor, z to the front. That is 0 at the front edge, so all of the floor is below 0.
const CLIMBS = [0.9, 1.6], SIDES = 0.5; // what is higher than that is in her way: something hard, and clothes. And how far her sides are from her middle
const STRAIGHT = 3, NEXT = 0.6, SLOPES = 2.5; // for the last bit she walks straight on. What it costs to go a row nearer or further back, in columns that she walks, and to climb a dm
const BLOCKED = 1e4; // what it costs to go where something is in her way: more than any way around it
const FRONT = -0.9; // no nearer than that, or her paws are cut off at the edge of the panel
const TRIES = 120; // how many places she looks at
const LENGTH = 4.5, NEAR = 1.2; // how long she is when she has something in front of her, from that on: so much of it can be seen in the panel. And how far around her she gets through, whatever is there, as she is there already

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);

// What lies there, seen from above, in squares: the first of them is at the left and at the front. size: how large they are. high: how high it is there, and
// cloth: 1 where that is cloth. isTaken: where she can't go for another reason. half: how far the panel goes to both sides, so far back. things: what stands there, each with its sides (left, right)
// and how far back it is (z).
export function createWays({ size, left, columns, rows, high, cloth, isTaken, half, things }) {
	const column = (x) => clamp(Math.round((x - left) / size - 0.5), 0, columns - 1), row = (z) => clamp(Math.round(-z / size - 0.5), 0, rows - 1), xOf = (c) => left + (c + 0.5) * size, zOf = (r) => -(r + 0.5) * size;
	const beside = Math.ceil(SIDES / size), isLow = (k) => high[k] <= CLIMBS[cloth[k]], low = Float32Array.from(high, (one, k) => (isLow(k) ? one : cloth[k] ? CLIMBS[1] : 0)), costs = new Float32Array(columns * rows);
	for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
		let isFree = zOf(r) <= FRONT && !isTaken(xOf(c), zOf(r));
		for (let k = Math.max(r - beside, 0); k <= Math.min(r + beside, rows - 1) && isFree; k++) isFree = isLow(k * columns + c);
		costs[r * columns + c] = isFree ? 1 + low[r * columns + c] * SLOPES : BLOCKED;
	}
	const isFree = (c, r) => c < 0 || c >= columns || (r >= 0 && r < rows && costs[r * columns + c] < BLOCKED);

	// How high the ground is there, between the middles of the squares
	function ground(x, z) {
		const a = clamp((x - left) / size - 0.5, 0, columns - 1.001), b = clamp(-z / size - 0.5, 0, rows - 1.001), c = Math.floor(a), r = Math.floor(b), p = a - c, q = b - r, at = r * columns + c;
		return (low[at] * (1 - p) + low[at + 1] * p) * (1 - q) + (low[at + columns] * (1 - p) + low[at + columns + 1] * p) * q;
	}

	// All the ways to one side, from where she is, or from outside of the panel: what it costs to get to each square, and from which row of the squares before that. side: 1 when she goes to the right
	function waysTo(side, from) {
		const first = from ? column(from.x) : side > 0 ? 0 : columns - 1, sums = new Float32Array(columns * rows).fill(Infinity), came = new Int8Array(columns * rows);
		for (let r = 0; r < rows; r++) if (!from || r === row(from.z)) sums[r * columns + first] = 0;
		for (let c = first + side; c >= 0 && c < columns; c += side) {
			const isThere = from && Math.abs(c - first) * size < NEAR;
			for (let r = 0; r < rows; r++) {
				const k = r * columns + c;
				for (const by of [0, -1, 1]) {
					const one = r + by < 0 || r + by >= rows ? Infinity : sums[(r + by) * columns + c - side] + Math.abs(by) * NEXT;
					if (one < sums[k]) { sums[k] = one; came[k] = by; }
				}
				sums[k] += isThere ? 1 : costs[k];
			}
		}
		// One of them: how far back she is where, and what that costs
		return (goal) => {
			const last = column(goal.x), turns = last - side * Math.round(STRAIGHT / size), end = row(goal.z);
			if ((turns - first) * side < 0) return null;
			let cost = sums[end * columns + turns], r = end;
			if (cost === Infinity) return null;
			for (let c = turns + side; (last - c) * side * size > SIDES * 2; c += side) cost += costs[end * columns + c];
			const back = [];
			for (let c = last; c !== first; c -= side) { back.push(r); if ((turns - c) * side >= 0) r += came[r * columns + c]; }
			back.push(r);
			back.reverse();
			const smooth = back.map((_, k) => { let sum = 0; for (let d = -2; d <= 2; d++) sum += back[clamp(k + d, 0, back.length - 1)]; return zOf(sum / 5); });
			return { cost, at(x) { const k = clamp(((x - xOf(first)) * side) / size, 0, smooth.length - 1), n = Math.min(Math.floor(k), smooth.length - 2); return smooth[n] + (smooth[n + 1] - smooth[n]) * (k - n); } };
		};
	}

	// Places where it is about as high all around, so far to the sides and to the front and back, and hardly anything but cloth
	function even(wide, deep, most) {
		const found = [], a = Math.round(wide / size), b = Math.round(deep / size);
		for (let k = 0; k < TRIES; k++) {
			const c = Math.floor(Math.random() * columns), r = Math.floor(Math.random() * rows);
			if (!cloth[r * columns + c] || c < a || c >= columns - a || r < b || r >= rows - b) continue;
			let least = Infinity, highest = 0, soft = 0, all = 0;
			for (let j = r - b; j <= r + b; j++) for (let i = c - a; i <= c + a; i++) { const one = high[j * columns + i]; least = Math.min(least, one); highest = Math.max(highest, one); soft += cloth[j * columns + i]; all++; }
			if (highest <= CLIMBS[1] && highest - least <= most && soft / all > 0.7 && isFree(c, r)) found.push({ x: xOf(c), z: zOf(r) });
		}
		return found;
	}

	// Places with nothing in the way, and some room to the sides
	const open = () => Array.from({ length: TRIES / 3 }, () => [Math.floor((0.15 + Math.random() * 0.7) * columns), Math.floor(Math.random() * rows)]).filter(([c, r]) => [-4, 0, 4].every((by) => isFree(c + by, r))).map(([c, r]) => ({ x: xOf(c), z: zOf(r) }));

	return {
		ground,
		// How far she gets to both sides of a place, straight on
		ends(x, z) {
			const r = row(z), goes = (side) => { let c = column(x); while (c + side >= 0 && c + side < columns && isFree(c + side, r)) c += side; return c + side < 0 || c + side >= columns ? side * Infinity : xOf(c); };
			return [goes(-1), goes(1)];
		},
		// What she could do next. from: where she is, or null when she is outside. toys: what she can play with. Each idea has its kind, where it is (x, z), to which side she goes for it, and the way.
		ideas({ from = null, toys = [] }) {
			const goals = [
				...toys.map((toy) => ({ ...toy, kind: toy.isBall ? "ball" : "toy" })),
				...even(0.8, 0.5, 0.45).map((spot) => ({ ...spot, kind: "cloth" })),
				...even(2, 0.5, 0.6).map((spot) => ({ ...spot, kind: "bed" })),
				...open().map((spot) => ({ ...spot, kind: "stroll" })),
			];
			return [1, -1].flatMap((side) => {
				const wayTo = waysTo(side, from);
				return [...goals, ...things.map(({ left: a, right: b, z }) => ({ kind: "smell", x: side > 0 ? a : b, z }))].map((goal) => ({ ...goal, side, way: goal.x * side - LENGTH > -half(goal.z) && goal.x * side < half(goal.z) - 1 ? wayTo(goal) : null }));
			}).filter(({ way }) => way && way.cost < BLOCKED);
		},
	};
}
