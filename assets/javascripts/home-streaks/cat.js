// The cat. When the hint has let the ball out, it runs in from the edge of the panel and plays with it: it lies in
// wait, taps it or pounces on it, and goes after it. After a few rounds it sits down and looks at who is there. As soon
// as something else falls out of a tear it takes fright and runs off. It is a sheet of pictures (models/streaks/cat.py).
const SHEET = "/assets/images/streaks/cat.webp?v=2", ACROSS = 8;
// The first picture of each thing it does, and how many there are.
const DOES = {
	run: [0, 12], walk: [12, 12], ready: [24, 2], crouch: [26, 6], bat: [32, 6], pounce: [38, 5], turn: [43, 3], down: [46, 3],
	sit: [49, 8], look: [57, 2], blink: [59, 2], up: [61, 2], fright: [63, 3],
};
// Seconds that a picture stays, or that each of them does. A turn is three pictures, and then two of them mirrored.
const BEAT = { ready: 0.3, bat: 0.05, pounce: [0.08, 0.09, 0.09, 0.05, 0.2], turn: 0.045, down: 0.07, sit: 0.14, look: 0.1, up: 0.12, fright: [0.06, 0.14, 0.06] };
const TURNS = [0, 1, 2, 1, 0];
// Lengths are in tenths of a meter, and one is so many px next to the other things. MIDDLE is what it turns
// around, in a picture that starts at LEFT and is WIDE by HIGH, with the floor UNDER from its lower edge.
const LONG = 32, SMALLEST = 0.68, WIDE = 8.1, HIGH = 5.27, LEFT = 3.2, UNDER = 0.12, MIDDLE = 1.3;
// How far ahead of its middle its paw meets the ball best, and at least and at most, and how high it can reach.
const REACH = 2.3, NEAR = 0.8, FAR = 3.6, ABOVE = 1.7;
const LEAP = 1.9, LANDS = 1.9; // how much further away it lies in wait to pounce, and where its paws come down
const STRIDE = { run: 6.94, walk: 1.77 }; // how far it comes in one round of the pictures, so that no paw slides
const FAST = 17, FLEES = 25, STALKS = 3.2, GAINS = 46; // per second, and how quickly it gets there
const COMES = 950, ROUNDS = 5, AGAIN = 3; // ms after the ball, and how often it plays with it, the first time and after someone moved it
const WATCHES = 2.3; // seconds that it still looks at the ball when it has sat down

const between = (low, high) => low + Math.random() * (high - low);
const clamp = (x, low, high) => Math.min(Math.max(x, low), high);

