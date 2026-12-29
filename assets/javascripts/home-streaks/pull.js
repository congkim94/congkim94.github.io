// The panel's surface, which tears where it is pulled. A press opens a small slit. Dragging tears it on,
// along the way the hand goes: what is torn stays where it is. When it is let go it closes from its ends,
// and a crease stays for a moment.

export const MOST = 3; // tears at once: the one that is held, and those that close
export const POINTS = 48; // on each, one every APART px, and the last one under the hand
export const APART = 16;
const SLIT = 19; // px. Half of what a press opens by itself
const LONGEST = 600; // px. What is torn further back than this closes again

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const far = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);

export function createPull() {
	let tears = [], hand = null;

	// A spring, in steps small enough to stay calm.
	function spring(at, speed, goal, stiff, damp, elapsed) {
		for (let i = 0, n = Math.max(1, Math.ceil(elapsed / 0.008)), s = elapsed / n; i < n; i++) for (const k of at.keys()) {
			speed[k] += ((goal[k] - at[k]) * stiff - speed[k] * damp) * s;
			at[k] += speed[k] * s;
		}
	}
	const point = (at, x) => ({ at: [...at], x, open: [0], speed: [0], body: 0, crease: 1 }); // x is how far along it is, px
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
				pressed: [...at], turn, running: false, tip: null, tipSpeed: [0, 0], held: true, gone: 0, tail: 0,
				points: [-1, 0, 1].map((i) => point([at[0] + turn[0] * i * SLIT, at[1] + turn[1] * i * SLIT], (i + 1) * SLIT)),
				aim: [0.12, -1], lamp: null, clock: 0, chance: Math.floor(Math.random() * 4096),
			}, ...tears].slice(0, MOST);
		},
		drag(at) { if (hand) hand = [...at]; },
		release() {
			hand = null;
			for (const tear of tears) tear.held = false;
		},
		step(elapsed) {
			for (const tear of tears) {
				tear.clock += elapsed;
				if (tear.held && hand) {
					if (tear.running) {
						spring(tear.tip, tear.tipSpeed, hand, 420, 34, elapsed);
						lay(tear);
					} else slit(tear, elapsed);
				} else tear.gone += elapsed / 0.8;

				// Where it still is open: from its tail to the hand, and when it is let go only the middle of that.
				const { points } = tear, head = last(tear).x;
				tear.tail += (Math.max(head - LONGEST, 0) - tear.tail) * (1 - Math.exp(-elapsed / 0.15));
				const long = head - tear.tail, shut = smooth(tear.gone) * long * 0.5, taper = clamp(long * 0.46, 9, 120);
				for (const one of points) {
					if (tear.gone === 0) spring(one.open, one.speed, [1], 150, 17, elapsed); // it gives way with a little snap
					const room = Math.min(one.x - tear.tail, head - one.x) - shut;
					one.body = Math.max(one.open[0], 0) * Math.sin(clamp(room / taper, 0, 1) * Math.PI / 2) ** 1.15 * Math.exp(-tear.gone * 0.9);
					if (one.x < tear.tail || tear.gone > 0) if (one.body < 0.02) one.crease *= Math.exp(-elapsed / 0.55);
				}
				while (points.length > 2 && (points[0].crease < 0.03 || points.length > POINTS)) points.shift();

				// The light behind it is on one side, whichever is nearer to where it was, and goes out to the other.
				const [a, b] = [points[0].at, last(tear).at], wide = far(a, b), turn = (1 - Math.exp(-elapsed / 0.3)) * Math.min(wide / 60, 1);
				const across = [b[1] - a[1], a[0] - b[0]].map((v) => v / Math.max(wide, 1)), side = across[0] * tear.aim[0] + across[1] * tear.aim[1] < 0 ? -1 : 1;
				for (const k of [0, 1]) tear.aim[k] += (across[k] * side - tear.aim[k]) * turn;
				const sway = Math.min(long, 300) * 0.2 * Math.sin(tear.clock * 0.45);
				const middle = [0, 1].map((k) => points.reduce((sum, one) => sum + one.at[k], 0) / points.length);
				const deep = Math.max(...points.map((one) => far(one.at, middle))) * 1.6 + 64; // clear of all of it
				const lamp = [middle[0] - tear.aim[0] * deep - tear.aim[1] * sway, middle[1] - tear.aim[1] * deep + tear.aim[0] * sway];
				tear.lamp = tear.lamp ? tear.lamp.map((v, k) => v + (lamp[k] - v) * (1 - Math.exp(-elapsed / 0.25))) : lamp;
			}
			tears = tears.filter((tear) => tear.held || tear.points.some((one) => one.crease > 0.03));
		},
		isIdle: () => !tears.length,
		// The part of the panel that is touched by it: left, top, right and bottom, px.
		box() {
			const all = tears.flatMap(({ points }) => {
				const reach = 130 + Math.min(last({ points }).x - points[0].x, 300) * 1.3; // as far as the light goes
				return points.map(({ at: [x, y] }) => [x - reach, y - reach, x + reach, y + reach]);
			});
			return [0, 1, 2, 3].map((i) => Math[i < 2 ? "min" : "max"](...all.map((one) => one[i])));
		},
		// For each point: where it is, how far open, and how much of a crease there is.
		points: () => Array.from({ length: MOST }, (_, i) => Array.from({ length: POINTS }, (_, k) => {
			const one = tears[i]?.points[k];
			return one ? [...one.at, one.body, one.crease] : [0, 0, 0, 0];
		})).flat(2),
		// For each tear: where its light is, its chance, and its number of points; then how far along it begins,
		// how long its last part is, how long it is, and how far it has closed.
		tears: () => Array.from({ length: MOST }, (_, i) => {
			const tear = tears[i];
			if (!tear) return Array(8).fill(0);
			const { points, lamp, chance, gone, tail } = tear, end = last(tear);
			return [...lamp, chance, points.length, points[0].x, end.x - points[points.length - 2].x, end.x - tail, Math.min(gone, 1)];
		}).flat(),
	};
}
