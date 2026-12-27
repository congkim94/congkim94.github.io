// The window with nothing in it but the shadow of a maple outside, and of snow when it is
// snowing where the visitor is (home-day.js finds out).
//
// The tree is grown once, in three dimensions. A maple grows in pairs: two shoots leave each
// joint on opposite sides, and the next two are turned a quarter round. The trunk forks low
// into a few rising limbs, under a round crown with most of its leaves at the outside. A leaf
// hangs from a long stalk, five points and all. What falls on the wall is its shadow, so a
// leaf seen flat shows its points, and one seen on edge is a sliver.
//
// The sun is a disc and not a point, so what stands farther from the wall falls softer.
// The window is behind you and the light falls away from you across a flat surface, as on
// a sundial. So shadows point left in the morning, straight up at midday and right in the
// evening, and drift back overnight. They are longest when the light is low, and everything upright, in the window
// or out in the garden, leans by the same amount.
//
// Wind comes in slow gusts. It leans the trunk, sways the limbs, swings the branches, and
// swings and turns the leaves on their stalks, each a little later than the last.
//
// In winter, and whenever it snows, the tree is bare: what is left is the wood, down to the
// pairs of buds on the twigs, and it moves less because there is less for the wind to catch.
//
// When it snows, the same wind carries it. Some flakes fall past. The others each have a
// branch under them: they land on it, and what lies there grows by that much. Snow holds the
// sun back as wood does, so its shadow is as dark, and it shows by its shape: a soft ridge
// along the top of every branch that is not too steep, deeper on the thick ones, on boughs
// bent by the weight. A flake is small and far from the wall, so the sun gets round it and it
// falls paler. When a length of branch holds all it can, the next flake to land sends it off:
// the ridge slips, falls and breaks up, powder hangs behind it, and the bough springs back.

import { clamp } from "./scene.js?v=7";
import { lightAt, today } from "./sun.js?v=1";

const TEXELS = 6; // numbers per leaf, in fours
const ROW = 256; // leaves in one row of the texture
const TALL = 25; // height of the crown, in leaves
const PASSING = 170; // flakes in the air that miss the tree
const FULL = 10; // flakes a branch can hold before they fall off
const BITS = 9; // pieces a length of snow breaks into: four crumbs, and powder
const STOUT = [1.15, 1.8]; // how much thicker boughs and twigs are drawn once no leaves hide them
// Half a maple leaf, from the notch at its stalk round to its tip: across, and along.
const HALF = [
	[0.03, -0.02], [0.18, -0.15], [0.5, -0.14], [0.35, 0.04], [0.28, 0.12],
	[0.58, 0.16], [0.94, 0.45], [0.64, 0.44], [0.57, 0.58], [0.37, 0.44],
	[0.14, 0.35], [0.2, 0.62], [0.35, 0.74], [0.14, 0.8], [0, 1.1],
];
const STEPS = 3 + HALF.length * 2; // points along a leaf: three for the stalk, then once round the edge

