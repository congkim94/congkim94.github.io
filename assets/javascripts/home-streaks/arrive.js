// How a thing comes out of a tear, and gets to a free place on the floor. From the other side of the tear down to the floor it falls
// freely, as whatever steers it on its way can be seen: it looks as if something pulled at it. So all of that is found out
// before it comes: where there is room for it, how it has to be turned to get through, and how fast it has to be to come down there.
import { nearness } from "./floor.js?v=4";
import { closest, ways } from "./lies.js?v=4";
import { SLOWS, pass } from "./through.js?v=4";

export const SLIMMEST = 12; // px. A tear has to be longer than twice that, or nothing gets through
const COMES = [140, 230]; // px/s that a thing has already when it comes
const LIVELY = 20; // how fast it turns: a phone of 47 px at most 20 / √47 radians per second, and what is larger slower
const HASTY = 6; // radians per second. What would have to turn faster than that doesn't come
const ASIDE = 220, STEEP = 150; // px/s that it goes to one side at most to get to a free place, and how much faster out of a tear that runs up and down
const OUT = [90, 170]; // px that it gets away from a tear that runs up and down
const HIGHER = 130; // px/s that what is thrown up still has when it is out
const CALM = [0, 0.3, 0.6, 1]; // what is tried, from lively to calm, first turned the way it will land and then with its narrow side ahead
const GIVES = 0.56; // what is soft is gathered in a tear: to so much of how wide it is
const STEP = 1 / 120;

const between = (low, high) => low + (high - low) * Math.random(), either = () => (Math.random() < 0.5 ? -1 : 1), some = (list) => list[Math.floor(Math.random() * list.length)];

// How far a thing goes down from its middle there, turned like this, px.
export const lowest = (thing, angle, back) => Math.max(...thing.soles.map(([x, y, r]) => x * Math.sin(angle) + y * Math.cos(angle) + r)) * nearness(back);
// How long it is until something is that much lower, on its way down, seconds. vy: how fast it is already, air: how much that holds it up. falls: px/s²
export function lasting({ vy, air }, far, falls) {
	let y = 0, t = 0;
	for (; (y < far || vy < 0) && t < 3; t += STEP) {
		vy = (vy + falls * STEP) * Math.exp(-(air + SLOWS) * STEP);
		y += vy * STEP;
	}
	return Math.max(t, 0.05);
}
// The way it stands: the firmer the likelier, and best the way its picture was drawn.
function upright(stands) {
	const all = stands.map(({ angle, firm }) => ({ angle, much: firm * (Math.cos(angle) > 0.9 ? 4 : 1) }));
	let which = Math.random() * all.reduce((sum, { much }) => sum + much, 0);
	return (all.find(({ much }) => (which -= much) <= 0) || { angle: 0 }).angle;
}
// How far it reaches back and ahead along a way, turned like this, px at the wall.
function reaches({ outline }, angle, [ax, ay]) {
	const c = Math.cos(angle), s = Math.sin(angle), all = outline.map(([x, y, r]) => [(x * c - y * s) * ax + (x * s + y * c) * ay, r]);
	return [Math.max(...all.map(([at, r]) => r - at)), Math.max(...all.map(([at, r]) => r + at))].map((one) => one * nearness(1));
}
// The one of some angles that is reached from there with the least turning.
const nearer = (from, angles) => angles.reduce((best, angle) => (Math.cos(angle - from) > Math.cos(best - from) ? angle : best));
const long = (thing, angle, way) => { const [behind, ahead] = reaches(thing, angle, way); return behind + ahead; };

