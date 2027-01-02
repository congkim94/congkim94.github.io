// Where the cat can go among the things that lie on the floor, and what there is for her to do. She walks over what is low, and around the rest.
// In decimeters: x from the middle of the floor, z to the front. That is 0 at the front edge, so all of the floor is below 0.
const CLIMBS = [0.9, 1.6], SIDES = 0.5; // what is higher than that is in her way: something hard, and clothes. And how far her sides are from her middle
const AHEAD = 2.6, BEHIND = 1.8; // and how far she reaches from there to the front and to the back: nothing that she can't walk over may be there either
export const STRAIGHT = 3;
const NEXT = 0.6, SLOPES = 2.5; // for the last bit she walks straight on. What it costs to go a row nearer or further back, in columns that she walks, and to climb a dm
const BLOCKED = 1e4; // what it costs to go where something is in her way: more than any way around it
const FRONT = -0.9; // no nearer than that, or her paws are cut off at the edge of the panel
const TRIES = 120; // how many places she looks at
const LENGTH = 4.5, NEAR = 1.2; // how long she is when she has something in front of her, from that on: so much of it can be seen in the panel. And how far around her she gets through, whatever is beside her, as she is there already
const STOPS = { ball: 2.4, toy: 2.4, cloth: 2.4, smell: 3, stroll: 1, bed: 0.6 }; // how far in front of each she stops
const TURNS = 2; // and how much further to that side she is when she has turned around, or jumped

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);

