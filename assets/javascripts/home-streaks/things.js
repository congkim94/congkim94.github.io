// The things that fall out of a tear. Each comes through it from the other side (through.js), and falls to a free place on the
// floor (floor.js). What is flat falls over and lies there, clothes come to lie in their own way (clothes.js), and the rest stands. Where
// there is no more room, the ones that have been there longest go. They are pictures (models/streaks) that the graphics chip
// draws (stage.js), and circles when they bump into each other.
import { shapes } from "./shapes.js?v=12";
import { after, back as backTo, closest, createLies, nearest, smooth } from "./lies.js?v=6";
import { createClothes } from "./clothes.js?v=4";
import { createCloth } from "./cloth.js?v=11";
import { createStage } from "./stage.js?v=1";
import { cover } from "./dots.js?v=1";
import { CM, RISES, TILT, createFloor, seats } from "./floor.js?v=6";
import { SLOWS, edge, gathers } from "./through.js?v=5";
import { SLIDES, SLIMMEST, arrive, lasting, lowest, sideways } from "./arrive.js?v=7";

// How long the longer side of each really is, cm, and how much it jumps. So next to each other they have the sizes they have in a room. The first is
// what the hint lets out. The last number is how much the air holds it up, for what is light.
// The bike is put aside for now. This brings it back: ["bike", 162, 0.24]
const THINGS = [
	["ball", 6.7, 0.66], ["passport", 12.6, 0.2, false, 0.8], ["macbook", 30.5, 0.2], ["pants", 108, 0, false, 0.6], ["cap", 25.5, 0.1, false, 1], ["racket", 68.4, 0.3], ["ball", 6.7, 0.66],
	["bomber", 103, 0, false, 0.7], ["boot", 27.5, 0.18], ["pixel", 14.75, 0.28], ["shirt", 104, 0, false, 1.1], ["aer", 56.5, 0.12], ["manta", 20, 0.1, false, 1.2], ["tabi", 29, 0.18],
	["blazer", 85, 0, false, 0.6], ["roller", 34.5, 0.34], ["boot", 27.5, 0.18, true], ["sony", 19.2, 0.18], ["suitcase", 72.4, 0.2], ["tabi", 29, 0.18, true], ["ball", 6.7, 0.66],
];
// What they are made of. kg: how heavy the real one is. grips: how well it holds on to what it lies on, from slick
// metal to rubber. dulls: how much of a jump it swallows when something lands on it.
// What is flat doesn't stand. lies: how thick it is then, cm, and clothes, too. deep: how far the others go back, in parts of their longer side.
// swings: how far it can be turned to its side when it comes, radians. leans: it leans at the wall, behind all the others.
const MADE = {
	ball: { kg: 0.06, grips: 0.6, deep: 1 }, passport: { kg: 0.04, grips: 0.4, lies: 0.7, swings: 0.9 }, racket: { kg: 0.3, grips: 0.4, lies: 2.2, swings: 0.7 }, cap: { kg: 0.1, grips: 0.7, dulls: 0.75, deep: 0.7 },
	macbook: { kg: 1.6, grips: 0.34, lies: 1.6, swings: 0.6 }, boot: { kg: 0.8, grips: 0.62, deep: 0.36 }, roller: { kg: 0.5, grips: 0.75, dulls: 0.3, deep: 0.44 }, manta: { kg: 0.06, grips: 0.7, dulls: 0.7, deep: 0.8 },
	bike: { kg: 11, grips: 0.55, deep: 0.05, swings: 1.27, leans: true }, tabi: { kg: 0.35, grips: 0.62, lies: 8 }, pixel: { kg: 0.19, grips: 0.3, lies: 1.1, swings: 0.9 }, aer: { kg: 1.7, grips: 0.6, dulls: 0.5, deep: 0.4 },
	bomber: { kg: 1.3, grips: 0.75, lies: 9 }, pants: { kg: 0.7, grips: 0.8, lies: 5 }, blazer: { kg: 1, grips: 0.7, lies: 6 }, sony: { kg: 0.25, grips: 0.5, lies: 7 }, suitcase: { kg: 3.5, grips: 0.36, deep: 0.42 }, shirt: { kg: 0.3, grips: 0.7, lies: 4 },
};
const FLOOR = { grips: 0.5, dulls: 0 };
const heft = (kg) => kg ** 0.6; // the bike is 180 times as heavy as a ball. That much would crush the pile, so it is less here
// How far each gives way when it hits something, before it springs back. What isn't here is hard:
const GIVES = { ball: 0.14, aer: 0.07, tabi: 0.06, boot: 0.05, roller: 0.03, cap: 0.15, manta: 0.12 };
// How clothes hang from the hand, see cloth.js. core: which of its circles are its body, by where they are in the picture, and how large they are,
// as the rest is soft. A jacket has its body in the middle, and its hood and sleeves hang from that.
const HANGS = {
	bomber: { cells: [14, 13], flat: 0.88, limp: 0.25, core: [(u, v) => v > 0.3 && u > 0.2 && u < 0.8, 0.94], firm: (u, v) => (v < 0.2 ? 0.34 : u < 0.2 || u > 0.8 ? 0.16 : 0.55) },
	pants: { cells: [6, 17], flat: 0.82, limp: 0.45, core: [(u, v) => v < 0.55, 0.9], firm: (u, v) => 0.34 * (1 - v) ** 1.5 + 0.03 },
	blazer: { cells: [11, 16], flat: 0.92, limp: 0.12, core: [(u) => u > 0.2 && u < 0.8, 0.92], firm: (u) => (u < 0.18 || u > 0.82 ? 0.2 : 0.6) },
	shirt: { cells: [13, 18], flat: 0.84, limp: 0.7, core: [(u, v) => v > 0.2 && u > 0.2 && u < 0.8, 0.7], firm: (u, v) => (u < 0.16 || u > 0.84 ? 0.05 : 0.26 - 0.14 * v) },
};
const PULL = 19, HARDEST = 2600, STRONG = 90; // how fast the hand draws a thing to it, per second and px/s at most, and how hard, in times its weight
const REACH = 9; // px around a thing that still count as on it, for a finger
const SPRING = 520, CALMS = 19;
const SMALLEST = 0.42; // of their size, where there is little room
const FALLS = 1900, STEP = 1 / 120, TIMES = 8; // px/s² when things have their full size, seconds, and how often each touch is looked at in a step
const LONGEST = 0.15; // seconds between two pictures. When a phone needs longer than that they get slower, and else they don't
const SINK = 0.8; // px that they may lie in each other
const ROLLS = 0.9; // how much of its speed a ball loses on the floor, in parts per second
const UPRIGHT = 210, SWAYS = 17, NEXT = 0.6; // how soon what was hit stands upright again, how soon it stands still, and how far that can be from how its picture was drawn, radians
const SIDES = 4; // px that they stay away from the sides
const LEAVES = 0.55; // seconds
const THIN = 2.5, HIGHEST = 16, CARELESS = 0.55; // cm that something is thick at most, so that others can lie on it, px that it may lie above the floor then, and how often something does that without looking for a place of its own
const COVERED = 0.3, LAID = 0.55, CROWDED = 1.3; // so much of a thing that another one comes to lie on, and it goes, and more when someone puts that there. And so much of the floor that they take in all
const WAITS = 0.12; // seconds until it comes, while its light already gets dim
const SHINES = 0.9; // for so many seconds after it came out the light of the tear can be seen on it
const CLEAR = 0.3; // seconds after that until it can come to rest
const PITCH = 0.45; // radians that what is flat has fallen over backwards when it comes down
const RESTS = 0.5, STAYS = 3.5; // one that went no further than so many px in so many seconds has come to rest
const FASTEST = 2800; // px/s
const HIT = 80; // px/s. What hits harder than this wakes what it hits
const PLAY = 0.42, ASIDE = 0.05; // how far back the cat plays, and how much nearer the ball is
const ASKS = 2; // how often one that came down on another looks for a better place
const LIFTED = 40; // px that a thing in the hand is above the floor, as long as it is in front of that
const DOTS = 3, MOST = 3.2e6; // dots to a px, and in all

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
const slow = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const mix = (a, b, t) => a + (b - a) * t;

