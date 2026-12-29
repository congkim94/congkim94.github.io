// The panel's surface, which tears where it is pulled. A press opens a small slit. Dragging tears it on to
// the hand. When it is let go it closes from its ends, and a crease stays for a moment.

const SLIT = [21, -6]; // px. Half of what a press opens by itself
const LONGEST = 400; // px. Pulled further than this, its beginning closes behind it
export const MOST = 3; // at once: the one that is held, and those that close

const smooth = (from, to, x) => { const t = Math.min(Math.max((x - from) / (to - from), 0), 1); return t * t * (3 - 2 * t); };
const length = ([x, y]) => Math.hypot(x, y);

export function createPull() {
	let tears = [], hand = null;

	// A spring, in steps small enough to stay calm.
	function spring(at, speed, goal, stiff, damp, elapsed) {
		for (let i = 0, n = Math.max(1, Math.ceil(elapsed / 0.008)), s = elapsed / n; i < n; i++) for (const k of at.keys()) {
			speed[k] += ((goal[k] - at[k]) * stiff - speed[k] * damp) * s;
			at[k] += speed[k] * s;
		}
	}
	const across = ({ from, tip }) => [tip[0] - from[0], tip[1] - from[1]];

	return {
		press(at) {
			hand = [...at];
			const [x, y] = SLIT;
			tears = [{
				pressed: [...at], from: [at[0] - x, at[1] - y], tip: [at[0] + x, at[1] + y], bend: [...at], tipSpeed: [0, 0], bendSpeed: [0, 0],
				open: [0], openSpeed: [0], gone: 0, crease: 1, aim: [0.12, -1], chance: Math.floor(Math.random() * 4096), held: true,
			}, ...tears].slice(0, MOST);
		},
		drag(at) { if (hand) hand = [...at]; },
		release() {
			hand = null;
			for (const tear of tears) tear.held = false;
		},
		step(elapsed) {
			for (const tear of tears) {
				const { pressed, from, tip, bend, aim } = tear;
				if (tear.held && hand) {
					const pulled = smooth(6, 60, length([hand[0] - pressed[0], hand[1] - pressed[1]])), rest = 1 - pulled;
					for (const k of [0, 1]) from[k] = pressed[k] - SLIT[k] * rest;
					spring(tip, tear.tipSpeed, [0, 1].map((k) => pressed[k] + SLIT[k] * rest + (hand[k] - pressed[k]) * pulled), 260, 25, elapsed);
					const far = length(across(tear));
					if (far > LONGEST) for (const k of [0, 1]) pressed[k] += (tip[k] - from[k]) * (1 - LONGEST / far) * (1 - Math.exp(-elapsed / 0.12));
					spring(tear.open, tear.openSpeed, [1], 130, 15, elapsed); // it gives way with a little snap
				} else {
					tear.gone += elapsed / 0.75;
					tear.open[0] *= Math.exp(-elapsed / 0.42);
					if (tear.gone > 0.8) tear.crease *= Math.exp(-elapsed / 0.5);
				}
				// Its middle comes after the rest, which bends it.
				spring(bend, tear.bendSpeed, [(from[0] + tip[0]) / 2, (from[1] + tip[1]) / 2], 60, 9, elapsed);
				// The light goes out to one side of it, whichever is nearer to where it went before.
				const [x, y] = across(tear), far = Math.max(length([x, y]), 1), side = y * aim[0] - x * aim[1] < 0 ? -1 : 1, turn = 1 - Math.exp(-elapsed / 0.22);
				aim[0] += ((y / far) * side - aim[0]) * turn;
				aim[1] += ((-x / far) * side - aim[1]) * turn;
			}
			tears = tears.filter((tear) => tear.held || tear.crease > 0.03);
		},
		isIdle: () => !tears.length,
		// The part of the panel that is touched by it: left, top, right and bottom, px.
		box() {
			const all = tears.flatMap(({ from, tip, bend }) => {
				const far = 130 + length([tip[0] - from[0], tip[1] - from[1]]) * 1.3; // as far as the light goes
				return [from, tip, bend].map(([x, y]) => [x - far, y - far, x + far, y + far]);
			});
			return [0, 1, 2, 3].map((i) => Math[i < 2 ? "min" : "max"](...all.map((one) => one[i])));
		},
		// Four times four numbers for each: from and to; the bend, how far open and how far closed; its chance,
		// length and where the light goes; and how much of a crease there is.
		numbers: () => Array.from({ length: MOST }, (_, i) => {
			const tear = tears[i];
			if (!tear) return Array(16).fill(0);
			const { from, tip, bend, open, gone, chance, aim, crease } = tear;
			return [...from, ...tip, 2 * bend[0] - (from[0] + tip[0]) / 2, 2 * bend[1] - (from[1] + tip[1]) / 2, open[0], Math.min(gone, 1), chance, Math.max(length(across(tear)), 20), ...aim, crease, 0, 0, 0];
		}).flat(),
	};
}
