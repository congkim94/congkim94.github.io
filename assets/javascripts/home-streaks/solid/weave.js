// Live cloth: a net of points that is held together by its threads, and falls over whatever is there. In many small steps each point first goes where its weight takes it, and
// then everything is put right: the threads keep their length, what is folded stays apart, and nothing is inside of something hard.
// Cloth left alone ends up as a rag. So a guide (garments.js) says how this one lies on an empty floor: where a point can get there, it does, and the rest hangs.
// In meters and seconds. This is the most work there is on the page, so it is written to be quick: all numbers are in long lists, three for each point.
import { FALLS } from "./engine.js?v=1";

const STEPS = 7; // small steps in one
const THICK = 0.011, THIN = 0.017, SLIM = 0.045; // how far cloth stays away from what is hard, and from what is as slim as a handle, which would slip through between two points
const APART = 0.011, CELL = 0.022, LOOKS = 3; // how far two layers stay apart, how large the boxes are that they are looked for in, and every how many steps
const BEHIND = 0.3, UNDER = 0.035, BETWEEN = 0.007, ASIDE = 0.1; // m that the back of a garment is behind its front at most, and another layer of the front, how far they stay apart, and how far they can have slid along each other for that
const HOLDS = 0.75, FLOOR = 0.9; // how well what is hard holds on to cloth, and how well the floor does
const LOW = 0.003, RISES = 0.01, FASTEST = 6; // m above the floor that it lies, m that it is lifted in a small step at most, when what it lies on is higher than it was, and m/s that it can be fast
const AIR = 1.1, TIRES = 2.2; // how much the air slows it down, per second, and how much more when it has come down
const LEADS = 26, FIRMLY = 11, NEARLY = 0.07, CARRIED = 0.04; // how soon the guide brings a point to its place, and how hard it pulls, m/s². To the sides only a point that is no higher over that than so many m. And m from its place from where on what is under it there carries it
const EASES = 5; // how soon it takes another shape, per second
const STILL = 0.014, HARDLY = 0.12, RESTS = 0.3; // m/s. When its points are no faster than that, all in all, and none of them faster than that, for so long, it has come to rest
const TIRING = 1.6, LONGEST = 3.5; // seconds after which hardly anything moves any more, and after which it stays as it is

