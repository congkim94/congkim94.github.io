// The floor that the things fall on. It goes back from the lower edge of the panel to the wall they come out of, and is seen from
// above: what stands further back is higher up, and looks smaller. Each thing looks for a free place on it. Where there is none any more,
// the ones that have been there longest make room, so that they don't pile up.
// back is how far back something is: 0 at the front, 1 at the wall.
export const TILT = 0.55; // how much what lies on the floor is foreshortened. That is seen from 33 degrees above
export const CM = 3.2; // px that a centimeter is at the front of the floor, when things have their full size
export const RISES = Math.sqrt(1 - TILT ** 2); // how high something looks from there, in parts of how high it is
const DEEP = [91.4, 137], ROOMY = 23000, WIDE = 170; // cm: it is 3 feet deep, and up to 4.5 where it is narrow, so that there is as much of it, cm². And it is no narrower than that, or things are smaller
const FAR = 0.8; // how large a thing looks at the wall, when that is 3 feet away
const FRONT = 7; // px from the front of the floor to the edge of the panel
const APART = 5, EDGE = 5; // px between two things, and between them and the sides
const OFF = 90; // px it would rather go to the side than lie on something hard without its middle on it
const ROWS = 11, ACROSS = 13; // how many places it tries from front to back, and every how many px from side to side

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
const mix = (a, b, t) => a + (b - a) * t;

// The ways a thing can stand: turned so that its middle would have to go up to get any further. circles: what it is made of.
// Gives the angle of each, and how firmly it stands like that.
export function seats(circles) {
	const MANY = 144, high = Array.from({ length: MANY }, (_, k) => { const a = (k / MANY) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return Math.max(...circles.map(([x, y, r]) => x * s + y * c + r)); });
	const size = Math.max(...high);
	return high.flatMap((low, k) => {
		if (low > high[(k + 1) % MANY] || low >= high[(k + MANY - 1) % MANY]) return [];
		const climbs = [1, -1].map((way) => {
			let top = low;
			for (let n = 1; n < MANY / 2; n++) { const next = high[(k + way * n + MANY) % MANY]; if (next < top - size * 0.002) break; top = Math.max(top, next); }
			return (top - low) / size;
		});
		return [{ angle: (k / MANY) * Math.PI * 2, firm: Math.min(...climbs) }];
	}).filter(({ firm }) => firm > 0.03);
}

