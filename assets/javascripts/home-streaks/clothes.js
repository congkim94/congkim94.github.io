// The clothes. Each is a net of points with a picture of its cloth on it, and the light that falls on every point. How it turns
// over in the air, comes down and lies there was worked out before (models/streaks/clothes_fall.py). A few moments of that are in
// its file, and between those each point goes on along a smooth way. In the hand it hangs, and swings (cloth.js).
// On the floor everything is seen from above, and clothes are on their way there, too. In meters: x to the side, y up, z to the front.
import { RISES, TILT } from "./floor.js?v=5";

const NAMES = ["pants", "bomber", "shirt", "blazer"];
const EASES = 0.24; // seconds that it takes to get from how it lies to how it hangs in the hand, and back
const ROOM = 0.24; // m around it that its shadow goes, at most
const SLANTS = [0.22, -0.16]; // the light comes from the left and from the front: how far its shadow is moved, in parts of how high it is

const clamp = (x, low, high) => Math.min(Math.max(x, low), high), smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

// What is in such a file, see models/streaks/clothes_pack.py.
function unpack(file) {
	const long = new DataView(file).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))), { points, corners, triangles, step, light, falls } = head;
	let from = 4 + long;
	// So many numbers, all their low bytes first. Most are how much they differ from those of another point.
	const take = (many, bytes = 2) => {
		const low = new Uint8Array(file, from, many), high = bytes === 2 && new Int8Array(file, from + many, many);
		from += many * bytes;
		return Int32Array.from(low, (one, k) => (high ? (high[k] << 8) | one : (one << 24) >> 24));
	};
	const before = take(points).map((far, k) => k - far);
	const undo = (list, each) => { for (let k = 1; k < points; k++) for (let n = 0; n < each; n++) list[k * each + n] += list[before[k] * each + n]; return list; };
	const bytes = (list) => undo(list, 1).map((one) => one & 255), lit = (list) => Float32Array.from(list, (one) => (one / light) ** 2);

	const more = take(corners - points), of = Uint16Array.from({ length: corners }, (_, k) => (k < points ? k : more[k - points]));
	const uv = take(corners * 2);
	for (let k = 1; k < points; k++) for (const n of [0, 1]) uv[k * 2 + n] += uv[before[k] * 2 + n];
	const index = take(triangles * 3);
	for (let k = 0; k < triangles; k++) { if (k) index[k * 3] += index[k * 3 - 3]; index[k * 3 + 1] += index[k * 3]; index[k * 3 + 2] += index[k * 3]; }
	const hang = Float32Array.from(undo(take(points * 3), 3), (one) => one * step), hangs = bytes(take(points, 1)), inner = lit(bytes(take(points, 1)));
	for (const fall of falls) {
		let was = hang, light = hangs;
		fall.keys = fall.turns.map(([a, b, c, d, e, f, g, h, i, x, y, z]) => {
			const moved = undo(take(points * 3), 3), more = undo(take(points, 1), 1), now = new Float32Array(points * 3);
			for (let k = 0; k < points * 3; k += 3) {
				const [p, q, r] = [was[k], was[k + 1], was[k + 2]];
				now[k] = p * a + q * d + r * g + x + moved[k] * step;
				now[k + 1] = p * b + q * e + r * h + y + moved[k + 1] * step;
				now[k + 2] = p * c + q * f + r * i + z + moved[k + 2] * step;
			}
			light = light.map((one, k) => (one + more[k]) & 255);
			was = now;
			return { at: now, lit: lit(light) };
		});
		fall.lasts = fall.times.at(-1);
		// How far it reaches from its middle in the end, as it is seen: to the left, the right and the front.
		const { at } = fall.keys.at(-1), ends = [0, 0, 0];
		for (let k = 0; k < points * 3; k += 3) { ends[0] = Math.min(ends[0], at[k]); ends[1] = Math.max(ends[1], at[k]); ends[2] = Math.max(ends[2], at[k + 2] * TILT - at[k + 1] * RISES); }
		fall.ends = ends;
	}
	return { ...head, of, uv: Uint16Array.from(uv, (one) => Math.round((one * 65535) / 4095)), index: Uint16Array.from(index), hang, hangs: lit(hangs), inner };
}

