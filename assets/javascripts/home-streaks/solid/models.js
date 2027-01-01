// The hard things as models: a net of points, pictures of what its surface is like, and the simple round shapes that it bumps into others with.
// models/streaks/solid.py makes the files, and says what is in them.
import { cross, dot, plus, times, unit } from "./space.js?v=1";

const AT = "/assets/images/streaks/solid-", NEW = 1; // raise it when a file changes

function unpack(file) {
	const long = new DataView(file).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))), bytes = new Uint8Array(file, 4 + long);
	let from = 0;
	// So many rows of numbers. Each is told by how much it differs from the one in the row before, one column after the other, and all the low bytes first.
	const take = (rows, columns) => {
		const all = rows * columns, high = from + all, out = new Uint16Array(all);
		for (let n = 0; n < columns; n++) for (let k = 0, sum = 0; k < rows; k++) { const at = n * rows + k; sum = (sum + bytes[from + at] + (bytes[high + at] << 8)) & 65535; out[k * columns + n] = sum; }
		from += all * 2;
		return out;
	};
	// Its corners: the ones that stand out the most, on all its sides
	const shapes = head.hulls.map((one) => Array.from({ length: one.length / 3 }, (_, k) => one.slice(k * 3, k * 3 + 3))), all = shapes.flat(), ways = Array.from({ length: 36 }, (_, k) => { const z = 1 - (2 * k + 1) / 36, r = Math.sqrt(1 - z * z); return [r * Math.cos(k * 2.399963), r * Math.sin(k * 2.399963), z]; });
	const outline = [...new Set(ways.map((way) => all.reduce((best, one) => (dot(one, way) > dot(best, way) ? one : best))))];
	const parts = { [false]: shapes.map(shape), [true]: null }; // as it is, and the other one of a pair
	return { ...head, outline, far: Math.max(...all.map((one) => Math.hypot(...one))), parts: (isOther) => (parts[isOther] ||= shapes.map((one) => shape(one.map(([x, y, z]) => [-x, y, z])))), points: new Int16Array(take(head.points, 3).buffer), uv: take(head.points, 2), index: take(head.triangles * 3, 1) };
}

// The flat sides of one of its shapes, for what falls over it (weave.js): each as the way out, and how far that is from the middle of the model. Those that are almost the same count as one.
export function shape(points) {
	const all = [];
	points.forEach((a, i) => points.slice(i + 1).forEach((b, j) => points.slice(i + j + 2).forEach((c) => {
		let way = cross(plus(b, a, -1), plus(c, a, -1));
		if (Math.hypot(...way) < 1e-7) return;
		way = unit(way);
		let far = dot(way, a);
		const off = points.map((one) => dot(way, one) - far);
		if (off.some((one) => one > 1e-5)) { if (off.some((one) => one < -1e-5)) return; way = times(way, -1); far = -far; }
		if (!all.some(([x, y, z, d]) => dot(way, [x, y, z]) > 0.985 && Math.abs(d - far) < 0.004)) all.push([...way, far]);
	})));
	const middle = [0, 1, 2].map((k) => points.reduce((sum, one) => sum + one[k], 0) / points.length);
	return { sides: Float32Array.from(all.flat()), middle, far: Math.max(...points.map((one) => Math.hypot(...plus(one, middle, -1)))), slim: Math.min(...all.map(([x, y, z]) => { const along = points.map((one) => dot([x, y, z], one)); return Math.max(...along) - Math.min(...along); })) };
}

export async function loadModel(name) {
	const picture = new Image();
	picture.src = `${AT}${name}.webp?v=${NEW}`;
	const [file] = await Promise.all([
		fetch(`${AT}${name}.bin?v=${NEW}`).then((answer) => (answer.ok ? new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : Promise.reject(new Error(name)))),
		picture.decode(),
	]);
	const wide = picture.width / 2, high = picture.height / 2; // four pictures in one
	return { name, ...unpack(file), dots: [wide, high], looks: await Promise.all([0, 1, 2, 3].map((k) => createImageBitmap(picture, (k % 2) * wide, (k >> 1) * high, wide, high))) };
}
