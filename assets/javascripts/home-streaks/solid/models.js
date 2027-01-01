// The hard things as models: a net of points, pictures of what its surface is like, and the simple round shapes that it bumps into others with.
// models/streaks/solid.py makes the files, and says what is in them.
import { dot } from "./space.js?v=1";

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
	const all = head.hulls.flatMap((one) => Array.from({ length: one.length / 3 }, (_, k) => one.slice(k * 3, k * 3 + 3))), ways = Array.from({ length: 36 }, (_, k) => { const z = 1 - (2 * k + 1) / 36, r = Math.sqrt(1 - z * z); return [r * Math.cos(k * 2.399963), r * Math.sin(k * 2.399963), z]; });
	const outline = [...new Set(ways.map((way) => all.reduce((best, one) => (dot(one, way) > dot(best, way) ? one : best))))];
	return { ...head, outline, points: new Int16Array(take(head.points, 3).buffer), uv: take(head.points, 2), index: take(head.triangles * 3, 1) };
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
