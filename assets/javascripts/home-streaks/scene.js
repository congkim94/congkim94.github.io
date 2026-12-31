// Draws the panel of the home page as a plain surface with light behind it. Where it is pulled it tears
// (pull.js), and the light comes out. Nothing is drawn while it is whole.
import { createPull, MOST, POINTS, APART, PART, STAYS, GAPES } from "./pull.js?v=8";
import { createWords } from "./words.js?v=5";

export const parts = ["room", "smoke", "haze", "hot", "gold", "white", "ink"]; // --flame-… of the theme: darker to hotter, then the words
// The light is a little out of focus, so it is drawn with fewer dots than the screen has, and with fewer
// still if that is too much. The grain lies over it in the dots of the screen, as in home-flame/scene.js.
const DOTS = [1.5, 1, 0.7], FINEST = 3;
const GRAIN = [0.062, 0.092], ON_PHONE = 0.8, COARSE = 0.26;
const TOO_SLOW = 24; // frames a second
const NEAR = 66; // px from the letters, where a tear begins to push them aside
const BESIDE = 64, WIDER = 32; // px from a tear, as far as it changes the surface, and how much further while something comes through
const PUSH = 12; // px that the surface is pushed aside, at most
const READABLE = "4.9"; // to 1, the contrast of the words with the light behind them. A little over 4.5, for the grain
const phone = window.matchMedia("(max-width: 549px)"); // as in the stylesheet
const inShader = (part) => `u${part[0].toUpperCase()}${part.slice(1)}`; // room is uRoom

const QUAD = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const CHANCE = `// Chance without a pattern (PCG), in whole numbers, which come out the same on every graphics chip.
float chance(ivec2 p) {
	uvec2 v = uvec2(p) * 1664525u + 1013904223u;
	v.x += v.y * 1664525u; v.y += v.x * 1664525u;
	v ^= v >> 16u;
	v.x += v.y * 1664525u; v.y += v.x * 1664525u;
	v ^= v >> 16u;
	return float(v.y >> 8u) / 16777216.0;
}
`;

