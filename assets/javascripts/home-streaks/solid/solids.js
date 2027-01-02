// The things that fall out of a tear, as solid things. They are in a room, in three dimensions: a physics engine (engine.js) lets them fall, roll, lean
// on each other and lie on top of each other, and clothes fall over them (garments.js). They are drawn live (paint.js). It does the same for the panel
// as things.js, which has pictures of them for a computer or a phone that can't do this.
// In meters (view.js) and seconds. What has to do with the panel is in px.
import { HEAVY, MADE, THINGS } from "../made.js?v=3";
import { cover } from "../dots.js?v=2";
import { CM, createFloor } from "../floor.js?v=7";
import { SLOWS, edge } from "../through.js?v=7";
import { IN, above, isSame, kindOf, stop } from "./beds.js?v=2";
import { anyWay, come, falling } from "./comes.js?v=7";
import { FALLS, STEP, createEngine, loadEngine } from "./engine.js?v=6";
import { createGarments } from "./garments.js?v=13";
import { loadModel, shape } from "./models.js?v=7";
import { createPaint } from "./paint.js?v=10";
import { about, axes, between, cross, dot, mixed, plus, spun, after, times, turned } from "./space.js?v=1";
import { AHEAD, createView } from "./view.js?v=2";

const WIDE = 170, TALLEST = Math.max(...THINGS.filter(([name]) => !MADE[name].lies).map(([, long]) => long)) / 100; // the floor is as many cm wide, where there is less room for it than that, and things are smaller. And how high the tallest of them stands, m
// How small things can be. How many dots there are to a px: at most, at least, and when it is tried whether that is quick enough. In how many ms a picture has to be drawn then, and how often it can try.
// longest: seconds between two pictures. When it takes longer than that they get slower. fewest: and it never has fewer dots than that, in parts of what it was quick enough for.
const COMPUTER = { smallest: 0.5, dots: 2, least: 0.8, tried: 0.8, enough: 28, tries: 5, longest: 0.15, fewest: 0 }, PHONE = { smallest: 0.42, dots: 3, least: 1.2, tried: 1.5, enough: 24, tries: 6, longest: 0.1, fewest: 0.6 };
const LARGE = 0.8; // of their size. On a phone where things are smaller than that, pictures in half the size are fine enough for them: that is a third to load, and a fourth of the memory
const GOOD = 14, SOONEST = 10.5; // ms. A phone that needs less than that for it gets more dots, also while things move. And it never draws sooner than that after the picture before, as some would do it 120 times a second
const WAITS = 0.12; // seconds until it comes, while its light already gets dim
const CARELESS = 0.55, ASIDE = 0.42; // how often something lands wherever it falls, and not where there is room for it. And m that it goes to one side for that, about
const UPRIGHT = 0.7, TILTS = 0.35; // how often it comes down the way that it stands or lies best, and how far from that it may be turned, radians
const LIFTED = 0.09, COMES = 12, THROWN = 7; // m that a thing in the hand is above what is under it, how soon it gets there, and m/s that it can be thrown with
const ROLLS = { ball: 1.1, roller: 1.3 }, TURNS = 0.5, SLOWLY = 1.2, STOPS = 9; // how soon what is round stops rolling, and the others turning, in parts per second. And below so many radians per second it stops that soon
const TIPPED = 0.6, FLOPS = [160, 6], LIMP = 12, TIPS = [0.4, 0.9]; // what is soft falls over when it leans further than that, as a sine. How soon, radians/s², and how fast, radians/s, and how soon it stops rolling, per second. And for how many seconds it tries that to one side, and until it gives up
const HANGS = 0.42, PAST = 0.15; // m that clothes in the hand are above the floor, and that they can reach past the wall at the back, as nobody sees that
const PLAY = 0.37; // how far back the ball comes down that the cat is going to play with (0 at the front, 1 at the wall)
const TOYS = ["ball", "cap", "manta", "passport", "sony"], WEAKER = 0.35, LOW = 0.18; // what is light enough for her to play with, how much slower than a ball the others get, and how high it can lie, m
const SQUARE = 0.05, HIGHER = 2; // m: how large the squares are in which she knows the floor, and from how high up it is looked at for that
const BEARS = 1, STEADY = 0.1, THIN = 0.03, DOWN = [0, -1, 0]; // kg: what is that heavy bears her, when it is no faster than that, m/s. And what lies on it may be that thick, m
const STANDS = 0.1, BESIDE = 0.6, TALL = 0.16; // m: what is that high stands there, and she can smell at it. How far she reaches to both sides at most, and what is higher than that she can't reach over
const SOLE = 0.08; // m: what reaches no higher than that over where she has jumped up, and lies under her there, is what she sits on
const PUSHES = 0.05, MANY = 1; // m/s. What is slower than that doesn't move clothes that lie there. And how many clothes can move at the same time without less work on each. On a phone that is only the one in the hand
const RARELY = 4; // steps. A phone works out its clothes once for each picture, when it is too slow to do that more often, but no less often than that. So it doesn't fall further and further behind
const BEATS = 12, GOT = 0.004, GIVESUP = 0.4; // steps: how often it is looked who lies on whom, and how high the clothes are that still move. And m that something that lies on them can be off before it is moved. And seconds that something tries to get out of them, before it is under them
const CALM = 0.02, TREMBLES = [[0.006, 0.8], [0.02, 2.4]]; // m/s: what is slower than that wasn't pushed. And m and seconds: what hasn't got further than that for so long lies still. A shoe may rock on soft clothes for ever, and that goes further
const DROPS = 0.3, CLEAR = 0.02; // m/s and m: what falls that fast, so high over clothes that have come down, but still move, comes down on them
const MOST = 3.2e6, FEWER = 0.8, SLOW = 1 / 38; // dots in all. And how many of them are left when the pictures take longer than that, seconds
const REACH = 14, AROUND = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]); // px around a thing that still count as on it, for a finger, and where it is looked for there

const clamp = (x, low, high) => Math.min(Math.max(x, low), high), smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); }, some = (low, high) => low + (high - low) * Math.random();
const WARM = [1, 0.98, 0.95], list = ({ x, y, z }) => [x, y, z];
const YELLOW = [177, 196, 45, 255]; // a ball in the middle of the room
const SEEN = { shade: 1, gives: [1, 1], lit: 0, far: 0, away: 3, came: 0, place: null, turn: null }, DOOR = edge({ n: [0, 1], at: [0, 0], rim: () => [[-1, 0], [1, 0]] }); // what paint.js wants to know of each