// What keeps a garment together: its threads (tight), and what makes it stiff over a fold, and over several. Each as two points, and how hard it gives way when it is pushed together and when it is
// pulled. And which layer is over which (layers). hang: how it hangs, in which nothing is folded. bends and wide: how stiff it is over a fold, and as a whole, 0 to 1.
export function threads({ points, of, index, hang }, { bends, wide }) {
	const corners = Uint16Array.from(index, (k) => of[k]), edges = new Map(), beside = Array.from({ length: points }, () => new Set());
	for (let t = 0; t < corners.length; t += 3) for (let i = 0; i < 3; i++) {
		const a = corners[t + i], b = corners[t + ((i + 1) % 3)], key = a < b ? a * 65536 + b : b * 65536 + a;
		if (!edges.has(key)) edges.set(key, []);
		edges.get(key).push(corners[t + ((i + 2) % 3)]);
		beside[a].add(b); beside[b].add(a);
	}
	const far = (a, b) => Math.hypot(hang[a * 3] - hang[b * 3], hang[a * 3 + 1] - hang[b * 3 + 1], hang[a * 3 + 2] - hang[b * 3 + 2]), tight = [], stiff = [];
	for (const [key, ends] of edges) {
		tight.push([Math.floor(key / 65536), key % 65536, 1, 1]);
		if (ends.length === 2 && ends[0] !== ends[1]) stiff.push([...ends, bends, bends * 0.3]);
	}
	// Across a hand's breadth, so that it keeps its shape as a whole
	for (let a = 0; a < points; a += 2) {
		let edge = [a];
		const seen = new Set(edge);
		for (let n = 0; n < 4; n++) { const next = []; for (const one of edge) for (const two of beside[one]) if (!seen.has(two)) { seen.add(two); next.push(two); } edge = next; }
		for (let n = 0; n < 3 && edge.length; n++) { const b = edge[Math.floor(((n + 0.5) / 3) * edge.length)]; if (far(a, b) > 0.04) stiff.push([a, b, wide, wide * 0.15]); }
	}
	const listed = (all) => {
		for (let k = all.length - 1; k > 0; k--) { const n = (k * 7919) % (k + 1); [all[k], all[n]] = [all[n], all[k]]; } // in no order, or it would pull to one side
		return { from: Int32Array.from(all, (one) => one[0] * 3), to: Int32Array.from(all, (one) => one[1] * 3), pushed: Float64Array.from(all, (one) => one[2] * 0.5), pulled: Float64Array.from(all, (one) => one[3] * 0.5) };
	};
	return { corners, beside, tight: listed(tight), stiff: listed(stiff), layers: layered(points, hang, corners, beside) };
}
// Which way the cloth faces at each of its points, as long as the cloth around that is large
function facing(at, corners, out) {
	out.fill(0);
	for (let t = 0; t < corners.length; t += 3) {
		const a = corners[t] * 3, b = corners[t + 1] * 3, c = corners[t + 2] * 3, ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2];
		const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
		out[a] += x; out[a + 1] += y; out[a + 2] += z; out[b] += x; out[b + 1] += y; out[b + 2] += z; out[c] += x; out[c + 1] += y; out[c + 2] += z;
	}
	return out;
}
// What is right behind each point: the back of the garment, which faces the other way, or another layer of the front, as of a blazer. As the two points, and 1 when both face the same way, or else -1.
function layered(points, hang, corners, beside) {
	const out = facing(hang, corners, new Float64Array(points * 3)), found = new Map();
	for (let k = 0; k < points * 3; k += 3) { const long = Math.hypot(out[k], out[k + 1], out[k + 2]) || 1; out[k] /= long; out[k + 1] /= long; out[k + 2] /= long; }
	for (let k = 0; k < points * 3; k += 3) {
		let near = null;
		for (const way of [-1, 1]) {
			let best = -1, least = (way < 0 ? BEHIND : UNDER) ** 2;
			for (let n = 0; n < points * 3; n += 3) {
				if ((out[k] * out[n] + out[k + 1] * out[n + 1] + out[k + 2] * out[n + 2]) * way < 0.3) continue;
				const x = hang[n] - hang[k], y = hang[n + 1] - hang[k + 1], z = hang[n + 2] - hang[k + 2], deep = -(x * out[k] + y * out[k + 1] + z * out[k + 2]);
				if (deep <= (way < 0 ? 0 : 0.002)) continue;
				const far = (x * x + y * y + z * z - deep * deep) * 9 + deep * deep; // rather right behind it than near
				if (far >= least) continue;
				if (way > 0) { // what is only a few threads away is the same layer
					if (!near) { near = new Set([k / 3]); for (let edge = [k / 3], i = 0; i < 5; i++) { const next = []; for (const one of edge) for (const two of beside[one]) if (!near.has(two)) { near.add(two); next.push(two); } edge = next; } }
					if (near.has(n / 3)) continue;
				}
				least = far;
				best = n;
			}
			if (best >= 0 && !beside[k / 3].has(best / 3)) found.set(way < 0 ? Math.min(k, best) * 65536 + Math.max(k, best) : k * 65536 + best, [k, best, way]);
		}
	}
	return Int32Array.from([...found.values()].flat());
}

// Where something hard is in the middle of a step: so it pushes what is in its way, and doesn't jump over that.
const midway = ({ from, at, turned, ...rest }, part, seconds) => ({ ...rest, at: at.map((one, k) => from.at[k] + (one - from.at[k]) * part), turned: turned.map((one, k) => from.turned[k] + (one - from.turned[k]) * part), speed: at.map((one, k) => (one - from.at[k]) / seconds) });

