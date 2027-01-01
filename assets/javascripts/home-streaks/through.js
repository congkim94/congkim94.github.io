// How a thing comes through a tear (pull.js). It has been falling on the other side already, and goes on like that: nothing holds it,
// and nothing draws it out.
import { RIM } from "./stage.js?v=1";

const EDGE = 14; // px from the middle of a tear to the edge that things come out from behind
const CLEAR = 6; // px past that edge until it is out
const STEP = 1 / 60, LONGEST = 1.3; // seconds
const NARROW = 0.84, SPREADS = 0.8, LOOSE = 0.5, FOLDS = 26; // how much of its length a tear lets cloth through, how soon that gets wider behind it, how much of that isn't gathered, and px that its folds are deep
export const SLOWS = 0.18; // how much of its speed the air takes, in parts per second

// What happens to it on its way through a tear (at, n and along, see door() in pull.js). shape: the circles that it is made of, px from its middle, that many seconds
// after it began to come. vx and vy: its speed, falls: how much of that it gets in a second, and air: how much the air holds it up.
// Gives how much of the tear it takes to both sides, where it is when its first bit can be seen, how long it is until it is out, and where it is then, with how
// far it reaches to the left, the right and down. null when it doesn't get out.
export function pass(shape, { at, n, along }, { vx, vy, falls, air }) {
	const reaches = (all, [ax, ay]) => Math.max(...all.map(([x, y, r]) => x * ax + y * ay + r));
	let now = shape(0), x = 0, y = 0, lo = Infinity, hi = -Infinity;
	const starts = -reaches(now, n);
	for (let lasts = 0; lasts < LONGEST; lasts += STEP) {
		const gone = starts + x * n[0] + y * n[1], aside = x * along[0] + y * along[1];
		let isOut = true;
		for (const [px, py, r] of now) {
			const past = gone + px * n[0] + py * n[1], place = aside + px * along[0] + py * along[1];
			if (past < r + CLEAR) isOut = false;
			if (Math.abs(past) < r) { const half = Math.sqrt(r * r - past * past); lo = Math.min(lo, place - half); hi = Math.max(hi, place + half); }
		}
		if (isOut) {
			const from = [0, 1].map((k) => at[k] + n[k] * (starts - EDGE) - (along[k] * (lo + hi)) / 2);
			return { wide: (hi - lo) / 2 + 3, from, lasts, to: [from[0] + x, from[1] + y], reach: [[-1, 0], [1, 0], [0, 1]].map((way) => reaches(now, way)) };
		}
		vy = (vy + falls * STEP) * Math.exp(-(air + SLOWS) * STEP);
		vx *= Math.exp(-SLOWS * STEP);
		x += vx * STEP; y += vy * STEP;
		now = shape(lasts + STEP);
	}
	return null;
}
// Circles turned in the picture, and to their side: then they are less wide.
export const turned = (circles, angle, yaw = 0) => { const c = Math.cos(angle), s = Math.sin(angle), wide = Math.cos(yaw); return circles.map(([x, y, r]) => [x * wide * c - y * s, x * wide * s + y * c, r * (0.4 + 0.6 * wide)]); };

// Cloth is gathered where the tear is narrower than that, and spreads out again behind it. Gives where a point of it goes, and how far to the front, px.
export function gathers({ rim, n, along }) {
	const line = rim(), [from, to] = [line[0], line.at(-1)], middle = [0, 1].map((k) => (from[k] + to[k]) / 2), half = (Math.hypot(to[0] - from[0], to[1] - from[1]) / 2) * NARROW;
	return (x, y) => {
		const dx = x - middle[0], dy = y - middle[1], past = Math.max(dx * n[0] + dy * n[1], 0), aside = dx * along[0] + dy * along[1], most = half + past * SPREADS + (past / 90) ** 2 * 40, part = Math.abs(aside) / most;
		if (part < LOOSE) return [x, y, 0];
		const now = LOOSE + (1 - LOOSE) * Math.tanh((part - LOOSE) / (1 - LOOSE)), by = Math.sign(aside) * most * (now - part);
		return [x + along[0] * by, y + along[1] * by, (1 - now / part) * FOLDS * Math.sin(aside / 8)];
	};
}
// The edge that it comes out from behind, for stage.js: how far that is from the middle of the tear along the way out, at RIM places from one side to the other.
export function edge({ at, n, rim }) {
	const all = rim().map(([x, y]) => [(x - at[0]) * -n[1] + (y - at[1]) * n[0], (x - at[0]) * n[0] + (y - at[1]) * n[1]]).sort((a, b) => a[0] - b[0]), wide = Math.max(-all[0][0], all.at(-1)[0], 1);
	let k = 0;
	return { n, at, wide, rim: Float32Array.from({ length: RIM }, (_, i) => {
		const x = ((i / (RIM - 1)) * 2 - 1) * wide;
		while (k < all.length - 2 && all[k + 1][0] < x) k++;
		const [[a, p], [b, q]] = [all[k], all[k + 1]];
		return p + (q - p) * Math.min(Math.max((x - a) / Math.max(b - a, 0.01), 0), 1);
	}) };
}