// The same as for createThings() in things.js. isPhone: a phone or a tablet. null when this one can't do it.
export function createSolids({ panel, after: before, ledge, under, light, dark, glow, motionOk, signal, isPhone = false }) {
	const canvas = Object.assign(document.createElement("canvas"), { className: "home-split__things" });
	canvas.setAttribute("aria-hidden", "true");
	const redraw = () => { hasMoved = true; if (view && !raf) draw(); }, paint = createPaint(canvas, { light, dark, back: again });
	if (!paint) return null;
	before.after(canvas);
	const floor = createFloor(), models = {}, garments = createGarments({ isFine: !isPhone }), its = isPhone ? PHONE : COMPUTER;
	let loads = null, engine = null, view = null, room = null, walls = [], corner = null, things = [], row = THINGS.map((_, k) => k), hand = null, raf = 0, last = 0, left = 0, lamp = 0, hasMoved = true, came = 0, best = 1, sharp = 1, dots = 0, late = 0, isSharp = false, beats = 0, taken = 1, isLaid = false, toy = null, cat = null, stirs = 0; // toy: what the cat plays with, and how far to the front that stays. cat: what has to be drawn in front of her. stirs: goes up when something else than her toy moves

	// --- What is there to fall. The ball comes first, and the rest one after the other, so that the page stays quick.
	async function get(name) {
		const isCloth = garments.isCloth(name), isSmall = isPhone && Boolean(room) && room.scale < LARGE, { picture, points, uv, index, through, ...model } = isCloth ? { picture: await garments.load(name, isSmall) } : await loadModel(name, isSmall);
		if (signal?.aborted) return;
		paint.looks({ name, picture, many: isCloth ? 2 : 4, isSmall });
		picture.close(); // the graphics chip has it now
		if (isCloth) return;
		models[name] = { model, net: { name, points, uv, index, through, parts: null } };
		if (THINGS.some(([one, , , flip]) => one === name && flip)) model.parts(true); // the other one of a pair, or that would be worked out when it touches some cloth
	}
	// The graphics were away for a while, and have forgotten all of it.
	async function again() {
		for (const { net } of Object.values(models)) net.parts = null;
		for (const { garment } of things) if (garment) garment.net.parts = null;
		const seen = things.map(({ name }) => name);
		for (const name of new Set([...seen, ...has()])) { // first what is there
			await get(name).catch(() => {});
			for (const thing of things) if (thing.name === name && models[name]) thing.model = models[name].model;
			if (seen.includes(name)) redraw();
		}
	}
	const has = () => [...Object.keys(models), ...THINGS.map(([name]) => name).filter(garments.has)];
	// It fails when this computer, or phone, can't do it. A phone only loads the engine when it is quick enough.
	const load = () => (loads ||= Promise.all([get("ball"), paint.load(), !isPhone && loadEngine()]).then(async () => {
		if (signal?.aborted) return;
		measure();
		if (view && (!isQuick() || (isPhone && !isRight()))) throw new Error("too slow, or not right");
		await loadEngine();
		if (signal?.aborted) return;
		engine = createEngine(isPhone);
		measure();
		rest();
	}));
	async function rest() {
		let isFirst = true;
		for (const name of new Set(THINGS.map(([one]) => one))) {
			if (signal?.aborted) return;
			if (has().includes(name)) continue;
			await get(name).catch(() => {}); // without one of them it goes on just the same
			if (signal?.aborted || !isFirst || !view || !garments.has(name)) continue;
			isFirst = false;
			const { net } = garments.make(name);
			rehearse([{ ...SEEN, net }]);
			paint.forget(net);
		}
	}

	function measure() {
		const { clientWidth: width, clientHeight: height } = panel;
		if (!width || !height) return;
		const foot = panel.getBoundingClientRect(), inPanel = (element) => { const { left: x, top, right, bottom } = element.getBoundingClientRect(); return { left: x - foot.left, top: top - foot.top, right: right - foot.left, bottom: bottom - foot.top }; };
		dots = 0;
		const year = inPanel(ledge), box = { left: year.left - 9, right: width + 200, top: year.top - 9 }, was = view, top = under.offsetTop + under.offsetHeight + 14; // the words may still be on their way in, so this is where they end when they are there
		const look = (scale) => { floor.measure({ width, height, scale, year: box }); view = createView({ width, height, px: 100 * CM * scale }, floor); return scale; };
		// As large as there is room for: the floor is wide enough, and the tallest that stands at the wall is under the words.
		const most = look(Math.min(1, width / (WIDE * CM))), front = floor.line(0), high = view.sees([0, TALLEST, -view.deep])[1], scale = look(Math.max(most * Math.min((front - top) / (front - high), 1), its.smallest));
		room = { width, height, scale, top, corner: box, reach: { half: width / view.px / 2, deep: view.deep } }; // the last one: how far the floor goes to both sides, and back
		paint.aim(view, floor.near(1));
		// Cloth stays on this side of them, each as the way inside and how far along that. The year has the corner.
		walls = [[[0, 0], [0, height]], [[width, 0], [width, height]], [[0, height], [width, height]]].map(([one, other]) => { const inside = view.side(one, other); return [...inside, dot(inside, view.eye)]; }).concat([[0, 0, 1, -view.deep - PAST]]);
		const ends = view.corner([box.left, box.top]), middle = times(ends.reduce((sum, one) => plus(sum, one), [0, 0, 0]), 1 / ends.length), part = shape(ends.map((one) => plus(one, middle, -1)));
		corner = { which: -1, at: middle, turned: axes([0, 0, 0, 1]), spin: [0, 0, 0], reach: part.far * 1.2, parts: [part] };
		engine?.build(view, ends);
		// They stay where they are in the panel.
		if (was) for (const thing of things) {
			const at = [(thing.at[0] * (width / view.px)) / (was.width / was.px), thing.at[1], (thing.at[2] * view.deep) / was.deep];
			thing.garment?.shift(at[0] - thing.at[0], at[2] - thing.at[2]);
			thing.body?.setTranslation({ x: at[0], y: at[1] + 0.01, z: at[2] }, true);
			Object.assign(thing, { at, was: at });
		}
		for (const thing of clothes()) if (thing.bed) lay(thing);
		wake();
		redraw();
	}
	// What can't keep up gets fewer dots as long as something moves. What lies still has all of them.
	const finest = () => Math.min(window.devicePixelRatio || 1, its.dots, Math.sqrt(MOST / (panel.clientWidth * panel.clientHeight)));
	function fit(part = raf ? sharp : 1) {
		const all = finest(), wants = Math.max(all * part, Math.min(its.least, all));
		if (wants === dots) return;
		dots = wants;
		cover(canvas, panel, dots);
		hasMoved = true; // it is empty now
	}

	// Draws something that isn't there, and then again what is, so that nobody sees it. So the chip has done all of it before when it counts. Gives how long it took at best, ms. enough: when it gets there it is done
	function rehearse(some, times = 1, enough = 0) {
		let least = Infinity;
		for (let k = 0; k < times && least > enough; k++) {
			const began = performance.now();
			for (const door of [null, DOOR]) paint.draw({ view, some: some.map((one) => ({ ...one, door })), hasMoved: !door, isHalf: isPhone && k > 0, spots: [], glow: [0, 0, 0, 0] });
			paint.finish();
			least = Math.min(least, performance.now() - began);
		}
		hasMoved = true;
		draw();
		return least;
	}
	// Can it draw a heap in time? It tries that with a large ball for each thing, in few dots. And how many more of them can a phone have? That is as quick as it gets, and then it gets warm, so it needs some time to spare.
	function isQuick() {
		const { model, net } = models.ball, turn = axes([0, 0, 0, 1]), some = THINGS.map((_, k) => ({ ...SEEN, net, turn, place: [...turn.map((one) => one * model.reach * 3), ((k % 5) - 2) * 0.2, 0.1, -0.3 - Math.floor(k / 5) * 0.2] }));
		fit(its.tried / finest());
		const least = rehearse(some, its.tries, isPhone ? 0 : its.enough);
		if (isPhone) best = sharp = clamp((its.tried * Math.sqrt(GOOD / least)) / finest(), 0, 1);
		return least < its.enough;
	}
	// Does it draw what it is told to? There are more chips in phones than anyone can try. A large ball has to be yellow then, and next to it there is nothing.
	function isRight() {
		const { model, net } = models.ball, at = [0, 0.3, -0.3], [x, y, big] = view.sees(at), turn = axes([0, 0, 0, 1]), size = model.reach * 3;
		const seen = (x) => { const all = paint.finish(x / view.width, y / view.height, 16); return [0, 1, 2, 3].map((k) => all.reduce((sum, one, n) => (n % 4 === k ? sum + one : sum), 0) / 256); };
		paint.draw({ view, some: [{ ...SEEN, net, turn, place: [...turn.map((one) => one * size), ...at] }], hasMoved: true, spots: [], glow: [0, 0, 0, 0] });
		const isThere = seen(x).every((one, k) => Math.abs(one - YELLOW[k]) < 40) && seen(x + size * big * 2).every((one) => one < 20);
		draw();
		return isThere;
	}

	// --- Where things are.
	const corners = ({ model, flip }) => (flip ? model.outline.map(([x, y, z]) => [-x, y, z]) : model.outline);
	const reaches = (thing) => thing.garment?.corners() || corners(thing).map((one) => plus(thing.at, turned(thing.turn, one)));
	const wide = ({ model, garment }) => (garment ? 0.4 : Math.hypot(...[...model.size].sort((a, b) => b - a).slice(0, 2)) / 2.3); // about how far it reaches to its sides
	const rests = (thing) => !thing.door && hand?.thing !== thing && (thing.garment ? thing.garment.rests : thing.body.isSleeping());
	const solids = () => things.filter(({ body }) => body), clothes = () => things.filter(({ garment }) => garment), moving = () => clothes().filter(({ garment }) => garment.isLive() && !garment.rests);
	const zAt = (back) => -back * view.deep;

	// Where there is room for it, or wherever it falls. It comes from x, and back is as far back as it can go. It slides on a little from there.
	function goal(thing, x, back) {
		if (isPlaying(thing)) return [clamp(x, -0.5, 0.5), 0, zAt(PLAY)];
		if (thing.garment) { // all of it has to come down in the panel
			const feet = thing.garment.feet(), ends = (k, way) => Math.max(...feet.map((one) => one[k] * way + one[2])), z = clamp(Math.max(some(-0.85, -0.45) * view.deep, back), ends(1, -1) - view.deep, -ends(1, 1) - 0.02), half = (view.width / view.px / 2) * (view.depth([0, 0, z]) / view.depth([0, 0, 0]));
			return [clamp(x + some(-0.3, 0.3), ends(0, -1) - half, Math.max(half - ends(0, 1), ends(0, -1) - half)), 0, z];
		}
		const isCareless = Math.random() < CARELESS, its = wide(thing);
		let best = null;
		for (let k = 0; k < 40; k++) {
			const z = Math.min(some(-0.95, -0.34) * view.deep, -its), half = (view.width / view.px / 2) * (view.depth([0, 0, z]) / view.depth([0, 0, 0])) - its, at = [clamp(x + (Math.random() + Math.random() - 1) * ASIDE * 2, -half, half), 0, Math.max(z, back)], [px, py] = view.sees([at[0] + its, 0, at[2] + its]);
			const cost = Math.abs(at[0] - x) * 0.6 + (px > room.corner.left && py > room.corner.top ? 1 : 0) + (isCareless ? 0 : things.reduce((sum, { at: [ox], at: [, , oz], ...other }) => sum + Math.max(its + wide(other) - Math.hypot(ox - at[0], oz - z), 0) * 3, 0));
			if (!best || cost < best.cost) best = { at, cost };
		}
		return best.at;
	}
	// How it is turned when it comes down: mostly the way that it stands or lies best.
	function lands({ name }) {
		if (Math.random() > UPRIGHT) return about(anyWay(), some(0, Math.PI));
		return after(about([0, 1, 0], MADE[name].lies ? some(0, Math.PI * 2) : some(-1.1, 1.1)), after(about(anyWay(), some(0, TILTS)), MADE[name].lies ? between([0, 0, 1], [0, 1, 0]) : [0, 0, 0, 1]));
	}

	// While it comes through a tear nothing else touches it. Then the physics engine has it.
	function emerge(thing) {
		const { door, garment } = thing;
		if ((door.waits -= STEP) > 0) return;
		door.gone += STEP;
		if (garment) return;
		thing.speed = falling(thing.speed, thing.air);
		thing.at = plus(thing.at, thing.speed, STEP);
		thing.turn = spun(thing.turn, thing.spin, STEP);
		if (door.gone < door.lasts) return;
		const { model, flip, name, jumps, air, at, turn, speed, spin } = thing, { kg, grips } = MADE[name];
		Object.assign(thing, { door: null, body: engine.add(thing, { model, flip, at, turned: turn, speed, spin, kg, grips, jumps, air, rolls: ROLLS[name] ?? TURNS }) });
	}
	// What a garment lies on that is another one: how high that is, place by place, or null
	function groundOf({ came, garment }) {
		const others = clothes().filter((one) => one.came < came && !one.door && hand?.thing !== one && garment.isOver(one.garment));
		return others.length ? (x, z) => { let high = 0; for (const one of others) high = Math.max(high, one.garment.highAt(x, z)); return high; } : null;
	}
	// Each hard thing knows the clothes that it lies on, or would: those that were there before it (over). For these a garment that has come down has a bed (beds.js).
	const bedsOf = ({ over }) => [...over].filter(({ bed }) => bed).map(({ bed }) => bed);
	// Tells the engine which of them it meets
	function meets(thing) {
		const its = thing.isLost ? [] : [...thing.over].map(({ name }) => garments.which(name)).sort(), key = its.join();
		if (thing.meets !== key) { thing.meets = key; engine.meets(thing.body, its, thing.like.kind); }
	}
	// It can't get out of them, as something else holds it down: so it is under them, and they lie over it.
	function sink(thing) {
		for (const one of thing.over) if (one.bed && above(thing.body, thing.like, [one.bed]) < -IN) { thing.over.delete(one); one.garment.wakes(); }
		Object.assign(thing, { isLost: false, lost: 0 });
	}
	function lay(thing) {
		const on = solids().filter(({ over }) => over.has(thing)), bed = thing.garment.bed(solids().filter(({ over }) => !over.has(thing)), on, groundOf(thing));
		if (isSame(thing.bed, bed)) return;
		const still = on.filter(({ body }) => body.isSleeping()), was = still.map((one) => above(one.body, one.like, bedsOf(one)));
		engine.bed(garments.which(thing.name), (thing.bed = bed));
		isLaid = true;
		still.forEach((one, k) => { const is = above(one.body, one.like, bedsOf(one)); if (is < -GOT || (was[k] < GOT && is > GOT)) one.body.wakeUp(); });
	}
	// What is away from a garment that lies there comes down on it the next time, also when it lay under it before. And so does what falls on one that has come down, but still moves. That is looked at more often.
	function isAway(thing, { garment, bed }) {
		if (!garment.isFree(thing)) return false;
		const high = bed ? above(thing.body, thing.like, [bed]) : Infinity;
		return garment.rests ? high > -IN : high > CLEAR && high < Infinity;
	}
	function sort(isOften) {
		for (const thing of solids()) {
			const falls = thing.body.linvel().y < -DROPS;
			if (!thing.body.isSleeping() && (falls || !isOften)) for (const one of clothes()) if (!thing.over.has(one) && (falls || one.garment.rests) && isAway(thing, one)) thing.over.add(one);
		}
	}
	// It is no longer there for them. isGone: and won't be
	function lift(thing, isGone = false) {
		if (thing.bed) engine.bed(garments.which(thing.name), (thing.bed = null));
		for (const { over, body } of solids()) if (over.has(thing)) { body.wakeUp(); if (isGone) over.delete(thing); }
	}
	// The garment goes away, and what lies on it comes down.
	function drops(thing) { for (const one of clothes()) if (one.came > thing.came && one.garment.isOver(thing.garment)) one.garment.wakes(true); }
	// A garment is in the air, as the hand let it go, or something threw it up. It comes down on all that is there.
	function letFall(thing) { thing.came = (came += 1); for (const { over } of solids()) over.delete(thing); thing.garment.drop(room.reach.half, room.reach.deep); }
	// Clothes: in a tear their middle falls, and when they are out each of their points, see garments.js.
	function wear(thing) {
		const { garment, door } = thing;
		if (door?.waits > 0 || garment.rests) return;
		if (!garment.isLive()) { thing.speed = falling(thing.speed, thing.air); thing.at = plus(thing.at, thing.speed, STEP); }
		const often = isPhone ? { wants: clamp(taken, hand?.thing === thing ? 1 : 2, RARELY), beat: beats + garments.which(thing.name) } : { wants: moving().length > MANY || late > 0.3 ? 4 : 2 };
		garment.step(thing.at, solids(), { isOut: !door || door.gone >= door.lasts, me: thing, corner, ground: groundOf(thing), walls, ...room.reach, ...often });
		if (garment.isLive()) Object.assign(thing, { door: null, at: garment.middle() });
		if (garment.rests || !beats || !thing.bed) { if (garment.rests || garment.isDown()) lay(thing); else if (thing.bed) { lift(thing); letFall(thing); } }
		if (garment.rests || !(beats % 4)) for (const one of clothes()) if (one.came > thing.came && one.garment.rests && garment.isOver(one.garment) && one.garment.isLifted(garment.highAt)) one.garment.wakes(); // what lies on it is pushed up
	}
	const isFirst = () => things.every(({ name }) => name === "ball"); // nothing but the ball of the hint is there
	const isPlaying = (thing) => thing.name === "ball" && (toy?.thing === thing || isFirst());
	const lineOf = (thing) => (isFirst() ? zAt(PLAY) : thing.at[2]);
	// The cat only plays to the sides and up. So the ball stays that far to the front where she is, or is going to be, or she would lose it.
	function keepBy({ body, at }) {
		const off = (toy?.z ?? zAt(PLAY)) - at[2], { x, y } = body.linvel();
		body.setLinvel({ x, y, z: clamp(off * 7, -1.2, 1.2) }, false);
		body.setAngvel({ x: 0, y: 0, z: body.angvel().z }, false);
	}

	// What is soft can't stand on its edge, or roll on that. It falls over to the side that it is going to, or to the other one when something is in its way there.
	function flop(thing) {
		const { body, turn } = thing, up = turned(turn, [0, 1, 0]), much = Math.hypot(up[0], up[2]);
		if (much < TIPPED) thing.tips = 0;
		if (much < TIPPED || thing.tips > TIPS[1] || !engine.touches(body)) return;
		const spin = list(body.angvel()), isStuck = (thing.tips += STEP) > TIPS[0];
		if (!isStuck) thing.side = up[1] + cross(spin, up)[1] * 0.1 < 0 ? -1 : 1;
		const to = times(cross(up, [0, isStuck ? -thing.side : thing.side, 0]), 1 / much), more = clamp(FLOPS[1] - dot(spin, to), 0, FLOPS[0] * STEP), [x, y, z] = plus(plus(spin, up, -dot(spin, up) * LIMP * STEP), to, more);
		body.setAngvel({ x, y, z }, true);
	}

	// --- The hand. What it holds is where the pointer is, in front of what can be seen there: over the floor, along the wall, and on top of other things.
	// It gets there little by little, but never into the wall or the floor. below and behind: how far it reaches there from the hand. above: how far it stays away from the floor, and free: how far away the next thing is
	function carried(way, { below, behind, above, free }) {
		const far = (high) => Math.min((view.deep - behind + view.eye[2]) / -way[2], way[1] < 0 ? (view.eye[1] - below - high) / -way[1] : Infinity);
		hand.far = Math.min(hand.far + (Math.max(Math.min(far(above), free), 1) - hand.far) * (1 - Math.exp(-COMES * STEP)), Math.max(far(0), 1));
		return plus(view.eye, way, hand.far);
	}
	function carry() {
		const { hold, thing, to } = hand, way = view.way(to), hit = engine.first(view.eye, way, thing.body), next = hit ? hit.far : Infinity;
		if (thing.garment) return thing.garment.pull(carried(way, { below: 0, behind: thing.garment.size[1] - PAST, above: HANGS, free: next - 0.06 })); // it hangs down from there, with room to fall on its back, and the rest of it lies over what is under it
		const held = plus(thing.at, turned(thing.turn, hold.anchor)), all = reaches(thing).map((one) => plus(one, held, -1)), most = (way) => Math.max(...all.map((one) => dot(one, way)));
		engine.pull(hold, carried(way, { below: most([0, -1, 0]), behind: most([0, 0, -1]), above: LIFTED, free: next - most(AHEAD) - 0.01 }));
	}

	// --- Time goes by.
	// How fast any part of a thing is at most, and how far it has got from where it was then
	const pace = ({ body, model }) => Math.hypot(...list(body.linvel())) + Math.hypot(...list(body.angvel())) * model.far;
	const off = (at, turned, was, far) => Math.hypot(...plus(at, was.at, -1)) + Math.hypot(...turned.map((one, k) => one - was.turned[k])) * far, gone = ({ at, turn, model }, then) => off(at, axes(turn), then, model.far);
	// In a heap something may tremble on and on, so little that nobody sees it. What doesn't get anywhere is put to rest, each thing by itself, so that the clothes on it can rest, too, while others still fall.
	function settle() {
		for (const thing of solids()) {
			if (thing.body.isSleeping() || isPlaying(thing) || hand?.thing === thing) continue;
			TREMBLES.forEach(([far, lasts], k) => {
				const then = thing.stood[k];
				if (!then || gone(thing, then) > far) thing.stood[k] = { at: thing.at, turned: axes(thing.turn), since: thing.age };
				else if (thing.age - then.since > lasts) thing.body.sleep();
			});
		}
	}
	function step() {
		for (const thing of things) {
			thing.age += STEP;
			Object.assign(thing, { was: thing.at, wasTurned: thing.turn });
			if (thing.door) emerge(thing);
		}
		if (hand) carry();
		for (const thing of solids()) {
			if (thing.body.isSleeping()) continue;
			const isHeld = hand?.thing === thing;
			if (!isHeld && isPlaying(thing)) keepBy(thing);
			if (!isHeld && ROLLS[thing.name]) { const { x, y, z } = thing.body.angvel(); thing.body.setAngularDamping(Math.hypot(x, y, z) < SLOWLY ? STOPS : ROLLS[thing.name]); }
			if (isHeld) thing.tips = 0; else if (MADE[thing.name].flops) flop(thing);
			const beds = bedsOf(thing);
			thing.isLost = beds.length > 0 && stop(thing.body, thing.like, beds, FALLS, STEP, thing.isLost);
			thing.lost = thing.isLost ? thing.lost + STEP : 0;
			if (thing.lost > GIVESUP) sink(thing);
			meets(thing);
		}
		const still = isLaid ? solids().filter(({ body }) => body.isSleeping()) : [];
		isLaid = false;
		engine.step();
		for (const thing of still) if (!thing.body.isSleeping() && pace(thing) < CALM) thing.body.sleep(); // a new bed wakes all that lies there, and what that touches
		for (const thing of solids()) if (!thing.body.isSleeping()) ({ at: thing.at, turn: thing.turn } = engine.where(thing.body));
		for (const thing of clothes()) wear(thing);
		beats = (beats + 1) % BEATS;
		if (!beats) settle();
		if (!(beats % 4)) { // what moves may push clothes that lie there, also when it is slow. And they fall when what held them up is gone
			sort(beats > 0);
			const awake = solids().filter(({ body }) => !body.isSleeping()), fast = awake.filter(({ body }) => Math.hypot(...list(body.linvel())) + Math.hypot(...list(body.angvel())) * 0.2 > PUSHES);
			if (awake.length) for (const { garment } of clothes()) if (garment.hasLost(awake)) garment.wakes(true); else if (garment.feels(fast) || garment.feels(awake, true)) garment.wakes();
		}
		if (things.some((thing) => thing !== toy?.thing && !rests(thing))) stirs++;
	}
	// For the cat: what is hard there, from above, and whether that can bear her (firm: how high that is, or 0). A ball doesn't count
	const isFirm = ({ name, door, body }) => MADE[name].kg >= BEARS && !door && hand?.thing.body !== body && Math.hypot(...list(body.linvel())) < STEADY;
	function below(x, z) {
		const from = [x, HIGHER, z], first = engine.first(from, DOWN), hit = first?.owner.name === "ball" ? engine.first(from, DOWN, first.owner.body) : first;
		if (!hit || hit.owner.name === "ball") return { high: 0, firm: 0 };
		const next = isFirm(hit.owner) ? hit : engine.first(from, DOWN, hit.owner.body);
		return { high: HIGHER - hit.far, firm: next && isFirm(next.owner) && next.far - hit.far < THIN ? HIGHER - next.far : 0 };
	}
	const shines = () => (motionOk ? glow() : { much: 0, x: 0, y: 0 }); // the light of the tears, which goes again by itself
	const isStill = () => lamp === (things.length ? 1 : 0) && !shines().much && !hand && things.every(rests);

	// Is she behind something, as seen from above? all: its corners. What counts is what of it is right in front of her or behind her, or its end that is nearest to her.
	function isBehind(all) {
		const [x, z] = cat.stands, ends = all.map((one) => one[0]), at = clamp(x, Math.min(...ends), Math.max(...ends));
		let back = Infinity, front = -Infinity;
		for (const [p, , q] of all) for (const [u, , v] of all) if (p <= at && u >= at) { const one = u > p ? q + ((v - q) * (at - p)) / (u - p) : q; back = Math.min(back, one); front = Math.max(front, one); }
		return z < Math.min((back + front) / 2, back + 0.05);
	}
	// What of each thing is in front of the cat? ahead: 0 is nothing that can be seen in her window, 1 is what of it is nearer than the wall (paint.js), and clothes where they are high, and 2 is all of it: her toy, and what she is
	// behind of, if she can't reach over that. hides: it can hide some of her, as it reaches higher in the picture than her paws. Where she is on her way to the sides makes no difference, as it isn't drawn again when she only goes there.
	function rank(some) {
		const { x, z, slope, foot, stands, tall, high: up, on } = cat, paws = view.sees([x, up, z + Math.abs(slope) * BESIDE])[1], wallAt = ({ low, high }) => z + Math.min((low[0] - x) * slope, (high[0] - x) * slope);
		let back = stands[1]; // what is further back than all that is in front of her can't be in front of that
		for (const one of some) {
			const { thing, high } = one, isToy = thing === toy?.thing;
			Object.assign(one, { ahead: 1, hides: false });
			if (!isToy && high[2] < Math.min(stands[1], wallAt(one))) continue; // it is behind her
			const isCloth = Boolean(thing.garment), all = reaches(thing), top = Math.min(...all.map((at) => view.sees(at)[1])), highest = isCloth ? high[1] : Math.max(...all.map((at) => at[1])), isHigh = highest > tall;
			if (on && highest < up + SOLE && [0, 2].every((k) => all.some((at) => at[k] < on[k]) && all.some((at) => at[k] > on[k]))) { one.ahead = 0; continue; } // she sits on it, and her tail can hang down over its edge
			const isAll = isToy || (!isCloth && isHigh && isBehind(all)), isNear = high[2] > wallAt(one) || (isCloth && isHigh && high[2] > stands[1]);
			Object.assign(one, { ahead: top > foot ? 0 : isAll ? 2 : 1, hides: isAll || (isNear && top < paws) });
			if (one.ahead > 1) back = Math.min(back, ...all.map((at) => at[2]));
		}
		for (const one of some) if (one.high[2] < Math.min(back, wallAt(one))) one.ahead = 0;
	}

	// part: how much of the next step is over already
	function draw(part = 1) {
		if (!paint.isReady() || !view) return;
		fit();
		const { width } = view, shine = shines(), spots = [[width / 2, floor.line(0.45), width * 0.78, floor.rise() * 1.15, WARM, 0.075 * lamp, 2.2]];
		if (shine.much > 0) { // the light that falls on the floor out of a tear: from how high up, the wider and the weaker
			const at = floor.line(0.5), high = Math.max(at - shine.y, 0), far = 90 + high * 0.66;
			spots.push([shine.x, at, far, far * 0.4, WARM, shine.much * clamp(210 / (high + 130), 0.35, 1) * 0.23, 2]);
		}
		const all = things.filter(({ door }) => !(door?.waits > 0)).map((thing) => {
			const { name, model, garment, flip, door, age, was, at, wasTurned, turn } = thing;
			const seen = { shade: door ? clamp(door.gone / door.lasts, 0, 1) : 1, lit: 0.08 * (1 - smooth(age / 0.7)), door: door && edge(door) };
			if (garment) {
				const moved = garment.show(view, part, door), [low, high] = garment.edges(), middle = plus(times(low, 0.5), high, 0.5);
				return { ...seen, moved, thing, low, high, net: garment.net, came: thing.came, place: null, turn: null, gives: [garment.net.light, garment.net.light], far: 0.2 * clamp(-middle[2] / view.deep, 0, 1), away: view.depth(middle) };
			}
			const now = was ? plus(was, plus(at, was, -1), part) : at, how = axes(was ? mixed(wasTurned, turn, part) : turn);
			if (flip) for (const k of [0, 1, 2]) how[k] *= -1;
			const moved = thing.drawn ? off(now, how, thing.drawn, model.far) : 0; // since the last picture
			thing.drawn = { at: now, turned: how };
			return { ...seen, moved, thing, low: now.map((v) => v - model.far), high: now.map((v) => v + model.far), net: models[name].net, turn: how, place: [...how.map((one) => one * model.reach), ...now], gives: [model.key, model.key * model.rim], far: 0.2 * clamp(-now[2] / view.deep, 0, 1), away: view.depth(now) };
		}).sort((a, b) => b.away - a.away);
		const how = { view, some: all, isHalf: isPhone && raf > 0, spots, glow: shine.much > 0.01 ? [...view.onWall([shine.x, shine.y], -view.deep + 0.1), shine.much * 1.5] : [0, 0, 0, 0] };
		if (cat) { // first what is in front of her
			rank(all);
			const isAny = paint.draw({ ...how, hasMoved, wall: cat });
			cat.front.copy(isAny ? canvas : null);
			if (!hasMoved && (!isAny || paint.again())) return; // all of it is as it was drawn last
			hasMoved = false;
		}
		paint.draw({ ...how, hasMoved });
		if (cat && !raf) paint.keep();
		hasMoved = false;
	}
	function tick(now) {
		const passed = (now - last) / 1000;
		if (isPhone && passed * 1000 < SOONEST) { raf = requestAnimationFrame(tick); return; }
		left += Math.min(passed, its.longest);
		last = now;
		taken = Math.floor(left / STEP); // so many steps since the last picture
		for (; left >= STEP; left -= STEP) { step(); lamp = clamp(lamp + ((things.length ? 1 : -1) * STEP) / 0.8, 0, 1); }
		hasMoved = true; // also between two steps
		draw(left / STEP);
		late = passed > SLOW ? late + passed : Math.max(late - passed * 0.7, 0);
		if (late > 1 && dots > its.least && sharp * FEWER > best * its.fewest && !isSharp) { sharp *= FEWER; late = 0; }
		raf = isStill() ? 0 : requestAnimationFrame(tick);
		if (!raf) { sharp = Math.min(sharp / FEWER, best); hasMoved = true; draw(); } // the next time it tries a few more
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
			// Clothes are a lot of work until they lie still. So on a phone they come one after the other, as long as there is something else that can come, and no more than two at the same time.
			const busy = isPhone ? clothes().filter(({ garment }) => !garment.rests).length : 0, isCloth = (which) => garments.isCloth(THINGS[which][0]), next = busy ? [...row].sort((one, other) => isCloth(one) - isCloth(other)) : row;
			for (const which of next) {
				if (busy > 1 && isCloth(which)) break;
				const [name, , jumps, flip = false, air = 0] = THINGS[which], model = models[name]?.model, garment = garments.has(name) ? garments.make(name) : null;
				if (!model && !garment) continue; // it isn't there yet
				const thing = { which, name, flip, jumps, air: air + SLOWS, model, garment, at: [0, 0, 0], turn: [0, 0, 0, 1], was: null, wasTurned: null, speed: [0, 0, 0], spin: [0, 0, 0], age: 0, door: null, body: null, came: 0, over: new Set(), stood: [], bed: null, isLost: false, lost: 0, tips: 0, side: 1, meets: "", like: model && { feet: flip ? model.feet.map((one, k) => (k % 3 ? one : -one)) : model.feet, ball: model.round === "ball" ? model.size[0] / 2 : 0, rolls: ROLLS[name] ? model.size[0] / 2 : 0, grips: MADE[name].grips, kind: kindOf(MADE[name].kg) } };
				const comes = (its) => come({ ...its, air: thing.air }, { door, hand: way, view, goal: (x, back) => goal(thing, x, back) });
				const wears = (off) => { garment.starts(Math.floor(Math.random() * 2), some(-0.5, 0.5), off); return comes({ few: garment.few, low: garment.low(), size: garment.size }); };
				const how = garment ? wears(0) ?? wears(Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2) : comes({ outline: corners(thing), size: model.size, lands: () => lands(thing), isRound: name === "ball" }); // where a garment hangs down too far to get out, it comes on its side
				if (how === null) continue;
				if (!how) return false; // it waits until there is room next to the one before
				row = row.filter((one) => one !== which);
				const { door: tear, from, speed, turn, spin, passes, lasts } = how;
				garment?.comes(lasts);
				Object.assign(thing, { at: from, speed, turn, spin, door: { ...tear, waits: WAITS, gone: 0, lasts: passes }, came: (came += 1) });
				if (model) for (const one of clothes()) if (hand?.thing !== one) thing.over.add(one); // it comes down on all that is there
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
			for (const [x, y] of near ? AROUND : [[0, 0]]) {
				const way = view.way([at[0] + x * near, at[1] + y * near]), hit = engine.first(view.eye, way), all = hit ? [{ thing: hit.owner, far: hit.far }] : [];
				for (const thing of clothes()) { const far = thing.door ? null : thing.garment.first(view.eye, way); if (far) all.push({ thing, far }); }
				const found = all.sort((a, b) => a.far - b.far)[0];
				if (found) return { ...found, place: plus(view.eye, way, found.far) };
			}
			return null;
		},
		// The one that a finger means, which covers what it points at: the one right under it, or else one that is near.
		findFor(at, isFinger) { return this.find(at) || (isFinger ? this.find(at, REACH / 2) || this.find(at, REACH) : null); },
		// Does something lie still there, for a finger? It may only come by.
		isLying(at) { const found = this.findFor(at, true); return Boolean(found) && rests(found.thing); },
		// Takes the thing at this point into the hand. False when there is none.
		take(at, isFinger = false) {
			const found = this.findFor(at, isFinger);
			if (!found) return false;
			const { thing, far, place } = found;
			hand = { thing, hold: null, far, to: at };
			if (thing.garment) { lift(thing, true); drops(thing); thing.garment.hold(place); thing.came = (came += 1); }
			else hand.hold = engine.hold(thing.body, place, view.eye);
			wake();
			return true;
		},
		carry(to) { if (hand) { hand.to = to; wake(); } },
		// Says if it is something heavy.
		letGo() {
			if (!hand) return false;
			const { thing: { name, body, garment } } = hand;
			if (garment) letFall(hand.thing);
			else { const { x, y, z } = body.linvel(), part = Math.min(THROWN / (Math.hypot(x, y, z) || 1), 1); body.setLinvel({ x: x * part, y: y * part, z: z * part }, true); }
			hand = null;
			cancelAnimationFrame(raf);
			raf = 0;
			wake();
			return MADE[name].kg > HEAVY;
		},
		// --- For the cat. She knows the floor in decimeters: x from its middle, y up, and z to the front, where it ends at 0.
		room: () => room,
		year: () => room.corner,
		floor: (z, high = 0) => { const [, y, unit] = view.sees([0, high / 10, z / 10]); return { y, near: unit / view.px }; }, // where that is seen, or what is so high over it, px, and how large things look there
		deep: () => view.deep * 10,
		isStill: () => !raf,
		stirs: () => stirs,
		isHeap: () => things.some(({ name }) => name !== "ball"),
		// What she can play with, and then that it is this one. That stays where it is, and only goes to the sides.
		toys() {
			const isUnder = ({ at: [x, y, z], over }) => clothes().some((one) => !over.has(one) && !one.door && one.garment.highAt(x, z) > y);
			return solids().filter((thing) => TOYS.includes(thing.name) && hand?.thing !== thing && thing.at[1] < LOW && !isUnder(thing)).map((thing) => ({ which: thing.which, isBall: thing.name === "ball", x: thing.at[0] * 10, z: lineOf(thing) * 10 }));
		},
		play(which) { const thing = things.find((one) => one.which === which); toy = thing ? { thing, z: lineOf(thing) } : null; },
		toy() {
			if (!toy) return null;
			const { thing } = toy, [x, y, z] = thing.at, [vx, vy] = thing.body ? list(thing.body.linvel()) : thing.speed;
			return { x: x * 10, y: y * 10, z: z * 10, vx: vx * 10, vy: vy * 10, rests: rests(thing), held: hand?.thing === thing };
		},
		// Sends it off, dm/s
		tap(vx, vy) {
			const body = toy?.thing.body, { name, model } = toy?.thing || {};
			if (!body || !motionOk) return;
			const much = name === "ball" ? 0.1 : 0.1 * WEAKER;
			body.setLinvel({ x: vx * much, y: vy * much, z: 0 }, true);
			body.setAngvel(name === "ball" ? { x: 0, y: 0, z: (-vx * much) / (model.size[0] / 2) } : { x: 0, y: some(-3, 3), z: 0 }, true);
			wake();
		},
		// What lies there, as seen from above: see cat-ways.js
		survey() {
			const half = (room.reach.half * view.depth([0, 0, -view.deep])) / view.depth([0, 0, 0]), columns = Math.ceil((half * 2) / SQUARE), rows = Math.ceil(view.deep / SQUARE), left = (-columns * SQUARE) / 2, high = new Float32Array(columns * rows), firm = new Float32Array(columns * rows), cloth = new Uint8Array(columns * rows), stands = [];
			const each = (at, what) => { // all squares that are below these places
				const ends = (k, which) => which(...at.map((one) => one[k])), [c0, c1] = [ends(0, Math.min), ends(0, Math.max)].map((x) => clamp(Math.floor((x - left) / SQUARE), 0, columns - 1)), [r0, r1] = [ends(2, Math.max), ends(2, Math.min)].map((z) => clamp(Math.floor(-z / SQUARE), 0, rows - 1));
				for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) what(r * columns + c, left + (c + 0.5) * SQUARE, -(r + 0.5) * SQUARE);
			};
			const isThere = (thing) => !thing.door && hand?.thing !== thing;
			for (const { garment } of clothes().filter(isThere)) each(garment.edges(), (k, x, z) => { const one = garment.highAt(x, z) * 10; if (one > high[k]) { high[k] = one; cloth[k] = 1; } });
			for (const thing of solids().filter((one) => isThere(one) && one.name !== "ball")) {
				const at = reaches(thing), tops = at.map((one) => one[1]);
				each(at, (k, x, z) => { const one = below(x, z); firm[k] = one.firm * 10; if (one.high * 10 > high[k]) { high[k] = one.high * 10; cloth[k] = 0; } });
				if (Math.max(...tops) < STANDS) continue;
				const z = thing.at[2], [middle, unit] = [0, 0.1].map((x) => view.sees([x, 0, z])[0]), sides = at.map((one) => (view.sees(one)[0] - middle) / (unit - middle)); // it looks wider than it is, as its upper end is nearer to who looks at it
				stands.push({ left: Math.min(...sides), right: Math.max(...sides), z: z * 10 });
			}
			return { size: SQUARE * 10, left: left * 10, columns, rows, high, cloth, firm, things: stands };
		},
		// How high what bears her is at this place, or 0
		bears: (x, z) => below(x / 10, z / 10).firm * 10,
		// She is there now. What is in front of this upright plane is drawn once more, over her (cat-front.js). It goes through x and z, and comes nearer by so much to the right (slope). foot: how far down her window goes, px. stands: where her hips are, x and z. high: how high what she has jumped up on is, and on: the middle of that, x and z. null: she isn't there any more
		before(front, { x = 0, z = 0, slope = 0, foot = Infinity, stands = [x, z], high = 0, on = null } = {}) { cat = front && { front, x: x / 10, z: z / 10, slope, foot, high: high / 10, tall: high / 10 + TALL, stands: stands.map((one) => one / 10), on: on && [on[0] / 10, 0, on[1] / 10] }; if (cat && view && !raf) draw(); },
		wake, // when a tear opens
		// for the tests: what follows
		clear() { for (const one of clothes()) lift(one); for (const { body, garment } of things) { if (body) engine.remove(body); if (garment) paint.forget(garment.net); } things = []; toy = null; row = THINGS.map((_, k) => k); },
		fall(at, way) { return this.drop((wide, middle, isOther) => ({ at, n: [0, isOther ? -1 : 1], along: [1, 0], rim: () => [[at[0] - wide, at[1]], [at[0] + wide, at[1]]], opens() {} }), way); }, // out of nowhere
		next(name) { const which = THINGS.findIndex(([one], k) => one === name && row.includes(k)); if (which >= 0) row = [which, ...row.filter((one) => one !== which)]; },
		has,
		keepSharp() { isSharp = true; best = sharp = 1; redraw(); }, // however slow it is
		pass(seconds, isSeen = true) { cancelAnimationFrame(raf); raf = 0; lamp = things.length ? 1 : 0; let gone = 0; for (; gone < seconds && !isStill(); gone += STEP) step(); if (isSeen) redraw(); return gone; },
		look: () => ({ room, view, resting: !raf, sharp, dots, things: things.map((thing) => { const all = reaches(thing).map((one) => view.sees(one)), ends = (k, which) => which(...all.map((one) => one[k])); return { which: thing.which, name: thing.name, at: thing.at, turn: thing.turn, speed: thing.body ? Object.values(thing.body.linvel()) : thing.speed, rests: rests(thing), isComing: Boolean(thing.door), left: ends(0, Math.min), right: ends(0, Math.max), top: ends(1, Math.min), bottom: ends(1, Math.max), low: Math.min(...reaches(thing).map((one) => one[1])) }; }) }),
	};
}