// Which way one layer is from the other. Where they have slid too far along each other that isn't known. out: which way the cloth faces
function order(at, corners, layers, out, ways) {
	facing(at, corners, out);
	for (let m = 0; m < layers.length; m += 3) {
		const a = layers[m], b = layers[m + 1], way = layers[m + 2], p = 1 / (Math.sqrt(out[a] ** 2 + out[a + 1] ** 2 + out[a + 2] ** 2) + 1e-12), q = 1 / (Math.sqrt(out[b] ** 2 + out[b + 1] ** 2 + out[b + 2] ** 2) + 1e-12);
		let x = out[a] * p + out[b] * q * way, y = out[a + 1] * p + out[b + 1] * q * way, z = out[a + 2] * p + out[b + 2] * q * way;
		const long = Math.sqrt(x * x + y * y + z * z), dx = at[a] - at[b], dy = at[a + 1] - at[b + 1], dz = at[a + 2] - at[b + 2], part = long > 1 ? 1 / long : 0;
		x *= part; y *= part; z *= part;
		const deep = dx * x + dy * y + dz * z, isFar = dx * dx + dy * dy + dz * dz - deep * deep > ASIDE * ASIDE;
		ways[m] = isFar ? 0 : x; ways[m + 1] = isFar ? 0 : y; ways[m + 2] = isFar ? 0 : z;
	}
}
// How long all that holds it together is in one of its shapes, and how far its layers are apart there.
export function shaped({ corners, tight, stiff, layers }, at) {
	const ways = new Float64Array(layers.length), long = ({ from, to }) => Float64Array.from(from, (a, e) => Math.hypot(at[a] - at[to[e]], at[a + 1] - at[to[e] + 1], at[a + 2] - at[to[e] + 2]));
	order(at, corners, layers, new Float64Array(at.length), ways);
	return { at, tight: long(tight), stiff: long(stiff), apart: Float64Array.from({ length: layers.length / 3 }, (_, k) => {
		const [a, b] = [layers[k * 3], layers[k * 3 + 1]], way = ways.slice(k * 3, k * 3 + 3);
		return way.some(Boolean) ? Math.min(way.reduce((sum, one, n) => sum + (at[a + n] - at[b + n]) * one, 0), BETWEEN) : BETWEEN;
	}) };
}

