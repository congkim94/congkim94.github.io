// Live cloth: a net of points that is held together by its threads, and falls over whatever is there. In many small steps each point first goes where its weight takes it, and
// then everything is put right: the threads keep their length, what is folded stays apart, and nothing is inside of something hard.
// Cloth left alone ends up as a rag. So it is covered with patches, each about as large as a hand, that lie over each other like the scales of a fish. Each of them wants to keep its shape: the one that it has
// while it hangs, or while it lies ironed on the floor. So the cloth bends over what is under it, softly and without a crease. And a patch goes through the front and the back: that is why these stay together.
// In meters and seconds. This is the most work there is on the page, so it is written to be quick: all numbers are in long lists, three for each point.
import { about, after, axes, cross, dot, plus, times, unit } from "./space.js?v=1";

const STEPS = 7; // small steps in one
export const WEIGHT = 9.8; // m/s²: clothes fall as they really do
const AIR = 0.35; // how much the air slows it down, per second
const THICK = 0.011, THIN = 0.017, SLIM = 0.045, MIDDLE = 0.008; // how far cloth stays away from what is hard, and from what is as slim as a handle, which would slip through between two points. And the middle between two of them
const WRONG = 0.35; // what looks down more than that is the lower side of something hard. Cloth over that doesn't get out there, and cloth under it not on its upper side
const APART = 0.016, CELL = 0.024, LOOKS = 3; // how far two layers stay apart, how large the boxes are that they are looked for in, and every how many steps
const WALL = 0.03; // m from a wall, where that is looked at
const BEHIND = 0.12, SIDES = 0.5, BETWEEN = 0.009, ASIDE = 0.1; // m that the back of a garment is behind its front at most, and how much that has to face up or down, m that they stay apart, and that they can have slid along each other for that
const CLOSE = 0.6, ROUNDS = 2; // how far it is from one patch to the next at most, in parts of how large they are, and how often it is worked out how each is turned
const HOLDS = 0.75, FLOOR = 0.9, RUBS = 0.35, SLIPS = 0.3, GRIPS = [0.05, 0.4]; // how well what is hard holds on to cloth, and how well the floor does, and cloth on cloth. And how much of that the floor does when it has just come down, and from when to when it gets there, s: so it slips flat, and isn't upset
const LOW = 0.003, RISES = 0.01, FASTEST = 6; // m above the floor that it lies, m that it is lifted in a small step at most, when what it lies on is higher than it was, and m/s that it can be fast
const STEERS = 13, OVER = 0.04, SOONEST = 0.1; // m/s² that it is steered with when the hand has let go, as long as it is so many m over its place. And what is almost there counts as that many seconds away
const EASES = 9; // how soon it takes another shape, per second
const FACES = 4, SWINGS = 2.6; // how soon the hand turns its front or its back to the front, and how soon it stops swinging there, per second
const SLOWEST = 0.1, CALMS = [0.25, 0.85], LATE = 0.1, RESTS = 0.12, AGED = 1.7, LONGEST = 3; // m/s. What is slower than that stays where it is, a little from so many seconds on after it has come down, in full from so many on, and then more and more. From then on nothing is faster than that (LATE). When all of it does for that long, it has come to rest. Then it counts as that old when something pushes it, and after the last time it rests anyway
const PUSHES = 0.02, LIFTS = 0.0005, HARDLY = 0.0003; // m/s and m: what moves no faster than that, or lifts it no more, doesn't push it. And m that are as good as nothing