// Written once the tree is grown, since it needs to know how many parts there are.
const rays = (all, sites, falls) => `
uniform sampler2D uMap; // the tree
uniform vec2 uRoot, uUp; // css px: the foot of the tree, and where one leaf's length up its stem falls
uniform float uWind, uLeaf; // uLeaf: one leaf's length across, in css px
uniform float uSnow, uBare; // 1 when it snows, and when the tree has no leaves
const float FLAKE = 0.74; // how dark a flake is, before it blurs
const vec2 HALF[${HALF.length}] = vec2[](${HALF.map(([x, y]) => `vec2(${x.toFixed(2)}, ${y.toFixed(2)})`).join(", ")});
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

// How much of what a branch can hold is there after so many flakes, from 0 to 1.
float heap(float flakes) { return 1.0 - exp(-0.32 * flakes); }

// How far a bough hangs under the snow near its end, from 0 to 1. f: seconds from one flake to
// the next, how far along at the start, and how heavy. It swings when that falls.
float burden() {
	float turns = when / f.x + f.y, flakes = mod(floor(turns), ${FULL.toFixed(1)}), gone = fract(turns) * f.x;
	if (flakes < 0.5) return exp(-2.0 * gone) * cos(8.0 * gone);
	return mix(heap(flakes - 1.0), heap(flakes), smoothstep(0.0, 0.5, gone)) / heap(${FULL.toFixed(1)} - 1.0);
}

// Where a spot on the tree has moved to in this wind.
vec2 sway(vec2 p) {
	float wind = uWind * (1.0 - 0.45 * uBare);
	float swing = gust(c.xy, 0.25) * wind;
	if (c.z > -50.0) p = c.xy + spin(swing * (0.06 * sin(when * 2.7 + c.z) + 0.03 * sin(when * 4.9 + c.z * 2.0) - 0.02)) * (p - c.xy);
	if (d.y > -50.0) {
		vec2 pivot = vec2(0.0, d.x);
		float loose = d.z > 1.5 ? 2.2 : 1.0; // the branch that reaches out catches more of it
		p = pivot + spin(gust(pivot, 0.1) * wind * loose * (0.013 * sin(when * 1.9 + d.y) + 0.006 * sin(when * 3.4 + d.y * 2.0) - 0.006)) * (p - pivot);
	}
	p.y -= uSnow * 0.007 * p.x * p.x; // the boughs hang under the snow
	if (f.z > 0.0) p.y -= uSnow * 0.1 * f.z * burden() * abs(p.x);
	float up = max(p.y, 0.0) / ${TALL.toFixed(1)};
	p.x += up * up * wind * gust(vec2(0.0), 0.0) * (0.1 + 0.09 * sin(when * 1.45) + 0.04 * sin(when * 2.6 + 1.0));
	return p;
}

// ---- the snow on this length of wood. e: how deep it can lie, seconds from one flake to the next,
// and how far along it was at the start.
float since, wait; // seconds since the last flake landed, and until the next one does
float lies; // how much lies on it, from 0 to 1
float slid; // how much has just fallen off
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
}

float stout() { return d.w > 1.5 ? ${STOUT[1].toFixed(2)} : ${STOUT[0].toFixed(2)}; }
vec2 treeAt(vec2 g) {
	float s = g.x, v = g.y * 2.0 - 1.0;
	vec2 across = normalize(vec2(-a.w, a.z) + 1e-5);
	if (d.w > 0.5) return a.xy + a.zw * s + across * v * 0.5 * mix(b.x, b.y, s) * mix(1.0, stout(), uBare); // a length of wood
	// A leaf: a.zw is its stalk, e.xy runs along the blade, b.xy across it, b.zw the way it faces.
	int k = int(g.x * ${(STEPS - 1).toFixed(1)} + 0.5) - 3;
	float push = gust(a.xy, 0.4) * uWind;
	vec2 p;
	if (k < 0) {
		s = float(k + 3) * 0.5;
		p = a.zw * s + vec2(0.0, 0.16 * s * (1.0 - s)) + across * v * 0.035;
	} else {
		vec2 q = k < ${HALF.length} ? HALF[k] * vec2(-1.0, 1.0) : HALF[${HALF.length * 2 - 1} - k];
		q *= g.y; // from the end of the stalk out to the edge
		float turn = push * (0.42 * sin(uTime * (1.9 + 0.5 * sin(c.w * 3.0)) + c.w) + 0.16 * sin(uTime * (4.6 + sin(c.w * 5.0)) + c.w * 2.0));
		vec2 wide = b.xy * cos(turn) + b.zw * sin(turn), faces = b.zw * cos(turn) - b.xy * sin(turn);
		// The points droop, and the two halves fold up a little along the middle.
		p = a.zw + e.xy * q.y + wide * q.x + faces * (0.16 * abs(q.x) - 0.3 * dot(q, q));
	}
	// It swings from where the stalk meets the twig.
	p = a.xy + spin(push * (0.1 * sin(uTime * (2.2 + 0.5 * sin(c.w)) + c.w * 3.0) - 0.05)) * p;
	// In winter there is a bud in its place.
	vec2 bud = a.xy + normalize(a.zw + 1e-5) * 0.26 * s + across * v * 0.075 * (1.0 - s);
	return mix(p, bud, uBare);
}

// Snow lies along the top of the wood. Its height follows the place on the bough, so one
// length runs into the next. g.y runs from inside the wood to the top of the snow.
vec2 snowAt(vec2 g, float much) {
	float u = g.x * 2.0 - 1.0, s = g.x * 1.16 - 0.08;
	vec2 on = a.xy + a.zw * s;
	float wood = 0.5 * stout() * mix(b.x, b.y, s);
	float uneven = 1.0 + 0.3 * sin(on.x * 2.1 + d.y * 3.0) + 0.2 * sin(on.x * 5.3 + d.y);
	float deep = much * e.x * uneven * sqrt(max(1.0 - u * u * u * u, 0.0));
	return on + vec2(0.0, mix(-0.4 * wood, wood + deep, g.y));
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
		at = onWall(sway(treeAt(g)));
		vHue = layer(d.z);
	} else if (i < ${all + sites}) { // what lies on it, or has just let go
		read(i - ${all});
		weigh();
		float much = max(lies, slid);
		if (slid > 0.0) {
			when = uTime - since;
			float id = float(i), t = max(since - 0.3 - 0.2 * chance(id, 1.0), 0.0), side = a.x < 0.0 ? -1.0 : 1.0;
			vec2 from = sway(snowAt(vec2(0.5, 0.5), much));
			// It lets go as a slab, and bunches up into a lump on the way.
			vec2 lump = flakeAt(g, id, 0.06 + 1.75 * e.x);
			vec2 p = mix(sway(snowAt(g, much)) - from, lump, smoothstep(0.15, 0.7, since));
			at = onWall(from + p + vec2(0.35 * side, -0.15) * smoothstep(0.0, 0.5, since) + vec2(1.8 * side * (1.0 - exp(-1.2 * t)), 0.0) + drop(t, mix(9.0, 12.0, chance(id, 3.0))));
		} else at = onWall(sway(snowAt(g, much)));
		if (much * e.x > 0.01 && (slid <= 0.0 || since < 6.0)) {
			if (d.z > 1.5) vHue = layer(d.z); // far from the wall it blurs with its branch
			else vPass = 1.0;
		}
	} else if (i < ${all + sites + falls}) { // a flake on its way to a branch, there on time
		float id = float(i - ${all + sites});
		read(i - ${all + sites});
		weigh();
		vec2 to = sway(snowAt(vec2(0.5, 1.0), lies));
		to += vec2(blown(uTime) - blown(uTime + wait), wait * mix(1.9, 2.7, chance(id, 1.0))) + flitting(id) * min(wait * 0.7, 1.0);
		at = onWall(to + flakeAt(g, id, mix(0.22, 0.33, chance(id, 2.0))));
		vHue = vec3(FLAKE * uSnow, 0.0, 0.0);
	} else if (i < ${all + sites + (1 + BITS) * falls}) { // what breaks off as it falls
		int n = i - ${all + sites + falls};
		read(n / ${BITS});
		weigh();
		float id = float(n), piece = float(n % ${BITS});
		bool powder = piece > 3.5;
		float t = since - 0.3 - (powder ? 0.7 : 0.35) * chance(id, 1.0);
		if (slid > 0.0 && t > 0.0 && t < 6.0) {
			when = uTime - since;
			vec2 from = sway(snowAt(vec2(chance(id, 2.0), 0.2 + 0.7 * chance(id, 3.0)), slid));
			from.x += (1.6 * (a.x < 0.0 ? -1.0 : 1.0) + (chance(id, 4.0) - 0.5) * (powder ? 3.4 : 2.6)) * (1.0 - exp(-1.5 * t));
			if (powder) from += drop(min(t, 0.7), 11.0) * chance(id, 7.0); // some of it is shed on the way down
			at = onWall(from + drop(t, powder ? mix(1.6, 3.4, chance(id, 5.0)) : mix(5.5, 9.5, chance(id, 5.0)))
				+ flakeAt(g, id, powder ? 0.18 : mix(0.24, 0.46, chance(id, 6.0))));
			vHue = vec3(uSnow * (powder ? 0.5 * smoothstep(3.6, 0.8, t) : 0.9), 0.0, 0.0);
		}
	} else { // a flake that misses the tree. It leaves at one edge and comes back at the other.
		float id = float(i - ${all + sites + (1 + BITS) * falls}) + 0.5;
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
	// Lengths of snow that touch run together, and round off where they meet.
	through *= 1.0 - SNOW * smoothstep(0.18, 0.66, texture(uHalo, uv).b);
	// Leaf on leaf is no darker than leaf, nor is snow on wood.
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
	let seed = 211; // the best looking of a dozen
	const chance = (low = 0, high = 1) => {
		seed = (seed * 16807) % 2147483647;
		return low + ((high - low) * seed) / 2147483647;
	};
	const anyway = () => unit([chance(-1, 1), chance(-1, 1), chance(-1, 1)]);
	const parts = [];
	const shoots = []; // the shoot each length of wood belongs to
	const STILL = -99; // no pivot of its own
	let count = 0;

	// Which way to a side of a direction, turned any amount about it.
	function beside(way, about) {
		const u = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), w = cross(way, u);
		return add([u[0] * Math.cos(about), u[1] * Math.cos(about), u[2] * Math.cos(about)], w, Math.sin(about));
	}

	// Sixteen numbers for each part, then four more. A leaf keeps the way its blade runs there,
	// and wood the snow it can hold.
	function leaf(at, out, size, layer, twig, bough) {
		const stalk = size * chance(0.5, 0.95);
		const along = unit(add(add(out, [0, -1, 0], chance(0.35, 1.1)), anyway(), 0.3)); // it hangs, tip down and out
		const faces = unit(add(anyway(), [0, 0.35, 1.1])); // and turns its face to the light, more or less
		const wide = unit(cross(faces, along)), n = cross(along, wide);
		parts.push([at[0], at[1], out[0] * stalk, out[1] * stalk, wide[0] * size, wide[1] * size, n[0] * size, n[1] * size, twig[0], twig[1], twig[2], chance(0, 6.28), bough[0], bough[1], layer, 0, along[0] * size, along[1] * size, 0, 0]);
		shoots.push(-1);
	}
	function wood(a, b, thick, thin, layer, twig, bough, kind, shoot) {
		parts.push([a[0], a[1], (b[0] - a[0]) * 1.04, (b[1] - a[1]) * 1.04, thick, thin, 0, 0, twig[0], twig[1], twig[2], 0, bough[0], bough[1], layer, kind]);
		shoots.push(shoot);
	}
	const pair = (way, about, wide) => [0, Math.PI].map((side) => unit(add(way, beside(way, about + side), wide)));

	// A limb (1) carries branches (2), which carry twigs (3), which carry the leaves.
	function shoot(root, way, long, thick, level, layerOf, bough, twig = [0, 0, STILL], size = 1) {
		const id = count++;
		const pivot = level === 2 ? [root[0], root[1], chance(0, 6.28)] : twig;
		const steps = Math.max(2, Math.round(long / (level === 3 ? 0.8 : 1.3)));
		let at = root, about = chance(0, 6.28);
		for (let i = 0; i < steps; i++) {
			const t = (i + 1) / steps;
			way = unit(add(add(way, anyway(), 0.15), [0, 1, 0], level === 3 ? 0.02 : 0.1));
			const next = add(at, way, long / steps);
			const layer = layerOf(next[2]);
			wood(at, next, thick * (1 - (0.6 * i) / steps), thick * (1 - 0.6 * t), layer, pivot, bough, level === 3 ? 2 : 1, id);
			at = next;
			about += Math.PI / 2 + chance(-0.3, 0.3);
			if (level === 3) {
				if (t < 1) continue;
				// Most twigs are left bare, or the crown would be a solid wall with no leaf to be seen.
				if (chance() < 0.3) for (const out of pair(way, about, 1.4)) leaf(at, out, size * chance(1.1, 1.6), layer, pivot, bough);
				else if (chance() < 0.28) leaf(at, way, size * chance(1.2, 1.7), layer, pivot, bough);
				continue;
			}
			const last = t === 1;
			if (!last && (t < 0.24 || (level === 1 && i % 2 === 0))) continue;
			for (const out of pair(way, about, last ? 0.55 : chance(0.75, 1.05))) {
				if (!last && chance() < 0.18) continue; // one of the pair is often lost
				if (level === 1) shoot(at, out, clamp(long * 0.52 * (1.15 - 0.75 * t), 2, 7) * chance(0.8, 1.15), thick * (1 - 0.6 * t) * 0.72, 2, layerOf, bough, pivot, size);
				else shoot(at, out, chance(0.9, 2.1), 0.075, 3, layerOf, bough, pivot, size);
			}
			if (last && level === 2) shoot(at, way, chance(1, 1.8), 0.075, 3, layerOf, bough, pivot, size);
		}
	}

	// The trunk, never quite straight, and the limbs it forks into.
	const trunk = [];
	for (let y = -7; y <= 1; y++) trunk.push([Math.sin(y * 0.3 + 0.4) * 0.35, y, 0]);
	for (let i = 0; i < trunk.length - 1; i++) wood(trunk[i], trunk[i + 1], 1.15 - 0.05 * i, 1.1 - 0.05 * i, 1, [0, 0, STILL], [0, STILL], 1, -1);
	const depth = (z) => (z > 1.6 ? 1 : 0);
	for (const [y, x, up, z, long, thick] of [
		[1, -0.42, 1, 0.12, 16.5, 0.52], [1, 0.4, 1, -0.2, 16, 0.5], [0, 0.95, 0.75, 0.25, 12.5, 0.4],
		[-1, -1, 0.72, -0.15, 12.5, 0.4], [1, 0.02, 1, 0.5, 11, 0.36],
	]) shoot(trunk[y + 7], unit([x, up, z]), long, thick, 1, depth, [y, chance(0, 6.28)]);
	// A branch on the right reaches out toward the sun, far enough from the wall to blur.
	shoot([6.5, -3, 9], unit([0.45, 1, 0]), 8.5, 0.24, 2, () => 2, [-3, chance(0, 6.28)], undefined, 1.15);

	// Snow lies on wood that is not too steep: a ridge on the boughs, a line on the twigs. It
	// falls off a bough three lengths at a time, and off a twig all at once.
	const lengths = new Map(); // what falls together
	const isWood = (part) => part[15] > 0;
	const deep = new Map();
	const met = new Map(); // how many lengths of each shoot so far
	const boughOf = (part) => `${part[12]},${part[13]}`;
	parts.forEach((part, i) => {
		if (!isWood(part) || part[13] === STILL) return;
		const thick = part[15] === 1;
		const flat = Math.abs(part[2]) / (Math.hypot(part[2], part[3]) || 1);
		const n = met.get(shoots[i]) || 0;
		met.set(shoots[i], n + 1);
		if (flat < 0.3) return;
		deep.set(i, (thick ? 0.2 + 0.6 * part[4] : 0.17) * (0.35 + 0.75 * flat));
		const key = `${shoots[i]} ${thick ? Math.floor(n / 3) : 0}`;
		if (!lengths.has(key)) lengths.set(key, { thick, all: [], bough: boughOf(part) });
		lengths.get(key).all.push(i);
	});
	// The boughs let go one after another, so some snow is always about to fall. The first go
	// soon after the page opens, from where there is the most open wall to fall across.
	const clear = ({ all }) => {
		const [x, y] = parts[all[all.length - 1]];
		const lands = x + (x < 0 ? -1.4 : 1.4); // it drifts out as it goes, see drop()
		let inTheWay = 0;
		for (const part of parts) if (isWood(part) && part[1] < y && part[1] > y - 9 && Math.abs(part[0] - lands) < 1.6) inTheWay += part[14] > 1 ? 3 : 1;
		return all.length * 6 - inTheWay - (y < 7 || y > 18 || Math.abs(x) > 7 || parts[all[0]][14] > 1 ? 200 : 0);
	};
	const ridges = [...lengths.values()].filter(({ thick }) => thick).sort((one, other) => clear(other) - clear(one));
	ridges.forEach((_, n) => {
		const next = n % 2 ? ridges[ridges.length - 1 - (n >> 1)] : ridges[n >> 1];
		next.beat = [chance(28, 33), FULL * (1 - (n + 0.5) / ridges.length)];
	});
	const beat = new Map();
	const outer = new Map(); // the length nearest the end of each bough weighs on it most
	for (const length of lengths.values()) {
		length.beat ||= [chance(48, 80), chance(0, FULL)];
		for (const i of length.all) beat.set(i, length.beat);
		if (length.thick) outer.set(length.bough, length.beat);
	}
	const laden = parts.map((part, i) => {
		const end = outer.get(boughOf(part));
		return [
			...part,
			...(deep.has(i) ? [deep.get(i), ...beat.get(i), 0] : isWood(part) ? [0, 60, 0, 0] : []),
			...(end ? [...end, 0.9, 0] : [1, 0, 0, 0]),
		];
	});
	// The boughs' snow comes first, then the twigs', so what follows can be left out of each
	// step it has no part in.
	const rank = (part) => (isWood(part) && part[16] ? part[15] - 1 : 2);
	laden.sort((one, other) => rank(one) - rank(other));
	return { all: laden, sites: laden.filter((part) => rank(part) < 2).length, falls: laden.filter((part) => rank(part) < 1).length };
}
const { all: TREE, sites: SITES, falls: FALLS } = grow();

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
	rays: rays(TREE.length, SITES, FALLS), land, glass, map,
	grid: [STEPS - 1, 1],
	// The tree. When it snows, also the snow on it, the flakes landing, what breaks off as it
	// falls, and the flakes passing.
	copies: ({ snow }) => (snow < 0.004 ? TREE.length : TREE.length + SITES + FALLS * (1 + BITS) + PASSING),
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
	soft: ({ round, reach, snow }) => [round * 0.095 * reach, round * (0.23 + 0.06 * snow) * reach, round * (0.5 + 0.15 * snow) * reach, round * 0.16 * reach],
	trace({ size, round, aim, home, reach, look, snow, bare }) {
		const slope = aim[0] / aim[1]; // across for each step up, the same for all that stands upright
		// It stands behind the window, so its shadow starts farther back and crosses the
		// window's as the light moves.
		const foot = -1.5 * round;
		const root = home[0] + size.width * 0.03 + (foot - home[1] + BEHIND * round) * slope;
		return { uRoot: [root, foot], uUp: [slope * round * reach, round * reach], uLeaf: round, uWind: look.wind, uSnow: snow, uBare: bare };
	},
	paint: ({ half, snow }) => ({ uSunlit: 0, uThick: [0.94, 0.94, 0.84], uBars: [half * -0.52, half * -0.52], uSill: half * 0.62, uEdge: 1.8 + 0.9 * snow }),
};
