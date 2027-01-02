// The cat on the page. When the hint has let the ball out, she runs in from the edge of the panel and plays with it. As soon as something else falls out of a tear she takes fright and runs
// off. When nothing has fallen for a while she comes back, and plays among the things that lie there. What she does is in cat-mind.js, where she can go in cat-ways.js, how she moves in
// cat-body.js, and how she looks in cat-draw.js. She is drawn live, as often as the screen can show it.
import { createBody } from "./cat-body.js?v=6";
import { createMind } from "./cat-mind.js?v=8";
import { createDrawing } from "./cat-draw.js?v=9";
import { createFront } from "./cat-front.js?v=3";
import { STRAIGHT, createWays } from "./cat-ways.js?v=2";
import { CM } from "./floor.js?v=7";
import { corner } from "./dots.js?v=2";

const BODY = "/assets/images/streaks/cat.bin?v=6", COAT = "/assets/images/streaks/cat-coat.webp?v=4";
const WIDE = 9, HIGH = 7.6, UNDER = 1.8; // what her canvas shows, dm, and how much of that is below her feet, as she comes nearer when she turns around. It goes where she goes
const DOTS = [2, 3]; // to a px, at least and at most: in between she is as sharp as the screen
const DOWN = 0.5; // how far from above she is seen, radians, as the floor is (floor.js)
const STEP = 1 / 110; // seconds. Between two pictures she is worked out in steps no longer than this
const BESIDE = 0.5, MOVED = 0.12, SPARE = 4; // dm: how much nearer a ball is than she is, and how far she has to get nearer or further back before it is looked at again what is in front of her. And px that it is looked at further down than her window goes, as that moves a little until then
const PAWS = 0.5, KNEES = 0.45, REACHES = [2.5, 1.7]; // dm: how far her paws are to the side of her middle, how much further her knees are when she sits, and how far she reaches to the front and to the back
const AGAIN = 500, LEAVES = 4.5; // ms: how often it is looked at how things lie, when they move. And dm outside of the panel where she can't be seen any more
const NEXT = 0.5; // dm: she is on her line when she is no further beside it
const BACK = [1500, 4000]; // ms: when she comes back after she walked off by herself
const NEAR = 4; // dm from her middle: what falls there falls on her
const SINKS = 0.25, INSIDE = 0.5; // dm: when the ground that she lies on is that much higher or lower, someone has moved it. What she has jumped up on isn't level, so there it is four times as much, and it is looked at so far from its edges
const between = (low, high) => low + Math.random() * (high - low), clamp = (x, low, high) => Math.min(Math.max(x, low), high), wait = (ms) => new Promise((done) => setTimeout(done, ms));

