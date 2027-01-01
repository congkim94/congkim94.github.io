// The hard things as models: a net of points, pictures of what its surface is like, and the simple round shapes that it bumps into others with.
// models/streaks/solid.py makes the files, and says what is in them.
import { cross, dot, plus, times, unit } from "./space.js?v=1";

const AT = "/assets/images/streaks/solid-", NEW = 3; // raise it when a file changes
const FEET = 72; // places all over it, for when it lies on something soft (beds.js)
const SAME = 0.004; // m. Two sides that are no further apart than that, and face the same way, are one

// What is in a file (models/streaks/files.py): first what it is (head), and then rows of numbers, which are taken one after the other.
export function unfold(file) {
	const long = new DataView(file).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))), bytes = new Uint8Array(file, 4 + long);
	let from = 0;
	// So many rows. Each number is told by how much it differs from the one in the row before, one column after the other, and all the low bytes first.
	const take = (rows, columns) => {
		const all = rows * columns, high = from + all, out = new Uint16Array(all);
		for (let n = 0; n < columns; n++) for (let k = 0, sum = 0; k < rows; k++) { const at = n * rows + k; sum = (sum + bytes[from + at] + (bytes[high + at] << 8)) & 65535; out[k * columns + n] = sum; }
		from += all * 2;
		return out;
	};
	return { head, take };
}
function unpack(file) {
	const { head, take } = unfold(file);
	// Its corners: the ones that stand out the most, on all its sides
	const shapes = head.hulls.map((one) => Array.from({ length: one.length / 3 }, (_, k) => one.slice(k * 3, k * 3 + 3))), all = shapes.flat(), ways = Array.from({ length: 36 }, (_, k) => { const z = 1 - (2 * k + 1) / 36, r = Math.sqrt(1 - z * z); return [r * Math.cos(k * 2.399963), r * Math.sin(k * 2.399963), z]; });
	const outline = [...new Set(ways.map((way) => all.reduce((best, one) => (dot(one, way) > dot(best, way) ? one : best))))];
	const parts = { [false]: joined(shapes), [true]: null }; // as it is, and the other one of a pair
	const points = new Int16Array(take(head.points, 3).buffer);
	return { ...head, outline, feet: spread(points, head.reach / 32767), far: Math.max(...all.map((one) => Math.hypot(...one))), parts: (isOther) => (parts[isOther] ||= joined(shapes.map((one) => one.map(([x, y, z]) => [-x, y, z])))), points, uv: take(head.points, 2), index: take(head.triangles * 3, 1) };
}

// So many of its points, as far from each other as they can be: each is the one that is the furthest from all before it.
function spread(points, size) {
	const jump = Math.max(Math.floor(points.length / 3 / 1500), 1) * 3, some = [], out = new Float32Array(FEET * 3);
	for (let k = 0; k < points.length; k += jump) some.push([points[k] * size, points[k + 1] * size, points[k + 2] * size]);
	const least = new Float64Array(some.length).fill(Infinity);
	for (let n = 0, at = 0; n < FEET; n++) {
		const [x, y, z] = some[at];
		out.set([x, y, z], n * 3);
		at = 0;
		for (let k = 0; k < some.length; k++) { const one = some[k], far = (one[0] - x) ** 2 + (one[1] - y) ** 2 + (one[2] - z) ** 2; if (far < least[k]) least[k] = far; if (least[k] > least[at]) at = k; }
	}
	return out;
}
// A thing of several shapes. Where two of them meet there is no way out: such sides come last, after the open ones.
function joined(shapes) {
	const all = shapes.map(shape), sides = all.map(({ sides: its }) => Array.from({ length: its.length / 4 }, (_, k) => Array.from(its.slice(k * 4, k * 4 + 4)))), isIn = (k, at) => sides[k].every(([x, y, z, far]) => dot([x, y, z], at) < far);
	return all.map((one, k) => {
		const isShut = sides[k].map(([x, y, z, far]) => { const on = shapes[k].filter((each) => dot([x, y, z], each) > far - SAME), middle = times(on.reduce((sum, each) => plus(sum, each), [0, 0, 0]), 1 / on.length); return all.some((_, n) => n !== k && isIn(n, plus(middle, [x, y, z], SAME * 2))); });
		const open = sides[k].filter((_, n) => !isShut[n]);
		return open.length ? { ...one, sides: Float32Array.from([...open, ...sides[k].filter((_, n) => isShut[n])].flat()), open: open.length * 4 } : one;
	});
}
// The flat sides of one of its shapes, for what falls over it (weave.js): each as the way out, and how far that is from the middle of the model. Those that are almost the same count as one.
export function shape(points) {
	const all = [], isNew = (way, far) => !all.some(([x, y, z, d]) => dot(way, [x, y, z]) > 0.985 && Math.abs(d - far) < SAME);
	for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) for (let k = j + 1; k < points.length; k++) {
		const a = points[i], across = cross(plus(points[j], a, -1), plus(points[k], a, -1));
		if (Math.hypot(...across) < 1e-7) continue;
		const way = unit(across), far = dot(way, a);
		let isOut = false, isIn = false; // is there something on this side of it, and on the other one
		for (let n = 0; n < points.length && !(isOut && isIn); n++) { const off = dot(way, points[n]) - far; if (off > 1e-5) isOut = true; else if (off < -1e-5) isIn = true; }
		if (isOut && isIn) continue;
		const side = isOut ? [...times(way, -1), -far] : [...way, far];
		if (isNew(side.slice(0, 3), side[3])) all.push(side);
	}
	const middle = [0, 1, 2].map((k) => points.reduce((sum, one) => sum + one[k], 0) / points.length);
	return { sides: Float32Array.from(all.flat()), open: all.length * 4, middle, far: Math.max(...points.map((one) => Math.hypot(...plus(one, middle, -1)))), slim: Math.min(...all.map(([x, y, z]) => { const along = points.map((one) => dot([x, y, z], one)); return Math.max(...along) - Math.min(...along); })) };
}

// Both files of a thing, or of a garment (dress.js): what it is, and its pictures. isSmall: these in half the size (models/streaks/small.py)
export const fetched = (name, isSmall = false) => {
	const get = (kind, which = "") => fetch(`${AT}${name}${which}.${kind}?v=${NEW}`).then((answer) => (answer.ok ? answer : Promise.reject(new Error(name))));
	return Promise.all([
		get("bin").then((answer) => new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()),
		get("webp", isSmall ? "-small" : "").then((answer) => answer.blob()).then((blob) => createImageBitmap(blob)),
	]);
};
export async function loadModel(name, isSmall) {
	const [file, picture] = await fetched(name, isSmall);
	return { name, ...unpack(file), picture }; // four pictures in one
}
