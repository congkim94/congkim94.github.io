// How things look when they lie on the floor. They have pictures of their own for that (lying.js), as they are seen from there,
// with the shadow that they throw. While a thing falls over, that takes the place of its front.
import { LESS, lying } from "./lying.js?v=2";
import { sized } from "./pictures.js?v=1";
import { TILT, nearness } from "./floor.js?v=3";

export const SETTLES = 0.8; // seconds that cloth takes until it lies there

const clamp = (x, low, high) => Math.min(Math.max(x, low), high), mix = (a, b, t) => a + (b - a) * t, smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const known = ({ name, flip }) => lying[flip ? `${name}-other` : name];
// The one of some angles that is reached from there with the least turning.
export const closest = (angles, to) => angles.map((angle) => angle + Math.round((to - angle) / (Math.PI * 2)) * Math.PI * 2).reduce((best, angle) => (Math.abs(angle - to) < Math.abs(best - to) ? angle : best));

// The ways that a thing can lie, as angles. None, when there are no pictures of it.
export const ways = (thing) => known(thing)?.poses.map(({ angle }) => angle) || [];
// The one of them that it reaches with the least turning: its picture, and the angle.
export function nearest(thing) {
	const all = known(thing)?.poses;
	if (!all) return { pose: null, lands: thing.angle };
	const lands = closest(ways(thing), thing.angle);
	return { lands, pose: all.find(({ angle }) => Math.abs(Math.sin((angle - lands) / 2)) < 1e-3) };
}

// lit(one, color): the outline of a picture in a color. loaded: is called when the pictures are there.
export function createLies({ paint, lit, loaded }) {
	const cuts = new Map();
	let sheet = null;

	// part: how large it is needed at most, in parts of how large it is in the sheet.
	function cut(one, part) {
		if (cuts.has(one)) return cuts.get(one);
		const { at } = one, [, , w, h] = at, wide = Math.ceil(w / 4), high = Math.ceil(h / 4), { data } = sized(sheet, at, wide, high).getContext("2d").getImageData(0, 0, wide, high);
		const made = {
			picture: sized(sheet, at, w * Math.min(part, 1), h * Math.min(part, 1)), lit: {},
			// Is there anything of it, there in the picture? Spokes and strings count too.
			isAt(x, y) { const i = Math.floor((x / w) * wide), j = Math.floor((y / h) * high); return i >= 0 && j >= 0 && i < wide && j < high && data[(j * wide + i) * 4 + 3] > 16; },
		};
		cuts.set(one, made);
		return made;
	}

	return {
		load() {
			const picture = new Image();
			picture.src = "/assets/images/streaks/lying.webp?v=2";
			return picture.decode().then(() => { sheet = picture; loaded(); }, () => {});
		},
		isLoaded: () => Boolean(sheet),
		forget: () => cuts.clear(), // when they are needed in another size
		// How a thing looks that falls over, or lies there already. dots: of the screen, to a px.
		// front: how much of its front can still be seen, 0 to 1. layers: the pictures of it, from below, and how much of each can be seen.
		of(thing, dots) {
			const { pose, lands, angle, size, leaving, back, tips, flat, outline } = thing;
			if (!sheet || !pose) return null;
			const near = nearness(back), big = (size * near * (leaving ? 1 - 0.3 * leaving : 1)) / known(thing).dots, c = Math.cos(angle), s = Math.sin(angle), foot = thing.y + thing.low * flat, part = tips / (Math.PI / 2);
			// It may still have to turn a little on the floor, which is seen from the side.
			const turn = (x, y) => { const u = Math.cos(angle - lands), v = Math.sin(angle - lands); paint.translate(x, y); paint.transform(u, v * TILT, -v / TILT, u, 0, 0); };
			// middle: the place in the picture that goes to x and y. tall: how much higher it looks than it will when it lies there
			const layer = (one, [mx, my], x, y, scale, tall = 1) => {
				const [, , w, h] = one.at;
				return (what, dx, dy) => {
					const made = cut(one, (size * dots) / known(thing).dots / (one === pose ? 1 : LESS));
					paint.setTransform(dots, 0, 0, dots * tall, dx * dots, (foot * (1 - tall) + dy) * dots);
					turn(x, y);
					paint.drawImage(what === "picture" ? made.picture : lit(made, what), -mx * scale, -my * scale, w * scale, h * scale);
				};
			};
			const shadow = (x, y) => (alpha) => {
				const [sx, sy, sw, sh] = pose.shade, [mx, my] = pose.under;
				paint.setTransform(dots, 0, 0, dots, 0, thing.hop * 0.6 * dots);
				paint.globalAlpha = alpha * Math.max(1 - thing.hop / 40, 0.3);
				turn(x, y);
				paint.drawImage(sheet, sx, sy, sw, sh, -mx * 2 * big, -my * 2 * big, sw * 2 * big, sh * 2 * big);
			};
			const isAt = (x, y) => (px, py, reach) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => cut(pose, (size * dots) / known(thing).dots).isAt((px + i * reach - x) / big + pose.middle[0], (py + j * reach - y) / big + pose.middle[1]));
			const at = outline.map(([x, y, r]) => [(x * c - y * s) * near, (x * s + y * c) * near, r * near]), ends = (k) => [Math.min(...at.map((one) => one[k] - one[2])), Math.max(...at.map((one) => one[k] + one[2]))], [left, right] = ends(0), [up, low] = ends(1);
			if (pose.comes) { // cloth, which crumples from its lower edge up. That is where the front of the heap is, too
				const middle = thing.x + (left + right) / 2, all = [...pose.comes, pose], times = [...pose.comes.map(({ after }) => after), SETTLES], passed = part * SETTLES, k = times.findLastIndex((time) => time <= passed), from = times[k] || 0;
				const show = (one) => layer(one, [one.at[2] / 2, one.at[3]], middle, foot, one === pose ? big : big / LESS), layers = k < 0 ? [] : [[show(all[k]), 1]];
				if (k + 1 < all.length) layers.push([show(all[k + 1]), smooth((passed - from) / (times[k + 1] - from))]);
				const x = middle + (pose.middle[0] - pose.at[2] / 2) * big, y = foot + (pose.middle[1] - pose.at[3]) * big;
				return { front: 1 - smooth(passed / times[0] - 0.4), layers, shade: shadow(x, y), shades: smooth(passed / (SETTLES * 0.6)), isAt: isAt(x, y) };
			}
			// Else the middle of the floor under it is where the middle of its front comes down. The two look equally high all the while, so that they are one.
			const x = thing.x + (left + right) / 2, high = low - up, y = foot - (high / 2) * TILT, own = pose.at[3] * big, tall = ((high * flat) / own) * mix(1, own / (high * TILT), smooth(part));
			return { front: 1 - smooth((part - 0.4) / 0.2), layers: [[layer(pose, pose.middle, x, y, big, tall), smooth((part - 0.3) / 0.14)]], shade: shadow(x, y), shades: smooth((part - 0.35) / 0.4), isAt: isAt(x, y) };
		},
	};
}
