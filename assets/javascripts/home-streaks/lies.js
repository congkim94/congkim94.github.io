// How flat things look when they lie on the floor. They have pictures of their own for that (lying.js), as they are seen from
// there, with the shadow that they throw. While one falls over its front turns into that, and both are on the same place all the
// while, so that there is only one outline.
import { lying } from "./lying.js?v=5";
import { TILT } from "./floor.js?v=7";

const THIN = ["macbook", "passport", "pixel", "racket", "racket_black"], TURNS = [1.1, 0.5]; // radians that what is thin, and what isn't, can be turned away from its picture

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
export const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const known = ({ name, flip }) => lying[flip ? `${name}-other` : name];
// The one of some angles that is reached from there with the least turning.
export const closest = (angles, to) => angles.map((angle) => angle + Math.round((to - angle) / (Math.PI * 2)) * Math.PI * 2).reduce((best, angle) => (Math.abs(angle - to) < Math.abs(best - to) ? angle : best));

// Any way that a thing can lie, by chance, as an angle. null when there are no pictures of it.
export function chance(thing) {
	const poses = known(thing)?.poses, most = TURNS[THIN.includes(thing.name) ? 0 : 1];
	return poses ? poses[Math.floor(Math.random() * poses.length)].angle + (Math.random() * 2 - 1) * most * 0.8 : null;
}
// The way that it lies when it is turned like this: the picture of it, and the angle, which is as near to this as there are pictures for, or as
// its picture goes, when it has one already.
export function nearest(thing, angle, its = null) {
	const poses = its ? [its] : known(thing)?.poses, most = TURNS[THIN.includes(thing.name) ? 0 : 1];
	if (!poses) return { pose: null, lands: angle };
	const at = closest(poses.map((one) => one.angle), angle), pose = poses.find((one) => Math.abs(Math.sin((one.angle - at) / 2)) < 1e-3);
	return { pose, lands: at + clamp(angle - at, -most, most) };
}

// Ways from one place to another, as [a, b, c, d, e, f]: x goes to a x + c y + e, and y to b x + d y + f.
export const after = ([a, b, c, d, e, f], [g, h, i, j, k, l]) => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f]; // the second one first
const mixed = (one, other, t) => one.map((much, k) => much + (other[k] - much) * t);
export function back([a, b, c, d, e, f], x, y) { const all = a * d - b * c, p = x - e, q = y - f; return [(d * p - c * q) / all, (a * q - b * p) / all]; }

// Can anything be seen of a picture, there in it, 0 to 1? Spokes and strings count too.
const looked = new Map();
export function isThere(one, u, v) {
	if (!looked.has(one)) {
		const { image, at: [x, y, w, h] = [0, 0, image.width, image.height] } = one, wide = Math.ceil(w / 4), high = Math.ceil(h / 4), look = Object.assign(document.createElement("canvas"), { width: wide, height: high }).getContext("2d");
		look.drawImage(image, x, y, w, h, 0, 0, wide, high);
		looked.set(one, { wide, high, data: look.getImageData(0, 0, wide, high).data });
	}
	const { wide, high, data } = looked.get(one), i = Math.floor(u * wide), j = Math.floor(v * high);
	return i >= 0 && j >= 0 && i < wide && j < high && data[(j * wide + i) * 4 + 3] > 16;
}

export function createLies({ stage, loaded }) {
	let sheet = null;
	const parts = new Map(), part = (pose, which) => { // the picture itself, "at", or its "shade"
		const key = pose[which];
		if (!parts.has(key)) parts.set(key, { image: sheet, at: key });
		return parts.get(key);
	};
	return {
		async load() {
			const picture = new Image();
			picture.src = "/assets/images/streaks/lying.webp?v=5";
			await picture.decode().then(() => { sheet = picture; loaded(); }, () => {});
		},
		isLoaded: () => Boolean(sheet),
		// How a thing looks that lies there, or falls over. foot: where its lower edge is, near: how large it looks there. upright: how its front was
		// put down when it still stood there, as a way from a place in that, 0 to 1. front: its picture.
		of(thing, { foot, near, upright, front }) {
			const { pose, angle, size, tips, outline, x } = thing;
			if (!pose || !sheet) return null;
			const { at: [, , w, h], middle: [mx, my], shade: [, , sw, sh], under: [ux, uy] } = pose, big = (size * near) / known(thing).dots, c = Math.cos(angle), s = Math.sin(angle), p = Math.cos(angle - pose.angle), q = Math.sin(angle - pose.angle);
			// The middle of the floor under it is where the middle of its front came down.
			const all = outline.map(([ox, oy, r]) => [(ox * c - oy * s) * near, (ox * s + oy * c) * near, r * near]), ends = (k) => [Math.min(...all.map((one) => one[k] - one[2])), Math.max(...all.map((one) => one[k] + one[2]))], [left, right] = ends(0), [up, low] = ends(1);
			const put = [p, q * TILT, -q / TILT, p, x + (left + right) / 2, foot - ((low - up) / 2) * TILT]; // turned on the floor, which is seen from the side
			const on = (wide, high, mid, much) => after(put, [wide * much, 0, 0, high * much, -mid[0] * much, -mid[1] * much]), lies = on(w, h, [mx, my], big), fell = clamp(tips / (Math.PI / 2), 0, 1), over = 1 - Math.cos(tips);
			return {
				// how: what stage.picture() takes. dark: how much of its shadow there is
				draw(how, dark) {
					stage.picture(part(pose, "shade"), on(sw, sh, [ux, uy], big * 2), { much: dark * smooth((fell - 0.3) / 0.6), isShade: true });
					if (fell === 1) return stage.picture(part(pose, "at"), lies, how);
					stage.picture(front, mixed(upright, after(lies, pose.onto), over), { ...how, next: { one: part(pose, "at"), onto: pose.onto, part: smooth((fell - 0.25) / 0.55) } });
				},
				isAt: (px, py, reach) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => isThere(part(pose, "at"), ...back(lies, px + i * reach, py + j * reach))),
			};
		},
	};
}
