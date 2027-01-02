// Clothes that lie there, for the hard things. The physics engine doesn't know cloth: in there a boot falls through a jacket as if that wasn't there, and then it looks as if it came up through it.
// So a garment that lies there has a bed: how high it is, place by place, and a bit lower than that, as what lies on it presses it down. In the engine that is a floor for what lies on the garment (engine.js).
// But such a floor has no inside, and what is thin or fast would fall through it. So that is caught here (stop).
// In meters and seconds.
import { axes } from "./space.js?v=1";

export const CELL = 0.04; // how large the places of a bed are
const AROUND = 0.03; // how far around a point it is looked how thick the cloth is there
const FAR = 0.06, FULL = 3; // how far around a point it is cloth, and how much of that there has to be at a place, or that is at the edge of it, and lower
const LEAST = 0.024, GIVES = [[0.3, 0.85, 1], [1, 0.68, 0.5], [Infinity, 0.52, 0]]; // what lies on cloth is at least that high, as there is a front and a back under it. Under what is no heavier than that, kg, how much is left of how thick the cloth is, and how much of how high it hangs there over what is under it
const NONE = -0.08; // where there is no cloth: below the floor
export const IN = 0.004;
const LOST = 0.012, SOON = 0.15, FASTEST = 0.25, TIMES = 4, HOLDS = 0.9; // so far in there the engine has it. What gets in deeper is stopped, and the engine gets it out again. Only what is in there so far that the engine can't is taken out here: how much of that in one step, and m/s at most. How often all the places that touch it are gone through for that, and how well cloth holds on to them
const DENTS = 0.1; // what is round makes a dent, and has to roll out of that: how much slower it gets there, in parts of how soon it would fall. So it stays where the cloth is nearly flat

export const kinds = GIVES.length, kindOf = (kg) => GIVES.findIndex(([most]) => kg <= most); // how many kinds of weight there are, and which of them something is

