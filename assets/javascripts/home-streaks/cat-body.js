// How the cat moves. None of it is a recording, or was taken from an animation: it is worked out anew for every
// picture, from what is known about how cats move (models/streaks/cat-movement.md). A paw stands where it was put
// down until it is lifted. The spine, the shoulder blades and the joints follow from where the paws and the body are,
// and what has to get somewhere goes there on a spring, so that nothing ever jumps.
// Lengths are in decimeters, angles in radians. x is along the floor, y is up, z comes towards who looks at it.
const TAU = Math.PI * 2, RAD = Math.PI / 180;
export const GRAVITY = 98; // dm/s²

export const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const eased = (t) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }; // as a limb goes: no jerk at either end
const frac = (x) => x - Math.floor(x);
const around = (a) => a - TAU * Math.round(a / TAU); // the short way around
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const size = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => times(a, 1 / (size(a) || 1));
const look = (points, x) => { // on the line through these points
	let k = 1;
	while (k < points.length - 1 && x > points[k][0]) k++;
	return mix(points[k - 1][1], points[k][1], clamp((x - points[k - 1][0]) / (points[k][0] - points[k - 1][0]), 0, 1));
};

// Goes to where it should be, and takes its speed along. quick: per second.
export class Spring {
	constructor(x = 0) { this.x = x; this.v = 0; }
	to(goal, quick, dt) {
		const off = this.x - goal, push = this.v + off * quick, less = Math.exp(-quick * dt);
		this.x = goal + (off + push * dt) * less;
		this.v = (this.v - push * quick * dt) * less;
		return this.x;
	}
	set(x, v = 0) { this.x = x; this.v = v; }
}

// The way something faces: where its x, y and z go. yaw turns it to its right, pitch lifts its front, roll drops its right side.
function facing(yaw, pitch = 0, roll = 0) {
	const x = [Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw)], side = [-Math.sin(yaw), 0, Math.cos(yaw)], up = cross(side, x);
	if (!roll) return [x, up, side];
	const c = Math.cos(roll), s = Math.sin(roll);
	return [x, add(times(up, c), times(side, s)), sub(times(side, c), times(up, s))];
}
const turned = ([x, y, z], v) => [x[0] * v[0] + y[0] * v[1] + z[0] * v[2], x[1] * v[0] + y[1] * v[1] + z[1] * v[2], x[2] * v[0] + y[2] * v[1] + z[2] * v[2]];

// --- What was measured of cats, by how fast they go, dm/s. A walk is 7, a trot 16, and from about 20 on they gallop.
const STRIDES = [[0, 0.7], [2, 0.85], [3.5, 1.05], [6.8, 1.5], [11, 2.1], [16, 2.55], [22, 2.95], [35, 3.4]]; // per second
const STANDS = [[0, 0.76], [3.5, 0.72], [6.8, 0.63], [11, 0.53], [16, 0.44], [22, 0.37], [35, 0.3]]; // the part of a stride that a paw is down
// When each paw comes down, as a part of the stride. In a walk they come down one by one, and the front paw a quarter
// after the hind one of its side. In a trot that is a half, so that they go in pairs. In a gallop the hind ones land
// almost together, and the front ones after each other, the other way around.
const HIND_L = 0, FORE_L = 2; // the legs go: left hind, right hind, left front, right front
const HEADS = 1.08, NODS = 0.05; // her head is a little larger than that of the model, and she carries it with her nose lower
const GALLOP = [0, 0.1, 0.7, 0.5];
const HAUNCH = 0.44, KNEES = 0.3, SPREADS = [0.22, 0.3, 0.3, 0.2, 0.08, 0]; // when it sits: how far its hind paws are from the middle, how far its knees point out, and how much wider each part of its trunk gets
const UNDER = [0.3, 0.7]; // dm from its hip to its heel: below the first it only counts that the knee points ahead, and above the second only how long the leg is
const OVER = [0.06, 0.6], FOLDS = 0.95; // dm: how far its paws stay above what they step over, and how much they are lifted for that at most. And how near to its hip or shoulder blade they get
const STEEP = [-0.8, 1.08]; // radians that its trunk leans at most, its chest down and up, also where the ground is higher under one end of it
const ASIDE = 1.3; // dm/s: how fast it gets to its line with small steps to the side, when it is beside that
const CURLS = [0.35, 1.3, 1.5, 1.4, 1.2, 0.8, 0.55, 0.4, 0.3]; // where along the tail it bends when it lays it around itself

// How the body is held. hip and top: how high its hips and its shoulder blades are. round: how far the back is
// rounded. head: how high it is. fore and hind: how far the paws stand from where they stand at rest. track: how far
// they are apart, 1 is as at rest. heel: 1 when the hind feet lie flat. spread: 1 when it sits on its haunches, with its thighs to both
// sides and its weight on them. knees: how far they point out then, if not as usual. tail: how it goes on from part to part.
export const HELD = {
	stand: { hip: 2.16, top: 2.46, round: 3, head: 2.86, fore: 0, hind: 0, track: 0.9, heel: 0, tail: [6, -4, -4, -5, -7, -9, -11, -12, -12] },
	go: { hip: 2.06, top: 2.27, round: 5, head: 2.42, fore: -0.08, hind: 0.05, track: 0.5, heel: 0, tail: [-8, -4, -3, -2, 0, 2, 6, 9, 11] },
	run: { hip: 1.98, top: 2.16, round: 6, head: 2.2, fore: 0.18, hind: 0.35, track: 0.5, heel: 0, tail: [-8, 1, 2, 3, 4, 4, 4, 3, 2] },
	stalk: { hip: 1.8, top: 1.86, round: 5, head: 1.98, fore: 0.1, hind: 0.12, track: 0.55, heel: 0, tail: [2, 0, 0, 2, 5, 7, 8, 7, 5] },
	crouch: { hip: 1.62, top: 1.5, round: 7, head: 1.62, fore: 0.3, hind: 0.3, track: 0.85, heel: 0.2, tail: [4, 0, 0, 4, 8, 9, 8, 6, 4] },
	sink: { hip: 1.36, top: 2.38, round: 18, head: 2.76, fore: -0.1, hind: 1.35, track: 0.8, heel: 0.45, spread: 0.6, tail: [30, -2, -2, 0, 1, 2, 4, 4, 4] },
	sit: { hip: 0.5, top: 2.36, round: 25, head: 2.84, fore: -0.14, hind: 1.92, track: 0.72, heel: 1, spread: 1, tail: [64, -3, -2, 0, 0, 2, 5, 8, 9] },
	lie: { hip: 0.45, top: 1.4, round: 6, head: 2.05, fore: 1.2, hind: 1.5, track: 0.8, heel: 1, spread: 1, knees: 0.9, tail: [-28, -6, 8, 10, 8, 6, 4, 2, 2] },
	sniff: { hip: 1.96, top: 1.85, round: 7, head: 0.9, fore: 0.18, hind: 0.1, track: 0.6, heel: 0, tail: [2, 0, 0, 2, 5, 7, 8, 7, 5] },
	dig: { hip: 2.05, top: 1.7, round: 4, head: 1.55, fore: 0.3, hind: 0.1, track: 0.7, heel: 0, tail: [14, 4, 4, 4, 5, 6, 6, 5, 4] },
	stretch: { hip: 2.25, top: 1.15, round: -8, head: 1.75, fore: 1, hind: 0, track: 0.8, heel: 0, tail: [40, 12, 10, 8, 4, 0, -4, -6, -8] },
	gather: { hip: 1.56, top: 1.95, round: 14, head: 2.85, fore: 0.02, hind: 0.78, track: 0.8, heel: 0.25, tail: [8, 2, 0, 2, 4, 6, 7, 6, 5] },
	rear: { hip: 1.5, top: 3, round: 8, head: 4, fore: 0, hind: 0.78, track: 0.8, heel: 0.1, tail: [-16, 2, 3, 4, 5, 5, 4, 3, 2] },
	peer: { hip: 2.08, top: 1.5, round: 9, head: 1.35, fore: 0.05, hind: 0.5, track: 0.7, heel: 0, tail: [4, 0, 0, 2, 5, 7, 8, 7, 5] },
	arch: { hip: 2.42, top: 2.42, round: 30, head: 2.5, fore: -0.3, hind: 0.42, track: 1, heel: 0, tail: [92, 12, 8, 6, 8, 6, 2, -4, -10] },
};