// things: what lies in the panel (things.js), and with it the ball.
export function createCat({ panel, before, things, signal }) {
	let picture = null, box = null, canvas = null, paint = null, raf = 0, timer = 0, last = 0, isGone = false, shown = "", waits = null;
	const cat = { x: 0, way: 1, speed: 0, does: "run", part: 0, since: 0, lasts: 0, rounds: ROUNDS, hit: false, leaps: false, leap: 0 };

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

	const takes = (does) => [BEAT[does]].flat().reduce((sum, one) => sum + one, 0) * (Array.isArray(BEAT[does]) ? 1 : does === "turn" ? TURNS.length : DOES[does][1]);
	// Which of its pictures it is at.
	function at() {
		const { does, since, part } = cat, beat = BEAT[does], count = does === "turn" ? TURNS.length : DOES[does][1];
		if (!beat) return Math.floor(part * count) % count;
		if (does === "sit") return Math.floor(since / beat) % count;
		if (!Array.isArray(beat)) return Math.min(Math.floor(since / beat), count - 1);
		let k = 0;
		for (let left = since - beat[0]; left > 0 && k < count - 1; left -= beat[k]) k++;
		return k;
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
	const settle = () => { cat.speed = 0; start("down"); };
	// Turns around on the spot, by way of who looks at it. It slides on a little when it was running.
	function turns(dt) {
		cat.x += cat.goesOn * dt;
		cat.goesOn *= Math.exp(-13 * dt);
		if (!cat.hit && at() > 2) { cat.hit = true; cat.way *= -1; }
		if (cat.since > takes("turn")) start("walk");
	}
	const turn = () => { cat.goesOn = cat.way * cat.speed; cat.speed = 0; start("turn"); };

	function flees(dt) {
		if (cat.does === "fright") {
			if (cat.since < takes("fright")) return;
			if (cat.way !== cat.goes) return turn();
		}
		if (cat.does === "turn") { cat.since += dt; return turns(dt); } // twice as fast
		if (cat.speed < 8 * unit()) cat.speed = 8 * unit();
		go(FLEES * unit(), dt);
		if (cat.x < -5 * unit() || cat.x > things.room().width + 5 * unit()) end();
	}

	// Off goes the ball. When there is a wall behind it, it is pulled out from there instead.
	function tap(ball, hard) {
		const { ledge } = things.room(), u = unit(), isCornered = (cat.way > 0 ? ledge.left - ball.x : ball.x) < 1.8 * u;
		cat.rounds--;
		if (isCornered) things.tap(-cat.way * between(8, 12) * u, -between(9, 13) * u);
		else things.tap(cat.way * between(5, 10) * hard * u, -between(3, 9) * hard * u);
	}

	function plays(dt) {
		const ball = things.ball(), u = unit();
		if (!ball) return cat.goes = cat.way, flees(dt); // it was cleared away, so there is nothing to stay for
		const { width, height, ledge } = things.room(), far = (ball.x - cat.x) * cat.way, isHigh = height - ball.y > ABOVE * u, isSlow = Math.hypot(ball.vx, ball.vy) < 40;
		const isOut = ball.held || (isHigh && ball.rests), canTap = far > NEAR * u && far < FAR * u && !isHigh && !ball.held, stands = (REACH + (cat.leaps ? LEAP : 0)) * u;

		switch (cat.does) {
			case "turn": return turns(dt);
			case "bat":
				if (!cat.hit && at() >= 3) {
					cat.hit = true;
					if (canTap) tap(ball, 1);
				}
				if (cat.since > takes("bat")) start("ready", between(0.12, 0.35));
				return;
			case "pounce":
				if (at() > 0 && !cat.hit) cat.x += (cat.way * cat.leap * dt) / 0.18; // while it is in the air
				if (!cat.hit && at() >= 3) {
					cat.hit = true;
					if (canTap) tap(ball, 0.75);
				}
				if (cat.since > takes("pounce")) start("ready", between(0.1, 0.3));
				return;
			case "crouch":
				cat.part += dt * (cat.lasts - cat.since < 0.55 ? 2.4 : 0.7); // it wriggles before it goes
				if (cat.since < cat.lasts && far > 0 && far < 6 * u) return;
				if (cat.leaps && Math.hypot(ball.vx, ball.vy) < 150 && !isHigh && !isOut && far > (LANDS + 0.4) * u && far < (LANDS + 3) * u) {
					start("pounce");
					cat.leap = far + ball.vx * cat.way * 0.2 - LANDS * u; // to where it will be
					return;
				}
				if (canTap) return start("bat");
				return isOut ? settle() : start("walk");
			case "ready":
				if (cat.since < cat.lasts && far > 0 && far < 5 * u) return;
				cat.leaps = Math.random() < 0.6;
				return cat.rounds <= 0 || isOut ? settle() : start("walk");
			case "down":
				if (cat.since > takes("down")) start("sit");
				return;
			case "sit": case "up": case "look": case "blink": {
				// It watches the ball. When someone has moved it and let go, the game starts again.
				if (far < -1.5 * u && ball.held) return turn(), cat.wants = true;
				if (ball.held) cat.wants = true;
				else if (cat.wants && !isHigh) { Object.assign(cat, { wants: false, rounds: AGAIN, leaps: false }); return start("walk"); }
				const does = height - ball.y > 4 * u ? "up" : cat.does === "look" && !cat.wants ? "look" : "sit";
				if (does !== cat.does) start(does);
				else if (does === "sit" && !cat.wants && ball.rests && cat.since > WATCHES) start("look");
				return;
			}
		}

		// After the ball, to where that will be in a moment.
		const ahead = far + ball.vx * cat.way * 0.2 - stands;
		if (isOut) { go(0, dt); if (cat.speed < u) settle(); return; }
		if (far < NEAR * u) {
			// The ball is under it or behind it. It turns when it is clear of the ball, or else goes on a little first.
			const front = cat.way > 0 ? ledge.left - cat.x : cat.x;
			if (far < -1.1 * u || front < 3.2 * u) turn();
			else go(STALKS * 1.6 * u, dt);
			return;
		}
		if (ahead < 0.25 * u && far < (cat.leaps ? stands + u : FAR * u)) {
			go(0, dt);
			if (cat.speed > 2 * u) return;
			cat.speed = 0;
			if (cat.rounds <= 0) return isSlow ? settle() : start("ready", 0.4);
			return isSlow || cat.leaps ? start("crouch", between(0.7, 1.4)) : start("bat");
		}
		go(clamp(ahead * 4.2, STALKS * u, FAST * u), dt);
	}

	function draw() {
		const { does, x, way } = cat, [first] = DOES[does], u = unit(), { height } = things.room(), middle = LEFT + MIDDLE;
		const which = first + (does === "turn" ? TURNS[at()] : at());
		canvas.style.width = `${WIDE * u}px`;
		canvas.style.transformOrigin = `${(middle / WIDE) * 100}% 100%`;
		canvas.style.transform = `translate(${x - middle * u}px, ${height - (HIGH - UNDER) * u}px) scaleX(${way})`;
		if (shown === which) return;
		shown = which;
		const { width: w, height: h } = canvas, per = w / WIDE;
		paint.clearRect(0, 0, w, h);
		// Its shadow on the floor.
		paint.save();
		paint.translate((LEFT + MIDDLE) * per, h - UNDER * per);
		paint.scale(does === "turn" ? 0.6 : 1, 0.09);
		const shade = paint.createRadialGradient(0, 0, 0, 0, 0, 2.5 * per);
		shade.addColorStop(0, "rgb(0 0 0 / 0.42)");
		shade.addColorStop(1, "rgb(0 0 0 / 0)");
		paint.fillStyle = shade;
		paint.fillRect(-3 * per, -3 * per, 6 * per, 6 * per);
		paint.restore();
		paint.drawImage(picture, (which % ACROSS) * w, Math.floor(which / ACROSS) * h, w, h, 0, 0, w, h);
	}

	// It sits still in the end, and nothing is worked out then. Now and then it blinks, slowly.
	const isStill = () => cat.does === "look" && !cat.goes && !cat.wants && cat.since > 0.5 && things.isStill();
	function blink() {
		if (!canvas || raf || document.hidden) return;
		const lids = [["blink", 0, 70], ["blink", 0.5, 190], ["blink", 0, 90], ["look", 0, between(4000, 9000)]]; // half shut, shut
		const next = () => {
			const [does, part, stays] = lids.shift();
			Object.assign(cat, { does, part, since: 1 });
			draw();
			timer = setTimeout(lids.length ? next : blink, stays);
		};
		next();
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
		if (!raf) timer = setTimeout(blink, between(1200, 2500));
	}
	function wake() {
		if (!canvas || raf) return;
		clearTimeout(timer);
		if (cat.does === "blink") start("look");
		last = performance.now();
		raf = requestAnimationFrame(tick);
	}
	function flee(at) {
		isGone = true; // also when it was still on its way
		if (!canvas || cat.goes) return;
		cat.goes = at[0] < cat.x ? 1 : -1; // away from it
		cat.speed = 0;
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