// things: what lies in the panel (things.js, or solid/solids.js), and with it her toys.
export function createCat({ panel, things, signal }) {
	let files = null, drawing = null, cat = null, mind = null, ways = null, raf = 0, timer = 0, last = 0, isSeen = true, isLost = false, calls = 0; // isLost: the graphics are away
	let lane = 0, idea = null, cut = null, stirs = -1, asked = 0, lay = null, ends = [-Infinity, Infinity], isOnLine = false, isLeaving = false, up = null, first = [0, 0]; // the line she plays on: how far to the front, dm. What she is up to. Where things were cut in two for her last, and how often they had moved until they were looked at last, and when. And how high the ground was when she lay down, how far she can go on her line, whether she has reached that, and whether she is on her way out. And what she has jumped up on (see perches() in cat-ways.js), and where the first whole dot of the screen is in the panel
	const box = Object.assign(document.createElement("div"), { className: "home-split__cat", hidden: true }), canvas = document.createElement("canvas");
	box.setAttribute("aria-hidden", "true");
	box.append(canvas);
	const front = createFront(box, panel);
	things.canvas.after(box);

	const unit = (z = lane) => 10 * CM * things.room().scale * things.floor(z).near; // px that a decimeter of her is there, next to the other things
	const where = () => ({ x: cat.body.x, z: lane + cat.body.z, side: Math.cos(cat.body.yaw.x) > 0 ? 1 : -1 });
	// The panel as she knows it, in decimeters: x from its middle and y from the floor up. On her line z is 0.
	const world = {
		get left() { return -world.right; },
		get right() { return things.room().width / unit() / 2; },
		// how much room there is in front of her, and behind her
		around: () => (ways ? ways.around(cat.body.x, lane + cat.body.z) : [-lane - cat.body.z, Infinity]),
		get ends() { const [left, right] = ends; return [Math.max(left, world.left), Math.min(right, world.right)]; },
		// She is up on that now, or on her way there
		climb(one) { up = one; lay = null; },
		get up() { return up; },
		// Is it still there, and lies still? x: where
		bears(x = clamp(cat.body.x, Math.min(up.from, up.to) + INSIDE, Math.max(up.from, up.to) - INSIDE)) { return Math.abs((things.bears?.(x, lane) ?? 0) - up.high) < SINKS * 4; },
		lands: (side) => ways.isOpen(side === up.side ? up.lands : up.x, lane, side),
		wall: (side) => (side > 0 ? ends[1] - cat.body.x : cat.body.x - ends[0]),
		isHeap: things.isHeap,
		ideas: () => {
			survey();
			const from = cat && !box.hidden ? where() : null, toys = things.toys().map((one) => ({ ...one, z: one.z - BESIDE }));
			return ways.ideas({ from, toys });
		},
		choose(one) {
			idea = one;
			things.play(one.which ?? null);
			if (cat) cat.shift(lane - one.z);
			lane = one.z;
			ends = ways.ends(one);
			isLeaving = isOnLine = false;
			lay = null;
		},
		// From where she has reached her line on, she stays on that. It is free as far as ends says, and her way there may have come from somewhere else.
		aside(x) {
			if (!isOnLine && idea?.way && !isLeaving) isOnLine = (idea.x - cat.body.x) * idea.side < STRAIGHT && Math.abs(cat.body.z) < NEXT;
			return idea?.way && !isOnLine ? idea.way.at(x) - lane : 0;
		},
		// She goes off, to this side if she can. Says to which, or 0 if there is no way.
		leaves(side, jumps = false) {
			if (!ways) return side;
			survey();
			const found = ways.leaves(where(), side, jumps);
			if (found) [idea, isLeaving, isOnLine] = [{ ...idea, way: found.way }, true, false];
			return found ? found.side : 0;
		},
		// A ball is where it is, and the rest is a place on the floor.
		toy() {
			if (!idea) return null;
			if (idea.which === undefined) return { x: idea.x, y: 0.1, vx: 0, vy: 0, held: false, rests: true, isPlace: true, isSoft: idea.kind === "cloth" };
			const toy = things.toy();
			return toy && { ...toy, y: toy.y - ground(toy.x, toy.z - lane), isPlace: !idea.isBall };
		},
		tap(vx, vy) { if (idea?.which !== undefined) things.tap(vx, vy); }, // the clothes stay as neat as they lie there
		hold() { if (idea?.isBall) things.tap(0, 0); },
		// Is what she lies on gone, or has something been pushed under it?
		hasMoved() { const high = ground(cat.body.x, cat.body.z); lay ??= high; return Math.abs(high - lay) > SINKS; },
	};
	const ground = (x, z) => (ways ? ways.ground(x, lane + z, Boolean(up)) : 0);
	function survey() {
		const { left, top } = things.year(), { width } = things.room(), map = things.survey();
		[stirs, asked] = [things.stirs(), performance.now()];
		// She keeps away from where the year is.
		ways = createWays({ ...map, half: (z) => width / 2 / unit(z), isTaken: (x, z) => things.floor(z).y > top && width / 2 + (x + WIDE / 3) * unit(z) > left });
	}

	// The upright plane along her near side: where that is at her middle, and how much nearer it is for each dm to the right. What is in front of it covers her.
	// When she turns around that swings to the front, as her head does. Her hips stay where she walks (stands): so that tells what she is behind of, if it is too high to reach over.
	function side() {
		const { yaw, x, z, spread } = cat.body, [hipX, , hipZ] = cat.spot.hips, s = Math.sin(yaw.x), c = Math.cos(yaw.x), leans = Math.abs(c) < 0.02 ? 0 : clamp(s / c, -1, 1) * Math.min(Math.abs(c) / 0.6, 1), slope = Math.sign(leans) * Math.max(Math.abs(leans) - 0.15, 0) * 1.18; // when she walks that is straight to the side
		const [ahead, behind] = REACHES.map((far, k) => (k ? -far : far) * (s - slope * c)); // how far her ends are in front of it, when she comes towards who looks at her
		return { x, z: lane + z + Math.max(PAWS + KNEES * clamp(spread.x, 0, 1), ahead + 0.4, behind + 0.4), slope, stands: [hipX, lane + hipZ] };
	}

	const load = () => (files ||= Promise.all([
		fetch(BODY).then((answer) => (answer.ok ? new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : Promise.reject(new Error(BODY)))),
		fetch(COAT).then((answer) => (answer.ok ? answer.blob() : Promise.reject(new Error(COAT)))).then((blob) => createImageBitmap(blob)),
	]));

	// Somebody called her: she comes in so many ms, if nothing falls until then.
	async function come(waits = 0) {
		const call = ++calls, isOff = () => call !== calls || signal?.aborted;
		try {
			const [[file, coat]] = await Promise.all([load(), wait(waits)]);
			while ((isLost || mind?.look().isGone) && !isOff()) await wait(AGAIN); // or she is still on her way out
			if (isOff() || mind) return;
			drawing ||= createDrawing({ canvas, file, coat, width: WIDE, height: HIGH, below: UNDER, down: DOWN });
			await drawing?.ready;
		} catch { return end(); }
		if (!drawing) return isLost ? come() : end();
		if (isOff() || mind) return;
		cat = ways = idea = null;
		if (!things.isHeap()) { // there is nothing but a ball
			for (let k = 0; k < 6 && !things.toys().length; k++) await wait(AGAIN); // it may still be in the tear
			const [ball] = things.toys();
			if (!ball || isOff()) return;
			lane = ball.z - BESIDE;
			idea = ball;
			things.play(ball.which);
		}
		const body = createBody(drawing.bones, ground);
		cat = body;
		first = corner(panel);
		mind = createMind(cat, world);
		if (!mind.comeIn()) { leave(); return things.isHeap() && come(between(...BACK)); }
		box.hidden = false;
		mind.think(STEP); // so that she can be drawn, however soon that is
		draw();
		if (!drawing.hasFace()) return end(); // rather no cat than half of one
		wake();
	}

	// Her canvas lies on whole dots of the screen, and what is left over she moves within it. So she stays sharp, and glides.
	function draw() {
		const { body, legs } = cat, { width, scale } = things.room(), z = lane + body.z, lift = body.lift.x, at = things.floor(z, lift), most = 10 * CM * scale, big = at.near;
		const screen = window.devicePixelRatio || 1, sharp = clamp(screen, ...DOTS), [left, top] = [width / 2 + (body.x * big - WIDE / 2) * most, at.y - (HIGH - UNDER) * most].map((one, k) => first[k] + Math.round((one - first[k]) * screen) / screen);
		if (canvas.width !== Math.round(WIDE * most * sharp)) {
			drawing.resize(most * sharp);
			canvas.style.width = `${canvas.width / sharp}px`;
		}
		canvas.style.transform = `translate3d(${left}px, ${top}px, 0)`;
		front.place(left, top, WIDE * most, HIGH * most);
		const now = side();
		if (!cut || cut.up !== up || Math.abs(now.z + (cut.x - now.x) * now.slope - cut.z) > MOVED || Math.abs(now.slope - cut.slope) > MOVED / 2) things.before(front, { ...(cut = { ...now, up }), foot: top + HIGH * most + SPARE, high: up?.high || 0, on: up && [(up.from + up.to) / 2, lane] });
		const under = legs.map(({ points }) => { const [x, y, z_] = points.at(-1), high = ground(x, z_); return [x, z_, 0.5, 0.26, 0.5 * clamp(1.15 - (y - high) * 0.9, 0, 1), high]; }), high = (body.rises.hip.x + body.rises.top.x) / 2;
		drawing.draw(cat.matrices, {
			x: (left + (WIDE / 2) * most - width / 2) / most / big, y: lift, z: body.z, big, fur: body.fur.x, pupil: body.pupil.x, lids: mind.lids(), gaze: [body.eyeYaw.x, body.eyePitch.x],
			feet: [[body.x, body.z, 1.9, 0.55, (0.42 + 0.4 * clamp(body.spread.x, 0, 1)) * clamp(1.5 - (body.y - high) * 0.35, 0, 1), high], ...under],
		});
	}
	function tick(now) {
		let passed = clamp((now - last) / 1000, 0, 0.12);
		last = now;
		if (ways && things.stirs() !== stirs && now - asked > AGAIN) survey(); // what she walks on may have been moved
		if (up && !world.bears()) mind.slip();
		for (; passed > 1e-5; passed -= STEP) mind.think(Math.min(passed, STEP));
		const { isGone, isOff } = mind.look();
		if (isGone && Math.abs(cat.body.x) > world.right + LEAVES) { leave(); return isOff && come(between(...BACK)); }
		draw();
		// When she rests she does little more than breathe. Then she is drawn half as often, and between two breaths not at all.
		raf = 0;
		if (!mind.isCalm() || !things.isStill()) wake(true);
		else if (cat.body.full > 0.01) timer = setTimeout(wake, 20, true);
		else { const rests = between(400, 1500); timer = setTimeout(() => { mind.stir(rests / 1000); wake(); }, rests); }
	}
	function wake(goesOn) {
		if (!mind || raf || !isSeen || document.hidden) return;
		clearTimeout(timer);
		if (goesOn !== true) last = performance.now();
		raf = requestAnimationFrame(tick);
	}
	// at: where something falls, px. Also when she is still on her way she doesn't come now.
	function flee([x, y]) {
		calls++;
		if (!mind) return;
		const { width } = things.room();
		mind.flee([(x - width / 2) / unit(), (things.floor(lane).y - y) / unit()]);
		wake();
	}
	// She is outside. She can come back from there.
	function leave() {
		cancelAnimationFrame(raf);
		clearTimeout(timer);
		things.before(null);
		front.copy(null);
		things.play(null);
		box.hidden = true;
		raf = 0;
		mind = cat = ways = idea = cut = up = null;
		ends = [-Infinity, Infinity];
	}
	function end() {
		calls++;
		leave();
		resized.disconnect();
		shown.disconnect();
		drawing?.end();
		box.remove();
		drawing = null;
		files = Promise.reject(new Error("no cat")); // and she doesn't come back
		files.catch(() => {});
	}
	const resized = new ResizeObserver(() => { front.fit(); first = corner(panel); cut = null; if (ways) survey(); wake(); }), shown = new IntersectionObserver(([{ isIntersecting }]) => { isSeen = isIntersecting; wake(); });
	resized.observe(panel);
	shown.observe(panel);
	document.addEventListener("visibilitychange", wake, { signal });
	// When the graphics go away she does, too. When they are back she comes in again.
	canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); isLost = true; drawing = null; canvas.width = 0; if (mind) { leave(); come(); } }, { signal });
	canvas.addEventListener("webglcontextrestored", () => { isLost = false; }, { signal });
	signal?.addEventListener("abort", end);

	return {
		load, come, flee, wake,
		// Would she be hit by what falls there? px
		isUnder: ([x]) => Boolean(mind) && Math.abs(x - things.room().width / 2 - cat.body.x * unit()) < NEAR * unit(),
		// for the tests
		look: () => ({ isHere: Boolean(mind), resting: !raf, x: cat && things.room().width / 2 + cat.body.x * unit(), speed: cat?.body.speed, lane, idea, ...mind?.look() }),
		inner: () => ({ cat, mind, world, ways, drawing }),
	};
}
