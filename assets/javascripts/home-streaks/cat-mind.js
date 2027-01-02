// What the cat does, and when. Each thing it does is told from beginning to end, and asks the body for a little at a
// time (cat-body.js). Lengths are in decimeters: x along the floor, y up, z towards who looks at it. What it plays with
// is its toy: a ball, something light that lies there, or a place in the clothes.
import { GRAVITY, HELD, clamp, mix, smooth } from "./cat-body.js?v=6";

const HALF = Math.PI / 2;
const TURNED = 0.1; // it always faces a little towards who looks at it
const PAW = 2.45, SPRINGS = [4.6, 7.4], CLOSE = 3; // how far ahead of its middle it taps the ball best, from how far it pounces, and how near it can still do that
const BEHIND = 3.4, ROOM = 5.4; // how far behind it the ball is when it turns around. That takes it 2.6 back, so what stands there has to be that far away
const SEAT = 1.9, AROUND = 3, STEPS = 2; // the room it needs on both sides when it sits, and in front of it when it turns around. And how far it steps back for that at most
const ROUNDS = 5, AGAIN = 3; // how often it plays with the ball, the first time and after someone moved it
const RAISED = [36, 5, 3, 2, 0, -2, -4, -4, -4]; // how it holds its tail when it turns around, see HELD in cat-body.js
const SLOW = 4; // dm/s: also when it has to turn a lot, or to climb, it is not slower than that
const SEES = 1.7, LEANS = 0.95; // how far ahead it looks for its way, and how far from straight on it goes, radians
const RUNS = 33, SWERVES = 20; // how fast it runs off, and how much slower to get around something
const TAKEOFF = 3.15, BRIM = 0.35, NARROW = 0.55; // how far its middle is from what it jumps up on, how far its paws stay from the edge up there, and how far to the sides they go
const PUSHES = 0.12, CLEARS = 0.35, HOPS = 6.5, TAKES = 2.2, REACHES = 1.65; // a jump: for how long its hind legs push it, seconds, how much higher it goes than it has to, and how fast it goes up when it jumps down. And how high its chest is when its front paws take its weight, and how far ahead of its middle they are then
const EDGES = 2.1; // how far its middle is from the edge up there when it jumps off in a hurry
const PAWS = { hind: -1.58, fore: 1.38, toes: 0.25 }; // where its paws are, from its middle, when nothing is added to that (HELD in cat-body.js), and how far its toes reach out from there
const LIKES = { perch: 6, ball: 5, toy: 3, cloth: 4, smell: 1.6, stroll: 0.5, bed: 0 }; // what it would rather do. It doesn't do the same twice when there is something else
const PLAYS = [3, 5], REIGNS = [5, 10], LIES = [9, 16], LONGER = 1.6, LONGEST = 50, DOZES = [18, 7]; // how many things it does among what lies there, before it lies down, for how long it sits up on something, seconds, and for how long it lies: each time a little longer. When that is longer than so much it dozes off, so long after it lay down
const between = (low, high) => low + Math.random() * (high - low);

