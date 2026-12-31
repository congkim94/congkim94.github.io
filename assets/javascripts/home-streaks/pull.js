// The panel's surface, which tears where it is pulled. A press opens a small slit. Dragging tears it on,
// along the way the hand goes: what is torn stays where it is. When it is let go
// it closes from its ends, and the surface is whole again. Where something comes through it opens wider, and stays
// open until that is out.

export const MOST = 8; // tears at once
export const POINTS = 288; // on each, one every APART px, and the last one under the hand
export const APART = 16;
export const PART = 8; // points in each part of a tear, see points()
export const STAYS = 0; // seconds that it stays open when it is let go
const OPEN = 5; // of MOST. When there are more, the oldest closes early
const SLIT = 19; // px. Half of what a press opens by itself
const LONGEST = 4000; // px. What is torn further back than this closes again, or there would be no end to it

const SOFT = 26; // px
export const GAPES = 8; // at once
// How far it is open there, by how far that is from the middle of it, 0 to 1. The same is in scene.js.
export const gapes = (u) => Math.max(1 - u * u, 0) ** 1.25;
export const GAPE = [0.06, 0.46, 0.82, 1.34]; // seconds after something is on its way: it begins to open for it, is open, begins to close, and is closed

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const far = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);

export function createPull() {
	let tears = [], hand = null;
	const table = new Float32Array(MOST * 2 * POINTS * 4);

	// A spring, in steps small enough to stay calm.
	function spring(at, speed, goal, stiff, damp, elapsed) {
		for (let i = 0, n = Math.max(1, Math.ceil(elapsed / 0.008)), s = elapsed / n; i < n; i++) for (const k of at.keys()) {
			speed[k] += ((goal[k] - at[k]) * stiff - speed[k] * damp) * s;
			at[k] += speed[k] * s;
		}
	}
	const point = (at, x) => ({ at: [...at], x, open: [0], speed: [0], body: 0, light: 0 }); // x is how far along it is, px
	const last = (tear) => tear.points[tear.points.length - 1];

	// Until the hand has gone somewhere there is only the slit, which turns to where it is going.
	function slit(tear, elapsed) {
		const { pressed, points, turn } = tear, way = [hand[0] - pressed[0], hand[1] - pressed[1]], gone = Math.hypot(...way);
		if (gone > 2) {
			for (const k of [0, 1]) turn[k] += (way[k] / gone - turn[k]) * (1 - Math.exp(-elapsed / 0.05));
			const size = Math.hypot(...turn) || 1;
			for (const k of [0, 1]) turn[k] /= size;
		}
		points.forEach((one, i) => { one.at = [0, 1].map((k) => pressed[k] + turn[k] * (i - 1) * SLIT); });
		if (gone < SLIT) return;
		// From here on it is laid down along the way.
		tear.running = true;
		const start = points[0].at;
		tear.points = [points[0]];
		tear.tip = [...points[2].at];
		tear.points.push({ ...points[2], at: [...start], x: 0 });
		lay(tear);
	}
	// How much light goes out at each point. Seen from the lamp a tear comes to an end wherever it turns back, and
	// the light fades out towards that, over SOFT px.
	function fade({ points, lamp }) {
		const seen = [0], ends = [0]; // the angle at which the lamp sees each of them
		for (let i = 1; i < points.length; i++) {
			const [a, b] = [points[i - 1].at, points[i].at].map((at) => [at[0] - lamp[0], at[1] - lamp[1]]);
			seen.push(seen[i - 1] + Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
			if (i > 1 && (seen[i] - seen[i - 1]) * (seen[i - 1] - seen[i - 2]) < 0) ends.push(i - 1);
		}
		ends.push(points.length - 1);
		for (let i = 0, k = 0; i < points.length; i++) {
			if (i > ends[k + 1]) k++;
			points[i].light = smooth(Math.min(...[ends[k], ends[k + 1]].map((end) => Math.abs(seen[i] - seen[end]))) * far(points[i].at, lamp) / SOFT);
		}
	}
	// Puts points down behind the tip, and the last one on it.
	function lay(tear) {
		const { points, tip } = tear;
		let before = points[points.length - 2];
		while (far(before.at, tip) >= APART) {
			const part = APART / far(before.at, tip);
			const fixed = Object.assign(last(tear), { at: [0, 1].map((k) => before.at[k] + (tip[k] - before.at[k]) * part), x: before.x + APART });
			points.push(point(tip, fixed.x));
			before = fixed;
		}
		Object.assign(last(tear), { at: [...tip], x: before.x + far(before.at, tip) });
	}

	return {
		press(at) {
			hand = [...at];
			const turn = [0.96, -0.28];
			tears = [{
				pressed: [...at], turn, running: false, tip: null, tipSpeed: [0, 0], held: true, stays: 0, gone: 0, tail: 0,
				points: [-1, 0, 1].map((i) => point([at[0] + turn[0] * i * SLIT, at[1] + turn[1] * i * SLIT], (i + 1) * SLIT)),
				aim: [0.12, -1], lamp: null, clock: 0, gapes: [], chance: Math.floor(Math.random() * 4096),
			}, ...tears].slice(0, MOST);
			for (const tear of tears.slice(OPEN)) tear.stays = 0;
		},
		drag(at) { if (hand) hand = [...at]; },
		// Something comes through here: this far to both sides of it along the tear, and this far open to each side of that, px. turn: the way of the tear.
		gape(at, wide, high, turn) { tears[0]?.gapes.push({ at: [...at], wide, high, turn: [...turn], age: 0, much: 0 }); },
		release(stays = STAYS) {
			hand = null;
			for (const tear of tears) if (tear.held) Object.assign(tear, { held: false, stays });
		},
		// waited: the seconds that really went by, where the rest is hurried on
		step(elapsed, waited = elapsed) {
			for (const tear of tears) {
				tear.clock += elapsed;
				if (tear.held && hand) {
					if (tear.running) {
						spring(tear.tip, tear.tipSpeed, hand, 420, 34, elapsed);
						lay(tear);
					} else slit(tear, elapsed);
				} else {
					tear.stays -= waited;
					if (tear.stays <= 0) tear.gone += elapsed / (0.8 + 0.8 * Math.min(last(tear).x / LONGEST, 1));
				}

				// Where it still is open: from its tail to the hand, and when it is let go only the middle of that.
				const { points } = tear, head = last(tear).x;
				tear.tail += (Math.max(head - LONGEST, 0) - tear.tail) * (1 - Math.exp(-elapsed / 0.15));
				const long = head - tear.tail, shut = smooth(tear.gone) * long * 0.5, taper = clamp(long * 0.46, 9, 120);
				for (const one of points) {
					if (tear.gone === 0) spring(one.open, one.speed, [1], 150, 17, elapsed); // it gives way with a little snap
					const room = Math.min(one.x - tear.tail, head - one.x) - shut;
					one.body = Math.max(one.open[0], 0) * Math.sin(clamp(room / taper, 0, 1) * Math.PI / 2) ** 1.15 * Math.exp(-tear.gone * 0.9);
				}
				// It doesn't close where something still comes through.
				for (const gape of tear.gapes) {
					gape.age += elapsed;
					const [from, open, shuts, shut] = GAPE;
					gape.much = smooth((gape.age - from) / (open - from)) * (1 - smooth((gape.age - shuts) / (shut - shuts)));
					for (const one of points) one.body = Math.max(one.body, Math.min(clamp(1.15 - far(one.at, gape.at) / gape.wide, 0, 1) * 2.4 * gape.much, 0.9));
				}
				tear.gapes = tear.gapes.filter(({ age }) => age < GAPE[3]);
				while (points.length > 2 && (points[1].x <= tear.tail || points.length > POINTS)) points.shift();

				// The light behind it is on one side, whichever is nearer to where it was, and goes out to the other.
				// The longer the tear, the slower that turns.
				const [a, b] = [points[0].at, last(tear).at], wide = far(a, b), turn = tear.held ? (1 - Math.exp(-elapsed / (0.3 + long / 600))) * Math.min(wide / 60, 1) : 0;
				const across = [b[1] - a[1], a[0] - b[0]].map((v) => v / Math.max(wide, 1)), side = across[0] * tear.aim[0] + across[1] * tear.aim[1] < 0 ? -1 : 1;
				for (const k of [0, 1]) tear.aim[k] += (across[k] * side - tear.aim[k]) * turn;
				const sway = Math.min(long, 300) * 0.2 * Math.sin(tear.clock * 0.45);
				const middle = [0, 1].map((k) => points.reduce((sum, one) => sum + one.at[k], 0) / points.length);
				const deep = Math.max(...points.map((one) => far(one.at, middle))) * 1.6 + 64; // clear of all of it
				const lamp = [middle[0] - tear.aim[0] * deep - tear.aim[1] * sway, middle[1] - tear.aim[1] * deep + tear.aim[0] * sway];
				tear.lamp = tear.lamp ? tear.lamp.map((v, k) => v + (lamp[k] - v) * (1 - Math.exp(-elapsed / 0.25))) : lamp;
				fade(tear);
			}
			tears = tears.filter((tear) => tear.held || tear.gone < 1 || tear.gapes.length);
		},
		isIdle: () => !tears.length,
		// How much light comes out in all, 0 to 1, and from where, px. The rest of the room is lit by it.
		glow() {
			let much = 0, x = 0, y = 0;
			for (const { points } of tears) for (const { at, body } of points) { much += body; x += at[0] * body; y += at[1] * body; }
			return much > 0.05 ? { much: 1 - Math.exp((-much * APART) / 170), x: x / much, y: y / much } : { much: 0, x: 0, y: 0 };
		},
		// Does a tear come within near px of any of the boxes?
		touches: (boxes, near) => tears.some(({ points }) => points.some(({ at: [x, y] }) => boxes.some((one) => x > one.x - near && x < one.x + one.width + near && y > one.y - near && y < one.y + one.height + near))),
		// The part of the panel that is touched by it: left, top, right and bottom, px.
		box() {
			const all = tears.flatMap(({ points }) => {
				const reach = 96 + Math.min(last({ points }).x - points[0].x, 300) * 0.36; // as far as the light goes, see shaft() in scene.js
				return points.map(({ at: [x, y] }) => [x - reach, y - reach, x + reach, y + reach]);
			});
			return [0, 1, 2, 3].map((i) => Math[i < 2 ? "min" : "max"](...all.map((one) => one[i])));
		},
		// A row for each tear, with where each point is, how far open, and how much light goes out. Then a row for each with a circle around
		// each part of it, x, y and radius, to pass over those that are too far away to matter.
		points() {
			tears.forEach(({ points }, i) => {
				points.forEach(({ at, body, light }, k) => table.set([...at, body, light], (i * POINTS + k) * 4));
				for (let k = 0; k * PART < points.length - 1; k++) {
					const part = points.slice(k * PART, (k + 1) * PART + 1).map((one) => one.at);
					const middle = [0, 1].map((j) => part.reduce((sum, at) => sum + at[j], 0) / part.length);
					table.set([...middle, Math.max(...part.map((at) => far(at, middle)))], ((MOST + i) * POINTS + k) * 4);
				}
			});
			return table;
		},
		// Where something comes through: the middle of that, how far along the tear, and how far it is open to each side, px. Then the way of the tear there, and how many there are.
		gapes: () => { const all = tears.flatMap((tear) => tear.gapes).slice(-GAPES); return Array.from({ length: GAPES }, (_, i) => (all[i] ? [...all[i].at, all[i].wide, all[i].high * all[i].much, ...all[i].turn, all.length, 0] : [0, 0, 1, 0, 1, 0, 0, 0])).flat(); },
		// For each tear: where its light is, its chance, and its number of points; then how far along it begins,
		// how long its last part is, and how long it is.
		tears: () => Array.from({ length: MOST }, (_, i) => {
			const tear = tears[i];
			if (!tear) return Array(8).fill(0);
			const { points, lamp, chance, tail } = tear, end = last(tear);
			return [...lamp, chance, points.length, points[0].x, end.x - points[points.length - 2].x, end.x - tail, 0];
		}).flat(),
	};
}
