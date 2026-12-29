// A piece of cloth: a net of points that can't be stretched, but folds as it likes. It ripples on its way down,
// and where it lands it crumples and hangs over what is under it. The picture is drawn on it, and the folds shaded.
// What is sewn or padded is made of it too, and remembers its shape: it slumps, and only so far.
import { drape } from "./drape.js?v=1";

const TIMES = 8; // how often everything is put right in a step
const DEEP = 20; // px, to the front and back
const SKIN = 1.5; // px between it and what it lies on
const PAD = 4; // px around it
const STRIP = 6, SAGS = [5, 30]; // px: how finely the top of the pile is looked at, and how far it hangs into a gap, at its sides and at most

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);

// spans: the px between two things that it lies across, instead of falling in.
// cells: how many across and down. flat: how far a fold can be pushed together, as seen from the front, in parts of
// its size. limp: 1 ripples in the air like cloth, 0 doesn't. firm: how much it remembers its shape at a point of
// the picture, 0 to 1. seams: where the picture is cut from below, so that two parts hang on their own. Each goes from a point of the
// picture down to its lower edge, in parts of its width and height: [x at the top, x at the bottom, y of the top].
export function createCloth({ picture, width, height, cells: [ACROSS, DOWN], flat, limp, firm, spans = 0, seams, place }) {
	const [left, right] = seams || [], nodes = [], cells = [], links = [], known = new Map();
	const seam = ([a, b, top], v) => a + (b - a) * clamp((v - top) / (0.83 - top), 0, 1);
	const column = (i, v) => {
		if (!seams) return i / ACROSS;
		const l = seam(left, v), r = seam(right, v);
		if (i <= 2) return (l * i) / 2;
		if (i >= ACROSS - 2) return r + ((1 - r) * (i - ACROSS + 2)) / 2;
		return l + ((r - l) * (i - 2)) / (ACROSS - 4);
	};
	const small = Object.assign(document.createElement("canvas"), { width: 100, height: 100 }), look = small.getContext("2d", { willReadFrequently: true });
	look.drawImage(picture, 0, 0, 100, 100);
	const { data } = look.getImageData(0, 0, 100, 100);
	const isThere = (u0, v0, u1, v1) => {
		for (let y = Math.floor(v0 * 100); y < Math.min(v1 * 100, 100); y++) for (let x = Math.floor(u0 * 100); x < Math.min(u1 * 100, 100); x++) if (data[(y * 100 + x) * 4 + 3] > 40) return true;
		return false;
	};
	// Below the top of a seam the points on it are there twice, once for each side.
	function node(i, j, part) {
		const v = j / DOWN, cut = seams && ((i === 2 && v > left[2] + 0.02 && part === 1) || (i === ACROSS - 2 && v > right[2] + 0.02 && part === 2)), key = `${i},${j},${cut}`;
		if (!known.has(key)) {
			const u = column(i, v), [x, y] = place(u * width, v * height);
			known.set(key, nodes.push({ i, j, u, v, x, y, z: 0, px: x, py: y, pz: 0, firm: firm ? firm(u, v) : 0, sx: u * width, sy: v * height }) - 1);
		}
		return known.get(key);
	}
	for (let j = 0; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) {
		if (!isThere(column(i, j / DOWN), j / DOWN, column(i + 1, j / DOWN), (j + 1) / DOWN)) continue;
		const part = !seams ? 0 : i < 2 ? 1 : i >= ACROSS - 2 ? 2 : 0;
		cells.push([node(i, j, part), node(i + 1, j, part), node(i + 1, j + 1, part), node(i, j + 1, part)]);
	}
	const linked = new Set();
	const link = (a, b, pull, least) => {
		const key = a < b ? `${a},${b}` : `${b},${a}`;
		if (a === b || linked.has(key)) return;
		linked.add(key);
		links.push({ a: nodes[a], b: nodes[b], long: Math.hypot(nodes[a].sx - nodes[b].sx, nodes[a].sy - nodes[b].sy), pull, least });
	};
	for (const [a, b, c, d] of cells) { link(a, b, 1, flat); link(d, c, 1, flat); link(a, d, 1, flat); link(b, c, 1, flat); link(a, c, 0.35, flat * 0.92); link(b, d, 0.35, flat * 0.92); }
	// Over two cells, only so that it doesn't fold like paper.
	const next = new Map(); // the points beside each, by direction
	for (const [a, b, c, d] of cells) for (const [from, to, way] of [[a, b, "x"], [d, c, "x"], [a, d, "y"], [b, c, "y"]]) next.set(`${from}${way}`, to);
	for (const way of ["x", "y"]) nodes.forEach((_, a) => { const b = next.get(`${a}${way}`), c = b === undefined ? b : next.get(`${b}${way}`); if (c !== undefined) link(a, c, 0.08, flat * 0.92); });
	const inner = nodes.filter(({ i, j }) => (seams ? i > 3 && i < ACROSS - 3 && j > 2 && j < DOWN - 3 && i % 2 === 0 && j % 2 === 1 : i > 0 && i < ACROSS && j > 0 && j < DOWN));
	const beside = height / DOWN;

	const canvas = document.createElement("canvas");
	let age = 0, lain = 0, landed = 0, box = null, drawnAt = 0;

	// Only the circles that are anywhere near it, as x, y, radius and whether they are under it.
	function near(solids) {
		let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
		for (const { x, y } of nodes) { l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x); b = Math.max(b, y); }
		return solids.flatMap(({ thing, under }) => thing.at.map(([x, y, size]) => [thing.x + x, thing.y + y, size + SKIN, under])).filter(([x, y, size]) => x + size > l - 8 && x - size < r + 8 && y + size > t - 8 && y - size < b + 8);
	}
	// Back towards its shape, wherever that has got to and however it has turned.
	const cx = nodes.reduce((sum, one) => sum + one.x, 0) / nodes.length, cy = nodes.reduce((sum, one) => sum + one.y, 0) / nodes.length;
	for (const one of nodes) Object.assign(one, { rx: one.x - cx, ry: one.y - cy });
	function remember() {
		const back = 1 + Math.min(landed * 1.5, 0.8); // it gives at first, and then it comes back

		let mx = 0, my = 0, a = 0, b = 0;
		for (const one of nodes) { mx += one.x / nodes.length; my += one.y / nodes.length; }
		for (const { x, y, rx, ry } of nodes) { a += rx * (x - mx) + ry * (y - my); b += rx * (y - my) - ry * (x - mx); }
		const size = Math.hypot(a, b) || 1, cos = a / size, sin = b / size;
		for (const one of nodes) {
			one.x += (mx + one.rx * cos - one.ry * sin - one.x) * one.firm * back;
			one.y += (my + one.rx * sin + one.ry * cos - one.y) * one.firm * back;
			one.z -= one.z * one.firm;
		}
	}
	// How high the pile is under it, strip by strip, with every gap closed that it lies across.
	function surface(circles, room) {
		const many = Math.ceil(room.width / STRIP), wide = Math.round(spans / 2 / STRIP);
		const tops = Array.from({ length: many }, (_, i) => ((i + 0.5) * STRIP > room.ledge.left ? room.ledge.top : room.height));
		for (const [cx, cy, r, under] of circles) {
			if (!under) continue;
			for (let i = Math.max(Math.ceil((cx - r) / STRIP - 0.5), 0); i < many && (i + 0.5) * STRIP < cx + r; i++) tops[i] = Math.min(tops[i], cy - Math.sqrt(r * r - ((i + 0.5) * STRIP - cx) ** 2));
		}
		const around = (from, pick) => from.map((best, i) => {
			for (let k = Math.max(i - wide, 0); k <= i + wide && k < many; k++) best = pick(best, from[k]);
			return best;
		});
		const over = around(around(tops, Math.min), Math.max);
		// Between two of them it hangs down, the further from both the deeper.
		const far = tops.map((top, i) => (top - over[i] < 2 ? 0 : Infinity));
		for (let i = 1; i < many; i++) far[i] = Math.min(far[i], far[i - 1] + 1);
		for (let i = many - 2; i >= 0; i--) far[i] = Math.min(far[i], far[i + 1] + 1);
		return over.map((top, i) => Math.min(top + clamp(far[i] * STRIP * 0.6, ...SAGS), tops[i] + SAGS[0]));
	}
	function collide(circles, room, over) {
		let held = 0;
		for (const one of nodes) {
			const { x, y } = one;
			let hit = false;
			one.x = clamp(one.x, SKIN, room.width - SKIN);
			if (one.y > room.height - SKIN) { one.y = room.height - SKIN; hit = true; }
			if (one.x > room.ledge.left && one.y > room.ledge.top) {
				if (one.x - room.ledge.left < one.y - room.ledge.top) one.x = room.ledge.left; else one.y = room.ledge.top;
				hit = true;
			}
			for (const [cx, cy, r, under] of circles) {
				const dx = one.x - cx, dy = one.y - cy, square = dx * dx + dy * dy;
				if (square >= r * r) continue;
				const far = Math.sqrt(square) || 1e-6, deep = r - far;
				if (!under) { one.y += Math.min(deep, firm ? 2.5 : 6) * 0.05; continue; } // something on top of it only makes a dent
				one.x += (dx / far) * deep; one.y += (dy / far) * deep;
				hit = true;
			}
			const deep = over ? one.y - over[clamp(Math.floor(one.x / STRIP), 0, over.length - 1)] : 0;
			if (deep > 0) {
				one.y -= Math.min(deep * 0.5, 5);
				hit = true;
			}
			if (hit) { // it holds on to what it touches
				one.px += (x - one.px) * 0.97;
				one.py += (y - one.py) * 0.9;
				held++;
			}
		}
		return held / nodes.length;
	}

	return {
		nodes,
		// solids: what is there, and whether it is under the cloth
		step(elapsed, solids, room, falls, air) {
			age += elapsed;
			if (lain > 0) landed += elapsed;
			const loose = clamp(1 - lain * 5, 0, 1), held = Math.exp(-(air + (1 - loose) * (firm ? 4 : 11)) * elapsed), square = elapsed * elapsed;
			for (const one of nodes) {
				const { x, y, z } = one;
				one.x += (x - one.px) * held + limp * loose * 420 * Math.cos(age * 4.2 + one.j * 0.16) * square;
				one.y += (y - one.py) * held + falls * square;
				one.z += (z - one.pz) * 0.92 + (Math.sin(age * 9 - one.j * 0.55 + one.i * 0.7) * 1700 * loose * limp + Math.sin(one.i * 1.9 + one.j * 1.1) * 260 * limp - z * 14) * square;
				one.px = x; one.py = y; one.pz = z;
			}
			const circles = near(solids), over = spans ? surface(circles, room) : null;
			if (firm) remember();
			for (let n = 0; n < TIMES; n++) {
				for (const { a, b, long, pull, least } of links) {
					const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, far = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
					const part = ((far - long) / far) * 0.5 * (far > long ? Math.max(pull, 0.3) : pull * 0.5);
					a.x += dx * part; a.y += dy * part; a.z += dz * part;
					b.x -= dx * part; b.y -= dy * part; b.z -= dz * part;
					const wx = b.x - a.x, wy = b.y - a.y, seen = Math.sqrt(wx * wx + wy * wy) || 1e-6, short = long * least - seen;
					if (short > 0) {
						const away = (short / seen) * 0.4, ex = wx * away, ey = wy * away;
						a.x -= ex; a.y -= ey; b.x += ex; b.y += ey;
					}
				}
				if (n === 3) collide(circles, room, over);
			}
			lain = collide(circles, room, over);
			for (const one of nodes) one.z = clamp(one.z, -DEEP, DEEP);
		},
		middle: () => [nodes.reduce((sum, one) => sum + one.x, 0) / nodes.length, nodes.reduce((sum, one) => sum + one.y, 0) / nodes.length],
		// What others can lie on: only its inside, so that they sink into it a little.
		holds: () => inner.map((one) => [one.x, one.y, beside * 0.8]),
		top: () => Math.min(...nodes.map((one) => one.y)),
		draw(on, dots, alpha, isNew) {
			if (isNew || !box || drawnAt !== dots) {
				drawnAt = dots;
				const xs = nodes.map((one) => one.x), ys = nodes.map((one) => one.y);
				box = [Math.floor(Math.min(...xs) - PAD), Math.floor(Math.min(...ys) - PAD)];
				Object.assign(canvas, { width: Math.ceil((Math.max(...xs) + PAD - box[0]) * dots), height: Math.ceil((Math.max(...ys) + PAD - box[1]) * dots) });
				drape({ nodes, cells, picture, onto: canvas, left: box[0], top: box[1], dots });
			}
			on.setTransform(1, 0, 0, 1, 0, 0);
			on.globalAlpha = alpha;
			Object.assign(on, { shadowColor: "rgba(0, 0, 0, 0.34)", shadowBlur: 9 * dots, shadowOffsetY: 4 * dots });
			on.drawImage(canvas, box[0] * dots, box[1] * dots);
			Object.assign(on, { shadowColor: "transparent", shadowBlur: 0, shadowOffsetY: 0 });
		},
	};
}
