// How a hard thing comes out of a tear, and flies to its place on the floor. From the other side of the tear down to the floor it falls freely, as whatever
// steers it on its way can be seen: it looks as if something pulled at it. So all of that is found out before it comes: how it has to be turned to get
// through, and how fast it has to be to come down where there is room for it. Once it is out, the physics engine has it.
import { FALLS, STEP } from "./engine.js?v=1";
import { about, between, plus, spinOf, spun, after, times, turned, undone, unit } from "./space.js?v=1";

const SLIMMEST = 12; // px. A tear has to be longer than twice that, or nothing gets through
const EDGE = 14, CLEAR = 6; // px from the middle of a tear to the edge that things come out from behind, and past that until it is out
const COMES = [0.5, 0.95], STEEP = 1.1; // m/s that a thing has already when it comes, and how many times faster it is out of a tear that runs up and down
const ASIDE = 0.9, NEARER = 2.2; // m/s that it goes to one side and to the front at most, to get to its place
const LIVELY = 1.25, HASTY = 7; // how fast it turns: what is 10 cm long that many times √10 radians per second, and what is larger slower. What would have to turn faster than that doesn't come
const GIVES = 0.56; // clothes are gathered in a tear: to so much of how wide they are
const HIGHER = 0.6, SMALL = 0.45; // m/s that what is thrown up still has when it is out, and m that it is long at most
const CALM = [0, 0.3, 0.6, 1]; // what is tried, from lively to calm, first turned the way it will land and then with its narrow side ahead
const HANGS = 1.15; // how high over the floor clothes have to come, in times how far they hang down, so that they get out before they touch it
const LONGEST = 1.6; // s

const some = (low, high) => low + (high - low) * Math.random(), either = () => (Math.random() < 0.5 ? -1 : 1), clamp = (x, low, high) => Math.min(Math.max(x, low), high);
export const anyWay = () => { const z = some(-1, 1), a = some(0, Math.PI * 2), r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; };

// One step of a free fall. speed is as it was, and then as it is.
export const falling = (speed, air) => times([speed[0], speed[1] - FALLS * STEP, speed[2]], 1 / (1 + air * STEP));

// Follows it from the other side of the tear down to the floor. points(t): where its corners are then, from its middle. down: how high its middle is when it has come down, if that is known.
// Gives how much of the tear it takes to both sides (wide), how far it has to be moved so that it starts right behind the edge and goes through the middle (off), px,
// how long it is until it is out (passes) and down (lasts), and how low and how far to both sides it is when it is out. null when it doesn't get out.
function follow({ from, speed, air, points, down }, { at, n, along }, view) {
	let here = from, fast = speed, lo = Infinity, hi = -Infinity, first = 0, out = null;
	for (let k = 0; k * STEP < LONGEST; k++) {
		const all = points(k * STEP).map((one) => plus(here, one)), low = Math.min(...all.map((one) => one[1]));
		if (!out && k % 2 === 0) {
			const seen = all.map((one) => view.sees(one)), past = seen.map(([x, y]) => [(x - at[0]) * n[0] + (y - at[1]) * n[1] + EDGE, (x - at[0]) * along[0] + (y - at[1]) * along[1]]);
			if (!k) first = Math.max(...past.map((one) => one[0]));
			for (const [p, x] of past) if (p > 0) for (const [q, y] of past) if (q <= 0) { const on = x + ((y - x) * p) / (p - q); lo = Math.min(lo, on); hi = Math.max(hi, on); } // where it goes through now
			if (past.every(([p]) => p > CLEAR)) out = { passes: k * STEP, low, ends: [Math.min(...seen.map(([x]) => x)), Math.max(...seen.map(([x]) => x))] };
		}
		if ((down ? here[1] <= down : low <= 0) && k) return out && { ...out, lasts: k * STEP, ...(lo > hi ? { wide: 0, off: [-first, 0] } : { wide: (hi - lo) / 2 + 3, off: [-first, -(lo + hi) / 2] }) };
		fast = falling(fast, air);
		here = plus(here, fast, STEP);
	}
	return null;
}