// net: see threads(). at: where its points are, and fast: how fast they are.
export function createWeave(net, at, fast) {
	const { beside, corners, layers, stiff, tight } = net, many = at.length / 3;
	const size = many * 3, began = new Float64Array(size), was = new Float64Array(size), out = new Float64Array(size), ways = new Float64Array(layers.length), lows = new Float64Array(many);
	const held = new Uint8Array(many), under = new Uint8Array(many), by = new Float64Array(size), touched = new Map(); // what touches each point, and the way that it pushes that. And for each hard thing which points are near which part of it, and on which side of that
	const pairs = new Uint16Array(many * 16), limits = new Float32Array(many * 8), boxes = new Int32Array(4096), next = new Int32Array(many), box = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 4095;
	let count = 0, calm = 0, turn = 0, age = 0, moved = 0, isHeld = false; // the last one: something hard, or what it lies on, touches it
	let now = null, goal = null; // how long all is at the moment, and in the shape that it takes little by little, as shaped() gives it

	const outs = () => order(at, corners, layers, out, ways);
	// What is over something stays over it.
	function keepOrder() {
		for (let m = 0; m < layers.length; m += 3) {
			const x = ways[m], y = ways[m + 1], z = ways[m + 2];
			if (x === 0 && y === 0 && z === 0) continue;
			const a = layers[m], b = layers[m + 1], lacks = now.apart[m / 3] - ((at[a] - at[b]) * x + (at[a + 1] - at[b + 1]) * y + (at[a + 2] - at[b + 2]) * z);
			if (lacks <= 0) continue;
			const part = Math.min(lacks, 0.01) * 0.3;
			at[a] += x * part; at[a + 1] += y * part; at[a + 2] += z * part;
			at[b] -= x * part; at[b + 1] -= y * part; at[b + 2] -= z * part;
		}
	}
	// Which points are so near to each other, without being next to each other in the cloth, that they may touch soon
	function look() {
		boxes.fill(-1);
		count = 0;
		for (let k = 0; k < many; k++) {
			const px = at[k * 3], py = at[k * 3 + 1], pz = at[k * 3 + 2], x = Math.floor(px / CELL), y = Math.floor(py / CELL), z = Math.floor(pz / CELL);
			for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) for (let n = boxes[box(x + i, y + j, z + l)]; n >= 0; n = next[n]) {
				const dx = at[n * 3] - px, dy = at[n * 3 + 1] - py, dz = at[n * 3 + 2] - pz;
				if (dx * dx + dy * dy + dz * dz >= CELL * CELL || count >= pairs.length || beside[k].has(n)) continue;
				limits[count / 2] = Math.min(Math.hypot(goal.at[k * 3] - goal.at[n * 3], goal.at[k * 3 + 1] - goal.at[n * 3 + 1], goal.at[k * 3 + 2] - goal.at[n * 3 + 2]), APART);
				pairs[count++] = k; pairs[count++] = n;
			}
			const here = box(x, y, z);
			next[k] = boxes[here]; boxes[here] = k;
		}
	}
	function fall(h, slow, slower, guide) {
		for (let k = 0; k < size; k += 3) {
			let x = 0, y = -FALLS, z = 0, tires = slow;
			if (guide) {
				const { goes, speed, much } = guide, gx = goes[k] - at[k], gy = goes[k + 1] - at[k + 1], gz = goes[k + 2] - at[k + 2], low = Math.min(Math.max(1 + (gy + NEARLY) / NEARLY, 0), 1) * much; // 1 when it is as low as that, and 0 high above it
				if (low > 0) {
					let ax = (gx * LEADS + (speed[k] - fast[k]) * 2) * LEADS * low, ay = (gy * LEADS + (speed[k + 1] - fast[k + 1]) * 2) * LEADS * low, az = (gz * LEADS + (speed[k + 2] - fast[k + 2]) * 2) * LEADS * low;
					const hard = Math.sqrt(ax * ax + ay * ay + az * az), most = held[k / 3] ? FIRMLY * 0.25 : FIRMLY;
					if (hard > most) { ax *= most / hard; ay *= most / hard; az *= most / hard; }
					x += ax; y += ay + FALLS * much * Math.max(1 - Math.sqrt(gx * gx + gy * gy + gz * gz) / CARRIED, 0); z += az;
				}
				tires = slower;
			}
			fast[k] = (fast[k] + x * h) * tires; fast[k + 1] = (fast[k + 1] + y * h) * tires; fast[k + 2] = (fast[k + 2] + z * h) * tires;
			was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2];
			at[k] += fast[k] * h; at[k + 1] += fast[k + 1] * h; at[k + 2] += fast[k + 2] * h;
		}
	}
	function hold({ from, to, pushed, pulled }, long) {
		for (let e = 0; e < from.length; e++) {
			const a = from[e], b = to[e], dx = at[b] - at[a], dy = at[b + 1] - at[a + 1], dz = at[b + 2] - at[a + 2], far = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, off = far - long[e], part = (off / far) * (off < 0 ? pushed[e] : pulled[e]), x = dx * part, y = dy * part, z = dz * part;
			at[a] += x; at[a + 1] += y; at[a + 2] += z;
			at[b] -= x; at[b + 1] -= y; at[b + 2] -= z;
		}
	}
	function unstick() {
		for (let i = 0; i < count; i += 2) {
			const a = pairs[i] * 3, b = pairs[i + 1] * 3, dx = at[b] - at[a], dy = at[b + 1] - at[a + 1], dz = at[b + 2] - at[a + 2], far = dx * dx + dy * dy + dz * dz, limit = limits[i / 2];
			if (far >= limit * limit || far < 1e-10) continue;
			const away = Math.sqrt(far), part = ((away - limit) / away) * 0.4;
			at[a] += dx * part; at[a + 1] += dy * part; at[a + 2] += dz * part;
			at[b] -= dx * part; at[b + 1] -= dy * part; at[b + 2] -= dz * part;
		}
	}
	// Which points may touch which parts of something hard during the next step. one: see hard() in garments.js. may: how far they can get until then
	function touchy({ which, at: [x, y, z], turned: [r0, r1, r2, r3, r4, r5, r6, r7, r8], reach, parts }, may) {
		const all = (reach + THIN + may) ** 2, found = touched.get(which) || { list: new Uint16Array(many * 4), sides: new Uint8Array(many * parts.length), count: 0 };
		touched.set(which, found);
		found.count = 0;
		for (let k = 0; k < many; k++) {
			const dx = at[k * 3] - x, dy = at[k * 3 + 1] - y, dz = at[k * 3 + 2] - z;
			if (dx * dx + dy * dy + dz * dz > all) continue;
			const a = r0 * dx + r1 * dy + r2 * dz, b = r3 * dx + r4 * dy + r5 * dz, c = r6 * dx + r7 * dy + r8 * dz;
			for (let m = 0; m < parts.length; m++) {
				const { middle: [p, q, s], far } = parts[m], most = far + THIN + may;
				if ((a - p) * (a - p) + (b - q) * (b - q) + (c - s) * (c - s) < most * most && found.count < found.list.length) { found.list[found.count++] = k; found.list[found.count++] = m; }
			}
		}
		return found;
	}
	// They stay out of it, and slide along it, or go with it. Most are still on the side of it that they were on before, so that is asked first.
	function keepOut({ which, at: [x, y, z], turned: [r0, r1, r2, r3, r4, r5, r6, r7, r8], speed: [sx, sy, sz], spin: [wx, wy, wz], parts }, { list, sides: before, count: many_ }, h) {
		for (let i = 0; i < many_; i += 2) {
			const n = list[i], m = list[i + 1], k = n * 3, { sides, open, slim } = parts[m], dx = at[k] - x, dy = at[k + 1] - y, dz = at[k + 2] - z, a = r0 * dx + r1 * dy + r2 * dz, b = r3 * dx + r4 * dy + r5 * dz, c = r6 * dx + r7 * dy + r8 * dz;
			const thick = slim < SLIM ? THIN : THICK, own = n * parts.length + m, last = before[own] * 4;
			if (sides[last] * a + sides[last + 1] * b + sides[last + 2] * c - sides[last + 3] > thick) continue;
			let best = -Infinity, side = 0, isOut = false;
			for (let s = 0; s < sides.length; s += 4) { const off = sides[s] * a + sides[s + 1] * b + sides[s + 2] * c - sides[s + 3]; isOut = off > thick; if (isOut || (s < open && off > best)) { best = off; side = s; } if (isOut) break; }
			before[own] = side / 4;
			if (isOut) continue;
			const u = sides[side], v = sides[side + 1], w = sides[side + 2], nx = r0 * u + r3 * v + r6 * w, ny = r1 * u + r4 * v + r7 * w, nz = r2 * u + r5 * v + r8 * w;
			if (ny < -0.5) under[n] = 1;
			if ((ny < -0.5 && at[k + 1] < 0.02) || (held[n] && held[n] !== which + 2 && by[k] * nx + by[k + 1] * ny + by[k + 2] * nz < -0.3)) { at[k] = was[k]; at[k + 1] = was[k + 1]; at[k + 2] = was[k + 2]; continue; } // it is caught between that and the floor, or something else
			held[n] = which + 2;
			by[k] = nx; by[k + 1] = ny; by[k + 2] = nz;
			const deep = Math.min(thick - best, 0.02);
			at[k] += nx * deep; at[k + 1] += ny * deep; at[k + 2] += nz * deep;
			let mx = at[k] - was[k] - (sx + wy * dz - wz * dy) * h, my = at[k + 1] - was[k + 1] - (sy + wz * dx - wx * dz) * h, mz = at[k + 2] - was[k + 2] - (sz + wx * dy - wy * dx) * h;
			const along = mx * nx + my * ny + mz * nz;
			if (along > 0) { was[k] += nx * along; was[k + 1] += ny * along; was[k + 2] += nz * along; } // it gets out, but that doesn't make it any faster
			mx -= along * nx; my -= along * ny; mz -= along * nz;
			const slides = Math.sqrt(mx * mx + my * my + mz * mz), part = slides > 1e-9 ? Math.min((HOLDS * (deep + 0.0004)) / slides, 1) : 0;
			at[k] -= mx * part; at[k + 1] -= my * part; at[k + 2] -= mz * part;
		}
	}
	function keepIn([nx, ny, nz, far]) {
		for (let k = 0; k < size; k += 3) { const off = at[k] * nx + at[k + 1] * ny + at[k + 2] * nz - far; if (off < 0) { at[k] -= nx * off; at[k + 1] -= ny * off; at[k + 2] -= nz * off; } }
	}
	function keepUp() {
		for (let k = 0; k < size; k += 3) {
			const deep = Math.min((under[k / 3] ? LOW : lows[k / 3]) - at[k + 1], RISES); // what is under something hard is pressed into what it lies on
			if (deep <= 0) continue;
			at[k + 1] += deep;
			was[k + 1] = at[k + 1];
			const mx = at[k] - was[k], mz = at[k + 2] - was[k + 2], slides = Math.sqrt(mx * mx + mz * mz), part = slides > 1e-9 ? Math.min((FLOOR * (deep + 0.0003)) / slides, 1) : 0;
			at[k] -= mx * part; at[k + 2] -= mz * part;
		}
	}

	return {
		out, outs, began, // where its points were before the last step
		isStill: () => calm > RESTS || age > LONGEST,
		// Something happens to it. Before that it is just as it is now, and then it takes a shape (see shaped()). isGently: it only has to make a little room.
		wake(shape, isGently = false) { calm = 0; age = isGently ? TIRING : 0; moved = 0.05; now = shaped(net, at); goal = shape; },
		takes(shape) { goal = shape; },
		// solids: what is hard near it, and where that was before this step (from). ground(x, z): how high what lies on the floor is there, or null when nothing does. walls: what keeps it inside of the panel, each as a way and how far along that.
		// guide: where each point would lie on an empty floor, how fast that moves (goes and speed), and how much it counts, or null. grip: the points that the hand holds, how well, and where they have to go.
		step(seconds, { solids, ground, walls, guide = null, grip = null }) {
			age = grip || !isHeld ? 0 : age + seconds; // in the air it doesn't get tired
			const h = seconds / STEPS, eased = 1 - Math.exp(-EASES * seconds), tired = TIRES * (1 + 6 * Math.min(age / TIRING, 2) ** 2), slow = 1 / (1 + AIR * h), slower = 1 / (1 + (AIR + tired) * h);
			if (!(turn++ % LOOKS)) look();
			for (const which of ["tight", "stiff", "apart"]) { const all = now[which], to = goal[which]; for (let e = 0; e < all.length; e++) all[e] += (to[e] - all[e]) * eased; }
			for (let k = 0; k < many; k++) lows[k] = LOW + (ground ? ground(at[k * 3], at[k * 3 + 2]) : 0);
			began.set(at);
			const close = solids.map((one) => touchy(one, 0.01 + moved * 1.5 + Math.hypot(...one.at.map((x, k) => x - one.from.at[k])) + Math.hypot(...one.spin) * one.reach * seconds));
			for (let n = 0; n < STEPS; n++) {
				fall(h, slow, slower, guide);
				held.fill(0);
				under.fill(0);
				if (grip) for (const [one, much, x, y, z] of grip) { const k = one * 3; at[k] += (x - at[k]) * much; at[k + 1] += (y - at[k + 1]) * much; at[k + 2] += (z - at[k + 2]) * much; }
				if (n % 2) hold(stiff, now.stiff); // that matters less, so every other time is enough
				hold(tight, now.tight);
				unstick();
				keepOrder();
				for (let i = 0; i < solids.length; i++) keepOut(midway(solids[i], (n + 1) / STEPS, seconds), close[i], h);
				for (const one of walls) keepIn(one);
				keepUp();
				for (let k = 0; k < size; k++) { const one = (at[k] - was[k]) / h; fast[k] = one > FASTEST ? FASTEST : one < -FASTEST ? -FASTEST : one; }
			}
			let most = 0, sum = 0;
			for (let k = 0; k < size; k += 3) { const one = (at[k] - began[k]) ** 2 + (at[k + 1] - began[k + 1]) ** 2 + (at[k + 2] - began[k + 2]) ** 2; sum += one; if (one > most) most = one; }
			moved = Math.sqrt(most);
			isHeld = held.some((one, k) => one > 0 || at[k * 3 + 1] < lows[k] + 0.01);
			calm = sum / many < (STILL * seconds) ** 2 && most < (HARDLY * seconds) ** 2 ? calm + seconds : 0;
			outs();
		},
	};
}