// world: toy() says where that is, and tap() sends it off. around(): how far it is from there to what stands in front of it, or to the front edge of the floor, and to what stands behind it. left and right: the sides of the panel, ends: how far it can go on its line, and wall(): how far away what stands there is, to one side. aside(): how far beside that it has to go there, as something is in its way. leaves(): to which side it can go off. climb(): that it is up on something now, or on its way there (null: down again), and up: what that is. bears(): whether that is still there. lands(): whether there is room to come down, on that side of it.
// ideas(): what there is to do, where many things lie, and choose() takes one of them. hasMoved(): what it lies on.
export function createMind(cat, world) {
	const { body, legs, spot } = cat;
	let act = null, rounds = ROUNDS, held = HELD.go, lids = 0, blinks = 2, isGone = false, isOff = false, wasMoved = false, still = 0, name = "", stirs = 0, flicks = 0, hears = 2, eases = 0;
	let plays = PLAYS[1], lies = between(...LIES), last = "", slept = 0, sleepy = 0; // how many things it still does before it lies down, for how long it does that, what it did last, how long nothing was drawn while it rested, and how far its eyes are shut then
	const ears = [0, 0]; // how far each is turned

	const way = () => (body.yaw.x > HALF ? -1 : 1);
	const facing = (side, more = 0) => (side > 0 ? TURNED + more : Math.PI - TURNED - more);
	const ballAt = (ball) => [ball.x, Math.max(ball.y - 0.1, 0.2) + cat.ground(ball.x, 0.35), 0.35];
	const inside = (x, by) => clamp(x, world.ends[0] + by, world.ends[1] - by), room = (side, x = body.x) => (side > 0 ? world.ends[1] - x : x - world.ends[0]); // how far it can go to that side
	const far = (ball, later = 0) => (inside(ball.x + ball.vx * later, 0.4) - body.x) * way();
	const steers = (sees = SEES) => clamp(Math.atan2(world.aside(body.x + way() * sees) - body.z, sees), -LEANS, LEANS); // to get around what is in its way
	const climbs = () => Math.max(...[1, 2.2, 3.4].map((by) => Math.abs(cat.ground(body.x + way() * by, body.z) - cat.ground(body.x, body.z)))); // how much higher or lower it is right ahead
	const nothing = (w) => ({ x: body.x + w * 5, y: 1, vx: 0, vy: 0, held: false, rests: true, isPlace: true }); // what it looks at when it has no toy
	const quiet = (ball) => Math.hypot(ball.vx, ball.vy) < 3;
	const reachable = (ball) => ball.y < 1.5;
	// The paw on the side that can be seen.
	const near = () => legs[way() > 0 ? 3 : 2], other = () => legs[way() > 0 ? 2 : 3];

	// A point that far from the hips or the shoulders of this leg: ahead, up, and to its side
	const placeBy = (w, leg, ahead, up, out) => { const [x, y] = leg.isFore ? spot.chest : spot.hips; return [x + w * ahead, y + up, leg.side * w * out]; };

	function* during(seconds, want) {
		for (let t = 0; t < seconds;) t += yield typeof want === "function" ? want(t) : want;
	}

	// --- Goes after the ball, until that is this far ahead. It slows down in time, as it knows how fast it can stop.
	// Says "near" when the ball came to it, and is within reach of its paw before that. isWall: that stands there, so it comes right up to it, and steps back when it came too near.
	function* goTo(ahead, mood = 1, isWall = false) {
		for (let t = 0; t < 7;) {
			const ball = world.toy();
			if (!ball || ball.held) return false;
			const f = isWall ? (ball.x - body.x) * way() : far(ball, clamp(Math.abs(ball.x - body.x) / 26, 0, 0.35)), left = f - ahead;
			// Behind it: it turns around, as soon as the ball is far enough away to be in front of it then. Until that it looks after
			// it, and when the ball lies still it goes on a little. From one that lies under it, it steps back.
			if (f < -0.4 && Math.abs(body.speed) < 9) {
				const w = way(), isAway = f < -BEHIND && world.wall(-w) > ROOM, goesOn = quiet(ball) && f < -1.2 && room(w) > SEAT;
				if (isAway || (quiet(ball) && f < -1.2 && !goesOn)) { yield* turn(-w, !quiet(ball)); continue; }
				t += yield { speed: goesOn ? 5 : quiet(ball) ? -5 : 0, yaw: facing(w), held: HELD.go, look: ballAt(ball), pupil: 0.6, gains: 40, brakes: 62, quick: 10, follows: !quiet(ball) };
				continue;
			}
			if (f > 1.4 && f < 3 && Math.abs(body.speed) < 7 && reachable(ball) && !ball.isPlace) return "near";
			// A ball that lies still won't get any further away.
			if (left < (isWall ? 0.25 : 0.4) && (left > (isWall ? -0.1 : -0.4) || (f > CLOSE && quiet(ball))) && Math.abs(body.speed) < 3) return "there";
			const turns = steers(), most = Math.min(left > 7 ? 27 : left > 3 ? 19 : left > 1.3 ? 11 : 6, Math.max(27 - Math.abs(turns) * 30, SLOW), Math.max(27 - climbs() * 13, SLOW)), speed = left > 0 ? Math.min(most * mood, Math.sqrt(2 * 52 * left)) : f < 1.4 || isWall ? -5 : 0, low = clamp(1 - Math.abs(speed) / 14, 0, 1);
			held = speed > 13 ? HELD.run : low > 0.4 ? HELD.stalk : HELD.go;
			t += yield { speed, yaw: facing(way(), turns), held, look: ballAt(ball), pupil: 0.6, gains: 90, brakes: 62, quick: 10, follows: !quiet(ball), breath: 0.9 };
		}
		return false;
	}

	// --- Turns around, towards who looks at it. Its head goes first, then its front paws walk around its hind legs, so that its
	// back bends, and its hips come last. A paw is put down where the body will be over it, and not where the body is.
	// When each leg is lifted and comes down, as parts of the turn: the front one on the inside, the other one, the hind one on the outside, and the other.
	// Its tail is up for that, to keep its balance. So it can also be seen while it points away from who looks at it.
	const PACES = [[[0.02, 0.18], [0.32, 0.47], [0.6, 0.74]], [[0.16, 0.33], [0.46, 0.61], [0.74, 0.9]], [[0.25, 0.4], [0.58, 0.73]], [[0.42, 0.57], [0.77, 0.93]]];
	function* turn(side, isQuick = false) {
		const goal = facing(side), from = body.yaw.x, front = body.front.x, inside = Math.sign(goal - from), lasts = isQuick ? 0.74 : 1.2;
		const start = cat.bent(from, front).hips, end = cat.bent(goal, goal).hips, stays = Math.sign(body.z) * Math.max(Math.abs(body.z) - 0.4, 0); // as far beside its line as that is
		const [ahead, behind] = world.around(), lacks = clamp(AROUND - ahead, 0, Math.min(behind, STEPS)), hips = [[body.x + start[0], body.z + start[1]], [body.x + start[0] + Math.cos(from) * 0.4, stays - end[1]]];
		const at = (u) => ({ yaw: mix(from, goal, smooth((u - 0.26) / 0.74)), front: mix(front, goal, smooth((u - 0.03) / 0.72)), hips: [mix(hips[0][0], hips[1][0], smooth(u)), mix(hips[0][1], hips[1][1], smooth(u)) - lacks * Math.sin(Math.PI * clamp(u, 0, 1))] });
		const belongs = (leg, u) => { const { yaw, front: ahead, hips: [x, z] } = at(u), [bx, bz] = cat.bent(yaw, ahead).hips; return cat.home(leg, x - bx, z - bz, 0, yaw, ahead); };
		const order = [[1, inside], [1, -inside], [0, -inside], [0, inside]].map(([isFore, s], k) => ({ leg: legs.find((leg) => Number(leg.isFore) === isFore && leg.side === s), paces: [...PACES[k]] }));
		for (let t = 0; t < lasts;) {
			const ball = world.toy(), u = t / lasts, deep = Math.sin(Math.PI * u);
			for (const { leg, paces } of order) {
				if (!paces.length || u < paces[0][0]) continue;
				const [[lifted, lands], next] = paces, over = next ? (lands + next[0]) / 2 : 1; // it stands there until then
				paces.shift();
				cat.lift(leg, (lands - lifted) * lasts, leg.isFore ? 0.42 : 0.3, belongs(leg, over), leg.isFore ? at(over).front : at(over).yaw);
			}
			t += yield {
				speed: 0, yaw: goal, at: at(Math.min(u, 1)), held: { ...HELD.stalk, hip: 1.96 - deep * 0.08, top: 2.08 - deep * 0.14, head: 2.24, round: 7, tail: RAISED }, quick: 12,
				look: ball && [ball.x, ball.y, Math.max(spot.headAt[2], 0) + 0.35], follows: true, pupil: 0.6, roll: inside * deep * 0.1, tailTurn: -inside * deep * 0.2,
			};
		}
	}

	// --- Lies in wait: low, still but for the tip of its tail. Then it treads with its hind legs, to find a grip.
	function* lurk() {
		const waits = between(0.3, 0.8), treads = between(0.5, 0.85);
		let t = 0, next = 0, side = 0;
		while (t < waits + treads) {
			const ball = world.toy();
			if (!ball || ball.held || far(ball) < CLOSE || far(ball) > SPRINGS[1] + 1.2) return false;
			const u = clamp((t - waits) / 0.25, 0, 1) * clamp((waits + treads - t) / 0.1, 0, 1), beat = Math.sin((t - waits) * 3.3 * Math.PI * 2);
			if (u > 0.3 && t > next) { cat.lift(legs[side], 0.13, 0.09); side ^= 1; next = t + 0.5 / 3.3; }
			t += yield {
				speed: 0, yaw: facing(way()) + beat * 0.035 * u, front: facing(way()), held: HELD.crouch, look: ballAt(ball), still: true, pupil: mix(0.7, 1, u), quick: 9,
				sway: beat * 0.13 * u, roll: beat * 0.05 * u, twitch: Math.sin(t * 9) * Math.sin(t * 2.3) * 1.4, breath: 0.8, fussy: 0.5,
			};
		}
		return true;
	}

	// --- Pounces. It draws back, and then the push of its hind legs takes 150 ms, from folded to stretched. In the air it
	// curls, reaches out, and comes down with both front paws on the ball. Its hind legs land behind them.
	function* pounce() {
		const w = way(), PUSH = 0.15;
		for (let t = 0; t < 0.15;) {
			const ball = world.toy();
			t += yield { speed: 0, yaw: facing(w), held: { ...HELD.crouch, hip: 1.5, top: 1.44, round: 13, head: 1.55 }, lean: -0.3, leans: 16, look: ball && ballAt(ball), still: true, pupil: 1, quick: 15, fussy: 9 };
		}
		const ball = world.toy();
		if (!ball) return;
		const flies = 0.3 + clamp((far(ball) - 5) * 0.02, -0.03, 0.05), goal = inside(ball.x + ball.vx * (flies + PUSH) * 0.8, 0.45), across = Math.max((goal - body.x) * w - 2.2, 1.2);
		const vx = (across / (flies + PUSH / 2)) * w, vy = (49 * flies * flies - 0.5) / flies + 0.4, fore = legs.slice(2), hind = legs.slice(0, 2);
		cat.leap(0, 0, 2.9);
		body.air.ax = vx / PUSH; body.air.ay = vy / PUSH; body.air.pushes = PUSH;
		for (let t = 0; t < flies + PUSH + 0.02;) {
			const u = clamp((t - PUSH) / flies, 0, 1), isOff = t > PUSH;
			for (const leg of fore) {
				leg.free ||= { quick: 26, to: [0, 0, 0] };
				if (u < 0.3) Object.assign(leg.free, { to: placeBy(w, leg, 0.95, -0.72, 0.18), isAbove: true, folds: 1.5, rolls: 0.9, quick: 26 });
				else Object.assign(leg.free, { isAbove: false, to: [goal - w * 0.12, mix(1.15, 0.62, smooth((u - 0.45) / 0.55)), leg.side * w * 0.26], folds: -0.12, rolls: -0.15, quick: 30 });
			}
			if (isOff) for (const leg of hind) {
				leg.free ||= { quick: 20, to: [0, 0, 0], isAbove: true };
				if (u < 0.35) Object.assign(leg.free, { to: placeBy(w, leg, -1.5, -1.15, 0.22), rolls: 1.1 });
				else Object.assign(leg.free, { to: placeBy(w, leg, mix(-0.7, 0.25, smooth((u - 0.35) / 0.55)), -1.12, 0.24), rolls: 0.5, quick: 19 });
			}
			if (isOff && !body.air.turned) { body.air.turned = true; body.air.turns = -(0.42 + 0.3) / flies; }
			t += yield { speed: 0, yaw: facing(w), held: { ...HELD.run, tail: [10, 2, 2, 2, 2, 2, 2, 2, 2] }, look: ballAt(world.toy() || ball), follows: true, pupil: 1, bent: mix(isOff ? -0.12 : 0, 0.4, smooth(u)), headUp: -0.1, glances: 20 };
			if (isOff && body.air.vy < 0 && spot.chest[1] - body.rises.top.x < 2.2) break; // its front legs take it up from here
		}
		cat.alight();
		const caught = world.toy(), isCaught = caught && Math.abs(caught.x - goal) < 0.8 && caught.y < 1.1;
		if (isCaught) world.hold();
		rounds--;
		for (const leg of fore) { leg.free.to = [goal - w * 0.1, isCaught ? 0.72 : 0.2, leg.side * w * 0.28]; leg.free.quick = 34; }
		hind.forEach((leg, k) => cat.place(leg, 0.1 + k * 0.03));
		const caughtAt = { ...HELD.stalk, hip: 1.82, top: 1.96, head: 2.05, round: 14, fore: 0.35, hind: 0.45 };
		yield* during(isCaught ? between(0.35, 0.8) : 0.16, () => ({ speed: 0, yaw: facing(w), held: caughtAt, look: ballAt(world.toy() || ball), follows: true, pupil: 0.9, quick: 17, brakes: 170, eager: 20 }));
		if (isCaught && caught.isSoft) yield* dig(w);
		else if (isCaught) yield* flick(w);
		else for (const leg of fore) if (leg.free) cat.place(leg, 0.14);
	}
	// Lets go of it with a flick of one paw, and off it goes again.
	function* flick(w) {
		const paw = near(), ball = world.toy();
		cat.place(other(), 0.16);
		if (!ball) return cat.place(paw, 0.16);
		const isTight = room(w, ball.x) < 3.2, goes = isTight ? -w : w;
		yield* during(0.1, () => ({ speed: 0, yaw: facing(w), held: { ...HELD.stalk, hip: 1.8, top: 1.8 }, look: ballAt(ball), follows: true, pupil: 0.8, lean: -0.12 }));
		paw.free = { quick: 46, to: [ball.x + goes * 0.7, 0.35, paw.side * w * 0.2], folds: isTight ? 0.5 : -0.2, at: paw.free?.at };
		world.tap(goes * between(9, 16), between(3, 8));
		yield* during(0.12, () => ({ speed: 0, yaw: facing(w), held: { ...HELD.stalk, hip: 1.8, top: 1.8 }, look: ballAt(world.toy() || ball), follows: true, pupil: 0.8, lean: 0.1 }));
		cat.place(paw, 0.2);
	}

	// --- Taps the ball with one paw: lifts it with its elbow, waits a moment, and strikes from the shoulder. Its weight goes
	// back and to the other side for that. When the ball is in a corner it reaches over it, and pulls it out.
	function* tap(isQuick = false) {
		const w = way(), paw = near(), low = { ...HELD.stalk, hip: 1.9, top: 1.98, head: 2.06, round: 6 };
		const want = (more) => { const ball = world.toy(); return { speed: 0, yaw: facing(w), held: low, look: ball && ballAt(ball), follows: true, pupil: 0.85, roll: -paw.side * 0.07, sway: -paw.side * w * 0.07, quick: 11, fussy: 0.6, ...more }; };
		paw.free = { quick: 21, to: [...paw.points.at(-1)], folds: 1.1, rolls: 0.7 };
		const ready = () => { const ball = world.toy(), f = ball ? far(ball) : 2.4; paw.free.to = [body.x + w * clamp(f - 0.15, 2.1, 2.45), 1.02, paw.side * w * 0.2]; };
		for (let t = 0, waits = isQuick ? 0.13 : between(0.2, 0.55); t < waits;) { ready(); t += yield want({ lean: -0.14 }); }
		const ball = world.toy(), f = ball ? far(ball, 0.06) : 9;
		if (ball && f > 0.9 && f < 3.2 && reachable(ball) && !ball.held) {
			const isTight = ball.isSoft || room(w, ball.x) < 2.6; // clothes it pulls to it, too
			rounds--;
			if (isTight) {
				Object.assign(paw.free, { quick: 36, to: [ball.x + w * 0.42, ball.y + (ball.isSoft ? 0.3 : 0.62), paw.side * w * 0.12], folds: -0.1, rolls: -0.1 });
				yield* during(0.12, want({ lean: 0.24, leans: 20 }));
				Object.assign(paw.free, { quick: 24, to: [ball.x - w * 0.9, ball.isSoft ? 0.16 : 0.3, paw.side * w * 0.2], folds: 0.5, rolls: 0.4 });
				world.tap(-w * between(8, 13), between(4, 8));
				yield* during(0.16, want({ lean: 0 }));
			} else {
				Object.assign(paw.free, { quick: 48, to: [ball.x - w * 0.2, Math.max(ball.y, 0.35) + 0.05, paw.side * w * 0.12], folds: -0.25, rolls: -0.1 });
				let t = 0;
				while (t < 0.13 && Math.abs(paw.ballAt[0] - ball.x) > 0.5) t += yield want({ lean: 0.24, leans: 24 });
				world.tap(w * between(9, 19), between(2, 9));
				paw.free.to = [ball.x + w * 0.45, 0.24, paw.side * w * 0.12];
				yield* during(0.09, want({ lean: 0.2 }));
			}
		}
		cat.place(paw, 0.21);
		yield* during(0.08, want({}));
	}

	// --- Stands and looks after it for a moment.
	function* watch(seconds) {
		yield* during(seconds, () => { const ball = world.toy(); return { speed: 0, yaw: facing(way()), held: { ...HELD.stalk, hip: 1.95, top: 2.02, head: 2.25 }, look: ball && ballAt(ball), follows: true, pupil: 0.7, ears: 0 }; });
	}

	// --- Walks out from behind the edge of the panel, so that all of it can be seen where it sits.
	function* comeOut(w) {
		const left = () => SEAT - room(-w);
		for (let t = 0; t < 2 && left() > 0;) {
			const ball = world.toy() || nothing(w);
			if (ball.held) wasMoved = true;
			t += yield { speed: Math.min(4.6, 1.6 + left() * 3), yaw: facing(w), held: HELD.go, look: ballAt(ball), follows: true, pupil: 0.6, gains: 16, brakes: 24, quick: 8 };
		}
	}

	// --- Digs in the clothes: its front paws pull them to it, one after the other. Then it wants to know what was there.
	function* dig(w) {
		for (let n = 0, strokes = 4 + Math.floor(Math.random() * 5); n < strokes; n++) {
			const leg = n % 2 ? other() : near(), lasts = between(0.17, 0.24);
			leg.free ||= { to: [...leg.points.at(-1)], isAbove: true };
			for (let t = 0, isBack = false; t < lasts;) {
				const toy = world.toy();
				if (!toy) break;
				if (t > lasts * 0.45 && !isBack) { isBack = true; world.tap(-w * between(5, 9), 0); }
				Object.assign(leg.free, { isAbove: false }, isBack ? { quick: 34, to: [toy.x - w * 0.55, 0.13, leg.side * w * 0.24], folds: 0.25, rolls: 0.2 } : { quick: 30, to: [toy.x + w * 0.3, 0.55, leg.side * w * 0.22], folds: 0.4, rolls: 0.3 });
				t += yield { speed: 0, yaw: facing(w), held: HELD.dig, look: ballAt(toy), follows: true, pupil: 0.95, quick: 13, roll: -leg.side * 0.05, sway: -leg.side * w * 0.05, twitch: Math.sin(n * 3 + t * 9) * 0.8, breath: 0.9, fussy: 0.5 };
			}
		}
		for (const leg of legs.slice(2)) cat.place(leg, 0.16);
		yield* sniff(between(0.8, 1.5));
	}

	// --- Smells at something: its nose goes along it, up and down a little. high: how high that is.
	function* sniff(seconds, high = 0) {
		const w = way(), from = between(0, 6);
		yield* during(seconds, (t) => {
			const toy = world.toy();
			return {
				speed: 0, yaw: facing(w), held: { ...HELD.sniff, head: HELD.sniff.head + high + Math.sin(t * 19) * 0.03, top: HELD.sniff.top + high * 0.3 }, quick: 7, fussy: 0.5, breath: 2.4, pupil: 0.6, glances: 9, follows: true,
				look: toy && [toy.x + Math.sin(t * 1.7 + from) * 0.3, 0.1 + high + cat.ground(toy.x, 0.35), 0.35 + Math.sin(t * 2.3 + from) * 0.35],
			};
		});
	}

	// --- Kneads the clothes, as cats do where they are going to lie: one front paw after the other presses them down.
	function* knead(w, seconds) {
		const x = body.x, BEAT = 0.95;
		for (let t = 0; t < seconds;) {
			const beat = Math.sin((t / BEAT) * Math.PI * 2);
			legs.slice(2).forEach((leg, k) => {
				const up = smooth(Math.max(k ? beat : -beat, 0) * 1.4);
				leg.free ||= { to: [0, 0, 0] };
				Object.assign(leg.free, { quick: 15, to: [x + w * (1.74 + up * 0.1), 0.17 + up * 0.36, leg.side * w * 0.27], folds: up * 0.8, rolls: up * 0.5 });
			});
			still = 0; sleepy = 0.4;
			t += yield { speed: 0, yaw: facing(w, 0.2), held: { ...HELD.stalk, hip: 1.84, top: 1.94, head: 2.02, round: 9 }, quick: 7, look: [x + w * 3.6, 0.9 + body.rises.top.x, 1.2], pupil: 0.45, sway: beat * 0.05, roll: beat * 0.03, breath: 0.7, fussy: 0.5 };
		}
		for (const leg of legs.slice(2)) cat.place(leg, 0.2);
	}

	// --- Lies down, with its front paws ahead of it, and looks around for so many seconds, or dozes. When someone takes away what it lies on it gets up.
	function* lie(w, seconds) {
		let t = 0, looks = 0, at = null;
		slept = 0;
		while (t + slept < seconds && !world.hasMoved()) {
			const dozes = seconds > DOZES[0] ? smooth((t + slept - DOZES[1]) / 4) * smooth((seconds - 1 - t - slept) / 0.8) : 0;
			if (t > looks && dozes < 0.5) { // now at who is there, now at its toy, now at nothing
				const toy = world.toy(), what = Math.random();
				at = what < 0.5 ? [body.x + w * 3.4, 8.4, 14] : what < 0.75 && toy && !toy.isSoft ? ballAt(toy) : [body.x + w * between(5, 9), between(1, 5), between(1, 6)];
				looks = t + between(2.5, 6);
			}
			sleepy = mix(mix(0.05, 0.42, smooth((t + slept - 3) / 6)), 0.97, dozes);
			still = t > 2.5 ? still + 1 : 0;
			t += yield {
				speed: 0, yaw: facing(w, 0.3), front: facing(w, 0.42), held: t < 0.35 ? HELD.crouch : dozes ? { ...HELD.lie, head: HELD.lie.head - dozes * 0.38, top: HELD.lie.top - dozes * 0.06 } : HELD.lie, quick: t < 0.35 ? 8 : 5, turns: 2.5, look: dozes > 0.1 ? [body.x + w * 5, 0.9 + body.rises.top.x, 2.2] : at, glances: dozes ? 2 : 8, still: true, pupil: 0.5, tailTurn: -w * smooth((t - 0.6) / 1.4) * 0.4,
				breath: mix(0.9, 0.36, smooth(t / 7)), fussy: 0.24, twitch: flicks * Math.sin(Math.PI * clamp(stirs / 1.5, 0, 1)) * Math.sin(stirs * 8) * 0.9,
			};
		}
		still = sleepy = 0;
		yield* during(0.4, { speed: 0, yaw: facing(w), held: HELD.crouch, quick: 7, look: at, pupil: 0.6 });
	}

	// --- Stretches after that: its front paws go far ahead, its chest down, and its hips stay up.
	function* stretch() {
		const w = way(), ahead = () => [body.x + w * 6, 2 + body.rises.top.x, 2.5];
		yield* during(1.5, (t) => { sleepy = smooth((t - 0.35) / 0.3) * smooth((1.5 - t) / 0.3) * 0.8; return { speed: 0, yaw: facing(w, 0.15), held: HELD.stretch, quick: 5, look: ahead(), pupil: 0.5, breath: 0.6 }; });
		sleepy = 0;
		yield* during(0.45, () => ({ speed: 0, yaw: facing(w), held: HELD.go, quick: 7, look: ahead(), pupil: 0.55 }));
	}

	// --- Sits down: its hind paws step under it, it lets its hips sink, and lays its tail around itself. seconds: for how long, if not until something happens, and then until isOver() says so. Says if it wants to play, as someone has moved its ball
	function* sit(seconds = Infinity, isOver = () => true) {
		const w = way();
		yield* comeOut(w);
		let t = 0, looks = between(2.2, 3.2), glance = 0;
		slept = 0;
		for (;;) {
			if (t + slept > seconds) { if (isOver()) break; seconds += between(3, 6); }
			const ball = world.toy() || nothing(w);
			if (ball.held) wasMoved = true;
			const f = (ball.x - body.x) * w, isPlay = wasMoved && !ball.held && reachable(ball);
			if (isPlay) { wasMoved = false; rounds = AGAIN; yield* rise(w); return true; }
			if (ball.held && f < -2) { yield* rise(w); yield* turn(-w); return; }
			// It watches the ball. When nothing happens it looks at who is there.
			const isBored = t > looks && !ball.held && quiet(ball), more = isBored ? 0.42 : 0.24;
			if (t > glance + 7) glance = t + between(5, 9);
			still = isBored ? still + 1 : 0;
			t += yield {
				speed: 0, yaw: facing(w, more), front: facing(w, more * 1.4), held: t < 0.42 ? HELD.sink : HELD.sit, quick: t < 0.42 ? 7 : 5.4, turns: 3, look: isBored ? [body.x + w * 3.4, 8.4, 14] : ballAt(ball), glances: isBored ? 9 : 14, still: !ball.held, follows: ball.held, pupil: isBored ? 0.5 : 0.62, tilt: ball.held ? Math.sin(t * 0.9) * 0.13 : 0,
				tailTurn: -w * smooth((t - 0.5) / 1.2) * 0.4, breath: mix(1.2, 0.4, smooth(t / 9)), fussy: 0.24, twitch: isBored ? flicks * Math.sin(Math.PI * clamp(stirs / 1.5, 0, 1)) * Math.sin(stirs * 8) * 0.9 : Math.max(Math.sin(t * 1.1), 0) ** 6 * Math.sin(t * 7) * 0.8,
			};
		}
		still = 0;
		yield* rise(w);
	}
	function* rise(w) {
		yield* during(0.45, () => { const ball = world.toy(); return { speed: 0, yaw: facing(w), held: HELD.stalk, quick: 8, look: ball && ballAt(ball), follows: true, pupil: 0.8 }; });
	}

	// --- Jumps up on something, or down from it. fore and hind: where its front paws come down there, and its hind paws. Its hind legs push it off, and from there on nothing but gravity moves it. Its front paws touch down
	// first, while its back is still stretched. Then that bends, and its hind paws land close behind them.
	function* jump(w, { fore, hind }, scared = {}) {
		const high = cat.ground(fore, 0), isUp = high > body.y - TAKES + 0.5, takes = high + TAKES + (isUp ? 0 : 0.3), push = isUp ? PUSHES : PUSHES * 0.8, drop = (GRAVITY * push) / 2;
		const vy = isUp ? Math.sqrt(drop ** 2 + 2 * GRAVITY * Math.max(takes + CLEARS - body.y, 0.4)) - drop : HOPS, flies = (vy + Math.sqrt(Math.max(vy * vy - 2 * GRAVITY * (takes - body.y - (vy * push) / 2), 0))) / GRAVITY;
		const vx = Math.max(((fore - body.x) * w - REACHES) / (flies + push / 2), 2), steep = isUp ? 0.4 + (high - cat.ground(body.x - w * 1.5, 0)) * 0.1 : -0.3, look = [fore + w * 0.6, high + 0.3, 0.2], tail = isUp ? [-20, 2, 3, 4, 4, 3, 2, 2, 2] : [30, 10, 8, 6, 4, 2, 0, -2, -2];
		cat.leap(body.speed * w, 0);
		Object.assign(body.air, { ax: (vx - body.speed) * w / push, ay: vy / push, pushes: push });
		for (let t = 0; t < 1.5;) {
			const u = clamp((t - push) / flies, 0, 1), isOff = t > push, pitch = isUp ? mix(steep, -0.06, smooth(u / 0.9)) : mix(steep, -0.45, smooth(u / 0.5)) + 0.15 * smooth((u - 0.6) / 0.4);
			body.air.turns = clamp((pitch - body.pitch) * 18, -9, 9);
			for (const leg of legs.slice(2)) {
				leg.free ||= { to: [0, 0, 0] };
				if (isUp && u < 0.3) Object.assign(leg.free, { quick: 24, to: placeBy(w, leg, 0.7, -0.95, 0.2), isAbove: true, folds: 1.5, rolls: 0.9 });
				else Object.assign(leg.free, { quick: 24, to: [fore + w * leg.side * 0.14, high + leg.ball[1] + 0.05, leg.side * w * 0.24], isAbove: true, folds: isUp ? 0.1 : -0.1, rolls: -0.1 });
			}
			if (isOff) for (const leg of legs.slice(0, 2)) {
				leg.free ||= { to: [0, 0, 0] };
				Object.assign(leg.free, { quick: 18, to: placeBy(w, leg, isUp ? mix(-1.25, 0.1, smooth((u - 0.1) / 0.6)) : mix(-1.1, 0.75, smooth((u - 0.05) / 0.5)), mix(-1.25, -1, smooth(u / 0.6)), 0.24), isAbove: true, rolls: mix(1.1, 0.4, u) });
			}
			t += yield { speed: 0, yaw: facing(w), held: { ...HELD.run, tail }, look, follows: true, pupil: 0.8, rises: high, bent: isOff ? mix(-0.1, 0.34, smooth((u - (isUp ? 0.55 : 0.35)) / 0.45)) : -0.05, headUp: isUp ? 0.1 : -0.25, glances: 20, ...scared };
			if (isOff && body.air.vy < 0 && spot.chest[1] < takes) break;
		}
		cat.alight(high);
		legs.forEach((leg, k) => {
			const x = hind + w * leg.side * 0.14, z = leg.side * w * 0.2;
			leg.free = null;
			if (leg.isFore) cat.land(leg); else cat.lift(leg, 0.15 + k * 0.03, 0.05, [x, leg.ball[1] + cat.ground(x, z), z]);
		});
		yield* during(0.24, (t) => ({ speed: t < 0.14 ? 6 : 2, yaw: facing(w), held: { ...HELD.stalk, hip: 1.9, top: 1.85, head: 2.1, round: 18, fore: 0.1, hind: 0.95, tail }, look, follows: true, pupil: 0.7, rises: high, quick: 14, brakes: 40, ...scared }));
	}

	// --- Up on something: it jumps there, and sits or lies for a while, as cats like to do. Then it comes down on the other side.
	function* climb(w, up) {
		const far = (x) => (x - up.from) * w, long = far(up.to), goal = [up.from + w * 1.2, up.high + 0.3, 0.2];
		function* steps(to) { // to this far from where the top begins
			for (let t = 0; t < 4;) {
				const left = to - far(body.x);
				if (Math.abs(left) < 0.12 && Math.abs(body.speed) < 1) return;
				t += yield { speed: clamp(left * 3, -4, 5), yaw: facing(w), held: HELD.go, look: [body.x + w * 3.5, up.high + 1.2, 1], pupil: 0.6, gains: 30, brakes: 40, quick: 9 };
			}
		}
		if (!(yield* goTo(TAKEOFF, 0.7, true))) return;
		// It looks at where it is going to be, and its hind paws step under it
		yield* during(between(0.45, 0.9), (t) => ({ speed: 0, yaw: facing(w), held: HELD.gather, quick: 8, look: goal, follows: true, still: true, pupil: 0.8, fussy: 0.1, lean: -0.12 * smooth(t / 0.3), breath: 0.8 }));
		world.climb(up);
		if (!world.bears(goal[0])) { world.climb(null); return yield* watch(0.5); }
		for (const leg of legs.slice(2)) leg.free = { quick: 16, to: placeBy(w, leg, 0.55, -1.1, 0.2), isAbove: true, folds: 1.2, rolls: 0.8 };
		yield* during(0.13, () => { for (const leg of legs.slice(2)) leg.free.to = placeBy(w, leg, 0.6, -1, 0.2); return { speed: 0, yaw: facing(w), held: HELD.rear, quick: 13, look: goal, follows: true, still: true, pupil: 0.9, fussy: 9 }; });
		body.within = [...[up.from + w * BRIM, up.to - w * (BRIM + PAWS.toes)].sort((a, b) => a - b), NARROW]; // its paws stay on top, also when it goes to the edge
		yield* jump(w, { fore: up.from + w * 1.45, hind: up.from + w * 0.55 });
		const lies_ = plays <= 0 && long > 3.8;
		yield* steps(lies_ ? clamp(long - 2.9, 1.9, 2.6) : mix(1.3, Math.max(long - 1.9, 1.3), Math.random()));
		if (lies_) {
			yield* lie(w, lies);
			lies = Math.min(lies * LONGER, LONGEST);
			plays = Math.round(between(...PLAYS));
		} else yield* reign(w, between(...REIGNS));
		// Down again: it goes to the edge, looks where it can land, and hops
		yield* during(0.4, () => ({ speed: 0, yaw: facing(w), held: HELD.stalk, quick: 7, look: [up.lands + w * 2, 0.3, 0.5], pupil: 0.6, fussy: 0.3 }));
		for (let tries = 0; !world.lands(w) && tries < 3; tries++) yield* reign(w, between(2, 4));
		yield* steps(long - BRIM - PAWS.fore - PAWS.toes);
		const floor = [up.lands + w * 3, 0.2, 0.3];
		yield* during(between(0.35, 0.9), () => ({ speed: 0, yaw: facing(w), held: HELD.peer, quick: 7, look: floor, follows: true, still: true, pupil: 0.7, fussy: 0.2, lean: 0.1 }));
		body.within = null;
		yield* jump(w, { fore: up.lands + w * (2.7 + up.high * 0.23), hind: up.lands + w * 1.5 });
		yield* during(0.3, { speed: 3, yaw: facing(w), held: { ...HELD.go, tail: HELD.stand.tail.map((one) => one + 6) }, look: [body.x + w * 6, 1.4, 0.8], pupil: 0.6, gains: 30, brakes: 30, quick: 9 });
		world.climb(null);
	}
	// Sits up there, and looks around: at who is there, and at what lies below
	function* reign(w, seconds) {
		let at = null, looks = 0;
		for (let t = 0; t < seconds;) {
			if (t >= looks) {
				const what = Math.random();
				at = what < 0.45 ? [body.x + w * 3.4, 8.4, 14] : what < 0.75 ? [body.x + w * between(8, 14), 0.3, between(2, 7)] : [body.x + w * between(5, 9), between(3, 7), between(-1, 5)];
				looks = t + between(1.4, 3.4);
			}
			still = t > 2 ? still + 1 : 0;
			t += yield { speed: 0, yaw: facing(w, 0.26), front: facing(w, 0.4), held: t < 0.42 ? HELD.sink : HELD.sit, quick: t < 0.42 ? 7 : 5.4, turns: 3, look: at, glances: 8, still: true, pupil: 0.5, tailTurn: -w * smooth((t - 0.5) / 1.2) * 0.3, breath: 0.6, fussy: 0.24, twitch: Math.max(Math.sin(t * 1.3), 0) ** 6 * Math.sin(t * 7) * 0.8 };
		}
		still = 0;
	}

	// --- Something falls out of the tear. All four legs push it up, its back goes round and its fur stands on end. It
	// turns away in the air, and is off as soon as it lands.
	const SCARED = { ears: 1, fur: 1, pupil: 1, breath: 2.4 };
	function* fright(at) {
		const { up } = world, wants = at[0] < body.x ? 1 : -1, away = !up ? world.leaves(wants, true) : world.lands(wants) || !world.lands(-wants) ? wants : -wants, scared = SCARED;
		for (const leg of legs) if (leg.free) cat.place(leg, 0.05);
		yield* during(0.1, { speed: 0, yaw: facing(way()), held: { ...held, hip: Math.max(body.hip.x - 0.2, 0.7), top: Math.max(body.top.x - 0.2, 1.4) }, look: [...at, 0.3], glances: 26, quick: 18, fussy: 9, ...scared, fur: 0.4 });
		const jumps = 12.5, flies = (2 * jumps) / GRAVITY, PUSH = 0.07;
		cat.leap(0, 0, (0.06 - body.pitch) / (PUSH + flies * 0.4));
		body.air.ax = (away * (up ? 1 : 7)) / PUSH; body.air.ay = jumps / PUSH; body.air.pushes = PUSH;
		const lands = 2.0;
		for (let t = 0; t < 0.7;) {
			const u = clamp((t - PUSH) / flies, 0, 1);
			if (t > PUSH) for (const leg of legs) {
				leg.free ||= { quick: 24, to: [0, 0, 0], isAbove: true };
				const { chest, hips } = spot, base = leg.isFore ? chest : hips, c = Math.cos(leg.isFore ? body.front.x : body.yaw.x), s = Math.sin(leg.isFore ? body.front.x : body.yaw.x), along = leg.isFore ? 0.25 : 0.15, out = leg.side * 0.36;
				Object.assign(leg.free, { to: [base[0] + c * along - s * out, Math.max(base[1] - 1.75, 0.2 + cat.ground(base[0], base[2])), base[2] + s * along + c * out], rolls: leg.isFore ? 0.3 : 0.5, folds: 0.15 });
			}
			if (u > 0.4) body.air.turns = 0;
			t += yield { speed: 0, yaw: facing(away), front: facing(away), turns: 12, held: HELD.arch, look: t < 0.12 ? [...at, 0.3] : null, headUp: 0.1, bent: mix(0.2, 0.5, smooth(u * 2)), ...scared };
			if (u > 0.5 && body.y - body.rises.hip.x < lands) break;
		}
		cat.alight();
		legs.forEach((leg, k) => cat.place(leg, 0.03 + k * 0.012));
		yield* during(0.07, { speed: away * way() * 6, yaw: facing(away), turns: 14, held: { ...HELD.run, hip: 1.6, top: 1.9, round: 20 }, gains: 150, quick: 16, ...scared, fur: 0.9 });
		body.speed = Math.max(body.speed, 6);
		if (up) { // off it first, over the edge on that side
			const isOn = away === up.side, edge = isOn ? up.to : up.from, lands = isOn ? up.lands : up.x;
			for (let t = 0; t < 0.8 && (edge - body.x) * away > EDGES;) t += yield { speed: 22, yaw: facing(away), turns: 14, held: HELD.run, gains: 130, quick: 14, ...scared, fur: 0.9 };
			body.within = null;
			yield* jump(away, { fore: lands + away * 3.4, hind: lands + away * 1.7 }, scared);
			world.climb(null);
			world.leaves(away, true);
		}
		yield* bolt(away);
	}
	function* bolt(away) {
		for (let t = 0; ;) { const turns = steers(SEES * 1.6); t += yield { speed: RUNS - Math.abs(turns) * SWERVES, yaw: facing(away, turns), turns: 12, held: HELD.run, gains: 130, quick: 13, ears: 0.8, fur: Math.max(0.9 - t, 0.25), pupil: 1, breath: 2 }; }
	}

	// --- What it is up on is taken away, or starts to move. So it falls, with its legs under it, and is off. It comes back later.
	function* slip() {
		const w = way();
		world.climb(null);
		body.within = null;
		if (!body.air) cat.leap(clamp(body.speed, 0, 6) * w, 2);
		body.air.pushes = 0;
		for (let t = 0; t < 1.5;) {
			body.air.turns = clamp(-body.pitch * 8, -7, 7);
			for (const leg of legs) { leg.free ||= { to: [0, 0, 0] }; Object.assign(leg.free, { quick: 18, to: placeBy(w, leg, leg.isFore ? 0.4 : 0.05, -1.9, 0.32), isAbove: true, folds: 0.1, rolls: 0.3 }); }
			t += yield { speed: 0, yaw: facing(w), held: { ...HELD.run, tail: HELD.arch.tail }, look: [body.x + w * 4, 0.5, 2], bent: 0.25, headUp: -0.1, glances: 20, ...SCARED };
			if (body.air.vy < 0 && Math.min(spot.chest[1], spot.hips[1]) - cat.ground(body.x, body.z) < TAKES) break;
		}
		cat.alight(cat.ground(body.x, body.z));
		for (const leg of legs) { leg.free = null; cat.land(leg); }
		yield* during(0.16, { speed: 2, yaw: facing(w), held: { ...HELD.crouch, round: 16 }, quick: 15, look: [body.x + w * 4, 0.5, 2], ...SCARED });
		isOff = true;
		const away = world.leaves(w, false) || w;
		yield* bolt(away);
	}

	// --- There is nothing for it here, or something is in the way to all of that. So it walks off, and comes back from somewhere else.
	function* goOff(side) {
		name = "off";
		if (way() !== side) yield* turn(side);
		isOff = true;
		for (;;) { const turns = steers(); yield { speed: 11 - Math.abs(turns) * 5, yaw: facing(side, turns), held: HELD.go, look: [body.x + side * 5, 1.4, 0.6], pupil: 0.6, gains: 30, brakes: 40, quick: 10 }; }
	}

	// --- Among the things that lie there it does one thing after the other, and then it lies down for a while.
	function pick() {
		const likes = (kind) => (plays > 0 ? LIKES[kind] : Number(kind === "bed" || kind === "perch")), ideas = world.ideas(), all = Object.keys(LIKES).filter((kind) => likes(kind) && ideas.some((one) => one.kind === kind)), others = all.filter((kind) => kind !== last || kind === "ball"), kinds = others.length ? others : all;
		let left = Math.random() * kinds.reduce((sum, kind) => sum + likes(kind), 0);
		const wants = kinds.find((kind) => (left -= likes(kind)) <= 0), tires = (one) => one.way.cost * (1 + Math.random()); // it would rather have it near by
		return wants && ideas.filter(({ kind }) => kind === wants).map((one) => ({ one, much: tires(one) })).reduce((best, other) => (other.much < best.much ? other : best)).one;
	}
	// When there is nothing to play with it lies down, and when there is no place for that it plays on.
	const finds = () => pick() || ((plays = plays > 0 ? 0 : 2), pick());
	function* does(idea) {
		const { kind, side } = idea;
		name = last = kind;
		world.choose(idea);
		if (way() !== side) yield* turn(side);
		if (kind === "perch") { plays--; return yield* climb(side, idea); }
		if (kind === "bed") {
			if (!(yield* goTo(0.6, 0.5))) return;
			yield* knead(side, between(2, 3.4));
			yield* lie(side, lies);
			lies = Math.min(lies * LONGER, LONGEST);
			plays = Math.round(between(...PLAYS));
			return yield* stretch();
		}
		plays--;
		if (kind === "ball") return yield* game(Math.round(between(3, ROUNDS)));
		if (kind === "stroll") {
			yield* goTo(1, 0.55);
			return yield* watch(between(0.4, 1.2));
		}
		if (kind === "smell") {
			if (yield* goTo(2.8, 0.6, true)) yield* sniff(between(1.4, 2.6), 0.4);
			return yield* watch(between(0.2, 0.6));
		}
		if (kind === "cloth" && Math.random() < 0.6 && Math.abs(idea.x - body.x) > SPRINGS[1] + 1) { // something must be in there
			if (yield* goTo(between(...SPRINGS) - 0.4, 0.75)) { if (yield* lurk()) yield* pounce(); }
			return yield* watch(between(0.2, 0.5));
		}
		if (!(yield* goTo(PAW, 0.7))) return;
		yield* sniff(between(0.5, 1.1));
		for (let more = 1 + Math.floor(Math.random() * 2); more > 0 && world.toy() && far(world.toy()) < 3.2; more--) yield* tap(more < 2);
		if (kind === "cloth") yield* dig(side);
		yield* watch(between(0.2, 0.6));
	}
	// Plays with the ball, until it had enough of it, or someone takes it.
	function* game(much) {
		rounds = much;
		for (let tries = 0; rounds > 0 && tries < 6 && world.toy() && !world.toy().held; tries++) yield* play();
	}
	function* among() {
		const ball = world.toy(), isBall = Boolean(ball) && !ball.isPlace;
		if (ball?.held && !(yield* sit(between(4, 8), () => !world.toy()?.held))) return; // it watches what someone does with its toy
		if (isBall && (ball.held || (wasMoved && reachable(ball)))) { wasMoved = false; return yield* game(AGAIN); } // and then it wants its ball
		wasMoved = false;
		let idea = finds();
		const side = idea ? 0 : world.leaves(body.x > 0 ? 1 : -1);
		if (side) return yield* goOff(side);
		if (!idea) yield* sit(between(4, 8), () => (idea = finds()));
		if (idea) yield* does(idea);
	}

	// What comes next.
	function next() {
		if (world.isHeap()) return among();
		const ball = world.toy();
		if (!ball) return leave();
		if (rounds <= 0 || ball.held || (ball.rests && !reachable(ball))) return sit();
		return play();
	}
	function* play() {
		const isFar = Math.random() < 0.55;
		if (isFar) {
			const how = yield* goTo(between(...SPRINGS) - 0.4, between(0.85, 1));
			if (!how) return;
			if (how === "there") {
				if (yield* lurk()) { yield* pounce(); yield* watch(between(0.1, 0.35)); }
				return;
			}
		}
		else if (!(yield* goTo(PAW))) return;
		let more = 1 + Math.floor(Math.random() * 2);
		while (more-- > 0 && rounds > 0) {
			yield* tap(more < 1 && Math.random() < 0.5);
			const ball = world.toy();
			if (!ball || far(ball) > 3.2 || far(ball) < 1.1) break;
		}
		yield* watch(between(0.12, 0.4));
	}
	function* leave() { for (;;) yield { speed: 24, yaw: facing(way()), held: HELD.run, gains: 60 }; }

	function set(one, called) { name = called; act = one; }
	function blink(dt) {
		blinks -= dt;
		if (blinks < -0.9) blinks = between(2.5, 6);
		// slowly, when it sits and looks at someone, else in an instant
		const slow = still > 60 || sleepy > 0.2, t = -blinks;
		const shut = t < 0 ? 0 : slow ? smooth(t / 0.28) * (1 - smooth((t - 0.5) / 0.4)) : smooth(t / 0.06) * (1 - smooth((t - 0.09) / 0.1));
		// and its upper lids only hang when it gets sleepy, or it would look bored
		eases += (sleepy - eases) * (1 - Math.exp(-dt * (sleepy > 0.5 ? 9 : 1.6)));
		lids = mix(eases, 1, shut);
	}

	// Now and then it turns an ear to something, and back again.
	function listen(dt) {
		hears -= dt;
		if (hears > 0) return;
		const isTurned = ears[0] + ears[1] > 0;
		ears.fill(0);
		if (!isTurned) ears[Math.random() < 0.5 ? 0 : 1] = between(0.3, 0.75);
		hears = isTurned ? between(1.4, 5) : between(0.18, 0.8);
	}

	return {
		// It comes in at a run, from the side where its ball isn't. Where many things lie it knows what it wants there, and trots. Says if it does.
		comeIn() {
			const idea = world.isHeap() ? finds() : null, toy = world.toy();
			if (!idea && !toy) return false;
			const side = idea ? idea.side : toy.x - world.left > 4 ? 1 : -1, speed = idea ? 14 : 22; // from the left, as the year is on the right, unless the ball lies there
			if (idea) { set(does(idea), idea.kind); world.choose(idea); }
			cat.stand(side > 0 ? world.left - 4.6 : world.right + 4.6, facing(side), HELD.run, idea ? world.aside(side > 0 ? -Infinity : Infinity) : 0);
			Object.assign(body, { speed, gait: idea ? "walk" : "gallop", clocked: true });
			body.gallops.set(idea ? 0 : 1); body.moves.set(1);
			if (!idea) set(play(), "play");
			return true;
		},
		flee(at) { if (isGone) return; isGone = true; isOff = false; set(fright(at), "fright"); },
		think(dt) {
			blink(dt);
			listen(dt);
			stirs -= dt;
			let { value, done } = act.next(dt);
			for (let i = 0; done && i < 4; i++) { set(next(), "next"); ({ value, done } = act.next(dt)); }
			if (done || !value) value = { speed: 0, yaw: body.yaw.x, held };
			return cat.move(dt, { ...value, earTurn: ears });
		},
		// What it is up on isn't there any more
		slip() { if (!isGone && name !== "slip") set(slip(), "slip"); },
		// for the tests: it wants to lie down next, and one thing at a time
		tire() { plays = 0; },
		test(what) { set({ turn: () => turn(-way()), whirl: () => turn(-way(), true), tap, sit, pounce, fright: () => fright([body.x + 2, 6]) }[what](), what); },
		// Nothing goes on but its breath.
		isCalm: () => still > 200 && blinks > 0.4 && stirs <= 0 && ears[0] + ears[1] === 0 && hears > 0.3 && Math.abs(body.gazeYaw.v) + Math.abs(body.yaw.v) + Math.abs(body.top.v) < 0.02,
		stir(seconds) { slept += seconds; stirs = 1.5; blinks = Math.random() < 0.7 ? between(0.05, 0.4) : 3; flicks = Math.random() < 0.6 ? 1 : 0; hears = Math.random() < 0.5 ? between(0.1, 0.9) : 3; },
		lids: () => lids,
		look: () => ({ name, rounds, isGone: isGone || isOff, isOff, still }), // isOff: it walked off by itself
	};
}
