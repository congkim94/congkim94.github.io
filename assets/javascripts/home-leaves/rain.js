// The water on the window when it rains.
//
// Drops land all over the glass, most of them tiny. They cling where they land, and the ones
// that touch become one. A drop that grows too heavy to hold lets go and runs down, never
// quite straight and never at one speed: it sticks, slips, and takes in every drop it meets.
// It leaves a thin trail that dries slowly, with small beads in it, and when it has given
// too much away it stops and clings again.
//
// Lengths are css px on the pane: x from the middle of the window, y up from there. All sizes
// grow with the tree. They are larger than life, since a shadow this soft would swallow them.

const WIDE = 256; // drops, or lengths of trail, in one row of the texture
const ROWS = 6;
const DROPS = 640; // the most there is room for, of each
const TRAILS = WIDE * ROWS - DROPS;
const STEP = 1 / 60, LEAP = 1 / 25; // seconds from one look at the water to the next, and while catching up
const BEFORE = 14; // seconds it has been raining when the page opens

// How it rains on the shadow of the window. The view out of the window (home-view) has its own.
//   usual   css px, the length of a leaf where a drop has the size given here
//   lands   drops a second, on a window of 400 by 900, and the most their size varies
//   comes   seconds between drops heavy enough to run, over 400
//   lasts   seconds a trail takes to dry
const SHADOW = { usual: 14, lands: 34, varies: 2.7, comes: 0.72, lasts: [6, 11] };

