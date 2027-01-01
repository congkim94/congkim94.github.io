// The soft outside of a thing. In the middle of it is a body like all the others have, which falls, lies and is
// pushed (things.js). Around that hangs a net of points that follows it, some of them closely and some hardly at
// all, and gives way to whatever it touches. The picture is drawn on the net, with light on its folds.
import { drape } from "./drape.js?v=2";

const TIMES = 6; // how often everything is put right in a step
const DEEP = 16; // px, to the front and back
const SKIN = 1.5; // px between it and what it touches
const PAD = 4; // px around it
const CRUSHED = 0.58; // when it hits the floor each point of it stays at least this high above that, in parts of where it belongs

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);

// cells: how many across and down. flat: how far a fold can be pushed together, as seen from the front, in parts of
// its size. limp: how much it ripples in the air. firm: how closely it follows the body at a point of the picture,
// 0 to 1. seams: where the picture is cut from below, so that two parts hang on their own. Each goes from a point of
// the picture down to its lower edge, in parts of its width and height: [x at the top, x at the bottom, y of the top].
// middle: where the middle of the body is in the picture, px. size: how large it is now.
export function createCloth({ picture, width, height, middle, flip, size, cells: [ACROSS, DOWN], flat, limp, firm, seams, pose }) {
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
	// Where a point belongs, when the body is there.
	const goal = ({ rx, ry }, { x, y, cos, sin }) => [x + rx * cos - ry * sin, y + rx * sin + ry * cos];
	// Below the top of a seam the points on it are there twice, once for each side.
	function node(i, j, part) {
		const v = j / DOWN, cut = seams && ((i === 2 && v > left[2] + 0.02 && part === 1) || (i === ACROSS - 2 && v > right[2] + 0.02 && part === 2)), key = `${i},${j},${cut}`;
		if (!known.has(key)) {
			const u = column(i, v), one = { u, v, rx: (u * width - middle[0]) * (flip ? -1 : 1), ry: v * height - middle[1], row: j, across: i, firm: firm(u, v) }, [x, y] = goal(one, pose);
			known.set(key, nodes.push(Object.assign(one, { x, y, z: 0, px: x, py: y, pz: 0 })) - 1);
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
		links.push({ a: nodes[a], b: nodes[b], long: Math.hypot(nodes[a].rx - nodes[b].rx, nodes[a].ry - nodes[b].ry), pull, least });
	};
	for (const [a, b, c, d] of cells) { link(a, b, 1, flat); link(d, c, 1, flat); link(a, d, 1, flat); link(b, c, 1, flat); link(a, c, 0.35, flat * 0.92); link(b, d, 0.35, flat * 0.92); }
	// Over two cells, only so that it doesn't fold like paper.
	const next = new Map(); // the points beside each, by direction
	for (const [a, b, c, d] of cells) for (const [from, to, way] of [[a, b, "x"], [d, c, "x"], [a, d, "y"], [b, c, "y"]]) next.set(`${from}${way}`, to);
	for (const way of ["x", "y"]) nodes.forEach((_, a) => { const b = next.get(`${a}${way}`), c = b === undefined ? b : next.get(`${b}${way}`); if (c !== undefined) link(a, c, 0.08, flat * 0.92); });

	const canvas = document.createElement("canvas");
	let age = 0, stirs = 1, box = null, drawnAt = 0;

	function collide(circles, room, pose) {
		for (const one of nodes) {
			const { x, y } = one, lowest = room.height - SKIN - Math.max(room.height - goal(one, pose)[1], 0) * CRUSHED;
			let hit = false;
			one.x = clamp(one.x, SKIN, room.width - SKIN);
			if (one.y > lowest) { one.y = lowest; hit = true; }
			if (one.x > room.ledge.left && one.y > room.ledge.top) {
				if (one.x - room.ledge.left < one.y - room.ledge.top) one.x = room.ledge.left; else one.y = room.ledge.top;
				hit = true;
			}
			for (const [cx, cy, r] of circles) {
				const dx = one.x - cx, dy = one.y - cy, square = dx * dx + dy * dy;
				if (square >= r * r) continue;
				const far = Math.sqrt(square) || 1e-6, deep = Math.min(r - far, 6); // not all at once, or it would jump
				one.x += (dx / far) * deep; one.y += (dy / far) * deep;
				hit = true;
			}
			if (hit) { // it holds on to what it touches
				one.px += (x - one.px) * 0.6;
				one.py += (y - one.py) * 0.6;
			}
		}
	}

	return {
		// It looks larger as it comes nearer. x and y: its middle.
		fit(now, x, y) {
			const much = now / size;
			if (Math.abs(much - 1) < 0.002) return;
			size = now;
			for (const one of nodes) Object.assign(one, { rx: one.rx * much, ry: one.ry * much, x: x + (one.x - x) * much, y: y + (one.y - y) * much, px: x + (one.px - x) * much, py: y + (one.py - y) * much });
			for (const one of links) one.long *= much;
		},
		// It is where its body is, except for how something holds it together there. gather: where a point goes then, x, y and z.
		hold(pose, gather) {
			for (const one of nodes) {
				const [x, y, z] = gather(...goal(one, pose));
				Object.assign(one, { px: one.x, py: one.y, pz: one.z, x, y, z });
			}
		},
		// pose: where the body is, and how it is turned. others: the circles of everything else that is near
		step(elapsed, pose, others, room, falls) {
			age += elapsed;
			const flies = clamp((pose.speed - 120) / 500, 0, 1) * limp, held = Math.exp(-5 * elapsed), square = elapsed * elapsed;
			let gone = 0;
			for (const one of nodes) {
				const { x, y, z } = one;
				gone += Math.abs(x - one.px) + Math.abs(y - one.py);
				one.x += (x - one.px) * held;
				one.y += (y - one.py) * held + falls * square;
				one.z += (z - one.pz) * 0.9 + (Math.sin(age * 9 - one.row * 0.55 + one.across * 0.7) * 1700 * flies - z * 14) * square;
				one.px = x; one.py = y; one.pz = z;
			}
			stirs = gone / nodes.length;
			const circles = others.map(([x, y, r]) => [x, y, r + SKIN]);
			for (let n = 0; n < TIMES; n++) {
				for (const one of nodes) {
					const [x, y] = goal(one, pose), part = one.firm / TIMES;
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
				if (n === 2 || n === TIMES - 1) collide(circles, room, pose);
			}
			for (const one of nodes) one.z = clamp(one.z, -DEEP, DEEP);
		},
		isAt: (x, y, near) => cells.some((cell) => { const xs = cell.map((one) => nodes[one].x), ys = cell.map((one) => nodes[one].y); return x > Math.min(...xs) - near && x < Math.max(...xs) + near && y > Math.min(...ys) - near && y < Math.max(...ys) + near; }),
		isCalm: () => stirs < 0.07,
		// How far it is behind its body, px, as the air holds it up.
		trails(pose) {
			let [dx, dy] = [0, 0];
			for (const one of nodes) { const [x, y] = goal(one, pose); dx += one.x - x; dy += one.y - y; }
			return [dx / nodes.length, dy / nodes.length];
		},
		top: () => Math.min(...nodes.map((one) => one.y)),
		// flat: how high it looks when it lies on the floor, which is at foot. bend: how far a point there has gone besides, px, see lies.js.
		// at: where the panel begins on this canvas, px.
		draw(on, dots, alpha, isNew, flat = 1, foot = 0, bend = null, at = [0, 0]) {
			if (isNew || bend || !box || drawnAt !== dots) {
				drawnAt = dots;
				const all = !bend ? nodes : nodes.map((one) => { const [dx, dy] = bend(one.x, foot - (foot - one.y) * flat); return { ...one, x: one.x + dx, y: one.y + dy / flat }; });
				const xs = all.map((one) => one.x), ys = all.map((one) => one.y);
				box = [Math.floor(Math.min(...xs) - PAD), Math.floor(Math.min(...ys) - PAD)];
				Object.assign(canvas, { width: Math.ceil((Math.max(...xs) + PAD - box[0]) * dots), height: Math.ceil((Math.max(...ys) + PAD - box[1]) * dots) });
				drape({ nodes: all, cells, picture, onto: canvas, left: box[0], top: box[1], dots });
			}
			on.setTransform(1, 0, 0, flat, at[0] * dots, (foot * (1 - flat) + at[1]) * dots);
			on.globalAlpha = alpha;
			Object.assign(on, { shadowColor: "rgba(0, 0, 0, 0.34)", shadowBlur: 9 * dots, shadowOffsetY: 4 * dots });
			on.drawImage(canvas, box[0] * dots, box[1] * dots);
			Object.assign(on, { shadowColor: "transparent", shadowBlur: 0, shadowOffsetY: 0 });
		},
	};
}
