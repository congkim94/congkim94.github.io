// The window with nothing in it but the shadow of a grown elm outside, and of snow or rain when
// it snows or rains where the visitor is (home-day.js finds out).
//
// The tree is grown once, in three dimensions: an old elm that has stood alone in the open. The
// trunk divides low into a tight bundle of limbs. They rise together, then sweep far out to
// the sides, never quite straight, under a crown that is wider than it is tall. Its twigs leave by
// turns, one to the left and the next to the right, each thinner than what it grew from, and
// go zigzag from bud to bud. At the ends they hang a little. The window shows only part of
// it, close up: where the limbs on the left fan out into the crown. What falls on the wall is
// its shadow, so a leaf seen flat is an oval, and one seen on edge is a sliver.
//
// The sun is a disc and not a point, so what stands farther from the wall falls softer.
// The window is behind you and the light falls away from you across a flat surface, as on
// a sundial. So shadows point left in the morning, straight up at midday and right in the
// evening, and drift back overnight. They are longest when the light is low, and everything upright, in the window
// or out in the garden, leans by the same amount.
//
// Wind comes in slow gusts. It leans the tree, sways the limbs, swings the hanging
// branches and turns the leaves, each a little later than the last.
//
// In winter, and whenever it snows, the tree is bare: what is left is the wood, down to the
// buds on the twigs, and it moves less because there is less for the wind to catch.
//
// When it snows, the same wind carries it. There are many flakes, small and mostly faint, since
// the sun gets round them. They come down slowly enough to follow with the eye, and do not
// drift one by one but in the swirls of the air they are in.
//
// The flakes as near the wall as the tree is land on it. Each comes down to a spot on a branch,
// stops, and lies there as a small bump until it is lost in the rest. The others fall past, but
// fewer and fewer the deeper into the crown, since the branches above have caught them.
//
// What lies on the tree is a shadow like the wood and just as dark, so it shows by its shape:
// lumps several times as thick as the twig that carries them, with bare wood between, flat below
// and soft on top. When a length of it is full, it lets go. It cracks, crumbles as it goes, and
// leaves a veil of powder that hangs in the air. The bough, relieved, springs back.

// When it rains, the light comes through more cloud, so everything outside falls softer and
// fainter. What is sharp is the water on the window itself (rain.js). Each drop is a small lens:
// dark around the edge, most of all at the top, with the light it has gathered low in the
// middle. The rain in the air is too fast to be more than faint streaks. The leaves are heavy
// with water. They hang lower, jump when a drop hits them, and drip from their tips, and in
// winter the buds do.

import { clamp } from "./scene.js?v=13";
import { lightAt, today } from "./sun.js?v=1";
import { pane } from "./rain.js?v=1";

const TEXELS = 6; // numbers per leaf, in fours
const ROW = 256; // leaves in one row of the texture
const ZOOM = 1.75; // how much larger than the rest of the scene the tree is
const FOCUS = [-6.2, 16.2]; // the spot on it in the middle of the space under the words, in leaves
const TALL = 25; // height of the crown, in leaves
const PASSING = 700; // flakes in the air that miss the tree
const LANDING = 420; // flakes on their way to a branch, or lying where they landed
const SPOTS = 768; // places on the tree for them to land
const AIR = 13, REST = 7; // seconds one is on its way, and then lies there
const DRIPS = 150; // leaves, or buds, that water drips from
const STREAKS = 90; // raindrops in the air
const BITS = 40; // pieces a length of snow breaks into: twelve crumbs, and powder
const STOUT = [1.05, 1.3]; // how much thicker boughs and twigs are drawn once no leaves hide them
const LOOSE = 100; // lengths of snow, at most, that are seen to break up as they fall

const WATER = pane();

