// What is seen of a garment. The net that moves (weave.js) has few points, so that it is quick. Drawn like that it would look like folded paper. So each of its triangles is cut in four
// here, and each of those again, and all of it gets round on the way, as Charles Loop found out. On a phone they are smaller, and cut once less. Its edges get as thick as its cloth, and what is sewn on rides on top: a lapel, a pocket, a button.
// models/streaks/clothes_solid.py makes the files, puts what is sewn on there, and cuts the net in the same way for that. In meters: x to the side, y up, z to the front.
import { fetched, unfold } from "./models.js?v=6";

const ROWS = [0.25, 0.5, 0.75, 1].map((part) => [Math.cos(part * Math.PI), Math.sin(part * Math.PI)]); // the edge of the cloth is half a circle, from its outside to its inside
const RINGS = [3, 5]; // so many points away from its edge its inside is where its outside is, cut once and twice: it is only seen through an opening, and would stand out behind a fold

// One time finer. of: which point each corner of a triangle is. A point has more than one corner where the picture of the cloth is cut: first come the points themselves, and then the other corners.
function finer({ points, of, index, uv }) {
	const edges = new Map(), sides = [], among = Array.from({ length: points }, () => []), rim = Array.from({ length: points }, () => []);
	for (let t = 0; t < index.length; t += 3) for (let i = 0; i < 3; i++) {
		const one = index[t + i], two = index[t + ((i + 1) % 3)], a = of[one], b = of[two], key = a < b ? a * 65536 + b : b * 65536 + a;
		if (!edges.has(key)) { edges.set(key, sides.length); sides.push({ a, b, one, two, over: [] }); among[a].push(b); among[b].push(a); }
		sides[edges.get(key)].over.push(of[index[t + ((i + 2) % 3)]]);
	}
	const all = points + sides.length, moved = (corner) => (corner < points ? corner : corner + sides.length), others = [], cut = new Map(), next = new Uint16Array(index.length * 4);
	// The corner in the middle of a side. Where the picture is cut each of the two triangles there has its own.
	function middle(one, two) {
		const a = of[one], b = of[two], n = edges.get(a < b ? a * 65536 + b : b * 65536 + a), side = sides[n];
		if ((side.one === one && side.two === two) || (side.one === two && side.two === one)) return points + n;
		const key = one < two ? one * 65536 + two : two * 65536 + one;
		if (!cut.has(key)) { cut.set(key, all + (of.length - points) + others.length); others.push([n, one, two]); }
		return cut.get(key);
	}
	for (let t = 0; t < index.length; t += 3) {
		const [a, b, c] = [index[t], index[t + 1], index[t + 2]], p = middle(a, b), q = middle(b, c), r = middle(c, a);
		next.set([moved(a), p, r, moved(b), q, p, moved(c), r, q, p, q, r], t * 4);
	}
	const corners = all + (of.length - points) + others.length, nextOf = Uint16Array.from({ length: corners }, (_, k) => k), nextUv = new Float32Array(corners * 2);
	for (let k = 0; k < of.length; k++) { nextOf[moved(k)] = of[k]; nextUv.set([uv[k * 2], uv[k * 2 + 1]], moved(k) * 2); }
	const between = (k, one, two) => nextUv.set([(uv[one * 2] + uv[two * 2]) / 2, (uv[one * 2 + 1] + uv[two * 2 + 1]) / 2], k * 2);
	sides.forEach(({ a, b, one, two, over }, n) => { between(points + n, one, two); if (over.length < 2) { rim[a].push(b); rim[b].push(a); } });
	others.forEach(([n, one, two], k) => { const at = all + (of.length - points) + k; nextOf[at] = points + n; between(at, one, two); });

	// What each point is made of: itself, and the ones around it. On an edge only the two next to it there count, so that the edge is round by itself.
	const ends = Uint16Array.from(sides.flatMap(({ a, b, over }) => [a, b, ...(over.length < 2 ? [a, b] : over.slice(0, 2))])), near = [], from = new Uint32Array(points + 1), much = new Float32Array(points);
	for (let k = 0; k < points; k++) { const some = rim[k].length === 2 ? rim[k] : rim[k].length ? [] : among[k]; near.push(...some); from[k + 1] = near.length; much[k] = rim[k].length ? 0.125 : some.length === 3 ? 0.1875 : 0.375 / (some.length || 1); }
	return {
		points: all, of: nextOf, index: next, uv: nextUv,
		round(at, to) {
			for (let k = 0; k < points; k++) {
				const part = much[k], own = 1 - part * (from[k + 1] - from[k]);
				let x = at[k * 3] * own, y = at[k * 3 + 1] * own, z = at[k * 3 + 2] * own;
				for (let n = from[k]; n < from[k + 1]; n++) { const i = near[n] * 3; x += at[i] * part; y += at[i + 1] * part; z += at[i + 2] * part; }
				to[k * 3] = x; to[k * 3 + 1] = y; to[k * 3 + 2] = z;
			}
			for (let n = 0, k = points * 3; n < ends.length; n += 4, k += 3) {
				const a = ends[n] * 3, b = ends[n + 1] * 3, c = ends[n + 2] * 3, d = ends[n + 3] * 3;
				to[k] = (at[a] + at[b]) * 0.375 + (at[c] + at[d]) * 0.125; to[k + 1] = (at[a + 1] + at[b + 1]) * 0.375 + (at[c + 1] + at[d + 1]) * 0.125; to[k + 2] = (at[a + 2] + at[b + 2]) * 0.375 + (at[c + 2] + at[d + 2]) * 0.125;
			}
		},
		// The ways that the cloth faces, for the finer points: in between those of the others
		faces(outs, to) {
			to.set(outs.subarray(0, points * 3));
			for (let n = 0, k = points * 3; n < ends.length; n += 4, k += 3) { const a = ends[n] * 3, b = ends[n + 1] * 3; to[k] = (outs[a] + outs[b]) / 2; to[k + 1] = (outs[a + 1] + outs[b + 1]) / 2; to[k + 2] = (outs[a + 2] + outs[b + 2]) / 2; }
		},
	};
}