const PICTURE = `#version 300 es
precision highp float;
precision highp int; // or a phone keeps 16 bits of them, which is not enough for chance()
uniform vec2 uSize;
uniform float uTime;
uniform vec3 ${parts.map(inShader).join(", ")};
uniform vec4 uTears[${MOST * 2}], uGapes[${GAPES * 2}]; // see tears() and gapes() in pull.js
uniform highp sampler2D uPoints; // see points() there
uniform sampler2D uWords; // words.js
in vec2 vUv;
layout(location = 0) out vec4 color;
layout(location = 1) out vec4 torn; // for the letters: how far the surface was pushed aside here, and whether it still shows
${CHANCE}float noise(vec2 p) {
	vec2 i = floor(p), f = p - i, u = f * f * (3.0 - 2.0 * f);
	ivec2 k = ivec2(i) + 4096;
	return mix(mix(chance(k), chance(k + ivec2(1, 0)), u.x), mix(chance(k + ivec2(0, 1)), chance(k + ivec2(1, 1)), u.x), u.y);
}
float turned(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
// How much further it is open at a point of the tear, because something comes through there, px.
float gapeAt(vec2 at) {
	float much = 0.0;
	for (int i = 0; i < int(uGapes[1].z); i++) {
		vec2 off = (at - uGapes[i * 2].xy) / uGapes[i * 2].z;
		much = max(much, uGapes[i * 2].w * pow(max(1.0 - dot(off, off), 0.0), 1.25));
	}
	return much;
}
// How far it is from here to the edge of the nearest of these openings, px, below 0 inside of it, and how near
// that is to its middle: 1 there, and 0 from its ends on. They are pointed.
vec2 gapes(vec2 px, out vec4 from) {
	vec2 best = vec2(1e3, 0.0);
	from = vec4(0.0, 0.0, 1.0, 0.0);
	for (int i = 0; i < int(uGapes[1].z); i++) {
		vec4 gape = uGapes[i * 2];
		vec2 way = uGapes[i * 2 + 1].xy, off = px - gape.xy;
		if (gape.w < 0.1 || dot(off, off) > (gape.z + 60.0) * (gape.z + 60.0)) continue;
		float u = dot(off, way) / gape.z, v = turned(way, off), k = max(1.0 - u * u, 0.0), slope = 2.5 * u * pow(k, 0.25) * gape.w / gape.z;
		float high = gape.w * pow(k, 1.25) * (0.93 + 0.12 * noise(vec2(u * gape.z / 27.0, gape.x + sign(v) * 7.0)));
		float d = abs(u) < 1.0 ? (abs(v) - high) / sqrt(1.0 + slope * slope) : length(vec2((abs(u) - 1.0) * gape.z, v));
		if (d < best.x) { best = vec2(d, k); from = gape; }
	}
	return best;
}
// What can be seen through the opening: light without an end. Where something comes through it is like a tunnel, of which
// the far end is in the middle, and it flows from there towards who looks at it.
float beyond(vec2 px, vec2 lamp, vec4 gape, float much, float grain) {
	vec2 view = px - lamp;
	float mist = noise(px / 30.0 + vec2(uTime * 0.30, grain)), rays = noise(vec2(atan(view.y, view.x) * 34.0 + grain, uTime * 0.16)), light = 0.52 + 0.5 * mist * mist + 0.5 * rays * rays * rays;
	if (much < 1.0) return light;
	vec2 off = px - gape.xy, way = off / max(length(off), 0.01);
	float out_ = length(off / vec2(gape.z * 0.62, gape.w + 9.0)), far = 1.0 / (out_ + 0.22);
	float wide = noise(way * 3.4 + vec2(far * 0.9 + uTime * 0.9, grain)), fine = noise(way * 11.0 + vec2(grain, far * 1.7 + uTime * 1.6));
	float tunnel = mix(0.10, 0.50, smoothstep(0.0, 1.0, out_)) + 0.42 * wide * wide * min(out_ * 1.8, 1.0) + 0.75 * pow(fine, 4.0) * min(out_ * 1.4, 1.0);
	return mix(light, tunnel, min(much / 9.0, 1.0));
}
// Half the opening on one side, px, x along it. body is how far it is open there, and most how far a tear of
// this length opens. It is where the surface folds back, so it is quite smooth.
float edge(float x, float body, float most, float seed) {
	return pow(body, 0.85) * most * (0.32 + 1.12 * noise(vec2(x / 30.0, seed))) + min(body * 6.0, 1.0) * (0.35 + 1.1 * (noise(vec2(x / 7.0, seed + 9.0)) - 0.4));
}
// The lip that is folded back there, px. It ends in a ragged edge: large bites, small ones, and fibers.
float lip(float x, float body, float most, float seed) {
	float bite = noise(vec2(x / 15.0, seed + 33.0));
	return min(body * 2.5, 1.0) * max((most + 1.0) * (0.35 + 2.5 * bite * bite) + (noise(vec2(x / 4.5, seed + 44.0)) - 0.5) * most * 0.8 + (noise(vec2(x / 1.7, seed + 55.0)) - 0.5) * most * 0.3, 0.0);
}
// From how much light there is to a color: that of the surface, then of light that comes through it, then of
// the light itself.
vec3 tone(vec3 surface, vec3 light) {
	vec3 c = mix(surface, uSmoke, smoothstep(0.03, 0.28, light));
	c = mix(c, uHaze, 0.8 * smoothstep(0.16, 0.42, light));
	c = mix(c, uHot, smoothstep(0.32, 0.62, light));
	c = mix(c, uGold, smoothstep(0.55, 0.92, light));
	return mix(c, uWhite, smoothstep(0.84, 1.25, light));
}
vec4 point(int one, int i) { return texelFetch(uPoints, ivec2(i, one), 0); }
// How bright it is to the eye, as contrast is measured.
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 screen(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float brightness(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// The same, for behind the words: pale ones keep to the deeper colors of the light, and dark ones to what is
// bright enough.
vec3 readable(vec3 surface, vec3 light) {
	float ink = brightness(linear(uInk)), room = brightness(linear(uRoom));
	if (ink > room) {
		vec3 c = linear(tone(surface, 0.62 * (1.0 - exp(-light / 0.62))));
		float most = (ink + 0.05) / ${READABLE} - 0.05, knee = most * 0.6, much = brightness(c);
		if (much > knee) c *= (knee + (most - knee) * (1.0 - exp((knee - much) / (most - knee)))) / much;
		return screen(c);
	}
	vec3 c = linear(tone(surface, light));
	float least = (ink + 0.05) * ${READABLE} - 0.05, much = brightness(c);
	if (much < least) c = mix(c, linear(uRoom), (least - much) / (room - much));
	return screen(c);
}
// What comes through the opening at x and goes on for beyond px, for red, green and blue a little apart.
vec3 shaft(float x, float body, float gape, float most, float beyond, float reach, int which) {
	float soft = clamp(beyond / (reach * 0.36 + 44.0), 0.0, 1.0);
	vec3 part = x + vec3(-1.0, 0.0, 1.0) * (0.18 + 1.1 * soft), much;
	for (int c = 0; c < 3; c++) {
		float fine = noise(vec2(part[c] / 3.2, float(which % 131) + uTime * 0.10)), mid = noise(vec2(part[c] / 8.0, float(which % 71) + uTime * 0.07)), large = noise(vec2(part[c] / 27.0, float(which % 37) - uTime * 0.05));
		much[c] = (0.30 + 1.05 * large * large) * (0.26 + 0.95 * mid * mid + 1.55 * pow(fine, 4.0) * (1.0 - 0.45 * soft));
	}
	float further = 0.45 + 1.25 * noise(vec2(x / 13.0, float(which % 59) + uTime * 0.06));
	float through = clamp((edge(x, body, most, float(which % 211)) + edge(x, body, most, float(which % 211) + 57.0) + gape * 2.0) / (2.0 * most), 0.0, 1.3);
	return much * through * (0.40 * exp(-max(beyond, 0.0) / 11.0) + 0.60 * exp(-max(beyond, 0.0) / ((reach * 0.15 + 22.0) * further))) * smoothstep(1.0, 0.5, soft) * smoothstep(-most, most * 0.5, beyond);
}
// The place on a tear that is nearest to here, off px away: its light, the shade it puts on the surface around it
// (above 0 where it faces the lamp of the room), how much of the back of the surface shows here and how that is
// lit, whether it is open here, whether the letters on it are gone here, and how far it was pushed aside, px.
void place(vec2 px, vec2 off, int one, int near, float t, float x, float most, float flap, int count, int which, inout vec3 light, inout float shade, inout vec2 back, inout float opened, inout float gone, inout vec2 push) {
	vec4 a = point(one, near - 1), b = point(one, near), from;
	vec2 way = normalize(b.xy - a.xy + vec2(0.001, 0.0));
	vec2 wayA = near > 1 ? normalize(b.xy - point(one, near - 2).xy + vec2(0.001, 0.0)) : way, wayB = near < count - 1 ? normalize(point(one, near + 1).xy - a.xy + vec2(0.001, 0.0)) : way;
	vec2 along = normalize(mix(wayA, wayB, t) + vec2(0.001, 0.0)), across = vec2(-along.y, along.x);
	float before = opened, body = mix(a.z, b.z, t), open = min(body * 2.0, 1.0), wide = most * min(body * 1.5, 1.0), grain = float(which % 173);
	vec2 wider = gapes(px, from);
	float gape = from.w * wider.y * smoothstep(46.0, 0.0, wider.x);
	// It doesn't run straight: the surface gives way to one side and then the other.
	float astray = min(body * 2.5, 1.0) * (flap + 1.5) * (1.8 * (noise(vec2(x / 38.0, grain)) - 0.5) + 0.8 * (noise(vec2(x / 11.0, grain + 5.0)) - 0.5) + 0.4 * (noise(vec2(x / 4.0, grain + 11.0)) - 0.5));
	off -= across * astray;
	float n = dot(off, across), side = n < 0.0 ? 0.0 : 1.0, away = length(off), seed = float(which % 211) + side * 57.0;
	float gap = edge(x, body, most, seed), d = min(away - gap, wider.x), fold = lip(x, body, flap, seed) * (1.0 + gape / 50.0), past = d - fold; // d is below 0 in the opening
	float lamp = dot(off / max(away, 0.001), normalize(vec2(-0.55, -0.85))); // the lamp of the room is at the upper left
	float hole = smoothstep(0.6, -0.6, d) * smoothstep(0.0, 0.06, body), folded = smoothstep(0.6, -0.6, past) * (1.0 - hole) * smoothstep(0.3, 1.5, fold) * (1.0 - opened), lifted = min(open * body * 3.0, 1.0);

	// The lip is round where it folds over the opening, and flat where it ends, in pale fibers.
	float v = clamp(d / max(fold, 0.5), 0.0, 1.0), pale = smoothstep(-2.6, -0.4, past) * (0.35 + 0.65 * noise(vec2(x / 1.6, d * 0.8)));
	back.x *= 1.0 - hole;
	back = mix(back, vec2(1.0, 0.80 + 0.36 * sin(v * 2.6) + 0.30 * lamp * (0.4 + v) + 0.70 * pale + 0.14 * (noise(vec2(x / 7.0, d / 3.0)) - 0.5)), folded);
	shade -= (1.0 - hole) * (1.0 - folded) * (1.0 - opened) * 0.26 * lifted * exp(-max(past, 0.0) / 2.4);
	// Around what comes through the surface is pushed out, like cloth.
	shade += (1.0 - hole) * (1.0 - folded) * (1.0 - opened) * lamp * 0.42 * min(gape / 24.0, 1.0) * exp(-max(past, 0.0) / (7.0 + gape * 0.7));
	opened = max(opened, hole);
	// Its two sides come apart by as much as it opens, and less and less further away.
	float yields = max(1.0 - max(d, 0.0) / (56.0 - gap), 0.0); // nothing of that is left ${BESIDE} px from it
	push += off / max(away, 0.001) * (gap + gape * 0.5) * 0.8 * yields * yields;
	gone = max(gone, smoothstep(0.6, -0.6, past) * smoothstep(0.0, 0.06, body)); // in the opening, and under the lip

	// The light in the opening is too much for the eye, and spills over its edges.
	// Where it is wide enough it can be looked into, behind a bright rim that is thin here and broad there.
	float rim = 3.0 + 9.0 * noise(vec2(x / 21.0, seed + 31.0)), depth = smoothstep(0.0, -clamp(gap * 0.75, 1.4, 4.0), d), into = smoothstep(rim * 0.15, rim, -d);
	light += hole * (1.0 - before) * smoothstep(0.02, 0.30, open) * mix(1.05 + 1.1 * depth, into > 0.0 ? beyond(px, uTears[one * 2].xy, from, gape, grain) : 0.0, into);
	light += (1.0 - hole) * open * smoothstep(0.0, 0.5, body) * (0.56 * exp(-max(d, 0.0) / (0.9 + wide * 0.06)) + 0.15 * exp(-max(d, 0.0) / (2.0 + wide * 0.5)));
	// It catches the round of the lip, and shines through it, and through the surface next to it.
	light += folded * open * (0.26 * exp(-max(d, 0.0) / (1.3 + fold * 0.14)) + 0.07 * (1.0 - 0.6 * v) + 0.06 * pale);
	light += (1.0 - hole) * open * body * (0.09 * exp(-max(d, 0.0) / (5.0 + wide * 1.4)));
}
// One tear, with the light that goes out from it.
void tear(vec2 px, int one, inout vec3 light, inout float shade, inout vec2 back, inout float opened, inout float gone, inout vec2 push) {
	vec4 about = uTears[one * 2], sizes = uTears[one * 2 + 1];
	int which = int(about.z), count = int(about.w), nearest = 1, other = 1;
	if (count < 2) return;
	float most = clamp(2.2 + sizes.z * 0.026, 3.4, 11.0), flap = clamp(1.6 + sizes.z * 0.012, 2.0, 5.4), reach = min(sizes.z, 300.0), beside = uGapes[1].z > 0.0 ? ${BESIDE + WIDER}.0 : ${BESIDE}.0, furthest = max(reach * 0.36 + 44.0, beside); // as far as shaft() goes
	int next = int(beside) / ${APART}; // so many points further on it is another stretch of it

	// Along all of it: the nearest place, the nearest one on another stretch of it, which may cross here, and where the light goes through on its way here. The lamp behind the
	// surface is at about.xy.
	vec2 view = px - about.xy, off = vec2(0.0), offOther = off;
	float from = length(view), best = 1e9, bestOther = 1e9, t = 0.0, x = 0.0, tOther = 0.0, xOther = 0.0;
	view /= max(from, 0.001);
	vec3 shafts = vec3(0.0);
	// The shadow of the lips, all of them together: away from the lamp of the room, which is at the upper left.
	float shadow = 0.0, blur = 4.0 + flap * 1.8;
	vec2 shifted = px - vec2(0.45, 0.80) * (2.0 + most * 0.7 + flap * 0.8);
	for (int part = 0; part * ${PART} < count - 1; part++) {
		vec4 circle = point(one + ${MOST}, part), a = point(one, part * ${PART}), b;
		// Nothing of it comes this far, or only its light does, and that goes by.
		float apart = distance(px, circle.xy) - circle.z;
		if (apart > furthest || (apart > beside && abs(turned(view, circle.xy - about.xy)) > circle.z)) continue;
		float at = sizes.x + float(part) * ${PART * APART}.0, before = turned(view, a.xy - about.xy);
		for (int i = part * ${PART} + 1; i <= min((part + 1) * ${PART}, count - 1); i++) {
			b = point(one, i);
			float span = i == count - 1 ? sizes.y : ${APART}.0, after = turned(view, b.xy - about.xy);
			vec2 way = b.xy - a.xy, q = px - a.xy;
			float k = clamp(dot(q, way) / max(dot(way, way), 0.01), 0.0, 1.0);
			q -= way * k;
			float far = dot(q, q);
			if (far < best) {
				if (i - nearest > next) { bestOther = best; offOther = off; tOther = t; other = nearest; xOther = x; }
				best = far; off = q; t = k; nearest = i; x = at + k * span;
			} else if (i - nearest > next && far < bestOther) { bestOther = far; offOther = q; tOther = k; other = i; xOther = at + k * span; }
			if (before * after < 0.0) {
				float s = before / (before - after), beyond = from - dot(mix(a.xy, b.xy, s) - about.xy, view), body = mix(a.z, b.z, s);
				// Little of it gets through where it comes along the tear.
				if (beyond > -most && beyond < min(from, furthest) && body > 0.01) shafts += shaft(at + s * span, body, gapeAt(mix(a.xy, b.xy, s)), most, beyond, reach, which) * smoothstep(0.04, 0.60, abs(turned(view, normalize(way)))) * mix(a.w, b.w, s);
			}
			vec2 r = shifted - mix(a.xy, b.xy, 0.5);
			shadow += (a.z + b.z) * 0.5 * span / (1.77 * blur) * exp(-dot(r, r) / (blur * blur));
			before = after;
			at += span;
			a = b;
		}
	}
	light += shafts;
	if (best < beside * beside) place(px, off, one, nearest, t, x, most, flap, count, which, light, shade, back, opened, gone, push);
	if (bestOther < beside * beside) place(px, offOther, one, other, tOther, xOther, most, flap, count, which, light, shade, back, opened, gone, push);
	shade -= (1.0 - opened) * (1.0 - back.x) * 0.56 * min(shadow, 1.0);
}
void main() {
	vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uSize;
	vec3 light = vec3(0.0);
	float shade = 0.0, opened = 0.0, gone = 0.0;
	vec2 back = vec2(0.0), push = vec2(0.0);
	for (int i = 0; i < ${MOST}; i++) tear(px, i, light, shade, back, opened, gone, push);
	light = 1.5 * (1.0 - exp(-light * 0.95)); // the more there is, the slower it grows
	shade = clamp(shade, -0.6, 0.6);
	float bright = dot(uRoom, vec3(0.3, 0.59, 0.11));
	vec3 surface = shade > 0.0 ? mix(uRoom, vec3(1.0), shade * 0.42) : uRoom * (1.0 + shade * mix(1.1, 0.75, smoothstep(0.2, 0.7, bright)));
	// Its back is paler.
	surface = mix(surface, clamp(mix(uRoom, vec3(1.0), mix(0.17, 0.46, smoothstep(0.2, 0.7, bright))) * back.y, 0.0, 1.0), back.x);
	vec3 c = tone(surface, light);
	// It comes out behind the words as well, but close to the letters not so bright that they can't be read.
	push = clamp(push, -${PUSH}.0, ${PUSH}.0);
	float near = texture(uWords, (px - push) / uSize).r * (1.0 - gone);
	if (near > 0.0) c = mix(c, readable(surface, light), smoothstep(0.0, 1.0, near));
	color = vec4(c, 1.0);
	torn = vec4((push / ${PUSH}.0 * 511.0 + 512.0) / 1023.0, 1.0 - gone, 1.0);
}`;

