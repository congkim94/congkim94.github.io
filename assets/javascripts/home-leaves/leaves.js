// The window with nothing in it but the shadow of a tree outside, and of snow when it is
// snowing where the visitor is (home-day.js finds out).
//
// The tree stands outside a window in the wall at the side, and its light rakes along this one
// (see WALL in scene.js). So the same leaf is small and crisp beside the window, and large
// and soft where the light ends. In the morning the window is on the left, in the evening it
// is on the right, and the light swings across around midday and in the middle of the night.
//
// The tree is grown once, in three dimensions: a few slender stems that rise from one foot,
// lean and fork. Its side shoots leave by turns, one to the left and the next to the right,
// and hang a little at their ends. Small pointed leaves crowd toward the ends of the twigs and
// leave the stems bare, so there is light between them. A leaf seen flat is an oval, and one
// seen on edge a sliver.
//
// Wind comes in slow gusts. It leans the tree, sways the limbs, swings the
// branches and turns the leaves, each a little later than the last.
//
// In winter, and whenever it snows, the tree is bare: what is left is the wood, down to the
// buds on the twigs, and it moves less because there is less for the wind to catch.
//
// When it snows, the same wind carries it. Some flakes fall past. The others each have a
// branch under them: they land on it, and what lies there grows by that much. Snow holds the
// sun back as wood does, so its shadow is as dark, and it shows by its shape: a soft ridge
// along the top of every branch that is not too steep, deeper on the thick ones, on boughs
// bent by the weight. A flake is small and far from the wall, so the sun gets round it and it
// falls paler. When a length of branch holds all it can, the next flake to land sends it off:
// the ridge slips, falls and breaks up, powder hangs behind it, and the bough springs back.

import { clamp } from "./scene.js?v=8";
import { lightAt, today } from "./sun.js?v=1";

const TEXELS = 6; // numbers per leaf, in fours
const ROW = 256; // leaves in one row of the texture
const TALL = 26; // the highest leaf
const TRUNK = 3; // how far to the right of the middle its foot stands
const PASSING = 170; // flakes in the air that miss the tree
const FULL = 10; // flakes a branch can hold before they fall off
const BITS = 9; // pieces a length of snow breaks into: four crumbs, and powder
const STOUT = [1, 1.35]; // how much thicker boughs and twigs are drawn once no leaves hide them
const LOOSE = 100; // lengths of snow, at most, that flakes are seen to land on and that break up as they fall

