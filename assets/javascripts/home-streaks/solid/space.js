// Ways and turns in the room. A way is x, y and z. A turn is four numbers, as the physics engine wants it: an axis, and how far around that.
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const plus = (a, b, much = 1) => [a[0] + b[0] * much, a[1] + b[1] * much, a[2] + b[2] * much]; // and so much of the other one
export const times = (a, much) => [a[0] * much, a[1] * much, a[2] * much];
export const unit = (a) => { const long = Math.hypot(...a) || 1; return [a[0] / long, a[1] / long, a[2] / long]; };

export const about = (axis, angle) => { const s = Math.sin(angle / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]; };
// The second turn first, and then the other one
export const after = ([x, y, z, w], [a, b, c, d]) => [w * a + x * d + y * c - z * b, w * b - x * c + y * d + z * a, w * c + x * b - y * a + z * d, w * d - x * a - y * b - z * c];
export const undone = ([x, y, z, w]) => [-x, -y, -z, w];
export function turned([x, y, z, w], a) { const t = times(cross([x, y, z], a), 2); return plus(plus(a, t, w), cross([x, y, z], t)); }
// The same as nine numbers: where it takes each of the three axes
export const axes = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
// The shortest turn from one way to another, both one long
export function between(a, b) {
	const c = dot(a, b);
	if (c < -0.9999) return about(unit(cross(a, Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), Math.PI);
	const all = [...cross(a, b), 1 + c], long = Math.hypot(...all);
	return all.map((one) => one / long);
}
// As an axis that is as long as how far it turns, radians, and no more than half around
export function spinOf([x, y, z, w]) { const s = Math.hypot(x, y, z), angle = 2 * Math.atan2(s, Math.abs(w)) * Math.sign(w || 1); return s < 1e-6 ? [0, 0, 0] : times([x, y, z], angle / s); }
// How it is turned after so many seconds, when it spins like that
export const spun = (turn, spin, seconds) => { const fast = Math.hypot(...spin); return fast < 1e-6 ? turn : after(about(times(spin, 1 / fast), fast * seconds), turn); };
// Part of the way from one turn to the other
export function mixed(a, b, t) { const way = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t, all = a.map((one, k) => one * (1 - t) + b[k] * way), long = Math.hypot(...all); return all.map((one) => one / long); }
