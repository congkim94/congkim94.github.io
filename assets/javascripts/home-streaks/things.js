// The things that fall out of a tear. Each slides through it from the other side (through.js), and drops to a free place on the
// floor (floor.js). What is flat falls over and lies there, and the rest stands. Only when the floor is full they pile
// up. They are pictures (models/streaks), and circles when they bump into each other.
import { shapes } from "./shapes.js?v=8";
import { SETTLES, closest, createLies, nearest, ways } from "./lies.js?v=1";
import { createCloth } from "./cloth.js?v=8";
import { TILT, createFloor, nearness, seats } from "./floor.js?v=2";
import { draw as drawThrough } from "./through.js?v=2";

// How long the longer side is, px, and how much each jumps. The first is what the hint lets out. The last number
// is how much the air holds it up, for what is light (the soft ones are in cloth.js).
// The shirt is put aside for now. This brings it back: ["shirt", 196, 0.02, false, 5]
const THINGS = [
	["ball", 29, 0.66], ["passport", 54, 0.16, false, 1.4], ["racket", 204, 0.22], ["cap", 86, 0.1, false, 2.4], ["macbook", 128, 0.1], ["ball", 29, 0.66],
	["boot", 98, 0.12], ["roller", 98, 0.3], ["manta", 88, 0.1, false, 2.4], ["bike", 204, 0.18], ["tabi", 100, 0.14], ["pixel", 60, 0.14], ["aer", 122, 0.08],
	["boot", 98, 0.12, true], ["bomber", 188, 0.05, false, 2.4], ["sony", 108, 0.12], ["suitcase", 152, 0.12], ["tabi", 100, 0.14, true], ["ball", 29, 0.66],
];
// What they are made of. kg: how heavy the real one is. grips: how well it holds on to what it lies on, from slick
// metal to rubber. dulls: how much of a jump it swallows when something lands on it.
// What is flat doesn't stand. lies: how thick it is then, px at its full size. It lies in one of the ways that there are pictures of
// (lying.js), or else no further from upright than turns, radians. deep: how far the others go back, in parts of their longer side.
const MADE = {
	ball: { kg: 0.06, grips: 0.6, deep: 1 }, passport: { kg: 0.04, grips: 0.4, lies: 2 }, racket: { kg: 0.3, grips: 0.4, lies: 5 }, cap: { kg: 0.1, grips: 0.7, dulls: 0.75, deep: 0.7 },
	macbook: { kg: 1.6, grips: 0.34, lies: 4 }, boot: { kg: 0.8, grips: 0.62, deep: 0.36 }, roller: { kg: 0.5, grips: 0.75, dulls: 0.3, deep: 0.44 }, manta: { kg: 0.06, grips: 0.7, dulls: 0.7, deep: 0.5 },
	bike: { kg: 11, grips: 0.55, lies: 12 }, tabi: { kg: 0.35, grips: 0.62, lies: 22 }, pixel: { kg: 0.19, grips: 0.3, lies: 3 }, aer: { kg: 1.7, grips: 0.6, dulls: 0.5, deep: 0.4 },
	bomber: { kg: 1.3, grips: 0.75, dulls: 0.85, lies: 22 }, sony: { kg: 0.25, grips: 0.5, lies: 18 }, suitcase: { kg: 3.5, grips: 0.36, deep: 0.42 }, shirt: { kg: 0.3, grips: 0.7, dulls: 0.9, lies: 4, turns: 0.9 },
};
const FLOOR = { grips: 0.5, dulls: 0 };
const heft = (kg) => kg ** 0.6; // the bike is 180 times as heavy as a ball. That much would crush the pile, so it is less here
// How far each gives way when it hits something, before it springs back. What isn't here is hard, or soft all through:
const GIVES = { ball: 0.14, aer: 0.085, tabi: 0.06, boot: 0.055, roller: 0.03 };
// see cloth.js. core: which of its circles are its body, by where they are in the picture, and how large they are,
// as the rest is soft. A jacket has its body in the middle, and its hood and sleeves hang from that.
const SOFT = {
	bomber: { cells: [14, 11], flat: 0.8, limp: 0.5, core: [(u, v) => v > 0.36 && u > 0.2 && u < 0.8, 0.94], firm: (u, v) => (v < 0.32 ? 0.09 : u < 0.22 || u > 0.78 ? 0.05 : 0.5) },
	shirt: { cells: [14, 20], flat: 0.76, limp: 1, core: [(u, v) => v > 0.2 && u > 0.2 && u < 0.8, 0.7], firm: (u, v) => (u < 0.2 || u > 0.8 ? 0.01 : 0.05), seams: [[0.146, 0.105, 0.47], [0.872, 0.9, 0.43]] },
	cap: { cells: [10, 7], flat: 0.8, limp: 0.1, core: [() => true, 0.84], firm: (u, v) => (u > 0.5 && v > 0.55 ? 0.6 : 0.22) },
	manta: { cells: [12, 7], flat: 0.86, limp: 0.1, core: [() => true, 0.86], firm: () => 0.24 },
};
const PULL = 19, HARDEST = 2600, STRONG = 90; // how fast the hand draws a thing to it, per second and px/s at most, and how hard, in times its weight
const REACH = 9; // px around a thing that still count as on it, for a finger
const SPRING = 520, CALMS = 19;
const FULL = 0.42; // how much of the room under the words they fill, at most
const SMALLEST = 0.5; // of their size, where there is little room
const FALLS = 1900, STEP = 1 / 120, TIMES = 8; // px/s², seconds, and how often each touch is looked at in a step
const SINK = 0.8; // px that they may lie in each other
const LEAVES = 0.35; // seconds
const WAITS = 0.12; // seconds until it comes, while its light already gets dim
const SHINES = 0.9; // for so many seconds after it came out the light of the tear can be seen on it
const CLEAR = 0.3; // seconds after that until it can come to rest
const SLIMMEST = 12; // px. A tear has to be longer than twice that, or nothing gets through
const RESTS = 0.5, STAYS = 3.5; // one that went no further than so many px in so many seconds has come to rest
const FASTEST = 2800; // px/s
const HIT = 80; // px/s. What hits harder than this wakes what it hits
const PLAY = 0.42, ASIDE = 0.05; // how far back the cat plays, and how much nearer the ball is
const NUDGES = 1.5, SHOVES = 300; // for how many seconds after it came down a thing makes room for itself, and how fast it moves others, px/s
const LIFTED = 40; // px that a thing in the hand is above the floor, as long as it is in front of that

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
const slow = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const mix = (a, b, t) => a + (b - a) * t;
const between = (low, high) => mix(low, high, Math.random());