// Written once the tree is grown, since it needs to know how many parts there are.
const rays = (all, sites, falls) => `
uniform sampler2D uMap; // the tree
uniform float uFoot; // how far the foot of the light is below its middle, in css px
uniform float uWind, uLeaf; // uLeaf: one leaf's length across, in css px, halfway along the wall
uniform float uSnow, uBare; // 1 when it snows, and when the tree has no leaves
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
		vec2 pivot = vec2(${TRUNK.toFixed(1)}, d.x); // the foot of its stem
		float loose = d.z > 1.5 ? 2.2 : 1.0; // the branch that reaches out catches more of it
		p = pivot + spin(gust(pivot, 0.1) * wind * loose * (0.013 * sin(when * 1.9 + d.y) + 0.006 * sin(when * 3.4 + d.y * 2.0) - 0.006)) * (p - pivot);
	}
	float out_ = ${TRUNK.toFixed(1)} - p.x;
	p.y -= uSnow * 0.005 * out_ * out_; // the stems bend under the snow
	if (f.z > 0.0) p.y -= uSnow * 0.06 * f.z * burden() * abs(out_);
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
	// A leaf: a.zw along it, b.xy across it, b.zw the way it faces, as the wind turns it.
	float push = gust(a.xy, 0.4) * uWind;
	float turn = push * (0.4 * sin(uTime * (2.3 + 0.6 * sin(c.w * 3.0)) + c.w) + 0.2 * sin(uTime * (5.0 + sin(c.w * 5.0)) + c.w * 2.0));
	vec2 wide = b.xy * cos(turn) + b.zw * sin(turn), faces = b.zw * cos(turn) - b.xy * sin(turn);
	// One half starts a little farther down the stalk than the other, as an elm's does.
	float blade = clamp((s - (v < 0.0 ? 0.05 : 0.14)) / 0.86, 0.0, 1.0);
	float half_ = max(1.75 * pow(blade, 0.62) * pow(1.0 - blade, 0.95), 0.04 * step(s, 0.2));
	vec2 p = a.xy + a.zw * s + wide * v * half_ + faces * 0.25 * s * s;
	// In winter there is a bud in its place.
	vec2 bud = a.xy + normalize(a.zw + 1e-5) * 0.16 * s + across * v * 0.05 * (1.0 - s);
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

vec2 onWall(vec2 p) { return toWall(p * uLeaf - vec2(0.0, uFoot)); }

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
			vec2 lump = flakeAt(g, id, 0.1 + 1.9 * e.x);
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
		vec2 room = vec2(1.15 * uPanel.x, 2.0 * uFoot) / uLeaf; // no more than the light can show
		vec2 p = vec2(chance(id, 4.0) * room.x + blown(uTime), chance(id, 1.0) * room.y - uTime * mix(1.9, 2.9, chance(id, 2.0)));
		p = mod(p, room) - vec2(0.5 * room.x, 2.0) + flitting(id);
		at = onWall(p + flakeAt(g, id, far < 0.8 ? mix(0.2, 0.35, chance(id, 8.0)) : 0.5));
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
const float SNOW = 1.0; // and the snow on the tree
void find(vec2 at) {}
float shadowAt(vec2 at) {
	vec2 uv = at / uPanel;
	// Beside the window the shadows are crisper than the blurred copy can hold.
	vec4 crisp = texture(uLight, uv), soft = texture(uHalo, uv);
	vec4 tree = mix(crisp, soft, smoothstep(0.08, 0.3, far_(at)));
	vec3 held = tree.rgb * uThick;
	float through = (1.0 - held.x) * (1.0 - held.y) * (1.0 - held.z) * (1.0 - SNOW * tree.a);
	return 1.0 - through;
}
float touch(vec2 at) { return 1e4; }
vec3 glaze(vec3 c, vec2 at) { return c; }`;

// ---- growing the tree. One unit is one leaf; x across, y up, z toward the sun.
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

