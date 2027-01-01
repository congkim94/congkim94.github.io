// The things that fall out of a tear, on a computer. They are in a room, in three dimensions: a physics engine (engine.js) lets them fall, roll, lean
// on each other and lie on top of each other, and they are drawn live (paint.js), as models (models.js). It does the same for the panel as things.js, which is
// what phones have, and takes its place.
// In meters (view.js) and seconds. What has to do with the panel is in px.
import { THINGS, MADE } from "../made.js?v=1";
import { cover } from "../dots.js?v=1";
import { CM, RISES, createFloor } from "../floor.js?v=6";
import { SLOWS, edge } from "../through.js?v=6";
import { anyWay, come, falling } from "./comes.js?v=1";
import { STEP, createEngine, loadEngine } from "./engine.js?v=1";
import { loadModel } from "./models.js?v=1";
import { createPaint } from "./paint.js?v=1";
import { about, axes, between, dot, mixed, plus, spun, then, turned } from "./space.js?v=1";
import { AHEAD, createView } from "./view.js?v=1";

const SMALLEST = 0.5, WIDE = 170; // things have at least that much of their size, and the floor is as many cm wide, where there is less room for it than that
const WAITS = 0.12, LEAVES = 0.55; // seconds until it comes, while its light already gets dim, and until what has to go is gone
const CARELESS = 0.55, ASIDE = 0.42; // how often something lands wherever it falls, and not where there is room for it. And m that it goes to one side for that, about
const UPRIGHT = 0.7, TILTS = 0.35; // how often it comes down the way that it stands or lies best, and how far from that it may be turned, radians
const CROWDED = 1.3; // so much of the floor they take in all, and then the ones that came first go
const LIFTED = 0.09, COMES = 12, THROWN = 7; // m that a thing in the hand is above what is under it, how soon it gets there, and m/s that it can be thrown with
const ROLLS = { ball: 1.1, roller: 1.3 }, TURNS = 0.5; // how soon what is round stops rolling, and the others turning, in parts per second
const PLAY = 0.42, BESIDE = 0.05; // how far back the cat plays (0 at the front, 1 at the wall), and how much nearer the ball is
const SETTLES = 0.25; // seconds that all have to lie still, before one that lies too high has to go
const LONGEST = 0.15; // seconds between two pictures. When it takes longer than that they get slower
const DOTS = 2, MOST = 3.2e6, FEWER = 0.8, SLOW = 1 / 38; // dots to a px, and in all. How many of them are left when the pictures take longer than that, seconds
const REACH = 9; // px around a thing that still count as on it, for a finger

const clamp = (x, low, high) => Math.min(Math.max(x, low), high), smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); }, some = (low, high) => low + (high - low) * Math.random();
const WARM = [1, 0.98, 0.95];

