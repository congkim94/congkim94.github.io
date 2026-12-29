// The things that fall out of a tear. Each comes out as light, takes its own colors, and drops to the foot of
// the panel, where they pile up. They are pictures (models/streaks), and circles when they bump into each other.
import { shapes } from "./shapes.js?v=7";
import { createCloth } from "./cloth.js?v=5";

// How long the longer side is, px, and how much each jumps. The first is what the hint lets out. The last number
// is how much the air holds it up, for what is light and soft (cloth.js).
// The shirt is put aside for now. This brings it back: ["shirt", 196, 0.02, false, 5]
const THINGS = [
	["ball", 29, 0.66], ["passport", 54, 0.16], ["racket", 204, 0.22], ["cap", 86, 0.1, false, 2.4], ["macbook", 128, 0.1], ["ball", 29, 0.66],
	["boot", 98, 0.12], ["roller", 98, 0.3], ["manta", 88, 0.1, false, 2.4], ["bike", 204, 0.18], ["tabi", 100, 0.14], ["pixel", 60, 0.14], ["aer", 122, 0.08],
	["boot", 98, 0.12, true], ["bomber", 188, 0.05, false, 2.4], ["sony", 108, 0.12], ["suitcase", 152, 0.12], ["tabi", 100, 0.14, true], ["ball", 29, 0.66],
];
// How far each gives way when it hits something, before it springs back. What isn't here is hard, or soft all through:
const GIVES = { ball: 0.14, aer: 0.085, tabi: 0.06, boot: 0.055, roller: 0.03 };
// see cloth.js. What is large enough is only worked out every other step. The sleeves of the shirt come off its sides, and the brim of the cap is stiffer than the rest.
const SOFT = {
	shirt: { cells: [14, 20], flat: 0.76, limp: 1, every: 2, spans: 110, seams: [[0.146, 0.105, 0.47], [0.872, 0.9, 0.43]] },
	bomber: { cells: [13, 10], flat: 0.82, limp: 0.25, spans: 110, every: 2, firm: () => 0.055 },
	cap: { cells: [10, 7], flat: 0.84, limp: 0.1, firm: (u, v) => (u > 0.5 && v > 0.55 ? 0.24 : 0.075) },
	manta: { cells: [12, 7], flat: 0.8, limp: 0.15, firm: () => 0.055 },
};
const SPRING = 520, CALMS = 19;
const FULL = 0.42; // how much of the room under the words they fill, at most
const SMALLEST = 0.5; // of their size, where there is little room
const FALLS = 1900, STEP = 1 / 120, TIMES = 8; // px/s², seconds, and how often each touch is looked at in a step
const GRIP = 0.45, SINK = 1.2; // friction, and the px that they may lie in each other
const COMES = 0.5, LEAVES = 0.35; // seconds
const RESTS = 0.5, STAYS = 3.5; // one that went no further than so many px in so many seconds has come to rest
const HIT = 80; // px/s. What hits harder than this wakes what it hits

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
const slow = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;

