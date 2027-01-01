// The things that fall out of a tear. Each comes through it from the other side (through.js), and falls to a free place on the
// floor (floor.js). What is flat falls over and lies there, and the rest stands. Only when the floor is full they pile
// up. They are pictures (models/streaks), and circles when they bump into each other.
import { shapes } from "./shapes.js?v=10";
import { FADED, closest, createLies, gone as goneBy, heaps, nearest, ways } from "./lies.js?v=4";
import { createCloth } from "./cloth.js?v=10";
import { CM, RISES, TILT, createFloor, fits, nearness, seats } from "./floor.js?v=4";
import { SLOWS, draw as drawThrough, gathers } from "./through.js?v=4";
import { SLIMMEST, arrive, lasting, lowest } from "./arrive.js?v=4";
import { sized } from "./pictures.js?v=1";

// How long the longer side of each really is, cm, and how much it jumps. So next to each other they have the sizes they have in a room. The first is
// what the hint lets out. The last number is how much the air holds it up, for what is light (the soft ones are in cloth.js).
// The bike is put aside for now. This brings it back: ["bike", 162, 0.24]
const THINGS = [
	["ball", 6.7, 0.66], ["passport", 12.6, 0.2, false, 0.8], ["macbook", 30.5, 0.2], ["pants", 108, 0, false, 0.6], ["cap", 25.5, 0.1, false, 1], ["racket", 68.4, 0.3], ["ball", 6.7, 0.66],
	["bomber", 103, 0, false, 0.7], ["boot", 27.5, 0.18], ["pixel", 14.75, 0.28], ["shirt", 104, 0, false, 1.1], ["aer", 56.5, 0.12], ["manta", 20, 0.1, false, 1.2], ["tabi", 29, 0.18],
	["blazer", 85, 0, false, 0.6], ["roller", 34.5, 0.34], ["boot", 27.5, 0.18, true], ["sony", 19.2, 0.18], ["suitcase", 72.4, 0.2], ["tabi", 29, 0.18, true], ["ball", 6.7, 0.66],
];
// What they are made of. kg: how heavy the real one is. grips: how well it holds on to what it lies on, from slick
// metal to rubber. dulls: how much of a jump it swallows when something lands on it.
// What is flat doesn't stand, nor do clothes. lies: how thick it is then, cm. It lies in one of the ways that there are pictures of
// (lying.js and clothes.js), or else no further from upright than turns, radians. deep: how far the others go back, in parts of their longer side.
// swings: how far it can be turned to its side when it comes, radians. leans: it leans at the wall, behind all the others.
const MADE = {
	ball: { kg: 0.06, grips: 0.6, deep: 1 }, passport: { kg: 0.04, grips: 0.4, lies: 0.7, swings: 0.9 }, racket: { kg: 0.3, grips: 0.4, lies: 2.2, swings: 0.7 }, cap: { kg: 0.1, grips: 0.7, dulls: 0.75, deep: 0.7 },
	macbook: { kg: 1.6, grips: 0.34, lies: 1.6, swings: 0.6 }, boot: { kg: 0.8, grips: 0.62, deep: 0.36 }, roller: { kg: 0.5, grips: 0.75, dulls: 0.3, deep: 0.44 }, manta: { kg: 0.06, grips: 0.7, dulls: 0.7, deep: 0.5 },
	bike: { kg: 11, grips: 0.55, deep: 0.05, swings: 1.27, leans: true }, tabi: { kg: 0.35, grips: 0.62, lies: 8 }, pixel: { kg: 0.19, grips: 0.3, lies: 1.1, swings: 0.9 }, aer: { kg: 1.7, grips: 0.6, dulls: 0.5, deep: 0.4 },
	bomber: { kg: 1.3, grips: 0.75, dulls: 0.85, lies: 9 }, pants: { kg: 0.7, grips: 0.8, dulls: 0.9, lies: 5 }, blazer: { kg: 1, grips: 0.7, dulls: 0.9, lies: 6 }, sony: { kg: 0.25, grips: 0.5, lies: 7 }, suitcase: { kg: 3.5, grips: 0.36, deep: 0.42 }, shirt: { kg: 0.3, grips: 0.7, dulls: 0.9, lies: 4 },
};
const FLOOR = { grips: 0.5, dulls: 0 };
const heft = (kg) => kg ** 0.6; // the bike is 180 times as heavy as a ball. That much would crush the pile, so it is less here
// How far each gives way when it hits something, before it springs back. What isn't here is hard, or soft all through:
const GIVES = { ball: 0.14, aer: 0.085, tabi: 0.06, boot: 0.055, roller: 0.03 };
// see cloth.js. core: which of its circles are its body, by where they are in the picture, and how large they are,
// as the rest is soft. A jacket has its body in the middle, and its hood and sleeves hang from that.
const SOFT = {
	bomber: { cells: [14, 13], flat: 0.88, limp: 0.25, core: [(u, v) => v > 0.3 && u > 0.2 && u < 0.8, 0.94], firm: (u, v) => (v < 0.2 ? 0.34 : u < 0.2 || u > 0.8 ? 0.16 : 0.55) },
	pants: { cells: [6, 17], flat: 0.82, limp: 0.45, core: [(u, v) => v < 0.55, 0.9], firm: (u, v) => 0.34 * (1 - v) ** 1.5 + 0.03 },
	blazer: { cells: [11, 16], flat: 0.92, limp: 0.12, core: [(u) => u > 0.2 && u < 0.8, 0.92], firm: (u) => (u < 0.18 || u > 0.82 ? 0.2 : 0.6) },
	shirt: { cells: [14, 20], flat: 0.84, limp: 0.7, core: [(u, v) => v > 0.2 && u > 0.2 && u < 0.8, 0.7], firm: (u, v) => (u < 0.16 || u > 0.84 ? 0.03 : 0.26 - 0.14 * v), seams: [[0.146, 0.105, 0.47], [0.872, 0.9, 0.43]] },
	cap: { cells: [10, 7], flat: 0.8, limp: 0.1, core: [() => true, 0.84], firm: (u, v) => (u > 0.5 && v > 0.55 ? 0.6 : 0.22) },
	manta: { cells: [12, 7], flat: 0.86, limp: 0.1, core: [() => true, 0.86], firm: () => 0.24 },
};
const PULL = 19, HARDEST = 2600, STRONG = 90; // how fast the hand draws a thing to it, per second and px/s at most, and how hard, in times its weight
const REACH = 9; // px around a thing that still count as on it, for a finger
const SPRING = 520, CALMS = 19;
const SMALLEST = 0.42; // of their size, where there is little room
const FALLS = 1900, STEP = 1 / 120, TIMES = 8; // px/s² when things have their full size, seconds, and how often each touch is looked at in a step
const SINK = 0.8; // px that they may lie in each other
const ROLLS = 0.9; // how much of its speed a ball loses on the floor, in parts per second
const LEAVES = 0.35; // seconds
const WAITS = 0.12; // seconds until it comes, while its light already gets dim
const SHINES = 0.9; // for so many seconds after it came out the light of the tear can be seen on it
const CLEAR = 0.3; // seconds after that until it can come to rest
const PITCH = 0.45; // radians that what is flat has fallen over backwards when it comes down
const RESTS = 0.5, STAYS = 3.5; // one that went no further than so many px in so many seconds has come to rest
const FASTEST = 2800; // px/s
const HIT = 80; // px/s. What hits harder than this wakes what it hits
const PLAY = 0.42, ASIDE = 0.05; // how far back the cat plays, and how much nearer the ball is
const NUDGES = 2.4, SHOVES = 11, EASES = 8; // for how many seconds after it came down a thing makes room for itself, how fast it moves others for each px that they overlap, px/s, and how soon they get that fast, per second
const YIELDS = 120, ASKS = 2; // px/s, how fast what lies over the year makes way. And how often one that came down on another looks for a better place
const DEEPEST = 18; // px that count as overlap, at most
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
		picture.src = `/assets/images/streaks/${name}.webp?v=10`;
		return picture.decode().then(() => { pictures[name] = { whole: picture, shade: soft(picture) }; if (room) size(name); }, () => {});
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

	function size(name) {
		const { whole } = pictures[name], { width, height } = whole, long = THINGS.find(([one]) => one === name)[1] * CM * room.scale * room.dots, part = Math.min(long / Math.max(width, height), 1);
		Object.assign(pictures[name], { picture: sized(whole, [0, 0, width, height], width * part, height * part), lit: {} });
	}
	function measure() {
		const { clientWidth: width, clientHeight: height } = panel;
		if (!width || !height) return;
		const dots = Math.min(window.devicePixelRatio || 1, 2), foot = panel.getBoundingClientRect();
		Object.assign(canvas, { width: Math.round(width * dots), height: Math.round(height * dots) });
		const inPanel = (element) => { const { left: x, top, right, bottom } = element.getBoundingClientRect(); return { left: x - foot.left, top: top - foot.top, right: right - foot.left, bottom: bottom - foot.top }; };
		const top = inPanel(under).bottom + 14, year = inPanel(ledge);
		// As large as there is room for: the widest of them has to fit between the sides, and the tallest that stands under the words.
		const wide = Math.max(...THINGS.map(([name, long]) => long * (MADE[name].lies ? 1 : shapes[name].box[0]))), high = Math.max(...THINGS.map(([name, long]) => (MADE[name].lies ? 0 : long * shapes[name].box[1])));
		const scale = Math.max(fits(wide * CM, high * CM, width, height - top), SMALLEST);
		const lines = room && things.map((thing) => floor.line(thing.back));
		room = { width, height, dots, top, scale, falls: FALLS * scale, ledge: { left: year.left - 9, right: width + 200, top: year.top - 9 } };
		floor.measure({ width, height, scale, year: room.ledge });
		Object.keys(pictures).forEach(size);
		lies.forget();
		things.forEach((thing, k) => { fit(thing); thing.nudges = NUDGES; if (lines) thing.y += floor.line(thing.back) - lines[k]; });
		rouse();
		wake();
	}
	function fit(thing) {
		const { shape, long } = thing, size = long * CM * room.scale;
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
		const { lies = 0, deep = 0, leans = false, swings = 0, turns = 0 } = MADE[thing.name];
		thing.lies = lies * CM * RISES * room.scale;
		thing.deep = lies ? 9 * room.scale : deep * size;
		Object.assign(thing, { leans, swings, wild: turns, isSoft: Boolean(SOFT[thing.name]) });
		thing.sketch = thing.outline.slice(0, 14);
		// Clothes cover something else on the floor, which is known for each way they can come down. That goes by where they touch it first.
		const edge = shape.hull?.map(([x, y]) => [x * size, y * size, 0]);
		thing.heaps = (edge && heaps(thing)?.map((heap) => {
			const c = Math.cos(heap.angle), s = Math.sin(heap.angle), across = edge.map(([x, y]) => x * c - y * s), down = edge.map(([x, y]) => x * s + y * c);
			return { ...heap, middle: (Math.min(...across) + Math.max(...across)) / 2, short: (heap.tall * size) / (Math.max(...down) - Math.min(...down)) }; // short: how much of its height that is
		})) || null;
		thing.gone = thing.laid && thing.heaps ? goneBy(thing, thing.pose, thing.tips / (Math.PI / 2)) : [0, 0];
		thing.soles = edge || thing.circles; // what touches the floor first
		thing.seats = lies ? [] : leans ? [{ angle: 0, firm: 1 }] : seats(thing.circles);
	}

	// The way that clothes come down in.
	const heapOf = ({ heaps: all, angle }) => all.reduce((best, one) => (Math.cos(one.angle - angle) > Math.cos(best.angle - angle) ? one : best));
	// Where each of its circles is now.
	function place(thing) {
		const cos = Math.cos(thing.angle), sin = Math.sin(thing.angle), big = nearness(thing.back), wide = Math.cos(thing.yaw);
		thing.at = thing.circles.map(([x, y, r]) => [(x * wide * cos - y * sin) * big, (x * wide * sin + y * cos) * big, r * big]);
		thing.low = Math.max(...thing.soles.map(([x, y, r]) => x * wide * sin + y * cos + r)) * big; // how far it goes down from its middle
		// How high it looks, when it falls over backwards. Clothes are already seen from above when they come down.
		thing.flat = mix(TILT, thing.heaps ? mix(1, heapOf(thing).short, thing.nears) : 1, Math.cos(thing.tips));
	}
	// Those that lie still aren't worked out, nor is cloth drawn anew, until something near them moves.
	const rouse = (some = things) => { for (const thing of some) if (thing.rests) Object.assign(thing, { rests: false, since: 0, awake: thing.slept > 1 ? 0 : thing.awake, slept: 0, from: [thing.x, thing.y, thing.angle] }); };
	const beside = (one, isAny = false) => things.filter((other) => other !== one && (other.rests || isAny) && meets(one, other) && Math.abs(one.x - other.x) < one.reach + other.reach + 16 && Math.abs(one.y - other.y) < one.reach + other.reach + 16
		&& one.at.some(([px, py, pr]) => other.at.some(([qx, qy, qr]) => (one.x + px - other.x - qx) ** 2 + (one.y + py - other.y - qy) ** 2 < (pr + qr + (SOFT[one.name] || SOFT[other.name] ? 16 : 4)) ** 2)));
	// Two only bump into each other when both stand or fall, and neither is in front of the other, or on its way past it. What is flat
	// and just came out of a tear goes past everything, as it is going to lie on the floor. And what leans at the wall is behind the others.
	const passes = (thing) => thing.laid || thing.leans || hand?.thing === thing || (thing.plan?.isWhole && thing.lies) || (thing.plan && Math.abs(thing.plan.back - thing.back) > 0.07);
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
			const touch = { a, b, nx, ny, ax, ay, bx, by, hard: per(nx, ny), rough: per(-ny, nx), pushed: 0, rubbed: 0, parted: 0, holds: 0, isOnYear: !b && k === 4, key: (a.which * 32 + i) * 1024 + (b ? b.which * 32 + k : 1000 + k) };
			const speed = along(touch, nx, ny);
			if (speed < -HIT) for (const one of [a, b]) if (one?.rests) woken.add(one);
			if (speed < -HIT) { give(a, nx, ny, -speed); give(b, -nx, -ny, -speed); }
			const one = MADE[a.name], other = b ? MADE[b.name] : FLOOR;
			touch.holds = !b && !ny ? 0.03 : Math.sqrt(one.grips * other.grips); // nothing holds on to the sides
			touch.wants = speed < -90 ? -speed * Math.max(a.jumps * (1 - (other.dulls || 0)), b ? b.jumps * (1 - (one.dulls || 0)) : 0) : 0;
			// What came too near to something is moved away from it, slowly, and that doesn't make it any faster.
			touch.parts = Math.min(Math.max(deep - SINK, 0) * 12, b ? 90 : 160);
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
			if (a.leaving || a.laid || a.door) return;
			const foot = floor.line(a.back), isByYear = floor.isInFront(a.back) && hand?.thing !== a;
			if (a.lies && hand?.thing !== a && a.y + a.low > foot - (a.plan?.over || 0) * a.near) flats.add(a);
			a.at.forEach(([cx, cy, r], n) => {
				const x = a.x + cx, y = a.y + cy;
				add(a, null, 1, 0, x - r, y, r - x, n, 0);
				add(a, null, -1, 0, x + r, y, x + r - width, n, 1);
				if (!a.lies || hand?.thing === a) add(a, null, 0, -1, x, y + r, y + r - foot, n, 2);
				add(a, null, 0, 1, x, y - r, r - y, n, 3); // it can be thrown, but not out at the top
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
		const hit = Math.max(thing.vy, 0), trails = (thing.heaps && thing.cloth?.trails(poseOf(thing))) || [0, 0];
		laid++;
		Object.assign(thing, { laid, plan: null, ...nearest(thing), spin: 0, down: 0, tips: thing.heaps ? 0 : Math.max(thing.tips, 0.12), tipping: 2 + hit * 0.002, hops: Math.min(hit * thing.jumps * 0.8, 260), over: 0, vy: 0, gone: [0, 0], trails: { far: trails, lasts: clamp(Math.hypot(...trails) / Math.max(hit, 400), 0.01, 0.08) } });
		thing.over = heap(thing);
		thing.hop = Math.max(floor.line(thing.back) - thing.y - thing.low - thing.over, 0); // when it lay on something that stands
	}
	// How high what already lies there holds it, or will when it gets there.
	const heap = (thing, { x, back, angle } = thing) => {
		const feet = floor.ground(thing, x, back, angle);
		return Math.max(0, ...things.filter((other) => other !== thing && other.laid && (other.laid < thing.laid || !thing.laid) && !other.leaving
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
	// A push gets stronger and weaker, and isn't there at once: so what is moved begins to slide, and comes to rest again.
	function nudge() {
		const down = things.filter((one) => !one.leaving && hand?.thing !== one && !one.door && !one.leans && (one.laid || Math.abs(one.y + one.low - floor.line(one.back)) < 3)), feet = new Map(), makesRoom = (one) => !one.rests && one.nudges > 0;
		const foot = (one) => { if (!feet.has(one)) feet.set(one, floor.ground(one, one.x, one.back, one.angle)); return feet.get(one); };
		for (const one of things) Object.assign(one, { pushed: [0, 0], isOver: false, glides: down.includes(one) ? one.glides : [0, 0] });
		down.forEach((a, i) => {
			for (const b of down.slice(i + 1)) {
				if (!(makesRoom(a) || makesRoom(b)) || !(rolls(a) || rolls(b)) || Math.abs(a.x - b.x) > a.reach + b.reach) continue; // those that stand lean on each other
				let most = 0, nx = 0, nz = 0; // the way to go is the mean of all that touch, so it doesn't change at once
				for (const [x, z, r] of foot(b)) for (const [fx, fz, fr] of foot(a)) {
					const dx = x - fx, dz = z - fz, far = Math.hypot(dx, dz) || 1e-6, deep = r + fr - far - 1.5;
					if (deep > 0) { most = Math.max(most, deep); nx += (dx / far) * deep; nz += (dz / far) * deep; }
				}
				if (!most) continue;
				const speed = (Math.min(most, DEEPEST) * SHOVES) / (Math.hypot(nx, nz) || 1), p = gives(a), q = gives(b), left = Math.max(a.nudges, b.nudges);
				for (const [one, part] of [[a, -p / (p + q)], [b, q / (p + q)]]) {
					if (one.rests) { rouse([one]); one.nudges = left * 0.7; }
					one.pushed[0] += nx * speed * part;
					one.pushed[1] += nz * speed * part;
					one.isOver = true;
				}
			}
		});
		for (const one of down) {
			if (one.rests) continue;
			if (one.isOver) one.nudges -= STEP;
			if (one.laid && one.hides) one.pushed[0] -= YIELDS;
			one.glides = one.glides.map((speed, k) => speed + (one.pushed[k] - speed) * (1 - Math.exp(-STEP * EASES)));
			if (Math.hypot(...one.glides) < 1.2 && !one.pushed[0] && !one.pushed[1]) { one.glides = [0, 0]; continue; }
			one.x += one.glides[0] * STEP;
			if (one.glides[1]) shift(one, floor.backOf(floor.depth(one.back) + one.glides[1] * STEP));
		}
		if ((beats = (beats + 1) % 8)) return;
		sink();
		// What it lay on may have been moved from under it.
		for (const one of things) if (one.rests && !one.laid && one.y + one.low < floor.line(one.back) - 3 && !beside(one, true).length) rouse([one]);
	}
	const slides = (thing) => Boolean(thing.glides[0] || thing.glides[1]);
	const less = (speed, by) => Math.sign(speed) * Math.max(Math.abs(speed) - by, 0);
	function tip(thing) {
		const { scale, falls } = room, holds = MADE[thing.name].grips * falls * STEP;
		thing.hops -= falls * STEP;
		thing.hop += thing.hops * STEP;
		if (thing.hop <= 0) { thing.hop = 0; thing.hops = thing.hops < -70 ? -thing.hops * thing.jumps * 0.8 : 0; }
		thing.down += STEP;
		thing.tipping += ((1.5 * falls) / clamp(thing.low * 2, 40 * scale, 150 * scale)) * Math.sin(Math.max(thing.tips, 0.1)) * STEP;
		thing.tips += thing.tipping * STEP;
		if (thing.tips > Math.PI / 2) { thing.tips = Math.PI / 2; thing.tipping = thing.tipping > 2.5 ? -thing.tipping * 0.2 : 0; }
		if (thing.pose?.comes) { // cloth, which goes to where it was worked out that it goes
			const part = Math.min(thing.down / thing.pose.settles, 1), gone = goneBy(thing, thing.pose, part), near = nearness(thing.back);
			thing.x += (gone[0] - thing.gone[0]) * near;
			shift(thing, floor.backOf(floor.depth(thing.back) + (gone[1] - thing.gone[1]) * near));
			Object.assign(thing, { gone, tips: (Math.PI / 2) * part, tipping: 0, nears: Math.min(thing.nears + STEP * 20, 1) });
		}
		if (!thing.hop) thing.vx = less(thing.vx, holds);
		thing.x += thing.vx * STEP;
		thing.angle = Math.abs(thing.lands - thing.angle) < 0.004 ? thing.lands : mix(thing.angle, thing.lands, 1 - Math.exp(-STEP * 15));
		place(thing);
		// It stays inside the panel, and beside the year.
		const feet = floor.ground(thing, thing.x, thing.back, thing.angle), ends = thing.heaps ? feet.map(([x, , r]) => [x - r - thing.x, x + r - thing.x]) : thing.at.map(([x, , r]) => [x - r, x + r]), left = Math.min(...ends.map((one) => one[0])), right = Math.max(...ends.map((one) => one[1]));
		thing.hides = floor.isInFront(thing.back) && floor.hidesYear(feet); // it makes way, see nudge()
		const to = clamp(thing.x, Math.min(-left, room.width - right), room.width - right);
		if (to !== thing.x) { // clothes get there by and by, as they may only go that far while they topple over
			const far = to - thing.x, most = thing.heaps ? Math.max(260, Math.abs(thing.vx) * 1.2) * STEP : Infinity;
			thing.x += Math.sign(far) * Math.min(Math.abs(far), most);
			thing.vx *= -0.2;
			thing.glides[0] = 0;
		}
		thing.y = floor.line(thing.back) - thing.over - thing.hop - thing.low * thing.flat;
		return !thing.hides && thing.tips === Math.PI / 2 && !thing.tipping && !thing.hop && !thing.vx && thing.angle === thing.lands;
	}

	// --- Where it goes.
	// What the others take of the floor, or will when they have come down, and what they hide of it.
	function around(thing) {
		const others = things.filter((other) => other !== thing && !other.leaving && hand?.thing !== other).map((other) => [other, other.plan?.isWhole ? other.plan : other]);
		const all = (kind) => others.flatMap(([other, { x, back, angle }]) => floor[kind](other, x, back, angle));
		return { others: all("ground"), veils: all("veil") };
	}
	// When someone let it go: it comes down near by, the way it reaches with the least turning.
	function aim(thing) {
		const { seats: stands, vx } = thing, { turns: most } = MADE[thing.name], isRound = thing.name === "ball";
		const about = lasting(thing, floor.line(0.5) - thing.y - lowest(thing, thing.angle, 0.5), room.falls), x = thing.x + vx * about * 0.95, isLow = floor.line(thing.back) - thing.y - thing.low < LIFTED + 6;
		const all = thing.lies ? ways(thing) : stands.map(({ angle }) => angle), ends = thing.angle + thing.spin * about, angle = isRound ? 0 : all.length ? closest(all, ends) : most ? clamp(ends, -most, most) : ends;
		const goes = floor.find(thing, { x, ways: [angle], ...around(thing), roams: isLow ? 60 : 24, at: isLow ? thing.back : null, stays: isLow });
		if (isRound && plays) Object.assign(goes, { x, back: PLAY - ASIDE });
		const lasts = lasting(thing, floor.line(goes.back) - thing.y - lowest(thing, goes.angle, goes.back), room.falls);
		thing.plan = { ...goes, from: thing.back, starts: thing.age, lasts: Math.max(lasts, Math.abs(goes.back - thing.back) / 2.2, 0.14) };
	}

	// While it comes through a tear nothing else touches it.
	function emerge(thing) {
		const { door, plan } = thing;
		if ((door.waits -= STEP) > 0) return;
		door.gone += STEP;
		thing.vy = (thing.vy + room.falls * STEP) * Math.exp(-(thing.air + SLOWS) * STEP);
		thing.vx *= Math.exp(-SLOWS * STEP);
		thing.x += thing.vx * STEP; thing.y += thing.vy * STEP; thing.angle += thing.spin * STEP;
		if (SOFT[thing.name] && motionOk) (thing.cloth || weave(thing)).hold(poseOf(thing), gathers(door));
		if (door.gone < door.lasts) return;
		Object.assign(thing, { door: null, out: 0 });
		plan.starts = thing.age;
	}
	// What came turned to its side turns around while it falls.
	function unwind(thing) {
		const { yaw, plan } = thing;
		thing.yaw = plan?.isWhole ? plan.yaw * (1 - clamp((thing.age - (thing.leans ? plan.starts : WAITS)) / (thing.leans ? plan.lasts : plan.whole), 0, 1)) : Math.abs(yaw) < 0.02 ? 0 : yaw * Math.exp(-STEP * 14);
	}
	// It comes nearer, or goes further back. What stands on the floor stays on it.
	function shift(thing, back) {
		const was = floor.line(thing.back), stands = thing.y + thing.low > was - 3;
		thing.back = back;
		if (stands) thing.y += floor.line(back) - was;
	}
	function travel(thing) {
		if (hand?.thing === thing) { // the lower it is held, the nearer it is
			if (!thing.leans) shift(thing, thing.back + (floor.backAt(thing.y + thing.low + LIFTED) - thing.back) * (1 - Math.exp(-STEP * 11)));
			thing.tips = Math.max(thing.tips - STEP * 11, 0);
			thing.nears = Math.max(thing.nears - STEP * 6, 0);
			return;
		}
		const { plan } = thing;
		if (!plan) return;
		const part = clamp((thing.age - plan.starts) / plan.lasts, 0, 1), gone = plan.isWhole ? part : part * part * (3 - 2 * part);
		if (plan.isWhole && thing.lies) Object.assign(thing, { tips: thing.heaps ? 0 : PITCH * part, near: part ** 3 });
		if (thing.heaps) thing.nears = part ** 2;
		shift(thing, mix(plan.from, plan.back, gone));
		if (plan.aside) { thing.x += plan.aside * (gone - plan.gone); plan.gone = gone; }
		if (part === 1) thing.plan = null;
	}
	// What came down on something slides off it to a free place near by, if there is one.
	function slide(thing) {
		thing.asked = thing.age;
		if (++thing.asks > ASKS) return;
		const goes = floor.find(thing, { x: thing.x, ways: [thing.angle], ...around(thing), roams: 120, at: thing.back }), aside = goes.x - thing.x;
		if (goes.isFree) thing.plan = { ...goes, aside, gone: 0, from: thing.back, starts: thing.age, lasts: Math.max(Math.abs(goes.back - thing.back) / 1.2, Math.abs(aside) / 150, 0.2) };
	}
	// How fast a thing moves, and how fast it is moved away from what it came too near to.
	const own = (one) => one, aside = (one) => one.aside;
	const along = ({ a, b, ax, ay, bx, by }, x, y, of = own) => { const p = of(a), q = b ? of(b) : null; return (p.vx - p.spin * ay - (q ? q.vx - q.spin * by : 0)) * x + (p.vy + p.spin * ax - (q ? q.vy + q.spin * bx : 0)) * y; };
	function push({ a, b, ax, ay, bx, by }, x, y, of = own) {
		const p = of(a), q = b ? of(b) : null;
		p.vx += x * eases(a); p.vy += y * eases(a); p.spin += (ax * y - ay * x) * turns(a);
		if (q) { q.vx -= x * eases(b); q.vy -= y * eases(b); q.spin -= (bx * y - by * x) * turns(b); }
	}
	function part(touch) {
		const { nx, ny, hard, parts, parted } = touch;
		touch.parted = Math.max(parted + (parts - along(touch, nx, ny, aside)) * hard, 0);
		push(touch, nx * (touch.parted - parted), ny * (touch.parted - parted), aside);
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
			if (thing.yaw) unwind(thing);
			if (thing.door) { emerge(thing); place(thing); continue; }
			thing.out += STEP;
			if (thing.laid) continue;
			if (thing.leans && !thing.plan?.isWhole) thing.spin -= (Math.sin(thing.angle) * 70 + thing.spin * 9) * STEP; // it is held upright
			travel(thing);
			thing.vy += room.falls * STEP;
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
		for (const thing of things) thing.aside = { vx: 0, vy: 0, spin: 0 };
		for (let i = 0; i < TIMES / 2; i++) for (const touch of found) part(touch);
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
				if (isCloth && !(thing.heaps && thing.down > FADED) && (thing.turn = !thing.turn)) follow(thing);
				thing.since = isDone ? thing.since + STEP : 0;
				if (isDone && !slides(thing) && (!isCloth || thing.cloth?.isCalm() || thing.since > 1.2)) thing.rests = true;
				continue;
			}
			const slowed = thing.out > CLEAR && Math.max(Math.hypot(thing.vx, thing.vy), Math.abs(thing.spin) * thing.reach) < 26 ? 0.9 : 0.9985;
			thing.vx *= slowed; thing.vy *= slowed; thing.spin *= slowed * 0.9985;
			if (thing.name === "ball" && thing.y + thing.low > floor.line(thing.back) - 1.5) { thing.vx *= 1 - ROLLS * STEP; thing.spin *= 1 - ROLLS * STEP; }
			const speed = Math.hypot(thing.vx, thing.vy);
			if (speed > FASTEST) { thing.vx *= FASTEST / speed; thing.vy *= FASTEST / speed; }
			thing.x += (thing.vx + thing.aside.vx) * STEP; thing.y += (thing.vy + thing.aside.vy) * STEP; thing.angle += (thing.spin + thing.aside.spin) * STEP;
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
			else if (thing.since > RESTS && !slides(thing) && thing.out > CLEAR && hand?.thing !== thing && (!thing.cloth || thing.cloth.isCalm() || thing.since > 1.5)) {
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
	// Where the body of something soft is. It is worked out as if it stood upright, also when it lies, and is only drawn flat.
	const poseOf = (thing) => ({ x: thing.x, y: thing.laid ? footOf(thing) - thing.low : thing.y, cos: Math.cos(thing.angle), sin: Math.sin(thing.angle), speed: thing.laid ? 0 : Math.hypot(thing.vx, thing.vy) });
	function weave(thing) {
		const { name, shape, flip } = thing, { picture } = pictures[name], size = thing.size * nearness(thing.back), part = size / Math.max(picture.width, picture.height);
		return (thing.cloth = createCloth({ picture, width: picture.width * part, height: picture.height * part, middle: shape.middle.map((one) => one * size), flip, size, ...SOFT[name], pose: poseOf(thing) }));
	}
	// The soft outside goes where the body went, as far as what is around it lets it.
	function follow(thing) {
		const pose = poseOf(thing), { x, y } = pose, big = nearness(thing.back), size = thing.size * big, reach = thing.reach * big, foot = footOf(thing);
		if (!thing.cloth) weave(thing);
		thing.cloth.fit(size, x, y);
		const far = reach + size * 0.4, others = [];
		for (const other of things) if (other !== thing && solid(other) && meets(thing, other)) for (const [cx, cy, r] of other.at) if (Math.hypot(other.x + cx - x, other.y + cy - y) < far + r) others.push([other.x + cx, other.y + cy, r]);
		thing.cloth.step(STEP * 2, pose, others, { width: room.width, height: foot, ledge: floor.isInFront(thing.back) && !thing.laid ? room.ledge : { left: Infinity, top: Infinity } }, room.falls * Math.cos(thing.tips));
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
				if (thing.door.waits <= 0) drawThrough({ paint, dots, thing, reach: Math.max(...thing.outline.map(([px, py, r]) => Math.hypot(px, py) + r)) * nearness(thing.back), light, turn: (...how) => turn(thing, ...how), put: (on, what) => put(thing, on, what) });
				continue;
			}
			// When it falls over, the picture of how it lies there takes the place of its front.
			const down = thing.tips > 0 && lies.of(thing, dots), front = down ? down.front : 1;
			if (down && thing.heaps) shade(thing, 1 - down.shades); // as long as it doesn't lie there yet
			if (down) down.shade(gone * down.shades);
			if (cloth && front) {
				cloth.draw(paint, dots, gone * front, thing.moved, thing.flat, footOf(thing), down?.bend);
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
		on.scale((flip ? -now : now) * Math.cos(thing.yaw), now);
	}
	// what: its "picture", its outline dark and "soft", or its outline in a color.
	function put({ name, size, shape }, on, what) {
		const one = pictures[name], { width, height } = one.whole, part = size / Math.max(width, height), [mx, my] = shape.middle, pad = what === "soft" ? PAD * part : 0;
		on.drawImage(what === "picture" ? one.picture : what === "soft" ? one.shade : lit(one, what), -mx * size - pad, -my * size - pad, width * part + pad * 2, height * part + pad * 2);
	}
	// The shadow of what stands on the floor, or falls to it: dark where it touches it, and wider and fainter the higher it is.
	function shade(thing, much = 1) {
		const foot = floor.line(thing.back), high = Math.max(foot - thing.y - thing.low, 0), big = nearness(thing.back), seen = (thing.door ? clamp(thing.door.gone / thing.door.lasts, 0, 1) : 1) * (thing.leaving ? 1 - thing.leaving : 1) * much;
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
		// Lets the next one out of a tear, or the first after it that gets through. door(wide, middle, isOther): where one that takes this much of it to
		// both sides does, px, see pull.js. way: how fast the hand goes there, px/s. It takes some of that along. Says if one came.
		drop(door, way = [0, 0]) {
			if (!room || !door(SLIMMEST, room.width / 2)) return false;
			lies.dress();
			for (const which of row) {
				const [name, long, jumps, flip = false, air = 0] = THINGS[which];
				if (!pictures[name]) continue;
				if (SOFT[name] && MADE[name].lies && !lies.isDressed({ name })) continue; // what it does on the floor isn't there yet
				const thing = {
					which, name, long, jumps, flip, air, shape: shapes[name], x: 0, y: 0, angle: 0, yaw: 0, back: 1, vx: 0, vy: 0, spin: 0, age: 0, out: 0, leaving: 0, pressed: 0, pressing: 0, pressedBy: [0, -1],
					cloth: null, rests: false, since: 0, awake: 0, slept: 0, from: null, plan: null, near: 1, glides: [0, 0], aside: null, asks: 0, hides: false, laid: 0, tips: 0, pose: null, lands: 0, nears: 0, over: 0, hop: 0, nudges: NUDGES, door: null, born: null,
				};
				fit(thing);
				if (thing.leans && floor.line(1) - shapes[name].box[1] * thing.size * nearness(1) < room.top - 2) continue; // no room for it here
				const how = arrive(thing, { door, hand: way, room, floor, around: () => around(thing), spot: name === "ball" && (plays || things.every((one) => one.name === "ball")) ? PLAY - ASIDE : null });
				if (how === null) continue;
				if (!how) return false; // it waits until there is room next to the one before
				// There is one of each. When it is still there from before, it goes, and comes out again.
				for (const other of things) if (other.which === which && !other.leaving) other.leaving = 0.001;
				row = [...row.filter((one) => one !== which), which];
				const { door: tear, from: [x, y], angle, spin, yaw, vx, vy, back, passes, lasts, goes } = how;
				Object.assign(thing, { x, y, angle, spin, yaw, vx, vy, back, born: tear.at, door: { ...tear, waits: WAITS, gone: 0, lasts: passes } });
				thing.plan = { ...goes, from: back, starts: Infinity, lasts: Math.max(lasts - passes, 0.05), whole: lasts, yaw, isWhole: true, over: thing.lies ? heap(thing, goes) : 0 };
				tear.opens(WAITS + passes);
				place(thing);
				things.push(thing);
				wake();
				return true;
			}
			return false;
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
			Object.assign(thing, { laid: 0, gone: [0, 0], cloth: thing.heaps && thing.laid ? null : thing.cloth, plan: null, nudges: NUDGES, glides: [0, 0], asks: 0, vx: 0, vy: 0, spin: 0 });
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
			aim(thing);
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
		dress: () => lies.dress(),
		fall(at, way) { this.drop((wide, middle, isOther) => ({ at, n: [0, isOther ? -1 : 1], along: [1, 0], rim: () => [[at[0] - wide, at[1]], [at[0] + wide, at[1]]], opens() {} }), way); }, // out of nowhere
		// for the tests: seconds that go by, and what there is
		pass(seconds) { cancelAnimationFrame(raf); raf = 0; lamp = things.length ? 1 : 0; let gone = 0; for (; gone < seconds && !isStill(); gone += STEP) step(); draw(); return gone; },
		look: () => ({ room, resting: !raf, things: things.map((thing) => {
			const { which, name, glides, nudges, x, y, angle, at, age, rests, size, flip, shape, vx, vy, spin, back, laid, flat, over, low, heaps: isCloth } = thing, feet = floor.ground(thing, x, back, angle), wide = laid && isCloth ? feet.map(([fx, , r]) => [fx - r, fx + r]) : at.map(([cx, , r]) => [x + cx - r, x + cx + r]);
			return {
				which, name, size, flip, middle: shape.middle, at, feet, foot: floor.line(back), x, y, angle, vx, vy, spin, back, age, rests, laid, flat, over, glides, nudges,
				top: y + Math.min(...at.map(([, cy, r]) => cy - r)) * flat, bottom: y + low * flat, left: Math.min(...wide.map(([from]) => from)), right: Math.max(...wide.map(([, to]) => to)),
			};
		}) }),
	};
}