// The same as for createThings() in things.js. null when this computer can't do it.
export function createSolids({ panel, after: before, ledge, under, light, dark, glow, motionOk, signal }) {
	const canvas = Object.assign(document.createElement("canvas"), { className: "home-split__things" });
	canvas.setAttribute("aria-hidden", "true");
	const redraw = () => { hasMoved = true; if (view && !raf) draw(); }, paint = createPaint(canvas, { light, dark, back: () => { for (const { net } of Object.values(models)) net.parts = null; redraw(); } });
	if (!paint) return null;
	before.after(canvas);
	const floor = createFloor(), models = {};
	let loads = null, engine = null, view = null, room = null, things = [], row = THINGS.map((_, k) => k), hand = null, raf = 0, last = 0, left = 0, lamp = 0, waits = 0, plays = false, hasMoved = true, came = 0, sharp = 1, late = 0, isSharp = false;

	// --- What is there to fall. The ball comes first, and the rest one after the other, so that the page stays quick.
	const get = async (name) => { const model = await loadModel(name); models[name] = { model, net: { points: model.points, uv: model.uv, index: model.index, looks: model.looks, dots: model.dots, through: model.through, parts: null } }; };
	const load = () => (loads ||= Promise.all([loadEngine(), get("ball")]).then(() => {
		if (signal?.aborted) return;
		engine = createEngine();
		measure();
		rest();
	}));
	async function rest() { for (const name of new Set(THINGS.map(([one]) => one))) if (!signal?.aborted && !models[name] && name in SOLID) await get(name).catch(() => {}); } // without one of them it goes on just the same

	function measure() {
		const { clientWidth: width, clientHeight: height } = panel;
		if (!width || !height) return;
		const foot = panel.getBoundingClientRect(), inPanel = (element) => { const { left: x, top, right, bottom } = element.getBoundingClientRect(); return { left: x - foot.left, top: top - foot.top, right: right - foot.left, bottom: bottom - foot.top }; };
		size();
		const year = inPanel(ledge), corner = { left: year.left - 9, right: width + 200, top: year.top - 9 }, scale = Math.max(Math.min(1, width / (WIDE * CM)), SMALLEST), was = view;
		floor.measure({ width, height, scale, year: corner });
		view = createView({ width, height, px: 100 * CM * scale }, floor);
		room = { width, height, scale, top: inPanel(under).bottom + 14, corner };
		paint.aim(view, floor.near(1));
		if (engine) engine.build(view, [corner.left, corner.top]);
		// They stay where they are in the panel.
		if (was) for (const thing of things) {
			thing.at = [(thing.at[0] * (width / view.px)) / (was.width / was.px), thing.at[1], (thing.at[2] * view.deep) / was.deep];
			if (thing.body) { thing.body.setTranslation({ x: thing.at[0], y: thing.at[1] + 0.01, z: thing.at[2] }, true); thing.was = thing.at; }
		}
		wake();
		redraw();
	}
	function size() {
		const { clientWidth: width, clientHeight: height } = panel, dots = Math.min(window.devicePixelRatio || 1, DOTS, Math.sqrt(MOST / (width * height))) * sharp;
		cover(canvas, panel, dots);
	}

	// --- Where things are.
	const corners = ({ model, flip }) => (flip ? model.outline.map(([x, y, z]) => [-x, y, z]) : model.outline);
	const reaches = (thing) => corners(thing).map((one) => plus(thing.at, turned(thing.turn, one)));
	const top = (thing) => Math.min(...reaches(thing).map((one) => view.sees(one)[1]));
	const wide = ({ model: { size: [x, y, z] } }) => Math.hypot(...[x, y, z].sort((a, b) => b - a).slice(0, 2)) / 2.3; // about how far it reaches to its sides
	const rests = (thing) => !thing.door && Boolean(thing.body?.isSleeping()) && hand?.thing !== thing;
	const theBall = () => things.findLast((thing) => thing.name === "ball" && !thing.leaving);
	const zAt = (back) => -back * view.deep;

	// Where there is room for it, or wherever it falls. It comes from x, and back is as far back as it can go. It slides on a little from there.
	function goal(thing, x, back) {
		if (thing.name === "ball" && (plays || things.every((one) => one.name === "ball"))) return [clamp(x, -0.5, 0.5), 0, zAt(PLAY - BESIDE)];
		const isCareless = Math.random() < CARELESS, its = wide(thing);
		let best = null;
		for (let k = 0; k < 40; k++) {
			const z = Math.min(some(-0.95, -0.34) * view.deep, -its), half = (view.width / view.px / 2) * (view.depth([0, 0, z]) / view.depth([0, 0, 0])) - its, at = [clamp(x + (Math.random() + Math.random() - 1) * ASIDE * 2, -half, half), 0, Math.max(z, back)], [px, py] = view.sees([at[0] + its, 0, at[2] + its]);
			const cost = Math.abs(at[0] - x) * 0.6 + (px > room.corner.left && py > room.corner.top ? 1 : 0) + (isCareless ? 0 : things.reduce((sum, { at: [ox], at: [, , oz], ...other }) => sum + (other.leaving ? 0 : Math.max(its + wide(other) - Math.hypot(ox - at[0], oz - z), 0) * 3), 0));
			if (!best || cost < best.cost) best = { at, cost };
		}
		return best.at;
	}
	// How it is turned when it comes down: mostly the way that it stands or lies best.
	function lands({ name }) {
		if (Math.random() > UPRIGHT) return about(anyWay(), some(0, Math.PI));
		return then(about([0, 1, 0], MADE[name].lies ? some(0, Math.PI * 2) : some(-1.1, 1.1)), then(about(anyWay(), some(0, TILTS)), MADE[name].lies ? between([0, 0, 1], [0, 1, 0]) : [0, 0, 0, 1]));
	}

	// While it comes through a tear nothing else touches it. Then the physics engine has it.
	function emerge(thing) {
		const { door } = thing;
		if ((door.waits -= STEP) > 0) return;
		door.gone += STEP;
		thing.speed = falling(thing.speed, thing.air);
		thing.at = plus(thing.at, thing.speed, STEP);
		thing.turn = spun(thing.turn, thing.spin, STEP);
		if (door.gone < door.lasts) return;
		const { model, flip, name, jumps, air, at, turn, speed, spin } = thing, { kg, grips } = MADE[name];
		Object.assign(thing, { door: null, body: engine.add(thing, { model, flip, at, turned: turn, speed, spin, kg, grips, jumps, air, rolls: ROLLS[name] ?? TURNS }) });
		if (name === "ball" && plays) keepIn(thing);
	}
	// The ball only goes to the sides and up and down while the cat plays with it, or she would lose it.
	function keepIn({ body }) { body?.setEnabledTranslations(true, true, !plays, true); body?.setEnabledRotations(!plays, !plays, true, true); }

	function leave(thing) { if (!thing.leaving) thing.leaving = 0.001; }
	// When it gets crowded, the ones that came first go. And so does one that lies so high that it would be in front of the words.
	function makeRoom(thing) {
		const takes = (one) => Math.PI * (wide(one) * 0.8) ** 2, others = things.filter((one) => one !== thing && !one.leaving), most = (view.width / view.px) * view.deep * 1.1 * CROWDED;
		let all = takes(thing) + others.reduce((sum, one) => sum + takes(one), 0);
		for (const one of others) {
			if (all < most) break;
			if (plays && one === theBall()) continue;
			all -= takes(one);
			leave(one);
		}
	}

	// --- The hand. What it holds is where the pointer is, in front of what can be seen there: over the floor, along the wall, and on top of other things.
	function carry() {
		const { hold, thing, to } = hand, way = view.way(to), held = plus(thing.at, turned(thing.turn, hold.anchor)), all = reaches(thing).map((one) => plus(one, held, -1));
		const below = Math.max(...all.map((one) => -one[1])), behind = Math.max(...all.map((one) => -one[2])), ahead = Math.max(...all.map((one) => dot(one, AHEAD))), hit = engine.first(view.eye, way, thing.body);
		const far = Math.min((view.deep - behind + view.eye[2]) / -way[2], way[1] < 0 ? (view.eye[1] - below - LIFTED) / -way[1] : Infinity, hit ? hit.far - ahead - 0.01 : Infinity);
		hand.far += (Math.max(far, 1) - hand.far) * (1 - Math.exp(-COMES * STEP));
		engine.pull(hold, plus(view.eye, way, hand.far));
	}

	// --- Time goes by.
	function step() {
		for (const thing of things) {
			thing.age += STEP;
			if (thing.leaving) thing.leaving += STEP / LEAVES;
			Object.assign(thing, { was: thing.at, wasTurned: thing.turn });
			if (thing.door) emerge(thing);
		}
		if (hand) carry();
		engine.step();
		for (const thing of things) if (thing.body && !thing.body.isSleeping()) ({ at: thing.at, turn: thing.turn } = engine.where(thing.body));
		if (things.some((thing) => thing.leaving >= 1)) {
			for (const thing of things) if (thing.leaving >= 1) { if (hand?.thing === thing) hand = null; if (thing.body) engine.remove(thing.body); }
			things = things.filter((thing) => !(thing.leaving >= 1));
		}
		waits = things.every((thing) => rests(thing) && !thing.leaving) ? waits - STEP : SETTLES;
		if (waits <= 0) { const high = things.filter((thing) => top(thing) < room.top); if (high.length) leave(high.reduce((one, other) => (top(other) < top(one) ? other : one))); }
	}
	const shines = () => (motionOk ? glow() : { much: 0, x: 0, y: 0 }); // the light of the tears, which goes again by itself
	const isStill = () => lamp === (things.length ? 1 : 0) && !shines().much && !hand && things.every((thing) => rests(thing) && !thing.leaving) && waits <= 0;

	// part: how much of the next step is over already
	function draw(part = 1) {
		if (paint.isLost() || !view) return;
		const { width } = view, shine = shines(), spots = [[width / 2, floor.line(0.45), width * 0.78, floor.rise() * 1.15, WARM, 0.075 * lamp, 2.2]];
		if (shine.much > 0) { // the light that falls on the floor out of a tear: from how high up, the wider and the weaker
			const at = floor.line(0.5), high = Math.max(at - shine.y, 0), far = 90 + high * 0.66;
			spots.push([shine.x, at, far, far * 0.4, WARM, shine.much * clamp(210 / (high + 130), 0.35, 1) * 0.23, 2]);
		}
		const all = things.filter(({ door }) => !(door?.waits > 0)).map((thing) => {
			const { name, model, flip, door, leaving, age, was, at, wasTurned, turn } = thing, now = was ? plus(was, plus(at, was, -1), part) : at, how = axes(was ? mixed(wasTurned, turn, part) : turn), much = leaving ? 1 - smooth(leaving) : 1;
			if (flip) for (const k of [0, 1, 2]) how[k] *= -1;
			return {
				net: models[name].net, turn: how, place: [...how.map((one) => one * model.reach), ...now], much, shade: much * (door ? clamp(door.gone / door.lasts, 0, 1) : 1), gives: [model.key, model.key * model.rim],
				lit: 0.08 * (1 - smooth(age / 0.7)), far: 0.2 * clamp(-now[2] / view.deep, 0, 1), door: door && edge(door), away: view.depth(now), isOver: false,
			};
		}).sort((a, b) => b.away - a.away);
		paint.draw({ view, some: all, hasMoved, spots, glow: shine.much > 0.01 ? [...view.onWall([shine.x, shine.y], -view.deep + 0.1), shine.much * 1.5] : [0, 0, 0, 0] });
		hasMoved = false;
	}
	function tick(now) {
		const passed = (now - last) / 1000;
		left += Math.min(passed, LONGEST);
		last = now;
		for (; left >= STEP; left -= STEP) { step(); lamp = clamp(lamp + ((things.length ? 1 : -1) * STEP) / 0.8, 0, 1); hasMoved = true; }
		draw(left / STEP);
		// A computer that can't keep up gets fewer dots.
		late = passed > SLOW ? late + passed : Math.max(late - passed * 0.7, 0);
		if (late > 1 && sharp > 0.5 && !isSharp) { sharp *= FEWER; late = 0; size(); redraw(); }
		raf = isStill() ? 0 : requestAnimationFrame(tick);
		if (!raf) { hasMoved = true; draw(); }
	}
	function wake() {
		if (!engine || !view || (!things.length && !shines().much)) return;
		if (!motionOk && !hand) { // they are there at once, and lie still
			lamp = things.length ? 1 : 0;
			for (let i = 0; i < 8 / STEP && !isStill(); i++) step();
			return redraw();
		}
		if (raf || document.hidden) return;
		last = performance.now();
		left = late = 0;
		raf = requestAnimationFrame(tick);
	}
	const resized = new ResizeObserver(measure);
	resized.observe(panel);
	document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); raf = 0; wake(); }, { signal });
	function end() { cancelAnimationFrame(raf); raf = 0; resized.disconnect(); paint.end(); engine?.end(); engine = null; canvas.remove(); }
	signal?.addEventListener("abort", end);
	measure();

	return {
		load, end,
		canvas,
		// Lets the next one out of a tear, or the first after it that gets through. door: see pull.js. way: how fast the hand goes there, px/s. Says if one came.
		drop(door, way = [0, 0]) {
			if (!engine) return false;
			for (const which of row) {
				const [name, , jumps, flip = false, air = 0] = THINGS[which], model = models[name]?.model;
				if (!model) continue; // it isn't there yet
				const thing = { which, name, flip, jumps, air: air + SLOWS, model, at: [0, 0, 0], turn: [0, 0, 0, 1], was: null, wasTurned: null, speed: [0, 0, 0], spin: [0, 0, 0], age: 0, leaving: 0, door: null, body: null, came: 0 };
				const how = come({ outline: corners(thing), size: model.size, air: thing.air, lands: () => lands(thing), isRound: name === "ball" }, { door, hand: way, view, goal: (x, back) => goal(thing, x, back) });
				if (how === null) continue;
				if (!how) return false; // it waits until there is room next to the one before
				// There is one of each. When it is still there from before, it goes, and comes out again.
				for (const other of things) if (other.which === which) leave(other);
				row = [...row.filter((one) => one !== which), which];
				const { door: tear, from, speed, turn, spin, passes } = how;
				Object.assign(thing, { at: from, speed, turn, spin, door: { ...tear, waits: WAITS, gone: 0, lasts: passes }, came: (came += 1) });
				makeRoom(thing);
				tear.opens(WAITS + passes);
				things.push(thing);
				wake();
				return true;
			}
			return false;
		},
		// Is there a thing at this point? The one in front counts.
		find(at, near = 0) {
			if (!engine) return null;
			for (const [x, y] of near ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]]) {
				const way = view.way([at[0] + x * near, at[1] + y * near]), hit = engine.first(view.eye, way);
				if (hit && !hit.owner.leaving) return { thing: hit.owner, far: hit.far, place: plus(view.eye, way, hit.far) };
			}
			return null;
		},
		// Takes the thing at this point into the hand. False when there is none.
		take(at, isFinger = false) {
			const found = this.find(at) || (isFinger ? this.find(at, REACH) : null);
			if (!found) return false;
			const { thing, far, place } = found;
			hand = { thing, hold: engine.hold(thing.body, place, view.eye), far, to: at };
			wake();
			return true;
		},
		carry(to) { if (hand) { hand.to = to; wake(); } },
		letGo() {
			if (!hand) return;
			const { thing: { body } } = hand, { x, y, z } = body.linvel(), part = Math.min(THROWN / (Math.hypot(x, y, z) || 1), 1);
			body.setLinvel({ x: x * part, y: y * part, z: z * part }, true);
			hand = null;
			cancelAnimationFrame(raf);
			raf = 0;
			wake();
		},
		// For the cat: where the ball is, and a tap that sends it this fast, px/s.
		room: () => room,
		floor: () => ({ y: floor.line(PLAY), near: floor.near(PLAY) }), // where they play
		keep(isOn) { plays = isOn; const ball = theBall(); if (ball) keepIn(ball); }, // the ball stays there while she is here
		isStill: () => !raf,
		ball() {
			const ball = theBall();
			if (!ball) return null;
			const [x, , big] = view.sees(ball.at), { x: vx, y: vy } = ball.body ? ball.body.linvel() : { x: 0, y: 0 }, high = big * RISES;
			return { x, y: floor.line(PLAY) - ball.at[1] * high, high: ball.at[1] * high, vx: vx * big, vy: -vy * high, rests: rests(ball), held: hand?.thing === ball };
		},
		tap(vx, vy) {
			const ball = theBall();
			if (!ball?.body || !motionOk) return;
			const big = view.sees(ball.at)[2];
			ball.body.setLinvel({ x: vx / big, y: -vy / big / RISES, z: 0 }, true);
			ball.body.setAngvel({ x: 0, y: 0, z: -vx / big / (ball.model.size[0] / 2) }, true);
			wake();
		},
		wake, // when a tear opens
		// for the tests: what follows
		clear() { for (const { body } of things) if (body) engine.remove(body); things = []; },
		fall(at, way) { return this.drop((wide, middle, isOther) => ({ at, n: [0, isOther ? -1 : 1], along: [1, 0], rim: () => [[at[0] - wide, at[1]], [at[0] + wide, at[1]]], opens() {} }), way); }, // out of nowhere
		next(name) { const which = THINGS.findIndex(([one], k) => one === name && row.includes(k)); row = [which, ...row.filter((one) => one !== which)]; },
		has: () => Object.keys(models),
		keepSharp() { isSharp = true; sharp = 1; size(); redraw(); }, // however slow it is
		pass(seconds) { cancelAnimationFrame(raf); raf = 0; lamp = things.length ? 1 : 0; let gone = 0; for (; gone < seconds && !isStill(); gone += STEP) step(); redraw(); return gone; },
		look: () => ({ room, view, resting: !raf, sharp, things: things.map((thing) => { const all = reaches(thing).map((one) => view.sees(one)), ends = (k, which) => which(...all.map((one) => one[k])); return { which: thing.which, name: thing.name, at: thing.at, turn: thing.turn, speed: thing.body ? Object.values(thing.body.linvel()) : thing.speed, rests: rests(thing), isComing: Boolean(thing.door), leaving: thing.leaving, left: ends(0, Math.min), right: ends(0, Math.max), top: ends(1, Math.min), bottom: ends(1, Math.max), low: Math.min(...reaches(thing).map((one) => one[1])) }; }) }),
	};
}
const SOLID = Object.fromEntries(Object.entries(MADE).filter(([name]) => !["bike", "pants", "bomber", "blazer", "shirt"].includes(name))); // what there are models of
