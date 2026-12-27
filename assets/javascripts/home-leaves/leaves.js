// The window with nothing in it but the shadow of a tree outside, and of snow when it is
// snowing where the visitor is (home-day.js finds out).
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
//
// When it snows, the same wind carries it. Some flakes fall past. The others each have a leaf or a
// branch under them: they land on it, and what lies there grows by that much. A lump
// of snow holds the sun back as a leaf does, so its shadow is as dark, and it shows by its
// shape: smooth and round along the top of the leaves, one lump running into the next, with
// the gaps between them filled and the boughs bent. A flake is small and far from the wall,
// so the sun gets round it and it falls paler. When a leaf holds all it can, the next flake to land sends it off: the lump slips, falls and breaks up,
// powder hangs behind it, and the bough it weighed down springs back.

import { clamp } from "./scene.js?v=6";
import { lightAt, today } from "./sun.js?v=1";

const TEXELS = 6; // numbers per leaf, in fours
const ROW = 256; // leaves in one row of the texture
const TALL = 25; // height of the crown, in leaves
const PASSING = 170; // flakes in the air that miss the tree
const FULL = 10; // flakes a leaf can hold before they fall off
const BITS = 9; // pieces a lump breaks into: four crumbs, and powder

// Written once the tree is grown, since it needs to know how many parts there are.
const rays = (all, sites) => `
uniform sampler2D uMap; // the tree
uniform vec2 uRoot, uUp; // css px: the foot of the tree, and where one leaf's length up its stem falls
uniform float uWind, uLeaf, uSnow; // uLeaf: one leaf's length across, in css px; uSnow: 0 when it is clear, 1 when it snows
const float FLAKE = 0.74; // how dark a flake is, before it blurs
vec4 a, b, c, d, e, f; // the part being drawn, see grow()
void read(int i) {
	ivec2 at = ivec2((i % ${ROW}) * ${TEXELS}, i / ${ROW});
	a = texelFetch(uMap, at, 0);
	b = texelFetch(uMap, at + ivec2(1, 0), 0);
	c = texelFetch(uMap, at + ivec2(2, 0), 0);
	d = texelFetch(uMap, at + ivec2(3, 0), 0);
	e = texelFetch(uMap, at + ivec2(4, 0), 0);
	f = texelFetch(uMap, at + ivec2(5, 0), 0);
}
mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float chance(float i, float n) { return fract(sin(i * 12.9898 + n * 78.233) * 43758.5453); }
vec3 layer(float z) { return z < 0.5 ? vec3(1, 0, 0) : z < 1.5 ? vec3(0, 1, 0) : vec3(0, 0, 1); }

// The moment the tree is drawn at: now, or for a lump in the air, when it let go.
float when;

// A gust as it passes this spot. Between gusts the air is nearly still.
float gust(vec2 at, float late) {
	float t = when - late - at.x * 0.045 - at.y * 0.02;
	return clamp(0.5 + 0.28 * sin(t * 0.47) + 0.2 * sin(t * 0.79 + 1.9) + 0.12 * sin(t * 1.31 + 0.6), 0.08, 1.1);
}
// How far those gusts have carried a flake by now, in leaves.
float blown(float t) {
	return 0.95 * uWind * (0.5 * t - 0.596 * cos(t * 0.47) - 0.253 * cos(t * 0.79 + 1.9) - 0.092 * cos(t * 1.31 + 0.6));
}

// How much of what a leaf can hold is there after so many flakes, from 0 to 1.
float heap(float flakes) { return 1.0 - exp(-0.32 * flakes); }

// How far a bough hangs under its heaviest lump, from 0 to 1. f: seconds from one flake to
// the next, how far along at the start, and how heavy. It swings when the lump falls.
float burden() {
	float turns = when / f.x + f.y, flakes = mod(floor(turns), ${FULL.toFixed(1)}), gone = fract(turns) * f.x;
	if (flakes < 0.5) return exp(-2.0 * gone) * cos(8.0 * gone);
	return mix(heap(flakes - 1.0), heap(flakes), smoothstep(0.0, 0.5, gone)) / heap(${FULL.toFixed(1)} - 1.0);
}

// Where a spot on the tree has moved to in this wind.
vec2 sway(vec2 p) {
	float swing = gust(c.xy, 0.25) * uWind;
	if (c.z > -50.0) p = c.xy + spin(swing * (0.06 * sin(when * 2.7 + c.z) + 0.03 * sin(when * 4.9 + c.z * 2.0) - 0.02)) * (p - c.xy);
	if (d.y > -50.0) {
		vec2 pivot = vec2(0.0, d.x);
		float loose = d.z > 1.5 ? 2.2 : 1.0; // the branch that reaches out catches more of it
		p = pivot + spin(gust(pivot, 0.1) * uWind * loose * (0.013 * sin(when * 1.9 + d.y) + 0.006 * sin(when * 3.4 + d.y * 2.0) - 0.006)) * (p - pivot);
	}
	p.y -= uSnow * 0.007 * p.x * p.x; // the boughs hang under the snow
	if (f.z > 0.0) p.y -= uSnow * 0.1 * f.z * burden() * abs(p.x);
	float up = max(p.y, 0.0) / ${TALL.toFixed(1)};
	p.x += up * up * uWind * gust(vec2(0.0), 0.0) * (0.1 + 0.09 * sin(when * 1.45) + 0.04 * sin(when * 2.6 + 1.0));
	return p;
}

// ---- the snow on this part. e: how well it holds snow, seconds from one flake to the next,
// how far along it was at the start, and how it is shaped.
float since, wait; // seconds since the last flake landed, and until the next one does
float lies; // how much lies on it, from 0 to 1
float slid; // how much has just fallen off
float grip; // how much it holds the leaf down
void weigh() {
	float turns = uTime / e.y + e.z;
	float flakes = mod(floor(turns), ${FULL.toFixed(1)});
	since = fract(turns) * e.y;
	wait = e.y - since;
	lies = flakes < 0.5 ? 0.0 : mix(heap(flakes - 1.0), heap(flakes), smoothstep(0.0, 0.5, since));
	slid = flakes < 0.5 ? heap(${FULL.toFixed(1)} - 1.0) : 0.0;
	lies *= uSnow;
	slid *= uSnow;
	if (e.x <= 0.0) lies = slid = 0.0;
	grip = max(lies, slid * exp(-3.0 * since)) * e.x;
}

// The leaf's width and the way it faces, as the wind turns it. Snow holds it down.
void flutter(out vec2 wide, out vec2 faces) {
	float push = gust(a.xy, 0.4) * uWind * (1.0 - 0.55 * grip);
	float turn = push * (0.36 * sin(when * (2.3 + 0.6 * sin(c.w * 3.0)) + c.w) + 0.2 * sin(when * (5.0 + sin(c.w * 5.0)) + c.w * 2.0));
	wide = b.xy * cos(turn) + b.zw * sin(turn);
	faces = b.zw * cos(turn) - b.xy * sin(turn);
}

vec2 treeAt(vec2 g) {
	float s = g.x, v = g.y * 2.0 - 1.0;
	if (d.w < 0.5) { // a leaf: a.zw along it, b.xy across it, b.zw the way it faces
		vec2 wide, faces;
		flutter(wide, faces);
		float blade = clamp((s - 0.12) / 0.88, 0.0, 1.0);
		float half_ = max(1.2 * pow(blade, 0.56) * pow(1.0 - blade, 0.84), 0.035 * step(s, 0.2));
		// It arches along its length, and folds a little along its middle.
		return a.xy + a.zw * s + wide * v * half_ + faces * (0.3 * s * s + 0.2 * abs(v) * half_);
	}
	vec2 across = normalize(vec2(-a.w, a.z) + 1e-5); // a length of wood
	return a.xy + a.zw * s + across * v * 0.5 * mix(b.x, b.y, s);
}

// Snow gathers in a mound on the upper edge of what holds it: flat below, round on top, and
// no two alike. g.y runs from under the mound to the top of it.
vec2 snowAt(vec2 g, float much) {
	float u = g.x * 2.0 - 1.0;
	vec2 on = a.xy + a.zw * 0.5, along = a.zw;
	if (d.w < 0.5) {
		vec2 wide, faces;
		flutter(wide, faces);
		vec2 long_ = a.zw * 0.44, over = wide * 0.44;
		float half_ = max(length(vec2(long_.x, over.x)), 0.05);
		along = vec2(half_ * half_, long_.x * long_.y + over.x * over.y);
		on = a.xy + a.zw * 0.56 + faces * 0.12 + vec2(0.0, 0.7 * abs(long_.x * over.y - long_.y * over.x) / half_);
	}
	// It lies flatter than the leaf, and hangs over the sides.
	float tilt = clamp(along.y / (abs(along.x) + 0.05) * sign(along.x + 1e-5), -0.7, 0.7) * 0.4;
	float big = (0.24 + 0.76 * e.x) * (1.0 + 0.22 * sin(e.w * 7.0)); // half its width
	float half_ = big * mix(0.34, 1.0, much), deep = (0.14 + 0.56 * big) * much;
	float round_ = sqrt(max(1.0 - u * u, 0.0));
	float top = round_ * (1.0 + 0.26 * sin(u * 2.6 + e.w) + 0.12 * sin(u * 6.0 + e.w * 2.0));
	float below = round_ * (0.16 + 0.1 * sin(u * 5.0 + e.w * 3.0));
	return on + vec2(u * half_, u * half_ * tilt + deep * mix(-below, top, g.y));
}

// A flake is a few crystals caught together. It turns as it falls.
vec2 flakeAt(vec2 g, float i, float big) {
	float u = g.x * 2.0 - 1.0, v = g.y * 2.0 - 1.0;
	vec2 p = vec2(u, v * sqrt(max(1.0 - u * u, 0.0)) * (0.72 + 0.28 * sin(uTime * (0.8 + chance(i, 5.0)) + i)));
	return spin(i + uTime * (chance(i, 6.0) - 0.5) * 1.6) * p * big;
}
vec2 flitting(float i) { return vec2(0.34 * sin(uTime * (0.7 + 0.6 * chance(i, 7.0)) + i), 0.0); }

// Falling, from rest up to the most speed the air allows, in leaves a second. The lighter it
// is, the more the wind takes it.
vec2 drop(float t, float most) {
	float k = 9.0 / most;
	return vec2((blown(uTime) - blown(uTime - t)) * min(2.4 / most, 1.0), -most * (t - (1.0 - exp(-k * t)) / k));
}

vec2 onWall(vec2 p) { return uRoot + uUp * p.y + vec2(uLeaf, 0.0) * p.x; }

void main() {
	vec2 g = gridAt(), at = vec2(-1e3);
	int i = gl_InstanceID;
	vHue = vec3(0.0);
	vPass = 0.0;
	when = uTime;
	if (i < ${all}) {
		read(i);
		weigh();
		at = onWall(sway(treeAt(g)));
		vHue = layer(d.z);
	} else if (i < ${all + sites}) { // what lies on it, or the lump that has just let go
		read(i - ${all});
		weigh();
		float much = max(lies, slid);
		if (slid > 0.0) {
			when = uTime - since;
			grip = slid * e.x;
			float t = max(since - 0.35, 0.0), side = a.x < 0.0 ? -1.0 : 1.0;
			vec2 from = sway(snowAt(vec2(0.5, 0.5), much));
			vec2 p = spin(side * 0.9 * min(t, 1.5)) * (sway(snowAt(g, much)) - from) * mix(1.0, 0.72, smoothstep(0.3, 1.8, t));
			at = onWall(from + p + vec2(0.45 * side, -0.2) * smoothstep(0.0, 0.6, since) + vec2(2.6 * side * (1.0 - exp(-1.2 * t)), 0.0) + drop(t, 11.0));
		} else at = onWall(sway(snowAt(g, much)));
		if (much * e.x > 0.02 && (slid <= 0.0 || since < 6.0)) {
			if (d.z > 1.5) vHue = layer(d.z); // far from the wall it blurs with its leaves
			else vPass = 1.0;
		}
	} else if (i < ${all + 2 * sites}) { // a flake on its way to a leaf, there on time
		float id = float(i - ${all + sites});
		read(i - ${all + sites});
		weigh();
		vec2 to = sway(snowAt(vec2(0.5, 1.0), lies));
		to += vec2(blown(uTime) - blown(uTime + wait), wait * mix(1.9, 2.7, chance(id, 1.0))) + flitting(id) * min(wait * 0.7, 1.0);
		at = onWall(to + flakeAt(g, id, mix(0.22, 0.33, chance(id, 2.0))));
		vHue = vec3(FLAKE * uSnow, 0.0, 0.0);
	} else if (i < ${all + (2 + BITS) * sites}) { // what breaks off a lump as it falls
		int n = i - ${all + 2 * sites};
		read(n / ${BITS});
		weigh();
		float id = float(n), piece = float(n % ${BITS});
		bool powder = piece > 3.5;
		float t = since - 0.3 - (powder ? 0.7 : 0.35) * chance(id, 1.0);
		if (slid > 0.0 && t > 0.0 && t < 6.0) {
			when = uTime - since;
			grip = slid * e.x;
			vec2 from = sway(snowAt(vec2(chance(id, 2.0), 0.2 + 0.7 * chance(id, 3.0)), slid));
			from.x += (2.2 * (a.x < 0.0 ? -1.0 : 1.0) + (chance(id, 4.0) - 0.5) * (powder ? 3.6 : 3.0)) * (1.0 - exp(-1.5 * t));
			if (powder) from += drop(min(t, 0.7), 11.0) * chance(id, 7.0); // some of it is shed on the way down
			at = onWall(from + drop(t, powder ? mix(1.6, 3.4, chance(id, 5.0)) : mix(5.5, 9.5, chance(id, 5.0)))
				+ flakeAt(g, id, (powder ? 0.17 : mix(0.24, 0.44, chance(id, 6.0))) * (0.6 + 0.5 * e.x)));
			vHue = vec3(uSnow * (powder ? 0.5 * smoothstep(3.6, 0.8, t) : 0.9), 0.0, 0.0);
		}
	} else { // a flake that misses the tree. It leaves at one edge and comes back at the other.
		float id = float(i - ${all + (2 + BITS) * sites}) + 0.5;
		float far = chance(id, 3.0);
		vec2 room = uPanel + 80.0;
		at.y = mod(chance(id, 1.0) * room.y - uTime * mix(1.9, 2.9, chance(id, 2.0)) * uUp.y, room.y) - 40.0;
		at.x = chance(id, 4.0) * room.x + at.y * uUp.x / uUp.y + (blown(uTime) + flitting(id).x) * uLeaf;
		at.x = mod(at.x, room.x) - 40.0;
		at += flakeAt(g, id, far < 0.8 ? mix(0.2, 0.35, chance(id, 8.0)) : 0.52) * uLeaf;
		vHue = layer(far < 0.45 ? 0.0 : far < 0.8 ? 1.0 : 2.0) * FLAKE * uSnow;
	}
	gl_Position = onPanel(at);
	vRay = at;
}`;

