// The clothes in the room of the solid things. How each one falls and lies on an empty floor was worked out before (fabric.js), and where nothing is in its way it does just that. Where
// something is, it is live cloth (weave.js): it falls over that and hangs from it, and what can lies the way that was worked out. In the hand it always is.
// In meters and seconds (view.js).
import { NAMES, falls, few, loadFabric } from "../fabric.js?v=1";
import { gathers } from "../through.js?v=6";
import { STEP } from "./engine.js?v=1";
import { axes, plus } from "./space.js?v=1";
import { AHEAD, RIGHT, UP } from "./view.js?v=1";
import { createWeave, practice, shaped, threads } from "./weave.js?v=1";

// bends and wide: how stiff each is over a fold, and as a whole. rough: how little it shines, and light: how bright the lamps are for it, so that it looks like on a phone.
const LIKE = { pants: { bends: 0.11, wide: 0.03, rough: 0.9, light: 1.17 }, bomber: { bends: 0.26, wide: 0.08, rough: 0.55, light: 1.1 }, shirt: { bends: 0.08, wide: 0.02, rough: 0.88, light: 1.43 }, blazer: { bends: 0.26, wide: 0.08, rough: 0.82, light: 1.28 } };
const NEAR = 0.03, SOONER = 0.045, INTO = 0.005; // m that something is away from it and still counts as in its way, and how many seconds ahead of that when it is fast. And m from which on it pushes into cloth that lies there
const GRIP = 0.05; // m around the place where the hand holds it
const SOON = 0.6; // seconds until what was let go goes where it should lie
const BOX = 0.03, LIFTS = 0.008; // m, for how high it lies, for what falls on it. And how much higher than that what it lies on itself has to get to move it

const clamp = (x, low, high) => Math.min(Math.max(x, low), high), smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

// A hard thing, as weave.js wants it
const hard = ({ which, came, at, turn, body, model, flip }) => { const { x, y, z } = body.linvel(), spin = body.angvel(); return { which, came, at, turned: axes(turn), spin: [spin.x, spin.y, spin.z], reach: model.far, parts: model.parts(flip), near: NEAR + Math.hypot(x, y, z) * SOONER }; };