// The edges of a net: all of their sides, and each of the corners there, with the point before and the one after it. Where the picture of the cloth is cut a point has two of them.
function rims({ of, index }) {
	const all = new Map(), after = new Map(), before = new Map();
	for (let t = 0; t < index.length; t += 3) for (let i = 0; i < 3; i++) { const one = index[t + i], two = index[t + ((i + 1) % 3)], a = of[one], b = of[two], key = a < b ? a * 65536 + b : b * 65536 + a; all.set(key, all.has(key) ? null : [one, two]); }
	const sides = [...all.values()].filter(Boolean);
	for (const [one, two] of sides) { after.set(of[one], of[two]); before.set(of[two], of[one]); }
	return { sides, edge: [...new Set(sides.flat())].map((at) => ({ at, next: after.get(of[at]) ?? of[at], before: before.get(of[at]) ?? of[at] })) };
}

// What is in the files of a garment. Its net: how it hangs, and the ways that it lies when somebody laid it down (lies). flies: how it may be turned when it comes down, and how fast that changes. some: a few of its
// points, which stand out the most. thick: how thick its cloth is. tone and inside: how bright its color can be, and the color of its lining. And what is sewn on (sewn): see createDress()
export async function loadDress(name, isSmall) {
	const [file, picture] = await fetched(name, isSmall), { head, take } = unfold(file), { points, corners, triangles, lies, step, off, sewn: [many, its] } = head;
	const meters = (rows, big) => Float64Array.from(new Int16Array(rows.buffer), (one) => one * big), shape = () => meters(take(points, 3), step);
	const hang = shape(), all = Array.from({ length: lies }, shape), more = take(corners - points, 1), of = Uint16Array.from({ length: corners }, (_, k) => (k < points ? k : more[k - points])), uv = take(corners, 2), index = take(triangles * 3, 1);
	const rows = take(many, 12), column = (from, count, big) => Float32Array.from({ length: many * count }, (_, k) => { const one = rows[Math.floor(k / count) * 12 + from + (k % count)]; return (one > 32767 && from > 2 ? one - 65536 : one) * big; });
	const sewn = { on: Uint16Array.from({ length: many }, (_, k) => rows[k * 12]), much: column(1, 2, 1 / 16383), off: column(3, 3, off), ways: column(6, 3, 1 / 127), uv: Uint16Array.from({ length: many * 2 }, (_, k) => rows[(k >> 1) * 12 + 9 + (k & 1)]), shines: Uint8Array.from({ length: many }, (_, k) => rows[k * 12 + 11]), index: take(its * 3, 1) };
	return { ...head, hang, lies: all, of, uv, index, sewn, picture }; // two pictures in one
}