// Written once the tree is grown, since it needs to know how many parts there are.
const rays = (all, sites, falls, snows) => `
uniform sampler2D uMap; // the tree, and after it the spots where flakes land and where water drips
uniform sampler2D uWater; // what is on the window, see rain.js
uniform vec2 uRoot, uUp; // css px: the foot of the tree, and where one leaf's length up its stem falls
uniform float uFlake; // a snowflake's own scale, in css px. The tree is closer than they are.
uniform float uWind, uLeaf; // uLeaf: one leaf's length across, in css px
uniform float uSnow, uRain, uBare; // 1 when it snows, when it rains, and when the tree has no leaves
uniform float uSkip; // parts to leave out after the tree: the snow, when there is only rain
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

// The moment the tree is drawn at: now, or when a lump in the air let go, or when a flake will land.
float when;

// A gust as it passes this spot. Between gusts the air is nearly still.
float gust(vec2 at, float late) {
	float t = when - late - at.x * 0.045 - at.y * 0.02;
	return clamp(0.5 + 0.28 * sin(t * 0.47) + 0.2 * sin(t * 0.79 + 1.9) + 0.12 * sin(t * 1.31 + 0.6), 0.08, 1.1);
}
// How far those gusts have carried a flake by now, in leaves.
float blown(float t) {
	return 1.1 * uWind * (0.5 * t - 0.596 * cos(t * 0.47) - 0.253 * cos(t * 0.79 + 1.9) - 0.092 * cos(t * 1.31 + 0.6));
}

// How much of what a branch can hold is there, this far from one fall to the next.
float heap(float along) { return 1.0 - exp(-6.0 * along); }

// How far a bough hangs under the snow near its end, from 0 to 1. f: seconds from one fall to the
// next, how far along at the start, and how heavy. It swings when that falls.
float burden() {
	float along = fract(when / f.x + f.y), gone = along * f.x;
	return heap(along) + exp(-2.0 * gone) * cos(8.0 * gone);
}

// Where a spot on the tree has moved to in this wind.
vec2 sway(vec2 p) {
	float wind = uWind * (1.0 - 0.45 * uBare) * (1.0 + 0.45 * uRain);
	float swing = gust(c.xy, 0.25) * wind;
	if (c.z > -50.0) p = c.xy + spin(swing * (0.06 * sin(when * 2.7 + c.z) + 0.03 * sin(when * 4.9 + c.z * 2.0) - 0.02)) * (p - c.xy);
	if (d.y > -50.0) {
		vec2 pivot = vec2(0.0, d.x);
		float loose = d.z > 1.5 ? 2.2 : 1.0; // the branch that reaches out catches more of it
		p = pivot + spin(gust(pivot, 0.1) * wind * loose * (0.013 * sin(when * 1.9 + d.y) + 0.006 * sin(when * 3.4 + d.y * 2.0) - 0.006)) * (p - pivot);
	}
	p.y -= (uSnow * 0.007 + uRain * 0.0025) * p.x * p.x; // the boughs hang under the snow, and a little when they are wet
	if (f.z > 0.0) p.y -= uSnow * 0.07 * f.z * burden() * abs(p.x);
	float up = max(p.y, 0.0) / ${TALL.toFixed(1)};
	p.x += up * up * wind * gust(vec2(0.0), 0.0) * (0.1 + 0.09 * sin(when * 1.45) + 0.04 * sin(when * 2.6 + 1.0));
	return p;
}

// ---- the snow on this length of wood. e: how deep it can lie, seconds from one fall to the next,
// and how far along it was at the start.
float since; // seconds since it last let go
float lies; // how much lies on it, from 0 to 1
float slid; // how much has just fallen off
void weigh() {
	float along = fract(when / e.y + e.z);
	since = along * e.y;
	lies = heap(along) * uSnow;
	slid = since < 6.0 ? heap(1.0) * uSnow : 0.0;
}

float stout() { return d.w > 1.5 ? ${STOUT[1].toFixed(2)} : ${STOUT[0].toFixed(2)}; }
vec2 treeAt(vec2 g) {
	float s = g.x, v = g.y * 2.0 - 1.0;
	vec2 across = normalize(vec2(-a.w, a.z) + 1e-5);
	if (d.w > 0.5) return a.xy + a.zw * s + across * v * 0.5 * mix(b.x, b.y, s) * mix(1.0, stout(), uBare); // a length of wood
	// A leaf: a.zw along it, b.xy across it, b.zw the way it faces, as the wind turns it.
	float push = gust(a.xy, 0.4) * uWind;
	float turn = push * (0.4 * sin(when * (2.3 + 0.6 * sin(c.w * 3.0)) + c.w) + 0.2 * sin(when * (5.0 + sin(c.w * 5.0)) + c.w * 2.0));
	vec2 wide = b.xy * cos(turn) + b.zw * sin(turn), faces = b.zw * cos(turn) - b.xy * sin(turn);
	// Wet, it hangs lower, and dips each time a drop hits it.
	float every = 1.6 + 3.4 * fract(c.w * 7.7), hit = fract(when / every + c.w) * every;
	float dips = uRain * (0.22 + 0.5 * exp(-6.0 * hit) * sin(min(hit * 19.0, 25.0)));
	vec2 stalk = spin(-dips * a.z / max(length(a.zw), 0.01)) * a.zw;
	// One half starts a little farther down the stalk than the other, as an elm's does.
	float blade = clamp((s - (v < 0.0 ? 0.05 : 0.14)) / 0.86, 0.0, 1.0);
	float half_ = max(1.75 * pow(blade, 0.62) * pow(1.0 - blade, 0.95), 0.04 * step(s, 0.2));
	vec2 p = a.xy + stalk * s + wide * v * half_ + faces * 0.25 * s * s;
	// In winter there is a bud in its place.
	vec2 bud = a.xy + normalize(a.zw + 1e-5) * 0.16 * s + across * v * 0.05 * (1.0 - s);
	return mix(p, bud, uBare);
}

// Snow lies along the top of the wood. Its height follows the place on the bough, so one
// length runs into the next. g.y runs from inside the wood to the top of the snow.
vec2 snowAt(vec2 g, float much) {
	float u = g.x * 2.0 - 1.0, s = g.x * 1.24 - 0.12;
	vec2 on = a.xy + a.zw * s;
	float wood = 0.5 * stout() * mix(b.x, b.y, clamp(s, 0.0, 1.0));
	// Lumps of all sizes, with bare wood between them.
	float along = on.x * 4.4 + on.y * 2.6 + d.y * 3.0;
	float uneven = 1.3 * smoothstep(-0.75, 0.8, sin(along + 1.5 * sin(along * 0.37)) + 0.3 * sin(along * 2.3 + d.y));
	float deep = much * e.x * uneven * sqrt(max(1.0 - pow(abs(u), 6.0), 0.0));
	return on + vec2(0.0, mix(0.1 * wood, wood + deep, g.y));
}

// A flake is a few crystals caught together, no two alike. It is drawn as the eye sees it, a
// little longer the way it goes. goes: css px in the time the eye stays on it.
vec2 flakeAt(vec2 g, float i, float big, vec2 goes) {
	float u = g.x * 2.0 - 1.0, v = g.y * 2.0 - 1.0;
	float ragged = 0.72 + 0.28 * sin(u * 5.0 + i * 1.7 + v * 2.0) * sin(u * 9.0 + i * 3.1);
	vec2 p = vec2(u, v * sqrt(max(1.0 - u * u, 0.0)) * mix(0.6, 1.0, chance(i, 5.0))) * ragged * big;
	float quick = length(goes);
	vec2 along = quick > 0.01 ? goes / quick : vec2(0.0, -1.0);
	p.x += sign(u) * 0.5 * quick;
	return along * p.x + vec2(-along.y, along.x) * p.y;
}
// The air turns as it moves, and flakes near each other go the same way.
float swirl(float y, float deep) {
	return 0.9 * sin(y * 0.21 + uTime * 0.4 + deep) + 0.42 * sin(y * 0.53 - uTime * 0.6 + deep * 2.3) + 0.14 * sin(y * 1.27 + uTime + deep * 4.1);
}

// Falling, from rest up to the most speed the air allows, in leaves a second. The lighter it
// is, the more the wind takes it.
vec2 drop(float t, float most) {
	float k = 18.0 / most;
	return vec2((blown(uTime) - blown(uTime - t)) * min(2.0 / most, 1.0), -most * (t - (1.0 - exp(-k * t)) / k));
}

vec2 onWall(vec2 p) { return uRoot + uUp * p.y + vec2(uLeaf, 0.0) * p.x; }

void main() {
	vec2 g = gridAt(), at = vec2(-1e3);
	int i = gl_InstanceID;
	if (i >= ${all}) i += int(uSkip);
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
		if (since < 1.6) {
			when = uTime - since;
			// It cracks, slips, and crumbles away as it goes.
			float id = float(i), t = max(since - 0.3 - 0.15 * chance(id, 1.0), 0.0), side = a.x < 0.0 ? -1.0 : 1.0;
			vec2 from = sway(snowAt(vec2(0.5, 0.5), slid));
			vec2 p = spin(side * chance(id, 2.0) * min(t * 1.4, 1.2)) * (sway(snowAt(g, slid)) - from) * (1.0 - smoothstep(0.1, 0.95, t));
			at = onWall(from + p + vec2(0.12 * side, -0.1) * smoothstep(0.0, 0.35, since) + drop(t, 11.0));
		} else at = onWall(sway(snowAt(g, lies)));
		if (uSnow > 0.01) vHue = layer(d.z); // as dark as the wood, and as soft
	} else if (i < ${all + sites + LANDING}) { // a flake that lands on the tree, on another spot each time
		float id = float(i - ${all + sites}) + 0.5;
		float turns = uTime / ${(AIR + REST).toFixed(1)} + chance(id, 1.0), turn = mod(floor(turns), 97.0);
		float left = ${AIR.toFixed(1)} - fract(turns) * ${(AIR + REST).toFixed(1)}; // seconds until it lands. Below 0 it lies there.
		int spot = int(chance(id + turn * 7.31, 2.0) * ${SPOTS.toFixed(1)});
		vec4 on = texelFetch(uMap, ivec2(spot % ${ROW * TEXELS}, ${Math.ceil(all / ROW)} + spot / ${ROW * TEXELS}), 0);
		read(int(on.x));
		when = uTime + max(left, 0.0); // it comes down to where the branch will be by then
		weigh();
		float big = mix(3.8, 5.8, chance(id + turn, 3.0)), pace = mix(3.0, 3.9, chance(id + turn, 4.0));
		vec2 to = sway(snowAt(vec2(on.y, 1.0), lies));
		float up = max(left, 0.0) * pace;
		to += vec2(blown(uTime) - blown(when) + swirl(up, on.z) - swirl(0.0, on.z), up) / ${ZOOM};
		// Once there it sinks in, little by little.
		float sunk = smoothstep(0.35, 1.0, -left / ${REST.toFixed(1)});
		at = onWall(to) + normalize(uUp) * big * mix(0.5, -1.0, sunk) + flakeAt(g, id, big, vec2(0.0));
		if (left > 0.0 || since > -left) vHue = vec3(uSnow * smoothstep(0.0, 1.5, ${AIR.toFixed(1)} - left), 0.0, 0.0); // or else it went with the rest
	} else if (i < ${all + sites + LANDING + BITS * falls}) { // what breaks off as it falls
		int n = i - ${all + sites + LANDING};
		read(n / ${BITS});
		weigh();
		float id = float(n), piece = float(n % ${BITS});
		bool powder = piece > 11.5;
		// Crumbs come off as it breaks, and powder all the way down.
		float shed = powder ? 0.8 * chance(id, 1.0) : 0.0, t = since - 0.35 - (powder ? shed : 0.25 * chance(id, 1.0));
		if (slid > 0.0 && t > 0.0 && t < 5.0) {
			when = uTime - since;
			vec2 from = sway(snowAt(vec2(chance(id, 2.0), 0.2 + 0.8 * chance(id, 3.0)), slid));
			if (powder) from.y -= 11.0 * (shed - (1.0 - exp(-1.64 * shed)) / 1.64) * chance(id, 7.0);
			from.x += (chance(id, 4.0) - 0.5) * (powder ? 2.6 : 1.5) * (1.0 - exp(-2.2 * t)) + (powder ? 0.5 * (swirl(from.y * 2.0, 1.0) - swirl(from.y * 2.0 + 4.0 * t, 1.0)) : 0.0);
			float most = powder ? mix(0.9, 2.8, chance(id, 5.0)) : mix(7.0, 12.0, chance(id, 5.0));
			float fast = most * (1.0 - exp(-18.0 / most * t));
			at = onWall(from + drop(t, most)) + flakeAt(g, id, powder ? mix(2.0, 3.8, chance(id, 6.0)) : mix(2.6, 7.0, pow(chance(id, 6.0), 1.6)), vec2(0.0, -fast * uLeaf * 0.016));
			vHue = vec3(uSnow * (powder ? smoothstep(4.2, 0.4, t) : 1.0), 0.0, 0.0);
		}
	} else if (i < ${all + snows}) { // a flake that misses the tree. It leaves at one edge and comes back at the other.
		float id = float(i - ${all + sites + LANDING + BITS * falls}) + 0.5;
		// Most are tiny. One in five is farther off, and all that is left of it is a smudge.
		bool far = chance(id, 3.0) < 0.2;
		float big = 1.5 + 2.9 * pow(chance(id, 8.0), 2.0);
		float pace = mix(2.4, 3.3, chance(id, 2.0)) + 0.2 * big;
		vec2 room = uPanel + 80.0;
		float y = mod(chance(id, 1.0) * room.y / uFlake - uTime * pace, room.y / uFlake);
		at.y = y * uFlake - 40.0;
		at.x = chance(id, 4.0) * room.x + at.y * uUp.x / uUp.y + (blown(uTime) + swirl(y, 6.3 * floor(chance(id, 6.0) * 5.0))) * uFlake;
		at.x = mod(at.x, room.x) - 40.0;
		float side = 1.1 * uWind * gust(vec2(0.0), 0.0) / pace; // how far it slants
		at += flakeAt(g, id, far ? big + 3.0 : big, vec2(uUp.x / uUp.y * -1.0 + side, -1.0) * pace * uFlake * 0.016);
		// The deeper into the crown, the fewer are left. The outline is the one in grow().
		vec2 p = vec2(0.0, (at.y - uRoot.y) / uUp.y);
		p.x = (at.x - uRoot.x - uUp.x * p.y) / uLeaf;
		float under = max(9.6 + 9.4 * sqrt(max(1.0 - p.x * p.x / 82.8, 0.0)) - p.y, 0.0) * step(abs(p.x), 9.1);
		float left = smoothstep(0.0, 0.1, 0.12 + 0.98 * exp(-under / 3.5) - chance(id, 10.0));
		vHue = layer(far ? 1.0 : 0.0) * uSnow * left * mix(0.6, 0.9, chance(id, 9.0));
	} else if (i < ${all + snows + DRIPS}) { // water that gathers at the tip of a leaf, and falls
		int n = i - ${all + snows};
		float id = float(n) + 0.5, every = mix(2.5, 7.0, chance(id, 1.0));
		float t = (fract(uTime / every + chance(id, 2.0)) - 0.8) * every; // seconds since it let go
		int spot = ${SPOTS} + n;
		read(int(texelFetch(uMap, ivec2(spot % ${ROW * TEXELS}, ${Math.ceil(all / ROW)} + spot / ${ROW * TEXELS}), 0).x));
		when = uTime - max(t, 0.0);
		vec2 tip = sway(treeAt(vec2(1.0, 0.5)));
		float big = mix(3.2, 4.6, chance(id, 3.0)) * uLeaf / 37.0, full = smoothstep(-0.7 * every, 0.0, t), fell = max(t, 0.0);
		// It hangs as a pear, and is round again once it falls.
		float turn = g.x * TAU;
		vec2 drop_ = vec2(cos(turn), sin(turn) * (sin(turn) > 0.0 ? mix(1.7, 1.1 + 2.0 * min(fell, 0.4), step(0.001, fell)) : 1.0)) * big * full * g.y;
		at = onWall(tip - vec2(0.0, 24.0 * fell * fell)) + drop_ - vec2(0.0, big * full);
		if (t < 1.1) vHue = vec3(uRain, 0.0, 0.0);
	} else if (i < ${all + snows + DRIPS + STREAKS}) { // rain in the air, too fast to see as drops
		float id = float(i - ${all + snows + DRIPS}) + 0.5;
		float fast = mix(1500.0, 2300.0, chance(id, 1.0)), long_ = fast * mix(0.03, 0.06, chance(id, 5.0));
		vec2 room = uPanel + 200.0;
		float turns = uTime * fast / room.y + chance(id, 2.0), slant = uUp.x / uUp.y - 0.05 - 0.09 * uWind * gust(vec2(0.0), 0.0);
		at.y = (1.0 - fract(turns)) * room.y - 100.0;
		at.x = chance(id + mod(floor(turns), 89.0), 3.0) * (room.x + 300.0) - 250.0 + at.y * slant;
		at += vec2(slant, 1.0) * long_ * g.x + vec2((g.y - 0.5) * mix(1.4, 2.6, chance(id, 4.0)), 0.0);
		vHue = vec3(uRain, 0.0, 0.0);
	} else { // the water on the window
		int n = i - ${all + snows + DRIPS + STREAKS};
		ivec2 spot = ivec2((n % (${WATER.wide / 2})) * 2, n / ${WATER.wide / 2});
		vec4 p = texelFetch(uWater, spot, 0), q = texelFetch(uWater, spot + ivec2(1, 0), 0);
		vec2 on;
		if (q.x < 0.5) { // a drop, uneven, and deepest a little below its middle
			float turn = g.x * TAU;
			vec2 rim = vec2(cos(turn), sin(turn)) * (1.0 + 0.13 * sin(turn * 2.0 + q.w) + 0.08 * sin(turn * 3.0 + q.w * 1.7));
			if (rim.y > 0.0) rim *= vec2(1.0 - 0.3 * rim.y, 1.0 + p.w); // drawn out upward, as a tear
			on = p.xy + p.z * mix(vec2(0.0, -0.36), rim, g.y);
			vPass = (1.0 - g.y) * clamp(0.3 + p.z / (uRound * 0.24), 0.35, 1.0);
		} else { // a length of trail
			vec2 along = q.yz - p.xy, across = normalize(vec2(-along.y, along.x) + 1e-5);
			on = p.xy + along * mix(-0.06, 1.06, g.x) + across * (g.y - 0.5) * p.z * (0.35 + 0.65 * p.w * p.w);
			vPass = mix(0.85, 0.05, g.y) * smoothstep(0.0, 0.4, p.w); // bright along one side
		}
		// It leans and stretches on the wall as the window does.
		at = uPane + vec2(on.x, 0.0) + uUp / uLeaf * on.y;
	}
	gl_Position = onPanel(at);
	vRay = at;
}`;

