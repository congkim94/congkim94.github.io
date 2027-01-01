// Clothes, as they are in their files: a net of points with a picture of the cloth on it. How each turns over in the air, comes down and lies there
// was worked out before (models/streaks/clothes_fall.py). A few moments of that are in its file, and between those each point goes on along a
// smooth way. In meters: x to the side, y up, z to the front.
import { RISES, TILT } from "./floor.js?v=7";

export const NAMES = ["pants", "bomber", "shirt", "blazer"];
const NEW = 2; // raise it when a file changes

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);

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

export async function loadFabric(name) {
	const picture = new Image(), file = fetch(`/assets/images/streaks/cloth-${name}.bin?v=${NEW}`).then((answer) => (answer.ok ? new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : Promise.reject(new Error(name))));
	picture.src = `/assets/images/streaks/cloth-${name}.webp?v=${NEW}`;
	const [data] = await Promise.all([file, picture.decode()]);
	return { ...unpack(data), picture: { image: picture, isCloth: true } };
}
// Where all of its points are so long after it touched the floor, or before that, seconds, and how much light they get, if that is asked for.
export function falls({ points, falls: all }, which, time, at, lit = null) {
	const fall = all[which], { keys, times } = fall;
	if (time < times[0]) {
		const { at: first, lit: light } = keys[0], [a, b, c, d, e, f, g, h, i] = turn(fall.turned, times[0], time);
		for (let k = 0; k < points * 3; k += 3) { const p = first[k], q = first[k + 1], r = first[k + 2]; at[k] = a * p + b * q + c * r; at[k + 1] = d * p + e * q + f * r; at[k + 2] = g * p + h * q + i * r; }
		lit?.set(light);
		return;
	}
	at.fill(0);
	lit?.fill(0);
	for (const [k, much] of between(fall, time)) {
		const { at: key, lit: light } = keys[k];
		for (let n = 0; n < points * 3; n++) at[n] += key[n] * much;
		if (lit) for (let n = 0; n < points; n++) lit[n] += light[n] * much;
	}
	if (time >= 0) { const low = -fall.low; for (let n = 1; n < points * 3; n += 3) if (at[n] < low) at[n] = low; }
}
// Where a few of them are in the air, to find out if it gets through a tear.
export function few({ some, falls: all }, which, time) {
	const fall = all[which], first = fall.keys[0].at, [a, b, c, d, e, f, g, h, i] = turn(fall.turned, fall.times[0], Math.min(time, 0));
	return some.map((n) => { const p = first[n * 3], q = first[n * 3 + 1], r = first[n * 3 + 2]; return [a * p + b * q + c * r, d * p + e * q + f * r, g * p + h * q + i * r]; });
}
