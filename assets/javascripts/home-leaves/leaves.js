// The window with nothing in it but the shadow of a tree outside.
//
// The tree is grown once, in three dimensions: a stem, boughs around it, twigs along
// them, and leaves that face every way. What falls on the wall is its shadow, so a leaf
// seen flat is an oval, one seen on edge is a sliver, and where hundreds overlap they
// make one pale shape with a ragged edge and small holes.
//
// The sun is a disc and not a point, so what stands farther from the wall falls softer.
// The window is behind you and the light falls away from you across a flat surface, as on
// a sundial. So shadows point left in the morning, straight up at midday and right in the
// evening, and drift back overnight. They are longest when the light is low, and everything upright, in the window
// or out in the garden, leans by the same amount.
//
// Wind comes in slow gusts. It leans the stem, sways the boughs, swings the twigs and
// turns the leaves, each a little later than the last.

import { clamp } from "./scene.js?v=1";
import { lightAt, today } from "./sun.js?v=1";

const TEXELS = 4; // numbers per leaf, in fours
const ROW = 256; // leaves in one row of the texture
const TALL = 25; // height of the crown, in leaves

const rays = `
uniform sampler2D uMap; // the tree
uniform vec2 uRoot, uUp; // css px: the foot of the tree, and where one leaf's length up its stem falls
uniform float uWind, uLeaf; // uLeaf: one leaf's length across, in css px
vec4 part(int i) { return texelFetch(uMap, ivec2((gl_InstanceID % ${ROW}) * ${TEXELS} + i, gl_InstanceID / ${ROW}), 0); }
mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// A gust as it passes this spot. Between gusts the air is nearly still.
float gust(vec2 at, float late) {
	float t = uTime - late - at.x * 0.045 - at.y * 0.02;
	return clamp(0.5 + 0.28 * sin(t * 0.47) + 0.2 * sin(t * 0.79 + 1.9) + 0.12 * sin(t * 1.31 + 0.6), 0.08, 1.1);
}

void main() {
	vec4 a = part(0), b = part(1), c = part(2), d = part(3);
	vec2 g = gridAt();
	float s = g.x, v = g.y * 2.0 - 1.0;
	vec2 p;
	if (d.w < 0.5) { // a leaf: a.zw along it, b.xy across it, b.zw the way it faces
		float push = gust(a.xy, 0.4) * uWind;
		float turn = push * (0.36 * sin(uTime * (2.3 + 0.6 * sin(c.w * 3.0)) + c.w) + 0.2 * sin(uTime * (5.0 + sin(c.w * 5.0)) + c.w * 2.0));
		vec2 wide = b.xy * cos(turn) + b.zw * sin(turn), faces = b.zw * cos(turn) - b.xy * sin(turn);
		float blade = clamp((s - 0.12) / 0.88, 0.0, 1.0);
		float half_ = max(1.2 * pow(blade, 0.56) * pow(1.0 - blade, 0.84), 0.035 * step(s, 0.2));
		// It arches along its length, and folds a little along its middle.
		p = a.xy + a.zw * s + wide * v * half_ + faces * (0.3 * s * s + 0.2 * abs(v) * half_);
	} else { // a length of wood
		vec2 across = normalize(vec2(-a.w, a.z) + 1e-5);
		p = a.xy + a.zw * s + across * v * 0.5 * mix(b.x, b.y, s);
	}
	float swing = gust(c.xy, 0.25) * uWind;
	if (c.z > -50.0) p = c.xy + spin(swing * (0.06 * sin(uTime * 2.7 + c.z) + 0.03 * sin(uTime * 4.9 + c.z * 2.0) - 0.02)) * (p - c.xy);
	if (d.y > -50.0) {
		vec2 pivot = vec2(0.0, d.x);
		float loose = d.z > 1.5 ? 2.2 : 1.0; // the branch that reaches out catches more of it
		p = pivot + spin(gust(pivot, 0.1) * uWind * loose * (0.013 * sin(uTime * 1.9 + d.y) + 0.006 * sin(uTime * 3.4 + d.y * 2.0) - 0.006)) * (p - pivot);
	}
	float up = max(p.y, 0.0) / ${TALL.toFixed(1)};
	p.x += up * up * uWind * gust(vec2(0.0), 0.0) * (0.1 + 0.09 * sin(uTime * 1.45) + 0.04 * sin(uTime * 2.6 + 1.0));

	vec2 at = uRoot + uUp * p.y + vec2(uLeaf, 0.0) * p.x;
	gl_Position = onPanel(at);
	vHue = d.z < 0.5 ? vec3(1, 0, 0) : d.z < 1.5 ? vec3(0, 1, 0) : vec3(0, 0, 1);
	vRay = at;
	vPass = 1.0;
}`;