// How thick a garment is at each of its points, front and back together: how far it is from the lowest to the highest of them that are about there, as seen from above. And how high the lowest one is
export function layers(at) {
	const many = at.length / 3, thick = new Float32Array(many), lows = new Float32Array(many), [x0, x1, z0, z1] = ends(at), wide = Math.floor((x1 - x0) / AROUND) + 1, deep = Math.floor((z1 - z0) / AROUND) + 1;
	const first = new Int32Array(wide * deep).fill(-1), next = new Int32Array(many), place = (k, at0, n) => Math.floor((at[k * 3 + n] - at0) / AROUND); // the points in a box, one after the other
	for (let k = 0; k < many; k++) { const box = place(k, z0, 2) * wide + place(k, x0, 0); next[k] = first[box]; first[box] = k; }
	for (let k = 0; k < many; k++) {
		const x = at[k * 3], y = at[k * 3 + 1], z = at[k * 3 + 2], i = place(k, x0, 0), j = place(k, z0, 2);
		let low = y, high = y;
		for (let q = Math.max(j - 1, 0); q <= Math.min(j + 1, deep - 1); q++) for (let p = Math.max(i - 1, 0); p <= Math.min(i + 1, wide - 1); p++) for (let n = first[q * wide + p]; n >= 0; n = next[n]) {
			const dx = at[n * 3] - x, dz = at[n * 3 + 2] - z, its = at[n * 3 + 1];
			if (dx * dx + dz * dz > AROUND * AROUND) continue;
			if (its < low) low = its; else if (its > high) high = its;
		}
		thick[k] = high - low;
		lows[k] = low;
	}
	return { thick, lows };
}
// How far some points reach: to the left, to the right, to the back and to the front
function ends(at) {
	let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
	for (let k = 0; k < at.length; k += 3) { const x = at[k], z = at[k + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
	return [x0, x1, z0, z1];
}
// at: where the points of a garment are, thick: how thick it is at each of them, and hangs: how high over what it lies on. ground(x, z): how high that is there. Gives how high it is at each place, for each kind of weight.
export function createBed(at, thick, hangs, ground) {
	const [x0, x1, z0, z1] = ends(at), left = Math.floor((x0 - FAR) / CELL) * CELL, back = Math.floor((z0 - FAR) / CELL) * CELL, wide = Math.ceil((x1 + FAR - left) / CELL) + 1, deep = Math.ceil((z1 + FAR - back) / CELL) + 1, soft = new Float32Array(wide * deep), lifts = new Float32Array(wide * deep), much = new Float32Array(wide * deep);
	for (let k = 0; k < at.length; k += 3) {
		const p = (at[k] - left) / CELL, q = (at[k + 2] - back) / CELL, far = FAR / CELL;
		for (let j = Math.ceil(q - far); j <= q + far; j++) for (let i = Math.ceil(p - far); i <= p + far; i++) {
			const off = ((i - p) ** 2 + (j - q) ** 2) / far / far;
			if (off < 1) { const part = (1 - off) ** 2; soft[j * wide + i] += thick[k / 3] * part; lifts[j * wide + i] += hangs[k / 3] * part; much[j * wide + i] += part; }
		}
	}
	const heights = GIVES.map(() => new Float32Array(wide * deep).fill(NONE));
	for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) {
		const n = j * wide + i;
		if (much[n] < FULL / 6) continue;
		const its = soft[n] / much[n], lift = lifts[n] / much[n], edge = Math.min(much[n] / FULL, 1), low = ground(left + i * CELL, back + j * CELL);
		GIVES.forEach(([, part, bears], kind) => { heights[kind][n] = low + (Math.max(Math.min(its, LEAST), its * part) + lift * bears) * edge; });
	}
	return { left, back, wide, deep, heights };
}
// Is that as good as the one before?
export const isSame = (one, other, most = 0.0015) => Boolean(one) && one.left === other.left && one.back === other.back && one.wide === other.wide && one.deep === other.deep && one.heights.every((all, kind) => all.every((high, n) => Math.abs(high - other.heights[kind][n]) < most));
// How high something of this kind lies there on it, or less than nothing. And how steep it is there, to the right and to the front (slope). Between four places there are two triangles, the same as in the engine.
const slope = [0, 0];
function highOn({ left, back, wide, deep, heights }, x, z, kind) {
	const p = (x - left) / CELL, q = (z - back) / CELL, i = Math.floor(p), j = Math.floor(q);
	if (i < 0 || j < 0 || i >= wide - 1 || j >= deep - 1) return NONE;
	const all = heights[kind], u = p - i, v = q - j, n = j * wide + i, a = all[n], b = all[n + 1], c = all[n + wide], d = all[n + wide + 1];
	const isBack = u + v < 1;
	slope[0] = (isBack ? b - a : d - c) / CELL;
	slope[1] = (isBack ? c - a : d - b) / CELL;
	return isBack ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
// How high a hard thing is, place by place, or 0 where it isn't. It is made of parts, each with flat sides: its top is the lowest of those that look up there. one: see hard() in garments.js. wider: so many m around it count, too
export function topsOf({ at: [x, y, z], turned: [r0, r1, r2, r3, r4, r5, r6, r7, r8], reach, parts }, wider = 0) {
	// Each part as it is turned: its middle, how far it reaches, and how high each of its sides is there, and to the right and the front. First come those that look up (ups), and then those that look down
	const all = parts.map(({ sides, middle: [a, b, c], far }) => {
		const ups = [], downs = [];
		for (let s = 0; s < sides.length; s += 4) {
			const u = sides[s], v = sides[s + 1], w = sides[s + 2], nx = r0 * u + r3 * v + r6 * w, ny = r1 * u + r4 * v + r7 * w, nz = r2 * u + r5 * v + r8 * w, up = Math.abs(ny) > 1e-4 ? ny : 1e-4; // what is upright is as good as steep
			(up > 0 ? ups : downs).push(y + (sides[s + 3] + wider) / up, -nx / up, -nz / up);
		}
		return { px: r0 * a + r3 * b + r6 * c, pz: r2 * a + r5 * b + r8 * c, far: (far + wider) ** 2, flat: Float64Array.from([...ups, ...downs]), ups: ups.length };
	});
	return (right, front) => {
		const dx = right - x, dz = front - z;
		let top = 0;
		if (dx * dx + dz * dz > (reach + wider) * (reach + wider)) return top;
		for (const { px, pz, far, flat, ups } of all) {
			if ((dx - px) * (dx - px) + (dz - pz) * (dz - pz) > far) continue;
			let high = Infinity, s = 0;
			for (; s < ups && high > top; s += 3) { const one = flat[s] + flat[s + 1] * dx + flat[s + 2] * dz; if (one < high) high = one; }
			for (; s < flat.length && high > top; s += 3) if (flat[s] + flat[s + 1] * dx + flat[s + 2] * dz > high) high = 0;
			if (high > top) top = high;
		}
		return top;
	};
}

// Goes through the places all over a thing (feet), or the lowest one of a ball: where each is, how high the beds are there, and how steep
function eachFoot(body, { feet, ball, kind }, beds, look) {
	const { x, y, z } = body.translation(), turn = body.rotation(), r = axes([turn.x, turn.y, turn.z, turn.w]);
	for (let k = 0; k < (ball ? 3 : feet.length); k += 3) {
		const a = ball ? 0 : feet[k], b = ball ? 0 : feet[k + 1], d = ball ? 0 : feet[k + 2], px = x + r[0] * a + r[3] * b + r[6] * d, pz = z + r[2] * a + r[5] * b + r[8] * d;
		let high = NONE, right = 0, front = 0;
		for (const bed of beds) { const one = highOn(bed, px, pz, kind); if (one > high) { high = one; [right, front] = slope; } }
		look(px, y + r[1] * a + r[4] * b + r[7] * d - (ball || 0), pz, high, right, front);
	}
}
// How far it is above them, at the place where it is the nearest. Infinity when there is no cloth under it
export function above(body, like, beds) { let least = Infinity; eachFoot(body, like, beds, (x, y, z, high, right, front) => { if (high >= 0) least = Math.min(least, (y - high) / Math.sqrt(1 + right * right + front * front)); }); return least; }

// Stops what would get too far into some beds in the next step: each place of it that would is pushed out a bit, one after the other, some times over, and holds on to the cloth. like: feet, ball and kind, see
// eachFoot(), grips, see made.js, and rolls: how far what is round is from its middle to its side, m. falls: m/s², what the engine adds. isLost: it is in there too far for the engine. Gives if it is then.
export function stop(body, like, beds, falls, step, isLost) {
	const c = body.worldCom(), v = body.linvel(), w = body.angvel(), on = [], holds = Math.sqrt(like.grips) * HOLDS;
	let vx = v.x, vy = v.y - falls * step, vz = v.z, wx = w.x, wy = w.y, wz = w.z, most = -1;
	eachFoot(body, like, beds, (x, y, z, high, right, front) => {
		if (high < 0 || high - y < -0.1) return;
		const ny = 1 / Math.sqrt(1 + right * right + front * front), nx = -right * ny, nz = -front * ny, deep = (high - y) * ny;
		most = Math.max(most, deep);
		const ax = x - c.x, ay = y - c.y, az = z - c.z, wants = deep < IN ? (deep - IN) / step : isLost ? Math.min(((deep - IN) * SOON) / step, FASTEST) : 0; // how fast it has to get out at least
		if ((vx + wy * az - wz * ay) * nx + (vy + wz * ax - wx * az) * ny + (vz + wx * ay - wy * ax) * nz >= wants) return;
		const long = 1 / Math.sqrt(nx * nx + ny * ny), tx = ny * long, ty = -nx * long;
		on.push({ ax, ay, az, wants, pushes: [0, 0, 0], ways: [[nx, ny, nz], [tx, ty, 0], [-nz * ty, nz * tx, nx * ty - ny * tx]], spins: null, gives: null }); // the way out, and two ways along the bed
	});
	if (like.rolls && most > -0.002) {
		const less = DENTS * falls * step, goes = Math.max(1 - less / (Math.hypot(vx, vz) || 1), 0), turns = Math.max(1 - less / like.rolls / (Math.hypot(wx, wy, wz) || 1), 0);
		vx *= goes; vz *= goes; wx *= turns; wy *= turns; wz *= turns;
		body.setLinvel({ x: vx, y: v.y, z: vz }, false);
		body.setAngvel({ x: wx, y: wy, z: wz }, false);
	}
	if (!on.length) return most > LOST;
	// What a push on one of these ways does: to how it turns (spins), and how much faster that place gets on that way (gives)
	const light = 1 / body.mass(), { m11, m12, m13, m22, m23, m33 } = body.effectiveWorldInvInertia();
	for (const one of on) {
		const turns = one.ways.map(([a, b, d]) => [one.ay * d - one.az * b, one.az * a - one.ax * d, one.ax * b - one.ay * a]);
		one.spins = turns.map(([a, b, d]) => [m11 * a + m12 * b + m13 * d, m12 * a + m22 * b + m23 * d, m13 * a + m23 * b + m33 * d]);
		one.gives = turns.map(([a, b, d], k) => light + one.spins[k][0] * a + one.spins[k][1] * b + one.spins[k][2] * d);
	}
	for (let n = 0; n < TIMES; n++) for (const { ax, ay, az, wants, pushes, ways, spins, gives } of on) for (let k = 0; k < 3; k++) {
		const [a, b, d] = ways[k], [p, q, s] = spins[k], speed = (vx + wy * az - wz * ay) * a + (vy + wz * ax - wx * az) * b + (vz + wx * ay - wy * ax) * d, most_ = pushes[0] * holds;
		const push = k ? Math.max(Math.min(pushes[k] - speed / gives[k], most_), -most_) : Math.max(pushes[0] + (wants - speed) / gives[0], 0), more = push - pushes[k];
		pushes[k] = push;
		vx += a * more * light; vy += b * more * light; vz += d * more * light; wx += p * more; wy += q * more; wz += s * more;
	}
	body.setLinvel({ x: vx, y: vy + falls * step, z: vz }, false);
	body.setAngvel({ x: wx, y: wy, z: wz }, false);
	return most > (isLost ? IN * 1.3 : LOST);
}