// The grain by itself, from -1 to 1, drawn once for each size.
const SPECKS = `#version 300 es
precision highp float;
precision highp int;
uniform float uDots, uCoarse; // dots to a px, and how coarse the grain is, px
out vec4 color;
${CHANCE}void main() {
	float near = exp(-1.0 / (2.0 * uCoarse * uCoarse * uDots * uDots)), grain = 0.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) grain += (chance(ivec2(gl_FragCoord.xy) + ivec2(x, y) + 1) - 0.5) * (x == 0 ? 1.0 : near) * (y == 0 ? 1.0 : near);
	color = vec4(0.5 + 0.5 * 0.60 * grain / (1.0 + 2.0 * near * near), 0.0, 0.0, 1.0);
}`;

// The two together, and the letters on top where they are torn. The grain is strongest in the middle tones.
const FINISH = `#version 300 es
precision highp float;
uniform highp sampler2D uPicture, uGrains, uTorn, uLetters;
uniform vec2 uGrain, uSize; // GRAIN, and px
uniform vec3 uInk;
uniform float uPrinted; // 1 when the letters are drawn here
in vec2 vUv;
out vec4 color;
void main() {
	vec3 c = texture(uPicture, vUv).rgb;
	float grain = texelFetch(uGrains, ivec2(gl_FragCoord.xy), 0).r * 2.0 - 1.0, tone = dot(c, vec3(0.3, 0.59, 0.11));
	c += grain * mix(uGrain.x, uGrain.y, smoothstep(0.02, 0.35, tone) * smoothstep(1.15, 0.45, tone));
	c = clamp(c, 0.0, 1.0);
	if (uPrinted > 0.0) {
		vec3 torn = texture(uTorn, vUv).xyz;
		vec2 push = (torn.xy * 1023.0 - 512.0) / 511.0 * ${PUSH}.0;
		c = mix(c, uInk, texture(uLetters, vec2(vUv.x, 1.0 - vUv.y) - push / uSize).a * torn.z);
	}
	color = vec4(c, 1.0);
}`;

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