// The browser makes code quicker that it has seen at work. A napkin that falls on a box shows it, so that the first garment doesn't stutter. It says when it is through, and does a bit of it each time.
export function* practice() {
	const many = 15, hang = new Float64Array(many * many * 3), at = new Float64Array(many * many * 3), index = [];
	for (let k = 0; k < many * many; k++) { hang[k * 3] = at[k * 3] = (k % many) * 0.02; hang[k * 3 + 1] = Math.floor(k / many) * 0.02; at[k * 3 + 1] = 0.16; at[k * 3 + 2] = hang[k * 3 + 1]; }
	for (let k = 0; k < many * (many - 1); k++) if (k % many < many - 1) index.push(k, k + 1, k + many, k + many, k + 1, k + many + 1);
	const net = { points: many * many, of: Uint16Array.from(hang, (_, k) => k), index, hang }, box = [[1, 0, 0, 0.06], [-1, 0, 0, 0.06], [0, 1, 0, 0.06], [0, -1, 0, 0.06], [0, 0, 1, 0.06], [0, 0, -1, 0.06]];
	const block = { which: 0, at: [0.14, 0.06, 0.14], turned: [1, 0, 0, 0, 1, 0, 0, 0, 1], spin: [0, 0, 0], reach: 0.11, parts: [{ sides: Float32Array.from(box.flat()), open: 24, slim: 0.12, middle: [0, 0, 0], far: 0.11 }] };
	const held = threads(net, { bends: 0.2, wide: 0.05 }), weave = createWeave(held, at, new Float64Array(at.length)), guide = { goes: at.map((one, k) => (k % 3 === 1 ? 0.004 : one)), speed: new Float64Array(at.length), much: 1 };
	weave.wake(shaped(held, hang));
	for (let k = 0; k < 120; k++) {
		weave.step(1 / 60, { solids: [{ ...block, from: block }], ground: k % 2 ? () => 0 : null, walls: [[0, 0, 1, -1]], guide: k % 3 ? guide : null });
		if (k % 6 === 5) yield;
	}
}
