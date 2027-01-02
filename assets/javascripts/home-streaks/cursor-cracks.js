// The cracks under the cursor (cursor.js). The surface is brittle: where the pointer goes a fine crack runs ahead of it, holds, and runs on, and behind it
// the surface closes again. What has cracked stays where it is: only the end of it goes on. When the hand turns, a new one starts. Where the hand rests, short
// ones run out from the tip to all sides, one after the other, and close again.
import { clamp, createSurface, mix, smooth, towards } from "./cursor-surface.js?v=3";

const MOST = 72, GROUP = 8; // pieces that are drawn at once, and how many of them lie together, so that each dot only has to look at those near it
const PIECE = 3.7; // px, each of them
const LONGEST = 20; // px that a side branch is long, at most
const WIDE = 0.95; // px, half of it, where it is open the most
const HANDS = 0.16; // seconds in which it goes over into the tear
const ROUND = [-2.5, -1.25, 0.05, -1.9, -0.55, 2.75]; // radians: where the short ones go, by turns. Not to where the arrow lies

const SHADER = `uniform vec4 uPieces[${MOST}]; // from where to where, px
uniform vec4 uOpen[${MOST}]; // half as wide as it is open at both ends, px, and how far along it that is
uniform vec4 uGroups[${MOST / GROUP}]; // the middle of some that follow one another, and how far around that they can be seen, px
void hint(vec2 px, inout vec3 light, inout float shade, inout float much) {
	float best = 1e3, open = 0.0, x = 0.0;
	vec2 toward = vec2(0.0);
	for (int g = 0; g < ${MOST / GROUP}; g++) {
		if (distance(px, uGroups[g].xy) > uGroups[g].z) continue;
		for (int i = g * ${GROUP}; i < (g + 1) * ${GROUP}; i++) {
			vec4 piece = uPieces[i], how = uOpen[i];
			vec2 way = piece.zw - piece.xy, q = px - piece.xy;
			float t = clamp(dot(q, way) / max(dot(way, way), 0.01), 0.0, 1.0), wide = mix(how.x, how.y, t);
			vec2 off = q - way * t;
			float d = length(off) - wide;
			if (wide > 0.02 && d < best) { best = d; open = wide; toward = -off / max(length(off), 0.01); x = mix(how.z, how.w, t); }
		}
	}
	if (best > 11.0) return;
	// A fine gap, mostly in its own shadow. Only where it is widest does the light come through, and there fibers still go across.
	float rough = (noise(px / 2.6 + 31.0) - 0.5) * 0.7, d = best + rough * min(open, 0.6), holds = smoothstep(0.26, 0.58, noise(vec2(x / 5.5, 7.0)) + open * 0.30);
	float hole = smoothstep(0.60, -0.15, d) * min(open / 0.34, 1.0), lit = hole * smoothstep(0.12, 0.72, open) * mix(0.38, 1.0, holds);
	// Its upper edge lies in shadow and its lower one faces the lamp, as of something thick that was broken.
	vec2 facing = normalize(vec2(-0.55, -0.85));
	float lip = exp(-max(d, 0.0) / 1.5) * min(open / 0.45, 1.0) * (1.0 - hole), up = dot(toward, facing);
	shade = lip * up * 0.62 - hole * 0.55 * (1.0 - lit);
	light = vec3(1.02 * lit + 0.16 * open * exp(-max(d, 0.0) / 1.1) * holds);
	much = smoothstep(0.0, 0.03, light.r + abs(shade) * 0.5);
}`;