export function createGarments() {
	const all = {};

	function make(name) {
		const { data, held, hangs, lies } = all[name], { points, corners, of, index } = data, size = points * 3;
		const at = new Float64Array(size), fast = new Float64Array(size), goes = new Float64Array(size), speed = new Float64Array(size), before = new Float64Array(size), weave = createWeave(held, at, fast);
		const net = { isCloth: true, name, points: new Float32Array(corners * 3), outs: new Float32Array(corners * 3), uv: data.uv, index, sides: [data.picture.image], tone: data.tone, inside: data.inside, rough: LIKE[name].rough, light: LIKE[name].light, parts: null, isNew: false };
		let which = 0, time = 0, c = 1, s = 0, isLive = false, rests = false, grip = null, since = SOON, every = 2, waited = 0, heights = null, last = new Map(); // and where the hard things near it were the last time
		const low = [0, 0, 0], high = [0, 0, 0];

		// Where its points would be on an empty floor: with its middle there, and turned around.
		function lead(middle) {
			before.set(goes);
			falls(data, which, time, goes);
			for (let k = 0; k < size; k += 3) { const x = goes[k], z = goes[k + 2]; goes[k] = middle[0] + x * c + z * s; goes[k + 1] += middle[1]; goes[k + 2] = middle[2] - x * s + z * c; }
			for (let k = 0; k < size; k++) speed[k] = (goes[k] - before[k]) / STEP;
		}
		function measure(some = at) {
			for (const n of [0, 1, 2]) {
				let least = Infinity, most = -Infinity;
				for (let k = n; k < size; k += 3) { const one = some[k]; if (one < least) least = one; if (one > most) most = one; }
				low[n] = least; high[n] = most;
			}
		}
		const around = (solids) => solids.map(hard).filter(({ at: [x, y, z], reach, near }) => { const far = reach + near; return x > low[0] - far && x < high[0] + far && y > low[1] - far && y < high[1] + far && z > low[2] - far && z < high[2] + far; });
		// Is any of its points where something hard is, or near that? isIn: only when it is in there
		function meets(solids, some, isIn = false) {
			return solids.some(({ at: [x, y, z], turned: r, reach, parts, near: most = NEAR }) => {
				const near = isIn ? INTO : most;
				for (let k = 0; k < size; k += 3) {
					const dx = some[k] - x, dy = some[k + 1] - y, dz = some[k + 2] - z;
					if (dx * dx + dy * dy + dz * dz > (reach + near) ** 2) continue;
					const a = r[0] * dx + r[1] * dy + r[2] * dz, b = r[3] * dx + r[4] * dy + r[5] * dz, d = r[6] * dx + r[7] * dy + r[8] * dz;
					if (parts.some(({ sides, middle, far }) => { if (Math.hypot(a - middle[0], b - middle[1], d - middle[2]) > far + near) return false; for (let i = 0; i < sides.length; i += 4) if (sides[i] * a + sides[i + 1] * b + sides[i + 2] * d - sides[i + 3] > near) return false; return true; })) return true;
				}
				return false;
			});
		}
		function rest() { rests = true; fast.fill(0); measure(); heights = null; }

		const self = {
			name, net, data,
			get rests() { return rests; }, get which() { return which; },
			size: [0.5, all[name].data.long, 0.2], // about, when it comes
			// It is going to fall in that way, turned around by so much, and then that long until it touches the floor.
			starts(way, turn) { which = way; c = Math.cos(turn); s = Math.sin(turn); },
			comes(lasts) { time = -lasts; },
			// A few of its points, from its middle, so long after it touches the floor
			few: (seconds) => few(data, which, seconds).map(([x, y, z]) => [x * c + z * s, y, z * c - x * s]),
			low: () => data.falls[which].low,
			// middle: where that is, as long as nothing touches it. solids: the hard things. corner: what is always there. ground and walls: see weave.js. isEven: nothing lies where it comes down.
			// rarely: when there is much to do it is worked out half as often.
			step(middle, solids, { corner, ground, walls, isEven, rarely }) {
				if (rests) return;
				const { lasts } = data.falls[which];
				if (!isLive) {
					time += STEP;
					lead(middle);
					if (time > lasts && !grip) { at.set(goes); return rest(); }
					measure(goes);
					const near = [...around(solids), ...(high[0] > corner.at[0] - corner.reach ? [corner] : [])];
					if (!(near.length && meets(near, goes)) && (isEven || low[1] > 0.3)) { at.set(goes); weave.outs(); return; }
					isLive = true; // from here on it is cloth
					fast.set(speed);
					weave.wake(lies[which]);
				} else if (time < lasts && !grip) { time += STEP; lead(middle); }
				else speed.fill(0);
				since += STEP;
				every = rarely ? 4 : 2;
				if (++waited < every) return;
				waited = 0;
				measure();
				heights = null;
				const near = [...around(solids), corner];
				weave.step(STEP * every, { solids: near.map((one) => ({ ...one, from: last.get(one.came) || one })), ground, walls, grip, guide: grip ? null : { goes, speed, much: smooth(since / SOON) } });
				last = new Map(near.map((one) => [one.came, one]));
				if (!grip && time >= lasts && weave.isStill()) rest();
			},
			isLive: () => isLive,
			// It moves again. isGently: it only has to make a little room.
			wakes(isGently = false) { if (!rests) return; rests = false; isLive = true; speed.fill(0); last.clear(); weave.wake(lies[which], isGently); },
			// Does one of these things touch it, or push into it?
			feels: (solids, isIn = false) => rests && meets(around(solids), at, isIn),

			// --- The hand
			hold(place, to) {
				let best = 0, least = Infinity;
				for (let k = 0; k < points; k++) { const far = Math.hypot(at[k * 3] - place[0], at[k * 3 + 1] - place[1], at[k * 3 + 2] - place[2]); if (far < least) { least = far; best = k; } }
				const from = [at[best * 3], at[best * 3 + 1], at[best * 3 + 2]];
				grip = Array.from({ length: points }, (_, k) => [k, [0, 1, 2].map((n) => at[k * 3 + n] - from[n])]).filter(([, off]) => Math.hypot(...off) < GRIP).map(([k, off]) => [k, 0.5 * (1 - Math.hypot(...off) / GRIP) + 0.06, ...plus(to, off), off]);
				rests = false; isLive = true; weave.wake(hangs);
			},
			pull(to) { for (const one of grip) { const off = one[5]; one[2] = to[0] + off[0]; one[3] = to[1] + off[1]; one[4] = to[2] + off[2]; } },
			// Let go, it comes down near by, in the way that it has to change the least for. half: how wide the floor is to both sides there, and deep: how far back it goes
			drop(half, deep) {
				grip = null;
				let best = null;
				const middle = [0, 1, 2].map((n) => { let sum = 0; for (let k = n; k < size; k += 3) sum += at[k]; return sum / points; });
				data.falls.forEach((fall, way) => {
					const last = fall.keys.at(-1).at;
					for (let n = 0; n < 16; n++) {
						const turn = (n / 16) * Math.PI * 2, p = Math.cos(turn), q = Math.sin(turn);
						let sum = Math.abs(Math.sin(turn / 2)) * points * 0.02;
						for (let k = 0; k < size; k += 21) { const x = last[k] * p + last[k + 2] * q, z = last[k + 2] * p - last[k] * q; sum += ((x - at[k] + middle[0]) ** 2 + (z - at[k + 2] + middle[2]) ** 2) * 7; }
						if (!best || sum < best.sum) best = { sum, way, turn };
					}
				});
				which = best.way; c = Math.cos(best.turn); s = Math.sin(best.turn); time = data.falls[which].lasts;
				lead([0, this.low(), 0]);
				measure(goes);
				const x = clamp(middle[0], -half - low[0], Math.max(half - high[0], -half - low[0])), z = clamp(middle[2], -deep - low[2], Math.max(-0.02 - high[2], -deep - low[2]));
				for (let k = 0; k < size; k += 3) { goes[k] += x; goes[k + 2] += z; }
				speed.fill(0);
				since = -0.15;
				weave.takes(lies[which]);
			},

			// --- How it is seen. part: how much of the next step is over already. door: while it comes through a tear, which holds it together
			show(view, part, door = null) {
				const { out, began } = weave, gather = door && gathers(door), { points: to, outs } = net, on = isLive && !rests ? Math.min((waited + part) / every, 1) : 1;
				for (let k = 0; k < corners; k++) {
					const n = of[k] * 3;
					let place = on < 1 ? [began[n] + (at[n] - began[n]) * on, began[n + 1] + (at[n + 1] - began[n + 1]) * on, began[n + 2] + (at[n + 2] - began[n + 2]) * on] : [at[n], at[n + 1], at[n + 2]];
					if (gather) { const [x, y, big] = view.sees(place), [gx, gy, near] = gather(x, y); place = plus(plus(plus(place, RIGHT, (gx - x) / big), UP, (y - gy) / big), AHEAD, -near / big); }
					const long = Math.hypot(out[n], out[n + 1], out[n + 2]) || 1;
					for (let i = 0; i < 3; i++) { to[k * 3 + i] = place[i]; outs[k * 3 + i] = out[n + i] / long; }
				}
				net.isNew = true;
			},
			shift(x, z) { for (let k = 0; k < size; k += 3) { at[k] += x; goes[k] += x; at[k + 2] += z; goes[k + 2] += z; } measure(); heights = null; },
			// The first place of it on a way from there, and how far that is, or null
			first(from, way) {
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
						for (let p = Math.max(i - 1, 0); p <= Math.min(i + 1, wide - 1); p++) for (let q = Math.max(j - 1, 0); q <= Math.min(j + 1, deep - 1); q++) all_[q * wide + p] = Math.max(all_[q * wide + p], at[k + 1]);
					}
					heights = { wide, deep, all: all_ };
				}
				const i = Math.round((x - low[0]) / BOX), j = Math.round((z - low[2]) / BOX);
				return i < 0 || j < 0 || i >= heights.wide || j >= heights.deep ? 0 : heights.all[j * heights.wide + i];
			},
			// How far it reaches in the end from its middle, as seen from above: circles, x, z and how large
			feet: () => data.falls[which].feet.map(([x, z, r]) => [x * c + z * s, z * c - x * s, r]),
			corners: () => data.some.map((k) => [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]]),
			edges: () => [low, high],
		};
		return self;
	}
	return {
		make,
		isCloth: (name) => NAMES.includes(name),
		has: (name) => Boolean(all[name]),
		looks: (name) => ({ isCloth: true, name, sides: [all[name].data.picture.image] }),
		async load(name) {
			const data = await loadFabric(name);
			if (!Object.keys(all).length) for (const _ of practice()) await new Promise((done) => setTimeout(done, 30));
			const held = threads(data, LIKE[name]);
			all[name] = { data, held, hangs: shaped(held, data.hang), lies: data.falls.map(({ keys }) => shaped(held, keys.at(-1).at)) };
		},
	};
}