export function pane(kind) {
	const { usual, lands, varies, comes: every, lasts } = { ...SHADOW, ...kind };
	let seed = 4242;
	const chance = (low = 0, high = 1) => {
		seed = (seed * 16807) % 2147483647;
		return low + ((high - low) * seed) / 2147483647;
	};
	const numbers = new Float32Array(WIDE * ROWS * 2 * 4);
	let drops = [];
	let trails = [];
	let half = 0, low = 0, high = 0, unit = 1; // how far the pane reaches, and the scale
	let time = null;
	let due = 0; // drops that should have landed by now
	let comes = 0; // seconds until the next one runs in from above
	let count = 0;

	const grown = (one, other) => Math.cbrt(one ** 3 + other ** 3);
	// The smaller a drop, the sooner it dries. It keeps the glass from filling up.
	const drying = (r) => 0.13 * unit * Math.min((1.6 * unit) / r, 2) ** 2;
	const hold = () => chance(5.2, 7.2) * unit; // how large a drop can grow before it lets go

	function add(x, y, r) {
		if (drops.length === DROPS) return null;
		const drop = { x, y, r, hold: hold(), runs: false, speed: 0, pace: 1, turn: 0, turns: 0, change: 0, bend: 0, bead: 0, from: null, lasts: 0, age: 0, id: chance(0, 6.28) };
		drops.push(drop);
		return drop;
	}

	// The smaller of two drops goes into the larger.
	function join(into, drop) {
		const share = drop.r ** 3 / (into.r ** 3 + drop.r ** 3);
		if (!into.runs) {
			into.x += (drop.x - into.x) * share;
			into.y += (drop.y - into.y) * share;
		}
		into.r = grown(into.r, drop.r);
		drop.r = 0;
	}

	// Whatever this drop now touches.
	function gather(drop) {
		for (const other of drops) {
			const x = other.x - drop.x;
			if (x > 14 * unit || x < -14 * unit || other === drop || !other.r) continue;
			const y = other.y - drop.y, near = (drop.r + other.r) * 0.86;
			if (x * x + y * y > near * near) continue;
			if (other.r > drop.r && !drop.runs) return join(other, drop);
			join(drop, other);
		}
	}

	function run(drop, long) {
		drop.lasts ||= chance(...lasts);
		drop.change -= long;
		if (drop.change <= 0) {
			drop.change = chance(0.12, 0.55);
			drop.pace = chance() < 0.2 ? 0.06 : chance(0.5, 1.5); // now and then it all but stops
		}
		const speed = Math.max(drop.r / unit - 2.4, 0.2) * 16 * unit * drop.pace;
		drop.speed += (speed - drop.speed) * long * 7;
		const far = drop.speed * long;
		drop.bend -= far;
		if (drop.bend <= 0) {
			drop.bend = chance(8, 30) * unit;
			drop.turns = chance(-0.32, 0.32);
		}
		drop.turn += (drop.turns - drop.turn) * Math.min(far / (7 * unit), 1);
		drop.x += far * drop.turn;
		drop.y -= far;
		drop.r -= far * 0.005;
		drop.from ||= [drop.x, drop.y];
		if (drop.from[1] - drop.y > 6 * unit) {
			if (trails.length === TRAILS) trails.shift();
			trails.push({ from: drop.from, to: [drop.x, drop.y], wide: drop.r * (0.72 + 0.16 * Math.sin(drop.y * 0.08)), age: 0, lasts: drop.lasts });
			drop.from = [drop.x, drop.y];
		}
		drop.bead -= far;
		if (drop.bead <= 0) {
			drop.bead = chance(14, 50) * unit;
			add(drop.x + chance(-0.3, 0.3) * drop.r, drop.y + drop.r * 2.1, chance(0.8, 1.9) * unit);
		}
		gather(drop);
		if (drop.r < 3 * unit) Object.assign(drop, { runs: false, speed: 0, from: null, lasts: 0, hold: hold() });
	}

	function step(long) {
		const wide = (2 * half) / 400;
		for (due += lands * long * wide * ((high - low) / 900); due > 1; due--) {
			const drop = add(chance(-half, half), chance(low, high), (0.9 + varies * chance() ** 3) * unit);
			if (drop) gather(drop);
		}
		comes -= long;
		if (comes <= 0) {
			comes = (chance(0.4, 1.6) * every) / wide;
			// Half of them come from higher up on the window.
			const drop = add(chance(-half, half), chance() < 0.5 ? high : chance(low + 0.3 * (high - low), high), chance(4.2, 6.2) * unit);
			if (drop) drop.hold = 0;
		}
		const all = drops.length;
		let gone = 0;
		for (let i = 0; i < all; i++) {
			const drop = drops[i];
			drop.age += long;
			if (drop.r && !drop.runs) drop.r -= drying(drop.r) * long;
			if (drop.r < 0.5 * unit || drop.y < low) drop.r = 0;
			else if (drop.runs || drop.r > drop.hold) {
				drop.runs = true;
				run(drop, long);
			}
			if (!drop.r) gone++;
		}
		if (gone) drops = drops.filter((drop) => drop.r);
		for (const trail of trails) trail.age += long;
		if (trails.length && trails.some((trail) => trail.age > trail.lasts)) trails = trails.filter((trail) => trail.age < trail.lasts);
	}

	return {
		numbers,
		wide: WIDE * 2,
		high: ROWS,
		get count() { return count; },
		// Brings the water up to this moment, and writes it down for the graphics card: where it
		// is, how large and how drawn out and whether it runs, and for a trail where it ends and how wet it still is.
		at(now, size, middle, reach, open) {
			const was = half * (high - low);
			half = open + 10;
			low = -middle / reach - 20;
			high = size.height - middle;
			unit = size.round / usual;
			const fresh = time === null || half * (high - low) > was * 1.25; // a new pane, or a much larger one
			if (fresh) {
				drops = [];
				trails = [];
				time = now - BEFORE;
			}
			if (now - time > 2 * BEFORE) time = now - BEFORE; // nobody was looking
			while (now - time > STEP / 2) {
				const long = now - time > 1 ? LEAP : STEP;
				step(long);
				time += long;
			}

			let n = 0;
			for (const { x, y, r, runs, speed, age, id } of drops) {
				const pops = Math.min(age / 0.1, 1);
				numbers.set([x, y, r * pops * (2 - pops), 0.12 + 0.05 * Math.min(r / unit, 6) + Math.min((speed / unit) * 0.01, 0.8), 0, runs ? 1 : 0, 0, id], 8 * n++);
			}
			for (const { from, to, wide, age, lasts } of trails) numbers.set([...from, wide, 1 - age / lasts, 1, ...to, 0], 8 * n++);
			count = n;
			return numbers;
		},
	};
}