// thing: see things.js. door: see pull.js. hand: how fast that goes, px/s, as it takes some of it along. room: how large the panel is, and how fast things
// fall there. around(): what is on the floor already. spot: how far back it has to go, when that isn't open.
// Gives where it is and how it moves when its first bit can be seen (from, angle, spin, yaw, vx, vy and back), how long it is until it is out (passes) and
// down (lasts), and goes: where that is. null when it doesn't get through, and false while something else is in the way.
export function arrive(thing, { door, hand, room, floor, around, spot = null }) {
	const { lies, leans, isSoft, size, air, swings, seats, wild } = thing, { width, scale, falls } = room, isRound = thing.name === "ball";
	const gives = isSoft ? GIVES : 1, poses = lies ? ways(thing) : [];
	for (const isOther of [false, true]) { // when there is no room for it on the lower side, it is thrown out on the upper one
		const tear = door(SLIMMEST, width / 2, isOther);
		if (!tear) return tear;
		const { at: [atX, atY], n, along } = tear, isUp = n[1] < -0.25, steep = 1 - Math.abs(n[1]);
		const narrow = Array.from({ length: 24 }, (_, k) => (k / 24) * Math.PI).reduce((best, angle) => (long(thing, angle, along) < long(thing, best, along) - 0.5 ? angle : best));
		if (door((long(thing, leans ? 0 : narrow, along) / 2) * (leans ? Math.cos(swings) : gives), width / 2, isOther) === null) return null; // too large for it, whichever way it comes
		let isTaken = false, isLow = false;
		for (const isNarrow of leans || isRound ? [false] : [false, true]) {
			// Where there is room for it
			const stands = leans || isRound || lies ? 0 : upright(seats), turns = isNarrow ? narrow : stands, down = long(thing, turns, [0, 1]), foot = atY + Math.max(n[1], 0) * down + steep * down * 0.7 + 4; // how low it is when it is out
			if (foot > floor.line(0) || (leans && !isUp && foot > floor.line(1))) { isLow = true; continue; }
			const x = Math.min(Math.max(atX + n[0] * steep * between(...OUT) * scale + (hand[0] * 0.1 + between(-26, 26)) * scale, 0), width), most = floor.backAt(foot + 50 * scale); // so that it falls for a while
			const goes = spot !== null ? { x, back: spot, angle: 0 } : floor.find(thing, { x, ways: !lies ? [stands] : poses.length ? [some(poses), some(poses)] : [between(-wild, wild)], ...around(), roams: ASIDE * 0.5 * scale, most });
			for (const calm of CALM) {
				const found = attempt(goes, isNarrow, calm);
				if (found) return found;
				if (found === false) isTaken = true;
			}
		}
		if (isTaken) return false;
		if (!isLow) return null; // a longer tear will do

		// One way to come.
		function attempt(goes, isNarrow, calm) {
			const turn = either(), tilts = lies || isRound ? 0 : turn * between(0.03, 0.12), yaw = swings * (leans ? 1 : between(0.2, 1) * (1 - calm)) * either(); // what stands doesn't come down quite upright
			const lively = isRound ? between(-6, 6) : ((turn * between(0.35, 1) * LIVELY * (1 - calm * 0.75)) / Math.sqrt(size)) * (leans ? 0.3 : 1), comes = between(...COMES) * scale, first = (lies ? narrow + (Math.random() < 0.5 ? Math.PI : 0) : nearer(goes.angle, [narrow, narrow + Math.PI])) + between(-0.1, 0.1) * (1 - calm);
			let at = tear, wide = SLIMMEST, back = 1, angle = isNarrow ? first : goes.angle, to = goes.back, spin = lively, vx = 0, vy = n[1] * comes, from = tear.at.map((one, k) => one - n[k] * (reaches(thing, angle, n)[1] + 14));
			// How long it falls depends on how it is turned, and that on how long it falls. And so on: a few rounds, and it all fits together.
			for (let round = 0; round < 8; round++) {
				if (isUp) { // it has to get out of there against its weight, and the one that leans has to get up to the foot of the wall
					const far = long(thing, angle, n) + 24 + (leans ? Math.max(at.at[1] + 12 - floor.line(1), 0) : 0);
					vy = (Math.sqrt((HIGHER * scale) ** 2 + 2 * falls * -n[1] * far) - vx * n[0]) / n[1];
				}
				const lands = closest([goes.angle], isNarrow ? first : goes.angle), lasts = lasting({ vy, air }, floor.line(to) - lowest(thing, lands, to) - from[1], falls);
				if (isNarrow) {
					spin = ((lands + tilts - angle) / lasts) * (1 + SLOWS * lasts) * (lies && !isSoft ? 1 - calm : 1); // what is flat turns the rest of the way when it falls over
					if (Math.abs(spin) > HASTY) return null;
				} else angle = lands + tilts - spin * lasts * (1 - SLOWS * lasts);
				const most = (ASIDE * (1 - calm * 0.85) + (STEEP + ASIDE * calm * 0.85) * steep) * scale; // straight down when there is hardly any room
				vx = Math.min(Math.max(((goes.x - from[0]) / lasts) * (1 + (SLOWS / 2) * lasts), -most), most);
				const big = nearness(back), passes = pass(thing.outline.map((one) => one.map((v) => v * big)), at, { angle, spin, yaw, yaws: leans ? 0 : -yaw / lasts, vx, vy, falls, air });
				if (!passes) return null;
				// What comes out lower than the foot of the wall is nearer.
				const { to: [x, y], reach: [left, right, low] } = passes, takes = passes.wide * gives, foot = y + low + 3;
				if (foot > floor.line(0)) { isLow = true; return null; }
				const moved = Math.abs(passes.from[0] - from[0]) + Math.abs(passes.from[1] - from[1]);
				from = passes.from;
				if (foot > floor.line(back)) { back = Math.max(floor.backAt(foot) - 0.02, 0); if (!leans) to = Math.min(to, back); else if (!isUp) { isLow = true; return null; } continue; }
				if (takes <= wide && moved < 4) return x - left > -4 && x + right < width + 4 ? { door: at, from, angle, spin, yaw, vx, vy, back, passes: passes.lasts, lasts, goes: { x: from[0] + vx * lasts * (1 - (SLOWS / 2) * lasts), back: to, angle: lands } } : null;
				if (takes > wide) {
					wide = takes + 4;
					at = door(wide, width / 2, isOther);
					if (!at) return at;
				}
			}
			return null;
		}
	}
	return null;
}
