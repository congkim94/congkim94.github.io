// The cat. When the hint has let the ball out, it runs in from the edge of the panel and plays with it: it lies in
// wait, taps it, and goes after it. After a few rounds it sits down and watches it. As soon as something else falls
// out of a tear it takes fright and runs off. It is a sheet of pictures (models/streaks/cat.py).
const SHEET = "/assets/images/streaks/cat.webp?v=1", ACROSS = 8;
// The first picture of each thing it does, and how many there are.
const DOES = { run: [0, 10], walk: [10, 10], ready: [20, 2], crouch: [22, 4], bat: [26, 6], down: [32, 2], sit: [34, 6], blink: [40, 1], up: [41, 2], fright: [43, 3] };
// Lengths are in tenths of a meter, and one is so many px next to the other things. MIDDLE is what it turns
// around, in a picture that starts at LEFT and is WIDE by HIGH, with the floor UNDER from its lower edge.
const LONG = 32, SMALLEST = 0.68, WIDE = 8.1, HIGH = 5.27, LEFT = 3.2, UNDER = 0.12, MIDDLE = 1.3;
const REACH = 2.4, NEAR = 0.8, FAR = 3.7, ABOVE = 1.7; // how far ahead of its middle its paw meets the ball best, and at least and at most, and how high it can reach
const STRIDE = { run: 6.94, walk: 1.77 }; // how far it comes in one round of the pictures, so that no paw slides
const FAST = 17, FLEES = 25, STALKS = 3.2, GAINS = 46; // per second, and how quickly it gets there
const COMES = 950, ROUNDS = 5, AGAIN = 3; // ms after the ball, and how often it taps it, the first time and after someone moved it
const BEAT = { bat: 0.05, down: 0.07, sit: 0.2, crouch: 0.11, fright: 0.07 }; // seconds that a picture stays

const between = (low, high) => low + Math.random() * (high - low);
const clamp = (x, low, high) => Math.min(Math.max(x, low), high);