// shakes: says how far the arrow is shaken just now, or nothing while it is at rest. The rest is for cursor-surface.js.
export function createCracks({ shakes, ...how }) {
	let tip = null, seen = null, speed = [0, 0], way = [1, 0], here = false, pressed = false, gone = 0, still = 0, grows = 0, waits = 0, x = 0;
	let turn = 0, next = 0; // which of the short ones comes next, and in how many seconds
	let behind = [], ahead = null, old = []; // what the pointer went past, what runs ahead of it, and what is left of others, with all their branches
	const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), turned = ([a, b], by) => [a * Math.cos(by) - b * Math.sin(by), a * Math.sin(by) + b * Math.cos(by)];
	// It is wide here and narrow there, and never straight for long: swerves() says by how many px it is off its way.
	const point = (at, wide = clamp(0.62 + 0.34 * Math.sin(x / 6.3) + 0.3 * Math.sin(x / 2.9 + 2) + (Math.random() - 0.5) * 0.4, 0.14, 1)) => ({ at, x: (x += PIECE), wide, open: 0 });
	const swerves = () => 0.9 * Math.sin(x / 7.7) + 0.7 * Math.sin(x / 4.1 + 1) + (Math.random() - 0.5) * 1.3;
	// The next bit of one. It doesn't go straight, but gives way to one side and then to the other.
	function run(points, heading) {
		const kink = Math.random() < 0.1 ? (Math.random() - 0.5) * 1.1 : (Math.random() - 0.5) * 0.36, [dx, dy] = turned(heading, kink), long = PIECE * mix(0.7, 1.3, Math.random()), { at } = points.at(-1);
		points.push(point([at[0] + dx * long, at[1] + dy * long]));
	}
	const letGo = () => { if (ahead) old.push({ points: ahead.points, heals: 0.15 }); ahead = null; };
	function step(passed) {
		if (!tip) return null;
		const moved = seen ? [tip[0] - seen[0], tip[1] - seen[1]] : [0, 0];
		seen = [...tip];
		gone = pressed ? gone + passed : 0;
		if (gone > HANDS) { behind = []; old = []; ahead = null; return null; }
		for (const k of [0, 1]) speed[k] = towards(speed[k], moved[k] / Math.max(passed, 0.001), 0.04, passed);
		const fast = Math.hypot(...speed), goes = here && !pressed && fast > 30;
		still = goes ? 0 : still + passed;
		if (fast > 30) way = speed.map((one) => one / fast);
		const past = (at) => (at[0] - tip[0]) * way[0] + (at[1] - tip[1]) * way[1], beside = (at) => Math.abs((at[0] - tip[0]) * way[1] - (at[1] - tip[1]) * way[0]);

		// Behind the pointer it goes the way that the pointer went.
		if (goes && (!behind.length || far(behind.at(-1).at, tip) >= PIECE)) {
			const last = behind.at(-1);
			if (last && far(last.at, tip) > 90) behind = []; // it came in somewhere else
			const off = swerves();
			behind.push(Object.assign(point([tip[0] - way[1] * off, tip[1] + way[0] * off]), { open: ahead ? 0.6 : 0.2 }));
		}
		// In front of it, it is led to where the hand seems to be going. If that was wrong, it starts anew.
		if (ahead) {
			while (ahead.points.length > 1 && past(ahead.points[0].at) < 3) ahead.points.shift();
			const end = ahead.points.at(-1).at, next = ahead.points[0].at;
			if (still > 0.1 || past(end) < 2 || beside(end) > 4 + past(end) * 0.45 || beside(next) > 3 + past(next) * 0.8) letGo();
		}
		if (!ahead && goes) ahead = { points: [point([tip[0] + way[0] * 3, tip[1] + way[1] * 3])], way: turned(way, (Math.random() - 0.5) * 0.3) };
		if (ahead && goes) {
			const reach = clamp(22 + fast * 0.075, 24, 84);
			// It doesn't run evenly, but holds and then gives way again by a bit.
			grows = Math.min(grows + (420 + fast * 2.3) * passed, 90);
			while (grows > waits && past(ahead.points.at(-1).at) < reach) {
				const end = ahead.points.at(-1).at, aim = [tip[0] + way[0] * (reach + 30) - end[0], tip[1] + way[1] * (reach + 30) - end[1]], size = Math.hypot(...aim), to = [0, 1].map((k) => ahead.way[k] * 0.6 + (aim[k] / size) * 0.4);
				ahead.way = to.map((one) => one / Math.hypot(...to));
				run(ahead.points, ahead.way);
				grows -= PIECE;
				waits = grows > PIECE ? PIECE : mix(8, 26, Math.random());
				if (Math.random() < 0.07) { // a branch, which comes to nothing
					const points = [point([...end], 0.6)], heading = turned(ahead.way, (Math.random() < 0.5 ? -1 : 1) * mix(0.5, 1, Math.random()));
					for (let long = mix(6, LONGEST, Math.random() ** 1.5); long > 0; long -= PIECE) run(points, heading);
					points.forEach((one, i) => { one.wide = 0.5 * (1 - i / points.length); one.open = 0.01; });
					old.push({ points, heals: 0.22, opens: 0.07 });
				}
			}
		}
		// Where the hand rests, one after the other runs out from the tip.
		const shaken = here && !pressed ? shakes() : null;
		next = shaken !== null && still > 0.12 ? next - passed : 0.05;
		if (next <= 0) {
			const points = [point([...tip], 1)];
			let heading = [Math.cos(ROUND[turn]), Math.sin(ROUND[turn])], late = 0;
			heading = turned(heading, (Math.random() - 0.5) * 0.5);
			for (let long = mix(13, 38, Math.random() ** 1.4); long > 0; long -= PIECE) run(points, heading);
			// It runs by fits and starts, and gets thinner towards its end.
			points.forEach((one, i, { length }) => { one.late = late; late += Math.random() < 0.22 ? mix(0.05, 0.14, Math.random()) : 0.012; one.wide = Math.max(one.wide, 0.45) * 0.8 * (1 - i / length) ** 0.7; });
			old.push({ points, heals: mix(0.2, 0.34, Math.random()), opens: late + mix(0.2, 0.55, Math.random()) });
			turn = (turn + 1) % ROUND.length;
			next = mix(0.28, 0.6, Math.random());
		}

		// How far each place is open, and how soon it closes.
		const close = (one, goal, soon) => { one.open = towards(one.open, goal, soon, passed); };
		behind.forEach((one) => close(one, goes || still < 0.1 ? one.wide * smooth(24 + fast * 0.045, 4, far(one.at, tip)) : 0, goes ? 0.06 : 0.17));
		ahead?.points.forEach((one, i, { length }) => close(one, one.wide * mix(1, 0.34, smooth(10, 80, far(one.at, tip))) * Math.min((length - 1 - i) / 2.5, 1), 0.02));
		for (const one of old) {
			if (one.opens > 0) { one.opens -= passed; one.points.forEach((it) => { it.late = (it.late || 0) - passed; if (it.late <= 0) close(it, it.wide, 0.03); }); } else one.points.forEach((it) => close(it, 0, one.heals));
		}
		old = old.filter(({ points }) => points.some(({ open }) => open > 0.015));
		while (behind.length && behind[0].open < 0.01 && (behind[1]?.open ?? 0) < 0.01) behind.shift();
		if (!old.length && !ahead && !behind.length && shaken === null && (still > 0.3 || !here)) return null;

		const pieces = [], open = [], trembles = 1 + 0.35 * (shaken || 0);
		let [left, top, right, low] = [tip[0], tip[1], tip[0], tip[1]];
		const lay = (points) => {
			for (let i = points.length - 1; i > 0 && pieces.length < MOST * 4; i--) {
				const a = points[i - 1], b = points[i];
				if (a.open < 0.01 && b.open < 0.01) continue;
				pieces.push(...a.at, ...b.at);
				open.push(a.open * WIDE * trembles, b.open * WIDE * trembles, a.x, b.x);
				for (const [px, py] of [a.at, b.at]) { left = Math.min(left, px); right = Math.max(right, px); top = Math.min(top, py); low = Math.max(low, py); }
			}
		};
		// Through the tip of the pointer, always.
		const middle = { at: tip, x: behind.at(-1)?.x ?? x, open: Math.max(behind.at(-1)?.open ?? 0, ahead?.points[0].open ?? 0) };
		lay([...behind, middle, ...(ahead?.points ?? [])]);
		old.forEach(({ points }) => lay(points));
		const groups = Array.from({ length: MOST / GROUP }, (_, g) => {
			const all = pieces.slice(g * GROUP * 4, (g + 1) * GROUP * 4), xs = all.filter((_, i) => i % 2 === 0), ys = all.filter((_, i) => i % 2), middle = [xs, ys].map((one) => (Math.min(...one) + Math.max(...one)) / 2);
			return all.length ? [...middle, Math.hypot(Math.max(...xs) - middle[0], Math.max(...ys) - middle[1]) + 12, 0] : [0, 0, -1, 0];
		}).flat();
		while (pieces.length < MOST * 4) { pieces.push(-999, -999, -999, -999); open.push(0, 0, 0, 0); }
		return { square: [(left + right) / 2, (top + low) / 2, (right - left) / 2 + 16, (low - top) / 2 + 16], uTip: tip, uPieces: pieces, uOpen: open, uGroups: groups, uFade: smooth(HANDS, 0, gone) };
	}
	const surface = createSurface({ ...how, fragment: SHADER, step });
	if (!surface) return null;
	return {
		ready: surface.ready,
		move(at) { if (!here) { seen = null; speed = [0, 0]; behind = []; ahead = null; } tip = at; here = true; pressed = false; surface.wake(); },
		// The tear goes on along the crack. Where the hand has rested that is the one that is open the most.
		press(at) {
			tip = at; pressed = true; surface.wake();
			if (ahead || still < 0.3) return [...way];
			const wide = (one) => one.points.reduce((sum, { open }) => sum + open, 0), [one] = old.filter(({ points }) => far(points[0].at, tip) < 3).sort((a, b) => wide(b) - wide(a));
			if (!one || wide(one) < 0.6) return undefined;
			const from = one.points[0].at, to = one.points.at(-1).at, long = far(from, to) || 1;
			return [0, 1].map((k) => (to[k] - from[k]) / long);
		},
		release() { seen = null; here = false; },
		leave() { here = false; surface.wake(); },
		end: surface.end,
	};
}
