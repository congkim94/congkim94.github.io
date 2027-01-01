// How a thing comes out of a tear, and gets to a free place on the floor. From the other side of the tear down to the floor it falls
// freely, as whatever steers it on its way can be seen: it looks as if something pulled at it. So all of that is found out
// before it comes: where there is room for it, how it has to be turned to get through, and how fast it has to be to come down there.
import { closest, nearest, chance } from "./lies.js?v=8";
import { SLOWS, pass, turned } from "./through.js?v=1";

export const SLIMMEST = 12; // px. A tear has to be longer than twice that, or nothing gets through
const COMES = [140, 230]; // px/s that a thing has already when it comes
const LIVELY = 20; // how fast it turns: a phone of 47 px at most 20 / √47 radians per second, and what is larger slower
const HASTY = 7; // radians per second. What would have to turn faster than that doesn't come
const ASIDE = 220, STEEP = 150; // px/s that it goes to one side at most to get to a free place, and how much faster out of a tear that runs up and down
const OUT = [90, 170]; // px that it gets away from a tear that runs up and down
const HIGHER = 130, SMALL = 110; // px/s that what is thrown up still has when it is out, and px that it is long at most
const CALM = [0, 0.3, 0.6, 1]; // what is tried, from lively to calm, first turned the way it will land and then with its narrow side ahead
const GIVES = 0.56; // clothes are gathered in a tear: to so much of how wide they are
export const SLIDES = 12; // how soon clothes stop sliding when they have come down, in parts per second
const STEP = 1 / 120;

const between = (low, high) => low + (high - low) * Math.random(), either = () => (Math.random() < 0.5 ? -1 : 1);

// How far a thing goes down from its middle there, turned like this, px.
export const lowest = (thing, angle, near) => Math.max(...thing.circles.map(([x, y, r]) => x * Math.sin(angle) + y * Math.cos(angle) + r)) * near;
// How long it is until something is that much lower, on its way down, seconds. vy: how fast it is already, air: how much that holds it up. falls: px/s²
export function lasting({ vy, air }, far, falls) {
	let y = 0, t = 0;
	for (; (y < far || vy < 0) && t < 3; t += STEP) {
		vy = (vy + falls * STEP) * Math.exp(-(air + SLOWS) * STEP);
		y += vy * STEP;
	}
	return Math.max(t, 0.05);
}
// How fast clothes have to go to one side to lie that far away in the end, when they fall for so long, px/s.
export const sideways = (far, lasts) => { const left = Math.exp(-SLOWS * lasts); return far / ((1 - left) / SLOWS + left / SLIDES); };
// How far it reaches along a way, turned like this, px.
const long = (circles, [ax, ay]) => { const all = circles.map(([x, y, r]) => [x * ax + y * ay, r]); return Math.max(...all.map(([at, r]) => at + r)) + Math.max(...all.map(([at, r]) => r - at)); };
// The one of some angles that is reached from there with the least turning.
const nearer = (from, angles) => angles.reduce((best, angle) => (Math.cos(angle - from) > Math.cos(best - from) ? angle : best));