// Of what is sewn on, each point is on a triangle of the net that is cut twice. Where it is on that, or on the one that this was cut out of: its three points, how much each counts, and the two that its first side goes along
function sits({ of, index }, on, much, isFine) {
	const trio = new Uint16Array(on.length * 3), parts = new Float64Array(on.length * 3), along = new Uint16Array(on.length * 2);
	on.forEach((t, n) => {
		const [a, b, c] = [0, 1, 2].map((k) => of[index[(isFine ? t : t >> 2) * 3 + k]]), v = much[n * 2], w = much[n * 2 + 1], u = 1 - v - w;
		trio.set([a, b, c], n * 3);
		const [its, side] = isFine ? [[u, v, w], [a, b]] : [[[u + (v + w) / 2, v / 2, w / 2], [a, b]], [[w / 2, u + (v + w) / 2, v / 2], [b, c]], [[v / 2, w / 2, u + (v + w) / 2], [c, a]], [[(u + w) / 2, (u + v) / 2, (v + w) / 2], [a, c]]][t & 3]; // the order in which finer() cuts them
		parts.set(its, n * 3);
		along.set(side, n * 2);
	});
	return { trio, parts, along };
}

// net: see loadDress(). Of what is sewn on, each point is on a triangle of the finest net: which one that is (on), how much of its second and third corner counts there (much), and how far it is from there
// (off, m): along its first side, across that, and up. ways: the way that it faces, in the same directions. shines: whether it is hard, and shines. isFine: cut twice, and not only once.
export function createDress({ points, of, index, uv, thick, sewn: { on, much, off, ways, uv: itsUv, shines, index: its } }, isFine = true) {
	const net = { points, of, index, uv: Float32Array.from(uv, (each) => each / 65535) }, one = finer(net), two = isFine ? finer(one) : one, { sides, edge } = rims(two), corners = two.of.length, many = on.length, first = corners + edge.length * ROWS.length, whole = first + many;
	const at = new Float32Array(one.points * 3), turned = new Float32Array(one.points * 3), place = new Map(edge.map(({ at: k }, n) => [k, n])), { trio, parts, along } = sits(two, on, much, isFine), rings = RINGS[isFine ? 1 : 0];

	// What is drawn: what is sewn on and the edges, and then the cloth. And for the shadows the net that is cut once less.
	const row = (n, k) => (n ? corners + (n - 1) * edge.length + place.get(k) : k), strips = sides.flatMap(([a, b]) => ROWS.flatMap((_, n) => [row(n, b), row(n, a), row(n + 1, a), row(n, b), row(n + 1, a), row(n + 1, b)]));
	const less = isFine ? one : net, casts = Array.from(less.index, (k) => less.of[k]), list = Uint16Array.from([...Array.from(its, (k) => k + first), ...strips, ...two.index, ...casts]), above = its.length + strips.length, cloth = above + two.index.length;
	const flat = new Uint16Array(whole * 2), gloss = new Uint8Array(whole);
	for (let k = 0; k < corners * 2; k++) flat[k] = Math.round(two.uv[k] * 65535);
	edge.forEach(({ at: k }, n) => ROWS.forEach((_, r) => flat.set([flat[k * 2], flat[k * 2 + 1]], (corners + r * edge.length + n) * 2)));
	flat.set(itsUv, first * 2);
	// Up to a half it is how near cloth is to its edge, and above that how much what is sewn on shines
	const near = new Uint8Array(two.points);
	for (const { at: k } of edge) near[two.of[k]] = rings;
	for (let ring = rings; ring > 1; ring--) for (let t = 0; t < two.index.length; t += 3) {
		const a = two.of[two.index[t]], b = two.of[two.index[t + 1]], c = two.of[two.index[t + 2]];
		if (near[a] === ring || near[b] === ring || near[c] === ring) { near[a] ||= ring - 1; near[b] ||= ring - 1; near[c] ||= ring - 1; }
	}
	for (let k = 0; k < corners; k++) gloss[k] = (near[two.of[k]] / rings) * 127;
	for (let n = 0; n < many; n++) gloss[first + n] = shines[n] && 128 + (shines[n] >> 1);

	// Where all of it is, and the way that it faces, when the points of the net are there
	function show(from, to, outs) {
		const once = isFine ? at : to, { index: list_, of: of_ } = one; // cut once. Which way it faces is worked out there
		one.round(from, once);
		if (isFine) two.round(at, to);
		turned.fill(0);
		for (let t = 0; t < list_.length; t += 3) {
			const a = of_[list_[t]] * 3, b = of_[list_[t + 1]] * 3, c = of_[list_[t + 2]] * 3, ux = once[b] - once[a], uy = once[b + 1] - once[a + 1], uz = once[b + 2] - once[a + 2], vx = once[c] - once[a], vy = once[c + 1] - once[a + 1], vz = once[c + 2] - once[a + 2];
			const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
			turned[a] += x; turned[a + 1] += y; turned[a + 2] += z; turned[b] += x; turned[b + 1] += y; turned[b + 2] += z; turned[c] += x; turned[c + 1] += y; turned[c + 2] += z;
		}
		for (let k = 0; k < turned.length; k += 3) { const long = Math.sqrt(turned[k] ** 2 + turned[k + 1] ** 2 + turned[k + 2] ** 2) || 1; turned[k] /= long; turned[k + 1] /= long; turned[k + 2] /= long; }
		if (isFine) two.faces(turned, outs); else outs.set(turned);
		for (let k = two.points; k < corners; k++) { const n = two.of[k] * 3; for (let i = 0; i < 3; i++) { to[k * 3 + i] = to[n + i]; outs[k * 3 + i] = outs[n + i]; } }
		// Its edges
		for (let n = 0; n < edge.length; n++) {
			const { at: k, next, before } = edge[n], a = k * 3, p = before * 3, q = next * 3, long = Math.sqrt(outs[a] ** 2 + outs[a + 1] ** 2 + outs[a + 2] ** 2) || 1, nx = outs[a] / long, ny = outs[a + 1] / long, nz = outs[a + 2] / long;
			const tx = to[q] - to[p], ty = to[q + 1] - to[p + 1], tz = to[q + 2] - to[p + 2];
			let bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
			const wide = Math.sqrt(bx * bx + by * by + bz * bz) || 1;
			bx /= wide; by /= wide; bz /= wide;
			for (let r = 0; r < ROWS.length; r++) {
				const [up, aside] = ROWS[r], i = (corners + r * edge.length + n) * 3, x = nx * up + bx * aside, y = ny * up + by * aside, z = nz * up + bz * aside;
				to[i] = to[a] + (x - nx) * thick / 2; to[i + 1] = to[a + 1] + (y - ny) * thick / 2; to[i + 2] = to[a + 2] + (z - nz) * thick / 2;
				outs[i] = x; outs[i + 1] = y; outs[i + 2] = z;
			}
		}
		// What is sewn on
		for (let n = 0, i = first * 3; n < many; n++, i += 3) {
			const k = n * 3, a = trio[k] * 3, b = trio[k + 1] * 3, c = trio[k + 2] * 3, u = parts[k], v = parts[k + 1], w = parts[k + 2], s = along[n * 2] * 3, t = along[n * 2 + 1] * 3;
			let ux = outs[a] * u + outs[b] * v + outs[c] * w, uy = outs[a + 1] * u + outs[b + 1] * v + outs[c + 1] * w, uz = outs[a + 2] * u + outs[b + 2] * v + outs[c + 2] * w, long = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
			ux /= long; uy /= long; uz /= long;
			let px = to[t] - to[s], py = to[t + 1] - to[s + 1], pz = to[t + 2] - to[s + 2];
			const up = px * ux + py * uy + pz * uz;
			px -= ux * up; py -= uy * up; pz -= uz * up;
			long = Math.sqrt(px * px + py * py + pz * pz) || 1;
			px /= long; py /= long; pz /= long;
			const qx = uy * pz - uz * py, qy = uz * px - ux * pz, qz = ux * py - uy * px, e = off[k], f = off[k + 1], g = off[k + 2], l = ways[k], m = ways[k + 1], o = ways[k + 2];
			to[i] = to[a] * u + to[b] * v + to[c] * w + px * e + qx * f + ux * g; to[i + 1] = to[a + 1] * u + to[b + 1] * v + to[c + 1] * w + py * e + qy * f + uy * g; to[i + 2] = to[a + 2] * u + to[b + 2] * v + to[c + 2] * w + pz * e + qz * f + uz * g;
			outs[i] = px * l + qx * m + ux * o; outs[i + 1] = py * l + qy * m + uy * o; outs[i + 2] = pz * l + qz * m + uz * o;
		}
	}
	// How far what is sewn on stands out next to each point of the net
	const stands = new Float32Array(points);
	for (let n = 0; n < many; n++) for (let i = 0; i < 3; i++) { const k = of[index[(on[n] >> 4) * 3 + i]]; stands[k] = Math.max(stands[k], off[n * 3 + 2]); }
	return {
		show, stands,
		many: whole, uv: flat, shines: gloss, index: list,
		// Which part of that is its outside, which its inside, and which makes its shadow: where that begins, and how long it is
		outside: [0, cloth], inside: [above, two.index.length], casts: [cloth, casts.length],
	};
}