const land = `#version 300 es
precision highp float;
flat in vec3 vHue;
out vec4 color;
void main() { color = vec4(vHue, 1.0); }`;

const glass = `
uniform vec3 uThick; // how much sun each distance holds back
void find(vec2 at) {}
float shadowAt(vec2 at) {
	vec2 uv = at / uPanel;
	vec3 tree = vec3(texture(uLight, uv).r, texture(uHalo, uv).rg) * uThick;
	float through = (1.0 - tree.x) * (1.0 - tree.y) * (1.0 - tree.z);
	// Leaf on leaf is no darker than leaf. Behind the words it is only a hint.
	return min(1.0 - through, 0.94) * mix(1.0, 0.3, smoothstep(uText - 40.0, uText + 60.0, at.y));
}
float touch(vec2 at) { return 1e4; }
vec3 glaze(vec3 c, vec2 at) { return c; }`;

// ---- growing the tree. One unit is one leaf; x across, y up, z toward the sun.
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

function grow() {
	let seed = 101; // the best looking of a dozen
	const chance = (low = 0, high = 1) => {
		seed = (seed * 16807) % 2147483647;
		return low + ((high - low) * seed) / 2147483647;
	};
	const anyway = () => unit([chance(-1, 1), chance(-1, 1), chance(-1, 1)]);
	const parts = [];
	const STILL = -99; // no pivot of its own

	// Which way to a side of a direction, turned any amount about it.
	function beside(way, about) {
		const u = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), w = cross(way, u);
		return add([u[0] * Math.cos(about), u[1] * Math.cos(about), u[2] * Math.cos(about)], w, Math.sin(about));
	}

	function leaf(at, way, long, layer, twig, bough) {
		const faces = unit(add(anyway(), [0, 0.25, 0.75])); // leaves turn their faces to the light, more or less
		const wide = unit(cross(faces, way)), n = cross(way, wide);
		const w = long * chance(0.44, 0.58);
		parts.push([at[0], at[1], way[0] * long, way[1] * long, wide[0] * w, wide[1] * w, n[0] * w, n[1] * w, twig[0], twig[1], twig[2], chance(0, 6.28), bough[0], bough[1], layer, 0]);
	}
	function wood(a, b, thick, thin, layer, twig, bough) {
		parts.push([a[0], a[1], (b[0] - a[0]) * 1.04, (b[1] - a[1]) * 1.04, thick, thin, 0, 0, twig[0], twig[1], twig[2], 0, bough[0], bough[1], layer, 1]);
	}

	function twig(root, way, count, size, layer, bough) {
		const pivot = [root[0], root[1], chance(0, 6.28)];
		let at = root, about = chance(0, 6.28);
		for (let i = 0; i < count; i++) {
			way = unit(add(add(way, anyway(), 0.2), [0, 1, 0], 0.05));
			const next = add(at, way, size * chance(0.3, 0.5));
			wood(at, next, 0.05, 0.04, layer, pivot, bough);
			at = next;
			about += 2.4 + chance(-0.4, 0.4);
			const out = unit(add(way, beside(way, about), chance(0.7, 1.5)));
			leaf(at, unit(add(out, [0, -1, 0], chance(-0.15, 0.35))), size * chance(0.72, 1.15), layer, pivot, bough);
		}
		leaf(at, unit(add(way, anyway(), 0.25)), size * chance(0.85, 1.2), layer, pivot, bough);
	}

	// A bough climbs as it goes out, with twigs all round it that shorten to its tip.
	function bough(root, way, long, size, layerOf, climbs = 0.06) {
		const pivot = [root[1], chance(0, 6.28)];
		const steps = Math.max(3, Math.round(long / 1.1));
		let at = root, about = chance(0, 6.28);
		for (let i = 0; i < steps; i++) {
			const t = (i + 1) / steps;
			way = unit(add(add(way, anyway(), 0.13), [0, 1, 0], climbs));
			const next = add(at, way, long / steps);
			const layer = layerOf(next[2]);
			wood(at, next, 0.13 * (1 - t) + 0.06, 0.12 * (1 - t) + 0.05, layer, [0, 0, STILL], pivot);
			at = next;
			if (t < 0.16) continue;
			for (let k = 0; k < 2; k++) {
				about += 2.4 + chance(-0.5, 0.5);
				if (chance() < 0.26) continue; // a gap, or the crown would be a solid wall
				const out = unit(add(add(way, beside(way, about), chance(0.7, 1.25)), [0, 1, 0], 0.25));
				twig(at, out, Math.round(chance(1.8, 4.4) * (1.1 - 0.3 * t)), size, layer, pivot);
			}
		}
		twig(at, way, 5, size, layerOf(at[2]), pivot);
	}

	// The stem, never quite straight, forking low like a garden tree.
	const stem = [[0, -6, 0]];
	for (let y = -5; y <= TALL - 5; y++) stem.push([Math.sin(y * 0.16 + 0.6) * 0.9 + Math.sin(y * 0.41) * 0.25, y, Math.sin(y * 0.2) * 0.8]);
	for (let i = 0; i < stem.length - 1; i++) {
		const t = i / stem.length;
		wood(stem[i], stem[i + 1], 0.3 * (1 - t) + 0.08, 0.29 * (1 - t) + 0.07, 1, [0, 0, STILL], [0, STILL]);
	}
	const depth = (z) => (z > 2.2 ? 1 : 0);
	let about = 0.4;
	for (let i = 0; i < 38; i++) {
		const t = (i / 37) ** 1.12, y = -5 + (TALL - 2) * t; // closer together toward the foot
		about += 2.4 + chance(-0.35, 0.35);
		// Wide at the foot, drawn in to a tip, and no two alike.
		const long = (13.5 * (1 - t) ** 1.3 + 0.7) * chance(0.72, 1.15);
		const root = stem[Math.min(stem.length - 1, Math.round(y + 6))];
		bough(root, unit([Math.cos(about), 0.45 + 0.8 * t, Math.sin(about) * 0.6]), long, 1, depth);
	}
	twig(stem[stem.length - 1], [0.1, 1, 0], 5, 1, 0, [TALL - 6, 1]);
	// A branch on the right reaches out toward the sun, far enough from the wall to blur.
	for (const [x, y, dx, dy, long] of [[2.2, 1.5, 1.0, 1, 10.5], [4.5, -1, 0.9, 1, 7]]) {
		bough([x, y, 9], unit([dx, dy, 0]), long, 1.22, () => 2, 0.0);
	}
	return parts;
}
const TREE = grow();