// What lies there, seen from above, in squares: the first of them is at the left and at the front. size: how large they are. high: how high it is there, and
// cloth: 1 where that is cloth. isTaken: where she can't go for another reason. half: how far the panel goes to both sides, so far back. things: what stands there, each with its sides (left, right),
// as they are seen from the front, and how far back it is (z).
export function createWays({ size, left, columns, rows, high, cloth, isTaken, half, things }) {
	const column = (x) => clamp(Math.round((x - left) / size - 0.5), 0, columns - 1), row = (z) => clamp(Math.round(-z / size - 0.5), 0, rows - 1), xOf = (c) => left + (c + 0.5) * size, zOf = (r) => -(r + 0.5) * size;
	const beside = Math.ceil(SIDES / size), [before, after] = [AHEAD, BEHIND].map((far) => Math.round(far / size)), isLow = (k) => high[k] <= CLIMBS[cloth[k]], low = Float32Array.from(high, (one, k) => (isLow(k) ? one : cloth[k] ? CLIMBS[1] : 0)), costs = new Float32Array(columns * rows), hard = new Uint8Array(columns * rows); // hard: what stands there, or right beside it, is in her way
	for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
		const at = r * columns + c;
		for (let k = Math.max(r - beside, 0); k <= Math.min(r + beside, rows - 1) && !hard[at]; k++) hard[at] = isLow(k * columns + c) ? 0 : 1;
		costs[at] = !hard[at] && zOf(r) <= FRONT && !isTaken(xOf(c), zOf(r)) ? 1 + low[at] * SLOPES : BLOCKED;
	}
	const isFree = (c, r) => c < 0 || c >= columns || (r >= 0 && r < rows && costs[r * columns + c] < BLOCKED);

	// Is something in the way of all of her, from her nose to her hind legs, when her middle is there and she goes to that side? from: what is nearer than that, in columns, doesn't count
	function isTight(c, r, side, from = -after) {
		for (let by = from; by <= before; by++) { const one = c + by * side; if (one >= 0 && one < columns && hard[r * columns + one]) return true; }
		return false;
	}

	// How high the ground is there, between the middles of the squares
	function ground(x, z) {
		const a = clamp((x - left) / size - 0.5, 0, columns - 1.001), b = clamp(-z / size - 0.5, 0, rows - 1.001), c = Math.floor(a), r = Math.floor(b), p = a - c, q = b - r, at = r * columns + c;
		return (low[at] * (1 - p) + low[at + 1] * p) * (1 - q) + (low[at + columns] * (1 - p) + low[at + columns + 1] * p) * q;
	}

	// All the ways to one side, from where she is, or from outside of the panel: what it costs to get to each square, and from which row of the squares before that. side: 1 when she goes to the right
	function waysTo(side, from, jumps = false) {
		const first = from ? column(from.x + (jumps || from.side !== side ? side * TURNS : 0)) : side > 0 ? 0 : columns - 1, sums = new Float32Array(columns * rows).fill(Infinity), came = new Int8Array(columns * rows);
		for (let r = 0; r < rows; r++) if (!from || r === row(from.z)) sums[r * columns + first] = from && isTight(first, r, side, Math.ceil(NEAR / size)) ? BLOCKED : 0;
		for (let c = first + side; c >= 0 && c < columns; c += side) {
			const near = from ? Math.ceil(NEAR / size) - Math.abs(c - first) : 0; // so many columns further on that ends
			for (let r = 0; r < rows; r++) {
				const k = r * columns + c;
				for (const by of [0, -1, 1]) {
					const one = r + by < 0 || r + by >= rows ? Infinity : sums[(r + by) * columns + c - side] + Math.abs(by) * NEXT;
					if (one < sums[k]) { sums[k] = one; came[k] = by; }
				}
				sums[k] += isTight(c, r, side, near > 0 ? near : -after) ? BLOCKED : near > 0 ? 1 : costs[k];
			}
		}
		// One of them: how far back she is where, and what that costs. From turns on, a column, she goes straight on until last, in this row.
		const wayOn = (cost, turns, last, end) => {
			let r = end;
			const back = [];
			for (let c = last; c !== first; c -= side) { back.push(r); if ((turns - c) * side >= 0) r += came[r * columns + c]; }
			back.push(r);
			back.reverse();
			const smooth = back.map((_, k) => { let sum = 0; for (let d = -2; d <= 2; d++) sum += back[clamp(k + d, 0, back.length - 1)]; return zOf(sum / 5); });
			return { cost, at(x) { const k = clamp(((x - xOf(first)) * side) / size, 0, smooth.length - 1), n = Math.max(Math.min(Math.floor(k), smooth.length - 2), 0); return smooth[n] + ((smooth[n + 1] ?? smooth[n]) - smooth[n]) * (k - n); } };
		};
		return {
			to({ kind, x, z }) {
				const last = column(x), turns = last - side * Math.round((kind === "stroll" ? STOPS.stroll : STRAIGHT) / size), end = row(z);
				if ((turns - first) * side < 0) return null;
				let cost = sums[end * columns + turns];
				for (let c = turns + side; (last - c) * side * size >= STOPS[kind]; c += side) cost += isTight(c, end, side) ? BLOCKED : costs[end * columns + c];
				return cost < BLOCKED ? wayOn(cost, turns, last, end) : null;
			},
			// Out of the panel, or null when there is no way
			out() {
				const last = side > 0 ? columns - 1 : 0;
				let end = 0;
				for (let r = 1; r < rows; r++) if (sums[r * columns + last] < sums[end * columns + last]) end = r;
				const cost = sums[end * columns + last];
				return cost < BLOCKED ? wayOn(cost, last, last, end) : null;
			},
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
		// How much room there is in front of this place, and behind it, as far as she reaches to both sides
		around(x, z) {
			const at = row(z), [first, last] = [column(x - AHEAD), column(x + AHEAD)];
			return [-1, 1].map((by) => {
				for (let r = at; r >= 0 && r < rows; r += by) for (let c = first; c <= last; c++) if (!isLow(r * columns + c)) return Math.max((Math.abs(r - at) - 0.5) * size, 0);
				return by < 0 ? -z : Infinity;
			});
		},
		// How far she gets to both sides, straight on, from where she stops for this idea
		ends({ kind, x, z, side: to }) {
			const r = row(z), goes = (side) => { let c = column(x - to * STOPS[kind]); while (c + side >= 0 && c + side < columns && isFree(c + side, r)) c += side; return c + side < 0 || c + side >= columns ? side * Infinity : xOf(c); };
			return [goes(-1), goes(1)];
		},
		// What she could do next. from: where she is, and to which side she looks (side), or null when she is outside. toys: what she can play with. Each idea has its kind, where it is (x, z), to which side she goes for it, and the way.
		ideas({ from = null, toys = [] }) {
			const goals = [
				...toys.map((toy) => ({ ...toy, kind: toy.isBall ? "ball" : "toy" })),
				...even(0.8, 0.5, 0.45).map((spot) => ({ ...spot, kind: "cloth" })),
				...even(2, 0.5, 0.6).map((spot) => ({ ...spot, kind: "bed" })),
				...open().map((spot) => ({ ...spot, kind: "stroll" })),
			];
			return [1, -1].flatMap((side) => {
				const wayTo = waysTo(side, from);
				return [...goals, ...things.map(({ left: a, right: b, z }) => ({ kind: "smell", x: side > 0 ? a : b, z }))].map((goal) => ({ ...goal, side, way: goal.x * side - LENGTH > -half(goal.z) && goal.x * side < half(goal.z) - 1 ? wayTo.to(goal) : null }));
			}).filter(({ way }) => way);
		},
		// How she gets out of the panel, to this side if she can, or else to the other one. jumps: she takes fright. Without a way she runs straight on then, and else there is none (null).
		leaves(from, side, jumps) {
			const ways = [side, -side].map((one) => ({ side: one, way: waysTo(one, from, jumps).out() }));
			return ways.find(({ way }) => way) || (jumps ? ways[0] : null);
		},
	};
}