function grow() {
	let seed = 58; // the best looking of a dozen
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

	function leaf(at, way, long, layer, twig, bough) {
		const faces = unit(add(anyway(), [0, 0.3, 0.9])); // leaves turn their faces to the light, more or less
		const wide = unit(cross(faces, way)), n = cross(way, wide);
		const w = long * chance(0.36, 0.44);
		parts.push([at[0], at[1], way[0] * long, way[1] * long, wide[0] * w, wide[1] * w, n[0] * w, n[1] * w, twig[0], twig[1], twig[2], chance(0, 6.28), bough[0], bough[1], layer, 0]);
		shoots.push(-1);
	}
	function wood(a, b, thick, thin, layer, twig, bough, kind, shoot) {
		parts.push([a[0], a[1], (b[0] - a[0]) * 1.04, (b[1] - a[1]) * 1.04, thick, thin, 0, 0, twig[0], twig[1], twig[2], 0, bough[0], bough[1], layer, kind]);
		shoots.push(shoot);
	}

	// Stems (1) carry branches (2), and those carry twigs (3), which carry the leaves.
	const LENGTH = [0, 1.25, 0.9, 0.5]; // of one straight piece
	const WOBBLE = [0, 0.13, 0.17, 0.15];
	const HANG = [0, 0.02, 0.09, 0.14]; // how much the end is drawn down by its own weight
	const TAPER = [0, 0.66, 0.6, 0.45];
	// lush: the share of a branch's twigs that are in leaf. It differs from one branch to the
	// next, so the leaves stand in clumps and the light comes through between them.
	function shoot(root, way, long, thick, order, bough, layer, twig = [0, 0, STILL], lush = chance(0.4, 1)) {
		const id = count++;
		const pivot = order === 2 ? [root[0], root[1], chance(0, 6.28)] : twig;
		const steps = Math.max(2, Math.round(long / LENGTH[order]));
		// Its side shoots lie in one plane, like the bones of a fish.
		const inLeaf = order === 3 && chance() < lush;
		const across = unit(add(cross(way, [0, 0, 1]), anyway(), 0.45));
		let at = root, side = chance() < 0.5 ? -1 : 1;
		for (let i = 0; i < steps; i++) {
			const t = (i + 1) / steps;
			way = unit(add(add(way, anyway(), WOBBLE[order]), [0, -1, 0], HANG[order] * t));
			if (order === 3) way = unit(add(way, across, side * 0.14)); // a twig goes zigzag from bud to bud
			const next = add(at, way, long / steps);
			const width = thick * (1 - TAPER[order] * t);
			wood(at, next, thick * (1 - (TAPER[order] * i) / steps), width, layer, pivot, bough, order === 3 ? 2 : 1, id);
			at = next;
			side = -side;
			const aside = (much) => unit(add(add(way, across, side * much), anyway(), 0.25));
			if (order === 3) inLeaf && t > 0.3 && leaf(at, aside(0.85), chance(0.66, 1.06), layer, pivot, bough);
			else if (order === 2) shoot(at, aside(0.8), chance(1.1, 2.3), 0.07, 3, bough, layer, pivot, lush);
			else if (t > 0.2 && t < 1) shoot(at, aside(0.8), chance(2.4, 4.6) * (1.15 - 0.4 * t), clamp(width * 0.5, 0.11, 0.24), 2, bough, layer);
		}
		if (order === 3) inLeaf && leaf(at, way, chance(0.85, 1.2), layer, pivot, bough);
		else if (order === 2) shoot(at, way, chance(1.2, 2.4), 0.07, 3, bough, layer, pivot, lush);
		else for (const turn of [-1, 1]) shoot(at, unit(add(way, across, turn * 0.4)), chance(3, 5), 0.14, 2, bough, layer);
	}
	// The stems: where each stands, which way it leans, how long, how thick, and how far from
	// the window. 0 is near, 1 farther, 2 far. Each forks once on its way up.
	const FOOT = -5;
	for (const [x, lean, long, thick, layer] of [
		[2.6, -0.32, 14, 0.62, 0], [3.8, 0.06, 13.5, 0.56, 0], [1, -0.8, 13, 0.46, 0], [-2.4, -0.42, 12, 0.4, 0],
		[4.8, 0.62, 9.5, 0.44, 0], [-5.4, 0.12, 13, 0.36, 1], [0.4, 0.12, 14, 0.34, 1],
	]) {
		const bough = [FOOT, chance(0, 6.28)];
		let at = [x, FOOT, 0], way = unit([lean, 1, 0]);
		const id = count++;
		const bend = chance(0, 6.28);
		for (let i = 0; i < 5; i++) {
			way = unit(add(way, [Math.sin(bend + i * 0.9) * 0.16, 0, 0]));
			const next = add(at, way, 1.4);
			wood(at, next, thick * (1 - 0.04 * i), thick * (0.96 - 0.04 * i), layer, [0, 0, STILL], bough, 1, id);
			at = next;
		}
		for (const turn of [-1, 1]) shoot(at, unit(add(way, [turn * chance(0.22, 0.42), 0, 0])), long * (turn === (lean < 0 ? -1 : 1) ? 1 : 0.8), thick * 0.74, 1, bough, layer);
	}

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
		deep.set(i, (thick ? 0.2 + 0.42 * part[4] : 0.12) * (0.35 + 0.75 * flat));
		const key = `${shoots[i]} ${thick ? Math.floor(n / 3) : 0}`;
		if (!lengths.has(key)) lengths.set(key, { thick, all: [], bough: boughOf(part) });
		lengths.get(key).all.push(i);
	});
	// The boughs let go one after another, so some snow is always about to fall. The first go
	// soon after the page opens: the heaviest, with the most open wall to fall across.
	const clear = ({ all }) => {
		const [x, y] = parts[all[all.length - 1]];
		if (y < 6 || y > 15 || Math.abs(x) > 5 || parts[all[0]][14] > 1) return -1e3; // out of the light
		const lands = x + (x < 0 ? -1.4 : 1.4); // it drifts out as it goes, see drop()
		let inTheWay = 0; // only a limb hides what falls behind it
		for (const part of parts) if (isWood(part) && part[4] > 0.2 && part[1] < y && part[1] > y - 9 && Math.abs(part[0] - lands) < 1.6) inTheWay++;
		const heavy = all.reduce((sum, i) => sum + deep.get(i), 0);
		return heavy * 20 - inTheWay;
	};
	const ridges = [...lengths.values()].filter(({ thick }) => thick).map((ridge) => ({ ridge, open: clear(ridge) })).sort((one, other) => other.open - one.open).map(({ ridge }) => ridge);
	const loose = new Set();
	let shown = 0;
	for (const { all } of ridges) if ((shown += all.length) <= LOOSE) all.forEach((i) => loose.add(i));
	const first = ridges.filter(({ all }) => loose.has(all[0]));
	first.forEach((_, n) => {
		const next = n % 2 ? first[first.length - 1 - (n >> 1)] : first[n >> 1];
		next.beat = [chance(28, 33), FULL * (1 - (n + 0.5) / first.length)];
	});
	const beat = new Map();
	const outer = new Map(); // the length nearest the end of each bough weighs on it most
	for (const length of lengths.values()) {
		length.beat ||= [chance(110, 190), chance(1, FULL)]; // none of it is in the air at the start
		for (const i of length.all) beat.set(i, length.beat);
		if (length.thick) outer.set(length.bough, length.beat);
	}
	const laden = parts.map((part, i) => {
		const end = outer.get(boughOf(part));
		return [
			...part,
			...(deep.has(i) ? [deep.get(i), ...beat.get(i), loose.has(i) ? 1 : 0] : [0, 60, 0, 0]),
			...(end ? [...end, 0.9, 0] : [1, 0, 0, 0]),
		];
	});
	// The loose snow comes first, then the rest of it, so what follows can be left out of each
	// step it has no part in.
	const rank = (part) => (part[19] ? 0 : part[16] ? 1 : 2);
	laden.sort((one, other) => rank(one) - rank(other));
	return { all: laden, sites: laden.filter((part) => rank(part) < 2).length, falls: laden.filter((part) => rank(part) < 1).length };
}
const { all: TREE, sites: SITES, falls: FALLS } = grow();