// ground: how high what lies there is, where its x and z are. It walks over that.
export function createBody(bones, ground = () => 0) {
	const at = Object.fromEntries(bones.map((bone, k) => [bone.n, k])), rest = (name) => bones[at[name]].a, end = (name) => bones[at[name]].b;
	const TRUNK = ["pelvis", "loin1", "loin2", "back1", "back2", "chest"].map((name) => at[name]), BENDS = [0, 0.3, 0.62, 0.82, 0.93, 1], ROOT = 3;
	const NECK = [at.neck1, at.neck2], HEAD = at.head, TAIL = Array.from({ length: 9 }, (_, k) => at[`tail${k}`]);
	const step = (k) => sub(bones[TRUNK[k + 1]].a, bones[TRUNK[k]].a); // from one part of the trunk to the next
	const origin = bones[TRUNK[ROOT]].a;

	// The legs. In the plane that it swings in each has three parts that fold like a Z, and the first and the last of
	// them stay about parallel. That holds for a thigh and a foot, and for a shoulder blade and a forearm.
	const angle = (v) => Math.atan2(v[1], v[0]);
	const legs = [["L", 0], ["R", 0], ["L", 1], ["R", 1]].map(([side, isFore]) => {
		const names = isFore ? ["blade", "arm", "forearm", "hand", "fingers"] : ["thigh", "shin", "foot", "toes"], parts = names.map((name) => at[name + side]);
		const v = parts.map((k) => sub(bones[k].b, bones[k].a)), flat = (k) => Math.hypot(v[k][0], v[k][1], v[k][2]);
		const last = isFore ? add(v[2], v[3]) : v[2];
		return {
			isFore: Boolean(isFore), side: side === "R" ? 1 : -1, parts, lengths: v.map((_, k) => flat(k)), pivot: bones[parts[0]].a, ball: bones[parts.at(-1)].a, toe: bones[parts.at(-1)].b,
			opens: angle(last) - angle(v[0]), wrist: isFore ? angle(v[3]) - angle(v[2]) : 0,
			// how it is now. When it is down its toes stay at `toe`, else the ball of the foot goes from `from` to `goal`
			down: true, toeAt: [0, 0, 0], high: 0, ballAt: [0, 0, 0], from: [0, 0, 0], goal: null, aims: null, faces: null, s: 0, lasts: 0.2, lift: 0.3, rolls: 0, rolled: 0, folds: 0, flat: 1, stood: 1, drifts: [0, 0, 0], off: 0, yaw: 0, free: null, points: [],
		};
	});

	const body = {
		x: 0, z: 0, speed: 0, gain: 0, yaw: new Spring(), front: new Spring(), hip: new Spring(HELD.stand.hip), top: new Spring(HELD.stand.top), round: new Spring(HELD.stand.round * RAD),
		headY: new Spring(HELD.stand.head), neck: new Spring(), fore: new Spring(), hind: new Spring(), track: new Spring(1), heel: new Spring(), spread: new Spring(), apart: 0, lean: new Spring(), sway: new Spring(), roll: new Spring(),
		gazeYaw: new Spring(), gazePitch: new Spring(), tilt: new Spring(), ears: new Spring(), earTurn: [new Spring(), new Spring()], fur: new Spring(), pupil: new Spring(0.35), eyeYaw: new Spring(), eyePitch: new Spring(),
		phase: 0, gallops: new Spring(), pairs: new Spring(0.25), moves: new Spring(), clocked: false, breath: 0, full: 0, time: 0, air: null, pitch: 0, y: 0, bob: new Spring(1),
		tail: TAIL.map(() => ({ up: 0, upV: 0, turn: 0, turnV: 0 })), tailHeld: HELD.stand.tail.map((one) => new Spring(one * RAD)), tailTurn: new Spring(), was: null,
		knees: new Spring(KNEES), rises: { hip: new Spring(), top: new Spring() }, // how high the ground is that its hips and its chest are over
		lift: new Spring(), // and about how high all of it is, for the window that it is drawn in. That never jumps
		within: null, // where its paws may come down when it is up on something: from where to where along x, and how far to both sides of its line
	};
	const spot = {}; // where things are now: head, nose, eyes and paws
	const matrices = new Float32Array(bones.length * 12);

	// Puts the bone there: its start goes to `where`, and it is turned like this.
	function put(k, [x, y, z], where) {
		const a = bones[k].a, o = k * 12;
		for (let r = 0; r < 3; r++) {
			matrices[o + r * 4] = x[r]; matrices[o + r * 4 + 1] = y[r]; matrices[o + r * 4 + 2] = z[r];
			matrices[o + r * 4 + 3] = where[r] - (x[r] * a[0] + y[r] * a[1] + z[r] * a[2]);
		}
	}
	// The same for a bone that goes from one point to another. side: where its right side shows.
	function span(k, from, to, side) {
		const was = unit(sub(bones[k].b, bones[k].a)), wasSide = unit(sub([0, 0, 1], times(was, was[2]))), wasUp = cross(wasSide, was);
		const now = unit(sub(to, from)), nowSide = unit(sub(side, times(now, dot(side, now)))), nowUp = cross(nowSide, now);
		const column = (r) => add(add(times(now, was[r]), times(nowUp, wasUp[r])), times(nowSide, wasSide[r]));
		put(k, [column(0), column(1), column(2)], from);
	}

	// Where the ball of a foot is when its toes stay here and its heel is lifted this far.
	const rolledBall = (leg, toe, rolled, yaw) => {
		const v = sub(leg.ball, leg.toe), c = Math.cos(-rolled), s = Math.sin(-rolled);
		return add(toe, turned(facing(yaw), [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]));
	};
	const toeOf = (leg, ball, rolled, yaw) => sub(ball, sub(rolledBall(leg, [0, 0, 0], rolled, yaw), [0, 0, 0]));

	// How far a leg reaches when it has to go this far. Towards the end it gives in more and more: a joint that is almost
	// straight would snap open otherwise.
	function soften(far, least, most) {
		const from = most * 0.92, room = most * 0.077;
		return far < from ? Math.max(far, least * 1.02) : from + room * (1 - Math.exp((from - far) / room));
	}
	// Folds a leg between its pivot and the ball of its foot. way0: how that end of the body faces.
	function fold(leg, pivot, ball, way0, heel) {
		const side = way0[2];
		const { isFore, lengths } = leg;
		let last = lengths[2], opens = leg.opens, fromForearm = 0;
		if (isFore) { // the forearm and the hand count as one, with the wrist in between
			const bend = leg.wrist - leg.folds, across = lengths[2] + lengths[3] * Math.cos(bend), aside = lengths[3] * Math.sin(bend);
			last = Math.hypot(across, aside);
			fromForearm = Math.atan2(aside, across);
			opens = leg.opens + fromForearm - Math.atan2(lengths[3] * Math.sin(leg.wrist), lengths[2] + lengths[3] * Math.cos(leg.wrist));
		}
		const reach = sub(ball, pivot), far = size(reach), first = lengths[0], middle = lengths[1];
		const both = Math.sqrt(first * first + last * last + 2 * first * last * Math.cos(opens)), leans = Math.atan2(last * Math.sin(opens), first + last * Math.cos(opens));
		const d = soften(far, Math.abs(both - middle), both + middle), down = unit(reach), ahead = unit(cross(side, down));
		const open = Math.acos(clamp((both * both + d * d - middle * middle) / (2 * both * d), -1, 1)), way = (a) => add(times(down, Math.cos(a)), times(ahead, Math.sin(a)));
		let distal = way(open - leans + opens);
		let foot = add(pivot, times(down, Math.max(d, 0)));
		if (heel > 0.001) distal = unit(add(times(distal, 1 - heel), times(unit([side[2], -0.06, -side[0]]), heel)));
		let second = sub(foot, times(distal, last)), knee = add(pivot, times(way(open - leans), first));
		if (heel > 0.001) { // with its heel down, the rest folds between the hip and the heel
			const to = sub(second, pivot), l = soften(size(to), Math.abs(first - middle), first + middle), e = unit(to), f = unit(add(cross(side, e), times(side, leg.side * body.spread.x * body.knees.x))), a = Math.acos(clamp((first * first + l * l - middle * middle) / (2 * first * l), -1, 1));
			second = add(pivot, times(e, l));
			knee = add(pivot, add(times(e, first * Math.cos(a)), times(f, first * Math.sin(a))));
			// When it is folded all the way the heel is right under the hip, and the knee could be anywhere. It points ahead then, and out.
			const sure = smooth((size(to) - UNDER[0]) / (UNDER[1] - UNDER[0]));
			if (sure < 1) {
				const points = unit(add(unit([way0[0][0], 0, way0[0][2]]), times([side[0], 0, side[2]], leg.side * body.spread.x * body.knees.x)));
				knee = add(pivot, times(unit(add(times(points, 1 - sure), times(unit(sub(knee, pivot)), sure))), first));
			}
		}
		if (isFore) { // a shoulder blade swings about 30 degrees either way, and a little to the side, and the elbow does the rest
			const still = turned(way0, unit(sub(bones[leg.parts[0]].b, leg.pivot))), out = dot(still, side), straight = unit(sub(still, times(side, out))), onward = cross(side, straight), now = unit(sub(knee, pivot));
			const swung = Math.atan2(dot(now, onward), dot(now, straight)), aside = dot(now, side), held = clamp(swung, -0.5, 0.52), kept = clamp(aside, out - 0.3, out + 0.3);
			if (held !== swung || kept !== aside) {
				knee = add(pivot, times(add(times(add(times(straight, Math.cos(held)), times(onward, Math.sin(held))), Math.sqrt(1 - kept * kept)), times(side, kept)), first));
				const to = sub(foot, knee), l = soften(size(to), Math.abs(middle - last), middle + last), e = unit(to), f = unit(cross(side, e)), a = Math.acos(clamp((middle * middle + l * l - last * last) / (2 * middle * l), -1, 1));
				second = add(knee, sub(times(e, middle * Math.cos(a)), times(f, middle * Math.sin(a))));
				foot = add(knee, times(e, l));
				distal = unit(sub(foot, second));
			}
		}
		if (isFore) { // a folded elbow lies next to the chest, not in it
			second = add(second, times(side, leg.side * 0.3 * smooth((0.94 - far / (both + middle)) / 0.32)));
			distal = unit(sub(foot, second));
		}
		const points = [pivot, knee, second];
		if (isFore) {
			const turnedBack = Math.cos(-fromForearm), s = Math.sin(-fromForearm), upright = unit(sub(ahead, times(distal, dot(ahead, distal))));
			points.push(add(second, times(add(times(distal, turnedBack), times(upright, s)), lengths[2])));
		}
		points.push(foot);
		leg.full = both + middle;
		leg.stretch = far / leg.full;
		return points;
	}

	// How the parts of the trunk are turned, and where they are, for hips and shoulder blades at these heights.
	function trunk(more) {
		const { yaw, front, round, roll } = body, turnFront = around(front.x - yaw.x), bent = round.x + more.round;
		const pitches = BENDS.map((b) => mix(bent, -bent, b)), yaws = BENDS.map((b) => yaw.x + turnFront * b + mix(more.yawHind, more.yawFore, b)), rolls = BENDS.map((b) => roll.x + mix(more.rollHind, more.rollFore, b));
		const hip = legs[HIND_L].pivot, top = legs[FORE_L].pivot;
		// up: how much higher the shoulder blades are than the hips, for a body that is pitched by this much
		const way = [[sub(bones[TRUNK[1]].a, hip), 0], [step(1), 1], [step(2), 2], [step(3), 3], [step(4), 4], [sub(top, bones[TRUNK[5]].a), 5]];
		let along = 0, up = 0;
		for (const [v, k] of way) { const c = Math.cos(pitches[k]), s = Math.sin(pitches[k]); along += v[0] * c - v[1] * s; up += v[0] * s + v[1] * c; }
		const { air, rises } = body, hipY = body.hip.x + more.hip + rises.hip.x, topY = body.top.x + more.top + rises.top.x;
		const pitch = air ? body.pitch : clamp(Math.asin(clamp((topY - hipY) / Math.hypot(along, up), -1, 1)) - Math.atan2(up, along), ...STEEP);
		const ways = BENDS.map((_, k) => facing(yaws[k], pitches[k] + pitch, rolls[k])), where = [];
		where[ROOT] = [0, 0, 0];
		for (let k = ROOT; k < 5; k++) where[k + 1] = add(where[k], turned(ways[k], step(k)));
		for (let k = ROOT - 1; k >= 0; k--) where[k] = sub(where[k + 1], turned(ways[k], step(k)));
		const hipAt = add(where[0], turned(ways[0], sub(hip, bones[TRUNK[0]].a)));
		body.pitch = pitch;
		body.tailBase = { up: pitches[0] + pitch, turn: yaws[0] };
		if (!air) body.y = hipY - hipAt[1];
		body.heights = { hip: hipAt[1] + body.y, top: where[5][1] + turned(ways[5], sub(top, bones[TRUNK[5]].a))[1] + body.y };
		const base = [body.x + body.lean.x * Math.cos(yaw.x), body.y, body.z + body.sway.x + more.sway];
		return { ways, where: where.map((one) => add(one, base)) };
	}

	const osc = { hip: 0, top: 0, round: 0, yawHind: 0, yawFore: 0, rollHind: 0, rollFore: 0, sway: 0 };
	// What the stride does to the body. It rides up over a leg in a walk and down on it in a trot, at both ends twice in a
	// stride. In a gallop the back coils before the hind paws land and uncoils when they push off, and while the hips are
	// low the chest is high, and the other way around.
	function strides() {
		const { phase: p, speed } = body, moves = body.moves.x * body.bob.x, g = body.gallops.x, calm = (1 - g) * moves, run = g * moves, stands = look(STANDS, Math.abs(speed)), lag = body.pairs.x, wave = (t) => Math.cos(TAU * t);
		const rides = look([[0, 0.035], [6.8, 0.05], [10, 0], [16, -0.1], [24, -0.1]], Math.abs(speed));
		osc.hip = calm * rides * wave(2 * (p - stands / 2)) + run * 0.3 * wave(p - 0.67);
		osc.top = calm * rides * 0.9 * wave(2 * (p - lag - stands / 2)) + run * 0.3 * wave(p - 0.3);
		osc.round = run * (0.05 + 0.4 * wave(p + 0.05)) + calm * 0.025 * wave(2 * p);
		osc.yawHind = calm * 0.085 * wave(p); osc.yawFore = calm * 0.07 * wave(p - lag);
		osc.rollHind = calm * 0.055 * wave(p - 0.3); osc.rollFore = calm * 0.045 * wave(p - lag - 0.3);
		osc.sway = calm * 0.05 * wave(p - stands / 2);
		return stands;
	}

	// Where its hips and its chest are, seen from above and from its middle, when its back is bent to the side like this.
	function bent(yaw, front) {
		const turns = around(front - yaw), ends = { hips: [0, 0], chest: [0, 0] };
		for (let k = 0; k < 5; k++) {
			const [x] = step(k), a = yaw + turns * BENDS[k], end = k < ROOT ? ends.hips : ends.chest, way = k < ROOT ? -1 : 1;
			end[0] += Math.cos(a) * x * way; end[1] += Math.sin(a) * x * way;
		}
		return ends;
	}
	// Where a paw belongs when the body will be here, and turned like this: its ball, on the ground.
	function home(leg, x, z, ahead = 0, yaw = body.yaw.x, front = body.front.x) {
		const { isFore, side } = leg, [bx, bz] = bent(yaw, front)[isFore ? "chest" : "hips"], way = isFore ? front : yaw;
		const along = leg.ball[0] - rest(isFore ? "chest" : "pelvis")[0] + (isFore ? body.fore.x : body.hind.x) + ahead, across = side * mix(Math.abs(leg.ball[2]) * body.track.x, HAUNCH, isFore ? 0 : body.apart);
		const at = [x + bx + Math.cos(way) * along - Math.sin(way) * across, leg.ball[1], z + bz + Math.sin(way) * along + Math.cos(way) * across];
		if (body.within) { const [from, to, wide] = body.within; at[0] = clamp(at[0], from, to); at[2] = clamp(at[2], -wide, wide); }
		at[1] += ground(at[0], at[2]);
		return at;
	}
	// aims: where it comes down, and faces: which way it points there, if that isn't where it belongs by then.
	function lift(leg, lasts, high, aims = null, faces = null) {
		const { points } = leg;
		Object.assign(leg, { down: false, from: [...(points.at(-1) || leg.ballAt)], s: 0, lasts, lift: high, rolls: leg.rolled, stood: 0, goal: null, drifts: [0, 0, 0], aims, faces });
	}
	// It is down, right where it is now.
	function land(leg) {
		const [x, , z] = leg.ballAt, high = ground(x, z);
		Object.assign(leg, { down: true, s: 0, stood: 0, high, toeAt: toeOf(leg, [x, leg.ball[1] + high, z], 0, leg.yaw), rolled: 0, folds: 0 });
	}
	// How much a paw has to be lifted to get over what lies on its way. rises: how high it is after each part of it
	function clears({ from, ball }, goal, rises) {
		let most = 0;
		for (let s = 0.1; s < 0.95; s += 0.1) { const [x, y, z] = from.map((one, k) => mix(one, goal[k], eased(s))), over = ball[1] + ground(x, z) - y; if (over > 0.02) most = Math.max(most, (over + OVER[0]) / Math.max(rises(s), 0.3)); }
		return Math.min(most, OVER[1]);
	}
	// What it stands on may be moved, or pressed down.
	function follow(leg, dt) {
		const more = (ground(leg.toeAt[0], leg.toeAt[2]) - leg.high) * (1 - Math.exp(-dt * 12));
		leg.high += more;
		leg.toeAt[1] += more;
	}

	function walk(dt, stands) {
		const { speed, gain } = body, fast = Math.abs(speed), pace = look(STRIDES, fast), g = body.gallops.x;
		if (body.clocked) body.phase = frac(body.phase + pace * dt);
		legs.forEach((leg, i) => {
			const isRight = i % 2, lag = body.pairs.x, wanted = body.gait === "gallop" ? GALLOP[i] : (isRight ? 0.5 : 0) + (leg.isFore ? lag : 0);
			leg.off = frac(leg.off + clamp(((frac(wanted - leg.off + 0.5) - 0.5)), -dt * 2.4, dt * 2.4));
			leg.stood += dt;
			const p = frac(body.phase - leg.off), swings = Math.max((1 - stands) / pace, 0.13), yaw = leg.isFore ? body.front.x : body.yaw.x;
			if (leg.free) return reachOut(leg, dt, yaw);
			if (leg.down) {
				follow(leg, dt);
				const back = body.clocked ? smooth((p / stands - 0.7) / 0.3) * clamp(fast / 6, 0, 1) : 0, late = smooth(((leg.stretch || 0) - 0.93) / 0.07);
				leg.rolled += (Math.max(back * (leg.isFore ? 0.5 : 0.75), late * 0.9) - leg.rolled) * (1 - Math.exp(-dt * 34));
				const goes = body.clocked ? p > stands && p < 0.97 && leg.stood > 0.05 : false, belongs = home(leg, body.x, body.z), off = Math.hypot(leg.points.at(-1)?.[0] - belongs[0], leg.points.at(-1)?.[2] - belongs[2]);
				const partner = legs[i ^ 1], twisted = Math.abs(around(leg.yaw - yaw)) > 0.5;
				// When it brakes it doesn't leave a leg behind, but puts it down in front of itself once more.
				const trails = body.clocked && gain * Math.sign(speed) < -25 && (belongs[0] - (leg.points.at(-1)?.[0] ?? belongs[0])) * Math.cos(yaw) * Math.sign(speed) > 0.7 && partner.down && partner.stood > 0.04;
				if (trails && !goes) lift(leg, 0.16, 0.34);
				else if (goes) lift(leg, swings, look([[0, 0.24], [7, 0.34], [16, 0.5], [24, leg.isFore ? 1.05 : 0.85]], fast) * (body.low || 1));
				else if (!body.clocked && !body.air && !body.isLed && (off > (body.fussy || 0.16) || twisted) && partner.down && partner.stood > 0.06 && legs.filter((one) => !one.down).length < 2 && leg.stood > 0.12) lift(leg, clamp(0.17 + off * 0.05, 0.17, 0.26), clamp(0.12 + off * 0.16, 0.14, 0.42));
				else if (!body.air && (leg.stretch || 0) > 1.03 && partner.down) lift(leg, 0.16, 0.3);
				if (leg.down) return;
			}
			leg.s += dt / leg.lasts;
			// It comes down where the body will be by then, and half of what it will pass over it further on.
			const left = Math.max(1 - leg.s, 0) * leg.lasts, stops = gain * speed < 0 ? Math.min(left, -speed / gain) : left, gone = speed * stops + (gain * stops * stops) / 2, then = body.clocked ? speed + gain * stops : 0;
			const f = [Math.cos(body.yaw.x), Math.sin(body.yaw.x)], aims = leg.aims || home(leg, body.x + f[0] * gone, body.z + f[1] * gone, (then * stands) / pace / 2 - clamp(gain, -80, 40) * (leg.isFore ? 0.007 : 0.006));
			// When it changes its mind on the way, the paw is not in another place at once.
			const isNew = !leg.goal, reaches = leg.isFore ? g : 0, top = mix(leg.isFore ? 0.42 : 0.4 - 0.1 * g, 0.56, reaches), rises = (s) => (s < top ? smooth(s / top) : smooth((1 - s) / (1 - top)));
			if (isNew) leg.goal = aims.map((one) => new Spring(one));
			const goal = leg.goal.map((one, k) => one.to(aims[k], 26, dt));
			if (isNew) leg.lift = Math.max(leg.lift, clears(leg, goal, rises));
			const faces = leg.faces ?? yaw;
			leg.yaw = faces + around(leg.yaw - faces) * Math.exp(-dt * 18);
			// In a gallop a front paw stays up until it has reached out as far as it can, and comes down backwards.
			const t = eased(leg.s / (1 - 0.16 * reaches)), high = rises(leg.s);
			const over = reaches * 0.55 * Math.sin(Math.PI * clamp((leg.s - 0.5) / 0.5, 0, 1));
			leg.ballAt = [mix(leg.from[0], goal[0], t) + f[0] * over, mix(leg.from[1], goal[1], t) + leg.lift * high, mix(leg.from[2], goal[2], t) + f[1] * over];
			// It takes along the speed that it had, for a moment.
			leg.ballAt = leg.ballAt.map((one, k) => one + leg.drifts[k] * leg.s * leg.lasts * (1 - leg.s) ** 3);
			// Right under its hip it can't be higher than it folds, or its knee would jump. Rather than that it goes through what it climbs on, as nobody sees it.
			const [hipX, hipY, hipZ] = leg.points[0] || leg.pivot, aside = Math.hypot(leg.ballAt[0] - hipX, leg.ballAt[2] - hipZ), most = aside < FOLDS ? hipY - Math.sqrt(FOLDS ** 2 - aside ** 2) : Infinity;
			leg.ballAt[1] = Math.max(Math.min(leg.ballAt[1], most), leg.ball[1] + Math.min(ground(leg.from[0], leg.from[2]), ground(goal[0], goal[2])));
			// In a gallop a leg is folded up on its way: the front paws are under the chest until the hind ones have pushed off.
			if (g > 0.01 && leg.points.length) {
				const pivot = leg.points[0], v = sub(leg.ballAt, pivot), far = size(v), most = leg.full * mix(1.02, leg.isFore ? 0.72 : 0.68, g * smooth(leg.s / 0.25) * (1 - smooth((leg.s - (leg.isFore ? 0.42 : 0.5)) / 0.36)));
				if (far > most) leg.ballAt = add(pivot, times(v, most / far));
			}
			// The paw hangs from the wrist when it is lifted, and opens again before it comes down.
			const h = clamp(leg.s * (1.25 + reaches * 0.4), 0, 1), hangs = smooth(h / 0.45) * smooth((1 - h) / 0.55), much = clamp(leg.lift / 0.5, 0.3, 1.5);
			leg.folds = leg.isFore ? hangs * (0.9 + g * 0.5) * much : 0;
			leg.rolled = mix(leg.rolls, 0, smooth(leg.s * 1.6)) + hangs * (leg.isFore ? 0.8 : 0.9) * much - 0.14 * smooth((leg.s - 0.6) / 0.25) * smooth((1 - leg.s) / 0.15);
			if (leg.s >= 1) land(leg);
		});
	}
	// A paw that does something else: it goes to a point, on springs. to: that point, as high over the ground there. isAbove: or as high as it is.
	function reachOut(leg, dt, yaw) {
		const { free } = leg;
		leg.yaw = yaw + around(leg.yaw - yaw) * Math.exp(-dt * 18);
		free.at ||= (leg.points.at(-1) || leg.ballAt).map((one) => new Spring(one));
		free.fold ||= new Spring(leg.folds); free.roll ||= new Spring(leg.rolled);
		// While it flies its paws go along with it, and so does what they go to.
		if (body.air) { free.at[0].x += body.air.vx * dt; free.at[1].x += body.air.vy * dt; }
		const [x, y, z] = free.to, to = [x, free.isAbove ? y : y + ground(x, z), z];
		leg.ballAt = free.at.map((one, k) => one.to(to[k], free.quick || 20, dt));
		// It can't be folded up any further than this.
		if (leg.points.length) { const v = sub(leg.ballAt, leg.points[0]), far = size(v), least = leg.full * (leg.isFore ? 0.65 : 0.5); if (far < least) leg.ballAt = add(leg.points[0], times(v, least / Math.max(far, 0.05))); }
		leg.folds = free.fold.to(free.folds || 0, free.quick || 20, dt);
		leg.rolled = free.roll.to(free.rolls || 0, free.quick || 20, dt);
		leg.down = false;
	}
	// Gives the paw back to the floor.
	function place(leg, lasts = 0.2) {
		if (!leg.free) return;
		const drifts = leg.free.at?.map((one) => one.v) || [0, 0, 0];
		leg.free = null;
		const { folds } = leg;
		lift(leg, lasts, 0.02);
		Object.assign(leg, { folds, drifts });
	}

	// want: how fast it goes, which way it faces (yaw, front), how it is held, and what it looks at.
	function move(dt, want) {
		body.time += dt;
		const { held } = want, quick = want.quick || 9;
		// speed. gain is how fast that changes
		const push = clamp((want.speed - body.speed) * (want.eager || 9), body.speed < 0 && want.speed <= 0 ? -30 : -(want.brakes || 60), want.gains || 60), before = body.speed;
		body.speed += push * dt;
		if (Math.sign(want.speed - before) !== Math.sign(want.speed - body.speed)) body.speed = want.speed;
		body.gain = (body.speed - before) / dt;
		const fast = Math.abs(body.speed);
		// The gait changes with the speed, but not back and forth. When it stops, the paws come to rest one by one.
		if (body.gait === "gallop" ? fast < 13 : fast > 18.5) body.gait = body.gait === "gallop" ? "walk" : "gallop";
		if (fast > 0.8 || Math.abs(want.speed) > 0.8) {
			if (!body.clocked) startStride();
			body.clocked = true;
		}
		else if (body.clocked) body.clocked = false;
		body.gallops.to(body.gait === "gallop" ? 1 : 0, 14, dt);
		body.pairs.to(look([[7, 0.25], [13, 0.5]], fast), 10, dt);
		body.moves.to(body.clocked ? clamp(fast / 4, 0, 1) : 0, 9, dt);
		const stands = strides();

		body.fussy = want.fussy;
		body.isLed = Boolean(want.at);
		if (body.air) fly(dt, want);
		else {
			body.x += Math.cos(body.yaw.x) * body.speed * dt;
			body.z += Math.sin(body.yaw.x) * body.speed * dt;
			// It leans back on its hind legs when it brakes, and into it when it sets off.
			const brakes = clamp(-body.gain / 60, -0.7, 1);
			body.hip.to(held.hip - Math.max(brakes, 0) * 0.3 + Math.min(brakes, 0) * 0.16, quick, dt);
			body.top.to(held.top + Math.max(brakes, 0) * 0.04 + Math.min(brakes, 0) * 0.12, quick, dt);
			body.round.to((held.round + Math.max(brakes, 0) * 12) * RAD, quick, dt);
		}
		if (want.at) { // it goes a way that was worked out before: see turn() in cat-mind.js
			const { yaw, front, hips } = want.at, from = bent(yaw, front).hips;
			body.yaw.set(yaw, (yaw - body.yaw.x) / dt);
			body.front.set(front, (front - body.front.x) / dt);
			body.x = hips[0] - from[0]; body.z = hips[1] - from[1];
		} else {
			body.z -= clamp(body.z * (1 - Math.exp(-dt * (1.2 + fast * 0.25))), -ASIDE * dt, ASIDE * dt);
			body.yaw.to(body.yaw.x + around(want.yaw - body.yaw.x), want.turns || 7, dt);
			body.front.to(body.front.x + around((want.front ?? want.yaw) - body.front.x), (want.turns || 7) * 1.5, dt);
		}
		body.fore.to(held.fore, quick, dt); body.hind.to(held.hind, quick, dt); body.track.to(held.track, quick, dt); body.heel.to(held.heel, quick, dt); body.spread.to(held.spread || 0, quick, dt); body.apart = held.spread || 0;
		body.knees.to(held.knees ?? KNEES, quick, dt);
		rise(9, dt, want.rises);
		body.lean.to(want.lean || 0, want.leans || 12, dt); body.sway.to(want.sway || 0, 16, dt); body.roll.to(want.roll || 0, 14, dt);
		body.fur.to(want.fur || 0, 12, dt); body.pupil.to(want.pupil ?? 0.35, 6, dt); body.ears.to(want.ears || 0, 14, dt);
		walk(dt, stands);
		tail(dt, held, want);
		return pose(dt, want);
	}
	// The ground that its hips and its chest are over: what is right under them (when it sits up they are much nearer to its middle than when it stands), and where the paws of that end stand, or are going to. quick: null is at once.
	// to: or that is known already, when it jumps
	function rise(quick, dt, to) {
		const ends = bent(body.yaw.x, body.front.x);
		for (const [name, end, now, its] of [["hip", ends.hips, spot.hips, legs.slice(0, 2)], ["top", ends.chest, spot.chest, legs.slice(2)]]) {
			const [hereX, , hereZ] = (quick && now) || [body.x + end[0], 0, body.z + end[1]], high = to ?? (ground(hereX, hereZ) + its.reduce((sum, { points, ballAt, down, free, goal }) => { const [x, , z] = !down && !free && goal ? goal.map((one) => one.x) : points.at(-1) || ballAt; return sum + ground(x, z); }, 0)) / 3;
			if (quick) body.rises[name].to(high, quick, dt); else body.rises[name].set(high);
		}
		const all = to ?? (body.rises.hip.x + body.rises.top.x) / 2;
		if (quick) body.lift.to(all, quick, dt); else body.lift.set(all);
	}
	// The first stride begins with the leg that stands furthest back.
	function startStride() {
		const behind = legs.slice(0, 2).map((leg, i) => (leg.points.at(-1)?.[0] || 0) * Math.cos(body.yaw.x) + (leg.points.at(-1)?.[2] || 0) * Math.sin(body.yaw.x)), first = behind[0] < behind[1] ? 0 : 1, stands = look(STANDS, 6);
		body.phase = frac((first ? 0.5 : 0) + stands - 0.02);
		legs.forEach((leg, i) => { leg.off = (i % 2 ? 0.5 : 0) + (leg.isFore ? body.pairs.x : 0); });
	}

	// Each part of the tail follows the one before it, a little later, so a movement runs through to the tip.
	function tail(dt, held, want) {
		const n = Math.max(Math.ceil(dt / 0.004), 1), h = dt / n;
		held.tail.forEach((one, k) => body.tailHeld[k].to(one * RAD, 7, dt));
		body.tailTurn.to(want.tailTurn || 0, 6, dt);
		const hips = body.tailBase || { up: 0, turn: body.yaw.x };
		for (let i = 0; i < n; i++) {
			let up = hips.up * 0.75, turn = hips.turn;
			body.tail.forEach((part, k) => {
				const stiff = (26 - k * 1.7) ** 2, calms = 2 * 0.62 * (26 - k * 1.7), beat = body.time * TAU;
				const sways = Math.sin(beat * 0.32 - k * 0.55) * 0.05 * (0.4 + k * 0.12), nods = Math.sin(beat * 0.21 - k * 0.5) * 0.03 + (want.twitch || 0) * (k > 5 ? (k - 5) * 0.16 : 0);
				const upTo = up - body.tailHeld[k].x + nods, turnTo = turn + body.tailTurn.x * CURLS[k] + sways;
				part.upV += ((upTo - part.up) * stiff - part.upV * calms) * h; part.up += part.upV * h;
				part.turnV += ((turnTo - part.turn) * stiff - part.turnV * calms) * h; part.turn += part.turnV * h;
				up = part.up; turn = part.turn;
			});
		}
	}

	function pose(dt, want) {
		// Its flanks and its belly go out when it breathes in, and there is a short rest after it has breathed out.
		body.breath = frac(body.breath + dt * (want.breath || 0.45));
		body.full = body.breath < 0.42 ? smooth(body.breath / 0.42) : 1 - smooth((body.breath - 0.42) / 0.48);
		const { ways, where } = trunk(osc), wide = [0, 0.6, 1, 1, 0.7, 0.3].map((much) => 1 + much * body.full * 0.032);
		TRUNK.forEach((k, i) => put(k, [ways[i][0], times(ways[i][1], wide[i]), times(ways[i][2], wide[i] + SPREADS[i] * body.spread.x)], where[i]));
		const [hips, chest] = [ways[0], ways[5]];

		// The neck takes the head to its height, so that this stays level while the body goes up and down under it.
		const base = add(where[5], turned(chest, sub(rest("neck1"), rest("chest")))), first = sub(rest("neck2"), rest("neck1")), second = sub(rest("head"), rest("neck2")), whole = add(first, second), long = size(whole);
		const chestPitch = Math.asin(clamp(chest[0][1], -1, 1)), chestYaw = Math.atan2(chest[0][2], chest[0][0]);
		if (body.air) body.headY.set(spot.headAt?.[1] ?? 2.5);
		else body.headY.to(want.held.head + body.rises.top.x, want.quick || 9, dt);
		const level = Math.asin(clamp((body.headY.x - base[1]) / long, -0.93, 0.93)) - angle(whole);
		const rises = body.neck.to(clamp(body.air ? chestPitch * 0.35 + (want.headUp ?? 0) : level, chestPitch - 1.35, chestPitch + 1.1), body.air ? 13 : 26, dt);
		const eyes = aim(dt, want, base, chestYaw), neckYaw = chestYaw + around(body.gazeYaw.x - chestYaw) * 0.45;
		const ways1 = facing(mix(chestYaw, neckYaw, 0.5), mix(chestPitch, rises, 0.55)), ways2 = facing(neckYaw, mix(chestPitch, rises, 1.1), body.tilt.x * 0.4);
		const mid = add(base, turned(ways1, first)), headAt = add(mid, turned(ways2, second)), head = facing(body.gazeYaw.x, body.gazePitch.x, body.tilt.x).map((way) => times(way, HEADS));
		put(NECK[0], ways1, base); put(NECK[1], ways2, mid); put(HEAD, head, headAt);
		for (const [name, k, s] of [["earR", 0, 1], ["earL", 1, -1]]) {
			const turn = body.earTurn[k].to((want.earTurn?.[k] || 0) + body.ears.x * 0.7, 16, dt), back = body.ears.x, a = rest(name);
			// back and out, about its root
			const c = Math.cos(turn * s), sn = Math.sin(turn * s), x = [c, 0, sn], z = [-sn, 0, c], cb = Math.cos(back * 0.95), sb = Math.sin(back * 0.95);
			const lay = ([p, q, r]) => { const p2 = p * cb - q * sb, q2 = p * sb + q * cb, co = Math.cos(back * 0.3 * s), so = Math.sin(back * 0.3 * s); return [p2, q2 * co - r * so, q2 * so + r * co]; };
			const all = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((axis) => { const v = lay(axis), w = [x[0] * v[0] + z[0] * v[2], v[1], x[2] * v[0] + z[2] * v[2]]; return turned(head, w); });
			put(at[name], all, add(headAt, turned(head, sub(a, rest("head")))));
		}
		// tail
		let from = add(where[0], turned(hips, sub(rest("tail0"), rest("pelvis"))));
		body.tail.forEach((part, k) => {
			const along = sub(end(`tail${k}`), rest(`tail${k}`)), thick = 0.22 - k * 0.009, lowest = Math.asin(clamp((thick + ground(from[0], from[2]) - from[1]) / size(along), -1, 1)), slopes = Math.atan2(along[1], -along[0]) - part.up;
			if (slopes < lowest) { part.up -= lowest - slopes; part.upV = Math.min(part.upV, 0); }
			const way = facing(part.turn, part.up);
			put(TAIL[k], way, from);
			from = add(from, turned(way, along));
		});
		spot.tail = from;

		legs.forEach((leg) => {
			const girdle = leg.isFore ? 5 : 0, way = ways[girdle], base = leg.isFore ? rest("chest") : rest("pelvis"), local = sub(leg.pivot, base);
			let ball = leg.down ? rolledBall(leg, leg.toeAt, leg.rolled, leg.yaw) : leg.ballAt;
			if (leg.isFore) { // the shoulder blade glides: up when the leg is folded under it, and forward with the paw
				const plain = add(where[5], turned(way, local)), ahead = dot(sub(ball, plain), way[0]), up = clamp((2.45 - (plain[1] - ball[1])) * 0.22, 0, 0.24);
				local[0] += clamp(ahead * 0.1, -0.12, 0.14); local[1] += up;
			} else local[2] *= 1 + SPREADS[0] * body.spread.x;
			const pivot = add(where[girdle], turned(way, local)), heel = leg.isFore ? 0 : body.heel.x * (leg.flat += ((leg.down ? 1 : 0.6) - leg.flat) * (1 - Math.exp(-dt * 16)));
			let points = fold(leg, pivot, ball, way, heel);
			// At the end of its reach it goes up on its toes.
			let rolled = leg.rolled;
			if (leg.down) for (let k = 0; k < 6 && leg.stretch > 0.985; k++) { rolled = Math.min(rolled + (leg.stretch - 0.985) * 4, 1.35); ball = rolledBall(leg, leg.toeAt, rolled, leg.yaw); points = fold(leg, pivot, ball, way, heel); }
			const toe = leg.down && leg.stretch <= 1 ? leg.toeAt : toeOf(leg, points.at(-1), rolled, leg.yaw);
			leg.points = points;
			leg.ballAt = points.at(-1);
			const all = [...points, toe];
			leg.parts.forEach((k, i) => span(k, all[i], all[i + 1], i === leg.parts.length - 1 ? facing(leg.yaw)[2] : way[2]));
		});
		// What others need to know.
		const inHead = (v) => add(headAt, turned(head, sub(v, rest("head"))));
		Object.assign(spot, { headAt, head, nose: inHead(end("head")), eyes, inHead, chest: where[5], hips: where[0] });
		body.hipY = body.hip.x + osc.hip;
		return matrices;
	}

	// The eyes go first, and the head follows: fast when it is far, and hardly at all for what is near the middle of its view,
	// as the eyes can do that alone.
	function aim(dt, want, base, chestYaw) {
		// Seen from where its head is when it looks straight ahead. If it was from where that is now, every look would change the next one.
		const from = [base[0] + Math.cos(chestYaw) * 0.8, spot.headAt?.[1] ?? base[1] + 0.5, base[2] + Math.sin(chestYaw) * 0.8];
		let yaw = chestYaw, pitch = -NODS / 2;
		if (want.look) {
			const v = sub(want.look, from), flat = Math.hypot(v[0], v[2]), turn = around(Math.atan2(v[2], v[0]) - chestYaw), far = Math.abs(turn);
			// What is right behind it is now a little to the left, and now to the right. It looks for that over the shoulder that can be
			// seen, and not as far around as it can. What is right under its chin it only looks down at.
			const side = far > 2.2 ? (Math.cos(chestYaw) > 0 ? 1 : -1) : Math.sign(turn), goes = far < 1.45 ? far : mix(1.45, 1.05, smooth((far - 1.8) / 1.1) * (want.at ? 0 : 1));
			yaw += side * goes * smooth((flat - 0.15) / 1.15);
			pitch = Math.atan2(v[1], Math.max(flat, 0.4)) - NODS;
		}
		pitch = clamp(pitch, -1.15, 0.95);
		const bows = pitch * (pitch < 0 ? 0.76 : 0.62); // to look down or up it moves its head for the most part, and its eyes do the rest
		const gaze = (body.gaze ||= { yaw, pitch: bows }), off = Math.hypot(around(yaw - gaze.yaw), bows - gaze.pitch), rests = want.still ? 0.16 : 0.05;
		const part = 1 - Math.exp(-dt * (want.follows ? 20 : mix(1.5, 18, smooth((off - rests) / 0.4))));
		gaze.yaw += around(yaw - gaze.yaw) * part;
		gaze.pitch += (bows - gaze.pitch) * part;
		const quick = want.glances || 15;
		body.gazeYaw.to(body.gazeYaw.x + around(body.gaze.yaw - body.gazeYaw.x), quick, dt);
		body.gazePitch.to(body.gaze.pitch, quick, dt);
		body.tilt.to(want.tilt || 0, 7, dt);
		body.eyeYaw.to(clamp(around(yaw - body.gazeYaw.x), -0.42, 0.42), 32, dt);
		body.eyePitch.to(clamp(pitch - body.gazePitch.x, -0.3, 0.3) + NODS / 2, 32, dt);
		return { yaw: body.eyeYaw.x, pitch: body.eyePitch.x };
	}

	// Off the floor: from here on it flies. turns: how fast it pitches. While its legs still push it, ax and ay are what they add.
	function leap(vx, vy, turns = 0) {
		body.air = { vx, vy, turns, t: 0, ax: 0, ay: 0, pushes: 0 };
		body.clocked = false;
	}
	function fly(dt, want) {
		const { air } = body, isPushed = air.t < air.pushes;
		air.t += dt;
		air.vx += (isPushed ? air.ax : 0) * dt; air.vy += (isPushed ? air.ay : -GRAVITY) * dt;
		body.x += air.vx * dt; body.y += air.vy * dt;
		body.pitch += air.turns * dt;
		body.round.to(want.bent ?? body.round.x, 16, dt);
	}
	// Down again. The springs take over how fast its hips and its shoulders came down, so it sinks in and comes up. high: how high the ground is that it lands on, if that isn't under all of it yet
	function alight(high = null) {
		if (high !== null) { body.rises.hip.set(high); body.rises.top.set(high); }
		const { air, heights, rises } = body, ahead = legs[FORE_L].pivot[0] - legs[HIND_L].pivot[0];
		body.hip.set(heights.hip - rises.hip.x, clamp(air.vy - (air.turns * ahead) / 2, -20, 0)); body.top.set(heights.top - rises.top.x, clamp(air.vy + (air.turns * ahead) / 2, -20, 0));
		body.speed = air.vx * Math.cos(body.yaw.x) * 0.9;
		body.air = null;
	}

	// Puts it somewhere at once, standing.
	function stand(x, yaw, held = HELD.stand, z = 0) {
		Object.assign(body, { x, z, speed: 0, air: null, within: null, clocked: false, gait: "walk" });
		for (const [name, value] of Object.entries({ yaw, front: yaw, hip: held.hip, top: held.top, round: held.round * RAD, headY: held.head, fore: held.fore, hind: held.hind, track: held.track, heel: held.heel, spread: held.spread || 0, knees: held.knees ?? KNEES, gazeYaw: yaw, gazePitch: 0 })) body[name].set(value);
		Object.assign(body, { gaze: null, apart: held.spread || 0 });
		held.tail.forEach((one, k) => body.tailHeld[k].set(one * RAD));
		let up = 0;
		body.tail.forEach((part, k) => { up -= held.tail[k] * RAD; Object.assign(part, { up, upV: 0, turn: yaw, turnV: 0 }); });
		for (const leg of legs) { leg.free = null; leg.yaw = yaw; leg.points = []; leg.ballAt = home(leg, x, z); land(leg); }
		spot.hips = spot.chest = null;
		rise(null);
		body.headY.set(held.head + body.rises.top.x);
	}
	// Its way is now another one, so far further back: from there, it is that much nearer to the front.
	function shift(by) {
		body.z += by;
		for (const leg of legs) {
			for (const at of new Set([leg.toeAt, leg.ballAt, leg.from, leg.aims, ...leg.points])) if (at) at[2] += by;
			leg.goal?.[2].set(leg.goal[2].x + by, leg.goal[2].v);
			if (leg.free) { leg.free.to[2] += by; leg.free.at?.[2].set(leg.free.at[2].x + by, leg.free.at[2].v); }
		}
		for (const name of ["headAt", "chest", "hips", "nose"]) if (spot[name]) spot[name][2] += by;
	}

	return { body, legs, spot, matrices, ground, move, stand, shift, leap, alight, lift, land, place, home, bent, at };
}