// The way through the moments at times: which four of them count, and how much. It gets there and leaves again with the speed it has on
// both sides, but when it touches the floor that changes at once, and in the end it stops.
function between({ times, touch }, now) {
	const last = times.length - 1, k = clamp(times.findLastIndex((time) => time <= now), 0, last - 1), h = times[k + 1] - times[k], u = clamp((now - times[k]) / h, 0, 1), much = [0, (1 + 2 * u) * (1 - u) ** 2, u * u * (3 - 2 * u), 0];
	const speed = (i, part) => { // at one end of it, times part
		if (i === last) return;
		if (i === 0 || i === touch) { much[1] -= part / h; much[2] += part / h; return; }
		const p = times[i] - times[i - 1], q = times[i + 1] - times[i], n = i - k + 1, a = (part * q) / p / (p + q), b = (part * p) / q / (p + q);
		much[n - 1] -= a; much[n] += a - b; much[n + 1] += b;
	};
	speed(k, h * u * (1 - u) ** 2);
	speed(k + 1, -h * u * u * (1 - u));
	return much.map((part, n) => [clamp(k + n - 1, 0, last), part]).filter(([, part]) => part);
}
// How it is turned in the air, and how far that is from how it is turned at another time: rows of three.
const turned = ([lean, roll, leans, rolls], time) => { const a = lean + leans * time, b = roll + rolls * time, c = Math.cos(a), s = Math.sin(a), d = Math.cos(b), e = Math.sin(b); return [d, -e, 0, c * e, c * d, -s, s * e, s * d, c]; };
function turn(how, from, to) { const a = turned(how, to), b = turned(how, from); return [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a[i * 3] * b[j * 3] + a[i * 3 + 1] * b[j * 3 + 1] + a[i * 3 + 2] * b[j * 3 + 2])); }

export function createClothes({ stage, loaded }) {
	const all = {};
	let isAsked = false;

	// They are only fetched when the first thing has come, one after the other.
	async function load() {
		if (isAsked) return;
		isAsked = true;
		for (const name of NAMES) {
			try {
				const picture = new Image(), file = fetch(`/assets/images/streaks/cloth-${name}.bin?v=1`).then((answer) => (answer.ok ? new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : Promise.reject(new Error(name))));
				picture.src = `/assets/images/streaks/cloth-${name}.webp?v=1`;
				const [data] = await Promise.all([file, picture.decode()]);
				all[name] = { ...unpack(data), picture: { image: picture, isCloth: true } };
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
				const fall = falls[which], { keys, times } = fall;
				scale = px;
				if (time < times[0]) {
					const { at: first, lit: light } = keys[0], [a, b, c, d, e, f, g, h, i] = turn(fall.turned, times[0], time);
					for (let k = 0; k < points * 3; k += 3) { const p = first[k], q = first[k + 1], r = first[k + 2]; real[k] = a * p + b * q + c * r; real[k + 1] = d * p + e * q + f * r; real[k + 2] = g * p + h * q + i * r; }
					lit.set(light);
				} else {
					real.fill(0);
					lit.fill(0);
					for (const [k, much] of between(fall, time)) {
						const { at: key, lit: light } = keys[k];
						for (let n = 0; n < points * 3; n++) real[n] += key[n] * much;
						for (let n = 0; n < points; n++) lit[n] += light[n] * much;
					}
					if (time >= 0) { const low = -fall.low; for (let n = 1; n < points * 3; n += 3) if (real[n] < low) real[n] = low; }
				}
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
		circles(name, which, time, px) {
			const { some, falls } = all[name], fall = falls[which], first = fall.keys[0].at, [a, b, c, d, e, f, g, h, i] = turn(fall.turned, fall.times[0], Math.min(time, 0));
			return some.map((n) => { const p = first[n * 3], q = first[n * 3 + 1], r = first[n * 3 + 2]; return [(a * p + b * q + c * r) * px, ((g * p + h * q + i * r) * TILT - (d * p + e * q + f * r) * RISES) * px, 0.045 * px]; });
		},
	};
}
