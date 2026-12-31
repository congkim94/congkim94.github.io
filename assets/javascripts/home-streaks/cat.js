// The cat on the page. When the hint has let the ball out, she runs in from the edge of the panel and plays with it, and
// as soon as something else falls out of a tear she takes fright and runs off. What she does is in cat-mind.js, how she
// moves in cat-body.js, and how she looks in cat-draw.js. She is drawn live, as often as the screen can show it.
import { createBody } from "./cat-body.js?v=4";
import { createMind } from "./cat-mind.js?v=5";
import { createDrawing } from "./cat-draw.js?v=4";

const BODY = "/assets/images/streaks/cat.bin?v=3", COAT = "/assets/images/streaks/cat-coat.webp?v=2";
const LONG = 32, SMALLEST = 0.68; // px that a decimeter of her is, next to the other things, and how small she gets
const WIDE = 9, HIGH = 7.6, UNDER = 1.8; // what her canvas shows, dm, and how much of that is below her feet, as she comes nearer when she turns around. It goes where she goes
const DOWN = 0.5; // how far from above she is seen, radians, as the floor is (floor.js)
const COMES = 800; // ms after the ball
const STEP = 1 / 110; // seconds. Between two pictures she is worked out in steps no longer than this
const between = (low, high) => low + Math.random() * (high - low), clamp = (x, low, high) => Math.min(Math.max(x, low), high);

// things: what lies in the panel (things.js), and with it the ball.
export function createCat({ panel, before, things, signal }) {
	let files = null, drawing = null, cat = null, mind = null, box = null, canvas = null, raf = 0, timer = 0, last = 0, isGone = false, isSeen = true;

	const unit = () => LONG * clamp(things.room().scale, SMALLEST, 1) * things.floor().near;
	// The panel as she knows it: in decimeters, from the floor up. She stays at the same distance, behind the year.
	const world = {
		get width() { return things.room().width / unit(); },
		get right() { return this.width; },
		ball() {
			const ball = things.ball(), u = unit();
			return ball && { x: ball.x / u, y: ball.high / u, vx: ball.vx / u, vy: -ball.vy / u, held: ball.held, rests: ball.rests };
		},
		tap: (vx, vy) => things.tap(vx * unit(), -vy * unit()),
		hold: () => things.tap(0, 0),
	};

	const load = () => (files ||= Promise.all([
		fetch(BODY).then((answer) => (answer.ok ? new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : Promise.reject(new Error(BODY)))),
		fetch(COAT).then((answer) => (answer.ok ? answer.blob() : Promise.reject(new Error(COAT)))).then((blob) => createImageBitmap(blob)),
	]));

	async function come() {
		if (isGone || mind) return;
		try {
			const [[file, coat]] = await Promise.all([load(), new Promise((done) => setTimeout(done, COMES))]);
			if (isGone || signal?.aborted || !things.ball()) return;
			box = Object.assign(document.createElement("div"), { className: "home-split__cat" });
			box.setAttribute("aria-hidden", "true");
			canvas = document.createElement("canvas");
			box.append(canvas);
			drawing = createDrawing({ canvas, file, coat, width: WIDE, height: HIGH, below: UNDER, down: DOWN });
			await drawing?.ready;
		} catch { drawing = null; }
		const ball = world.ball();
		if (!drawing || isGone || signal?.aborted || !ball) return end();
		before.before(box);
		things.keep(true);
		cat = createBody(drawing.bones);
		mind = createMind(cat, world);
		mind.comeIn(ball.x > 4 ? 1 : -1); // from the left, as the year is on the right, unless the ball lies there
		mind.think(STEP); // so that she can be drawn, however soon that is
		draw();
		if (!drawing.hasFace()) return end(); // rather no cat than half of one
		wake();
	}

	// Her canvas lies on whole dots of the screen, and what is left over she moves within it. So she stays sharp, and glides.
	function draw() {
		const { body, legs } = cat, u = unit(), dots = Math.min(window.devicePixelRatio || 1, 2), sharp = Math.max(dots, 2), { y: height } = things.floor();
		const left = Math.round((body.x - WIDE / 2) * u * dots) / dots, top = Math.round((height - (HIGH - UNDER) * u) * dots) / dots;
		if (canvas.width !== Math.round(WIDE * u * sharp)) {
			drawing.resize(u * sharp);
			canvas.style.width = `${canvas.width / sharp}px`;
		}
		canvas.style.transform = `translate3d(${left}px, ${top}px, 0)`;
		const under = legs.map(({ points }) => { const [x, y, z] = points.at(-1); return [x, z, 0.5, 0.26, 0.5 * clamp(1.15 - y * 0.9, 0, 1)]; });
		drawing.draw(cat.matrices, {
			x: left / u + WIDE / 2, fur: body.fur.x, pupil: body.pupil.x, lids: mind.lids(), gaze: [body.eyeYaw.x, body.eyePitch.x],
			feet: [[body.x, body.z, 1.9, 0.55, 0.42 * clamp(1.5 - body.y * 0.35, 0, 1)], ...under],
		});
	}
	function tick(now) {
		let passed = clamp((now - last) / 1000, 0, 0.05);
		last = now;
		for (; passed > 1e-5; passed -= STEP) mind.think(Math.min(passed, STEP));
		const { width } = things.room(), at = cat.body.x * unit();
		if (mind.look().isGone && (at < -4.5 * unit() || at > width + 4.5 * unit())) return end();
		draw();
		// In the end she sits, and does little more than breathe. Then she is drawn half as often, and between two breaths not at all.
		raf = 0;
		if (!mind.isCalm() || !things.isStill()) wake(true);
		else if (cat.body.full > 0.01) timer = setTimeout(wake, 20, true);
		else timer = setTimeout(() => { mind.stir(); wake(); }, between(400, 1500));
	}
	function wake(goesOn) {
		if (!mind || raf || !isSeen || document.hidden) return;
		clearTimeout(timer);
		if (goesOn !== true) last = performance.now();
		raf = requestAnimationFrame(tick);
	}
	function flee([x, y]) {
		if (isGone) return;
		isGone = true; // also when she was still on her way
		if (!mind) return;
		mind.flee([x / unit(), (things.floor().y - y) / unit()]);
		wake();
	}
	function end() {
		isGone = true;
		things.keep(false);
		cancelAnimationFrame(raf);
		clearTimeout(timer);
		resized.disconnect();
		shown.disconnect();
		drawing?.end();
		box?.remove();
		raf = 0;
		drawing = mind = canvas = null;
	}
	const resized = new ResizeObserver(wake), shown = new IntersectionObserver(([{ isIntersecting }]) => { isSeen = isIntersecting; wake(); });
	resized.observe(panel);
	shown.observe(panel);
	document.addEventListener("visibilitychange", wake, { signal });
	signal?.addEventListener("abort", end);

	return {
		load, come, flee, wake,
		// for the tests
		look: () => ({ isGone, isHere: Boolean(mind), resting: !raf, x: cat && cat.body.x * unit(), speed: cat?.body.speed, ...mind?.look() }),
	};
}