// What keeps a garment together: its threads (tight), and the patches that it is covered with. flat: how it lies when it is ironed. stands: how far what is sewn on stands out at each point. patch, firm and calms: see LIKE in garments.js.
export function threads({ points, of, index, flat, stands = new Float32Array(points) }, { patch, firm, calms }) {
	const corners = Uint16Array.from(index, (k) => of[k]), beside = Array.from({ length: points }, () => new Set()), tight = [];
	for (let t = 0; t < corners.length; t += 3) for (let i = 0; i < 3; i++) {
		const a = corners[t + i], b = corners[t + ((i + 1) % 3)];
		if (!beside[a].has(b)) tight.push([a, b]);
		beside[a].add(b); beside[b].add(a);
	}
	for (let k = tight.length - 1; k > 0; k--) { const n = (k * 7919) % (k + 1); [tight[k], tight[n]] = [tight[n], tight[k]]; } // in no order, or it would pull to one side
	const layers = layered(points, flat, corners, beside), next = beside.map((some) => [...some]);
	for (let m = 0; m < layers.length; m += 2) { next[layers[m] / 3].push(layers[m + 1] / 3); next[layers[m + 1] / 3].push(layers[m] / 3); }
	// Each patch begins where the others are furthest away, and takes all that is near there, on both sides of the garment.
	const far = (a, b) => Math.hypot(flat[a * 3] - flat[b * 3], flat[a * 3 + 1] - flat[b * 3 + 1], flat[a * 3 + 2] - flat[b * 3 + 2]), least = new Float64Array(points).fill(Infinity), start = [0], member = [], weight = [], whole = new Float64Array(points);
	for (let at = 0; ; ) {
		const seen = new Set([at]);
		for (const one of seen) for (const two of next[one]) if (!seen.has(two) && far(at, two) < patch) seen.add(two);
		for (const one of seen) { const much = (1 - (far(at, one) / patch) ** 2) ** 2 + 0.01; member.push(one); weight.push(much); whole[one] += much; }
		start.push(member.length);
		let most = 0;
		for (let k = 0; k < points; k++) { least[k] = Math.min(least[k], seen.has(k) ? far(at, k) : Infinity); }
		for (let k = 0; k < points; k++) if (least[k] > least[most]) most = k;
		if (least[most] < patch * CLOSE) break;
		at = most;
	}
	return { corners, beside, calms, firm, layers, stands, from: Int32Array.from(tight, (one) => one[0] * 3), to: Int32Array.from(tight, (one) => one[1] * 3), patches: { start: Uint32Array.from(start), member: Uint16Array.from(member), weight: Float64Array.from(weight), whole } };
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
// What is right behind each point: the other side of the garment, which faces the other way. As the two points
function layered(points, flat, corners, beside) {
	const out = facing(flat, corners, new Float64Array(points * 3)), found = new Map();
	for (let k = 0; k < points * 3; k += 3) { const long = Math.hypot(out[k], out[k + 1], out[k + 2]) || 1; out[k] /= long; out[k + 1] /= long; out[k + 2] /= long; }
	for (let k = 0; k < points * 3; k += 3) {
		if (Math.abs(out[k + 1]) < SIDES) continue; // where the front goes over into the back nothing is behind it
		let best = -1, least = BEHIND ** 2;
		for (let n = 0; n < points * 3; n += 3) {
			if (out[k] * out[n] + out[k + 1] * out[n + 1] + out[k + 2] * out[n + 2] > -0.3) continue;
			const x = flat[n] - flat[k], y = flat[n + 1] - flat[k + 1], z = flat[n + 2] - flat[k + 2], deep = -(x * out[k] + y * out[k + 1] + z * out[k + 2]);
			if (deep <= 0) continue;
			const far = (x * x + y * y + z * z - deep * deep) * 9 + deep * deep; // rather right behind it than near
			if (far < least) { least = far; best = n; }
		}
		if (best >= 0 && !beside[k / 3].has(best / 3)) found.set(Math.min(k, best) * 65536 + Math.max(k, best), [k, best]);
	}
	return Int32Array.from([...found.values()].flat());
}

// Where something hard is in the middle of a step: so it pushes what is in its way, and doesn't jump over that.
const midway = ({ from, at, turned, ...rest }, part, seconds) => ({ ...rest, at: at.map((one, k) => from.at[k] + (one - from.at[k]) * part), turned: turned.map((one, k) => from.turned[k] + (one - from.turned[k]) * part), speed: at.map((one, k) => (one - from.at[k]) / seconds) });

// Which way one layer is from the other. Where they have slid too far along each other that isn't known. out: which way the cloth faces
function order(at, corners, layers, out, ways) {
	facing(at, corners, out);
	for (let k = 0; k < out.length; k += 3) { const part = 1 / (Math.sqrt(out[k] ** 2 + out[k + 1] ** 2 + out[k + 2] ** 2) + 1e-12); out[k] *= part; out[k + 1] *= part; out[k + 2] *= part; }
	for (let m = 0, w = 0; m < layers.length; m += 2, w += 3) {
		const a = layers[m], b = layers[m + 1];
		let x = out[a] - out[b], y = out[a + 1] - out[b + 1], z = out[a + 2] - out[b + 2];
		const long = Math.sqrt(x * x + y * y + z * z), dx = at[a] - at[b], dy = at[a + 1] - at[b + 1], dz = at[a + 2] - at[b + 2], part = long > 1 ? 1 / long : 0;
		x *= part; y *= part; z *= part;
		const deep = dx * x + dy * y + dz * z, isFar = dx * dx + dy * dy + dz * dz - deep * deep > ASIDE * ASIDE;
		ways[w] = isFar ? 0 : x; ways[w + 1] = isFar ? 0 : y; ways[w + 2] = isFar ? 0 : z;
	}
}
// The turn that takes some ways to where they are now. sums: for each of the three axes, how far all of them go there along that, times where they go now. turn: what it was before, to begin with
function closest(sums, turn) {
	for (let n = 0; n < 4; n++) {
		const r = axes(turn), pairs = [0, 3, 6].map((i) => [r.slice(i, i + 3), Array.from(sums.slice(i, i + 3))]), off = pairs.reduce((sum, [a, b]) => plus(sum, cross(a, b)), [0, 0, 0]), angle = Math.hypot(...off) / (Math.abs(pairs.reduce((sum, [a, b]) => sum + dot(a, b), 0)) + 1e-9);
		if (angle < 1e-5) break;
		turn = after(about(unit(off), Math.min(angle, 1)), turn);
	}
	const long = Math.hypot(...turn);
	return turn.map((one) => one / long);
}
// A shape that it can take: where its points are in that, and their middle
export const shaped = (at) => ({ at, middle: [0, 1, 2].map((n) => { let sum = 0; for (let k = n; k < at.length; k += 3) sum += at[k]; return (sum * 3) / at.length; }) });
// The same shape, turned and moved so that it fits best on where the points are
function fitted({ at: one, middle: its }, on, to) {
	const { middle } = shaped(on), sums = new Float64Array(9);
	let turn = [0, 0, 0, 1];
	for (let k = 0; k < on.length; k += 3) for (let i = 0; i < 3; i++) for (let n = 0; n < 3; n++) sums[i * 3 + n] += (on[k + n] - middle[n]) * (one[k + i] - its[i]);
	let best = -Infinity;
	for (const from of [[0, 0, 0, 1], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0.7071, 0, 0, 0.7071], [-0.7071, 0, 0, 0.7071]]) { // from more than one side, as it may be turned over
		let some = from;
		for (let n = 0; n < 12; n++) some = closest(sums, some);
		const r = axes(some), fits = r.reduce((sum, each, k) => sum + each * sums[k], 0);
		if (fits > best) { best = fits; turn = some; }
	}
	const r = axes(turn);
	for (let k = 0; k < on.length; k += 3) { const x = one[k] - its[0], y = one[k + 1] - its[1], z = one[k + 2] - its[2]; for (let n = 0; n < 3; n++) to[k + n] = r[n] * x + r[3 + n] * y + r[6 + n] * z + middle[n]; }
}
const smooth = (x) => { const t = Math.min(Math.max(x, 0), 1); return t * t * (3 - 2 * t); };