// thing: see things.js. door: see pull.js. hand: how fast that goes, px/s, as it takes some of it along. room: how large the panel is, and how fast things
// fall there. around(): what is on the floor already. spot: how far back it has to go, when that isn't open.
// Gives where it is and how it moves when its first bit can be seen (from, angle, spin, yaw, vx, vy and back), how long it is until it is out (passes) and
// down (lasts), and goes: where that is. null when it doesn't get through, and false while something else is in the way.
export function arrive(thing, { door, hand, room, floor, around, spot = null }) {
	const { lies, leans, size, air, swings, stand, wears } = thing, { width, scale, falls } = room, isRound = thing.name === "ball", wall = floor.near(1);
	const gives = wears ? GIVES : 1, at = (angle) => turned(thing.outline, angle).map((one) => one.map((v) => v * wall)), how = (time) => wears.circles(0, time, wall);
	for (const isOther of [false, true]) { // when there is no room for it on the lower side, something small may be thrown out on the upper one
		const tear = door(SLIMMEST, width / 2, isOther);
		if (!tear) return tear;
		const { at: [atX, atY], n, along } = tear, isUp = n[1] < -0.25, steep = 1 - Math.abs(n[1]);
		if (isUp && (wears || atY - size * 1.1 - 12 < room.top)) return null; // it would come in front of the words
		const narrow = wears ? 0 : Array.from({ length: 24 }, (_, k) => (k / 24) * Math.PI).reduce((best, angle) => (long(at(angle), along) < long(at(best), along) - 0.5 ? angle : best));
		if (door((long(wears ? how(-0.4) : at(leans ? 0 : narrow), along) / 2) * (leans ? Math.cos(swings) : gives), width / 2, isOther) === null) return null; // too large for it, whichever way it comes
		let isTaken = false, isLow = false;
		for (const isNarrow of leans || isRound || wears ? [false] : [false, true]) {
			// Where there is room for it
			const turns = isNarrow ? narrow : lies || wears || isRound ? 0 : stand, down = wears ? size * wall : long(at(turns), [0, 1]), foot = atY + Math.max(n[1], 0) * down + steep * down * 0.7 + 4; // how low it is when it is out
			if (foot > floor.line(0) || (leans && !isUp && foot > floor.line(1))) { isLow = true; continue; }
			const x = Math.min(Math.max(atX + n[0] * steep * between(...OUT) * scale + (hand[0] * 0.1 + between(-26, 26)) * scale, 0), width), most = floor.backAt(foot + 50 * scale); // so that it falls for a while
			const ways = wears ? wears.ways : lies ? [chance(thing), chance(thing)] : [stand];
			const goes = spot !== null ? { x, back: spot, angle: 0 } : floor.find(thing, { x, ways, ...around(), roams: ASIDE * 0.6 * scale, most });
			for (const calm of CALM) {
				const found = attempt(goes, isNarrow, calm);
				if (found) return found;
				if (found === false) isTaken = true;
			}
		}
		if (isTaken) return false;
		if (!isLow || size > SMALL * scale) return null; // a longer tear will do, or one that is higher up

		// One way to come.
		function attempt(goes, isNarrow, calm) {
			const turn = either(), tilts = lies || isRound || wears ? 0 : turn * between(0.02, 0.07), yaw = wears ? 0 : swings * (leans ? 1 : between(0.2, 1) * (1 - calm)) * either(); // what stands doesn't come down quite upright
			const lively = isRound ? between(-6, 6) : wears ? 0 : ((turn * between(0.35, 1) * LIVELY * (1 - calm * 0.75)) / Math.sqrt(size)) * (leans ? 0.3 : 1), comes = between(...COMES) * scale, first = (lies ? narrow + (Math.random() < 0.5 ? Math.PI : 0) : nearer(goes.angle, [narrow, narrow + Math.PI])) + between(-0.1, 0.1) * (1 - calm);
			let its = tear, wide = SLIMMEST, back = 1, angle = isNarrow ? first : goes.angle, to = goes.back, spin = lively, vx = 0, vy = n[1] * comes, from = tear.at.map((one, k) => one - n[k] * (size * wall * 0.5 + 14));
			// How long it falls depends on how it is turned, and that on how long it falls. And so on: a few rounds, and it all fits together.
			for (let round = 0; round < 8; round++) {
				if (isUp) { // it has to get out of there against its weight, and the one that leans has to get up to the foot of the wall
					const far = long(at(angle), n) + 24 + (leans ? Math.max(its.at[1] + 12 - floor.line(1), 0) : 0);
					vy = (Math.sqrt((HIGHER * scale) ** 2 + 2 * falls * -n[1] * far) - vx * n[0]) / n[1];
				}
				const lands = wears ? 0 : isNarrow && lies ? nearest(thing, closest([goes.angle], first)).lands : closest([goes.angle], isNarrow ? first : goes.angle), low = wears ? wears.low(goes.angle, floor.near(to)) : lowest(thing, lands, floor.near(to)), lasts = lasting({ vy, air }, floor.line(to) - low - from[1], falls);
				if (isNarrow) {
					spin = ((lands + tilts - angle) / lasts) * (1 + SLOWS * lasts);
					if (Math.abs(spin) > HASTY) return null;
				} else if (!wears) angle = lands + tilts - spin * lasts * (1 - SLOWS * lasts);
				const most = (ASIDE * (1 - calm * 0.85) + (STEEP + ASIDE * calm * 0.85) * steep) * scale; // straight down when there is hardly any room
				vx = Math.min(Math.max(wears ? sideways(goes.x - from[0], lasts) : ((goes.x - from[0]) / lasts) * (1 + (SLOWS / 2) * lasts), -most), most);
				const big = floor.near(back), yaws = leans ? 0 : -yaw / lasts, outline = thing.outline.map((one) => one.map((v) => v * big));
				const passes = pass(wears ? (t) => wears.circles(goes.angle, t - lasts, big) : (t) => turned(outline, angle + spin * t, yaw + yaws * t), its, { vx, vy, falls, air });
				if (!passes) return null;
				// What comes out lower than the foot of the wall is nearer.
				const { to: [x, y], reach: [left, right, lower] } = passes, takes = passes.wide * gives, foot = y + lower + 3;
				if (foot > floor.line(0)) { isLow = true; return null; }
				const moved = Math.abs(passes.from[0] - from[0]) + Math.abs(passes.from[1] - from[1]);
				from = passes.from;
				if (foot > floor.line(back)) { back = Math.max(floor.backAt(foot) - 0.02, 0); if (!leans) to = Math.min(to, back); else if (!isUp) { isLow = true; return null; } continue; }
				if (takes <= wide && moved < 4) return x - left > -4 && x + right < width + 4 ? { door: its, from, angle, spin, yaw, vx, vy, back, passes: passes.lasts, lasts, goes: { x: from[0] + (wears ? vx / sideways(1, lasts) : vx * lasts * (1 - (SLOWS / 2) * lasts)), back: to, angle: wears ? goes.angle : lands } } : null;
				if (takes > wide) {
					wide = takes + 4;
					its = door(wide, width / 2, isOther);
					if (!its) return its;
				}
			}
			return null;
		}
	}
	return null;
}
