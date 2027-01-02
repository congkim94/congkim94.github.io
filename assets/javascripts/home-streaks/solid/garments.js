// The clothes in the room of the solid things. In a tear each is as it hangs, and turns over. Once it is out it is live cloth (weave.js): it falls, and is steered a little in the air, so that it comes to lie the way
// that somebody would lay it down. Where something is in its way it bends over that. What is seen of it: dress.js.
// In meters and seconds (view.js).
import { MADE } from "../made.js?v=3";
import { gathers } from "../through.js?v=7";
import { createBed, layers, topsOf } from "./beds.js?v=2";
import { createDress, loadDress } from "./dress.js?v=6";
import { STEP } from "./engine.js?v=5";
import { about, after, axes, plus } from "./space.js?v=1";
import { AHEAD, RIGHT, UP } from "./view.js?v=2";
import { WEIGHT, createWeave, shaped, threads } from "./weave.js?v=6";

// How firm each is. patch: how large the parts of it are that keep their shape, m from their middle to their edge, and firm: how soon they get back to it, radians per second. calms: how soon its parts stop
// moving against each other, per second. rough: how little it shines, fuzz: how much light its fibers catch, and light: how bright the lamps are for it, so that it looks like on a phone.
const LIKE = {
	pants: { patch: 0.13, firm: 50, calms: 10, rough: 0.9, fuzz: 0.06, light: 1.17 }, bomber: { patch: 0.15, firm: 48, calms: 11, rough: 0.55, fuzz: 0, light: 1.1 },
	shirt: { patch: 0.1, firm: 26, calms: 8, rough: 0.88, fuzz: 0, light: 1.43 }, blazer: { patch: 0.13, firm: 50, calms: 11, rough: 0.82, fuzz: 0.1, light: 0.67 },
};
const NEAR = 0.03, SOONER = 0.045, INTO = 0.005; // m that something is away from it and still counts as in its way, and how many seconds ahead of that when it is fast. And m from which on it pushes into cloth that lies there
const GRIP = 0.05, FOLLOWS = 19; // m around the place where the hand holds it, and how soon it follows the hand, per second: the heavier, the later
const FRONT = 0.02, BACK = 0.06, FALLS = 1, EDGE = 0.02, SPARE = 0.1, VARIES = 0.008, TOO_LARGE = 3; // how much what falls would rather lie with its top to the back, and how much on its back, and how long it may take to get down. m that it stays away from the front edge, and that it can reach past the wall. How much it is all the same which way it lies, and how much it matters that it fits
const THICKER = [0.6, 1.5, 0.01], HANGS = 0.3, BESIDE = 0.03; // how thick it can be where it lies there, in parts of how thick it is when it lies flat, and m more than that. How high it can hang over what it lies on. And m around what lies on it, where that presses it down, too
const BOX = 0.03, LIFTS = 0.015, MOVES = 0.006, GONE = 0.03, HAIR = 0.0002; // m, for how high it lies, for what falls on it. How much higher than that what it lies on itself has to get to move it, and how far what is hard has to get, and until that counts as gone. And what is too little to be seen

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
const across = (at) => { let low = Infinity, high = -Infinity; for (let k = 0; k < at.length; k += 3) { low = Math.min(low, at[k]); high = Math.max(high, at[k]); } return high - low; }; // how wide it is as it hangs, m

// A hard thing, as weave.js wants it
const hard = ({ which, came, at, turn, body, model, flip, over }) => { const { x, y, z } = body.linvel(), spin = body.angvel(); return { which, came, at, turned: axes(turn), spin: [spin.x, spin.y, spin.z], reach: model.far, parts: model.parts(flip), over, near: NEAR + Math.hypot(x, y, z) * SOONER }; };