// net: see threads(). at: where its points are, and fast: how fast they are.
export function createWeave(net, at, fast) {
	const { beside, corners, layers, from, to, firm, stands, patches: { start, member, weight, whole } } = net, many = at.length / 3, pairsOf = layers.length / 2;
	const size = many * 3, began = new Float64Array(size), went = new Float64Array(size), was = new Float64Array(size), out = new Float64Array(size), ways = new Float64Array(pairsOf * 3), lows = new Float64Array(many), over = new Float64Array(many); // the last ones: how high each point has to be, and how much of that is for the other side of the garment, which is under it
	const held = new Uint8Array(many), stays = new Uint8Array(many), by = new Float64Array(size), touched = new Map(); // what touches each point, and did in the small step before that, and the way that it pushes that. And for each hard thing which points are near which part of it, and on which side of that
	const goes = new Float64Array(many); // how far each point can get in the next step
	const under = new Uint8Array(many), rises = new Uint8Array(many), nudged = new Uint8Array(many), swings = new Uint8Array(many); // which points are under something hard, where what they lie on has got higher, and which are pushed by something that moves
	const pairs = new Uint16Array(many * 16), limits = new Float32Array(many * 8), boxes = new Int32Array(4096), next = new Int32Array(many), box = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 4095;
	let count = 0, calm = 0, turn = 0, age = 0, moved = 0, isHeld = false, isForming = false, faces = [0, 0, 0, 1], front = null; // isHeld: something hard, or what it lies on, touches it. faces: how all of it is turned, when front is how it isn't
	// The shape that it wants now (form), and the one that it takes little by little (aim). What follows from that: how long its threads are, how far its layers are apart, and where each point is in its patches (off). And how these are turned
	const form = new Float64Array(size), aim = new Float64Array(size), long = new Float64Array(from.length), apart = new Float64Array(pairsOf), off = new Float64Array(member.length * 3), turns = new Float64Array((start.length - 1) * 4), goal = new Float64Array(size);

	const outs = () => order(at, corners, layers, out, ways);
	// Two points of it touch, and get apart by so much. That doesn't make them any faster, and they rub against each other. Otherwise cloth that lies there would tremble.
	function separate(a, b, x, y, z, part = 1, other = 1) {
		const u = (at[a] - was[a] - at[b] + was[b]) * RUBS, v = (at[a + 1] - was[a + 1] - at[b + 1] + was[b + 1]) * RUBS, w = (at[a + 2] - was[a + 2] - at[b + 2] + was[b + 2]) * RUBS;
		at[a] += x * part; at[a + 1] += y * part; at[a + 2] += z * part;
		at[b] -= x * other; at[b + 1] -= y * other; at[b + 2] -= z * other;
		was[a] += x * part + u; was[a + 1] += y * part + v; was[a + 2] += z * part + w;
		was[b] -= x * other + u; was[b + 1] -= y * other + v; was[b + 2] -= z * other + w;
	}
	// What is over something stays over it. What something hard touches stays where it is, and the other one gives way.
	function keepOrder() {
		for (let m = 0; m < pairsOf; m++) {
			const x = ways[m * 3], y = ways[m * 3 + 1], z = ways[m * 3 + 2];
			if (x === 0 && y === 0 && z === 0) continue;
			const a = layers[m * 2], b = layers[m * 2 + 1], lacks = apart[m] - ((at[a] - at[b]) * x + (at[a + 1] - at[b + 1]) * y + (at[a + 2] - at[b + 2]) * z);
			if (lacks <= 0) continue;
			const much = Math.min(lacks, 0.01) * 0.45, isFree = !stays[a / 3], isOther = !stays[b / 3], part = isFree ? (isOther ? 1 : 2) : isOther ? 0 : 1;
			separate(a, b, x * much, y * much, z * much, part, 2 - part);
		}
	}
	// What follows from the shape that it wants
	function measure() {
		for (let e = 0; e < from.length; e++) { const a = from[e], b = to[e], x = form[a] - form[b], y = form[a + 1] - form[b + 1], z = form[a + 2] - form[b + 2]; long[e] = Math.sqrt(x * x + y * y + z * z); }
		for (let m = 0; m < pairsOf; m++) { const a = layers[m * 2], b = layers[m * 2 + 1], x = form[a] - form[b], y = form[a + 1] - form[b + 1], z = form[a + 2] - form[b + 2]; apart[m] = Math.min(Math.sqrt(x * x + y * y + z * z), BETWEEN); }
		for (let p = 0; p < start.length - 1; p++) {
			let x = 0, y = 0, z = 0, all = 0;
			for (let m = start[p]; m < start[p + 1]; m++) { const k = member[m] * 3, much = weight[m]; x += form[k] * much; y += form[k + 1] * much; z += form[k + 2] * much; all += much; }
			x /= all; y /= all; z /= all;
			for (let m = start[p]; m < start[p + 1]; m++) { const k = member[m] * 3, much = weight[m]; off[m * 3] = (form[k] - x) * much; off[m * 3 + 1] = (form[k + 1] - y) * much; off[m * 3 + 2] = (form[k + 2] - z) * much; }
		}
	}
	// Each patch is turned and moved to where its points are now, as it is. And each point is drawn to where it is in the patches around it, in the middle of those. That makes the cloth firm, without a crease.
	function keepShape(much) {
		goal.fill(0);
		for (let p = 0, q = 0; p < start.length - 1; p++, q += 4) {
			const first = start[p], last = start[p + 1];
			let cx = 0, cy = 0, cz = 0, all = 0, a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0, i = 0;
			for (let m = first, n = first * 3; m < last; m++, n += 3) {
				const k = member[m] * 3, w = weight[m], x = at[k], y = at[k + 1], z = at[k + 2], u = off[n], v = off[n + 1], s = off[n + 2];
				cx += x * w; cy += y * w; cz += z * w; all += w;
				a += x * u; b += y * u; c += z * u; d += x * v; e += y * v; f += z * v; g += x * s; h += y * s; i += z * s;
			}
			cx /= all; cy /= all; cz /= all;
			let x = turns[q], y = turns[q + 1], z = turns[q + 2], w = turns[q + 3], r0 = 0, r1 = 0, r2 = 0, r3 = 0, r4 = 0, r5 = 0, r6 = 0, r7 = 0, r8 = 0;
			for (let n = 0; ; n++) { // the turn that fits best: from the one before it is only a little further (Matthias Müller)
				r0 = 1 - 2 * (y * y + z * z); r1 = 2 * (x * y + z * w); r2 = 2 * (x * z - y * w); r3 = 2 * (x * y - z * w); r4 = 1 - 2 * (x * x + z * z); r5 = 2 * (y * z + x * w); r6 = 2 * (x * z + y * w); r7 = 2 * (y * z - x * w); r8 = 1 - 2 * (x * x + y * y);
				if (n === ROUNDS) break;
				const part = 1 / (Math.abs(r0 * a + r1 * b + r2 * c + r3 * d + r4 * e + r5 * f + r6 * g + r7 * h + r8 * i) + 1e-12);
				const u = (r1 * c - r2 * b + r4 * f - r5 * e + r7 * i - r8 * h) * part, v = (r2 * a - r0 * c + r5 * d - r3 * f + r8 * g - r6 * i) * part, s = (r0 * b - r1 * a + r3 * e - r4 * d + r6 * h - r7 * g) * part, angle = Math.sqrt(u * u + v * v + s * s);
				if (angle < 1e-7) break;
				const o = Math.sin(Math.min(angle, 1) / 2) / angle, t = Math.cos(Math.min(angle, 1) / 2), l = u * o, j = v * o, k = s * o, [x1, y1, z1, w1] = [x, y, z, w];
				x = t * x1 + l * w1 + j * z1 - k * y1; y = t * y1 - l * z1 + j * w1 + k * x1; z = t * z1 + l * y1 - j * x1 + k * w1; w = t * w1 - l * x1 - j * y1 - k * z1;
				const one = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
				x *= one; y *= one; z *= one; w *= one;
			}
			turns[q] = x; turns[q + 1] = y; turns[q + 2] = z; turns[q + 3] = w;
			for (let m = first, n = first * 3; m < last; m++, n += 3) {
				const k = member[m] * 3, own = weight[m], u = off[n], v = off[n + 1], s = off[n + 2];
				goal[k] += r0 * u + r3 * v + r6 * s + cx * own; goal[k + 1] += r1 * u + r4 * v + r7 * s + cy * own; goal[k + 2] += r2 * u + r5 * v + r8 * s + cz * own;
			}
		}
		for (let k = 0; k < many; k++) { const n = k * 3, all = whole[k]; at[n] += (goal[n] / all - at[n]) * much; at[n + 1] += (goal[n + 1] / all - at[n + 1]) * much; at[n + 2] += (goal[n + 2] / all - at[n + 2]) * much; }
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
				limits[count / 2] = Math.min(Math.hypot(form[k * 3] - form[n * 3], form[k * 3 + 1] - form[n * 3 + 1], form[k * 3 + 2] - form[n * 3 + 2]), APART);
				pairs[count++] = k; pairs[count++] = n;
			}
			const here = box(x, y, z);
			next[k] = boxes[here]; boxes[here] = k;
		}
	}
	// guide: where each point goes, on its way to its place on the floor. It is steered to the side in the air, so that it gets there when it gets down, and when it is down it stays where it is.
	function fall(h, slow, guide) {
		for (let k = 0; k < size; k += 3) {
			let x = 0, z = 0;
			const high = guide && !held[k / 3] ? at[k + 1] - guide.goes[k + 1] : 0;
			if (high > OVER) {
				const falls = fast[k + 1], left = Math.max((falls + Math.sqrt(falls * falls + 2 * WEIGHT * high)) / WEIGHT, SOONEST); // s until it is down
				x = (2 * (guide.goes[k] - at[k] - fast[k] * left)) / left / left; z = (2 * (guide.goes[k + 2] - at[k + 2] - fast[k + 2] * left)) / left / left;
				const hard = Math.sqrt(x * x + z * z), part = hard > STEERS ? STEERS / hard : 1;
				x *= part; z *= part;
			}
			fast[k] = (fast[k] + x * h) * slow; fast[k + 1] = (fast[k + 1] - WEIGHT * h) * slow; fast[k + 2] = (fast[k + 2] + z * h) * slow;
			was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2];
			at[k] += fast[k] * h; at[k + 1] += fast[k + 1] * h; at[k + 2] += fast[k + 2] * h;
		}
	}
	// The cloth hangs from the place where the hand holds it, and turns around that as it likes.
	function turnGrip(grip) {
		const sums = new Float64Array(9);
		for (const [one, much, off] of grip.spots) for (let i = 0; i < 3; i++) for (let n = 0; n < 3; n++) sums[i * 3 + n] += (at[one * 3 + n] - grip.from[n]) * off[i] * much;
		grip.turn = closest(sums, grip.turn);
		const r = axes(grip.turn);
		for (const spot of grip.spots) { const [, , [x, y, z]] = spot; spot[3] = [0, 1, 2].map((n) => r[n] * x + r[3 + n] * y + r[6 + n] * z); }
	}
	function pull({ from, to, spots }, part) {
		const [x, y, z] = from.map((one, n) => one + (to[n] - one) * part);
		for (const [one, much, , off] of spots) { const k = one * 3; at[k] += (x + off[0] - at[k]) * much; at[k + 1] += (y + off[1] - at[k + 1]) * much; at[k + 2] += (z + off[2] - at[k + 2]) * much; }
	}
	function hold() {
		for (let e = 0; e < from.length; e++) {
			const a = from[e], b = to[e], dx = at[b] - at[a], dy = at[b + 1] - at[a + 1], dz = at[b + 2] - at[a + 2], far = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, part = ((far - long[e]) / far) * 0.5, x = dx * part, y = dy * part, z = dz * part;
			at[a] += x; at[a + 1] += y; at[a + 2] += z;
			at[b] -= x; at[b + 1] -= y; at[b + 2] -= z;
		}
	}
	function unstick() {
		for (let i = 0; i < count; i += 2) {
			const a = pairs[i] * 3, b = pairs[i + 1] * 3, dx = at[b] - at[a], dy = at[b + 1] - at[a + 1], dz = at[b + 2] - at[a + 2], far = dx * dx + dy * dy + dz * dz, limit = limits[i / 2];
			if (far >= limit * limit || far < 1e-10) continue;
			const away = Math.sqrt(far), much = ((away - limit) / away) * 0.4;
			separate(a, b, dx * much, dy * much, dz * much);
		}
	}
	// A list with room for two more. In a fast fall there can be a lot of them, and none may be forgotten, or something comes through there.
	const room = (list, count) => { if (count + 2 <= list.length) return list; const more = new Uint16Array(list.length * 2); more.set(list); return more; };
	// Which points may touch which parts of something hard during the next step. one: see hard() in garments.js. may: how far that can get until then, and goes: how far each point can
	function touchy({ which, at: [x, y, z], turned: [r0, r1, r2, r3, r4, r5, r6, r7, r8], reach, parts, isOver }, may) {
		const its = parts.length;
		let found = touched.get(which);
		if (found?.parts !== parts) touched.set(which, (found = { parts, balls: Float64Array.from(parts.flatMap(({ middle, far }) => [...middle, far])), list: new Uint16Array(many), sides: new Uint8Array(many * its), count: 0, near: new Uint32Array(many), threads: new Uint16Array(many), past: 0, wrong: parts.map(({ sides }) => new Uint8Array(sides.length / 4)) }));
		const { balls, near, sides: last_ } = found; // around each part a ball, as its middle and how far it reaches
		found.count = found.past = 0;
		near.fill(0);
		for (let k = 0; k < many; k++) {
			const dx = at[k * 3] - x, dy = at[k * 3 + 1] - y, dz = at[k * 3 + 2] - z, around = THIN + may + goes[k];
			if (dx * dx + dy * dy + dz * dz > (reach + around) * (reach + around)) continue;
			const a = r0 * dx + r1 * dy + r2 * dz, b = r3 * dx + r4 * dy + r5 * dz, c = r6 * dx + r7 * dy + r8 * dz;
			for (let m = 0; m < its; m++) {
				const p = a - balls[m * 4], q = b - balls[m * 4 + 1], s = c - balls[m * 4 + 2], most = balls[m * 4 + 3] + around;
				if (p * p + q * q + s * s >= most * most) continue;
				// Most are far away from one of its sides. That is the same one as before, for most
				const own = k * its + m, last = last_[own] * 4, sides = parts[m].sides;
				let isFar = sides[last] * a + sides[last + 1] * b + sides[last + 2] * c - sides[last + 3] > around;
				for (let n = 0; n < sides.length && !isFar; n += 4) if (sides[n] * a + sides[n + 1] * b + sides[n + 2] * c - sides[n + 3] > around) { isFar = true; last_[own] = n / 4; }
				if (isFar) continue;
				found.list = room(found.list, found.count);
				found.list[found.count++] = k; found.list[found.count++] = m;
				near[k] |= 1 << m;
			}
		}
		if (!found.count) return found;
		// Threads with both ends near the same part of it: where these two are in sides
		for (let e = 0; e < from.length; e++) {
			const a = from[e] / 3, b = to[e] / 3;
			for (let both = near[a] & near[b]; both; both &= both - 1) { const m = 31 - Math.clz32(both & -both); found.threads = room(found.threads, found.past); found.threads[found.past++] = a * its + m; found.threads[found.past++] = b * its + m; }
		}
		// Where cloth doesn't get out of it: below, or above when it lies on the cloth
		parts.forEach(({ sides }, m) => { for (let s = 0; s < sides.length; s += 4) { const up = r1 * sides[s] + r4 * sides[s + 1] + r7 * sides[s + 2]; found.wrong[m][s / 4] = (isOver ? up : -up) > WRONG ? 1 : 0; } });
		return found;
	}
	// Is the middle between two places on the other side of it, as seen from that one of its sides?
	const isPast = (sides, s, a, b, c, p, q, o) => MIDDLE - (sides[s] * a + sides[s + 1] * b + sides[s + 2] * c - sides[s + 3] + (sides[s] * p + sides[s + 1] * q + sides[s + 2] * o - sides[s + 3])) / 2 <= 0;
	// They stay out of it, and slide along it, or go with it. Most are still on the side of it that they were on before, so that is asked first.
	function keepOut({ which, at: [x, y, z], turned: [r0, r1, r2, r3, r4, r5, r6, r7, r8], speed: [sx, sy, sz], spin: [wx, wy, wz], reach, parts }, { list, sides: before, count: many_, threads, past, wrong }, h) {
		const moves = Math.hypot(sx, sy, sz) + Math.hypot(wx, wy, wz) * reach > PUSHES ? 1 : 0;
		let was_ = -1, dx = 0, dy = 0, dz = 0, a = 0, b = 0, c = 0;
		for (let i = 0; i < many_; i += 2) {
			const n = list[i], m = list[i + 1], k = n * 3, { sides, open, slim } = parts[m];
			if (n !== was_) { dx = at[k] - x; dy = at[k + 1] - y; dz = at[k + 2] - z; a = r0 * dx + r1 * dy + r2 * dz; b = r3 * dx + r4 * dy + r5 * dz; c = r6 * dx + r7 * dy + r8 * dz; was_ = n; }
			const thick = slim < SLIM ? THIN : THICK, own = n * parts.length + m, last = before[own] * 4;
			if (sides[last] * a + sides[last + 1] * b + sides[last + 2] * c - sides[last + 3] > thick) continue;
			let best = -Infinity, side = 0, isOut = false, good = -Infinity, right = -1;
			for (let s = 0; s < sides.length; s += 4) {
				const off = sides[s] * a + sides[s + 1] * b + sides[s + 2] * c - sides[s + 3];
				isOut = off > thick;
				if (isOut || (s < open && off > best)) { best = off; side = s; }
				if (isOut) break;
				if (s < open && off > good && !wrong[m][s / 4]) { good = off; right = s; }
			}
			if (!isOut && best < 0 && right >= 0) { best = good; side = right; } // it is really in there
			before[own] = side / 4;
			if (isOut) continue;
			was_ = -1; // it gets moved
			const u = sides[side], v = sides[side + 1], w = sides[side + 2], nx = r0 * u + r3 * v + r6 * w, ny = r1 * u + r4 * v + r7 * w, nz = r2 * u + r5 * v + r8 * w;
			if (ny < -0.5) under[n] = 1;
			if ((ny < -0.5 && at[k + 1] < 0.02) || (held[n] && held[n] !== which + 2 && by[k] * nx + by[k + 1] * ny + by[k + 2] * nz < -0.3)) { at[k] = was[k]; at[k + 1] = was[k + 1]; at[k + 2] = was[k + 2]; continue; } // it is caught between that and the floor, or something else
			held[n] = which + 2;
			nudged[n] |= moves;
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
		// Between two points that are on different sides of it an edge or a corner can be in the cloth. There the middle of the thread is taken out of it, and both of them with that.
		for (let i = 0; i < past; i += 2) {
			const first = before[threads[i]], second = before[threads[i + 1]];
			if (first === second) continue;
			const m = threads[i] % parts.length, k = ((threads[i] - m) / parts.length) * 3, n = ((threads[i + 1] - m) / parts.length) * 3;
			const { sides, open } = parts[m], dx = at[k] - x, dy = at[k + 1] - y, dz = at[k + 2] - z, ex = at[n] - x, ey = at[n + 1] - y, ez = at[n + 2] - z;
			const a = r0 * dx + r1 * dy + r2 * dz, b = r3 * dx + r4 * dy + r5 * dz, c = r6 * dx + r7 * dy + r8 * dz, p = r0 * ex + r1 * ey + r2 * ez, q = r3 * ex + r4 * ey + r5 * ez, o = r6 * ex + r7 * ey + r8 * ez;
			if (isPast(sides, first * 4, a, b, c, p, q, o) || isPast(sides, second * 4, a, b, c, p, q, o)) continue; // most are
			let least = Infinity, side = -1, deep = 0;
			for (let s = 0; s < sides.length; s += 4) {
				const one = sides[s] * a + sides[s + 1] * b + sides[s + 2] * c - sides[s + 3], other = sides[s] * p + sides[s + 1] * q + sides[s + 2] * o - sides[s + 3], lacks = MIDDLE - (one + other) / 2;
				if (lacks <= 0) { side = -1; break; }
				if (s >= open || wrong[m][s / 4]) continue;
				const costs = Math.max(lacks, (MIDDLE - Math.min(one, other)) * 0.5); // not to a side where one of them would have to go through it
				if (costs < least) { least = costs; side = s; deep = lacks; }
			}
			if (side < 0) continue;
			const u = sides[side], v = sides[side + 1], w = sides[side + 2], much = Math.min(deep, 0.01), nx = (r0 * u + r3 * v + r6 * w) * much, ny = (r1 * u + r4 * v + r7 * w) * much, nz = (r2 * u + r5 * v + r8 * w) * much;
			for (const one of [k, n]) { at[one] += nx; at[one + 1] += ny; at[one + 2] += nz; was[one] += nx; was[one + 1] += ny; was[one + 2] += nz; nudged[one / 3] |= moves; }
		}
	}
	// A wall: the way inside, and how far along that it is. may: how far a point can get until the next step, besides what it goes now
	const isAt = ([nx, ny, nz, far], may) => { for (let k = 0, n = 0; k < many; k++, n += 3) if (at[n] * nx + at[n + 1] * ny + at[n + 2] * nz - far < goes[k] + may) return true; return false; };
	function keepIn([nx, ny, nz, far]) {
		for (let k = 0; k < size; k += 3) { const off = at[k] * nx + at[k + 1] * ny + at[k + 2] * nz - far; if (off < 0) { at[k] -= nx * off; at[k + 1] -= ny * off; at[k + 2] -= nz * off; } }
	}
	function keepUp(holds) {
		for (let k = 0; k < size; k += 3) {
			const deep = Math.min((under[k / 3] ? LOW + over[k / 3] : lows[k / 3]) - at[k + 1], RISES); // what is under something hard is pressed into what it lies on
			if (deep <= 0) continue;
			if (rises[k / 3] && deep > LIFTS) nudged[k / 3] = 1;
			at[k + 1] += deep;
			was[k + 1] = at[k + 1];
			const mx = at[k] - was[k], mz = at[k + 2] - was[k + 2], slides = Math.sqrt(mx * mx + mz * mz), part = slides > 1e-9 ? Math.min((holds * (deep + 0.0003)) / slides, 1) : 0;
			at[k] -= mx * part; at[k + 2] -= mz * part;
		}
	}

	// Its parts don't flow: what moves against the rest of it soon stops, and all of it goes on falling or swinging. much: how soon, 0 to 1. hand: how fast that
	// moves, how soon it stops swinging there, and how fast the hand turns it around, radians per second
	function calmDown(much, hand = null) {
		const middle = [0, 0, 0], speed = [0, 0, 0], spins = [0, 0, 0];
		let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
		for (let k = 0; k < size; k += 3) for (let n = 0; n < 3; n++) { middle[n] += at[k + n] / many; speed[n] += fast[k + n] / many; }
		const [cx, cy, cz] = middle, [sx, sy, sz] = speed;
		for (let k = 0; k < size; k += 3) {
			const x = at[k] - cx, y = at[k + 1] - cy, z = at[k + 2] - cz, a = fast[k] - sx, b = fast[k + 1] - sy, c = fast[k + 2] - sz;
			spins[0] += y * c - z * b; spins[1] += z * a - x * c; spins[2] += x * b - y * a;
			xx += y * y + z * z; yy += x * x + z * z; zz += x * x + y * y; xy -= x * y; xz -= x * z; yz -= y * z;
		}
		const rows = [[xx, xy, xz], [xy, yy, yz], [xz, yz, zz]], others = [cross(rows[1], rows[2]), cross(rows[2], rows[0]), cross(rows[0], rows[1])], whole = dot(rows[0], others[0]) || 1, spin = others.map((row) => dot(row, spins) / whole);
		// What the hand changes of how all of it moves, and turns
		const [ox, oy, oz] = hand ? hand.speed.map((one, n) => (one - speed[n]) * hand.stops) : [0, 0, 0], [px, py, pz] = hand ? [-spin[0] * hand.stops, hand.turns - spin[1], -spin[2] * hand.stops] : [0, 0, 0], [wx, wy, wz] = spin;
		for (let k = 0; k < size; k += 3) {
			const x = at[k] - cx, y = at[k + 1] - cy, z = at[k + 2] - cz;
			fast[k] += (sx + wy * z - wz * y - fast[k]) * much + ox + py * z - pz * y; fast[k + 1] += (sy + wz * x - wx * z - fast[k + 1]) * much + oy + pz * x - px * z; fast[k + 2] += (sz + wx * y - wy * x - fast[k + 2]) * much + oz + px * y - py * x;
		}
	}
	// How fast the hand has to turn it, so that one sees it from its front or its back, whatever is nearer.
	function turning() {
		const sums = new Float64Array(9), middle = [0, 1, 2].map((n) => { let sum = 0; for (let k = n; k < size; k += 3) sum += at[k]; return sum / many; }), { at: upright, middle: its } = front;
		for (let k = 0; k < size; k += 12) for (let i = 0; i < 3; i++) for (let n = 0; n < 3; n++) sums[i * 3 + n] += (at[k + n] - middle[n]) * (upright[k + i] - its[i]);
		faces = closest(sums, faces);
		const [x, , z] = axes(faces), off = Math.atan2(z, x);
		return (Math.abs(off) > Math.PI / 2 ? off - Math.sign(off) * Math.PI : off) * FACES * Math.hypot(x, z);
	}
	// What is hardly moving, and has come down, stays where it is, or cloth would creep on and on. What is pushed there, or goes to and fro, only gives way little by little, or it would tremble.
	// Says if all of it stays.
	function stick(seconds) {
		const calms = smooth((age - CALMS[0]) / (CALMS[1] - CALMS[0])), least = SLOWEST * (calms + Math.max(age - CALMS[1], 0) * 6) * seconds, gives = 1 - calms * 0.6;
		let most = 0;
		for (let k = 0; k < size; k += 3) {
			const x = at[k] - began[k], y = at[k + 1] - began[k + 1], z = at[k + 2] - began[k + 2], far = Math.sqrt(x * x + y * y + z * z);
			swings[k / 3] = x * went[k] + y * went[k + 1] + z * went[k + 2] < 0 ? swings[k / 3] + 1 : 0; // how often it went back again, one time after the other
			const part = Math.min(nudged[k / 3] ? gives : far < least ? 0 : Math.min((far / least - 1) * 2, age > CALMS[1] ? (LATE * seconds) / far : 1), swings[k / 3] ? gives * (1 - calms * 0.4) ** swings[k / 3] : 1);
			if (part < 1) {
				at[k] = began[k] + x * part; at[k + 1] = began[k + 1] + y * part; at[k + 2] = began[k + 2] + z * part;
				fast[k] *= part; fast[k + 1] *= part; fast[k + 2] *= part;
			}
			went[k] = x * part; went[k + 1] = y * part; went[k + 2] = z * part;
			if (far * part > most) most = far * part;
		}
		moved = most;
		return most < HARDLY;
	}

	// It gets this shape (see shaped()) little by little.
	function takes(shape) {
		front = shape;
		fitted(shape, form, aim);
		isForming = true;
	}

	return {
		out, outs, began, // where its points were before the last step
		isStill: () => calm > RESTS || age > LONGEST,
		isDown: () => isHeld, // it lies on something, or hangs over that
		// Something happens to it. Before that it is just as it is now, and then it takes a shape (see shaped()). isLoose: nothing holds it any more, and it falls. If not, it only gives way where something pushes it.
		wake(shape, isLoose) {
			calm = 0;
			age = isLoose ? 0 : Math.min(Math.max(age, CALMS[1]), AGED);
			isHeld ||= !isLoose; // what it touches now it knows after the next step
			moved = 0.05;
			form.set(at);
			for (let k = 0; k < turns.length; k++) turns[k] = k % 4 === 3 ? 1 : 0;
			isForming = false;
			measure();
			if (isLoose) takes(shape);
		},
		takes,
		// solids: what is hard near it, and where that was before this step (from). ground(x, z): how high what lies on the floor is there, or null when nothing does. walls: what keeps it inside of the panel, each as a way and how far along that.
		// guide: see fall(). grip: what the hand holds: where (from) and where to, how the cloth is turned there, and the points around that, how well it holds each, and where they are from there.
		step(seconds, { solids, ground, walls, guide = null, grip = null }) {
			age = grip || !isHeld ? 0 : age + seconds;
			const h = seconds / STEPS, eased = 1 - Math.exp(-EASES * seconds), slow = 1 / (1 + AIR * h), holds = FLOOR * (SLIPS + (1 - SLIPS) * smooth((age - GRIPS[0]) / (GRIPS[1] - GRIPS[0]))), stiff = (firm * h) ** 2 / (1 + (firm * h) ** 2);
			if (!(turn++ % LOOKS)) look();
			if (isForming) { let most = 0; for (let k = 0; k < size; k++) { const more = (aim[k] - form[k]) * eased; form[k] += more; if (more > most || -more > most) most = Math.abs(more); } measure(); isForming = most > HARDLY / 3; }
			over.fill(0);
			for (let m = 0; m < pairsOf; m++) { const a = layers[m * 2], b = layers[m * 2 + 1], up = out[a + 1] - out[b + 1]; if (Math.abs(up) > 1) { const top = (up > 0 ? a : b) / 3; over[top] = Math.max(over[top], apart[m]); } }
			for (let k = 0; k < many; k++) { const low = LOW + over[k] + stands[k] * Math.max(-out[k * 3 + 1], 0) + (ground ? ground(at[k * 3], at[k * 3 + 2]) : 0); rises[k] = low > lows[k] + LIFTS ? 1 : 0; lows[k] = low; }
			began.set(at);
			nudged.fill(0);
			calmDown(1 - Math.exp(-net.calms * seconds), grip && { speed: times(plus(grip.to, grip.from, -1), 1 / seconds), stops: 1 - Math.exp(-SWINGS * seconds), turns: turning() });
			if (grip) turnGrip(grip);
			for (let k = 0, n = 0; k < many; k++, n += 3) goes[k] = Math.sqrt(fast[n] * fast[n] + fast[n + 1] * fast[n + 1] + fast[n + 2] * fast[n + 2]) * seconds * 1.2;
			const close = solids.map((one) => touchy(one, 0.012 + moved * 0.4 + Math.hypot(...one.at.map((x, k) => x - one.from.at[k])) + Math.hypot(...one.spin) * one.reach * seconds));
			const reach = WALL + moved + (grip ? Math.hypot(...plus(grip.to, grip.from, -1)) : 0), sides = walls.filter((one) => isAt(one, reach));
			for (let n = 0; n < STEPS; n++) {
				fall(h, slow, guide);
				stays.set(held);
				held.fill(0);
				under.fill(0);
				if (grip) pull(grip, (n + 1) / STEPS);
				keepShape(stiff);
				hold();
				unstick();
				keepOrder();
				for (let i = 0; i < solids.length; i++) if (close[i].count) keepOut(midway(solids[i], (n + 1) / STEPS, seconds), close[i], h);
				for (const one of sides) keepIn(one);
				keepUp(holds);
				for (let k = 0; k < size; k++) { const one = (at[k] - was[k]) / h; fast[k] = one > FASTEST ? FASTEST : one < -FASTEST ? -FASTEST : one; }
			}
			isHeld = held.some((one, k) => one > 0 || at[k * 3 + 1] < lows[k] + 0.01);
			calm = stick(seconds) ? calm + seconds : 0;
			outs();
		},
	};
}