function program(gl, vertex, fragment) {
	const made = gl.createProgram();
	for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
		const shader = gl.createShader(type);
		gl.shaderSource(shader, text);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
		gl.attachShader(made, shader);
	}
	gl.linkProgram(made);
	if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made));
	const at = {};
	for (let i = 0; i < gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS); i++) {
		const { name, type } = gl.getActiveUniform(made, i);
		at[name] = [gl.getUniformLocation(made, name), type];
	}
	return { made, at };
}
function put(gl, { made, at }, values) {
	gl.useProgram(made);
	const how = { [gl.SAMPLER_2D]: "uniform1i", [gl.FLOAT]: "uniform1f", [gl.FLOAT_VEC2]: "uniform2fv", [gl.FLOAT_VEC3]: "uniform3fv", [gl.FLOAT_VEC4]: "uniform4fv" };
	for (const [name, value] of Object.entries(values)) if (at[name]) gl[how[at[name][1]]](at[name][0], value);
}

// colors: one for each of the parts, "#rrggbb".
// words: which of the panel's words and icons there are, see words.js.
// signal: ends it, when something else takes its place.
export function mountStreaks({ canvas, words: chosen, colors, signal }) {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
	if (!gl) return null;
	const panel = canvas.parentElement, pull = createPull(), words = createWords({ panel, ...chosen });
	// Each texture stays in a place of its own: the picture in 0, the grain in 1, the points of the tears in 2, the soft
	// edges of the letters in 3, where the surface is torn in 4, and the letters in 5.
	const texture = (place) => {
		const made = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0 + place);
		gl.bindTexture(gl.TEXTURE_2D, made);
		for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
		return made;
	};
	let glow, finish, specks, picture, grains, places, torn, frame, both;
	function build() {
		gl.bindVertexArray(gl.createVertexArray());
		[picture, grains, , torn, , places] = [0, 1, 3, 4, 5, 2].map(texture);
		for (const one of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, one, gl.NEAREST); // or it can't be read
		[frame, both] = [0, 1].map(() => gl.createFramebuffer());
		glow = program(gl, QUAD, PICTURE);
		finish = program(gl, QUAD, FINISH);
		specks = program(gl, QUAD, SPECKS);
	}
	build();
	const drawOn = (made, wide, high) => {
		gl.bindFramebuffer(gl.FRAMEBUFFER, made.length ? (made.length > 1 ? both : frame) : null);
		made.forEach((one, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, one, 0));
		if (made.length > 1) gl.drawBuffers(made.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
		gl.viewport(0, 0, wide, high);
	};

	const tones = colors.map(rgb);
	let size = null, step = 0, clock = 0, last = 0, counted = 0, frames = 0, raf = 0, slow = false, printed = false;

	function measure() {
		const { clientWidth: width, clientHeight: height } = panel;
		if (!width || !height) return;
		const screen = window.devicePixelRatio || 1, dots = screen / Math.ceil(screen / FINEST), w = Math.ceil(width * dots), h = Math.ceil(height * dots);
		if (canvas.width !== w || canvas.height !== h || !size) {
			Object.assign(canvas, { width: w, height: h });
			gl.activeTexture(gl.TEXTURE1);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null);
			drawOn([grains], w, h);
			put(gl, specks, { uDots: dots, uCoarse: COARSE });
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
		Object.assign(canvas.style, { width: `${w / dots}px`, height: `${h / dots}px` }); // up to a dot past the panel's edge, to stay in step
		size = { width, height, dots };
		size.picture = [width, height].map((one) => Math.ceil(one * Math.min(dots, DOTS[step])));
		for (const place of [gl.TEXTURE0, gl.TEXTURE4]) {
			gl.activeTexture(place);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, ...size.picture, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null); // ten bits, or slow fades show steps
		}
		if (!pull.isIdle()) read();
		if (printed) print();
		draw();
	}
	function draw() {
		if (!size) return;
		drawOn([picture, torn], ...size.picture);
		// The surface, and the light where there is some.
		gl.clearBufferfv(gl.COLOR, 0, [...tones[0], 1]);
		gl.clearBufferfv(gl.COLOR, 1, [512 / 1023, 512 / 1023, 1, 1]);
		if (!pull.isIdle()) light();
		if (!printed && !pull.isIdle() && pull.touches(words.boxes(), NEAR)) swap(true);
		if (printed && pull.isIdle()) swap(false);
		drawOn([], canvas.width, canvas.height);
		put(gl, finish, { uPicture: 0, uGrains: 1, uTorn: 4, uLetters: 5, uPrinted: printed ? 1 : 0, uInk: tones[parts.indexOf("ink")], uSize: [canvas.width / size.dots, canvas.height / size.dots], uGrain: GRAIN.map((one) => one * (phone.matches ? ON_PHONE : 1)) });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}
	function light() {
		const [left, top, right, bottom] = pull.box(), dots = size.picture[0] / size.width;
		gl.enable(gl.SCISSOR_TEST);
		gl.scissor(Math.floor(left * dots), Math.floor((size.height - bottom) * dots), Math.ceil((right - left) * dots), Math.ceil((bottom - top) * dots));
		const values = { uSize: [size.width, size.height], uTime: clock, "uTears[0]": pull.tears(), "uGapes[0]": pull.gapes(), uPoints: 2, uWords: 3 };
		parts.forEach((part, i) => { values[inShader(part)] = tones[i]; });
		gl.activeTexture(gl.TEXTURE2);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, POINTS, MOST * 2, 0, gl.RGBA, gl.FLOAT, pull.points());
		put(gl, glow, values);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.disable(gl.SCISSOR_TEST);
	}
	function read() {
		gl.activeTexture(gl.TEXTURE3);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, words.edges());
	}
	function print() {
		gl.activeTexture(gl.TEXTURE5);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, gl.ALPHA, gl.UNSIGNED_BYTE, words.letters(canvas.width, canvas.height, size.dots));
	}
	// A tear that gets to the letters takes them along: they are drawn in the picture, and those of the page
	// can't be seen until it has closed. For one frame there are both, so there is never neither.
	function swap(next) {
		if (next) {
			print();
			printed = true;
			requestAnimationFrame(() => { if (printed) panel.classList.add("is-torn"); });
		} else if (panel.classList.contains("is-torn")) {
			panel.classList.remove("is-torn");
			requestAnimationFrame(() => {
				if (!pull.isIdle()) return panel.classList.add("is-torn");
				printed = false;
				draw();
			});
		}
	}
	// Every second: does it keep up? If not, it is drawn with fewer dots.
	function keepUp(now) {
		frames++;
		if (now - counted < 1000) return;
		const again = slow;
		slow = (frames * 1000) / (now - counted) < TOO_SLOW;
		frames = 0;
		counted = now;
		if (slow && again && step < DOTS.length - 1) {
			step++;
			measure();
		}
	}
	function tick() {
		const now = performance.now(), passed = (now - last) / 1000, elapsed = Math.min(passed, 0.05);
		last = now;
		clock += elapsed;
		keepUp(now);
		pull.step(elapsed, passed);
		draw();
		raf = pull.isIdle() ? 0 : requestAnimationFrame(tick);
	}
	// It only runs while there is something to see.
	function wake() {
		if (!motionOk) {
			if (signal?.aborted) return;
			const now = performance.now();
			pull.step(2, (now - last) / 1000); // long enough for it to be done
			last = now;
			return draw();
		}
		if (raf || document.hidden || signal?.aborted) return;
		last = counted = performance.now();
		frames = 0;
		raf = requestAnimationFrame(tick);
	}
	const resized = new ResizeObserver(measure);
	resized.observe(panel);
	document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); raf = 0; if (!pull.isIdle()) wake(); }, { signal });
	// A phone can take the graphics away while the page is in the background. It gives them back if asked.
	canvas.addEventListener("webglcontextlost", (event) => {
		event.preventDefault();
		cancelAnimationFrame(raf);
		raf = 0;
		printed = false;
		panel.classList.remove("is-torn"); // the page's own letters are all there is now
	}, { signal });
	canvas.addEventListener("webglcontextrestored", () => { build(); size = null; measure(); if (!pull.isIdle()) wake(); }, { signal });
	signal?.addEventListener("abort", () => {
		cancelAnimationFrame(raf);
		resized.disconnect();
		printed = false;
		panel.classList.remove("is-torn");
	});
	measure();
	return {
		press(at) { read(); pull.press(at); wake(); },
		drag(at) { pull.drag(at); wake(); },
		gape(at, wide, high, turn) { pull.gape(at, wide, high, turn); wake(); }, // something comes through here, see pull.js
		glow: () => pull.glow(),
		// stays: the seconds until it closes
		release(stays = STAYS) {
			wake();
			pull.release(stays);
			if (!motionOk) setTimeout(wake, stays * 1000 + 50); // nothing slips away: then it is gone at once
		},
		// for the tests: seconds that go by, whatever the clock says
		pass(seconds) { cancelAnimationFrame(raf); raf = 0; for (let t = 0; t < seconds; t += 0.016) { clock += 0.016; pull.step(0.016); } draw(); },
	};
}