// thing: its corners (outline), m from its middle, size, air, and how it may be turned when it comes down (lands(), with nothing of it when that is all the same). Clothes have a way of their own to
// turn over: where their corners are so long before they touch the floor (few(seconds)), and how high their middle is then (low). door: see pull.js. hand: how fast
// that goes, px/s, as it takes some of it along. goal(x, z): where it should go, when it comes from there, and no further back.
// Gives where it is and how it moves when its first bit can be seen (door, from, speed, turn and spin), and how long it is until it is out (passes) and down (lasts).
// null when it doesn't get through, and false while something else is in the way.
export function come(thing, { door, hand, view, goal }) {
	const { outline, size, air, lands, isRound, few = null, low: down = 0 } = thing, long = Math.max(...size), tall = few ? size[1] : long, axis = (k) => [0, 1, 2].map((n) => (n === k ? 1 : 0)), sorted = [0, 1, 2].sort((a, b) => size[a] - size[b]);
	for (const isOther of [false, true]) { // when there is no room for it on the lower side, something small may be thrown out on the upper one
		const tear = door(SLIMMEST, view.width / 2, isOther);
		if (!tear) return tear;
		const { at, n, along } = tear, isUp = n[1] < -0.25, steep = 1 - Math.abs(n[1]), out = unit([n[0], -n[1], 0]), aside = unit([along[0], -along[1], 0]);
		if (isUp && long > SMALL) return null;
		// It comes at the wall, or nearer where the tear is so low that it would not be out before it is on the floor.
		const needs = (isUp ? 0.1 : tall * 0.8 + 0.12) + steep * 0.25, comesFrom = (high) => { while (back < -0.3 && view.onWall(at, back)[1] < high) back += 0.06; return view.onWall(at, back)[1]; };
		let back = -view.deep + size[sorted[1]] / 2, isTaken = false;
		if (comesFrom(needs) >= needs * 0.7) for (const isNarrow of isRound || few ? [false] : [false, true]) for (const calm of CALM) {
			const found = attempt(isNarrow, calm);
			if (found) return found;
			if (found === false) isTaken = true;
		}
		if (isTaken) return false;
		// Clothes are out later, as they hang down. So they may come from still nearer.
		if (few && !isUp && comesFrom(tall * HANGS) >= tall * (HANGS - 0.25)) { const found = attempt(false, 1); if (found !== null) return found; }
		if (long > SMALL) return null; // a longer tear will do, or one that is higher up

		// One way to come
		function attempt(isNarrow, calm) {
			const first = view.onWall(at, back), to = goal(first[0] + out[0] * steep * 0.3 + (hand[0] * 0.1) / view.px, back), comes = some(...COMES) * (1 + steep * STEEP);
			let its = tear, wide = SLIMMEST, from = first, lasts = 0.5, last = lands?.() || about(anyWay(), some(0, Math.PI)), spin = times(anyWay(), (isRound ? 4 : LIVELY / Math.sqrt(long)) * (1 - calm * 0.75) * some(0.5, 1)), when = 0.15, limit = ASIDE * (1 - calm * 0.8);
			// With its longest side ahead, and the slimmest along the tear. Of the four ways to do that, the one that is the least turning from how it will land.
			const gives = few ? GIVES : 1, narrow = isNarrow && [1, -1].flatMap((a) => [1, -1].map((b) => { const ahead = between(axis(sorted[2]), times(out, a)); return after(between(turned(ahead, axis(sorted[0])), times(aside, b)), ahead); })).reduce((best, one) => (Math.abs(dot4(one, last)) > Math.abs(dot4(best, last)) ? one : best));
			// How long it falls depends on how it is turned, and that on how long it falls. And so on: a few rounds, and it all fits together.
			for (let round = 0; round < 9; round++) {
				if (isNarrow) {
					spin = times(spinOf(after(last, undone(narrow))), 1 / Math.max(lasts - when, 0.1));
					if (Math.hypot(...spin) > HASTY) { spin = times(spin, some(0.5, 2) / Math.hypot(...spin)); last = spun(narrow, spin, lasts - when); } // it comes down some other way
				}
				const high = Math.sqrt(HIGHER ** 2 + 2 * FALLS * (long * 1.1 + 0.08)), speed = [
					out[0] * comes + clamp((to[0] - from[0] - out[0] * comes * lasts) / lasts, -limit, limit),
					isUp ? high : out[1] * comes, // what goes up has to get out of there against its weight
					clamp(((to[2] - from[2]) / lasts) * (1 + (air / 2) * lasts), 0.1, NEARER),
				], turn = spun(last, spin, -lasts), found = follow({ from, speed, air, down, points: few ? (t) => few(t - lasts) : (t) => { const how = spun(turn, spin, t); return outline.map((one) => turned(how, one)); } }, its, view);
				if (!found) return null;
				const { off, passes, low, ends } = found, takes = found.wide * gives, big = view.sees(from)[2], moves = Math.hypot(...off);
				if (low < 0.01) return null;
				if (takes <= wide && moves < 3 && Math.abs(found.lasts - lasts) < 0.03) return ends[0] > -4 && ends[1] < view.width + 4 ? { door: its, from, speed, turn, spin, passes, lasts } : null;
				lasts = found.lasts;
				when = passes / 2;
				from = plus(from, [(n[0] * off[0] + along[0] * off[1]) / big, -(n[1] * off[0] + along[1] * off[1]) / big / 0.835, 0]);
				if (takes > wide) {
					wide = takes + 4;
					its = door(wide, view.width / 2, isOther);
					if (!its) return its;
					from = plus(from, plus(view.onWall(its.at, back), view.onWall(at, back), -1));
				}
			}
			return null;
		}
	}
	return null;
}
const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