// things: what lies in the panel (things.js), and with it the ball.
export function createCat({ panel, before, things, signal }) {
	let picture = null, box = null, canvas = null, paint = null, raf = 0, timer = 0, last = 0, isGone = false, shown = "", waits = null;
	const cat = { x: 0, way: 1, speed: 0, does: "run", part: 0, since: 0, lasts: 0, rounds: ROUNDS, hit: false };

	const unit = () => LONG * clamp(things.room().scale, SMALLEST, 1);
	const start = (does, lasts = 0) => Object.assign(cat, { does, lasts, since: 0, part: 0, hit: false });

	async function come() {
		if (isGone || picture || waits) return;
		const sheet = new Image();
		sheet.src = SHEET;
		waits = Promise.all([sheet.decode(), new Promise((done) => setTimeout(done, COMES))]);
		try { await waits; } catch { return; }
		const ball = things.ball();
		if (isGone || signal?.aborted || !ball) return;
		picture = sheet;
		box = Object.assign(document.createElement("div"), { className: "home-split__cat" });
		box.setAttribute("aria-hidden", "true");
		canvas = Object.assign(document.createElement("canvas"), { width: sheet.width / ACROSS });
		canvas.height = Math.round((canvas.width * HIGH) / WIDE);
		paint = canvas.getContext("2d");
		box.append(canvas);
		before.before(box);
		const { width } = things.room();
		cat.way = ball.x > 4 * unit() ? 1 : -1; // from the left, as the year is on the right, unless the ball lies there
		cat.x = cat.way > 0 ? -4 * unit() : width + 4 * unit();
		cat.speed = FAST * unit();
		start("run");
		wake();
	}

	// Goes this fast in the way it faces, on the paws that suit that speed.
	function go(wanted, dt) {
		const u = unit(), gain = GAINS * u * dt;
		cat.speed += clamp(wanted - cat.speed, -gain * 1.6, gain);
		const does = cat.speed > (cat.does === "run" ? 5 : 6.5) * u ? "run" : "walk";
		if (does !== cat.does) start(does);
		cat.x += cat.way * cat.speed * dt;
		cat.part = (cat.part + (cat.speed * dt) / (STRIDE[does] * u)) % 1;
	}
	const isUp = () => cat.does === "run" || cat.does === "walk";
	const settle = () => { cat.speed = 0; start("down"); };

	function flees(dt) {
		if (cat.does === "fright" && cat.since < BEAT.fright * 3.4) return;
		if (cat.does === "fright") { cat.way = cat.goes; cat.speed = 8 * unit(); start("run"); }
		go(FLEES * unit(), dt);
		if (cat.x < -5 * unit() || cat.x > things.room().width + 5 * unit()) end();
	}

	function plays(dt) {
		const ball = things.ball(), u = unit();
		if (!ball) return cat.goes = cat.way, flees(dt); // it was cleared away, so there is nothing to stay for
		const { width, height, ledge } = things.room(), far = (ball.x - cat.x) * cat.way, isHigh = height - ball.y > ABOVE * u, isSlow = Math.hypot(ball.vx, ball.vy) < 40, canTap = far > NEAR * u && far < FAR * u && !isHigh && !ball.held;

		if (cat.does === "bat") {
			if (!cat.hit && cat.since > BEAT.bat * 3) {
				cat.hit = true;
				if (canTap) {
					cat.rounds--;
					// Off it goes. When there is a wall behind it, it is pulled out from there instead.
					const isCornered = (cat.way > 0 ? ledge.left - ball.x : ball.x) < 1.8 * u;
					if (isCornered) things.tap(-cat.way * between(8, 12) * u, -between(9, 13) * u);
					else things.tap(cat.way * between(5, 10) * u, -between(3, 9) * u);
				}
			}
			if (cat.since > BEAT.bat * 6) start("ready", between(0.12, 0.35));
			return;
		}
		if (cat.does === "ready" || cat.does === "crouch") {
			if (cat.since < cat.lasts && far > 0 && far < 5 * u) return;
			if (cat.does === "crouch" && canTap) return start("bat");
			if (cat.rounds <= 0 || ball.held || (isHigh && ball.rests)) return settle();
			start("walk");
		}
		if (cat.does === "down") { if (cat.since > BEAT.down * 2) { start("sit"); cat.seen = [ball.x, ball.y]; } return; }
		if (["sit", "up", "blink"].includes(cat.does)) {
			// It watches the ball. When someone has moved it and let go, the game starts again.
			const does = height - ball.y > 4 * u ? "up" : "sit";
			if (cat.does !== does && cat.does !== "blink") start(does);
			if (far < -1.5 * u) cat.way *= -1;
			if (ball.held) cat.wants = true;
			else if (cat.wants && !isHigh) { cat.wants = false; cat.rounds = AGAIN; start("walk"); }
			return;
		}

		// After the ball, to where that will be in a moment.
		const ahead = far + ball.vx * cat.way * 0.2 - REACH * u;
		if (ball.held || (isHigh && ball.rests)) { go(0, dt); if (cat.speed < u) settle(); return; }
		if (far < NEAR * u) {
			// The ball is under it or behind it. It turns when it is clear of the ball, or else goes on a little first.
			const front = cat.way > 0 ? ledge.left - cat.x : cat.x;
			if (far < -1.1 * u || front < 3.2 * u) { cat.way *= -1; cat.speed *= 0.3; }
			else go(STALKS * 1.6 * u, dt);
			return;
		}
		if (ahead < 0.25 * u && far < FAR * u) {
			go(0, dt);
			if (cat.speed > 2 * u) return;
			cat.speed = 0;
			if (cat.rounds <= 0) return isSlow ? settle() : start("ready", 0.4);
			return isSlow ? start("crouch", between(0.5, 1.3)) : start("bat");
		}
		go(clamp(ahead * 4.2, STALKS * u, FAST * u), dt);
		cat.x = clamp(cat.x, -5 * u, width + 5 * u);
	}

	function draw() {
		const { does, part, since, x, way } = cat, [first, count] = DOES[does], u = unit(), { height } = things.room();
		const one = isUp() ? Math.floor(part * count) : does === "crouch" ? Math.floor(since / BEAT.crouch) % count : does === "ready" ? 0
			: does === "sit" ? (since < 6 * BEAT.sit * 2 ? Math.floor(since / BEAT.sit) % count : 0) : Math.min(Math.floor(since / (BEAT[does] || 0.35)), count - 1);
		const which = first + one, wide = WIDE * u, high = HIGH * u, middle = LEFT + MIDDLE;
		canvas.style.width = `${wide}px`;
		canvas.style.transformOrigin = `${(middle / WIDE) * 100}% 100%`;
		canvas.style.transform = `translate(${x - middle * u}px, ${height - high + UNDER * u}px) scaleX(${way})`;
		if (shown === which) return;
		shown = which;
		const { width: w, height: h } = canvas, per = w / WIDE;
		paint.clearRect(0, 0, w, h);
		// Its shadow on the floor.
		paint.save();
		paint.translate((LEFT + (does === "sit" || does === "up" || does === "blink" ? 1.2 : 1.3)) * per, h - UNDER * per);
		paint.scale(1, 0.09);
		const shade = paint.createRadialGradient(0, 0, 0, 0, 0, 2.5 * per);
		shade.addColorStop(0, "rgb(0 0 0 / 0.42)");
		shade.addColorStop(1, "rgb(0 0 0 / 0)");
		paint.fillStyle = shade;
		paint.fillRect(-3 * per, -3 * per, 6 * per, 6 * per);
		paint.restore();
		paint.drawImage(picture, (which % ACROSS) * w, Math.floor(which / ACROSS) * h, w, h, 0, 0, w, h);
	}

	// It sits still in the end, and nothing is worked out then. Now and then it blinks.
	const isStill = () => cat.does === "sit" && !cat.goes && cat.since > 6 * BEAT.sit * 2 && !cat.wants && things.isStill();
	function blink() {
		if (!canvas || raf || document.hidden) return;
		cat.does = "blink"; draw();
		timer = setTimeout(() => { cat.does = "sit"; draw(); timer = setTimeout(blink, between(4000, 9000)); }, 150);
	}
	function tick(now) {
		const dt = clamp((now - last) / 1000, 0, 0.05);
		last = now;
		cat.since += dt;
		if (cat.goes) flees(dt);
		else plays(dt);
		if (!canvas) return;
		draw();
		raf = isStill() ? 0 : requestAnimationFrame(tick);
		if (!raf) timer = setTimeout(blink, between(2500, 5000));
	}
	function wake() {
		if (!canvas || raf) return;
		clearTimeout(timer);
		if (cat.does === "blink") cat.does = "sit";
		last = performance.now();
		raf = requestAnimationFrame(tick);
	}
	function flee(at) {
		isGone = true; // also when it was still on its way
		if (!canvas || cat.goes) return;
		cat.goes = at[0] < cat.x ? 1 : -1; // away from it
		cat.way = -cat.goes; // it looks there first
		start("fright");
		wake();
	}
	function end() {
		isGone = true;
		cancelAnimationFrame(raf);
		clearTimeout(timer);
		resized.disconnect();
		box?.remove();
		raf = 0;
		canvas = null;
	}
	const resized = new ResizeObserver(wake);
	resized.observe(panel);
	signal?.addEventListener("abort", end);

	return { come, flee, wake, look: () => ({ ...cat, isGone, isHere: Boolean(canvas), resting: !raf }) };
}