const land = `#version 300 es
precision highp float;
flat in vec3 vHue;
in float vPass; // here, how much of it is snow lying on the tree
out vec4 color;
void main() { color = vec4(vHue, vPass); }`;

const glass = `
uniform vec3 uThick; // how much sun each distance holds back
const float SNOW = 0.92; // and the snow on the tree
void find(vec2 at) {}
float shadowAt(vec2 at) {
	vec2 uv = at / uPanel;
	vec3 tree = vec3(texture(uLight, uv).r, texture(uHalo, uv).rg) * uThick;
	float through = (1.0 - tree.x) * (1.0 - tree.y) * (1.0 - tree.z);
	// Lumps that touch run together, and round off where they meet.
	through *= 1.0 - SNOW * smoothstep(0.24, 0.66, texture(uHalo, uv).b);
	// Leaf on leaf is no darker than leaf, nor is snow on leaf.
	float shade = min(1.0 - through, 0.94);
	// Behind the words it is only a hint.
	return shade * mix(1.0, 0.3, smoothstep(uText - 40.0, uText + 60.0, at.y));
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
	const middles = []; // of each part, to see what is above it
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
		middles.push(add(at, way, long * 0.55));
	}
	function wood(a, b, thick, thin, layer, twig, bough) {
		parts.push([a[0], a[1], (b[0] - a[0]) * 1.04, (b[1] - a[1]) * 1.04, thick, thin, 0, 0, twig[0], twig[1], twig[2], 0, bough[0], bough[1], layer, 1]);
		middles.push(add(a, add(b, a, -1), 0.5));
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

	// Snow stays on what lies fairly flat and has open sky above it. The deeper inside the
	// crown, the less gets through.
	const columns = new Map();
	const column = ([x, , z]) => `${Math.round(x / 0.8)},${Math.round(z / 0.8)}`;
	for (const spot of middles) columns.set(column(spot), [...(columns.get(column(spot)) || []), spot[1]]);
	const open = parts.map((part, i) => {
		const flat = part[15] ? Math.abs(part[2]) / Math.hypot(part[2], part[3]) : Math.hypot(part[2], part[4]);
		const above = columns.get(column(middles[i])).filter((y) => y > middles[i][1] + 0.6).length;
		return clamp((flat - 0.35) * 2.2, 0, 1) * 0.75 ** above * chance(0.6, 1) + (middles[i][1] > TALL - 8 ? 0.2 : 0);
	});
	// It lies no wider than what holds it up: little on a lone twig, most where leaves crowd.
	const holds = open.map((share, i) => {
		if (share < 0.16) return 0;
		const [x, y] = middles[i];
		let under = 0;
		for (const spot of middles) if (spot[1] < y + 0.3 && spot[1] > y - 1.1 && Math.abs(spot[0] - x) < 0.9) under++;
		return Math.min(share * clamp(under / 12, 0.3, 1.1), 1);
	});
	// It gathers in mounds, on the best places first, close enough to touch.
	const layerAt = (i) => parts[i][14];
	const mounds = new Set();
	const order = [...parts.keys()].sort((one, other) => holds[other] - holds[one]);
	for (const i of order) {
		if (holds[i] < 0.12) break;
		const [x, y] = middles[i];
		if (![...mounds].some((k) => layerAt(k) === layerAt(i) && Math.abs(middles[k][0] - x) < 0.85 && Math.abs(middles[k][1] - y) < 0.7)) mounds.add(i);
	}
	// They let go one after another, a big one every other time, so some snow is always
	// about to fall. The first go soon after the page opens, from high up and on the left,
	// where there is open wall to fall across.
	const shape = new Map([...mounds].map((i) => [i, chance(0, 6.28)]));
	const big = (i) => (0.24 + 0.76 * holds[i]) * (1 + 0.22 * Math.sin(shape.get(i) * 7)); // as in snowAt()
	const clear = (i) => big(i) + 0.1 * clamp(-middles[i][0], -3, 5) + 0.04 * middles[i][1];
	const byShow = [...mounds].sort((one, other) => clear(other) - clear(one));
	const beat = new Map();
	byShow.forEach((_, n) => {
		const i = n % 2 ? byShow[byShow.length - 1 - (n >> 1)] : byShow[n >> 1];
		beat.set(i, [chance(48, 64), FULL * (1 - (n + 1) / (byShow.length + 1))]);
	});
	// Every part of a bough knows its heaviest lump, to hang under it and spring back.
	const boughOf = (part) => `${part[12]},${part[13]}`;
	const heaviest = new Map();
	for (const i of byShow) if (parts[i][13] !== STILL && !heaviest.has(boughOf(parts[i]))) heaviest.set(boughOf(parts[i]), i);
	const laden = parts.map((part, i) => {
		const lump = heaviest.get(boughOf(part));
		return [
			...part,
			...(mounds.has(i) ? [holds[i], ...beat.get(i), shape.get(i)] : [0, 60, 0, 0]),
			...(lump === undefined ? [1, 0, 0, 0] : [...beat.get(lump), big(lump), 0]),
		];
	});
	// What holds snow comes first, so the rest can be left out when the snow is drawn.
	return laden.sort((one, other) => other[16] - one[16]);
}
const TREE = grow();
const SITES = TREE.filter((part) => part[16] > 0).length;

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
	rays: rays(TREE.length, SITES), land, glass, map,
	grid: [8, 2],
	// The tree. When it snows, also the snow on it, the flakes landing, what breaks off as it
	// falls, and the flakes passing.
	copies: ({ snow }) => (snow < 0.004 ? TREE.length : TREE.length + SITES * (2 + BITS) + PASSING),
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
	// Through snow cloud the light comes from more of the sky, and all but the nearest blurs more.
	soft: ({ round, reach, snow }) => [round * 0.115 * reach, round * (0.23 + 0.06 * snow) * reach, round * (0.5 + 0.15 * snow) * reach, round * 0.42 * reach],
	trace({ size, round, aim, home, reach, look, snow }) {
		const slope = aim[0] / aim[1]; // across for each step up, the same for all that stands upright
		// It stands behind the window, so its shadow starts farther back and crosses the
		// window's as the light moves.
		const foot = -1.5 * round;
		const root = home[0] + size.width * 0.03 + (foot - home[1] + BEHIND * round) * slope;
		return { uRoot: [root, foot], uUp: [slope * round * reach, round * reach], uLeaf: round, uWind: look.wind, uSnow: snow };
	},
	paint: ({ half, snow }) => ({ uSunlit: 0, uThick: [0.94, 0.94, 0.84], uBars: [half * -0.52, half * -0.52], uSill: half * 0.62, uEdge: 1.8 + 0.9 * snow }),
};
