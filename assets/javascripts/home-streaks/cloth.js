// How clothes hang from the hand. In their middle is a body like all the others have, which the hand draws along (things.js). Around that
// hangs a net of points that follows it, some of them closely and some hardly at all. The clothes (clothes.js) go where this net goes.
const TIMES = 6; // how often everything is put right in a step
const DEEP = 16; // px, to the front and back
const SKIN = 1.5; // px between it and the sides
const OPEN = 0.45; // as much of a cell of the net can always be seen, in parts of it: it doesn't turn over and show its inside

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);

// places: where the points of the clothes are in the picture of how they hang, 0 to 1. cells: how many across and down. flat: how far a fold can be pushed
// together, as seen from the front, in parts of its size. limp: how much it ripples in the air. firm: how closely it follows the body at a place of the picture,
// 0 to 1. middle: where the middle of the body is in there, px. size: how large it is now. pose: where the body is, x and y, and how it is turned, cos and sin.
export function createCloth({ places, width, height, middle, size, cells: [ACROSS, DOWN], flat, limp, firm, pose }) {
	const nodes = [], links = [], known = new Map(), filled = new Set(places.map(([u, v]) => `${clamp(Math.floor(u * ACROSS), 0, ACROSS - 1)},${clamp(Math.floor(v * DOWN), 0, DOWN - 1)}`)), cells = [];
	// Where a point belongs, when the body is there.
	const goal = ({ rx, ry }, { x, y, cos, sin }) => [x + rx * cos - ry * sin, y + rx * sin + ry * cos];
	function node(i, j) {
		const key = `${i},${j}`;
		if (!known.has(key)) {
			const u = i / ACROSS, v = j / DOWN, one = { rx: u * width - middle[0], ry: v * height - middle[1], row: j, across: i, firm: firm(u, v), lit: 0 }, [x, y] = goal(one, pose);
			known.set(key, nodes.push(Object.assign(one, { x, y, z: 0, px: x, py: y, pz: 0 })) - 1);
		}
		return known.get(key);
	}
	for (let j = 0; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) if (filled.has(`${i},${j}`)) cells.push([node(i, j), node(i + 1, j), node(i + 1, j + 1), node(i, j + 1)]);
	const linked = new Set();
	const link = (a, b, pull, least) => {
		const key = a < b ? `${a},${b}` : `${b},${a}`;
		if (a === b || linked.has(key)) return;
		linked.add(key);
		links.push({ a: nodes[a], b: nodes[b], long: Math.hypot(nodes[a].rx - nodes[b].rx, nodes[a].ry - nodes[b].ry), pull, least });
	};
	for (const [a, b, c, d] of cells) { link(a, b, 1, flat); link(d, c, 1, flat); link(a, d, 1, flat); link(b, c, 1, flat); link(a, c, 0.35, flat * 0.92); link(b, d, 0.35, flat * 0.92); }
	// Over two cells, only so that it doesn't fold like paper.
	for (const [key, a] of [...known]) { const [i, j] = key.split(",").map(Number); for (const to of [`${i + 2},${j}`, `${i},${j + 2}`]) if (known.has(to)) link(a, known.get(to), 0.08, flat * 0.92); }
	// Which four of the net each point of the clothes is between, and how near to each
	const hangs = places.flatMap(([u, v]) => {
		const i = clamp(Math.floor(u * ACROSS), 0, ACROSS - 1), j = clamp(Math.floor(v * DOWN), 0, DOWN - 1), p = u * ACROSS - i, q = v * DOWN - j;
		return [[i, j, (1 - p) * (1 - q)], [i + 1, j, p * (1 - q)], [i, j + 1, (1 - p) * q], [i + 1, j + 1, p * q]].map(([a, b, much]) => [nodes[known.get(`${a},${b}`)], much]);
	});
	let age = 0, last = pose;

	return {
		// It looks larger as it comes nearer. x and y: its middle.
		fit(now, x, y) {
			const much = now / size;
			if (Math.abs(much - 1) < 0.002) return;
			size = now;
			for (const one of nodes) Object.assign(one, { rx: one.rx * much, ry: one.ry * much, x: x + (one.x - x) * much, y: y + (one.y - y) * much, px: x + (one.px - x) * much, py: y + (one.py - y) * much });
			for (const one of links) one.long *= much;
		},
		// pose: where the body is now, how it is turned, and its speed. room: how wide the panel is, and where the floor is
		step(elapsed, now, room, falls) {
			age += elapsed;
			last = now;
			const flies = clamp((now.speed - 120) / 500, 0, 1) * limp, held = Math.exp(-5 * elapsed), square = elapsed * elapsed;
			for (const one of nodes) {
				const { x, y, z } = one;
				one.x += (x - one.px) * held;
				one.y += (y - one.py) * held + falls * square;
				one.z += (z - one.pz) * 0.9 + (Math.sin(age * 9 - one.row * 0.55 + one.across * 0.7) * 1700 * flies - z * 14) * square;
				one.px = x; one.py = y; one.pz = z;
			}
			for (let n = 0; n < TIMES; n++) {
				for (const one of nodes) {
					const [x, y] = goal(one, now), part = one.firm / TIMES;
					one.x += (x - one.x) * part; one.y += (y - one.y) * part; one.z -= one.z * part;
				}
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
				for (const cell of cells) {
					const [a, b, c, d] = cell.map((one) => nodes[one]), seen = ((c.x - a.x) * (d.y - b.y) - (c.y - a.y) * (d.x - b.x)) / ((c.rx - a.rx) * (d.ry - b.ry) - (c.ry - a.ry) * (d.rx - b.rx)), part = Math.min(OPEN - seen, 1) * 0.35;
					if (part > 0) for (const one of [a, b, c, d]) { const [x, y] = goal(one, now); one.x += (x - one.x) * part; one.y += (y - one.y) * part; }
				}
			}
			for (const one of nodes) { one.z = clamp(one.z, -DEEP, DEEP); one.x = clamp(one.x, SKIN, room.width - SKIN); one.y = Math.min(one.y, room.foot - SKIN); }
		},
		// Moves the points of the clothes as far as the net has gone from where it belongs: x, y and to the front for each. And its folds get more light, or less.
		sways(at, lit) {
			const ups = new Map(nodes.map((one) => [one, [0, 0, 0]]));
			for (const cell of cells) {
				const [a, b, c, d] = cell.map((one) => nodes[one]), p = c.x - a.x, q = c.y - a.y, e = c.z - a.z, r = d.x - b.x, s = d.y - b.y, f = d.z - b.z, up = [q * f - e * s, e * r - p * f, p * s - q * r];
				for (const one of [a, b, c, d]) up.forEach((much, n) => { ups.get(one)[n] += much; });
			}
			// The light comes from above on the left. What is flat stays as it is.
			for (const one of nodes) { const [x, y, z] = ups.get(one), [gx, gy] = goal(one, last); one.lit = clamp(((-0.36 * x - 0.62 * y + 0.7 * z) / (Math.hypot(x, y, z) || 1) - 0.7) * 1.5, -0.6, 0.7); one.dx = one.x - gx; one.dy = one.y - gy; }
			for (let k = 0; k < lit.length; k++) {
				let [x, y, z, light] = [0, 0, 0, 0];
				for (let n = k * 4; n < k * 4 + 4; n++) { const [one, much] = hangs[n]; x += one.dx * much; y += one.dy * much; z += one.z * much; light += one.lit * much; }
				at[k * 3] += x; at[k * 3 + 1] += y; at[k * 3 + 2] += z; lit[k] *= 1 + light;
			}
		},
	};
}