// ---- the light
const RAD = Math.PI / 180;
const LEAN = 35; // degrees, the most a shadow leans
const BEHIND = 3; // how far beyond the window the tree stands, in leaves

function map(gl) {
	const rows = Math.ceil(TREE.length / ROW);
	const numbers = new Float32Array(ROW * rows * TEXELS * 4);
	numbers.set(TREE.flat());
	const texture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, ROW * TEXELS, rows, 0, gl.RGBA, gl.FLOAT, numbers);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	return texture;
}

export const leaves = {
	label: "Leaves",
	look: { strength: 1, rainbow: 1, softness: 1, window: 1, shadow: 1, size: 1, cloth: 1, wind: 1 },
	common: ["softness", "window", "shadow", "cloth"],
	dials: { size: ["tree size", 0.6, 2], wind: ["wind", 0, 3] },
	rays, land, glass, map,
	grid: [8, 2],
	copies: TREE.length,
	empty: true, // nothing to pick up
	stretch: 0.2,
	// A real sun would lay the shadows flat by evening and take the tree off the panel, so
	// every angle is scaled down to fit LEAN. It still follows the sun's own path.
	sky(minutes) {
		const { side, height, highest } = lightAt(minutes, today());
		return { lean: LEAN * RAD * side, low: 1 - Math.max(Math.sin(height * RAD), 0) / Math.sin(highest * RAD) };
	},
	turn: 0,
	// The length of one leaf, in css px.
	round: (width, text) => clamp(Math.min(width * 0.049, text * 0.044), 13, 26),
	home: (width, text) => [width * 0.5, text * 0.6],
	half: ({ width, text }) => Math.min(width * 0.44, Math.max(text * 0.5, 190)),
	// How soft each distance falls, in css px: the near side of the crown, its far side,
	// and the tree behind.
	soft: ({ round, reach }) => [round * 0.115 * reach, round * 0.23 * reach, round * 0.5 * reach],
	trace({ size, round, aim, home, reach, look }) {
		const slope = aim[0] / aim[1]; // across for each step up, the same for all that stands upright
		// It stands behind the window, so its shadow starts farther back and crosses the
		// window's as the light moves.
		const foot = -1.5 * round;
		const root = home[0] + size.width * 0.03 + (foot - home[1] + BEHIND * round) * slope;
		return { uRoot: [root, foot], uUp: [slope * round * reach, round * reach], uLeaf: round, uWind: look.wind };
	},
	paint: ({ half }) => ({ uSunlit: 0, uThick: [0.94, 0.94, 0.84], uBars: [half * -0.52, half * -0.52], uSill: half * 0.62, uEdge: 1.8 }),
};