// ledge: what they come to rest on besides the floor. under: what they don't pile up over.
export function createThings({ panel, after, ledge, under, light, motionOk }) {
	const canvas = Object.assign(document.createElement("canvas"), { className: "home-split__things" });
	canvas.setAttribute("aria-hidden", "true");
	after.after(canvas);
	const paint = canvas.getContext("2d"), pictures = {};
	let things = [], next = 0, room = null, raf = 0, last = 0, left = 0, waits = 0, tried = false;

	const load = () => Promise.all([...new Set(THINGS.map(([name]) => name))].map((name) => {
		const picture = new Image();
		picture.src = `/assets/images/streaks/${name}.webp?v=7`;
		return picture.decode().then(() => { pictures[name] = { picture, shade: soft(picture), lit: {} }; }, () => {});
	}));
	// Only its outline, in one color. And a soft one, for the shadow: that of the picture, which itself is out of sight.
	const PAD = 24;
	function lit(one, color) {
		if (one.lit[color]) return one.lit[color];
		const { width, height } = one.picture, made = Object.assign(document.createElement("canvas"), { width, height }), on = made.getContext("2d");
		on.drawImage(one.picture, 0, 0);
		on.globalCompositeOperation = "source-in";
		on.fillStyle = color;
		on.fillRect(0, 0, width, height);
		return (one.lit[color] = made);
	}
	function soft(picture) {
		const width = picture.width + PAD * 2, height = picture.height + PAD * 2, made = Object.assign(document.createElement("canvas"), { width, height }), on = made.getContext("2d");
		Object.assign(on, { shadowColor: "#000", shadowBlur: 18, shadowOffsetX: width * 2 });
		on.drawImage(picture, PAD - width * 2, PAD);
		return made;
	}

	function measure() {
		const { clientWidth: width, clientHeight: height } = panel;
		if (!width || !height) return;
		const dots = Math.min(window.devicePixelRatio || 1, 2), foot = panel.getBoundingClientRect();
		Object.assign(canvas, { width: Math.round(width * dots), height: Math.round(height * dots) });
		const inPanel = (element) => { const { left: x, top, right, bottom } = element.getBoundingClientRect(); return { left: x - foot.left, top: top - foot.top, right: right - foot.left, bottom: bottom - foot.top }; };
		const top = inPanel(under).bottom + 14, year = inPanel(ledge);
		const all = THINGS.reduce((sum, [name, long]) => sum + shapes[name].body * long * long, 0);
		const scale = clamp(Math.sqrt((width * (height - top) * FULL) / all), SMALLEST, 1);
		room = { width, height, dots, top, scale, ledge: { left: year.left - 9, right: width + 200, top: year.top - 9 } };
		for (const thing of things) fit(thing);
		rouse();
		wake();
	}
	function fit(thing) {
		const { shape, long } = thing, size = long * room.scale;
		if (thing.cloth) Object.assign(thing, { cloth: null, lay: false }); // it comes down once more, in its new size
		thing.size = size;
		// One over its mass, and over how hard it is to turn. When it rests it can't be moved.
		thing.light = 1 / (shape.body * size * size);
		thing.loose = thing.light / (shape.turn * size * size);
		thing.circles = shape.circles.map(([x, y, r]) => [(thing.flip ? -x : x) * size, y * size, r * size]);
		thing.reach = Math.max(...thing.circles.map(([x, y, r]) => Math.hypot(x, y) + r));
	}

	// Where each of its circles is now. It grows as it comes out, and so do they.
	function place(thing) {
		const cos = Math.cos(thing.angle), sin = Math.sin(thing.angle), grown = thing.grown;
		thing.at = thing.circles.map(([x, y, r]) => [(x * cos - y * sin) * grown, (x * sin + y * cos) * grown, r * grown]);
	}
	// Those that lie still aren't worked out, nor is cloth drawn anew, until something near them moves.
	const rouse = (some = things) => { for (const thing of some) if (thing.rests) Object.assign(thing, { rests: false, since: 0, awake: thing.slept > 1 ? 0 : thing.awake, slept: 0, from: [thing.x, thing.y, thing.angle] }); };
	const beside = (one) => things.filter((other) => other !== one && other.rests && Math.abs(one.x - other.x) < one.reach + other.reach && Math.abs(one.y - other.y) < one.reach + other.reach
		&& one.at.some(([px, py, pr]) => other.at.some(([qx, qy, qr]) => (one.x + px - other.x - qx) ** 2 + (one.y + py - other.y - qy) ** 2 < (pr + qr + 4) ** 2)));
	const fixed = (thing) => !thing || thing.rests || thing.cloth;
	const eases = (thing) => (fixed(thing) ? 0 : thing.light), turns = (thing) => (fixed(thing) ? 0 : thing.loose);
	const solid = (thing) => thing.age > COMES * 0.5 && !thing.leaving;
	function give(thing, x, y, speed) {
		if (!thing || !GIVES[thing.name]) return;
		const far = GIVES[thing.name] * Math.min(speed / 750, 1);
		if (far > Math.abs(thing.pressed)) Object.assign(thing, { pressing: far * 26, pressedBy: [x, y] });
	}
	function touches() {
		const found = [];
		const woken = new Set();
		const add = (a, b, nx, ny, px, py, deep) => {
			if (deep <= 0 || (fixed(a) && fixed(b))) return;
			const ax = px - a.x, ay = py - a.y, bx = b ? px - b.x : 0, by = b ? py - b.y : 0;
			const per = (x, y) => { const p = ax * y - ay * x, q = bx * y - by * x; return 1 / (eases(a) + eases(b) + p * p * turns(a) + q * q * turns(b)); };
			const touch = { a, b, nx, ny, ax, ay, bx, by, hard: per(nx, ny), rough: per(-ny, nx), pushed: 0, rubbed: 0 };
			const speed = along(touch, nx, ny);
			if (speed < -HIT) for (const one of [a, b]) if (one?.rests) woken.add(one);
			if (speed < -HIT) { give(a, nx, ny, -speed); give(b, -nx, -ny, -speed); }
			touch.wants = Math.max(speed < -90 ? -speed * Math.max(a.jumps, b ? b.jumps : 0) : 0, Math.min(Math.max(deep - SINK, 0) * 14, 160));
			found.push(touch);
		};
		const { width, height, ledge: { left: from, top } } = room;
		things.forEach((a, i) => {
			if (a.leaving) return;
			if (!a.cloth) for (const [cx, cy, r] of a.at) {
				const x = a.x + cx, y = a.y + cy;
				add(a, null, 1, 0, x - r, y, r - x);
				add(a, null, -1, 0, x + r, y, x + r - width);
				add(a, null, 0, -1, x, y + r, y + r - height);
				// The year, which is a box in the corner.
				const nx = Math.max(from - x, 0), ny = Math.max(top - y, 0), far = Math.hypot(nx, ny);
				if (far > 0 && far < r) add(a, null, -nx / far, -ny / far, x + nx, y + ny, r - far);
				else if (far === 0) add(a, null, x - from < y - top ? -1 : 0, x - from < y - top ? 0 : -1, x, y, r + Math.min(x - from, y - top));
			}
			if (!solid(a) || (a.cloth && !a.lay)) return;
			for (let k = i + 1; k < things.length; k++) {
				const b = things[k]; // it came later. Cloth holds what falls on it, but doesn't press on what it lies on
				if (!solid(b) || b.cloth || Math.hypot(a.x - b.x, a.y - b.y) > a.reach + b.reach) continue;
				for (const [px, py, pr] of a.at) for (const [qx, qy, qr] of b.at) {
					const dx = a.x + px - b.x - qx, dy = a.y + py - b.y - qy, far = Math.hypot(dx, dy) || 1e-6;
					if (far < pr + qr) add(a, b, dx / far, dy / far, b.x + qx + (dx / far) * qr, b.y + qy + (dy / far) * qr, pr + qr - far);
				}
			}
		});
		if (!woken.size) return found;
		rouse(woken);
		return touches();
	}
	const along = ({ a, b, ax, ay, bx, by }, x, y) => (a.vx - a.spin * ay - (b ? b.vx - b.spin * by : 0)) * x + (a.vy + a.spin * ax - (b ? b.vy + b.spin * bx : 0)) * y;
	function push({ a, b, ax, ay, bx, by }, x, y) {
		a.vx += x * eases(a); a.vy += y * eases(a); a.spin += (ax * y - ay * x) * turns(a);
		if (b) { b.vx -= x * eases(b); b.vy -= y * eases(b); b.spin -= (bx * y - by * x) * turns(b); }
	}
	function step() {
		for (const thing of things) {
			thing.age += STEP;
			if (thing.leaving) thing.leaving += STEP / LEAVES;
			thing.pressing += (-thing.pressed * SPRING - thing.pressing * CALMS) * STEP;
			thing.pressed += thing.pressing * STEP;
			if (Math.abs(thing.pressed) < 0.002 && Math.abs(thing.pressing) < 0.05) thing.pressed = thing.pressing = 0;
			if (thing.rests || thing.cloth) continue;
			thing.grown = 0.24 + 0.76 * slow(thing.age / COMES);
			thing.vy += FALLS * STEP * clamp(thing.age / COMES - 0.2, 0, 1); // it hangs in the opening for a moment
			if (thing.air) thing.vy *= Math.exp(-thing.air * STEP);
			place(thing);
		}
		const found = touches();
		things.forEach((thing, i) => {
			if (SOFT[thing.name] && !thing.cloth && thing.age > COMES) loosen(thing);
			if (!thing.cloth || thing.rests) return;
			const { every = 1 } = SOFT[thing.name];
			if (every === 2 && (thing.turn = !thing.turn)) return;
			const solids = things.flatMap((other, k) => (k === i || other.leaving || (other.cloth && !other.lay) || !solid(other) ? [] : [{ thing: other, under: k < i }]));
			thing.cloth.step(STEP * every, solids, room, FALLS, thing.air);
			lie(thing);
		});
		for (let i = 0; i < TIMES; i++) for (const touch of found) {
			const { nx, ny, hard, rough } = touch, before = touch.pushed, rubbed = touch.rubbed;
			touch.pushed = Math.max(before + (touch.wants - along(touch, nx, ny)) * hard, 0);
			push(touch, nx * (touch.pushed - before), ny * (touch.pushed - before));
			touch.rubbed = clamp(rubbed - along(touch, -ny, nx) * rough, -GRIP * touch.pushed, GRIP * touch.pushed);
			push(touch, -ny * (touch.rubbed - rubbed), nx * (touch.rubbed - rubbed));
		}
		for (const thing of things) {
			if (thing.rests) { // two that wake each other over and over count as awake all along
				thing.slept += STEP;
				continue;
			}
			if (!thing.cloth) {
				const slowed = thing.age > COMES && Math.max(Math.hypot(thing.vx, thing.vy), Math.abs(thing.spin) * thing.reach) < 26 ? 0.9 : 0.9985;
				thing.vx *= slowed; thing.vy *= slowed; thing.spin *= slowed * 0.9985;
				thing.x += thing.vx * STEP; thing.y += thing.vy * STEP; thing.angle += thing.spin * STEP;
			}
			const { x, y, angle, from } = thing;
			thing.since += STEP;
			thing.awake += STEP;
			// The soft ones could go on settling for ever, so the longer it takes the sooner it is enough.
			const near = thing.cloth ? STAYS * (2.5 + thing.awake * 2) : STAYS * Math.max(thing.awake / 3, 1);
			if (!from || Math.hypot(x - from[0], y - from[1]) + Math.abs(angle - from[2]) * thing.reach > near) {
				if (from && thing.age > COMES && thing.since < 0.2) rouse(beside(thing)); // it really goes somewhere, and may have held them
				Object.assign(thing, { from: [x, y, angle], since: 0 });
			}
			else if (thing.since > RESTS && thing.age > COMES) Object.assign(thing, { rests: true, lay: true, vx: 0, vy: 0, spin: 0 });
		}
		if (things.some((thing) => thing.leaving >= 1)) {
			for (const thing of things) if (thing.leaving >= 1) rouse(beside(thing)); // what lay on it comes down
			things = things.filter((thing) => !(thing.leaving >= 1));
		}
		// Too high: the first one goes, and the rest comes down. When that has lain down and it wasn't enough, the one goes that sticks out.
		waits = things.some((thing) => thing.leaving || !(thing.rests || thing.age < COMES)) ? 0.25 : waits - STEP;
		if (waits <= 0) leave();
	}
	// It has come out, and is cloth from now on.
	function loosen(thing) {
		const { name, x, y, angle, flip, size, shape, vx, vy, spin } = thing, { picture } = pictures[name], part = size / Math.max(picture.width, picture.height);
		const cos = Math.cos(angle), sin = Math.sin(angle), at = (px, py) => { const dx = (px - shape.middle[0] * size) * (flip ? -1 : 1), dy = py - shape.middle[1] * size; return [x + dx * cos - dy * sin, y + dx * sin + dy * cos]; };
		thing.cloth = createCloth({ picture, width: picture.width * part, height: picture.height * part, ...SOFT[name], place: at });
		const each = STEP * (SOFT[name].every || 1);
		for (const one of thing.cloth.nodes) { one.px = one.x - (vx - spin * (one.y - y)) * each; one.py = one.y - (vy + spin * (one.x - x)) * each; }
		Object.assign(thing, { vx: 0, vy: 0, spin: 0, angle: 0 });
		lie(thing);
	}
	function lie(thing) {
		[thing.x, thing.y] = thing.cloth.middle();
		thing.at = thing.cloth.holds().map(([x, y, r]) => [x - thing.x, y - thing.y, r]);
		thing.reach = Math.max(...thing.at.map(([x, y, r]) => Math.hypot(x, y) + r));
		thing.moved = true;
	}
	function leave() {
		const out = things.find(isTooHigh), goes = tried ? out : out && things[0];
		tried = Boolean(goes) && !tried;
		if (goes) goes.leaving = 0.001;
	}

	const top = (thing) => (thing.cloth ? thing.cloth.top() : thing.y + Math.min(...thing.at.map(([, y, r]) => y - r)));
	const isTooHigh = (thing) => thing.rests && top(thing) < room.top;
	const isStill = () => things.every((thing) => thing.rests && !thing.leaving && !thing.pressed) && !things.some(isTooHigh);

	function draw() {
		const { width, height, dots } = room;
		paint.setTransform(dots, 0, 0, dots, 0, 0);
		paint.clearRect(0, 0, width, height);
		for (const thing of things) {
			const { name, x, y, angle, flip, size, grown, age, leaving, shape, color, cloth, pressed, pressedBy: [nx, ny], reach } = thing;
			if (cloth) {
				cloth.draw(paint, dots, leaving ? 1 - leaving : 1, thing.moved);
				thing.moved = false;
				continue;
			}
			const one = pictures[name], part = size / Math.max(one.picture.width, one.picture.height), [mx, my] = shape.middle, glow = 1 - slow((age - 0.06) / COMES);
			const big = grown * (leaving ? 1 - 0.3 * leaving : 1), gone = leaving ? 1 - leaving : 1, [w, h] = [one.picture.width * part, one.picture.height * part], pad = PAD * part;
			// Pressed flat where it hit, it is as much wider.
			const turn = (down) => {
				paint.setTransform(dots, 0, 0, dots, (x - nx * pressed * reach * 0.6) * dots, (y + down - ny * pressed * reach * 0.6) * dots);
				if (pressed) { const to = Math.atan2(ny, nx); paint.rotate(to); paint.scale(1 - pressed, 1 + pressed * 0.5); paint.rotate(-to); }
				paint.rotate(angle);
				paint.scale(flip ? -big : big, big);
			};
			turn(4);
			paint.globalAlpha = 0.34 * gone * (1 - glow);
			paint.drawImage(one.shade, -mx * size - pad, -my * size - pad, w + pad * 2, h + pad * 2);
			turn(0);
			paint.globalAlpha = gone * clamp(age / 0.12, 0, 1);
			paint.drawImage(one.picture, -mx * size, -my * size, w, h);
			if (glow > 0.01) {
				paint.globalAlpha *= glow;
				paint.drawImage(lit(one, color), -mx * size, -my * size, w, h);
			}
		}
		paint.globalAlpha = 1;
	}
	function tick(now) {
		left += Math.min((now - last) / 1000, 0.05);
		last = now;
		for (; left >= STEP; left -= STEP) step();
		draw();
		raf = isStill() ? 0 : requestAnimationFrame(tick);
	}
	function wake() {
		if (!things.length || !room) return;
		if (!motionOk) { // they are there at once, and lie still
			for (let i = 0; i < 6 / STEP && !isStill(); i++) step();
			return draw();
		}
		if (raf || document.hidden) return;
		last = performance.now();
		left = 0;
		raf = requestAnimationFrame(tick);
	}
	new ResizeObserver(measure).observe(panel);
	document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); raf = 0; wake(); });
	measure();

	return {
		load,
		// Lets the next one out at a point, px. way is where the tear goes: it swings a little to that side.
		drop([x, y], way = 0) {
			const which = next % THINGS.length, [name, long, jumps, flip = false, air = 0] = THINGS[which];
			if (!pictures[name] || !room) return;
			next++;
			// There is one of each. When it is still there from before, it goes, and comes out again.
			for (const thing of things) if (thing.which === which && !thing.leaving) thing.leaving = 0.001;
			const thing = {
				which, name, long, jumps, flip, air, shape: shapes[name], color: light(), x, y, angle: (Math.random() - 0.5) * (air > 3 ? 0.7 : 1.5),
				vx: way * 60 + (Math.random() - 0.5) * 90, vy: -40, spin: (Math.random() - 0.5) * (air > 3 ? 0.8 : air ? 2.5 : 5), age: 0, grown: 0.24, leaving: 0, pressed: 0, pressing: 0, pressedBy: [0, -1],
				lay: false, cloth: null, rests: false, since: 0, awake: 0, slept: 0, from: null,
			};
			fit(thing);
			place(thing);
			things.push(thing);
			wake();
		},
		// for the tests: seconds that go by, and what there is
		pass(seconds) { cancelAnimationFrame(raf); raf = 0; let gone = 0; for (; gone < seconds && !isStill(); gone += STEP) step(); draw(); return gone; },
		look: () => ({ room, resting: !raf, things: things.map(({ name, x, y, angle, at, age, rests }) => ({ name, rests, x, y, angle, age, top: y + Math.min(...at.map(([, cy, r]) => cy - r)), bottom: y + Math.max(...at.map(([, cy, r]) => cy + r)), left: x + Math.min(...at.map(([cx, , r]) => cx - r)), right: x + Math.max(...at.map(([cx, , r]) => cx + r)) })) }),
	};
}