// isFine: how finely they are drawn, see dress.js
export function createGarments({ isFine = true } = {}) {
	const all = {};

	function make(name) {
		const { data, dress, held, hangs, lies, thick, wide } = all[name], { points, index, of, hang } = data, size = points * 3;
		const at = new Float64Array(size), fast = new Float64Array(size), goes = new Float64Array(size), soft = new Float32Array(points), lifts = new Float32Array(points), weave = createWeave(held, at, fast), { began, out } = weave;
		const net = { isCloth: true, name, points: new Float32Array(dress.many * 3), outs: new Float32Array(dress.many * 3), uv: dress.uv, shines: dress.shines, index: dress.index, outside: dress.outside, inside: dress.inside, casts: dress.casts, thick: data.thick, tone: data.tone, lining: data.inside, rough: LIKE[name].rough, fuzz: LIKE[name].fuzz, light: LIKE[name].light, parts: null, isNew: false };
		let which = 0, turn = 0, aside = 0, time = 0, isLive = false, rests = false, isShown = false, grip = null, downs = 0, every = 0, waited = 0, heights = null, last = new Map(), props = null, seen = new Float32Array(size), next = new Float32Array(size); // and where the hard things near it were the last time. And since it came to rest: the ones under it, which hold it up, and where each was then. And where its points are in the picture, and in the next one
		const low = [0, 0, 0], high = [0, 0, 0];

		// How it is turned in the air, so long before it touches the floor or after that
		const flies = (seconds) => { const [lean, roll, leans, rolls] = data.flies[which]; return axes(after(about([0, 1, 0], turn), after(about([1, 0, 0], aside ? lean : lean + leans * seconds), about([0, 0, 1], aside || roll + rolls * seconds)))); };
		const put = (r, k) => { const [x, y, z] = [0, 1, 2].map((n) => hang[k * 3 + n] - hangs.middle[n]); return [0, 1, 2].map((n) => r[n] * x + r[3 + n] * y + r[6 + n] * z); };
		function fly(middle) {
			const r = flies(time), isFirst = !every;
			began.set(at);
			for (let k = 0; k < points; k++) { const place = put(r, k); for (let n = 0; n < 3; n++) at[k * 3 + n] = place[n] + middle[n]; }
			if (isFirst) began.set(at);
			for (let k = 0; k < size; k++) fast[k] = (at[k] - began[k]) / STEP;
			every = 1;
		}
		function measure() {
			for (const n of [0, 1, 2]) {
				let least = Infinity, most = -Infinity;
				for (let k = n; k < size; k += 3) { const one = at[k]; if (one < least) least = one; if (one > most) most = one; }
				low[n] = least; high[n] = most;
			}
		}
		// Does a way from there go through the box that it is in? Most don't, and then none of its triangles has to be looked at.
		function isOnWay(from, way) {
			let near = 0, far = Infinity;
			for (const n of [0, 1, 2]) { const [a, b] = [low[n], high[n]].map((end) => (end - from[n]) / (way[n] || 1e-9)); near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b)); }
			return near <= far;
		}
		const isNear = ({ at: [x, y, z], reach, near }) => { const far = reach + near; return x > low[0] - far && x < high[0] + far && y > low[1] - far && y < high[1] + far && z > low[2] - far && z < high[2] + far; }, around = (solids) => solids.map(hard).filter(isNear);
		// Is it somewhere else than when this came to rest?
		const hasMoved = ({ came, at: here, turned: how, reach }) => { const then = last.get(came); return !then || Math.hypot(...plus(here, then.at, -1)) + Math.hypot(...how.map((one, k) => one - then.turned[k])) * reach > MOVES; };
		// Is any of its points where something hard is, or near that? isIn: only when it is in there
		function meets(solids, isIn) {
			return solids.some(({ at: [x, y, z], turned: r, reach, parts, near: most = NEAR }) => {
				const near = isIn ? INTO : most;
				for (let k = 0; k < size; k += 3) {
					const dx = at[k] - x, dy = at[k + 1] - y, dz = at[k + 2] - z;
					if (dx * dx + dy * dy + dz * dz > (reach + near) ** 2) continue;
					const a = r[0] * dx + r[1] * dy + r[2] * dz, b = r[3] * dx + r[4] * dy + r[5] * dz, d = r[6] * dx + r[7] * dy + r[8] * dz;
					if (parts.some(({ sides, middle, far }) => { if (Math.hypot(a - middle[0], b - middle[1], d - middle[2]) > far + near) return false; for (let i = 0; i < sides.length; i += 4) if (sides[i] * a + sides[i + 1] * b + sides[i + 2] * d - sides[i + 3] > near) return false; return true; })) return true;
				}
				return false;
			});
		}
		// me: what it is for the things that lie on it
		function rest(me) {
			rests = true; isShown = false; fast.fill(0); measure(); heights = null;
			props ||= new Map();
			for (const [came, one] of last) if (!props.has(came) && !one.over?.has(me) && covers(one)) props.set(came, one.at);
		}
		// Is it over that, as seen from above?
		function covers(one) { const top = topsOf(one); for (let k = 0; k < size; k += 3) if (top(at[k], at[k + 2]) > 0) return true; return false; }

		const self = {
			net,
			get rests() { return rests; },
			get size() { return aside ? [data.long, wide, 0.2] : [0.5, data.long, 0.2]; }, // about, when it comes
			// It is going to fall in that way, turned around by so much, and on its side by so much (off), or as it hangs. And then that long until it touches the floor.
			starts(way, around, off = 0) { which = way; turn = around; aside = off; },
			comes(lasts) { time = -lasts; },
			// A few of its points, from its middle, so long after it touches the floor. And how high its middle is then
			few: (seconds) => { const r = flies(seconds); return data.some.map((k) => put(r, k)); },
			low: () => { const r = flies(0); return -Math.min(...data.some.map((k) => put(r, k)[1])); },
			middle: () => [0, 1, 2].map((n) => (low[n] + high[n]) / 2),
			// middle: where that is, as long as it is in a tear. isOut: it isn't any more. solids: the hard things, and me: what it is for those that lie on it (over). corner: what is always there. ground and walls: see weave.js. half and deep: see drop().
			// wants: after how many steps it is worked out again. beat: on a phone, which step this is, so that not all of them are worked out for the same picture.
			step(middle, solids, { isOut, me, corner, ground, walls, half, deep, wants = 2, beat = 0 }) {
				if (rests) return;
				isShown = false;
				if (!isLive) {
					time += STEP;
					fly(middle);
					measure();
					if (!isOut) return;
					isLive = true; // from here on it is cloth
					weave.wake(hangs, true);
					self.drop(half, deep);
				}
				downs -= STEP;
				if (++waited < every) return;
				const off = beat % wants;
				every = off * 2 < wants ? wants - off : wants * 2 - off;
				waited = 0;
				measure();
				heights = null;
				const near = [...around(solids), corner];
				weave.step(STEP * every, { solids: near.map((one) => ({ ...one, isOver: Boolean(one.over?.has(me)), from: last.get(one.came) || one })), ground, walls, grip, guide: !grip && downs > 0 ? { goes } : null });
				if (grip) grip.from = grip.to;
				last = new Map(near.map((one) => [one.came, one]));
				if (!grip && weave.isStill()) rest(me);
			},
			isLive: () => isLive,
			isDown: () => isLive && !grip && weave.isDown(),
			// What it is for what falls on it (beds.js). under: the hard things that it lies on, and over: those that lie on it. ground: see weave.js. It is as thick, and hangs as high, as it was before something lay on it.
			bed(under, over, ground) {
				const tops = around(under).map((one) => topsOf(one)), below = (x, z) => { let high = ground ? ground(x, z) : 0; for (const top of tops) high = Math.max(high, top(x, z)); return high; };
				if (rests) {
					const { thick: now, lows } = layers(at), flat = thick[which], [least, most, more] = THICKER, on = around(over).map((one) => topsOf(one, BESIDE));
					for (let k = 0; k < points; k++) {
						const x = at[k * 3], z = at[k * 3 + 2];
						if (on.some((top) => top(x, z) > 0)) continue;
						soft[k] = clamp(now[k], flat[k] * least, flat[k] * most + more);
						lifts[k] = clamp(lows[k] - below(x, z), 0, HANGS);
					}
				}
				return createBed(at, soft, lifts, below);
			},
			// Something pushes it: there it gives way. isLoose: what it lay on is gone, so it falls, also when it was pushed just before that.
			wakes(isLoose = false) { if (!rests && !(isLoose && props)) return; rests = false; isLive = true; last.clear(); if (isLoose) props = null; weave.wake(lies[which], isLoose); },
			// Does one of these things touch it, or push into it?
			feels: (solids, isIn = false) => rests && meets(around(solids).filter(hasMoved), isIn),
			// Is one of these things, which held it up, somewhere else than it was then?
			hasLost: (solids) => Boolean(props) && solids.some(({ came, at: here }) => props.has(came) && Math.hypot(...plus(here, props.get(came), -1)) > GONE),
			// Is it away from all of it, and not under it?
			isFree(solid) { const [one] = around([solid]); return !one || (!meets([one]) && self.highAt(one.at[0], one.at[2]) < one.at[1]); },

			// --- The hand
			hold(place) {
				let best = 0, least = Infinity;
				for (let k = 0; k < points; k++) { const far = Math.hypot(at[k * 3] - place[0], at[k * 3 + 1] - place[1], at[k * 3 + 2] - place[2]); if (far < least) { least = far; best = k; } }
				const from = [at[best * 3], at[best * 3 + 1], at[best * 3 + 2]], spots = Array.from({ length: points }, (_, k) => [k, [0, 1, 2].map((n) => at[k * 3 + n] - from[n])]).filter(([, off]) => Math.hypot(...off) < GRIP);
				grip = { from, to: from, turn: [0, 0, 0, 1], spots: spots.map(([k, off]) => [k, 0.5 * (1 - Math.hypot(...off) / GRIP) + 0.06, off, off]) };
				rests = false; isLive = true; last.clear(); props = null; weave.wake(hangs, true);
			},
			pull(to) { grip.to = plus(grip.to, plus(to, grip.to, -1), 1 - Math.exp((-FOLLOWS * STEP) / (1 + 0.28 * MADE[name].kg ** 0.6))); },
			// Let go, it falls over, and is steered a little in the air, so that it comes to lie in one of its ways, on its back or on its front. It takes the one that has to change the least for, and most of all
			// where it is down first. half: how wide the floor is to both sides there, and deep: how far back it goes
			drop(half, deep) {
				grip = null;
				const lands = new Float64Array(Math.ceil(size / 21) * 3);
				let best = null, all = 0;
				for (let k = 0, n = 0; k < size; k += 21, n += 3) { // where some of its points would come down by themselves, and how much each counts: the sooner, the more
					const left = (fast[k + 1] + Math.sqrt(fast[k + 1] ** 2 + 2 * WEIGHT * Math.max(at[k + 1], 0.01))) / WEIGHT;
					lands[n] = at[k] + fast[k] * left; lands[n + 1] = at[k + 2] + fast[k + 2] * left;
					all += lands[n + 2] = 1 / (left + 0.08) ** 4;
				}
				lies.forEach(({ at: lie }, way) => {
					const own = Math.random() * VARIES;
					for (const side of [1, -1]) for (let turned = 0; turned < 24; turned++) {
						const angle = (turned / 24) * Math.PI * 2, p = Math.cos(angle), q = Math.sin(angle);
						let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, dx = 0, dz = 0, far = 0; // how far it reaches then, and how far those points have to go for it
						for (let k = 0, n = 0; k < size; k += 21, n += 3) {
							const right = lie[k] * p + lie[k + 2] * side * q, front = lie[k + 2] * side * p - lie[k] * q, a = lands[n] - right, b = lands[n + 1] - front, much = lands[n + 2] / all;
							if (right < x0) x0 = right; if (right > x1) x1 = right; if (front < z0) z0 = front; if (front > z1) z1 = front;
							dx += a * much; dz += b * much; far += (a * a + b * b) * much;
						}
						// As near to that as it can get, with all of it on the floor
						const [x, z] = [[dx, -half - x0, half - x1], [dz, -deep - SPARE - z0, -EDGE - z1]].map(([wants, least, most]) => (most < least ? (least + most) / 2 : clamp(wants, least, most))), lacks = Math.max(x1 - x0 - half * 2, 0) ** 2 + Math.max(z1 - z0 - deep - SPARE + EDGE, 0) ** 2;
						const cost = far - 2 * (x * dx + z * dz) + x * x + z * z + FRONT * Math.sin(angle / 2) ** 2 + (side < 0 ? BACK : 0) + lacks * TOO_LARGE + own;
						if (!best || cost < best.cost) best = { cost, way, side, p, q, x, z };
					}
				});
				const { way, side, p, q, x, z } = best, { at: lie } = lies[way], tall = Math.max(...Array.from({ length: points }, (_, k) => -side * lie[k * 3 + 1]));
				for (let k = 0; k < size; k += 3) { goes[k] = lie[k] * p + lie[k + 2] * side * q + x; goes[k + 1] = lie[k + 1] * side + tall; goes[k + 2] = lie[k + 2] * side * p - lie[k] * q + z; }
				which = way;
				soft.set(thick[way]);
				lifts.fill(0);
				downs = FALLS;
				weave.takes(lies[way]);
			},

			// --- How it is seen. part: how much of the next step is over already. door: while it comes through a tear, which holds it together
			// Gives how far it has got since the last time, m.
			show(view, part, door = null) {
				if (isShown) return 0; // it lies there as before
				const gather = door && gathers(door), on = rests || !every ? 1 : Math.min((waited + part) / every, 1);
				let most = 0;
				for (let k = 0; k < size; k += 3) {
					let x = began[k] + (at[k] - began[k]) * on, y = began[k + 1] + (at[k + 1] - began[k + 1]) * on, z = began[k + 2] + (at[k + 2] - began[k + 2]) * on;
					if (gather) { const place = [x, y, z], [px, py, big] = view.sees(place), [gx, gy, near] = gather(px, py); [x, y, z] = plus(plus(plus(place, RIGHT, (gx - px) / big), UP, (py - gy) / big), AHEAD, -near / big); }
					next[k] = x; next[k + 1] = y; next[k + 2] = z;
					most = Math.max(most, Math.abs(x - seen[k]), Math.abs(y - seen[k + 1]), Math.abs(z - seen[k + 2]));
				}
				isShown = rests;
				if (most < HAIR && !rests) return 0; // nobody would see that, and the picture of it is a lot of work
				[seen, next] = [next, seen];
				dress.show(seen, net.points, net.outs);
				net.isNew = true;
				return most;
			},
			shift(x, z) { for (const all of [at, began, goes]) for (let k = 0; k < size; k += 3) { all[k] += x; all[k + 2] += z; } isShown = false; measure(); heights = null; },
			// The first place of it on a way from there, and how far that is, or null
			first(from, way) {
				if (rests && !isOnWay(from, way)) return null; // while it moves the box isn't always up to date
				let far = Infinity;
				for (let k = 0; k < index.length; k += 3) {
					const [a, b, d] = [of[index[k]] * 3, of[index[k + 1]] * 3, of[index[k + 2]] * 3], ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], vx = at[d] - at[a], vy = at[d + 1] - at[a + 1], vz = at[d + 2] - at[a + 2];
					const px = way[1] * vz - way[2] * vy, py = way[2] * vx - way[0] * vz, pz = way[0] * vy - way[1] * vx, det = ux * px + uy * py + uz * pz;
					if (Math.abs(det) < 1e-12) continue;
					const tx = from[0] - at[a], ty = from[1] - at[a + 1], tz = from[2] - at[a + 2], u = (tx * px + ty * py + tz * pz) / det;
					if (u < 0 || u > 1) continue;
					const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, v = (way[0] * qx + way[1] * qy + way[2] * qz) / det, t = (vx * qx + vy * qy + vz * qz) / det;
					if (v >= 0 && u + v <= 1 && t > 0 && t < far) far = t;
				}
				return far < Infinity ? far : null;
			},
			// Is it above the other one, or below that?
			isOver(other) {
				const [[left, , back], [right, , front]] = other.edges();
				return low[0] < right && high[0] > left && low[2] < front && high[2] > back;
			},
			// Has what it lies on pushed up through it? highAt: how high that is
			isLifted(highAt) { for (let k = 0; k < size; k += 6) if (highAt(at[k], at[k + 2]) > at[k + 1] + LIFTS) return true; return false; },
			// How high it lies there, for what lies on it
			highAt(x, z) {
				if (!heights) {
					const wide = Math.ceil((high[0] - low[0]) / BOX) + 1, deep = Math.ceil((high[2] - low[2]) / BOX) + 1, all_ = new Float32Array(wide * deep);
					for (let k = 0; k < size; k += 3) {
						const i = Math.round((at[k] - low[0]) / BOX), j = Math.round((at[k + 2] - low[2]) / BOX);
						for (let p = Math.max(i - 1, 0); p <= Math.min(i + 1, wide - 1); p++) for (let q = Math.max(j - 1, 0); q <= Math.min(j + 1, deep - 1); q++) all_[q * wide + p] = Math.max(all_[q * wide + p], at[k + 1] + dress.stands[k / 3] * Math.max(out[k + 1], 0));
					}
					heights = { wide, deep, all: all_ };
				}
				// Between four of these places, so that it has no steps
				const { wide, deep, all: each } = heights, p = (x - low[0]) / BOX, q = (z - low[2]) / BOX, i = Math.floor(p), j = Math.floor(q), u = p - i, v = q - j, one = (a, b) => (a < 0 || b < 0 || a >= wide || b >= deep ? 0 : each[b * wide + a]);
				return (one(i, j) * (1 - u) + one(i + 1, j) * u) * (1 - v) + (one(i, j + 1) * (1 - u) + one(i + 1, j + 1) * u) * v;
			},
			// How far it reaches in the end from its middle, as seen from above: circles, x, z and how large
			feet: () => [[0, 0, Math.max(...lies[0].at.map(Math.abs))]],
			corners: () => data.some.map((k) => [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]]),
			edges: () => [low, high],
		};
		return self;
	}
	// The browser makes code quicker that it has seen at work, and once more when that is for more than one garment. So the first two fall on a box that nobody sees, and hardly stutter when it counts. It does a bit of
	// it each time, so that the page stays quick.
	async function rehearse(name) {
		const still = () => ({ x: 0, y: 0, z: 0 }), sides = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].flatMap((way) => [...way, 0.1]), parts = [{ sides: Float32Array.from(sides), open: 24, slim: 0.2, middle: [0, 0, 0], far: 0.18 }];
		const box = { which: 0, came: 1, at: [0, 0.1, -0.5], turn: [0, 0, 0, 1], body: { linvel: still, angvel: still }, model: { far: 0.18, parts: () => parts } }, corner = { which: -1, came: 0, at: [9, 0, 0], turned: axes([0, 0, 0, 1]), spin: [0, 0, 0], reach: 0, parts: [] };
		const one = make(name);
		one.starts(0, 0);
		one.comes(0.1);
		for (let k = 0; k < 80; k++) {
			one.step([0, 0.7 - k * 0.02, -0.5], [box], { isOut: k > 5, corner, ground: k % 2 ? () => 0 : null, walls: [[0, 0, 1, -2]], half: 0.7, deep: 1 });
			one.show(null, 1);
			if (k > 40 && k % 4 === 0) one.bed([box], [box], null);
			if (k % 2) await new Promise((done) => setTimeout(done, 30));
		}
	}
	return {
		make,
		isCloth: (name) => name in LIKE,
		which: (name) => Object.keys(LIKE).indexOf(name), // there is one of each
		has: (name) => Boolean(all[name]),
		// Gives its pictures, for paint.js
		async load(name, isSmall) {
			const { picture, ...data } = await loadDress(name, isSmall), dress = createDress(data, isFine);
			await new Promise((done) => setTimeout(done, 30));
			all[name] = { data, dress, held: threads({ ...data, flat: data.lies[0], stands: dress.stands }, LIKE[name]), hangs: shaped(data.hang), lies: data.lies.map(shaped), thick: data.lies.map((at) => layers(at).thick), wide: across(data.hang) };
			if (Object.keys(all).length < 3) await rehearse(name);
			return picture;
		},
	};
}