// ledge: what they don't cover. under: what they don't pile up over. light and dark: the colors of the brightest and of the panel.
// glow: tells how much light comes out of the tears, and from where.
export function createThings({ panel, after: before, ledge, under, light, dark, glow, motionOk, signal }) {
	const canvas = Object.assign(document.createElement("canvas"), { className: "home-split__things" });
	canvas.setAttribute("aria-hidden", "true");
	before.after(canvas);
	const redraw = () => { if (room && !raf) draw(); }, stage = createStage(canvas, { light, dark, back: redraw }), pictures = {}, floor = createFloor(), lies = createLies({ stage, loaded: redraw }), clothes = createClothes({ stage, loaded: redraw });
	let things = [], row = THINGS.map((_, k) => k), room = null, raf = 0, last = 0, left = 0, waits = 0, tried = false, hand = null, pressed = new Map(), laid = 0, lamp = 0, plays = false, beats = 0, came = 0;

	const load = () => Promise.all([...new Set(THINGS.map(([name]) => name))].filter((name) => !clothes.isCloth(name)).map((name) => {
		const picture = new Image();
		picture.src = `/assets/images/streaks/${name}.webp?v=11`;
		return picture.decode().then(() => { pictures[name] = { image: picture }; }, () => {});
	})).then(() => { lies.load(); }); // the first one that falls is a ball, so nothing waits for that

	function measure() {
		const { clientWidth: width, clientHeight: height } = panel;
		if (!width || !height) return;
		const foot = panel.getBoundingClientRect();
		const dots = Math.min(window.devicePixelRatio || 1, DOTS, Math.sqrt(MOST / (width * height)));
		stage.size(...cover(canvas, panel, dots), dots);
		const inPanel = (element) => { const { left: x, top, right, bottom } = element.getBoundingClientRect(); return { left: x - foot.left, top: top - foot.top, right: right - foot.left, bottom: bottom - foot.top }; };
		const top = inPanel(under).bottom + 14, year = inPanel(ledge);
		// As large as there is room for: the widest of them has to fit between the sides, and the tallest that stands under the words.
		const stands = THINGS.filter(([name]) => !MADE[name].lies), wide = Math.max(...THINGS.map(([name, long]) => long * (MADE[name].lies ? 1 : shapes[name].box[0]))), high = Math.max(...stands.map(([name, long]) => long * shapes[name].box[1]));
		const scale = Math.max(floor.fits(wide, high, width, height - top), SMALLEST), lines = room && things.map((thing) => floor.line(thing.back));
		room = { width, height, top, scale, px: 100 * CM * scale, falls: FALLS * scale, ledge: { left: year.left - 9, right: width + 200, top: year.top - 9 } };
		floor.measure({ width, height, scale, year: room.ledge });
		things.forEach((thing, k) => { fit(thing); thing.garment?.isNew(); if (lines) thing.y += floor.line(thing.back) - lines[k]; });
		rouse();
		wake();
		redraw();
	}
	function fit(thing) {
		const { name, shape, long } = thing, size = long * CM * room.scale, { lies: thick = 0, deep = 0, leans = false, swings = 0, kg } = MADE[name];
		thing.cloth = null; // made anew in its new size
		thing.size = size;
		// One over its mass, and over how hard it is to turn. When it rests it can't be moved.
		thing.light = 1 / heft(kg);
		thing.loose = thing.light / (shape.turn * size * size);
		const [isCore, large] = HANGS[name]?.core || [() => true, 1], [wide, high] = shape.box, [mx, my] = shape.middle;
		thing.circles = shape.circles.filter(([x, y]) => isCore((x + mx) / wide, (y + my) / high)).map(([x, y, r]) => [(thing.flip ? -x : x) * size, y * size, r * size * large]);
		thing.reach = Math.max(...thing.circles.map(([x, y, r]) => Math.hypot(x, y) + r));
		thing.outline = shape.circles.map(([x, y, r]) => [(thing.flip ? -x : x) * size, y * size, r * size]); // with all that is soft
		// For its place on the floor (floor.js).
		Object.assign(thing, { leans, swings, lies: thick * CM * RISES * room.scale, deep: thick ? 9 * room.scale : deep * size, sketch: thing.outline.slice(0, 14) });
		if (clothes.isCloth(name)) {
			const falls = clothes.falls(name), { px } = room;
			thing.feet = falls.map(({ feet }) => feet.map((one) => one.map((v) => v * px)));
			thing.ends = falls.map(({ ends: [from, to, down], low }) => [from * px, to * px, (down - low * RISES) * px]);
			thing.wears = { ways: falls.map((_, k) => k), circles: (which, time, near) => clothes.circles(name, which, time, px * near), low: (which, near) => falls[which].low * RISES * px * near };
		}
		// It stands as its picture was drawn, or the way next to that in which it stands firmly.
		thing.stand = thick || leans ? 0 : seats(thing.circles).map(({ angle }) => closest([angle], 0)).find((angle) => Math.abs(angle) < NEXT) ?? 0;
	}

	// Where each of its circles is now.
	function place(thing) {
		const cos = Math.cos(thing.angle), sin = Math.sin(thing.angle), big = floor.near(thing.back), wide = Math.cos(thing.yaw);
		thing.at = thing.circles.map(([x, y, r]) => [(x * wide * cos - y * sin) * big, (x * wide * sin + y * cos) * big, r * big]);
		thing.low = Math.max(...thing.at.map(([, y, r]) => y + r)); // how far it goes down from its middle
		thing.flat = mix(TILT, 1, Math.cos(thing.tips)); // how high it looks, when it falls over backwards
	}
	// Those that lie still aren't worked out until something near them moves.
	const rouse = (some = things) => { for (const thing of some) if (thing.rests) Object.assign(thing, { rests: false, since: 0, awake: thing.slept > 1 ? 0 : thing.awake, slept: 0, from: [thing.x, thing.y, thing.angle] }); };
	const beside = (one, isAny = false) => things.filter((other) => other !== one && (other.rests || isAny) && meets(one, other) && Math.abs(one.x - other.x) < one.reach + other.reach + 16 && Math.abs(one.y - other.y) < one.reach + other.reach + 16
		&& one.at.some(([px, py, pr]) => other.at.some(([qx, qy, qr]) => (one.x + px - other.x - qx) ** 2 + (one.y + py - other.y - qy) ** 2 < (pr + qr + 4) ** 2)));
	// Two only bump into each other when both stand or fall, and neither is in front of the other, or on its way past it. What is flat
	// and just came out of a tear goes past everything, as it is going to lie on the floor, and so do clothes. What leans at the wall is behind the others.
	const passes = (thing) => thing.laid || thing.wears || thing.leans || hand?.thing === thing || (thing.plan?.isWhole && thing.lies) || (thing.plan && Math.abs(thing.plan.back - thing.back) > 0.07);
	const meets = (a, b) => {
		if (passes(a) || passes(b)) return false;
		const p = a.deep * floor.near(a.back), q = b.deep * floor.near(b.back);
		return Math.abs(floor.depth(a.back) + p / 2 - floor.depth(b.back) - q / 2) < (p + q) * 0.4;
	};
	const fixed = (thing) => !thing || thing.rests;
	const eases = (thing) => (fixed(thing) ? 0 : thing.light), turns = (thing) => (fixed(thing) ? 0 : thing.loose / floor.near(thing.back) ** 2);
	const ownWay = (thing) => Boolean(thing.wears) && hand?.thing !== thing; // clothes that fall, or lie there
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
			const touch = { a, b, nx, ny, ax, ay, bx, by, hard: per(nx, ny), rough: per(-ny, nx), pushed: 0, rubbed: 0, parted: 0, holds: 0, key: (a.which * 32 + i) * 1024 + (b ? b.which * 32 + k : 1000 + k) };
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
			if (a.laid || a.door || ownWay(a)) return;
			const foot = floor.line(a.back), isByYear = floor.isInFront(a.back) && hand?.thing !== a;
			if (a.lies && hand?.thing !== a && a.y + a.low > foot - (a.plan?.over || 0) * a.near) flats.add(a);
			a.at.forEach(([cx, cy, r], n) => {
				const x = a.x + cx, y = a.y + cy;
				add(a, null, 1, 0, x - r, y, r + SIDES - x, n, 0);
				add(a, null, -1, 0, x + r, y, x + r + SIDES - width, n, 1);
				if (!a.lies || hand?.thing === a) add(a, null, 0, -1, x, y + r, y + r - foot, n, 2);
				add(a, null, 0, 1, x, y - r, r - y, n, 3); // it can be thrown, but not out at the top
				if (!isByYear) return;
				// The year, which is a box in the corner.
				const nx = Math.max(from - x, 0), ny = Math.max(top - y, 0), far = Math.hypot(nx, ny);
				if (far > 0 && far < r) add(a, null, -nx / far, -ny / far, x + nx, y + ny, r - far, n, 4);
				else if (far === 0) add(a, null, x - from < y - top ? -1 : 0, x - from < y - top ? 0 : -1, x, y, r + Math.min(x - from, y - top), n, 4);
			});
			for (let k = i + 1; k < things.length; k++) {
				const b = things[k];
				if (b.door || b.laid || Math.hypot(a.x - b.x, a.y - b.y) > a.reach + b.reach || !meets(a, b)) continue;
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
		Object.assign(thing, { laid, plan: null, ...nearest(thing, thing.angle), tips: Math.max(thing.tips, 0.12), tipping: 2 + hit * 0.002, hops: Math.min(hit * thing.jumps * 0.8, 260), over: 0, vy: 0 });
		thing.over = heap(thing);
		thing.hop = Math.max(floor.line(thing.back) - thing.y - thing.low - thing.over, 0); // when it lay on something that stands
	}
	// How high what already lies there holds it, or will when it gets there.
	const heap = (thing, { x, back, angle } = goal(thing)) => {
		const feet = floor.ground(thing, x, back, angle);
		return Math.max(0, ...things.filter((other) => other !== thing && other.laid && (other.laid < thing.laid || !thing.laid) && !other.leaving
			&& floor.ground(other, ...spot(other)).some(([x, z, r]) => feet.some(([fx, fz, fr]) => Math.hypot(x - fx, z - fz) < r + fr - 5))).map((other) => other.over + other.lies * floor.near(other.back)));
	};
	// When one of those is taken away, what lay on it comes down.
	function sink() {
		for (const thing of things.filter((one) => one.laid).sort((a, b) => a.laid - b.laid)) {
			const over = Math.min(heap(thing), thing.over);
			if (over >= thing.over - 0.5) continue;
			if (thing.wears) thing.off -= thing.over - over; else thing.hop += thing.over - over;
			thing.over = over;
			rouse([thing]);
		}
	}
	const less = (speed, by) => Math.sign(speed) * Math.max(Math.abs(speed) - by, 0);
	function tip(thing) {
		const { scale, falls } = room, holds = MADE[thing.name].grips * falls * STEP;
		thing.hops -= falls * STEP;
		thing.hop += thing.hops * STEP;
		if (thing.hop <= 0) { thing.hop = 0; thing.hops = thing.hops < -70 ? -thing.hops * thing.jumps * 0.8 : 0; }
		thing.tipping += ((1.5 * falls) / clamp(thing.low * 2, 40 * scale, 150 * scale)) * Math.sin(Math.max(thing.tips, 0.1)) * STEP;
		thing.tips += thing.tipping * STEP;
		if (thing.tips > Math.PI / 2) { thing.tips = Math.PI / 2; thing.tipping = thing.tipping > 2.5 ? -thing.tipping * 0.2 : 0; }
		if (!thing.hop) thing.vx = less(thing.vx, holds);
		thing.x += thing.vx * STEP;
		// It turns on for a moment, as long as there is a picture of how it lies like that.
		thing.spin = Math.abs(thing.spin) < 0.05 ? 0 : thing.spin * Math.exp(-STEP * (thing.hop ? 2 : 12));
		const { lands } = nearest(thing, thing.angle, thing.pose), off = lands - thing.angle;
		thing.angle += Math.abs(off) < 0.004 ? off + thing.spin * STEP : off * (1 - Math.exp(-STEP * 9));
		place(thing);
		// It stays inside the panel.
		const ends = thing.at.map(([x, , r]) => [x - r, x + r]), least = -Math.min(...ends.map((one) => one[0])), most = room.width - Math.max(...ends.map((one) => one[1])), to = clamp(thing.x, Math.min(least, most), most);
		if (to !== thing.x) { thing.x = to; thing.vx *= -0.2; }
		thing.y = floor.line(thing.back) - thing.over - thing.hop - thing.low * thing.flat;
		return thing.tips === Math.PI / 2 && !thing.tipping && !thing.hop && !thing.vx && !thing.spin && Math.abs(off) < 0.004;
	}
	// --- Clothes fall, turn over and come to lie the way it was worked out for them. Nothing is in their way.
	function wear(thing) {
		const { door, plan, wears, fall, garment } = thing, low = () => wears.low(fall, floor.near(thing.back));
		if (door && (door.waits -= STEP) > 0) return;
		thing.time += STEP;
		if (!door) thing.out += STEP;
		else if ((door.gone += STEP) >= door.lasts) { Object.assign(thing, { door: null, out: 0 }); plan.since = thing.time; }
		if (thing.time < 0) {
			thing.vy = (thing.vy + room.falls * STEP) * Math.exp(-(thing.air + SLOWS) * STEP);
			thing.vx *= Math.exp(-SLOWS * STEP);
			thing.x += thing.vx * STEP; thing.y += thing.vy * STEP;
			if (!thing.door) thing.back = mix(plan.from, plan.back, clamp(1 - thing.time / plan.since, 0, 1)); // it comes nearer
			thing.y = Math.min(thing.y, floor.line(thing.back) - low());
			return;
		}
		if (!thing.laid) {
			laid++;
			Object.assign(thing, { laid, back: plan.back, plan: null, vy: 0, over: 0 });
			thing.over = Math.min(heap(thing), 7 * room.scale); // it falls around what is under it
			thing.off = thing.y - floor.line(thing.back) + thing.over + low();
		}
		thing.vx *= Math.exp(-STEP * SLIDES);
		thing.off *= Math.exp(-STEP * 26);
		thing.x += thing.vx * STEP;
		thing.y = floor.line(thing.back) - thing.over - low() + thing.off;
		if (thing.time > clothes.falls(thing.name)[fall].lasts && Math.abs(thing.vx) < 1 && Math.abs(thing.off) < 0.1 && !garment.isChanging()) thing.rests = true;
	}

	// --- Where it goes.
	// Where it is going to be, when it comes out of a tear, or else where it is. For clothes the angle is which of their ways to fall it is.
	const goal = (thing) => (thing.plan?.isWhole ? thing.plan : { x: thing.x, back: thing.back, angle: thing.wears ? thing.fall : thing.angle });
	const spot = (thing) => { const { x, back, angle } = goal(thing); return [x, back, angle]; };
	// What can lie on what: everything on clothes, and clothes and what is flat on what is flat and hard. Nothing lies on what stands. Only on what is down already, and
	// not too high.
	const isHard = (thing) => !thing.wears && thing.lies > 0 && MADE[thing.name].lies <= THIN;
	const bears = (other, thing) => Boolean(other.laid) && other.over < HIGHEST * room.scale && (Boolean(other.wears) || (isHard(other) && (Boolean(thing.wears) || isHard(thing))));
	const counts = (thing) => things.filter((other) => other !== thing && !other.leaving && hand?.thing !== other);
	// What the others take of the floor, or will when they have come down, what they hide of it, and which of them it may lie on. Those that came last are worth the most.
	function around(thing) {
		const others = counts(thing), isTheBall = (other) => plays && other === theBall();
		return {
			others: others.flatMap((other, k) => (bears(other, thing) && !isTheBall(other) ? [] : floor.ground(other, ...spot(other)).map((one) => [...one, 0.3 + (0.7 * (k + 1)) / others.length]))),
			beds: others.filter((other) => bears(other, thing)).map((other) => ({ on: floor.ground(other, ...spot(other)), isHard: isHard(other) })),
			veils: others.flatMap((other) => floor.veil(other, ...spot(other))),
			shy: Math.random() < CARELESS ? 0.04 : 0.45, // it lies where it falls, or rather finds a place of its own
		};
	}
	// What it would cover for the most part makes room for it. And when it gets crowded, the ones that came first go.
	const takes = (thing) => floor.ground(thing, 0, 0, goal(thing).angle).reduce((sum, [, , r]) => sum + r * r, 0) * 2.4; // px²: the circles lie on each other
	function makeRoom(thing, { x, back, angle }, much = COVERED) {
		const feet = floor.ground(thing, x, back, angle);
		let all = takes({ ...thing, plan: null, fall: angle }) + counts(thing).reduce((sum, other) => sum + takes(other), 0);
		for (const other of counts(thing)) {
			if (all < floor.area() * CROWDED) break;
			if (plays && other === theBall()) continue;
			all -= takes(other);
			other.leaving = 0.001;
		}
		for (const other of counts(thing)) {
			if (bears(other, thing) || (plays && other === theBall())) continue;
			let all = 0, covered = 0;
			for (const [fx, fz, r] of floor.ground(other, ...spot(other))) {
				all += r * r;
				covered += r * r * clamp(Math.max(...feet.map(([gx, gz, q]) => (q + r - Math.hypot(fx - gx, fz - gz)) / (2 * Math.min(q, r)))), 0, 1);
			}
			if (covered > all * much) other.leaving = 0.001;
		}
	}
	// When someone let it go: it comes down near by, the way it reaches with the least turning.
	function aim(thing) {
		const { vx } = thing, isRound = thing.name === "ball", isLow = floor.line(thing.back) - thing.y - thing.low < LIFTED + 6;
		if (thing.wears) thing.vy = Math.max(thing.vy, -Math.sqrt(2 * room.falls * Math.max(thing.y - 4, 0))); // no higher than the panel
		const about = lasting(thing, floor.line(0.5) - thing.y - lowest(thing, thing.angle, floor.near(0.5)), room.falls), x = thing.x + vx * about * 0.95, ends = thing.angle + thing.spin * about;
		const how = { roams: isLow ? 60 : 24, at: isLow ? thing.back : null, stays: isLow, ...around(thing), shy: 0 };
		if (thing.wears) { // however hard it is thrown, it comes down in the panel
			const falls = clothes.falls(thing.name), off = (which) => 1 - Math.cos(thing.angle + falls[which].turned[1]), fall = thing.wears.ways.reduce((best, which) => (off(which) < off(best) ? which : best));
			const goes = floor.find(thing, { x, ways: [fall], ...how, roams: 120 }), lasts = Math.max(lasting(thing, floor.line(goes.back) - thing.wears.low(fall, floor.near(goes.back)) - thing.y, room.falls), 0.16);
			thing.garment.changes();
			Object.assign(thing, { fall, vx: sideways(goes.x - thing.x, lasts), time: -lasts, plan: { ...goes, from: thing.back, since: -lasts, isWhole: true }, angle: 0, spin: 0, cloth: null, out: 0 });
			return makeRoom(thing, goes, LAID);
		}
		const angle = isRound ? 0 : thing.lies ? nearest(thing, ends).lands : thing.stand, goes = floor.find(thing, { x, ways: [angle], ...how });
		if (isRound && plays) Object.assign(goes, { x, back: PLAY - ASIDE });
		const lasts = lasting(thing, floor.line(goes.back) - thing.y - lowest(thing, goes.angle, floor.near(goes.back)), room.falls);
		if (thing.lies) thing.spin = clamp((closest([goes.angle], thing.angle) - thing.angle) / Math.max(lasts, 0.12), -12, 12); // it comes down the way that it can lie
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
			return;
		}
		const { plan } = thing;
		if (!plan) return;
		const part = clamp((thing.age - plan.starts) / plan.lasts, 0, 1), gone = plan.isWhole ? part : part * part * (3 - 2 * part);
		if (plan.isWhole && thing.lies) Object.assign(thing, { tips: PITCH * part, near: part ** 3 });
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
		const { nx, ny, hard, rough } = touch, was = touch.pushed, rubbed = touch.rubbed;
		touch.pushed = Math.max(was + (touch.wants - along(touch, nx, ny)) * hard, 0);
		push(touch, nx * (touch.pushed - was), ny * (touch.pushed - was));
		touch.rubbed = clamp(rubbed - along(touch, -ny, nx) * rough, -touch.holds * touch.pushed, touch.holds * touch.pushed);
		push(touch, -ny * (touch.rubbed - rubbed), nx * (touch.rubbed - rubbed));
	}
	// The hand draws a thing by the point where it was taken, no harder than it can.
	function grip() {
		const { thing, to } = hand, cos = Math.cos(thing.angle), sin = Math.sin(thing.angle), big = floor.near(thing.back), ax = (hand.at[0] * cos - hand.at[1] * sin) * big, ay = (hand.at[0] * sin + hand.at[1] * cos) * big;
		const pull = PULL / (1 + 0.28 / thing.light), dx = (to[0] - thing.x - ax) * pull, dy = (to[1] - thing.y - ay * thing.flat) * pull, much = Math.min(HARDEST / (Math.hypot(dx, dy) || 1), 1), most = (STRONG * FALLS * STEP) / thing.light;
		const { light: eased } = thing, loose = turns(thing), a = eased + ay * ay * loose, b = -ax * ay * loose, d = eased + ax * ax * loose, whole = a * d - b * b;
		let sx = 0, sy = 0;
		return () => {
			const ex = dx * much - (thing.vx - thing.spin * ay), ey = dy * much - (thing.vy + thing.spin * ax);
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
			thing.garment?.passes(STEP);
			if (thing.rests) continue;
			if (ownWay(thing)) { wear(thing); continue; }
			if (thing.yaw) unwind(thing);
			if (thing.door) { emerge(thing); place(thing); continue; }
			thing.out += STEP;
			if (thing.laid) continue;
			if (thing.leans && !thing.plan?.isWhole) thing.spin -= (Math.sin(thing.angle) * 70 + thing.spin * 9) * STEP; // it is held upright
			// What was hit stands upright again, as long as it is on the floor.
			else if (!thing.lies && thing.name !== "ball" && hand?.thing !== thing && thing.y + thing.low > floor.line(thing.back) - 14) thing.spin += ((closest([thing.stand], thing.angle) - thing.angle) * UPRIGHT - thing.spin * SWAYS) * STEP;
			travel(thing);
			thing.vy += room.falls * STEP;
			if (thing.air) thing.vy *= Math.exp(-thing.air * STEP);
			place(thing);
		}
		const found = touches(), pulls = hand && grip(), fastest = Math.max(0, ...things.map((thing) => Math.hypot(thing.vx, thing.vy)));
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
			if (ownWay(thing)) continue;
			const most = hand?.thing === thing ? FASTEST : fastest * 1.9 + 240, speed = Math.hypot(thing.vx, thing.vy);
			if (speed > most) { thing.vx *= most / speed; thing.vy *= most / speed; }
			thing.spin = clamp(thing.spin, -30, 30);
		}
		for (const { a, b } of found) if (b) for (const one of [a, b]) if (!one.rests && !one.plan && !one.laid && one.y + one.low < floor.line(one.back) - 5 && one.age > (one.asked || 0) + 0.25) slide(one);
		for (const thing of things) {
			if (thing.rests) { // two that wake each other over and over count as awake all along
				thing.slept += STEP;
				continue;
			}
			if (thing.door || ownWay(thing)) continue;
			if (thing.laid) { thing.rests = tip(thing); continue; }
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
			if (hand?.thing === thing) {
				thing.spin *= 0.97; // it doesn't swing for long
				if (thing.wears && (thing.turn = !thing.turn)) hang(thing); // every other step is enough
			}
			const { x, y, angle, from } = thing;
			thing.since += STEP;
			thing.awake += STEP;
			const near = STAYS * Math.max(thing.awake / 3, 1); // the longer it takes, the sooner it is enough
			if (!from || Math.hypot(x - from[0], y - from[1]) + Math.abs(angle - from[2]) * thing.reach > near) {
				if (from && thing.out > CLEAR && thing.since < 0.2) rouse(beside(thing)); // it really goes somewhere, and may have held them
				Object.assign(thing, { from: [x, y, angle], since: 0 });
			}
			else if (thing.since > RESTS && thing.out > CLEAR && hand?.thing !== thing) {
				if (thing.lies) fallOver(thing); // what is flat can't lean on something for long
				else Object.assign(thing, { rests: true, vx: 0, vy: 0, spin: 0 });
			}
		}
		if (!(beats = (beats + 1) % 8)) {
			sink();
			// What it lay on may have been moved from under it.
			for (const one of things) if (one.rests && !one.laid && one.y + one.low < floor.line(one.back) - 3 && !beside(one, true).length) rouse([one]);
		}
		if (things.some((thing) => thing.leaving >= 1)) {
			for (const thing of things) if (thing.leaving >= 1) { rouse(beside(thing)); thing.garment?.end(); if (hand?.thing === thing) hand = null; } // what lay on it comes down
			things = things.filter((thing) => !(thing.leaving >= 1));
			sink();
		}
		// Too high: the first one goes, and the rest comes down. When that has lain down and it wasn't enough, the one goes that sticks out.
		waits = things.some((thing) => thing.leaving || !(thing.rests || thing.door || thing.out < CLEAR)) ? 0.25 : waits - STEP;
		if (waits <= 0) leave();
	}
	const footOf = (thing) => floor.line(thing.back) - (thing.laid ? thing.over + (thing.hop || 0) : 0); // where the floor is for it
	// The net that clothes hang on in the hand goes where their body goes.
	function hang(thing) {
		const { x, y, angle, name, shape, garment } = thing, size = thing.size * floor.near(thing.back), pose = { x, y, cos: Math.cos(angle), sin: Math.sin(angle), speed: Math.hypot(thing.vx, thing.vy) };
		thing.cloth ||= createCloth({ places: garment.places(), width: shape.box[0] * size, height: shape.box[1] * size, middle: shape.middle.map((one) => one * size), size, pose, ...HANGS[name] });
		thing.cloth.fit(size, x, y);
		thing.cloth.step(STEP * 2, pose, { width: room.width, foot: footOf(thing) }, room.falls);
	}
	function leave() {
		const out = things.find((thing) => isTooHigh(thing)), goes = tried ? out : out && things.find((thing) => thing !== hand?.thing);
		tried = Boolean(goes) && !tried;
		if (goes) goes.leaving = 0.001;
	}

	// --- How it looks.
	// How the picture of its front is put down: a way from a place in that, 0 to 1, to the panel. x and y: its middle, flat: how high it looks
	function put(thing, x, y, flat = thing.flat) {
		const { size, flip, angle, yaw, pressed: much, pressedBy: [nx, ny], shape: { box: [w, h], middle: [mx, my] } } = thing, big = floor.near(thing.back), c = Math.cos(angle), s = Math.sin(angle), wide = (flip ? -big : big) * Math.cos(yaw);
		let all = after([c * wide, s * wide * flat, -s * big, c * big * flat, x, y], [w * size, 0, 0, h * size, -mx * size, -my * size]);
		if (much) { // pressed flat where it hit, it is as much wider
			const to = Math.atan2(ny, nx), p = Math.cos(to), q = Math.sin(to), less = 1 - much, more = 1 + much * 0.5, far = thing.reach * big * much * 0.6;
			const [a, b, d] = [p * p * less + q * q * more, p * q * (less - more), q * q * less + p * p * more];
			all = after([a, b, b, d, x - a * x - b * y - nx * far, y - b * x - d * y - ny * far], all);
		}
		return all;
	}
	const fallen = (thing) => thing.laid && !thing.wears && lies.of(thing, { foot: footOf(thing), near: floor.near(thing.back), upright: put(thing, thing.x, footOf(thing) - thing.low, 1), front: pictures[thing.name] });
	// By what can be seen of it. The spokes and strings count too.
	function isOn(thing, x, y, near) {
		if (thing.garment) return thing.garment.isAt(x, y, near);
		const down = fallen(thing);
		if (down) return down.isAt(x, y, near);
		return thing.at.some(([cx, cy, r]) => (x - thing.x - cx) ** 2 + ((y - thing.y) / thing.flat - cy) ** 2 < (r + near + 1) ** 2);
	}
	const top = (thing) => thing.y + Math.min(...(thing.wears ? thing.wears.circles(thing.fall, 0, floor.near(thing.back)) : thing.at).map(([, y, r]) => y - r)) * (thing.flat || 1);
	// From the one furthest back to the one in front, where they come down: so none of them gets in front of another one on its way. What lies on something comes
	// after that, and so does what stands in the middle of it. What is in the hand is over all.
	function inOrder() {
		const free = things.filter((one) => hand?.thing !== one).map((thing) => { const feet = floor.ground(thing, ...spot(thing)); return { thing, feet, deep: feet.reduce((sum, [, z]) => sum + z, 0) / feet.length, isFlat: Boolean(thing.lies), late: thing.laid || 1e6 + thing.came }; }).sort((a, b) => b.deep - a.deep), order = [], seen = new Set();
		const isOver = (a, b) => {
			let on = false, ahead = 0; // is the one on the other, and how much nearer is it where they are behind each other?
			for (const [x, z, r] of a.feet) for (const [u, w, q] of b.feet) {
				const aside = r + q - Math.abs(x - u);
				if (aside <= 0) continue;
				ahead += (w - z) * aside;
				on ||= Math.hypot(x - u, z - w) < r + q - 5;
			}
			return on && a.isFlat !== b.isFlat ? b.isFlat : on && a.isFlat ? a.late > b.late : ahead > 0;
		};
		const visit = (one) => {
			if (seen.has(one)) return;
			seen.add(one);
			for (const other of free) if (other !== one && !seen.has(other) && isOver(one, other)) visit(other);
			order.push(one.thing);
		};
		free.forEach(visit);
		return hand ? [...order, hand.thing] : order;
	}
	const isTooHigh = (thing) => thing.rests && top(thing) < room.top;
	const shines = () => (motionOk ? glow() : { much: 0, x: 0, y: 0 }); // the light of the tears, which goes again by itself
	const isLit = () => lamp === (things.length ? 1 : 0) && !shines().much;
	const isStill = () => isLit() && things.every((thing) => thing.rests && !thing.leaving && !thing.pressed) && !things.some(isTooHigh) && !hand;

	const BLACK = [0, 0, 0], WARM = [1, 0.98, 0.95];
	function draw() {
		if (stage.isLost()) return;
		const { width } = room, order = inOrder(), shine = shines();
		for (const thing of order) if (thing.garment) dress(thing); // before the rest, as their shadows are worked out apart from that
		stage.start();
		stage.spot(width / 2, floor.line(0.45), width * 0.78, floor.rise() * 1.15, WARM, 0.075 * lamp, 2.2);
		if (shine.much > 0) { // the light that falls on the floor out of a tear: from how high up, the wider and the weaker
			const at = floor.line(0.5), high = Math.max(at - shine.y, 0), wide = 90 + high * 0.66;
			stage.spot(shine.x, at, wide, wide * 0.4, WARM, shine.much * clamp(210 / (high + 130), 0.35, 1) * 0.23);
		}
		for (const thing of order) {
			const { x, y, back, leaving, door } = thing, much = leaving ? 1 - smooth(leaving) : 1;
			if (door && door.waits > 0) continue;
			// It is still a little pale when it comes, and what is further back gets less light.
			const how = { much, lit: shine.much * 0.13 * Math.exp(-Math.hypot(x - shine.x, y - shine.y) / 330) + 0.08 * (1 - slow(thing.out / 0.4)), far: 0.24 * back, door: door && edge(door) }, comes = door ? clamp(door.gone / door.lasts, 0, 1) : 1;
			if (thing.garment) {
				thing.garment.draw(thing.laid ? footOf(thing) : floor.line(back), much * comes * (hand?.thing === thing ? 0.7 : 1), { ...how, edge: rim(thing, thing.garment.box()) });
				continue;
			}
			const down = fallen(thing);
			shade(thing, much * comes * (thing.laid ? 1 - smooth(thing.tips / (Math.PI / 2)) : 1));
			if (down) { down.draw(how, 1); continue; }
			const map = put(thing, x, y);
			stage.picture(pictures[thing.name], [...map.slice(0, 5), map[5] + 3], { soft: 1, much: 0.26 * much, door: how.door }); // the shadow that it throws on what is behind it
			stage.picture(pictures[thing.name], map, { ...how, edge: rim(thing, map) });
		}
	}
	// The light of the tear that it came out of, on the edge that is next to it.
	function rim({ x, y, born, out }, map) {
		const [bx, by] = born || [x, y], far = Math.hypot(x - bx, y - by) || 1, much = out < SHINES ? 0.5 * Math.exp(-far / 170) * (1 - slow(out / SHINES)) : 0;
		return much < 0.02 ? null : [...backTo([...map.slice(0, 4), 0, 0], ((bx - x) / far) * 2.2, ((by - y) / far) * 2.2), much];
	}
	// Clothes, as they are now. Those that rest stay as they were drawn last.
	function dress(thing) {
		const { garment, x, y, back } = thing, px = room.px * floor.near(back);
		if (thing.door?.waits > 0 || (thing.rests && garment.isShown())) return;
		if (hand?.thing === thing) garment.hang(thing.angle, px, thing.cloth?.sways);
		else garment.fall(thing.fall, thing.time, px);
		garment.put(x, y, thing.laid ? footOf(thing) : floor.line(back), thing.door ? gathers(thing.door) : null);
	}
	// The shadow of what stands on the floor, or falls to it: dark where it touches it, and wider and fainter the higher it is.
	function shade(thing, much) {
		const foot = floor.line(thing.back), high = Math.max(foot - thing.y - thing.low, 0), big = floor.near(thing.back);
		const deep = clamp((thing.deep * big * TILT) / 2, 4, 26), ends = (some) => [Math.min(...some.map(([x, , r]) => x - r * 0.8)), Math.max(...some.map(([x, , r]) => x + r * 0.8))];
		const [from, to] = ends(thing.at), [near, far] = ends(thing.at.filter(([, y, r]) => y + r > thing.low - 9 * big));
		stage.spot(thing.x + (from + to) / 2 + 5, foot - deep * 0.8, (to - from) * 0.66 + high * 0.05, deep * 1.9 + high * 0.02, BLACK, 0.4 * much * Math.exp(-high / 240));
		stage.spot(thing.x + (near + far) / 2, foot - deep * 0.45, (far - near) * 0.62 + deep * 0.5, deep * 0.95, BLACK, 0.62 * much * Math.exp(-high / 26));
	}
	function tick(now) {
		left += Math.min((now - last) / 1000, LONGEST);
		last = now;
		for (; left >= STEP; left -= STEP) { step(); lamp = clamp(lamp + ((things.length ? 1 : -1) * STEP) / 0.8, 0, 1); }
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
	signal?.addEventListener("abort", () => { cancelAnimationFrame(raf); resized.disconnect(); stage.end(); });
	measure();

	return {
		load,
		canvas,
		// Lets the next one out of a tear, or the first after it that gets through. door(wide, middle, isOther): where one that takes this much of it to
		// both sides does, px, see pull.js. way: how fast the hand goes there, px/s. It takes some of that along. Says if one came.
		drop(door, way = [0, 0]) {
			if (!room || !door(SLIMMEST, room.width / 2)) return false;
			clothes.load();
			for (const which of row) {
				const [name, long, jumps, flip = false, air = 0] = THINGS[which], isCloth = clothes.isCloth(name);
				if (isCloth ? !clothes.has(name) : !pictures[name]) continue; // it isn't there yet
				const thing = {
					which, name, long: isCloth ? clothes.long(name) * 100 : long, jumps, flip, air, shape: isCloth ? clothes.shape(name) : shapes[name], x: 0, y: 0, angle: 0, yaw: 0, back: 1, vx: 0, vy: 0, spin: 0, age: 0, out: 0, leaving: 0, pressed: 0, pressing: 0, pressedBy: [0, -1],
					rests: false, since: 0, awake: 0, slept: 0, from: null, plan: null, near: 1, aside: null, asks: 0, laid: 0, tips: 0, pose: null, over: 0, hop: 0, off: 0, door: null, born: null, came: 0, garment: null, fall: 0, time: 0, cloth: null, at: [], low: 0, flat: 1,
				};
				fit(thing);
				if (thing.leans && floor.line(1) - thing.shape.box[1] * thing.size * floor.near(1) < room.top - 2) continue; // no room for it here
				const how = arrive(thing, { door, hand: way, room, floor, around: () => around(thing), spot: name === "ball" && (plays || things.every((one) => one.name === "ball")) ? PLAY - ASIDE : null });
				if (how === null) continue;
				if (!how) return false; // it waits until there is room next to the one before
				// There is one of each. When it is still there from before, it goes, and comes out again.
				for (const other of things) if (other.which === which && !other.leaving) other.leaving = 0.001;
				row = [...row.filter((one) => one !== which), which];
				const { door: tear, from: [x, y], angle, spin, yaw, vx, vy, back, passes: through, lasts, goes } = how;
				Object.assign(thing, { x, y, angle, spin, yaw, vx, vy, back, born: tear.at, door: { ...tear, waits: WAITS, gone: 0, lasts: through }, came: (came += 1) });
				if (isCloth) Object.assign(thing, { garment: clothes.make(name), fall: goes.angle, time: -lasts });
				makeRoom(thing, goes);
				thing.plan = { ...goes, from: back, starts: Infinity, since: -lasts, lasts: Math.max(lasts - through, 0.05), whole: lasts, yaw, isWhole: true, over: thing.lies ? heap(thing, goes) : 0 };
				tear.opens(WAITS + through);
				if (!isCloth) place(thing);
				things.push(thing);
				wake();
				return true;
			}
			return false;
		},
		// Is there a thing at this point? The one in front counts.
		find([x, y], near = 0) {
			for (const thing of inOrder().reverse()) {
				if (!thing.door && !thing.leaving && Math.hypot(x - thing.x, y - thing.y) < (thing.wears ? thing.size : thing.reach) + near && isOn(thing, x, y, near)) return thing;
			}
			return null;
		},
		// Takes the thing at this point into the hand. False when there is none.
		take(at, isFinger = false) {
			const thing = this.find(at) || (isFinger ? this.find(at, REACH) : null);
			if (!thing) return false;
			const { garment } = thing, big = floor.near(thing.back);
			rouse(beside(thing));
			if (garment) { // it hangs from the place where it was taken
				const [gx, gy] = garment.grips(...at), angle = -clothes.falls(thing.name)[thing.fall].turned[1], c = Math.cos(angle), s = Math.sin(angle), x = at[0] - (gx * c - gy * s), y = at[1] - (gx * s + gy * c);
				garment.changes(x - thing.x, y - thing.y);
				Object.assign(thing, { x, y, angle, rests: false });
			}
			const dx = (at[0] - thing.x) / big, dy = (at[1] - thing.y) / big / (garment ? 1 : thing.flat), cos = Math.cos(thing.angle), sin = Math.sin(thing.angle);
			hand = { thing, at: [dx * cos + dy * sin, dy * cos - dx * sin], to: at };
			things = [...things.filter((one) => one !== thing), thing]; // to the front
			rouse([thing]);
			Object.assign(thing, { laid: 0, over: 0, hop: 0, off: 0, cloth: null, plan: null, asks: 0, vx: 0, vy: 0, spin: 0, came: (came += 1), flat: garment ? 1 : thing.flat });
			place(thing);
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
		floor: () => ({ y: floor.line(PLAY), near: floor.near(PLAY) }), // where they play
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
		clear() { for (const { garment } of things) garment?.end(); things = []; },
		dress: () => clothes.load(),
		fall(at, way) { this.drop((wide, middle, isOther) => ({ at, n: [0, isOther ? -1 : 1], along: [1, 0], rim: () => [[at[0] - wide, at[1]], [at[0] + wide, at[1]]], opens() {} }), way); }, // out of nowhere
		next(name) { const which = THINGS.findIndex(([one], k) => one === name && row.includes(k)); row = [which, ...row.filter((one) => one !== which)]; }, // what comes next
		// for the tests: seconds that go by, and what there is
		pass(seconds) { cancelAnimationFrame(raf); raf = 0; lamp = things.length ? 1 : 0; let gone = 0; for (; gone < seconds && !isStill(); gone += STEP) step(); draw(); return gone; },
		look: () => ({ room, resting: !raf, things: things.map((thing) => {
			const { which, name, x, y, angle, at, age, rests, size, flip, shape, vx, vy, spin, back, laid, flat, over, low, leaving, door, time, plan } = thing, feet = floor.ground(thing, x, back, thing.wears ? thing.fall : angle), wide = thing.wears ? feet.map(([fx, , r]) => [fx - r, fx + r]) : at.map(([cx, , r]) => [x + cx - r, x + cx + r]);
			return {
				which, name, size, flip, middle: shape.middle, at, feet, foot: floor.line(back), x, y, angle, vx, vy, spin, back, age, rests, laid, flat, over, leaving, isComing: Boolean(door), time, plan,
				top: top(thing), bottom: thing.wears && !at.length ? y + thing.wears.low(thing.fall, floor.near(back)) : y + low * flat, left: Math.min(...wide.map(([from]) => from)), right: Math.max(...wide.map(([, to]) => to)),
			};
		}) }),
	};
}
