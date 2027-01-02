// What the graphics chip draws of the tears (pull.js), in two steps. First the light that goes out from them, one piece of a tear at a time: that has no edges, so few dots
// are enough. Then the openings, in squares that only look at the pieces that come near to them (see squares() in pull.js).
import { APART, MOST, POINTS } from "./pull.js?v=13";
import { GIVES, RAGGED } from "./ragged.js?v=2";

export const parts = ["room", "smoke", "haze", "hot", "gold", "white", "ink"]; // --flame-… of the theme: darker to hotter, then the words
export const inShader = (part) => `u${part[0].toUpperCase()}${part.slice(1)}`; // room is uRoom
export const BESIDE = 64, CLOSE = 46; // px from a tear, as far as it pushes letters aside, and as far as the surface looks different
export const PUSH = 12; // px that the surface is pushed aside, at most
const READABLE = "4.9"; // to 1, the contrast of the words with the light behind them. A little over 4.5, for the grain
const BRIGHTEST = "2.0"; // the most light that the picture of it can hold

export const TONE = `uniform vec3 ${parts.map(inShader).join(", ")};
// From how much light there is to a color: that of the surface, then of light that comes through it, then of
// the light itself.
vec3 tone(vec3 surface, vec3 light) {
	vec3 c = mix(surface, uSmoke, smoothstep(0.03, 0.28, light));
	c = mix(c, uHaze, 0.8 * smoothstep(0.16, 0.42, light));
	c = mix(c, uHot, smoothstep(0.32, 0.62, light));
	c = mix(c, uGold, smoothstep(0.55, 0.92, light));
	return mix(c, uWhite, smoothstep(0.84, 1.25, light));
}
`;
const TEARS = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uSize;
uniform vec4 uTears[${MOST * 2}]; // see tears() in pull.js
uniform highp sampler2D uPoints; // see points() there
vec4 point(int one, int i) { return texelFetch(uPoints, ivec2(i, one), 0); }
float turned(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
vec4 onScreen(vec2 px) { return vec4(px.x / uSize.x * 2.0 - 1.0, 1.0 - px.y / uSize.y * 2.0, 0.0, 1.0); }
// Two triangles for each square that is drawn: which corner this is, 0 or 1 across and down.
vec2 corner(int i) { return vec2(i == 1 || i == 3 || i == 4, i == 2 || i == 4 || i == 5); }
`;
// As far as the light of a tear of this length goes, px.
export const reaches = (long) => Math.max(Math.min(long, 300) * 0.36 + 44, BESIDE);
const REACH = `float reaches(float long_) { return max(min(long_, 300.0) * 0.36 + 44.0, ${BESIDE}.0); }
`;

// The light of one tear. It goes out from each piece of it, away from the lamp that is behind the surface.
export const BEAMS = `${TEARS}${RAGGED}${REACH}uniform float uOne;
flat out vec4 vA, vB;
flat out vec2 vAlong; // how far along the tear the piece begins, and how long it is, px
out vec2 vPx;
void main() {
	int one = int(uOne), i = gl_VertexID / 6 + 1;
	vec4 about = uTears[one * 2], sizes = uTears[one * 2 + 1];
	vec2 to = corner(gl_VertexID % 6);
	vA = point(one, i - 1);
	vB = point(one, i);
	vAlong = vec2(sizes.x + float(i - 1) * ${APART}.0, i == int(about.w) - 1 ? sizes.y : ${APART}.0);
	vec2 at = to.x > 0.5 ? vB.xy : vA.xy;
	vPx = at + normalize(at - about.xy) * (to.y > 0.5 ? reaches(sizes.z) : -widest(sizes.z));
	gl_Position = max(vA.z, vB.z) * max(vA.w, vB.w) > 0.001 ? onScreen(vPx) : vec4(2.0, 2.0, 0.0, 1.0);
}`;
export const BEAM = `${TEARS}${RAGGED}${REACH}uniform float uOne, uTime;
flat in vec4 vA, vB;
flat in vec2 vAlong;
in vec2 vPx;
out vec4 color;
// What comes through the opening at x and goes on for beyond px, for red, green and blue a little apart. pass: how much something is in its way.
vec3 shaft(float x, float body, float pass, float most, float beyond, float reach, int which) {
	float soft = clamp(beyond / (reach * 0.36 + 44.0), 0.0, 1.0);
	vec3 part = x + vec3(-1.0, 0.0, 1.0) * (0.18 + 1.1 * soft), much;
	for (int c = 0; c < 3; c++) {
		float fine = noise(vec2(part[c] / 3.2, float(which % 131) + uTime * 0.10)), mid = noise(vec2(part[c] / 8.0, float(which % 71) + uTime * 0.07)), large = noise(vec2(part[c] / 27.0, float(which % 37) - uTime * 0.05));
		much[c] = (0.30 + 1.05 * large * large) * (0.26 + 0.95 * mid * mid + 1.55 * pow(fine, 4.0) * (1.0 - 0.45 * soft));
	}
	float further = 0.45 + 1.25 * noise(vec2(x / 13.0, float(which % 59) + uTime * 0.06));
	float through = clamp((edge(x, body, most, float(which % 211)) + edge(x, body, most, float(which % 211) + 57.0)) / (2.0 * most), 0.0, 1.2) * (1.0 - 0.75 * pass);
	return much * through * (0.40 * exp(-max(beyond, 0.0) / 11.0) + 0.60 * exp(-max(beyond, 0.0) / ((reach * 0.15 + 22.0) * further))) * smoothstep(1.0, 0.5, soft) * smoothstep(-most, most * 0.5, beyond);
}
void main() {
	vec4 about = uTears[int(uOne) * 2], sizes = uTears[int(uOne) * 2 + 1];
	float most = widest(sizes.z), from = length(vPx - about.xy);
	vec2 view = (vPx - about.xy) / max(from, 0.001);
	// Where the light goes through the tear on its way here.
	float before = turned(view, vA.xy - about.xy), after = turned(view, vB.xy - about.xy), s = clamp(before / (abs(before - after) > 0.0001 ? before - after : 1.0), 0.0, 1.0);
	vec4 through = mix(vA, vB, s);
	float beyond = from - dot(through.xy - about.xy, view);
	// Little of it gets through where it comes along the tear.
	vec3 light = shaft(vAlong.x + s * vAlong.y, through.z, passes(through.xy), most, beyond, min(sizes.z, 300.0), int(about.z)) * smoothstep(0.04, 0.60, abs(turned(view, normalize(vB.xy - vA.xy + vec2(0.001, 0.0))))) * through.w;
	color = vec4(light / ${BRIGHTEST}, 1.0);
}`;

// The squares, and what is in them.
export const SQUARES = `${TEARS}uniform float uSquare; // px
flat out int vFirst;
out vec2 vPx;
void main() {
	int k = gl_VertexID / 6;
	vec4 square = texelFetch(uPoints, ivec2(k % ${POINTS}, ${MOST} + k / ${POINTS}), 0);
	vFirst = int(square.z);
	vPx = (square.xy + corner(gl_VertexID % 6)) * uSquare;
	gl_Position = onScreen(vPx);
}`;
export const OPENINGS = `${TEARS}${RAGGED}uniform float uTime;
${TONE}uniform sampler2D uBeams, uWords; // the light, and words.js
flat in int vFirst;
in vec2 vPx;
layout(location = 0) out vec4 color;
layout(location = 1) out vec4 torn; // for the letters: how far the surface was pushed aside here, and whether it still shows
// What can be seen through the opening, where it is wide enough: light without an end.
float beyond(vec2 px, vec2 lamp, float grain) {
	vec2 view = px - lamp;
	float mist = noise(px / 30.0 + vec2(uTime * 0.30, grain)), rays = noise(vec2(atan(view.y, view.x) * 34.0 + grain, uTime * 0.16));
	return 1.02 + 0.4 * mist * mist + 0.5 * rays * rays * rays;
}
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
// The opening. It is what all stretches of all tears make together, also where they cross: d is how far its edge is from here, px, and below 0 in it. Then how
// far the one is open there that is nearest, how far tears of its length open and fold back, how much something is in its way, which it is, how far along it that is, px,
// and the way from its middle to here.
struct Opening { float d, body, most, flap, pass, x; int one; vec2 off; };
// Another stretch of it. near: the point that comes after the place on that which is nearest to here.
void join(inout Opening all, vec2 px, int one, int near, float start, float most, float flap, vec4 about, float end) {
	int count = int(about.w), which = int(about.z);
	vec2 a, b, way, from, to, tiny = vec2(0.001, 0.0);
	vec4 first, second;
	float span, t;
	// The lines across it at both points, which it shares with the parts next to it: how far it is from the one to the other. Around a bend that is smooth, where the nearest place would jump.
	for (int tries = 0; tries < 2; tries++) {
		first = point(one, near - 1); second = point(one, near);
		a = first.xy; b = second.xy;
		span = max(distance(a, b), 0.01);
		way = (b - a) / span;
		from = near > 1 ? normalize(way + normalize(a - point(one, near - 2).xy + tiny) + tiny) : way;
		to = near < count - 1 ? normalize(way + normalize(point(one, near + 1).xy - b + tiny) + tiny) : way;
		float passed = dot(px - a, from), ahead = dot(b - px, to);
		t = abs(passed + ahead) > 0.01 ? passed / (passed + ahead) : 0.5;
		if (passed + ahead < 0.0) t = clamp(dot(px - a, way) / span, 0.0, 1.0);
		int next = t > 1.0 ? min(near + 1, count - 1) : t < 0.0 ? max(near - 1, 1) : near;
		if (tries > 0 || next == near) break;
		near = next;
	}
	float over = (t > 1.0 && near < count - 1) || (t < 0.0 && near > 1) ? max(t - 1.0, -t) * span : 0.0; // it belongs to a part that is further on
	t = clamp(t, 0.0, 1.0);
	float x = start + (float(near - 1) + t * (near == count - 1 ? end / ${APART}.0 : 1.0)) * ${APART}.0, body = mix(first.z, second.z, t), pass = passes(mix(a, b, t));
	vec2 along = normalize(mix(from, to, t)), across = vec2(-along.y, along.x), aside = vec2(-way.y, way.x), off = px - mix(a, b, t);
	off -= aside * curved(t, dot(from, aside) / max(dot(from, way), 0.3), dot(to, aside) / max(dot(to, way), 0.3)) * span + across * astray(x, body, flap, float(which % 173));
	float d = length(off) - edge(x, body, most, float(which % 211) + (dot(off, across) < 0.0 ? 0.0 : 57.0)) - bitten(px, body) - ${GIVES}.0 * pass * min(body * 4.0, 1.0) + over;
	// From one stretch to the next it goes on as it was. Where a tear crosses itself or another one, the two flow together.
	float more = clamp(0.5 + (all.d - d) / 12.0, 0.0, 1.0), joined = one == all.one && abs(x - all.x) < ${BESIDE * 1.5}.0 ? min(all.d, d) : mix(all.d, d, more) - 6.0 * more * (1.0 - more);
	all = Opening(joined, mix(all.body, body, more), mix(all.most, most, more), mix(all.flap, flap, more), mix(all.pass, pass, more), more < 0.5 ? all.x : x, more < 0.5 ? all.one : one, mix(all.off, off, more));
}
// What it looks like there: its light, the shade it puts on the surface around it (above 0 where it faces the lamp of the room), how much of the back of the
// surface shows here and how that is lit, whether it is open here, whether the letters on it are gone here, and how far it was pushed aside, px.
void open_(vec2 px, Opening all, inout vec3 light, inout float shade, inout vec2 back, inout float opened, inout float gone, inout vec2 push) {
	float d = all.d, body = all.body, open = min(body * 2.0, 1.0), wide = all.most * min(body * 1.5, 1.0), away = length(all.off), lifted = min(open * body * 3.0, 1.0);
	vec2 outward = all.off / max(away, 0.001);
	// The lip that is folded back there is narrow, and ends in fibers.
	float bite = noise(px / 11.0 + 33.0), fold = max(min(body * 2.5, 1.0) * all.flap * (0.22 + 0.9 * bite * bite + 0.42 * (noise(px / 2.1 + 71.0) - 0.5)), 0.0), past = d - fold; // d is below 0 in the opening
	float lamp = dot(outward, normalize(vec2(-0.55, -0.85))); // the lamp of the room is at the upper left
	float hole = smoothstep(0.6, -0.6, d) * smoothstep(0.03, 0.16, body), folded = smoothstep(0.9, -0.9, past) * (1.0 - hole) * smoothstep(0.2, 1.4, fold);

	// The lip is round where it folds over the opening, and flat where it ends, in pale fibers.
	float v = clamp(d / max(fold, 0.5), 0.0, 1.0), pale = smoothstep(-2.0, -0.2, past) * (0.35 + 0.65 * noise(px / 1.6));
	back = vec2(folded, 0.80 + 0.36 * sin(v * 2.6) + 0.30 * lamp * (0.4 + v) + 0.50 * pale + 0.14 * (noise(px / 5.0) - 0.5));
	shade -= (1.0 - hole) * (1.0 - folded) * 0.26 * lifted * exp(-max(past, 0.0) / 2.4);
	opened = hole;
	// Its two sides come apart by as much as it opens, and less and less further away.
	float yields = max(1.0 - max(d, 0.0) / ${BESIDE - 16}.0, 0.0);
	push = outward * clamp(away - d, 0.0, 14.0) * 0.8 * yields * yields;
	gone = smoothstep(0.6, -0.6, past) * smoothstep(0.0, 0.06, body); // in the opening, and under the lip

	// The light in the opening is too much for the eye, and spills over its edges.
	// Where it is wide enough it can be looked into, behind a bright rim that is thin here and broad there.
	float rim = 3.0 + 9.0 * noise(px / 17.0 + 131.0), depth = smoothstep(0.0, -clamp(wide * 0.6, 1.4, 4.0), d), into = smoothstep(rim * 0.15, rim, -d);
	light += hole * smoothstep(0.02, 0.30, open) * mix(1.05 + 1.1 * depth, into > 0.0 ? beyond(px, uTears[all.one * 2].xy, float(int(uTears[all.one * 2].z) % 173)) : 0.0, into) * (1.0 - 0.14 * all.pass);
	light += (1.0 - hole) * open * smoothstep(0.0, 0.5, body) * (0.56 * exp(-max(d, 0.0) / (0.9 + wide * 0.06)) + 0.15 * exp(-max(d, 0.0) / (2.0 + wide * 0.5)));
	// It catches the round of the lip, and shines through it, and through the surface next to it.
	light += folded * open * (0.26 * exp(-max(d, 0.0) / (1.3 + fold * 0.14)) + 0.07 * (1.0 - 0.6 * v) + 0.06 * pale);
	light += (1.0 - hole) * open * body * (0.09 * exp(-max(d, 0.0) / (5.0 + wide * 1.4)));
}
// One stretch of a tear, from one of its points to another: its part of the opening, and the shadow of its lips.
void stretch(vec2 px, int one, int from, int to, inout Opening all, inout float shadow) {
	vec4 about = uTears[one * 2], sizes = uTears[one * 2 + 1], a = point(one, from - 1), b;
	float most = widest(sizes.z), flap = flaps(sizes.z), blur = 4.0 + flap * 1.8, best = ${BESIDE ** 2}.0;
	vec2 shifted = px - vec2(0.45, 0.80) * (2.0 + most * 0.7 + flap * 0.8); // away from the lamp of the room, which is at the upper left
	int near = 0, count = int(about.w);
	for (int i = from; i <= to; i++) {
		b = point(one, i);
		vec2 way = b.xy - a.xy, q = px - a.xy, r = shifted - mix(a.xy, b.xy, 0.5);
		q -= way * clamp(dot(q, way) / max(dot(way, way), 0.01), 0.0, 1.0);
		float far = dot(q, q);
		if (far < best) { best = far; near = i; }
		shadow += (a.z + b.z) * 0.5 * (i == count - 1 ? sizes.y : ${APART}.0) / (1.77 * blur) * exp(-dot(r, r) / (blur * blur));
		a = b;
	}
	if (near > 0) join(all, px, one, near, sizes.x, most, flap, about, sizes.y);
}
void main() {
	vec2 px = vPx, back = vec2(0.0), push = back;
	vec3 light = texture(uBeams, vec2(px.x / uSize.x, 1.0 - px.y / uSize.y)).rgb * ${BRIGHTEST};
	float shade = 0.0, opened = 0.0, gone = 0.0, shadow = 0.0;
	Opening all = Opening(1e3, 0.0, 1.0, 1.0, 0.0, -1e3, -1, vec2(0.0));
	for (int k = vFirst, tries = 0; k >= 0 && tries < 16; tries++) {
		vec4 one = texelFetch(uPoints, ivec2(k % ${POINTS}, ${MOST} + k / ${POINTS}), 0);
		stretch(px, int(one.x), int(one.y), int(one.z), all, shadow);
		k = int(one.w);
	}
	if (all.d < ${BESIDE}.0) open_(px, all, light, shade, back, opened, gone, push);
	shade -= (1.0 - opened) * (1.0 - back.x) * 0.56 * min(shadow, 1.0);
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