export function createFloor() {
	let width = 0, front = 0, rise = 0, far = FAR, year = null;

	// How large something looks there.
	const near = (back) => 1 / (1 + back * (1 / far - 1));
	// Where on the screen the floor is, that far back. And how far back it is, there on the screen
	const line = (back) => front - (rise * (1 - near(back))) / (1 - far);
	const backAt = (y) => (1 / clamp(1 - ((front - y) / rise) * (1 - far), far, 1) - 1) / (1 / far - 1);
	// The same as seen from right above, in px of the screen.
	const depth = (back) => (front - line(back)) / TILT, backOf = (deep) => clamp(backAt(front - deep * TILT), 0, 1);

	// What a thing takes of the floor, as circles seen from right above: to the side, to the back, and how large. When it lies flat that is all of its
	// picture, and when it stands it is its foot. sketch: its largest circles. deep: how far it goes back, px. feet: what clothes cover in each of the ways
	// that they can fall, from their middle, px, and ends: how far they reach there to the left, the right and the front. There angle is which of them.
	function ground({ sketch, lies, deep, feet }, x, back, angle) {
		const big = near(back), from = depth(back);
		if (feet) return feet[angle].map(([px, pz, r]) => [x + px * big, from - pz * big, r * big]);
		const c = Math.cos(angle) * big, s = Math.sin(angle) * big, at = sketch.map(([px, py, r]) => [px * c - py * s, px * s + py * c, r * big]);
		if (lies) {
			const low = Math.max(...at.map(([, y, r]) => y + r));
			return at.map(([px, py, r]) => [x + px, from + low - py, r]);
		}
		const left = Math.min(...at.map(([px, , r]) => px - r)), right = Math.max(...at.map(([px, , r]) => px + r)), r = Math.min(deep * big, right - left) / 2, many = Math.ceil((right - left - r * 2) / (r * 1.1)) || 0;
		return Array.from({ length: many + 1 }, (_, k) => [x + mix(left + r, right - r, many ? k / many : 0.5), from + r, r]);
	}
	// The part of the floor that it hides when it stands, as it is higher than its foot goes back.
	function veil(thing, x, back, angle) {
		if (thing.lies || thing.feet) return [];
		const c = Math.cos(angle), s = Math.sin(angle), ends = thing.sketch.map(([px, py, r]) => [px * s + py * c - r, px * s + py * c + r]), big = near(back);
		const tall = (Math.max(...ends.map((one) => one[1])) - Math.min(...ends.map((one) => one[0]))) * big, r = (tall / TILT - thing.deep * big) / 2;
		return r < 5 ? [] : ground(thing, x, back, angle).map(([fx, z, foot]) => [fx, z + foot + r, r]);
	}
	const meets = (feet, x, others) => feet.reduce((sum, [fx, z, r]) => sum + Math.max(0, ...others.map(([tx, tz, tr]) => r + tr - Math.hypot(fx + x - tx, z - tz))), 0);
	// What it costs to put these circles there: how far they lie over what is taken, each as much as that is worth, or over the year or past the wall, px.
	function covers(feet, x, taken, most) {
		let sum = 0;
		for (const [fx, z, r] of feet) {
			const at = fx + x;
			let deep = Math.max(z + r - depth(1) - 16, r - z - 8, 0) * 2;
			if (at + r > year.left && z - r < year.deep) deep = Math.max(deep, Math.min(at + r - year.left, year.deep - z + r) * 9);
			for (const [tx, tz, tr, worth] of taken) {
				const dx = at - tx, dz = z - tz, near_ = r + tr + APART;
				if (dx < near_ && dx > -near_ && dz < near_ && dz > -near_) deep = Math.max(deep, (near_ - Math.sqrt(dx * dx + dz * dz)) * worth);
			}
			sum += deep;
			if (sum > Math.max(most, 0)) break;
		}
		return sum;
	}

	return {
		near, line, backAt, depth, backOf, ground, veil,
		rise: () => rise,
		area: () => width * depth(1) * ((1 + far) / 2), // as much of it as there would be if it was all as near as its front, px²
		// How large things can be in a room like this, 1 at most, so that one that is this wide and high, cm, can stand at the wall: between the sides, and below what is
		// so high over the edge of the panel, px.
		fits(wide, high, across, height) {
			const scale = Math.min(1, across / (WIDE * CM), (across - EDGE * 2) / (wide * CM * FAR));
			return Math.min(scale, (height - FRONT) / (high * CM * FAR + clamp(ROOMY / (across / CM / scale), ...DEEP) * CM * TILT * 0.9));
		},
		measure({ width: wide, height, scale, year: box }) {
			const deep = clamp(ROOMY / (wide / CM / scale), ...DEEP);
			width = wide;
			front = height - FRONT;
			far = 1 / (1 + ((1 / FAR - 1) * deep) / DEEP[0]);
			rise = deep * CM * scale * TILT * 0.9;
			year = { left: box.left, deep: (front - box.top) / TILT };
		},
		// Is this so far to the front that the year is in its way? And does what stands on these circles cover it?
		isInFront: (back) => depth(back) < year.deep,
		hidesYear: (feet) => feet.some(([x, z, r]) => x + r > year.left && z - r < year.deep),
		// The best place for a thing: one that is free, as near to x as can be, or on something that can bear it. What is tall goes to the back, where it
		// hides nothing. When all is taken it is the place where what it covers is worth the least.
		// ways: how it may be turned. others: what is there, as circles and what each is worth, and veils: what that hides. roams: how far from x it may go, px. at: how
		// far back it is now, if it should stay near that. stays: when someone put it there, and it should hardly move. most: it can't go further back.
		// What leans is always at the wall. beds: what it may lie on, each as its circles (on), and whether that is hard, as then its middle has to be on it, or it would
		// tip over the edge. shy: how much it would rather lie next to those.
		find(thing, { x, ways, others, beds = [], shy = 0, veils, roams, at = null, stays = false, most = 1 }) {
			let best = null;
			for (const angle of ways) {
				const c = Math.cos(angle), s = Math.sin(angle), ends = thing.sketch.map(([px, py, r]) => [px * s + py * c - r, px * s + py * c + r]), tall = Math.max(...ends.map((one) => one[1])) - Math.min(...ends.map((one) => one[0])), isLow = thing.lies || thing.feet || tall < 60;
				for (let i = 0; i < (thing.leans ? 1 : ROWS); i++) {
					const back = thing.leans ? 1 : clamp((i + Math.random() * 0.9) / ROWS, 0, most), feet = ground(thing, 0, back, angle), hides = veil(thing, 0, back, angle), its = thing.ends?.[angle].map((one) => one * near(back)), [left, right] = its || [Math.min(...feet.map(([fx, , r]) => fx - r)), Math.max(...feet.map(([fx, , r]) => fx + r))], middle = [0, 1].map((k) => feet.reduce((sum, one) => sum + one[k], 0) / feet.length);
					if (its && line(back) + its[2] > front + 3 && (best || i < ROWS - 1)) continue; // it would be cut off at the lower edge
					if (stays && !thing.leans && Math.abs(back - at) > 0.32) continue;
					const taste = at !== null ? Math.abs(back - at) * (stays ? 480 : 170) : (isLow ? back * 24 : (1 - back) * 70) + Math.random() * 24;
					for (let dx = 0; dx <= roams; dx += ACROSS) for (const side of dx ? [1, -1] : [1]) {
						const to = clamp(x + dx * side, EDGE - left, Math.max(width - EDGE - right, EDGE - left)), far_ = Math.abs(to - x) * (stays ? 2.4 : 0.4) + taste;
						if (best && far_ >= best.cost) continue;
						const over = covers(feet, to, others, best ? (best.cost - far_ - 120) / 5 : Infinity);
						let cost = far_ + (over > 0 ? 120 + over * 5 : meets(feet, to, veils) * 0.8 + meets(hides, to, others) * 0.8);
						for (const { on, isHard } of beds) {
							const much = best && cost >= best.cost ? 0 : meets(feet, to, on);
							if (much > 4) cost += much * shy + (isHard && !on.some(([u, z, r]) => Math.hypot(to + middle[0] - u, middle[1] - z) < r) ? OFF : 0);
						}
						if (!best || cost < best.cost) best = { x: to, back, angle, isFree: over === 0, cost };
					}
				}
			}
			return best;
		},
	};
}
