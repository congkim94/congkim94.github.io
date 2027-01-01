// The floor that the things fall on. It goes back 3 feet from the lower edge of the panel to the wall they come out of,
// and is seen from above: what stands further back is higher up, and looks smaller. Each thing looks for a free place
// on it, so that they only come to lie on each other once it is full.
// back is how far back something is: 0 at the front, 1 at the wall.
export const TILT = 0.55; // how much what lies on the floor is foreshortened. That is seen from 33 degrees above
export const CM = 3.2; // px that a centimeter is at the front of the floor, when things have their full size
export const RISES = Math.sqrt(1 - TILT ** 2); // how high something looks from there that lies on it, in parts of how high it is
const DEPTH = 91.4 * CM; // px: 3 feet
const FAR = 0.8; // how large a thing looks at the wall
const FRONT = 7; // px from the front of the floor to the edge of the panel
const APART = 5, EDGE = 3; // px between two things, and between them and the sides
const ROWS = 9, ACROSS = 15; // how many places it tries from front to back, and every how many px from side to side

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
const mix = (a, b, t) => a + (b - a) * t;

// How large something looks there.
export const nearness = (back) => 1 / (1 + back * (1 / FAR - 1));
// How large things can be, 1 at most, so that one that is this wide and high, px, can stand at the wall: between the sides, and below what is
// so high over the edge of the panel.
export const fits = (wide, high, width, height) => Math.min(1, (width - EDGE * 2) / (wide * FAR), (height - FRONT) / (high * FAR + DEPTH * TILT * 0.9));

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
	let width = 0, front = 0, rise = 0, year = null, glow = null;

	// Where on the screen the floor is, that far back. And how far back it is, there on the screen
	const line = (back) => front - (rise * (1 - nearness(back))) / (1 - FAR);
	const backAt = (y) => (1 / clamp(1 - ((front - y) / rise) * (1 - FAR), FAR, 1) - 1) / (1 / FAR - 1);
	// The same as seen from right above, in px of the screen.
	const depth = (back) => (front - line(back)) / TILT, backOf = (deep) => clamp(backAt(front - deep * TILT), 0, 1);

	// What a thing takes of the floor, as circles seen from right above. When it lies flat that is all of its picture, and
	// when it stands it is its foot. sketch: its largest circles. deep: how far it goes back, px. heaps: what clothes cover in the end, for each
	// way they can come down, and gone: how far they have got from where they touched it, px.
	function ground({ sketch, lies, deep, heaps, gone }, x, back, angle) {
		const big = nearness(back), from = depth(back), c = Math.cos(angle) * big, s = Math.sin(angle) * big;
		if (heaps) {
			const { middle, feet } = heaps.reduce((best, one) => (Math.cos(one.angle - angle) > Math.cos(best.angle - angle) ? one : best));
			return feet.map(([px, pz, r]) => [x + (middle + px - gone[0]) * big, from + (pz - gone[1]) * big, r * big]);
		}
		const at = sketch.map(([px, py, r]) => [px * c - py * s, px * s + py * c, r * big]);
		if (lies) {
			const low = Math.max(...at.map(([, y, r]) => y + r));
			return at.map(([px, py, r]) => [x + px, from + low - py, r]);
		}
		const left = Math.min(...at.map(([px, , r]) => px - r)), right = Math.max(...at.map(([px, , r]) => px + r)), r = Math.min(deep * big, right - left) / 2, many = Math.ceil((right - left - r * 2) / (r * 1.1)) || 0;
		return Array.from({ length: many + 1 }, (_, k) => [x + mix(left + r, right - r, many ? k / many : 0.5), from + r, r]);
	}
	// The part of the floor that it hides when it stands, as it is higher than its foot goes back.
	function veil(thing, x, back, angle) {
		if (thing.lies) return [];
		const c = Math.cos(angle), s = Math.sin(angle), ends = thing.sketch.map(([px, py, r]) => [px * s + py * c - r, px * s + py * c + r]), big = nearness(back);
		const tall = (Math.max(...ends.map((one) => one[1])) - Math.min(...ends.map((one) => one[0]))) * big, r = (tall / TILT - thing.deep * big) / 2;
		return r < 5 ? [] : ground(thing, x, back, angle).map(([fx, z, foot]) => [fx, z + foot + r, r]);
	}
	const meets = (feet, x, others) => feet.reduce((sum, [fx, z, r]) => sum + Math.max(0, ...others.map(([tx, tz, tr]) => r + tr - Math.hypot(fx + x - tx, z - tz))), 0);
	// How far these circles lie over what is taken, over the year or past the wall, px.
	function covers(feet, x, taken, most) {
		let sum = 0;
		for (const [fx, z, r] of feet) {
			const at = fx + x;
			let deep = Math.max(z + r - depth(1) - 14, r - z - 8, 0);
			if (at + r > year.left && z - r < year.deep) deep = Math.max(deep, Math.min(at + r - year.left, year.deep - z + r));
			for (const [tx, tz, tr] of taken) {
				const dx = at - tx, dz = z - tz, near = r + tr + APART;
				if (dx < near && dx > -near && dz < near && dz > -near) deep = Math.max(deep, near - Math.sqrt(dx * dx + dz * dz));
			}
			sum += deep;
			if (sum > Math.max(most, 0)) break;
		}
		return sum;
	}

	return {
		line, backAt, depth, backOf, ground, veil,
		measure({ width: wide, height, scale, year: box }) {
			width = wide;
			front = height - FRONT;
			rise = DEPTH * scale * TILT * 0.9;
			year = { left: box.left, deep: (front - box.top) / TILT };
			glow = null;
		},
		// Is this so far to the front that the year is in its way? And does what stands on these circles cover it?
		isInFront: (back) => depth(back) < year.deep,
		hidesYear: (feet) => feet.some(([x, z, r]) => x + r > year.left && z - r < year.deep),
		// The best place for a thing: one that is free, as near to x as can be. What is tall goes to the back, where it
		// hides nothing. When all is taken it is the place where it covers the least.
		// ways: how it may be turned. others: what is there, as circles, and veils: what that hides. roams: how far from x it may go, px. at: how
		// far back it is now, if it should stay near that. stays: when someone put it there, and it should hardly move. most: it can't go further back.
		// What leans is always at the wall.
		find(thing, { x, ways, others, veils, roams, at = null, stays = false, most = 1 }) {
			let best = null;
			for (const angle of ways) {
				const c = Math.cos(angle), s = Math.sin(angle), ends = thing.sketch.map(([px, py, r]) => [px * s + py * c - r, px * s + py * c + r]), tall = Math.max(...ends.map((one) => one[1])) - Math.min(...ends.map((one) => one[0]));
				for (let i = 0; i < (thing.leans ? 1 : ROWS); i++) {
					const back = thing.leans ? 1 : clamp((i + Math.random() * 0.9) / ROWS, 0, most), feet = ground(thing, 0, back, angle), hides = veil(thing, 0, back, angle), left = Math.min(...feet.map(([fx, , r]) => fx - r)), right = Math.max(...feet.map(([fx, , r]) => fx + r));
					if (stays && !thing.leans && Math.abs(back - at) > 0.32) continue;
					const taste = at !== null ? Math.abs(back - at) * (stays ? 480 : 170) : (thing.lies || tall < 60 ? back * 24 : (1 - back) * 70) + Math.random() * 24;
					for (let dx = 0; dx <= roams; dx += ACROSS) for (const side of dx ? [1, -1] : [1]) {
						const to = clamp(x + dx * side, EDGE - left, Math.max(width - EDGE - right, EDGE - left)), far = Math.abs(to - x) * (stays ? 2.4 : 0.4) + taste;
						if (best && far >= best.cost) continue;
						const over = covers(feet, to, others, best ? (best.cost - far - 200) / 5 : Infinity), cost = far + (over > 0 ? 200 + over * 5 : meets(feet, to, veils) * 0.8 + meets(hides, to, others) * 0.8);
						if (!best || cost < best.cost) best = { x: to, back, angle, isFree: over === 0, cost };
					}
				}
			}
			return best;
		},

		// --- How it looks: light that falls on it, and what stands on it throws a shadow.
		light(paint, much) {
			if (much <= 0) return;
			const middle = line(0.45), wide = width * 0.78;
			if (!glow) {
				glow = paint.createRadialGradient(0, 0, 0, 0, 0, wide);
				[[0, 0.075], [0.35, 0.052], [0.7, 0.016], [1, 0]].forEach(([at, alpha]) => glow.addColorStop(at, `rgba(255, 250, 242, ${alpha})`));
			}
			paint.save();
			paint.globalAlpha = much;
			paint.translate(width / 2, middle);
			paint.scale(1, (rise * 1.1) / wide);
			paint.fillStyle = glow;
			paint.fillRect(-width, -wide, width * 2, wide * 2);
			paint.restore();
		},
		// The light that falls on it out of a tear: from how high up, the wider and the weaker.
		shine(paint, { much, x, y }) {
			if (much <= 0) return;
			const at = line(0.5), high = Math.max(at - y, 0), wide = 90 + high * 0.66;
			paint.globalAlpha = much * clamp(210 / (high + 130), 0.35, 1) * 0.23;
			paint.drawImage(blot("255, 252, 247"), x - wide, at - wide * 0.4, wide * 2, wide * 0.8);
			paint.globalAlpha = 1;
		},
		shadow(paint, x, y, wide, high, alpha) {
			paint.globalAlpha = alpha;
			paint.drawImage(blot("0, 0, 0"), x - wide, y - high, wide * 2, high * 2);
			paint.globalAlpha = 1;
		},
	};
}

// A round, soft spot.
const spots = {};
function blot(color) {
	if (spots[color]) return spots[color];
	const spot = (spots[color] = Object.assign(document.createElement("canvas"), { width: 96, height: 96 })), on = spot.getContext("2d"), fade = on.createRadialGradient(48, 48, 0, 48, 48, 48);
	for (let k = 0; k <= 8; k++) fade.addColorStop(k / 8, `rgba(${color}, ${(1 - (k / 8) ** 2) ** 2})`);
	on.fillStyle = fade;
	on.fillRect(0, 0, 96, 96);
	return spot;
}
