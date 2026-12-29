// A piece of cloth: a net of points that can't be stretched, but folds as it likes. It ripples on its way down,
// and where it lands it crumples and hangs over what is under it. The picture is drawn on it, and the folds shaded.
const ACROSS = 14, DOWN = 20; // cells
const TIMES = 8; // how often everything is put right in a step
const FLAT = 0.76; // of its size: how far a fold can be pushed together, as seen from the front
const DEEP = 20; // px, to the front and back
const SKIN = 1.5; // px between it and what it lies on
const SOFT = 5; // px of the light and dark on the folds
const PAD = 40;

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);

// seams: where the picture is cut from below, so that two parts hang on their own. Each goes from a point of the
// picture down to its lower edge, in parts of its width and height: [x at the top, x at the bottom, y of the top].
export function createCloth({ picture, width, height, seams, place }) {
	const [left, right] = seams, nodes = [], cells = [], links = [], known = new Map();
	const seam = ([a, b, top], v) => a + (b - a) * clamp((v - top) / (0.83 - top), 0, 1);
	const column = (i, v) => {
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
		const v = j / DOWN, cut = (i === 2 && v > left[2] + 0.02 && part === 1) || (i === ACROSS - 2 && v > right[2] + 0.02 && part === 2), key = `${i},${j},${cut}`;
		if (!known.has(key)) {
			const u = column(i, v), [x, y] = place(u * width, v * height);
			known.set(key, nodes.push({ i, j, u, v, x, y, z: 0, px: x, py: y, pz: 0, sx: u * width, sy: v * height }) - 1);
		}
		return known.get(key);
	}
	for (let j = 0; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) {
		if (!isThere(column(i, j / DOWN), j / DOWN, column(i + 1, j / DOWN), (j + 1) / DOWN)) continue;
		const part = i < 2 ? 1 : i >= ACROSS - 2 ? 2 : 0;
		cells.push([node(i, j, part), node(i + 1, j, part), node(i + 1, j + 1, part), node(i, j + 1, part)]);
	}
	const linked = new Set();
	const link = (a, b, pull, least) => {
		const key = a < b ? `${a},${b}` : `${b},${a}`;
		if (a === b || linked.has(key)) return;
		linked.add(key);
		links.push({ a: nodes[a], b: nodes[b], long: Math.hypot(nodes[a].sx - nodes[b].sx, nodes[a].sy - nodes[b].sy), pull, least });
	};
	for (const [a, b, c, d] of cells) { link(a, b, 1, FLAT); link(d, c, 1, FLAT); link(a, d, 1, FLAT); link(b, c, 1, FLAT); link(a, c, 0.35, 0.7); link(b, d, 0.35, 0.7); }
	// Over two cells, only so that it doesn't fold like paper.
	const next = new Map(); // the points beside each, by direction
	for (const [a, b, c, d] of cells) for (const [from, to, way] of [[a, b, "x"], [d, c, "x"], [a, d, "y"], [b, c, "y"]]) next.set(`${from}${way}`, to);
	for (const way of ["x", "y"]) nodes.forEach((_, a) => { const b = next.get(`${a}${way}`), c = b === undefined ? b : next.get(`${b}${way}`); if (c !== undefined) link(a, c, 0.08, 0.7); });
	const inner = nodes.filter((one) => one.i > 3 && one.i < ACROSS - 3 && one.j > 2 && one.j < DOWN - 3 && one.i % 2 === 0 && one.j % 2 === 1);
	const beside = height / DOWN;

	const canvas = document.createElement("canvas"), paint = canvas.getContext("2d"), folds = document.createElement("canvas"), shade = folds.getContext("2d");
	let age = 0, lain = 0, box = null, drawnAt = 0;

	// Only the circles that are anywhere near it, as x, y, radius and whether they are under it.
	function near(solids) {
		let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
		for (const { x, y } of nodes) { l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x); b = Math.max(b, y); }
		return solids.flatMap(({ thing, under }) => thing.at.map(([x, y, size]) => [thing.x + x, thing.y + y, size + SKIN, under])).filter(([x, y, size]) => x + size > l - 8 && x - size < r + 8 && y + size > t - 8 && y - size < b + 8);
	}
	function collide(circles, room) {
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
				if (!under) { one.y += Math.min(deep, 6) * 0.05; continue; } // something on top of it only makes a dent
				one.x += (dx / far) * deep; one.y += (dy / far) * deep;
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
			const loose = clamp(1 - lain * 5, 0, 1), held = Math.exp(-(air + (1 - loose) * 11) * elapsed), square = elapsed * elapsed;
			for (const one of nodes) {
				const { x, y, z } = one;
				one.x += (x - one.px) * held + loose * 420 * Math.cos(age * 4.2 + one.j * 0.16) * square;
				one.y += (y - one.py) * held + falls * square;
				one.z += (z - one.pz) * 0.92 + (Math.sin(age * 9 - one.j * 0.55 + one.i * 0.7) * 1700 * loose + Math.sin(one.i * 1.9 + one.j * 1.1) * 260 - z * 14) * square;
				one.px = x; one.py = y; one.pz = z;
			}
			const circles = near(solids);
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
				if (n === 3) collide(circles, room);
			}
			lain = collide(circles, room);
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
				const w = Math.ceil(Math.max(...xs) + PAD - box[0]), h = Math.ceil(Math.max(...ys) + PAD - box[1]);
				Object.assign(canvas, { width: Math.ceil(w * dots), height: Math.ceil(h * dots) });
				Object.assign(folds, { width: Math.ceil(w / SOFT) + 1, height: Math.ceil(h / SOFT) + 1 });
				const pw = picture.width, ph = picture.height;
				const three = [];
				for (const [a, b, c, d] of cells) for (const corners of [[a, b, c], [a, c, d]]) three.push(corners.map((one) => nodes[one]));
				const deep = ([a, b, c]) => a.z + b.z + c.z;
				three.sort((one, other) => deep(one) - deep(other));
				for (const [a, b, c] of three) {
					// A little larger than it is, or there would be gaps between them.
					const mx = (a.x + b.x + c.x) / 3, my = (a.y + b.y + c.y) / 3;
					const wide = (one) => { const dx = one.x - mx, dy = one.y - my, far = Math.hypot(dx, dy) || 1; return [one.x + (dx / far) * 0.9 - box[0], one.y + (dy / far) * 0.9 - box[1]]; };
					const outline = (to) => { to.beginPath(); for (const one of [a, b, c]) to.lineTo(...wide(one)); to.closePath(); };
					const ux = (b.u - a.u) * pw, uy = (b.v - a.v) * ph, vx = (c.u - a.u) * pw, vy = (c.v - a.v) * ph, det = ux * vy - vx * uy;
					if (Math.abs(det) < 1e-6) continue;
					const p = b.x - a.x, q = b.y - a.y, r = c.x - a.x, s = c.y - a.y;
					const m = [(p * vy - r * uy) / det, (q * vy - s * uy) / det, (r * ux - p * vx) / det, (s * ux - q * vx) / det];
					paint.save();
					paint.setTransform(dots, 0, 0, dots, 0, 0);
					outline(paint);
					paint.clip();
					paint.transform(...m, a.x - box[0] - m[0] * a.u * pw - m[2] * a.v * ph, a.y - box[1] - m[1] * a.u * pw - m[3] * a.v * ph);
					paint.drawImage(picture, 0, 0);
					paint.restore();
					// The light comes from above on the left.
					let nx = q * (c.z - a.z) - (b.z - a.z) * s, ny = (b.z - a.z) * r - p * (c.z - a.z), nz = p * s - q * r;
					const size = Math.hypot(nx, ny, nz) || 1, way = nz < 0 ? -1 : 1;
					nx *= way / size; ny *= way / size; nz *= way / size;
					const light = -0.36 * nx - 0.62 * ny + 0.7 * nz - 0.7;
					shade.setTransform(1 / SOFT, 0, 0, 1 / SOFT, 0.5, 0.5);
					shade.globalCompositeOperation = "source-over";
					shade.fillStyle = light < 0 ? `rgba(38, 30, 22, ${Math.min(-light * 0.46, 0.42)})` : `rgba(255, 252, 244, ${Math.min(light * 0.5, 0.35)})`;
					outline(shade);
					shade.fill();
				}
				paint.setTransform(1, 0, 0, 1, 0, 0);
				paint.globalCompositeOperation = "source-atop";
				paint.drawImage(folds, -0.5 * SOFT * dots, -0.5 * SOFT * dots, folds.width * SOFT * dots, folds.height * SOFT * dots);
				paint.globalCompositeOperation = "source-over";
			}
			on.setTransform(1, 0, 0, 1, 0, 0);
			on.globalAlpha = alpha;
			Object.assign(on, { shadowColor: "rgba(0, 0, 0, 0.34)", shadowBlur: 9 * dots, shadowOffsetY: 4 * dots });
			on.drawImage(canvas, box[0] * dots, box[1] * dots);
			Object.assign(on, { shadowColor: "transparent", shadowBlur: 0, shadowOffsetY: 0 });
		},
	};
}
