// What the cat does, and when. Each thing it does is told from beginning to end, and asks the body for a little at a
// time (cat-body.js). Lengths are in decimeters: x along the floor, y up, z towards who looks at it.
import { HELD, clamp, mix, smooth } from "./cat-body.js?v=4";

const HALF = Math.PI / 2;
const TURNED = 0.1; // it always faces a little towards who looks at it
const PAW = 2.45, SPRINGS = [4.6, 7.4], CLOSE = 3; // how far ahead of its middle it taps the ball best, from how far it pounces, and how near it can still do that
const BEHIND = 3.4; // how far behind it the ball is when it turns around. That takes it 2 back
const SEAT = 1.9; // the room it needs on both sides when it sits
const ROUNDS = 5, AGAIN = 3; // how often it plays with the ball, the first time and after someone moved it
const between = (low, high) => low + Math.random() * (high - low);

// world: ball() says where it is, tap() sends it off, and it goes from 0 to `right`. The cat comes from outside of `width`.
export function createMind(cat, world) {
	const { body, legs, spot } = cat;
	let act = null, rounds = ROUNDS, held = HELD.go, lids = 0, blinks = 2, isGone = false, wasMoved = false, still = 0, name = "", stirs = 0, flicks = 0, hears = 2, eases = 0;
	const ears = [0, 0]; // how far each is turned

	const way = () => (body.yaw.x > HALF ? -1 : 1);
	const facing = (side, more = 0) => (side > 0 ? TURNED + more : Math.PI - TURNED - more);
	const ballAt = (ball) => [ball.x, Math.max(ball.y - 0.1, 0.2), 0.35];
	const far = (ball, later = 0) => (clamp(ball.x + ball.vx * later, 0.4, world.right - 0.4) - body.x) * way();
	const quiet = (ball) => Math.hypot(ball.vx, ball.vy) < 3;
	const reachable = (ball) => ball.y < 1.5;
	// The paw on the side that can be seen.
	const near = () => legs[way() > 0 ? 3 : 2], other = () => legs[way() > 0 ? 2 : 3];

	function* during(seconds, want) {
		for (let t = 0; t < seconds;) t += yield typeof want === "function" ? want(t) : want;
	}

	// --- Goes after the ball, until that is this far ahead. It slows down in time, as it knows how fast it can stop.
	// Says "near" when the ball came to it, and is within reach of its paw before that.
	function* goTo(ahead, mood = 1) {
		for (let t = 0; t < 7;) {
			const ball = world.ball();
			if (!ball || ball.held) return false;
			const f = far(ball, clamp(Math.abs(ball.x - body.x) / 26, 0, 0.35)), left = f - ahead;
			// Behind it: it turns around, as soon as the ball is far enough away to be in front of it then. Until that it looks after
			// it, and when the ball lies still it goes on a little. From one that lies under it, it steps back.
			if (f < -0.4 && Math.abs(body.speed) < 9) {
				const w = way(), isAway = f < -BEHIND, goesOn = quiet(ball) && f < -1.2 && (w > 0 ? world.right - body.x : body.x) > SEAT;
				if (isAway || (quiet(ball) && f < -1.2 && !goesOn)) { yield* turn(-w, !quiet(ball)); continue; }
				t += yield { speed: goesOn ? 5 : quiet(ball) ? -5 : 0, yaw: facing(w), held: HELD.go, look: ballAt(ball), pupil: 0.6, gains: 40, brakes: 62, quick: 10, follows: !quiet(ball) };
				continue;
			}
			if (f > 1.4 && f < 3 && Math.abs(body.speed) < 7 && reachable(ball)) return "near";
			// A ball that lies still won't get any further away.
			if (left < 0.4 && (left > -0.4 || (f > CLOSE && quiet(ball))) && Math.abs(body.speed) < 3) return "there";
			const most = left > 7 ? 27 : left > 3 ? 19 : left > 1.3 ? 11 : 6, speed = left > 0 ? Math.min(most * mood, Math.sqrt(2 * 52 * left)) : f < 1.4 ? -5 : 0, low = clamp(1 - Math.abs(speed) / 14, 0, 1);
			held = speed > 13 ? HELD.run : low > 0.4 ? HELD.stalk : HELD.go;
			t += yield { speed, yaw: facing(way()), held, look: ballAt(ball), pupil: 0.6, gains: 90, brakes: 62, quick: 10, follows: !quiet(ball), breath: 0.9 };
		}
		return false;
	}

	// --- Turns around, towards who looks at it. Its head goes first, then its front paws walk around its hind legs, so that its
	// back bends, and its hips come last. A paw is put down where the body will be over it, and not where the body is.
	// When each leg is lifted and comes down, as parts of the turn: the front one on the inside, the other one, the hind one on the outside, and the other.
	const PACES = [[[0.02, 0.18], [0.32, 0.47], [0.6, 0.74]], [[0.16, 0.33], [0.46, 0.61], [0.74, 0.9]], [[0.25, 0.4], [0.58, 0.73]], [[0.42, 0.57], [0.77, 0.93]]];
	function* turn(side, isQuick = false) {
		const goal = facing(side), from = body.yaw.x, front = body.front.x, inside = Math.sign(goal - from), lasts = isQuick ? 0.74 : 1.2;
		const start = cat.bent(from, front).hips, end = cat.bent(goal, goal).hips, hips = [[body.x + start[0], body.z + start[1]], [body.x + start[0] + Math.cos(from) * 0.4, -end[1]]];
		const at = (u) => ({ yaw: mix(from, goal, smooth((u - 0.26) / 0.74)), front: mix(front, goal, smooth((u - 0.03) / 0.72)), hips: [0, 1].map((k) => mix(hips[0][k], hips[1][k], smooth(u))) });
		const belongs = (leg, u) => { const { yaw, front: ahead, hips: [x, z] } = at(u), [bx, bz] = cat.bent(yaw, ahead).hips; return cat.home(leg, x - bx, z - bz, 0, yaw, ahead); };
		const order = [[1, inside], [1, -inside], [0, -inside], [0, inside]].map(([isFore, s], k) => ({ leg: legs.find((leg) => Number(leg.isFore) === isFore && leg.side === s), paces: [...PACES[k]] }));
		for (let t = 0; t < lasts;) {
			const ball = world.ball(), u = t / lasts, deep = Math.sin(Math.PI * u);
			for (const { leg, paces } of order) {
				if (!paces.length || u < paces[0][0]) continue;
				const [[lifted, lands], next] = paces, over = next ? (lands + next[0]) / 2 : 1; // it stands there until then
				paces.shift();
				cat.lift(leg, (lands - lifted) * lasts, leg.isFore ? 0.42 : 0.3, belongs(leg, over), leg.isFore ? at(over).front : at(over).yaw);
			}
			t += yield {
				speed: 0, yaw: goal, at: at(Math.min(u, 1)), held: { ...HELD.stalk, hip: 1.96 - deep * 0.08, top: 2.08 - deep * 0.14, head: 2.24, round: 7 }, quick: 12,
				look: ball && [ball.x, ball.y, Math.max(spot.headAt[2], 0) + 0.35], follows: true, pupil: 0.6, roll: inside * deep * 0.1, tailTurn: -inside * deep * 0.2,
			};
		}
	}

	// --- Lies in wait: low, still but for the tip of its tail. Then it treads with its hind legs, to find a grip.
	function* lurk() {
		const waits = between(0.3, 0.8), treads = between(0.5, 0.85);
		let t = 0, next = 0, side = 0;
		while (t < waits + treads) {
			const ball = world.ball();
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
			const ball = world.ball();
			t += yield { speed: 0, yaw: facing(w), held: { ...HELD.crouch, hip: 1.5, top: 1.44, round: 13, head: 1.55 }, lean: -0.3, leans: 16, look: ball && ballAt(ball), still: true, pupil: 1, quick: 15, fussy: 9 };
		}
		const ball = world.ball();
		if (!ball) return;
		const flies = 0.3 + clamp((far(ball) - 5) * 0.02, -0.03, 0.05), goal = clamp(ball.x + ball.vx * (flies + PUSH) * 0.8, 0.5, world.right - 0.4), across = Math.max((goal - body.x) * w - 2.2, 1.2);
		const vx = (across / (flies + PUSH / 2)) * w, vy = (49 * flies * flies - 0.5) / flies + 0.4, fore = legs.slice(2), hind = legs.slice(0, 2);
		cat.leap(0, 0, 2.9);
		body.air.ax = vx / PUSH; body.air.ay = vy / PUSH; body.air.pushes = PUSH;
		const local = (leg, along, up, out) => { const { chest, hips } = spot, base = leg.isFore ? chest : hips; return [base[0] + w * along, base[1] + up, leg.side * w * out]; };
		for (let t = 0; t < flies + PUSH + 0.02;) {
			const u = clamp((t - PUSH) / flies, 0, 1), isOff = t > PUSH;
			for (const leg of fore) {
				leg.free ||= { quick: 26, to: [0, 0, 0] };
				if (u < 0.3) Object.assign(leg.free, { to: local(leg, 0.95, -0.72, 0.18), folds: 1.5, rolls: 0.9, quick: 26 });
				else Object.assign(leg.free, { to: [goal - w * 0.12, mix(1.15, 0.62, smooth((u - 0.45) / 0.55)), leg.side * w * 0.26], folds: -0.12, rolls: -0.15, quick: 30 });
			}
			if (isOff) for (const leg of hind) {
				leg.free ||= { quick: 20, to: [0, 0, 0] };
				if (u < 0.35) Object.assign(leg.free, { to: local(leg, -1.5, -1.15, 0.22), rolls: 1.1 });
				else Object.assign(leg.free, { to: local(leg, mix(-0.7, 0.25, smooth((u - 0.35) / 0.55)), -1.12, 0.24), rolls: 0.5, quick: 19 });
			}
			if (isOff && !body.air.turned) { body.air.turned = true; body.air.turns = -(0.42 + 0.3) / flies; }
			t += yield { speed: 0, yaw: facing(w), held: { ...HELD.run, tail: [10, 2, 2, 2, 2, 2, 2, 2, 2] }, look: ballAt(world.ball() || ball), follows: true, pupil: 1, bent: mix(isOff ? -0.12 : 0, 0.4, smooth(u)), headUp: -0.1, glances: 20 };
			if (isOff && body.air.vy < 0 && spot.chest[1] < 2.2) break; // its front legs take it up from here
		}
		cat.alight();
		const caught = world.ball(), isCaught = caught && Math.abs(caught.x - goal) < 0.8 && caught.y < 1.1;
		if (isCaught) world.hold();
		rounds--;
		for (const leg of fore) { leg.free.to = [goal - w * 0.1, isCaught ? 0.72 : 0.2, leg.side * w * 0.28]; leg.free.quick = 34; }
		hind.forEach((leg, k) => cat.place(leg, 0.1 + k * 0.03));
		const caughtAt = { ...HELD.stalk, hip: 1.82, top: 1.96, head: 2.05, round: 14, fore: 0.35, hind: 0.45 };
		yield* during(isCaught ? between(0.35, 0.8) : 0.16, () => ({ speed: 0, yaw: facing(w), held: caughtAt, look: ballAt(world.ball() || ball), follows: true, pupil: 0.9, quick: 17, brakes: 170, eager: 20 }));
		if (isCaught) yield* flick(w);
		else for (const leg of fore) if (leg.free) cat.place(leg, 0.14);
	}
	// Lets go of it with a flick of one paw, and off it goes again.
	function* flick(w) {
		const paw = near(), ball = world.ball();
		cat.place(other(), 0.16);
		if (!ball) return cat.place(paw, 0.16);
		const isTight = (w > 0 ? world.right - ball.x : ball.x) < 3.2, goes = isTight ? -w : w;
		yield* during(0.1, () => ({ speed: 0, yaw: facing(w), held: { ...HELD.stalk, hip: 1.8, top: 1.8 }, look: ballAt(ball), follows: true, pupil: 0.8, lean: -0.12 }));
		paw.free = { quick: 46, to: [ball.x + goes * 0.7, 0.35, paw.side * w * 0.2], folds: isTight ? 0.5 : -0.2, at: paw.free?.at };
		world.tap(goes * between(9, 16), between(3, 8));
		yield* during(0.12, () => ({ speed: 0, yaw: facing(w), held: { ...HELD.stalk, hip: 1.8, top: 1.8 }, look: ballAt(world.ball() || ball), follows: true, pupil: 0.8, lean: 0.1 }));
		cat.place(paw, 0.2);
	}

	// --- Taps the ball with one paw: lifts it with its elbow, waits a moment, and strikes from the shoulder. Its weight goes
	// back and to the other side for that. When the ball is in a corner it reaches over it, and pulls it out.
	function* tap(isQuick = false) {
		const w = way(), paw = near(), low = { ...HELD.stalk, hip: 1.9, top: 1.98, head: 2.06, round: 6 };
		const want = (more) => { const ball = world.ball(); return { speed: 0, yaw: facing(w), held: low, look: ball && ballAt(ball), follows: true, pupil: 0.85, roll: -paw.side * 0.07, sway: -paw.side * w * 0.07, quick: 11, fussy: 0.6, ...more }; };
		paw.free = { quick: 21, to: [...paw.points.at(-1)], folds: 1.1, rolls: 0.7 };
		const ready = () => { const ball = world.ball(), f = ball ? far(ball) : 2.4; paw.free.to = [body.x + w * clamp(f - 0.15, 2.1, 2.45), 1.02, paw.side * w * 0.2]; };
		for (let t = 0, waits = isQuick ? 0.13 : between(0.2, 0.55); t < waits;) { ready(); t += yield want({ lean: -0.14 }); }
		const ball = world.ball(), f = ball ? far(ball, 0.06) : 9;
		if (ball && f > 0.9 && f < 3.2 && reachable(ball) && !ball.held) {
			const isTight = (w > 0 ? world.right - ball.x : ball.x) < 2.6;
			rounds--;
			if (isTight) {
				Object.assign(paw.free, { quick: 36, to: [ball.x + w * 0.42, ball.y + 0.62, paw.side * w * 0.12], folds: -0.1, rolls: -0.1 });
				yield* during(0.12, want({ lean: 0.24, leans: 20 }));
				Object.assign(paw.free, { quick: 24, to: [ball.x - w * 0.9, 0.3, paw.side * w * 0.2], folds: 0.5, rolls: 0.4 });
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
		yield* during(seconds, () => { const ball = world.ball(); return { speed: 0, yaw: facing(way()), held: { ...HELD.stalk, hip: 1.95, top: 2.02, head: 2.25 }, look: ball && ballAt(ball), follows: true, pupil: 0.7, ears: 0 }; });
	}

	// --- Walks out from behind the edge of the panel, so that all of it can be seen where it sits.
	function* comeOut(w) {
		const left = () => (w > 0 ? SEAT - body.x : body.x + SEAT - world.right);
		for (let t = 0; t < 2 && left() > 0;) {
			const ball = world.ball();
			if (!ball) return;
			if (ball.held) wasMoved = true;
			t += yield { speed: Math.min(4.6, 1.6 + left() * 3), yaw: facing(w), held: HELD.go, look: ballAt(ball), follows: true, pupil: 0.6, gains: 16, brakes: 24, quick: 8 };
		}
	}

	// --- Sits down: its hind paws step under it, it lets its hips sink, and lays its tail around itself.
	function* sit() {
		const w = way();
		yield* comeOut(w);
		let t = 0, looks = between(2.2, 3.2), glance = 0;
		for (;;) {
			const ball = world.ball();
			if (!ball) return;
			if (ball.held) wasMoved = true;
			const f = (ball.x - body.x) * w, isPlay = wasMoved && !ball.held && reachable(ball);
			if (isPlay) { wasMoved = false; rounds = AGAIN; yield* rise(w); return; }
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
	}
	function* rise(w) {
		yield* during(0.45, () => { const ball = world.ball(); return { speed: 0, yaw: facing(w), held: HELD.stalk, quick: 8, look: ball && ballAt(ball), follows: true, pupil: 0.8 }; });
	}

	// --- Something falls out of the tear. All four legs push it up, its back goes round and its fur stands on end. It
	// turns away in the air, and is off as soon as it lands.
	function* fright(at) {
		const away = at[0] < body.x ? 1 : -1, scared = { ears: 1, fur: 1, pupil: 1, breath: 2.4 };
		for (const leg of legs) if (leg.free) cat.place(leg, 0.05);
		yield* during(0.1, { speed: 0, yaw: facing(way()), held: { ...held, hip: Math.max(body.hip.x - 0.2, 0.7), top: Math.max(body.top.x - 0.2, 1.4) }, look: [...at, 0.3], glances: 26, quick: 18, fussy: 9, ...scared, fur: 0.4 });
		const up = 12.5, flies = (2 * up) / 98, PUSH = 0.07;
		cat.leap(0, 0, (0.06 - body.pitch) / (PUSH + flies * 0.4));
		body.air.ax = (away * 7) / PUSH; body.air.ay = up / PUSH; body.air.pushes = PUSH;
		const lands = 2.0;
		for (let t = 0; t < 0.7;) {
			const u = clamp((t - PUSH) / flies, 0, 1);
			if (t > PUSH) for (const leg of legs) {
				leg.free ||= { quick: 24, to: [0, 0, 0] };
				const { chest, hips } = spot, base = leg.isFore ? chest : hips, c = Math.cos(leg.isFore ? body.front.x : body.yaw.x), s = Math.sin(leg.isFore ? body.front.x : body.yaw.x), along = leg.isFore ? 0.25 : 0.15, out = leg.side * 0.36;
				Object.assign(leg.free, { to: [base[0] + c * along - s * out, Math.max(base[1] - 1.75, 0.2), base[2] + s * along + c * out], rolls: leg.isFore ? 0.3 : 0.5, folds: 0.15 });
			}
			if (u > 0.4) body.air.turns = 0;
			t += yield { speed: 0, yaw: facing(away), front: facing(away), turns: 12, held: HELD.arch, look: t < 0.12 ? [...at, 0.3] : null, headUp: 0.1, bent: mix(0.2, 0.5, smooth(u * 2)), ...scared };
			if (u > 0.5 && body.y < lands) break;
		}
		cat.alight();
		legs.forEach((leg, k) => cat.place(leg, 0.03 + k * 0.012));
		yield* during(0.07, { speed: away * way() * 6, yaw: facing(away), turns: 14, held: { ...HELD.run, hip: 1.6, top: 1.9, round: 20 }, gains: 150, quick: 16, ...scared, fur: 0.9 });
		body.speed = Math.max(body.speed, 6);
		for (let t = 0; ;) t += yield { speed: 33, yaw: facing(away), turns: 12, held: HELD.run, gains: 130, quick: 13, ears: 0.8, fur: Math.max(0.9 - t, 0.25), pupil: 1, breath: 2 };
	}

	// What comes next.
	function next() {
		const ball = world.ball();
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
			const ball = world.ball();
			if (!ball || far(ball) > 3.2 || far(ball) < 1.1) break;
		}
		yield* watch(between(0.12, 0.4));
	}
	function* leave() { for (;;) yield { speed: 24, yaw: facing(way()), held: HELD.run, gains: 60 }; }

	function set(one, called) { act = one; name = called; }
	function blink(dt) {
		blinks -= dt;
		if (blinks < -0.9) blinks = between(2.5, 6);
		// slowly, when it sits and looks at someone, else in an instant
		const slow = still > 60, t = -blinks;
		const shut = t < 0 ? 0 : slow ? smooth(t / 0.28) * (1 - smooth((t - 0.5) / 0.4)) : smooth(t / 0.06) * (1 - smooth((t - 0.09) / 0.1));
		// and its upper lids hang a little then
		eases += ((still ? 0.15 : 0) - eases) * (1 - Math.exp(-dt * 1.6));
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
		// It comes in at a run, from this side.
		comeIn(side) {
			cat.stand(side > 0 ? -4.6 : world.width + 4.6, facing(side), HELD.run);
			Object.assign(body, { speed: 22, gait: "gallop", clocked: true });
			body.gallops.set(1); body.moves.set(1);
			set(play(), "play");
		},
		flee(at) { if (isGone) return; isGone = true; set(fright(at), "fright"); },
		think(dt) {
			blink(dt);
			listen(dt);
			stirs -= dt;
			let { value, done } = act.next(dt);
			for (let i = 0; done && i < 4; i++) { set(next(), "next"); ({ value, done } = act.next(dt)); }
			if (done || !value) value = { speed: 0, yaw: body.yaw.x, held };
			return cat.move(dt, { ...value, earTurn: ears });
		},
		// for the tests: one thing at a time
		test(what) { set({ turn: () => turn(-way()), whirl: () => turn(-way(), true), tap, sit, pounce, fright: () => fright([body.x + 2, 6]) }[what](), what); },
		// Nothing goes on but its breath.
		isCalm: () => still > 200 && blinks > 0.4 && stirs <= 0 && ears[0] + ears[1] === 0 && hears > 0.3 && Math.abs(body.gazeYaw.v) + Math.abs(body.yaw.v) + Math.abs(body.top.v) < 0.02,
		stir() { stirs = 1.5; blinks = Math.random() < 0.7 ? between(0.05, 0.4) : 3; flicks = Math.random() < 0.6 ? 1 : 0; hears = Math.random() < 0.5 ? between(0.1, 0.9) : 3; },
		lids: () => lids,
		look: () => ({ name, rounds, isGone, still }),
	};
}
