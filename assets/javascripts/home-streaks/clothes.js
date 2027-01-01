// The clothes, as a phone draws them. How they fall and lie is in their files (fabric.js). In the hand they hang, and swing (cloth.js).
// On the floor everything is seen from above, and clothes are on their way there, too.
import { NAMES, falls as falling, few, loadFabric } from "./fabric.js?v=1";
import { RISES, TILT } from "./floor.js?v=6";

const EASES = 0.24; // seconds that it takes to get from how it lies to how it hangs in the hand, and back
const ROOM = 0.24; // m around it that its shadow goes, at most
const SLANTS = [0.22, -0.16]; // the light comes from the left and from the front: how far its shadow is moved, in parts of how high it is

const clamp = (x, low, high) => Math.min(Math.max(x, low), high), smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

export function createClothes({ stage, loaded }) {
	const all = {};
	let isAsked = false;

	// They are only fetched when the first thing has come, one after the other.
	async function load() {
		if (isAsked) return;
		isAsked = true;
		for (const name of NAMES) {
			try {
				all[name] = await loadFabric(name);
				loaded();
			} catch { /* it goes on without */ }
		}
	}

	// One that is there. Where its points are is worked out in px, from its middle: to the side, down, and to the front.
	function make(name) {
		const data = all[name], { points, corners, of, index, hang, middle, inner, falls } = data, net = stage.net({ uv: data.uv, triangles: index, one: data.picture, tone: data.tone, inside: data.inside });
		const at = new Float32Array(points * 3), real = new Float32Array(points * 3), lit = new Float32Array(points), was = { at: new Float32Array(points * 3), real: new Float32Array(points * 3), lit: new Float32Array(points) }, out = new Float32Array(corners * 5), flat = new Float32Array(corners * 3);
		let since = Infinity, box = [0, 0, 1, 1], ground = [0, 0, 1, 1], scale = 1, left = 0, top = 0, isThere = false;

		// From meters to how it is seen, so many px to a meter.
		function see() {
			for (let k = 0; k < points * 3; k += 3) {
				const x = real[k], y = real[k + 1], z = real[k + 2];
				at[k] = x * scale; at[k + 1] = (z * TILT - y * RISES) * scale; at[k + 2] = (z * RISES + y * TILT) * scale;
			}
		}
		const self = {
			name, data,
			// How it looks so long after it touched the floor, or before that, seconds
			fall(which, time, px) {
				scale = px;
				falling(data, which, time, real, lit);
				see();
			},
			// How it hangs, turned by so much. sways: how far each point of it is from there, and how much more light it gets (cloth.js)
			hang(angle, px, sways) {
				const c = Math.cos(angle), s = Math.sin(angle);
				scale = px;
				lit.set(data.hangs);
				for (let k = 0; k < points * 3; k += 3) {
					const x = (hang[k] - middle[0]) * px, y = (hang[k + 2] * TILT - hang[k + 1] * RISES + middle[1]) * px;
					at[k] = x * c - y * s; at[k + 1] = x * s + y * c; at[k + 2] = (hang[k + 2] * RISES + hang[k + 1] * TILT) * px;
					real[k] = at[k] / px; real[k + 1] = -at[k + 1] / px / RISES; real[k + 2] = hang[k + 2];
				}
				sways?.(at, lit);
			},
			// Where each of its points is in the picture of how it hangs, 0 to 1, for cloth.js
			places() {
				const { shape: { middle: [mx, my], box: [w, h] }, long } = data;
				return Array.from({ length: points }, (_, k) => [((hang[k * 3] - middle[0]) / long + mx) / w, ((hang[k * 3 + 2] * TILT - hang[k * 3 + 1] * RISES + middle[1]) / long + my) / h]);
			},
			// The place on it that is at x and y, and where that is when it hangs: px from its middle, when that isn't turned.
			grips(px, py) {
				let best = 0, least = Infinity;
				for (let k = 0; k < points; k++) { const far = Math.hypot(left + at[k * 3] - px, top + at[k * 3 + 1] - py) - at[k * 3 + 2] * 0.05; if (far < least) { least = far; best = k; } }
				return [(hang[best * 3] - middle[0]) * scale, (hang[best * 3 + 2] * TILT - hang[best * 3 + 1] * RISES + middle[1]) * scale];
			},
			// From now on it goes to another way of being there by and by. Its middle goes so far at once.
			changes(dx = 0, dy = 0) {
				was.at.set(at); was.real.set(real); was.lit.set(lit);
				for (let k = 0; k < points * 3; k += 3) { was.at[k] -= dx; was.at[k + 1] -= dy; }
				since = 0;
			},
			passes: (seconds) => { since += seconds; },
			isChanging: () => since < EASES,
			// Puts it there: its middle at x and y, over the floor at foot, px. gather: where a point goes that a tear holds together, x, y and how far to the front.
			put(x, y, foot, gather = null) {
				if (since < EASES) { const t = smooth(since / EASES); for (const [now, old] of [[at, was.at], [real, was.real], [lit, was.lit]]) for (let k = 0; k < now.length; k++) now[k] = old[k] + (now[k] - old[k]) * t; }
				[left, top, isThere] = [x, y, true];
				if (gather) for (let k = 0; k < points * 3; k += 3) { const [gx, gy, gz] = gather(x + at[k], y + at[k + 1]); at[k] = gx - x; at[k + 1] = gy - y; at[k + 2] += gz; }
				const high = (foot - y) / scale / RISES;
				let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity], [l, r, t, b] = [Infinity, -Infinity, Infinity, -Infinity];
				for (let k = 0; k < corners; k++) {
					const n = of[k], i = n * 3, up = Math.max(real[i + 1] + high, 0), fx = real[i] + up * SLANTS[0], fz = real[i + 2] + up * SLANTS[1];
					out[k * 5] = x + at[i]; out[k * 5 + 1] = y + at[i + 1]; out[k * 5 + 2] = at[i + 2]; out[k * 5 + 3] = lit[n]; out[k * 5 + 4] = inner[n];
					flat[k * 3] = fx; flat[k * 3 + 1] = fz; flat[k * 3 + 2] = up;
					const ox = out[k * 5], oy = out[k * 5 + 1];
					if (ox < l) l = ox; if (ox > r) r = ox; if (oy < t) t = oy; if (oy > b) b = oy;
					if (fx < x0) x0 = fx; if (fx > x1) x1 = fx; if (fz < z0) z0 = fz; if (fz > z1) z1 = fz;
				}
				box = [l - 2, t - 2, r - l + 4, b - t + 4];
				ground = [x0 - ROOM, z0 - ROOM, x1 - x0 + ROOM * 2, z1 - z0 + ROOM * 2];
				stage.move(net, out, box, scale * 1.7, flat, ground);
			},
			// how: what stage.cloth() takes. foot: where the floor is, px, and shade: how dark its shadow is
			draw(foot, shade, how) {
				const [x0, z0, w, d] = ground;
				stage.under(net, [w * scale, 0, 0, d * TILT * scale, left + x0 * scale, foot + z0 * TILT * scale], shade);
				stage.cloth(net, how);
			},
			// Is there anything of it, there on the panel?
			isAt(px, py, near) {
				for (let k = 0; k < index.length; k += 3) {
					const [a, b, c] = [of[index[k]] * 3, of[index[k + 1]] * 3, of[index[k + 2]] * 3], x = px - left, y = py - top, sides = [[a, b], [b, c], [c, a]].map(([p, q]) => (at[q] - at[p]) * (y - at[p + 1]) - (at[q + 1] - at[p + 1]) * (x - at[p]));
					if (sides.every((side) => side >= 0) || sides.every((side) => side <= 0)) return true;
					if (near && Math.hypot(x - at[a], y - at[a + 1]) < near) return true;
				}
				return false;
			},
			box: () => [box[2], 0, 0, box[3], box[0], box[1]], // as a way from a place in it, 0 to 1, to the panel
			isShown: () => isThere && stage.hasMoved(net),
			isNew() { isThere = false; }, // it has to be worked out again, in another size
			end: () => stage.forget(net),
		};
		return self;
	}

	return {
		load, make,
		has: (name) => Boolean(all[name]),
		isCloth: (name) => NAMES.includes(name),
		shape: (name) => all[name].shape,
		long: (name) => all[name].long, // m, of the picture of how it hangs
		falls: (name) => all[name].falls,
		// A few circles around some of its points, px from its middle, to find out if it gets through a tear. time: before it touches the floor
		circles: (name, which, time, px) => few(all[name], which, time).map(([x, y, z]) => [x * px, (z * TILT - y * RISES) * px, 0.045 * px]),
	};
}