// ledge: what they don't cover. under: what they don't pile up over. light and dark: the colors of the brightest and of the panel.
// glow: tells how much light comes out of the tears, and from where.
export function createThings({ panel, after, ledge, under, light, dark, glow, motionOk, signal }) {
	const canvas = Object.assign(document.createElement("canvas"), { className: "home-split__things" });
	canvas.setAttribute("aria-hidden", "true");
	after.after(canvas);
	const paint = canvas.getContext("2d"), pictures = {}, floor = createFloor(), lies = createLies({ paint, lit: (one, color) => lit(one, color), loaded: () => { if (room && !raf) draw(); } });
	let things = [], row = THINGS.map((_, k) => k), room = null, raf = 0, last = 0, left = 0, waits = 0, tried = false, hand = null, pressed = new Map(), laid = 0, lamp = 0, plays = false, beats = 0;

	const load = () => Promise.all([...new Set(THINGS.map(([name]) => name))].map((name) => {
		const picture = new Image();
		picture.src = `/assets/images/streaks/${name}.webp?v=7`;
		return picture.decode().then(() => { pictures[name] = { picture, shade: soft(picture), lit: {} }; }, () => {});
	})).then(() => { lies.load(); }); // the first one that falls is a ball, so nothing waits for that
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
		const lines = room && things.map((thing) => floor.line(thing.back));
		room = { width, height, dots, top, scale, ledge: { left: year.left - 9, right: width + 200, top: year.top - 9 } };
		floor.measure({ width, height, scale, year: room.ledge });
		things.forEach((thing, k) => { fit(thing); thing.nudges = NUDGES; if (lines) thing.y += floor.line(thing.back) - lines[k]; });
		rouse();
		wake();
	}
	function fit(thing) {
		const { shape, long } = thing, size = long * room.scale;
		thing.cloth = null; // made anew in its new size
		thing.size = size;
		// One over its mass, and over how hard it is to turn. When it rests it can't be moved.
		thing.light = 1 / heft(MADE[thing.name].kg);
		thing.loose = thing.light / (shape.turn * size * size);
		const [isCore, large] = SOFT[thing.name]?.core || [() => true, 1], [wide, high] = shape.box, [mx, my] = shape.middle;
		thing.circles = shape.circles.filter(([x, y]) => isCore((x + mx) / wide, (y + my) / high)).map(([x, y, r]) => [(thing.flip ? -x : x) * size, y * size, r * size * large]);
		thing.reach = Math.max(...thing.circles.map(([x, y, r]) => Math.hypot(x, y) + r));
		thing.outline = shape.circles.map(([x, y, r]) => [(thing.flip ? -x : x) * size, y * size, r * size]); // with all that is soft
		// For its place on the floor (floor.js).
		const { lies, deep = 0 } = MADE[thing.name];
		thing.lies = lies * room.scale || 0;
		thing.deep = lies ? 9 : deep * size;
		thing.sketch = thing.outline.slice(0, 14);
		thing.seats = lies ? [] : seats(thing.circles);
	}

	// How far it would go down from its middle there, turned like this.
	const lowest = (thing, angle, back) => Math.max(...thing.circles.map(([x, y, r]) => x * Math.sin(angle) + y * Math.cos(angle) + r)) * nearness(back);
	// Where each of its circles is now.
	function place(thing) {
		const cos = Math.cos(thing.angle), sin = Math.sin(thing.angle), big = nearness(thing.back);
		thing.at = thing.circles.map(([x, y, r]) => [(x * cos - y * sin) * big, (x * sin + y * cos) * big, r * big]);
		thing.low = Math.max(...thing.at.map(([, y, r]) => y + r)); // how far it goes down from its middle
		thing.flat = mix(TILT, 1, Math.cos(thing.tips)); // how high it looks, when it falls over backwards
	}
	// Those that lie still aren't worked out, nor is cloth drawn anew, until something near them moves.
	const rouse = (some = things) => { for (const thing of some) if (thing.rests) Object.assign(thing, { rests: false, since: 0, awake: thing.slept > 1 ? 0 : thing.awake, slept: 0, from: [thing.x, thing.y, thing.angle] }); };
	const beside = (one, isAny = false) => things.filter((other) => other !== one && (other.rests || isAny) && meets(one, other) && Math.abs(one.x - other.x) < one.reach + other.reach + 16 && Math.abs(one.y - other.y) < one.reach + other.reach + 16
		&& one.at.some(([px, py, pr]) => other.at.some(([qx, qy, qr]) => (one.x + px - other.x - qx) ** 2 + (one.y + py - other.y - qy) ** 2 < (pr + qr + (SOFT[one.name] || SOFT[other.name] ? 16 : 4)) ** 2)));
	// Two only bump into each other when both stand or fall, and neither is in front of the other, or on its way past it. What is flat
	// and just came out of a tear goes past everything, as it is going to lie on the floor.
	const passes = (thing) => thing.laid || hand?.thing === thing || (thing.plan?.isWhole && thing.lies) || (thing.plan && Math.abs(thing.plan.back - thing.back) > 0.07);
	const meets = (a, b) => {
		if (passes(a) || passes(b)) return false;
		const p = a.deep * nearness(a.back), q = b.deep * nearness(b.back);
		return Math.abs(floor.depth(a.back) + p / 2 - floor.depth(b.back) - q / 2) < (p + q) * 0.4;
	};
	const fixed = (thing) => !thing || thing.rests;
	const eases = (thing) => (fixed(thing) ? 0 : thing.light), turns = (thing) => (fixed(thing) ? 0 : thing.loose / nearness(thing.back) ** 2);
	const solid = (thing) => !thing.door && !thing.leaving;
	function give(thing, x, y, speed) {
		if (!thing || !GIVES[thing.name]) return;
		const far = GIVES[thing.name] * Math.min(speed / 750, 1);
		if (far > Math.abs(thing.pressed)) Object.assign(thing, { pressing: far * 26, pressedBy: [x, y] });
	}
	function touches() {
		const found = [], woken = new Set(), flats = new Set();
		const add = (a, b, nx, ny, px, py, deep, i, k) => {
			if (deep <= 0 || (fixed(a) && fixed(b))) return;
			const ax = px - a.x, ay = py - a.y, bx = b ? px - b.x : 0, by = b ? py - b.y : 0;
			const per = (x, y) => { const p = ax * y - ay * x, q = bx * y - by * x; return 1 / (eases(a) + eases(b) + p * p * turns(a) + q * q * turns(b)); };
			const touch = { a, b, nx, ny, ax, ay, bx, by, hard: per(nx, ny), rough: per(-ny, nx), pushed: 0, rubbed: 0, holds: 0, isOnYear: !b && k === 4, key: (a.which * 32 + i) * 1024 + (b ? b.which * 32 + k : 1000 + k) };
			const speed = along(touch, nx, ny);
			if (speed < -HIT) for (const one of [a, b]) if (one?.rests) woken.add(one);
			if (speed < -HIT) { give(a, nx, ny, -speed); give(b, -nx, -ny, -speed); }
			const one = MADE[a.name], other = b ? MADE[b.name] : FLOOR;
			touch.holds = !b && !ny ? 0.03 : Math.sqrt(one.grips * other.grips); // nothing holds on to the sides
			touch.wants = Math.max(speed < -90 ? -speed * Math.max(a.jumps * (1 - (other.dulls || 0)), b ? b.jumps * (1 - (one.dulls || 0)) : 0) : 0, Math.min(Math.max(deep - SINK, 0) * 14, 160));
			// What held it in the step before holds it now, so that a pile stands firm. But not what a hit did.
			const was = pressed.get(touch.key);
			touch.isSteady = speed > -HIT;
			if (was?.isSteady && touch.isSteady && was.nx * nx + was.ny * ny > 0.9) {
				[touch.pushed, touch.rubbed] = [was.pushed * 0.92, was.rubbed * 0.92];
				touch.isKept = true;
			}
			found.push(touch);
		};
		const { width, ledge: { left: from, top } } = room;
		things.forEach((a, i) => {
			if (a.leaving || a.laid) return;
			const foot = floor.line(a.back), isByYear = floor.isInFront(a.back) && hand?.thing !== a;
			a.at.forEach(([cx, cy, r], n) => {
				const x = a.x + cx, y = a.y + cy;
				add(a, null, 1, 0, x - r, y, r - x, n, 0);
				add(a, null, -1, 0, x + r, y, x + r - width, n, 1);
				if (a.lies && hand?.thing !== a && y + r > foot && !a.door) flats.add(a);
				else add(a, null, 0, -1, x, y + r, y + r - foot, n, 2);
				if (!a.door) add(a, null, 0, 1, x, y - r, r - y, n, 3); // it can be thrown, but not out at the top
				if (!isByYear) return;
				// The year, which is a box in the corner.
				const nx = Math.max(from - x, 0), ny = Math.max(top - y, 0), far = Math.hypot(nx, ny);
				if (far > 0 && far < r) add(a, null, -nx / far, -ny / far, x + nx, y + ny, r - far, n, 4);
				else if (far === 0) add(a, null, x - from < y - top ? -1 : 0, x - from < y - top ? 0 : -1, x, y, r + Math.min(x - from, y - top), n, 4);
			});
			if (!solid(a)) return;
			for (let k = i + 1; k < things.length; k++) {
				const b = things[k];
				if (!solid(b) || Math.hypot(a.x - b.x, a.y - b.y) > a.reach + b.reach || !meets(a, b)) continue;
				a.at.forEach(([px, py, pr], n) => b.at.forEach(([qx, qy, qr], m) => {
					const dx = a.x + px - b.x - qx, dy = a.y + py - b.y - qy, far = Math.hypot(dx, dy) || 1e-6;
					if (far < pr + qr) add(a, b, dx / far, dy / far, b.x + qx + (dx / far) * qr, b.y + qy + (dy / far) * qr, pr + qr - far, n, m);
				}));
			}
		});
		for (const one of flats) fallOver(one);
		if (!woken.size && !flats.size) return found;
		rouse(woken);
		return touches();
	}

	// --- What is flat comes down on an edge, falls over backwards from there, and lies on the floor, or on what lies there already.
	function fallOver(thing) {
		const hit = Math.max(thing.vy, 0);
		laid++;
		Object.assign(thing, { laid, plan: null, ...nearest(thing), spin: 0, down: 0, tips: Math.max(thing.tips, 0.12), tipping: 1.2 + hit * 0.0014, hops: Math.min(hit * thing.jumps * 0.8, 260), over: 0, vy: 0 });
		thing.over = heap(thing);
		thing.hop = Math.max(floor.line(thing.back) - thing.y - thing.low - thing.over, 0); // when it lay on something that stands
	}
	// How high what already lies there holds it.
	const heap = (thing) => {
		const feet = floor.ground(thing, thing.x, thing.back, thing.angle);
		return Math.max(0, ...things.filter((other) => other !== thing && other.laid && other.laid < thing.laid && !other.leaving
			&& floor.ground(other, other.x, other.back, other.angle).some(([x, z, r]) => feet.some(([fx, fz, fr]) => Math.hypot(x - fx, z - fz) < r + fr - 5))).map((other) => other.over + other.lies * nearness(other.back)));
	};
	// When one of those is taken away, what lay on it comes down.
	function sink() {
		for (const thing of things.filter((one) => one.laid).sort((a, b) => a.laid - b.laid)) {
			const over = heap(thing);
			if (over >= thing.over) continue;
			Object.assign(thing, { hop: thing.hop + thing.over - over, over });
			rouse([thing]);
		}
	}
	// What came down makes room for itself, as long as there is some: what lies there is moved aside, and what stands gives way
	// a little less. A ball rolls off.
	const rolls = (thing) => thing.laid || thing.name === "ball", gives = (thing) => thing.light * (rolls(thing) ? 1 : 0.3);
	function nudge() {
		const down = things.filter((one) => !one.leaving && hand?.thing !== one && !one.door && (one.laid || Math.abs(one.y + one.low - floor.line(one.back)) < 3));
		for (const a of down) {
			if (a.rests || a.nudges <= 0) continue;
			const feet = floor.ground(a, a.x, a.back, a.angle);
			let isOver = false;
			for (const b of down) {
				if (b === a || !(rolls(a) || rolls(b))) continue; // those that stand lean on each other
				let most = 1.5, nx = 0, nz = 0;
				for (const [x, z, r] of floor.ground(b, b.x, b.back, b.angle)) for (const [fx, fz, fr] of feet) {
					const dx = x - fx, dz = z - fz, far = Math.hypot(dx, dz) || 1e-6, deep = r + fr - far;
					if (deep > most) { most = deep; nx = dx / far; nz = dz / far; }
				}
				if (most === 1.5) continue;
				isOver = true;
				const speed = Math.min(most * 16, SHOVES) * STEP, p = gives(a), q = gives(b);
				for (const [one, part] of [[a, -p / (p + q)], [b, q / (p + q)]]) {
					if (one.rests) { rouse([one]); one.nudges = a.nudges * 0.7; }
					one.x += nx * speed * part;
					shift(one, floor.backOf(floor.depth(one.back) + nz * speed * part));
				}
			}
			if (isOver) a.nudges -= STEP;
		}
		if ((beats = (beats + 1) % 8)) return;
		sink();
		// What it lay on may have been moved from under it.
		for (const one of things) if (one.rests && !one.laid && one.y + one.low < floor.line(one.back) - 3 && !beside(one, true).length) rouse([one]);
	}
	const less = (speed, by) => Math.sign(speed) * Math.max(Math.abs(speed) - by, 0);
	function tip(thing) {
		const holds = MADE[thing.name].grips * FALLS * STEP;
		thing.hops -= FALLS * STEP;
		thing.hop += thing.hops * STEP;
		if (thing.hop <= 0) { thing.hop = 0; thing.hops = thing.hops < -70 ? -thing.hops * thing.jumps * 0.8 : 0; }
		thing.down += STEP;
		thing.tipping += ((1.5 * FALLS) / clamp(thing.low * 2, 40, 150)) * Math.sin(Math.max(thing.tips, 0.1)) * STEP;
		thing.tips += thing.tipping * STEP;
		if (thing.tips > Math.PI / 2) { thing.tips = Math.PI / 2; thing.tipping = thing.tipping > 2.5 ? -thing.tipping * 0.2 : 0; }
		if (lies.isLoaded() && thing.pose?.comes) Object.assign(thing, { tips: (Math.PI / 2) * Math.min(thing.down / SETTLES, 1), tipping: 0 });
		if (!thing.hop) thing.vx = less(thing.vx, holds);
		thing.x += thing.vx * STEP;
		thing.angle = Math.abs(thing.lands - thing.angle) < 0.004 ? thing.lands : mix(thing.angle, thing.lands, 1 - Math.exp(-STEP * 15));
		place(thing);
		// It stays inside the panel, and beside the year.
		const ends = thing.at.map(([x, , r]) => [x - r, x + r]), left = Math.min(...ends.map((one) => one[0])), right = Math.max(...ends.map((one) => one[1]));
		const hides = floor.isInFront(thing.back) && floor.hidesYear(floor.ground(thing, thing.x, thing.back, thing.angle)), most = hides ? Math.max(thing.x - 3, -left) : room.width - right;
		const to = clamp(thing.x, Math.min(-left, most), most);
		if (to !== thing.x) { thing.x = to; thing.vx *= -0.2; }
		thing.y = floor.line(thing.back) - thing.over - thing.hop - thing.low * thing.flat;
		return !hides && thing.tips === Math.PI / 2 && !thing.tipping && !thing.hop && !thing.vx && thing.angle === thing.lands;
	}

	// --- Where it goes. It gets to a free place on the floor while it falls, and turns so that it lands the way it will be.
	// How long it falls until it is that much lower, seconds.
	function falls(thing, far) {
		let { vy } = thing, y = 0, t = 0;
		for (; y < far && t < 3; t += STEP) {
			vy = (vy + FALLS * STEP) * Math.exp(-(thing.air + 0.18) * STEP);
			y += vy * STEP;
		}
		return Math.max(t, 0.05);
	}
	// What the others take of the floor, or will when they have come down, and what they hide of it.
	function around(thing) {
		const others = things.filter((other) => other !== thing && !other.leaving && hand?.thing !== other).map((other) => [other, other.plan?.isWhole ? other.plan : other]);
		const all = (kind) => others.flatMap(([other, { x, back, angle }]) => floor[kind](other, x, back, angle));
		return { others: all("ground"), veils: all("veil") };
	}
	function aim(thing, isNew = false) {
		const { name, seats: stands } = thing, { turns: most } = MADE[name], isRound = name === "ball";
		const foot = thing.y + thing.low, about = falls(thing, floor.line(0.5) - thing.y - lowest(thing, thing.angle, 0.5)), x = thing.x + thing.vx * about * 0.95, isLow = !isNew && floor.line(thing.back) - foot < LIFTED + 6;
		const upright = () => { // the firmer it stands the likelier, and best the way its picture was drawn
			const all = stands.map(({ angle, firm }) => ({ angle, much: firm * (Math.cos(angle) > 0.9 ? 4 : 1) }));
			let which = Math.random() * all.reduce((sum, { much }) => sum + much, 0);
			return (all.find(({ much }) => (which -= much) <= 0) || { angle: 0 }).angle;
		};
		const ends = thing.angle + thing.spin * about, all = thing.lies ? ways(thing) : stands.map(({ angle }) => angle), any = () => (all.length ? all[Math.floor(Math.random() * all.length)] : between(-most, most));
		const angles = isRound ? [0] : !isNew ? [all.length ? closest(all, ends) : ends] : thing.lies ? [any(), any()] : [upright(), upright()];
		const goes = floor.find(thing, { x, ways: angles, ...around(thing), roams: isNew ? Math.min(460 * about, room.width) : isLow ? 60 : 24, at: isLow ? thing.back : null, stays: isLow });
		if (isRound && (plays || (isNew && things.every((one) => one.name === "ball")))) Object.assign(goes, { x, back: PLAY - ASIDE });
		const lasts = falls(thing, floor.line(goes.back) - thing.y - lowest(thing, goes.angle, goes.back));
		thing.plan = { ...goes, from: thing.back, starts: thing.age, lasts: Math.max(lasts, Math.abs(goes.back - thing.back) / 2.2, 0.14), isWhole: isNew };
	}
	// While it is in the tear it only goes straight out of that, slowly at first, as if it was held.
	function squeeze(thing) {
		const { door } = thing, { at, n } = door;
		door.waits -= STEP;
		if (door.waits > 0) return;
		door.speed += FALLS * mix(0.42, 1, door.gone / door.long) * mix(0.34, 1, Math.max(n[1], 0)) * STEP;
		door.gone += door.speed * STEP;
		[thing.x, thing.y] = at.map((one, k) => one + n[k] * (door.gone - door.ahead));
		if (door.gone < door.long) return;
		// It is out, and falls. On its way it gets to its place and turns the way it will land, a little slower towards the end.
		Object.assign(thing, { door: null, out: 0, vx: n[0] * door.speed, vy: n[1] * door.speed });
		const { plan } = thing, lasts = Math.max(falls(thing, floor.line(plan.back) - thing.y - lowest(thing, plan.angle, plan.back)), 0.14), bends = Math.min(0.2, lasts * 0.5);
		Object.assign(plan, { starts: thing.age, lasts: Math.max(lasts, Math.abs(plan.back - thing.back) / 2.2), was: thing.vx, bends, vx: ((plan.x - thing.x - (thing.vx * bends) / 2) / (lasts - bends / 2)) * (1 + 0.09 * lasts) });
		thing.spin = thing.name === "ball" ? between(-3, 3) : ((plan.angle - thing.angle) * 0.36) / (1 - Math.exp(-0.36 * lasts));
	}
	// It comes nearer, or goes further back. What stands on the floor stays on it.
	function shift(thing, back) {
		const was = floor.line(thing.back), stands = thing.y + thing.low > was - 3;
		thing.back = back;
		if (stands) thing.y += floor.line(back) - was;
	}
	function travel(thing) {
		if (hand?.thing === thing) { // the lower it is held, the nearer it is
			shift(thing, thing.back + (floor.backAt(thing.y + thing.low + LIFTED) - thing.back) * (1 - Math.exp(-STEP * 11)));
			thing.tips = Math.max(thing.tips - STEP * 11, 0);
			return;
		}
		const { plan } = thing;
		if (!plan) return;
		if (plan.isWhole && thing.out < plan.bends) thing.vx = mix(plan.was, plan.vx, slow(thing.out / plan.bends));
		const part = clamp((thing.age - plan.starts) / plan.lasts, 0, 1), gone = part * part * (3 - 2 * part);
		shift(thing, mix(plan.from, plan.back, gone));
		if (plan.aside) { thing.x += plan.aside * (gone - plan.gone); plan.gone = gone; }
		if (part === 1) thing.plan = null;
	}
	// What came down on something slides off it to a free place near by, if there is one.
	function slide(thing) {
		thing.asked = thing.age;
		const goes = floor.find(thing, { x: thing.x, ways: [thing.angle], ...around(thing), roams: 120, at: thing.back }), aside = goes.x - thing.x;
		if (goes.isFree) thing.plan = { ...goes, aside, gone: 0, from: thing.back, starts: thing.age, lasts: Math.max(Math.abs(goes.back - thing.back) / 1.7, Math.abs(aside) / 260, 0.12) };
	}
	const along = ({ a, b, ax, ay, bx, by }, x, y) => (a.vx - a.spin * ay - (b ? b.vx - b.spin * by : 0)) * x + (a.vy + a.spin * ax - (b ? b.vy + b.spin * bx : 0)) * y;
	function push({ a, b, ax, ay, bx, by }, x, y) {
		a.vx += x * eases(a); a.vy += y * eases(a); a.spin += (ax * y - ay * x) * turns(a);
		if (b) { b.vx -= x * eases(b); b.vy -= y * eases(b); b.spin -= (bx * y - by * x) * turns(b); }
	}
	// Keeps two that touch apart, and rubs them against each other.
	function rub(touch) {
		const { nx, ny, hard, rough } = touch, before = touch.pushed, rubbed = touch.rubbed;
		touch.pushed = Math.max(before + (touch.wants - along(touch, nx, ny)) * hard, 0);
		push(touch, nx * (touch.pushed - before), ny * (touch.pushed - before));
		touch.rubbed = clamp(rubbed - along(touch, -ny, nx) * rough, -touch.holds * touch.pushed, touch.holds * touch.pushed);
		push(touch, -ny * (touch.rubbed - rubbed), nx * (touch.rubbed - rubbed));
	}
	// The hand draws a thing by the point where it was taken, no harder than it can.
	function grip() {
		const { thing, to } = hand, cos = Math.cos(thing.angle), sin = Math.sin(thing.angle), big = nearness(thing.back), ax = (hand.at[0] * cos - hand.at[1] * sin) * big, ay = (hand.at[0] * sin + hand.at[1] * cos) * big;
		const pull = PULL / (1 + 0.28 / thing.light), dx = (to[0] - thing.x - ax) * pull, dy = (to[1] - thing.y - ay * thing.flat) * pull, less = Math.min(HARDEST / (Math.hypot(dx, dy) || 1), 1), most = (STRONG * FALLS * STEP) / thing.light;
		const { light } = thing, loose = turns(thing), a = light + ay * ay * loose, b = -ax * ay * loose, d = light + ax * ax * loose, whole = a * d - b * b;
		let sx = 0, sy = 0;
		return () => {
			const ex = dx * less - (thing.vx - thing.spin * ay), ey = dy * less - (thing.vy + thing.spin * ax);
			let x = sx + (d * ex - b * ey) / whole, y = sy + (a * ey - b * ex) / whole;
			const size = Math.hypot(x, y);
			if (size > most) { x *= most / size; y *= most / size; }
			push({ a: thing, ax, ay }, x - sx, y - sy);
			[sx, sy] = [x, y];
		};
	}
	function step() {
		for (const thing of things) {
			thing.age += STEP;
			if (thing.leaving) thing.leaving += STEP / LEAVES;
			thing.pressing += (-thing.pressed * SPRING - thing.pressing * CALMS) * STEP;
			thing.pressed += thing.pressing * STEP;
			if (Math.abs(thing.pressed) < 0.002 && Math.abs(thing.pressing) < 0.05) thing.pressed = thing.pressing = 0;
			if (thing.rests) continue;
			if (thing.door) { squeeze(thing); place(thing); continue; }
			thing.out += STEP;
			if (thing.laid) continue;
			travel(thing);
			thing.vy += FALLS * STEP;
			if (thing.air) thing.vy *= Math.exp(-thing.air * STEP);
			place(thing);
		}
		const found = touches();
		if (hand?.thing.leaving) hand = null;
		const pulls = hand && grip(), fastest = Math.max(0, ...things.map((thing) => Math.hypot(thing.vx, thing.vy)));
		for (const touch of found) if (touch.isKept) push(touch, touch.nx * touch.pushed - touch.ny * touch.rubbed, touch.ny * touch.pushed + touch.nx * touch.rubbed);
		for (let i = 0; i < TIMES; i++) {
			if (pulls) pulls();
			for (const touch of found) rub(touch);
		}
		pressed = new Map(found.map((touch) => [touch.key, touch]));
		// Nothing gets much faster than what hit it, also when it was squeezed.
		for (const thing of things) {
			const most = hand?.thing === thing ? FASTEST : fastest * 1.9 + 240, speed = Math.hypot(thing.vx, thing.vy);
			if (speed > most) { thing.vx *= most / speed; thing.vy *= most / speed; }
			thing.spin = clamp(thing.spin, -30, 30);
		}
		nudge();
		for (const { a, b, isOnYear } of found) if (b || isOnYear) for (const one of b ? [a, b] : [a]) if (!one.rests && !one.plan && !one.laid && one.y + one.low < floor.line(one.back) - 5 && one.age > (one.asked || 0) + 0.25) slide(one);
		for (const thing of things) {
			if (thing.rests) { // two that wake each other over and over count as awake all along
				thing.slept += STEP;
				continue;
			}
			if (thing.door) continue;
			if (thing.laid) {
				const isDone = tip(thing);
				const isCloth = SOFT[thing.name] && !(isDone && lies.isLoaded() && thing.pose); // else there is a picture of how it lies
				if (isCloth && (thing.turn = !thing.turn)) follow(thing);
				thing.since = isDone ? thing.since + STEP : 0;
				if (isDone && (!isCloth || thing.cloth?.isCalm() || thing.since > 1.2)) thing.rests = true;
				continue;
			}
			const slowed = thing.out > CLEAR && Math.max(Math.hypot(thing.vx, thing.vy), Math.abs(thing.spin) * thing.reach) < 26 ? 0.9 : 0.9985;
			thing.vx *= slowed; thing.vy *= slowed; thing.spin *= slowed * 0.9985;
			const speed = Math.hypot(thing.vx, thing.vy);
			if (speed > FASTEST) { thing.vx *= FASTEST / speed; thing.vy *= FASTEST / speed; }
			thing.x += thing.vx * STEP; thing.y += thing.vy * STEP; thing.angle += thing.spin * STEP;
			// However hard it is thrown, its middle never leaves the panel.
			const inside = [clamp(thing.x, 4, room.width - 4), clamp(thing.y, 4, room.height - 4)];
			if (thing.x !== inside[0]) { thing.x = inside[0]; thing.vx = 0; }
			if (thing.y !== inside[1]) { thing.y = inside[1]; thing.vy = 0; }
			if (hand?.thing === thing) thing.spin *= 0.97; // it doesn't swing for long
			if (SOFT[thing.name] && (thing.turn = !thing.turn)) follow(thing); // every other step is enough
			const { x, y, angle, from } = thing;
			thing.since += STEP;
			thing.awake += STEP;
			const near = STAYS * Math.max(thing.awake / 3, 1); // the longer it takes, the sooner it is enough
			if (!from || Math.hypot(x - from[0], y - from[1]) + Math.abs(angle - from[2]) * thing.reach > near) {
				if (from && thing.out > CLEAR && thing.since < 0.2) rouse(beside(thing)); // it really goes somewhere, and may have held them
				Object.assign(thing, { from: [x, y, angle], since: 0 });
			}
			else if (thing.since > RESTS && thing.out > CLEAR && hand?.thing !== thing && (!thing.cloth || thing.cloth.isCalm() || thing.since > 1.5)) {
				if (thing.lies) fallOver(thing); // what is flat can't lean on something for long
				else Object.assign(thing, { rests: true, vx: 0, vy: 0, spin: 0 });
			}
		}
		if (things.some((thing) => thing.leaving >= 1)) {
			for (const thing of things) if (thing.leaving >= 1) rouse(beside(thing)); // what lay on it comes down
			things = things.filter((thing) => !(thing.leaving >= 1));
			sink();
		}
		// Too high: the first one goes, and the rest comes down. When that has lain down and it wasn't enough, the one goes that sticks out.
		waits = things.some((thing) => thing.leaving || !(thing.rests || thing.door || thing.out < CLEAR)) ? 0.25 : waits - STEP;
		if (waits <= 0) leave();
	}
	const footOf = (thing) => floor.line(thing.back) - (thing.laid ? thing.over + thing.hop : 0); // where the floor is for it
	// The soft outside goes where the body went, as far as what is around it lets it.
	function follow(thing) {
		// It is worked out as if it stood upright, also when it lies, and is only drawn flat.
		const { name, x, vx, vy, shape, flip } = thing, { picture } = pictures[name], big = nearness(thing.back), size = thing.size * big, reach = thing.reach * big, part = size / Math.max(picture.width, picture.height), foot = footOf(thing), y = thing.laid ? foot - thing.low : thing.y;
		const pose = { x, y, cos: Math.cos(thing.angle), sin: Math.sin(thing.angle), speed: thing.laid ? 0 : Math.hypot(vx, vy) };
		thing.cloth ||= createCloth({ picture, width: picture.width * part, height: picture.height * part, middle: shape.middle.map((one) => one * size), flip, size, ...SOFT[name], pose });
		thing.cloth.fit(size, x, y);
		const far = reach + size * 0.4, others = [];
		for (const other of things) if (other !== thing && solid(other) && meets(thing, other)) for (const [cx, cy, r] of other.at) if (Math.hypot(other.x + cx - x, other.y + cy - y) < far + r) others.push([other.x + cx, other.y + cy, r]);
		thing.cloth.step(STEP * 2, pose, others, { width: room.width, height: foot, ledge: floor.isInFront(thing.back) && !thing.laid ? room.ledge : { left: Infinity, top: Infinity } }, FALLS * Math.cos(thing.tips));
		thing.moved = true;
	}
	function leave() {
		const out = things.find((thing) => isTooHigh(thing)), goes = tried ? out : out && things.find((thing) => thing !== hand?.thing);
		tried = Boolean(goes) && !tried;
		if (goes) goes.leaving = 0.001;
	}

	// By what can be seen of it. The spokes and strings count too.
	function isOn(thing, x, y, near) {
		const down = thing.laid && lies.of(thing, room.dots);
		if (down) return down.isAt(x, y, near);
		if (thing.cloth) { const foot = footOf(thing); return thing.cloth.isAt(x, foot - (foot - y) / thing.flat, near); }
		return thing.at.some(([cx, cy, r]) => (x - thing.x - cx) ** 2 + ((y - thing.y) / thing.flat - cy) ** 2 < (r + near + 1) ** 2);
	}
	const top = (thing) => (thing.cloth ? footOf(thing) - (footOf(thing) - thing.cloth.top()) * thing.flat : thing.y + Math.min(...thing.at.map(([, y, r]) => y - r)) * thing.flat);
	// From the one furthest back to the one in front. What lies on something comes after that, and so does what stands in the middle of it. What
	// is in the hand is over all.
	function inOrder() {
		const free = things.filter((one) => hand?.thing !== one), flats = free.filter((one) => one.laid).sort((a, b) => a.laid - b.laid), feet = new Map(flats.map((one) => [one, floor.ground(one, one.x, one.back, one.angle)])), order = [];
		const isOver = (a, b) => feet.get(a).some(([x, z, r]) => feet.get(b).some(([u, w, q]) => Math.hypot(x - u, z - w) < r + q - 5)), rear = (one) => Math.max(...feet.get(one).map(([, z, r]) => z + r));
		for (const one of flats) {
			let k = order.findLastIndex((other) => isOver(one, other)) + 1;
			while (k < order.length && order[k].back >= one.back) k++;
			order.splice(k, 0, one);
		}
		let least = 0;
		for (const one of free.filter((other) => !other.laid).sort((a, b) => b.back - a.back)) {
			let k = order.length;
			while (k > least && rear(order[k - 1]) < floor.depth(one.back)) k--;
			order.splice(k, 0, one);
			least = k + 1;
		}
		return hand ? [...order, hand.thing] : order;
	}
	const isTooHigh = (thing) => thing.rests && top(thing) < room.top;
	const shines = () => (motionOk ? glow() : { much: 0, x: 0, y: 0 }); // the light of the tears, which goes again by itself
	const isLit = () => lamp === (things.length ? 1 : 0) && !shines().much;
	const isStill = () => isLit() && things.every((thing) => thing.rests && !thing.leaving && !thing.pressed) && !things.some(isTooHigh) && !hand;

	function draw() {
		const { width, height, dots } = room;
		paint.setTransform(dots, 0, 0, dots, 0, 0);
		paint.clearRect(0, 0, width, height);
		floor.light(paint, lamp);
		const shine = shines();
		floor.shine(paint, shine);
		for (const thing of inOrder()) {
			const { x, y, leaving, cloth } = thing, gone = leaving ? 1 - leaving : 1;
			if (!thing.laid) shade(thing);
			if (thing.door) {
				if (thing.door.gone > 0) drawThrough({ paint, dots, thing, reach: Math.max(...thing.outline.map(([px, py, r]) => Math.hypot(px, py) + r)) * nearness(thing.back), light, turn: (...how) => turn(thing, ...how), put: (on, what) => put(thing, on, what) });
				continue;
			}
			// When it falls over, the picture of how it lies there takes the place of its front.
			const down = thing.tips > 0 && lies.of(thing, dots), front = down ? down.front : 1;
			if (down) down.shade(gone * down.shades);
			if (cloth && front) {
				cloth.draw(paint, dots, gone * front, thing.moved, thing.flat, footOf(thing));
				thing.moved = false;
			} else if (front) {
				// The shadow that it throws on what is behind it, or under it.
				turn(thing, paint, x, y + (thing.laid ? 3 + thing.lies * 0.5 + thing.hop * 0.6 : 3));
				paint.globalAlpha = (thing.laid ? 0.5 : 0.24) * gone * front;
				put(thing, paint, "soft");
				coat(thing, gone * front, shine, (what, dx, dy) => { turn(thing, paint, x + dx, y + dy); put(thing, paint, what); });
			}
			if (down) for (const [lay, much] of down.layers) coat(thing, gone * much, shine, lay);
		}
		paint.globalAlpha = 1;
	}
	// A picture of a thing, and the light on it. lay(what, dx, dy): puts it down, or its outline in a color, so far beside its place, px.
	function coat({ x, y, back, born, out }, alpha, shine, lay) {
		if (alpha <= 0) return;
		// The light of the tear it came out of, on the edge that is next to it.
		const [bx, by] = born || [x, y], far = Math.hypot(x - bx, y - by) || 1, shines = out < SHINES ? 0.85 * Math.exp(-far / 150) * (1 - slow(out / SHINES)) : 0;
		if (shines > 0.02) {
			paint.globalAlpha = shines * alpha;
			lay(light, ((bx - x) / far) * 1.6, ((by - y) / far) * 1.6);
		}
		paint.globalAlpha = alpha;
		lay("picture", 0, 0);
		if (back > 0.08) { // less light gets to the wall
			paint.globalAlpha = alpha * 0.26 * back;
			lay(dark, 0, 0);
		}
		const lit = shine.much * 0.17 * Math.exp(-Math.hypot(x - shine.x, y - shine.y) / 330) + 0.1 * (1 - slow(out / 0.4)); // it is still a little pale from it
		if (lit > 0.01) {
			paint.globalAlpha = alpha * lit;
			lay(light, 0, 0);
		}
	}
	// Turns the paper so that a picture of the thing can be put down on it, with its middle at x and y, px.
	function turn(thing, on, x, y) {
		const { angle, flip, leaving, flat, pressed, pressedBy: [nx, ny] } = thing, { dots } = room, big = nearness(thing.back), reach = thing.reach * big, now = big * (leaving ? 1 - 0.3 * leaving : 1);
		on.setTransform(dots, 0, 0, dots, (x - nx * pressed * reach * 0.6) * dots, (y - ny * pressed * reach * 0.6) * dots);
		// Pressed flat where it hit, it is as much wider.
		if (pressed) { const to = Math.atan2(ny, nx); on.rotate(to); on.scale(1 - pressed, 1 + pressed * 0.5); on.rotate(-to); }
		on.scale(1, flat);
		on.rotate(angle);
		on.scale(flip ? -now : now, now);
	}
	// what: its "picture", its outline dark and "soft", or its outline in a color.
	function put({ name, size, shape }, on, what) {
		const one = pictures[name], { width, height } = one.picture, part = size / Math.max(width, height), [mx, my] = shape.middle, pad = what === "soft" ? PAD * part : 0;
		on.drawImage(what === "picture" ? one.picture : what === "soft" ? one.shade : lit(one, what), -mx * size - pad, -my * size - pad, width * part + pad * 2, height * part + pad * 2);
	}
	// The shadow of what stands on the floor, or falls to it: dark where it touches it, and wider and fainter the higher it is.
	function shade(thing) {
		const foot = floor.line(thing.back), high = Math.max(foot - thing.y - thing.low, 0), big = nearness(thing.back), seen = (thing.door ? clamp(thing.door.gone / thing.door.long, 0, 1) : 1) * (thing.leaving ? 1 - thing.leaving : 1);
		const deep = clamp((thing.deep * big * TILT) / 2, 4, 26), ends = (some) => [Math.min(...some.map(([x, , r]) => x - r * 0.8)), Math.max(...some.map(([x, , r]) => x + r * 0.8))];
		const [left, right] = ends(thing.at), [from, to] = ends(thing.at.filter(([, y, r]) => y + r > thing.low - 9 * big));
		paint.setTransform(room.dots, 0, 0, room.dots, 0, 0);
		floor.shadow(paint, thing.x + (left + right) / 2 + 5, foot - deep * 0.8, (right - left) * 0.66 + high * 0.05, deep * 1.9 + high * 0.02, 0.4 * seen * Math.exp(-high / 240));
		floor.shadow(paint, thing.x + (from + to) / 2, foot - deep * 0.45, (to - from) * 0.62 + deep * 0.5, deep * 0.95, 0.62 * seen * Math.exp(-high / 26));
	}
	function tick(now) {
		left += Math.min((now - last) / 1000, 0.05);
		last = now;
		for (; left >= STEP; left -= STEP) step();
		lamp = clamp(lamp + (things.length ? 1 : -1) / 50, 0, 1);
		draw();
		raf = isStill() ? 0 : requestAnimationFrame(tick);
	}
	function wake() {
		if (!room || (!things.length && !shines().much)) return;
		if (!motionOk && !hand) { // they are there at once, and lie still
			lamp = things.length ? 1 : 0;
			for (let i = 0; i < 6 / STEP && !isStill(); i++) step();
			return draw();
		}
		if (raf || document.hidden) return;
		last = performance.now();
		left = 0;
		raf = requestAnimationFrame(tick);
	}
	const theBall = () => things.findLast((thing) => thing.name === "ball" && !thing.leaving);
	const resized = new ResizeObserver(measure);
	resized.observe(panel);
	document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); raf = 0; wake(); }, { signal });
	signal?.addEventListener("abort", () => { cancelAnimationFrame(raf); resized.disconnect(); });
	measure();

	return {
		load,
		canvas,
		// Lets the next one out of a tear. door(wide): where one that takes this much of it to both sides gets through, px, see pull.js. way: how
		// fast the hand goes there, px/s. It takes some of that along. Says if one came.
		drop(door, way = [0, 0]) {
			const first = room && door(SLIMMEST, room.width / 2);
			if (!first) return false;
			const lengthwise = Math.atan2(first.n[1], first.n[0]) - Math.PI / 2; // for one that is taller than wide
			for (const which of row) {
				const [name, long, jumps, flip = false, air = 0] = THINGS[which];
				if (!pictures[name]) continue;
				const thing = {
					which, name, long, jumps, flip, air, shape: shapes[name], x: first.at[0], y: first.at[1], angle: 0, back: 1,
					vx: clamp(way[0] * 0.24, -300, 300) + between(-45, 45), vy: 420 * Math.max(first.n[1], 0), spin: 0, age: 0, out: 0, leaving: 0, pressed: 0, pressing: 0, pressedBy: [0, -1],
					cloth: null, rests: false, since: 0, awake: 0, slept: 0, from: null, plan: null, laid: 0, tips: 0, pose: null, lands: 0, over: 0, hop: 0, nudges: NUDGES, door: null, born: null,
				};
				fit(thing);
				// How far it goes along the tear when it is turned like this, and how far out of it: behind its middle, and ahead of that.
				const ends = (angle, [ax, ay], some = thing.circles) => { const c = Math.cos(angle), s = Math.sin(angle), all = some.map(([x, y, r]) => [(x * c - y * s) * ax + (x * s + y * c) * ay, r]); return [Math.max(...all.map(([at, r]) => r - at)), Math.max(...all.map(([at, r]) => r + at))].map((one) => one * nearness(1)); };
				const across = (angle) => Math.max(...ends(angle, first.along));
				const narrow = Array.from({ length: 24 }, (_, k) => lengthwise + (k / 24) * Math.PI).reduce((best, angle) => (across(angle) < across(best) - 0.5 ? angle : best));
				const slim = door(Math.max(across(narrow), SLIMMEST), room.width / 2);
				if (slim === null) continue;
				if (!slim) return false; // it waits until there is room next to the one before
				place(thing);
				aim(thing, true);
				// What stands comes as it will land, when there is room for that. The rest comes with its narrow side first, and turns on its way down, as little as it can.
				const { plan } = thing, upright = !thing.lies && door(Math.max(across(plan.angle), SLIMMEST), room.width / 2), at = upright || slim;
				const angle = upright ? plan.angle + between(-0.1, 0.1) : narrow + Math.PI * Math.round((plan.angle - narrow) / Math.PI) + between(-0.1, 0.1);
				// There is one of each. When it is still there from before, it goes, and comes out again.
				for (const other of things) if (other.which === which && !other.leaving) other.leaving = 0.001;
				row = [...row.filter((one) => one !== which), which];
				const [behind, ahead] = ends(angle, at.n, thing.outline);
				Object.assign(thing, { angle, vx: 0, vy: 0, born: at.at, door: { ...at, waits: WAITS, gone: 0, speed: 46, ahead, long: ahead + behind } });
				// How long that takes
				const twin = { ...thing, door: { ...thing.door }, plan: { ...plan } };
				let lasts = 0;
				for (; twin.door && lasts < 2; lasts += STEP) squeeze(twin);
				at.opens(lasts);
				[thing.x, thing.y] = at.at.map((one, k) => one - at.n[k] * ahead);
				place(thing);
				things.push(thing);
				wake();
				return true;
			}
		},
		// Is there a thing at this point? The one in front counts.
		find([x, y], near = 0) {
			for (const thing of inOrder().reverse()) {
				if (solid(thing) && Math.hypot(x - thing.x, y - thing.y) < thing.reach + near + (SOFT[thing.name] ? thing.size * 0.3 : 0) && isOn(thing, x, y, near)) return thing;
			}
			return null;
		},
		// Takes the thing at this point into the hand. False when there is none.
		take(at, isFinger = false) {
			const thing = this.find(at) || (isFinger ? this.find(at, REACH) : null);
			if (!thing) return false;
			const big = nearness(thing.back), dx = (at[0] - thing.x) / big, dy = (at[1] - thing.y) / big / thing.flat, cos = Math.cos(thing.angle), sin = Math.sin(thing.angle);
			rouse(beside(thing));
			hand = { thing, at: [dx * cos + dy * sin, dy * cos - dx * sin], to: at };
			things = [...things.filter((one) => one !== thing), thing]; // to the front
			rouse([thing]);
			Object.assign(thing, { laid: 0, plan: null, nudges: NUDGES, vx: 0, vy: 0, spin: 0 });
			sink();
			wake();
			return true;
		},
		carry(to) { if (hand) { hand.to = to; wake(); } },
		letGo() {
			if (!hand) return;
			const { thing } = hand;
			Object.assign(thing, { from: null, since: 0, awake: 0 }); // it falls from here
			hand = null;
			aim(thing, false);
			cancelAnimationFrame(raf);
			raf = 0;
			wake();
		},
		// For the cat: where the ball is, and a tap that sends it this fast, px/s.
		room: () => room,
		floor: () => ({ y: floor.line(PLAY), near: nearness(PLAY) }), // where they play
		keep(isOn) { plays = isOn; }, // the ball stays there while she is here
		isStill: () => !raf,
		ball() {
			const thing = theBall();
			return thing ? { x: thing.x, y: thing.y, high: floor.line(thing.back) - thing.y, vx: thing.vx, vy: thing.vy, rests: thing.rests, held: hand?.thing === thing } : null;
		},
		tap(vx, vy) {
			const thing = theBall();
			if (!thing || !motionOk) return;
			rouse([thing]);
			Object.assign(thing, { vx, vy, spin: vx / (thing.size / 2), from: null, since: 0, awake: 0 });
			wake();
		},
		wake, // when a tear opens
		rouse, // for the tests, as is what follows
		clear() { things = []; },
		fall(at, way) { this.drop((wide) => ({ at, n: [0, 1], along: [1, 0], rim: () => [[at[0] - wide, at[1]], [at[0] + wide, at[1]]], opens() {} }), way); }, // out of nowhere
		// for the tests: seconds that go by, and what there is
		pass(seconds) { cancelAnimationFrame(raf); raf = 0; lamp = things.length ? 1 : 0; let gone = 0; for (; gone < seconds && !isStill(); gone += STEP) step(); draw(); return gone; },
		look: () => ({ room, resting: !raf, things: things.map((thing) => { const { name, x, y, angle, at, age, rests, size, flip, shape, vx, vy, spin, back, laid, flat, over } = thing; return { feet: floor.ground(thing, x, back, angle), foot: floor.line(back), name, rests, size, flip, back, laid, flat, over, middle: shape.middle, at, vx, vy, spin, x, y, angle, age, top: y + Math.min(...at.map(([, cy, r]) => cy - r)) * flat, bottom: y + Math.max(...at.map(([, cy, r]) => cy + r)) * flat, left: x + Math.min(...at.map(([cx, , r]) => cx - r)), right: x + Math.max(...at.map(([cx, , r]) => cx + r)) }; }) }),
	};
}