// ---- the light
const RAD = Math.PI / 180;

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
	look: { strength: 1, rainbow: 1, softness: 1, window: 1, shadow: 1, size: 1, cloth: 0.35, wind: 1 },
	common: ["softness", "window", "shadow", "cloth"],
	dials: { size: ["tree size", 0.6, 2], wind: ["wind", 0, 3] },
	rays: rays(TREE.length, SITES, FALLS), land, glass, map,
	grid: [8, 1],
	// The tree. When it snows, also the snow on it, the flakes landing, what breaks off as it
	// falls, and the flakes passing.
	copies: ({ snow }) => (snow < 0.004 ? TREE.length : TREE.length + SITES + FALLS * (1 + BITS) + PASSING),
	empty: true, // nothing to pick up
	stretch: 0.2,
	// lean: the side the light comes from. A real sun would stand square to the window for
	// hours around midday, with nothing to see but a plain bright shape, so the light keeps to
	// one side or the other and swings across quickly between them.
	sky(minutes) {
		const { side, height, highest } = lightAt(minutes, today());
		return { lean: clamp((-1.25 * side) / (Math.abs(side) + 0.16), -1, 1), low: 1 - Math.max(Math.sin(height * RAD), 0) / Math.sin(highest * RAD) };
	},
	turn: 0,
	// The unit the tree is grown in, in css px, halfway along the wall.
	round: (width, text) => clamp(Math.min(text * 0.0397, width * 0.056), 11, 26),
	home: (width, text) => [width * 0.5, text * 0.6],
	half: ({ width, text }) => Math.min(width * 0.44, Math.max(text * 0.5, 190)),
	// How far each distance is spread at the far side of the light, in css px, and the snow.
	soft: ({ round, snow }) => [round * 0.3, round * 0.42, round * 0.7, round * 0.26].map((radius) => radius * (1 + 0.2 * snow)),
	trace: ({ round, look, snow, bare, foot }) => ({ uFoot: foot, uLeaf: round, uWind: look.wind, uSnow: snow, uBare: bare }),
	paint: ({ snow }) => ({ uSunlit: 0, uThick: [1, 1, 0.9], uEdge: 1 + 0.4 * snow }),
};