const land = `#version 300 es
precision highp float;
flat in vec3 vHue;
in float vPass; // here, how deep the water on the window is
out vec4 color;
void main() { color = vec4(vHue, vPass); }`;

const glass = `
uniform vec3 uThick; // how much sun each distance holds back
uniform sampler2D uRaw; // before any of it is softened. The water is as near as the window, so it stays sharp.
uniform float uRain;
void find(vec2 at) {}
float shadowAt(vec2 at) {
	vec2 uv = at / uPanel;
	vec3 tree = vec3(texture(uLight, uv).r, texture(uHalo, uv).rg) * uThick;
	float through = (1.0 - tree.x) * (1.0 - tree.y) * (1.0 - tree.z);
	// Leaf on leaf is no darker than leaf, nor is snow on wood.
	float shade = min(1.0 - through, 0.94);
	if (uRain > 0.004) {
		vec2 px = 0.8 / uPanel;
		float deep = 0.25 * (texture(uRaw, uv + px).a + texture(uRaw, uv - px).a + texture(uRaw, uv + vec2(px.x, -px.y)).a + texture(uRaw, uv + vec2(-px.x, px.y)).a);
		// The edge of a drop turns the light away, and the middle hands it on, if there is any.
		float edge = smoothstep(0.02, 0.22, deep) * (1.0 - smoothstep(0.38, 0.6, deep)), middle = smoothstep(0.42, 0.72, deep);
		shade = mix(shade, 1.0, 0.62 * edge * uRain) - mix(0.9, 2.2, uDark) * middle * through * uRain;
	}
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
	const shoots = []; // the shoot each length of wood belongs to
	const tips = new Set(); // the last length of each twig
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

	// The outline of the crown: where a branch ends that leaves the middle at this angle from
	// upright. in_: how far short of the edge it stops.
	const edge = (angle, in_ = 1) => [9.1 * Math.sin(angle) * in_, 9.6 + 9.4 * Math.cos(angle) * in_, 0];
	// Limbs (1) reach for the edge of the crown, branches (2) for the edge near them. They carry
	// twigs that divide twice more, and those carry the leaves.
	const LENGTH = [0, 1.05, 0.9]; // of one straight piece
	const layerOf = (z) => (z > 1.8 ? 1 : 0);
	const turned = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), 0];
	// Nothing is grown that no window is large enough to show.
	const inView = ([x, y]) => Math.abs(x - FOCUS[0]) < 12 && y > FOCUS[1] - 13;

	// Wood that grows toward a spot, slowly at first, swinging from side to side as it goes.
	function reach(root, way, goal, thick, order, bough, far) {
		const id = count++;
		const steps = Math.max(3, Math.round((Math.hypot(...add(goal, root, -1)) * 1.1) / LENGTH[order]));
		const beat = chance(0.75, 1.15), start = chance(0, 6.28), swing = order === 1 ? 0.2 : 0.26;
		const line = [];
		let at = root;
		for (let i = 0; i < steps; i++) {
			const t = (i + 1) / steps;
			const toward = unit(add(goal, at, -1));
			const pull = order === 1 ? 0.06 + 0.5 * t ** 1.6 : 0.16 + 0.4 * t;
			way = unit(add(add(way, toward, pull), [-way[1], way[0], 0], swing * Math.min(1, i / 3) * Math.sin(start + i * beat)));
			way = turned(way, (i % 2 ? 1 : -1) * chance(0.05, 0.2)); // a knee where each branch leaves, or once did
			const next = add(at, way, LENGTH[order]);
			const width = thick * (1 - 0.74 * t);
			wood(at, next, thick * (1 - (0.74 * i) / steps), width, layerOf(far), [0, 0, STILL], bough, 1, id);
			at = next;
			line.push({ at, way, t, width });
		}
		return line;
	}

	// A twig. rank: 1 leaves a branch, 2 leaves that, and 3 is the finest.
	const PIECE = [0, 0.78, 0.56, 0.4];
	function twig(at, way, long, thick, rank, bough, far, pivot = [at[0], at[1], chance(0, 6.28)], lush = chance(0.15, 0.75)) {
		if (!inView(at)) return;
		const id = count++, layer = layerOf(far);
		const steps = Math.max(2, Math.round(long / PIECE[rank]));
		const low = clamp((17 - at[1]) / 8, 0, 1); // the lower on the crown, the more it hangs
		let side = chance() < 0.5 ? -1 : 1;
		for (let i = 0; i < steps; i++) {
			const t = (i + 1) / steps;
			way = unit(add(turned(way, side * chance(0.08, 0.24)), [0, -1, 0], (0.05 + 0.13 * low) * (0.5 + t)));
			const next = add(at, way, long / steps);
			const width = thick * (1 - 0.62 * t);
			wood(at, next, thick * (1 - (0.62 * i) / steps), width, layer, pivot, bough, thick > 0.1 ? 1 : 2, id);
			if (i === steps - 1) tips.add(parts.length - 1);
			at = next;
			// One shoot from each bud, now on this side and now on that, shorter toward the tip.
			const out = turned(way, -side * chance(0.6, 0.95));
			if (rank < 3 && t < 1 && chance() < (rank === 1 ? 0.8 : 0.62)) twig(at, out, long * (0.74 - 0.4 * t) * chance(0.7, 1.15), Math.max(width * 0.68, 0.026), rank + 1, bough, far, pivot, lush);
			if (chance() < lush * (rank === 1 ? 0.5 : 0.8)) leaf(at, unit(add(turned(way, side * chance(0.6, 1)), [0, 0, chance(-0.3, 0.3)])), chance(0.7, 1.05), layer, pivot, bough);
			side = -side;
		}
		if (chance() < lush) leaf(at, way, chance(0.75, 1.1), layer, pivot, bough);
	}

	const FORK = 5.2;
	const trunk = [];
	for (let y = -7; y <= FORK; y += 1.06) trunk.push([Math.sin(y * 0.3 + 0.2) * 0.16, y, 0]);
	for (let i = 0; i < trunk.length - 1; i++) wood(trunk[i], trunk[i + 1], 1.5 - 0.02 * i, 1.48 - 0.02 * i, 0, [0, 0, STILL], [0, STILL], 1, -1);
	const top = trunk[trunk.length - 1];
	// The limbs: the angle each ends at, from upright, how thick, where on the trunk, how far
	// from the wall.
	for (const [angle, thick, down, far] of [
		[-1.66, 0.42, 1, 0], [-1.24, 0.6, 1, 0], [-0.78, 0.62, 0, 3], [-0.3, 0.54, 0, 0], [0.16, 0.54, 0, 3], [0.62, 0.62, 0, 0], [1.12, 0.6, 1, 0], [1.62, 0.44, 1, 0],
	]) {
		const root = trunk[trunk.length - 1 - down], bough = [root[1], chance(0, 6.28)];
		const spot = [root[0] + 0.4 * Math.sin(angle), root[1] - 1.6, 0]; // from inside the trunk, so it grows out of it
		const limb = reach(spot, unit([0.2 * Math.sin(angle), 1, 0]), edge(angle, chance(0.9, 1)), thick, 1, bough, far);
		let side = chance() < 0.5 ? -1 : 1;
		limb.forEach(({ at, way, t, width }, i) => {
			if (t < 0.34) return;
			side = -side;
			// Branches leave by turns, up into the crown and out below it.
			if (i % 2 === 0 && t < 0.95) {
				const to = edge(clamp(angle + side * chance(0.14, 0.5), -1.8, 1.8), chance(0.78, 1.02));
				const branch = reach(at, unit([way[0] - side * way[1] * 0.7, way[1] + side * way[0] * 0.7, 0]), to, clamp(width * 0.62, 0.13, 0.36), 2, bough, far + 0.4);
				let turn = side;
				branch.forEach((spot) => {
					turn = -turn;
					if (chance() < 0.8) twig(spot.at, turned(spot.way, turn * chance(0.6, 1)), chance(1.7, 3.4) * (1.1 - 0.4 * spot.t), clamp(spot.width * 0.6, 0.07, 0.13), 1, bough, far);
				});
				const end = branch[branch.length - 1];
				twig(end.at, end.way, chance(1.8, 3), clamp(end.width, 0.08, 0.12), 1, bough, far);
			} else if (t > 0.45) twig(at, turned(way, side * chance(0.7, 1.1)), chance(1.4, 3), 0.1, 1, bough, far);
		});
		const end = limb[limb.length - 1];
		twig(end.at, end.way, chance(2.2, 3.4), 0.13, 1, bough, far);
	}

	// Snow lies on all the wood that is not too steep. It falls off a limb or a branch three
	// lengths at a time, and off a twig all at once.
	const lengths = new Map(); // what falls together
	const isWood = (part) => part[15] > 0;
	const middle = (part) => [part[0] + part[2] / 2, part[1] + part[3] / 2];
	const columns = new Map(); // the wood, by how far across it is, so that what is above a spot is quick to find
	const keyOf = (layer, across) => `${layer} ${across}`;
	for (const part of parts) {
		if (!isWood(part)) continue;
		const [x, y] = middle(part), key = keyOf(part[14], Math.floor(x));
		if (!columns.has(key)) columns.set(key, []);
		columns.get(key).push([x, y]);
	}
	// How far above a part, or below it, each length of wood near its line is.
	const column = (part, wide) => {
		const [x, y] = middle(part), found = [];
		for (let i = Math.floor(x - wide); i <= Math.floor(x + wide); i++)
			for (const other of columns.get(keyOf(part[14], i)) || []) if (Math.abs(other[0] - x) < wide) found.push(other[1] - y);
		return found;
	};
	const over = (part, wide) => column(part, wide).filter((up) => up > 0.25);
	const deep = new Map();
	const met = new Map(); // how many lengths of each shoot so far
	const boughOf = (part) => `${part[12]},${part[13]}`;
	parts.forEach((part, i) => {
		if (!isWood(part) || part[13] === STILL) return;
		const thick = part[15] === 1;
		const flat = Math.abs(part[2]) / (Math.hypot(part[2], part[3]) || 1);
		const n = met.get(shoots[i]) || 0;
		met.set(shoots[i], n + 1);
		if (flat < 0.26) return; // too steep for it to stay
		// What grows above it catches some of the snow first.
		const caught = Math.max(0.95 ** Math.max(over(part, 0.3).length - 2, 0), 0.5);
		const much = (0.17 + clamp(1.05 * (part[4] - 0.03), 0, 0.42)) * clamp(flat * 1.6, 0.55, 1) * (tips.has(i) ? 0.85 : 1) * caught;
		if (much > 0.03) deep.set(i, much);
		else return;
		const key = `${shoots[i]} ${thick ? Math.floor(n / 3) : 0}`;
		if (!lengths.has(key)) lengths.set(key, { thick, all: [], bough: boughOf(part) });
		lengths.get(key).all.push(i);
	});
	// The boughs let go one after another, so some snow is always about to fall. The first go
	// soon after the page opens, from where there is the most open wall to fall across.
	const clear = ({ all }) => {
		const [x, y] = parts[all[all.length - 1]];
		if (y < FOCUS[1] - 4.4 || y > FOCUS[1] + 4 || Math.abs(x - FOCUS[0]) > 4.5 || parts[all[0]][14] > 1) return -1e3; // out of sight, or behind the words
		const lands = x + 0.5; // the wind takes it a little, see drop()
		let inTheWay = 0; // the finer the wood, the less it hides of what falls behind it
		for (const part of parts) if (isWood(part) && part[4] > 0.035 && part[1] < y && part[1] > y - 8 && Math.abs(part[0] - lands) < 1.8) inTheWay += clamp(part[4] * 4, 0.3, 1.5);
		const heavy = all.reduce((sum, i) => sum + deep.get(i), 0);
		return heavy * 60 - inTheWay;
	};
	const ridges = [...lengths.values()].filter(({ thick }) => thick).map((ridge) => ({ ridge, open: clear(ridge) })).sort((one, other) => other.open - one.open).map(({ ridge }) => ridge);
	const loose = new Set();
	let shown = 0;
	for (const { all } of ridges) if ((shown += all.length) <= LOOSE) all.forEach((i) => loose.add(i));
	const first = ridges.filter(({ all }) => loose.has(all[0]));
	first.forEach((_, n) => {
		const next = n % 2 ? first[first.length - 1 - (n >> 1)] : first[n >> 1];
		next.beat = [chance(280, 330), 1 - (n + 0.5) / first.length];
	});
	const beat = new Map();
	const outer = new Map(); // the length nearest the end of each bough weighs on it most
	for (const length of lengths.values()) {
		length.beat ||= [chance(1100, 1900), chance(0.3, 0.95)]; // none of it is in the air at the start
		for (const i of length.all) beat.set(i, length.beat);
		if (length.thick) outer.set(length.bough, [...length.beat, Math.min(length.all.reduce((sum, i) => sum + deep.get(i), 0), 0.9)]); // and how heavy it is
	}
	const laden = parts.map((part, i) => {
		const end = outer.get(boughOf(part));
		return [
			...part,
			...(deep.has(i) ? [deep.get(i), ...beat.get(i), loose.has(i) ? 1 : 0] : [0, 600, 0.5, 0]),
			...(end ? [...end, 0] : [1, 0, 0, 0]),
		];
	});
	// The loose snow comes first, then the rest of it, so what follows can be left out of each
	// step it has no part in.
	const rank = (part) => (part[19] ? 0 : part[16] ? 1 : 2);
	laden.sort((one, other) => rank(one) - rank(other));
	// Where flakes land: anywhere snow lies in view, near the wall. The less there is above, the
	// more often, and most of all where the wall above is clear, so that they are seen to land.
	const open = laden.map((part) => {
		const [x, y] = middle(part);
		if (!part[16] || part[14] || Math.abs(x - FOCUS[0]) > 8 || y < FOCUS[1] - 7.5) return 0;
		const above = over(part, 0.45);
		return Math.abs(part[2]) * 0.9 ** above.length * (above.every((up) => up > 1.3) ? 1 : 0.1);
	});
	const total = open.reduce((sum, much) => sum + much, 0);
	const spots = [];
	for (let i = 0, sum = open[0]; spots.length < SPOTS;) {
		if (((spots.length + 0.5) / SPOTS) * total > sum) sum += open[++i];
		else spots.push([i, chance(0.15, 0.85), chance(0, 6.28), 0]);
	}
	// Where water drips: from leaves, or the buds in their place, with the least below to hide it.
	const drips = laden.map((part, i) => [part, i])
		.filter(([part]) => !isWood(part) && !part[14] && Math.abs(part[0] - FOCUS[0]) < 7 && part[1] > FOCUS[1] - 5 && part[1] < FOCUS[1] + 8)
		.map(([part, i]) => [i, column(part, 0.6).filter((up) => up < -0.2 && up > -4).length + chance(0, 3)])
		.sort((one, other) => one[1] - other[1]).slice(0, DRIPS).map(([i]) => [i, 0, 0, 0]);
	while (drips.length < DRIPS) drips.push(drips[0]);
	return { all: laden, spots: [...spots, ...drips], sites: laden.filter((part) => rank(part) < 2).length, falls: laden.filter((part) => rank(part) < 1).length };
}
const { all: TREE, spots: LANDS, sites: SITES, falls: FALLS } = grow();
const SNOWS = SITES + LANDING + FALLS * BITS + PASSING; // all that is drawn for snow

// ---- the light
const RAD = Math.PI / 180;
const LEAN = 35; // degrees, the most a shadow leans

function map(gl) {
	const grown = Math.ceil(TREE.length / ROW), rows = grown + Math.ceil(LANDS.length / (ROW * TEXELS));
	const numbers = new Float32Array(ROW * rows * TEXELS * 4);
	numbers.set(TREE.flat());
	numbers.set(LANDS.flat(), ROW * grown * TEXELS * 4);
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
	rays: rays(TREE.length, SITES, FALLS, SNOWS), land, glass, map,
	water: WATER,
	grid: [8, 1],
	// The tree. When it snows, also the snow on it, the flakes landing, what breaks off as it
	// falls, and the flakes passing. When it rains, what drips, what falls, and what is on the window.
	copies: ({ snow, rain }) => TREE.length + (snow < 0.004 ? 0 : SNOWS) + (rain < 0.004 ? 0 : DRIPS + STREAKS + WATER.count),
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
	// Through rain cloud it all does.
	soft: ({ round, reach, snow, rain }) => [round * (0.095 + 0.06 * rain) * reach, round * (0.23 + 0.06 * snow + 0.15 * rain) * reach, round * (0.5 + 0.15 * snow + 0.25 * rain) * reach],
	trace({ size, round, aim, reach, look, snow, rain, bare }) {
		const slope = aim[0] / aim[1]; // across for each step up, the same for all that stands upright
		const unit_ = round * ZOOM, up = [slope * unit_ * reach, unit_ * reach];
		// It leans about the middle of what is shown, so that stays in place all day.
		const root = [size.width * 0.5 - up[0] * FOCUS[1] - unit_ * FOCUS[0], size.text * 0.5 - up[1] * FOCUS[1]];
		return { uRoot: root, uUp: up, uLeaf: unit_, uFlake: round, uWind: look.wind, uSnow: snow, uRain: rain, uBare: bare, uSkip: snow < 0.004 ? SNOWS : 0 };
	},
	paint: ({ half, snow, rain }) => ({
		uSunlit: 0, uRain: rain, uThick: [0.94 - 0.12 * rain, 0.94 - 0.24 * rain, 0.84 - 0.3 * rain],
		uBars: [half * -0.52, half * -0.52], uSill: half * 0.62, uEdge: 1.8 + 0.9 * snow + 1.1 * rain,
	}),
};
