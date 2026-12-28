// Light that is pulled out of the panel. A press opens a slit, and a little light comes out. Dragging pulls
// it along, as if it were elastic. When it is let go the slit closes, and what is out slips away.

const SHORT = 58; // px. How far it comes out by itself
const LONGEST = 380; // px. Pulled further than this, the slit comes along
export const MOST = 3; // at once: the one that is held, and those that slip away

const smooth = (from, to, x) => { const t = Math.min(Math.max((x - from) / (to - from), 0), 1); return t * t * (3 - 2 * t); };

export function createPull() {
	let streaks = [], hand = null;

	// A spring, in steps small enough to stay calm.
	function spring(at, speed, goal, stiff, damp, elapsed) {
		for (let i = 0, n = Math.max(1, Math.ceil(elapsed / 0.008)), s = elapsed / n; i < n; i++) for (const k of [0, 1]) {
			speed[k] += ((goal[k] - at[k]) * stiff - speed[k] * damp) * s;
			at[k] += speed[k] * s;
		}
	}

	return {
		press(at) {
			hand = [...at];
			streaks = [{ from: [...at], tip: [at[0], at[1] - 2], bend: [at[0], at[1] - 1], tipSpeed: [0, 0], bendSpeed: [0, 0], open: 0, gone: 0, chance: Math.floor(Math.random() * 4096), held: true }, ...streaks].slice(0, MOST);
		},
		drag(at) { if (hand) hand = [...at]; },
		release() {
			hand = null;
			for (const streak of streaks) streak.held = false;
		},
		step(elapsed) {
			for (const streak of streaks) {
				const { from, tip, bend } = streak;
				if (streak.held && hand) {
					const pulled = smooth(8, 70, Math.hypot(hand[0] - from[0], hand[1] - from[1]));
					const goal = [from[0] + (hand[0] - from[0]) * pulled, from[1] - SHORT * (1 - pulled) + (hand[1] - from[1]) * pulled];
					spring(tip, streak.tipSpeed, goal, 150, 17, elapsed);
					const far = Math.hypot(tip[0] - from[0], tip[1] - from[1]);
					if (far > LONGEST) for (const k of [0, 1]) from[k] += (tip[k] - from[k]) * (1 - LONGEST / far) * (1 - Math.exp(-elapsed / 0.12));
					streak.open += (1 - streak.open) * (1 - Math.exp(-elapsed / 0.16));
				} else {
					streak.gone += elapsed / 0.95;
					streak.open *= Math.exp(-elapsed / 0.6);
				}
				// Its middle comes after the rest, which bends it.
				spring(bend, streak.bendSpeed, [(from[0] + tip[0]) / 2, (from[1] + tip[1]) / 2], 60, 9, elapsed);
			}
			streaks = streaks.filter((streak) => streak.held || (streak.gone < 1.5 && streak.open > 0.004));
		},
		isIdle: () => !streaks.length,
		// The part of the panel that has light in it: left, top, right and bottom, px.
		box() {
			const all = streaks.flatMap(({ from, tip, bend }) => {
				const far = 110 + Math.hypot(tip[0] - from[0], tip[1] - from[1]) * 1.05; // it goes on past the hand, and glows
				return [[from, 0.8], [tip, 1], [bend, 0.8]].map(([[x, y], share]) => [x - far * share, y - far * share, x + far * share, y + far * share]);
			});
			return [0, 1, 2, 3].map((i) => Math[i < 2 ? "min" : "max"](...all.map((one) => one[i])));
		},
		// Three times four numbers for each: from and to; the bend, how far open and how far gone; its chance and length.
		numbers: () => Array.from({ length: MOST }, (_, i) => {
			const streak = streaks[i];
			if (!streak) return [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0];
			const { from, tip, bend, open, gone, chance } = streak;
			return [...from, ...tip, 2 * bend[0] - (from[0] + tip[0]) / 2, 2 * bend[1] - (from[1] + tip[1]) / 2, open, gone, chance, Math.max(Math.hypot(tip[0] - from[0], tip[1] - from[1]), 30), 0, 0];
		}).flat(),
	};
}
