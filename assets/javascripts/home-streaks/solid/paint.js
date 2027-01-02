// Draws the hard things and the clothes as they stand and lie in the room (view.js), on the graphics chip. They are lit like the pictures of them on a
// phone, by the same four lamps (models/streaks/kit.py). For each of MANY places that light comes from there is a small picture of what stands in
// its way, so that a shadow is soft like in a room: sharp where a thing stands, and wider the higher something is above it.
import { LIGHT, SHOWN } from "../stage.js?v=3";
import { createPrograms } from "../gl.js?v=1";
import { cross, dot, plus, unit } from "./space.js?v=1";
import { FAR, NEAR } from "./view.js?v=2";

const KEYS = 8, MANY = 20; // from so many places comes the light of the main lamp, and from that many all of it
const SHADE = 512, GROUND = [384, 288]; // px, how large the pictures of what is in the way are, and the one of the floor
const BESIDE = 0.4; // m: what is further away than that is far
const ROOM = 0.95, PAST = 0.5; // m: how high things can be in the shade of others, and how far the floor goes on behind the wall
const TILE = 48, ROUGH = [0.07, 0.16, 0.28, 0.42, 0.6, 0.8, 1]; // what mirrors the lamps: px, and how rough it is in each of the pictures of that. One more is for what doesn't mirror
const BRIGHTEST = 12; // more light than that isn't told apart
// dots: that far the pictures of a thing have run into each other where they meet in their file. A racket has its strings there, and would lose the ends of them
const runs = (name, isSmall) => (name.startsWith("racket") ? 1 : isSmall ? 3 : 7);
const NEARER = -0.008, OVER = -0.03; // m: how much nearer to the camera clothes are drawn than they are, and where that is over another garment
const SLOW = /swiftshader|llvmpipe|softpipe|software|basic render/i; // what draws when there is no graphics chip
// The lamps, as seen from in front of a thing: where they are, in times the size of a thing, how wide and high, how strong, and which of the three colors of the picture they are kept in.
const LAMPS = [
	{ at: [-0.9, 1.3, 1.5], wide: [1.3, 0.9], power: 42, which: 0 },
	{ at: [1.5, 0.1, 0.7], wide: [0.35, 1.6], power: 16, which: 1 },
	{ at: [-1.6, -0.5, 0.5], wide: [0.3, 1.4], power: 7, which: 2 },
	{ at: [0.2, 1.5, -0.7], wide: [1.5, 0.4], power: 18, which: 1 },
];
const LEANS = 0.27; // radians. They stand around the things as they did for the pictures, only that a camera that looks down from above sees them from there
const inRoom = ([x, y, z]) => [x, y * Math.cos(LEANS) + z * Math.sin(LEANS), z * Math.cos(LEANS) - y * Math.sin(LEANS)];
// One of some places that are spread evenly over a square, 0 to 1
const spread = (k) => [(0.5 + k * 0.7548776662) % 1, (0.5 + k * 0.5698402910) % 1];
function onLamp({ at, wide }, [u, v]) {
	const way = unit(at), up = unit(plus([0, 0, 1], way, -way[2])), aside = cross(up, way);
	return inRoom(plus(plus(at, aside, (u - 0.5) * wide[0]), up, (v - 0.5) * wide[1]));
}
// Where light comes from: the main lamp, and then all around and above.
const FROM = Array.from({ length: MANY }, (_, k) => {
	if (k < KEYS) return unit(onLamp(LAMPS[0], spread(k)));
	const n = k - KEYS, high = 0.12 + (0.86 * (n + 0.5)) / (MANY - KEYS), turn = n * 2.399963;
	return [Math.cos(turn) * Math.sqrt(1 - high * high), high, Math.sin(turn) * Math.sqrt(1 - high * high)];
});

const SQUARE = `#version 300 es
layout(location = 0) in vec2 aAt; out vec2 vUv;
void main() { vUv = aAt; gl_Position = vec4(aAt * 2.0 - 1.0, 0.0, 1.0); }`;
// Different from one dot to the next, 0 to 1. It hides the steps between two shades that are almost the same.
const NOISE = `float noise() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }`;
// A way, as a place in a square: what is above is in the middle of that.
const FOLD = `
vec2 folded(vec3 d) { d /= abs(d.x) + abs(d.y) + abs(d.z); vec2 q = d.xz; if (d.y < 0.0) q = (1.0 - abs(d.zx)) * vec2(d.x < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0); return q * 0.5 + 0.5; }
vec3 unfolded(vec2 q) { q = q * 2.0 - 1.0; vec3 d = vec3(q.x, 1.0 - abs(q.x) - abs(q.y), q.y); if (d.y < 0.0) d.xz = (1.0 - abs(d.zx)) * vec2(d.x < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0); return normalize(d); }`;
// What mirrors the lamps, for each way that it does, and how rough it is. This is worked out once.
const MIRROR = [SQUARE, `#version 300 es
precision highp float;
in vec2 vUv; out vec4 color;
uniform vec3 uLamps[${LAMPS.length * 3}]; uniform vec4 uGives[${LAMPS.length}]; uniform float uRough[${ROUGH.length + 1}], uWhole[${ROUGH.length + 1}];
${FOLD}
void main() {
	float row = floor(vUv.y * ${ROUGH.length + 1}.0), rough = uRough[int(row)], a = rough * rough;
	vec2 q = vec2(vUv.x, fract(vUv.y * ${ROUGH.length + 1}.0));
	vec3 way = unfolded(clamp((q * ${TILE}.0 - 1.0) / ${TILE - 2}.0, 0.0, 1.0)), sum = vec3(0.0);
	for (int k = 0; k < ${LAMPS.length}; k++) for (int n = 0; n < 144; n++) {
		vec2 on = (vec2(n % 12, n / 12) + 0.5) / 12.0 - 0.5;
		vec3 to = uLamps[k * 3] + uLamps[k * 3 + 1] * on.x + uLamps[k * 3 + 2] * on.y;
		float far = dot(to, to);
		to /= sqrt(far);
		float much = max(dot(way, to), 0.0), shines = max(dot(to, normalize(uLamps[k * 3])), 0.0) * uGives[k].w / 144.0 / far; // how much of what can be seen it is
		if (row < ${ROUGH.length}.0) { float h = dot(way, normalize(way + to)), d = h * h * (a * a - 1.0) + 1.0; much *= a * a / (d * d); }
		sum += uGives[k].rgb * much * shines;
	}
	color = vec4(sqrt(sum / uWhole[int(row)] / ${BRIGHTEST}.0), 1.0);
}`];

// What stands in the way of the light, as seen from where that comes from
const CAST = [`#version 300 es
layout(location = 0) in vec3 aAt; uniform mat4x3 uPlace, uOne;
void main() { vec3 at = uOne * vec4(uPlace * vec4(aAt, 1.0), 1.0); gl_Position = vec4(at.xy, max(at.z, -1.0), 1.0); }`, `#version 300 es
precision mediump float;
void main() {}`];
// How much of the light of the main lamp gets to a place, and of all the other light. n: the way that it faces. What is far away hardly shades it from light that comes
// from everywhere, so only what is near counts for that. uLate: which of the pictures are from the time before, as every other one is then (0 or 1), or -1. And uMoved: how far the
// thing has got since then, m. In those it still is where it was, and would be in its own shadow. So that is looked up so much nearer to the light.
const OPEN = `
uniform mediump sampler2DArrayShadow uShades; uniform mat4x3 uSees[${MANY}]; uniform vec3 uFrom[${MANY}]; uniform int uLate; uniform float uMoved;
float lets(int k, vec3 at, float turn) {
	vec3 q = uSees[k] * vec4(at, 1.0) * 0.5 + 0.5;
	return texture(uShades, vec4(q.xy + vec2(cos(turn), sin(turn)) * ${(0.9 / SHADE).toFixed(6)}, float(k), q.z));
}
vec2 open(vec3 at, vec3 n, float off, float turn) {
	vec2 some = vec2(1e-3), all = vec2(1e-3);
	for (int k = 0; k < ${MANY}; k++) {
		float much = dot(n, uFrom[k]) + 0.02, a = turn + float(k) * 2.399963;
		if (much <= 0.0) continue;
		float one = lets(k, at + uFrom[k] * ((k & 1) == uLate ? off + uMoved / max(much, 0.3) : off), a);
		if (k < ${KEYS}) { some.x += one * much; all.x += much; }
		else { some.y += min(one + 1.0 - lets(k, at + uFrom[k] * (off + ${BESIDE}), a), 1.0) * much; all.y += much; }
	}
	return some / all;
}`;
// The floor, as seen from right above: how much of the main light what is near takes away there, and how much of the other light. And the same for what is high above it
const FLOOR = [SQUARE, `#version 300 es
precision highp float;
in vec2 vUv; out vec4 color; uniform vec4 uGround;
${OPEN}
void main() {
	vec3 at = vec3(uGround.x + vUv.x * uGround.z, 0.0, uGround.y + vUv.y * uGround.w);
	vec3 sum = vec3(0.0);
	vec2 all = vec2(0.0);
	for (int k = 0; k < ${MANY}; k++) {
		float much = uFrom[k].y, far = lets(k, at + uFrom[k] * ${BESIDE}, 0.0), near = max(far - lets(k, at, 0.0), 0.0) * much;
		if (k < ${KEYS}) { sum.xz += vec2(near, (1.0 - far) * much); all.x += much; } else { sum.y += near; all.y += much; }
	}
	color = vec4(sum / all.xyx, 1.0);
}`];
// Light from so many places makes as many edges. These run into each other here, and where there is a sharp one it stays. What is high above makes none.
const SOFT = [SQUARE, `#version 300 es
precision highp float;
in vec2 vUv; out vec4 color; uniform sampler2D uPicture; uniform vec2 uDot;
void main() {
	vec2 here = textureLod(uPicture, vUv, 0.0).xy, sum = here, all = vec2(1.0);
	float high = 0.0, much_ = 0.0;
	for (int k = 0; k < 22; k++) {
		float t = float(k) * 2.399963, r = sqrt((float(k) + 0.5) / 22.0);
		vec2 to = vec2(cos(t), sin(t)) * r * uDot, one = textureLod(uPicture, vUv + to * 7.5, 0.0).xy, off = (one - here) / 0.17, much = exp(-off * off - r * r * 1.1);
		sum += one * much; all += much;
		high += textureLod(uPicture, vUv + to * 31.0, 3.0).z * (1.2 - r); much_ += 1.2 - r;
	}
	sum /= all;
	color = vec4(min(sum.x + high / much_, 1.0), sum.y, 0.0, 1.0);
}`];
// And how that looks in the panel
const GROUNDED = [`#version 300 es
layout(location = 0) in vec2 aAt; uniform mat4 uView; uniform vec4 uGround; out vec2 vUv;
void main() { vUv = aAt; gl_Position = uView * vec4(uGround.x + aAt.x * uGround.z, 0.0, uGround.y + aAt.y * uGround.w, 1.0); }`, `#version 300 es
precision highp float;
in vec2 vUv; out vec4 color; uniform sampler2D uPicture;
${NOISE}
void main() {
	vec2 dark = texture(uPicture, vUv).xy, edge = smoothstep(vec2(0.0), vec2(0.06, 0.16), vUv) * smoothstep(vec2(0.0), vec2(0.06, 0.02), 1.0 - vUv);
	color = vec4(0.0, 0.0, 0.0, max((1.0 - (1.0 - 0.56 * dark.x) * (1.0 - 0.52 * dark.y)) * edge.x * edge.y + (noise() - 0.5) / 255.0, 0.0));
}`];
// A soft spot of light on the floor
const SPOT = [`#version 300 es
layout(location = 0) in vec2 aAt; uniform vec2 uSize; uniform vec4 uBox; out vec2 vAt;
void main() { vAt = aAt * 2.0 - 1.0; vec2 at = uBox.xy + vAt * uBox.zw; gl_Position = vec4(at.x / uSize.x * 2.0 - 1.0, 1.0 - at.y / uSize.y * 2.0, 0.0, 1.0); }`, `#version 300 es
precision highp float;
in vec2 vAt; uniform vec4 uColor; uniform float uSoft; out vec4 color;
${NOISE}
void main() { float a = pow(max(1.0 - dot(vAt, vAt), 0.0), uSoft) * uColor.a; a = max(a + (noise() - 0.5) / 255.0, 0.0); color = vec4(uColor.rgb * a, a); }`];

// A picture that was drawn before, dot by dot: see again()
const AGAIN = [`#version 300 es
layout(location = 0) in vec2 aAt;
void main() { gl_Position = vec4(aAt * 2.0 - 1.0, 0.0, 1.0); }`, `#version 300 es
precision mediump float;
uniform sampler2D uPicture; out vec4 color;
void main() { color = texelFetch(uPicture, ivec2(gl_FragCoord.xy), 0); }`];
// Where something is in front of the cat: see draw(). uCloth: of clothes only where they are higher than that, and nearer, m
const MASK = [`#version 300 es
layout(location = 0) in vec3 aAt; uniform mat4x3 uPlace; uniform mat4 uView; out vec3 vAt;
void main() { vAt = uPlace * vec4(aAt, 1.0); gl_Position = uView * vec4(vAt, 1.0); }`, `#version 300 es
precision highp float;
in vec3 vAt; uniform vec2 uCloth; out vec4 color;
void main() { if (vAt.y < uCloth.x || vAt.z < uCloth.y) discard; color = vec4(0.0); }`];
// The wall that only hides what is behind it: see draw()
const WALL = [`#version 300 es
layout(location = 0) in vec2 aAt; uniform mat4 uView; uniform vec3 uWall;
void main() { float x = (aAt.x - 0.5) * 9.0; gl_Position = uView * vec4(uWall.x + x, aAt.y * 2.5 - 0.05, uWall.y + x * uWall.z, 1.0); }`, `#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(0.0); }`];

// A thing. CLOTH: its points move, and all of it is of the same cloth, but for what is sewn on and shines. uUnder: how far its inside is under its outside at an edge, m. uPush: how much further from
// the camera it counts as than it is, m. That is worked out here, as not every chip does the same when it is asked to do that. And so that it is the same on all of them, no value is without a defined
// result: nothing is divided by 0, and no way has a length of 0.
const THING = (isCloth) => [`#version 300 es
layout(location = 0) in vec3 aAt; layout(location = 1) in vec2 aUv; layout(location = 2) in vec3 aOut; layout(location = 3) in float aShines;
uniform mat4x3 uPlace; uniform mat4 uView; uniform vec2 uSize; uniform float uUnder, uPush;
out vec3 vAt, vOut; out vec2 vUv, vSeen; out float vShines;
void main() {
	vAt = uPlace * vec4(aAt, 1.0)${isCloth ? " - aOut * uUnder * min(aShines * 2.0, 1.0)" : ""}; vUv = aUv; vOut = aOut; vShines = max(aShines * 2.0 - 1.0, 0.0); // see dress.js
	gl_Position = uView * vec4(vAt, 1.0);
	vSeen = (gl_Position.xy / gl_Position.w * vec2(0.5, -0.5) + 0.5) * uSize;${isCloth ? `
	gl_Position.z += ${((2 * FAR * NEAR) / (FAR - NEAR)).toFixed(6)} * uPush / (gl_Position.w + uPush);` : ""}
}`, `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DArray;
in vec3 vAt, vOut; in vec2 vUv, vSeen; in float vShines; out vec4 color;
uniform vec3 uEye;
uniform vec2 uGives; // how bright the main lamp is for it, and the others
uniform vec4 uGlow; // where the light of a tear comes from, and how much of it
uniform sampler2D uMirror;
uniform sampler2DArray uLook; ${isCloth ? "uniform vec3 uTone, uInside; uniform float uRough, uFuzz, uWithin; uniform int uSide; // how much its inside looks like that, and 1 when that is what is drawn" : "uniform mat3 uTurn;"}
${NOISE} ${FOLD} ${OPEN} ${LIGHT} ${SHOWN}
vec3 row(vec3 way, float k) { vec2 q = (folded(way) * ${TILE - 2}.0 + 1.0) / ${TILE}.0; vec3 c = texture(uMirror, vec2(q.x, (k + q.y) / ${ROUGH.length + 1}.0)).rgb; return c * c * ${BRIGHTEST}.0; }
// What a lamp gives, in the three colors of their picture: the main one, and the warm and the cool ones at the sides
vec3 given(vec3 lamps, vec2 open) { return vec3(1.0, 0.975, 0.94) * lamps.x * uGives.x * open.x + (vec3(1.0, 0.935, 0.86) * lamps.y + vec3(0.95, 0.96, 1.0) * lamps.z) * uGives.y * open.y; }
vec3 around(vec3 way, float open) { return vec3(0.539, 0.542, 0.55) * mix(0.4, 1.0, smoothstep(-1.0, 0.3, way.y)) * open; }
vec3 mirrored(vec3 way, float rough, vec2 open) {
	float k = 0.0;
	${ROUGH.slice(1).map((one, n) => `k += clamp((rough - ${ROUGH[n].toFixed(2)}) / ${(one - ROUGH[n]).toFixed(2)}, 0.0, 1.0);`).join(" ")}
	float low = min(floor(k), ${ROUGH.length - 2}.0);
	return given(mix(row(way, low), row(way, low + 1.0), k - low), open) + around(way, open.y);
}
void main() {
	vec3 to = normalize(uEye - vAt);
	${isCloth ? `
	vec3 cloth = texture(uLook, vec3(vUv, 0.0), -0.4).rgb, faces = texture(uLook, vec3(vUv, 1.0)).xyz * 2.0 - 1.0, n = dot(vOut, vOut) > 1e-8 ? normalize(vOut) : to;
	cloth *= cloth * uTone;
	float within = uSide == 1 ? uWithin : 0.0, thin = dot(cloth, vec3(mix(0.12, 0.34, within))); // how much light comes through it, and from one fold to the next: the more, the lighter it is. Inside it that goes back and forth, too
	// Which way the cloth faces there goes by how its picture lies on it (Christian Schüler).
	vec3 x = dFdx(vAt), y = dFdy(vAt), a_ = cross(y, n), b_ = cross(n, x);
	vec2 p = dFdx(vUv), q = dFdy(vUv);
	vec3 right = a_ * p.x + b_ * q.x, below = a_ * p.y + b_ * q.y;
	n = normalize((right * faces.x - below * faces.y) * inversesqrt(max(max(dot(right, right), dot(below, below)), 1e-20)) * (1.0 - within) + n * max(faces.z, 0.2));
	cloth = mix(cloth, uInside, within);
	if (uSide == 1 && dot(n, to) < 0.0) n = -n;
	float deep = 1.0, rough = mix(uRough, 0.25, vShines), metal = 0.0, coat = 0.6 * vShines, seen = 1.0, fuzz = uFuzz * (1.0 - vShines), shine = mix(0.3, 1.0, vShines);` : `
	vec3 cloth = pow(texture(uLook, vec3(vUv, 0.0), -0.4).rgb, vec3(2.2)), faces = texture(uLook, vec3(vUv, 1.0), 0.4).xyz * 2.0 - 1.0, n = dot(faces, faces) > 1e-8 ? normalize(uTurn * faces) : to, like = texture(uLook, vec3(vUv, 2.0)).xyz;
	vec3 more = texture(uLook, vec3(vUv, 3.0)).xyz;
	// What faces many ways within one dot doesn't glitter, it is only rougher.
	float deep = like.x, rough = clamp(sqrt(like.y * like.y + (1.0 - min(length(faces), 1.0)) * 0.8), 0.07, 1.0), metal = like.z, coat = more.x, seen = more.y, fuzz = more.z, shine = 1.0;
	if (seen < 0.02) discard;`}
	float facing = clamp(dot(n, to), 0.02, 1.0);
	vec3 back = reflect(-to, n), flat_ = mix(vec3(0.04), cloth, metal);
	vec2 open = open(vAt + n * ${isCloth ? "0.009, n, 0.009" : "0.005, n, 0.006"}, noise() * 6.2831853);
	${isCloth ? "open = mix(open, vec2(1.0), thin);" : ""}
	vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
	float a = min(r.x * r.x, exp2(-9.28 * facing)) * r.x + r.y;
	vec2 gives = vec2(-1.04, 1.04) * a + r.zw; // how much of the light is mirrored
	vec2 shut = open * vec2(mix(deep, 1.0, 0.5), deep);
	vec3 falls_ = given(row(n, ${ROUGH.length}.0), shut) + around(n, shut.y), light = cloth * (1.0 - metal) * falls_ + (flat_ * gives.x + gives.y) * shine * mirrored(back, rough, shut) + falls_ * fuzz * mix(0.07, 0.5, pow(1.0 - facing, 2.0));
	if (coat > 0.01) light = mix(light, mirrored(back, 0.08, shut), coat * (0.04 + 0.96 * pow(1.0 - facing, 5.0)));
	if (uGlow.w > 0.0) {
		vec3 way = uGlow.xyz - vAt;
		float far = length(way), falls = uGlow.w / (1.0 + far * far * 5.0);
		light += (cloth * max(dot(n, way / far) * 0.7 + 0.3, 0.0) + pow(1.0 - facing, 3.0) * max(dot(n, way / far), 0.0) * 0.6) * falls * deep;
	}
	${isCloth ? "light *= mix(1.0, 0.3, within); // little light gets in there" : ""}
	color = lit(vec4(shown(light), 1.0) * seen, vSeen);
	if (color.a < 0.004) discard;
}`];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const STILL = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; // clothes are where their points are

// light and dark: the colors of the brightest and of the panel, "#rrggbb". back: is called when the graphics were away for a while, and everything has to be handed
// over again. Returns null when the computer can't draw this fast enough.
export function createPaint(canvas, { light, dark, back }) {
	const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: true, failIfMajorPerformanceCaveat: true });
	const giveBack = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
	if (!gl) return null;
	if (SLOW.test(gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL || gl.RENDERER))) { giveBack(); return null; }
	const { program, use, ready } = createPrograms(gl), colors = { uLight: rgb(light), uDark: rgb(dark) };
	let programs = null, square = null, mirror = null, shades = null, frames = [], ground = [], sharpest = null, sees = null, spot = [0, 0, 1, 1], kept = new Map(), last = null, isReady = false, late = -1; // last: see keep()

	function picture(wide, high, kind = gl.RGBA8, many = 1) {
		const made = gl.createTexture();
		gl.activeTexture(gl.TEXTURE7);
		gl.bindTexture(gl.TEXTURE_2D, made);
		gl.texStorage2D(gl.TEXTURE_2D, many, kind, wide, high); // and smaller ones of it
		for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, many > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, what, how);
		return made;
	}
	function frame(attach) {
		const made = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, made);
		attach();
		return made;
	}
	const onto = (one) => frame(() => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, one, 0));
	function look(unit_, kind, one) { gl.activeTexture(gl.TEXTURE0 + unit_); gl.bindTexture(kind, one); }
	function rectangle() { gl.bindVertexArray(square); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

	async function build() {
		isReady = false;
		programs = Object.fromEntries(Object.entries({ MIRROR, CAST, FLOOR, SOFT, GROUNDED, SPOT, AGAIN, MASK, WALL, SOLID: THING(false), CLOTH: THING(true) }).map(([name, text]) => [name, program(text)]));
		sharpest = gl.getExtension("EXT_texture_filter_anisotropic");
		kept = new Map();
		last = null;
		square = gl.createVertexArray();
		gl.bindVertexArray(square);
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
		gl.enableVertexAttribArray(0);
		gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
		// What is in the way of the light, one picture for each place that it comes from
		shades = gl.createTexture();
		look(1, gl.TEXTURE_2D_ARRAY, shades);
		gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT16, SHADE, SHADE, MANY);
		for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, what, how);
		frames = FROM.map((_, k) => frame(() => { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, shades, 0, k); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }));
		ground = [6, 1].map((many) => { const made = picture(...GROUND, gl.RGBA8, many); return { made, frame: onto(made) }; });
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.clearColor(0, 0, 0, 0);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		await ready(Object.values(programs));
		if (gl.isContextLost()) return;
		mirrors();
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		isReady = true;
	}
	function mirrors() {
		const high = ROUGH.length + 1;
		mirror = picture(TILE, TILE * high, gl.RGB10_A2);
		onto(mirror);
		gl.viewport(0, 0, TILE, TILE * high);
		// How much all of it would be, if light came from everywhere
		const whole = ROUGH.map((rough) => { const a = rough ** 4, many = 2000; let sum = 0; for (let k = 0; k < many; k++) { const t = ((k + 0.5) / many) * (Math.PI / 2), h = Math.cos(t / 2), d = h * h * (a - 1) + 1; sum += (a / (d * d)) * Math.cos(t) * Math.sin(t) * 2 * Math.PI * (Math.PI / 2 / many); } return sum; });
		use(programs.MIRROR, {
			uRough: [...ROUGH, 1], uWhole: [...whole, Math.PI],
			uLamps: LAMPS.flatMap((lamp) => { const at = inRoom(lamp.at); return [...at, ...plus(onLamp(lamp, [1, 0.5]), onLamp(lamp, [0, 0.5]), -1), ...plus(onLamp(lamp, [0.5, 1]), onLamp(lamp, [0.5, 0]), -1)]; }),
			uGives: LAMPS.flatMap(({ which, power }) => [0, 1, 2].map((k) => (k === which ? 1 : 0)).concat(power / 4)),
		});
		rectangle();
	}
	const built = build();
	canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
	canvas.addEventListener("webglcontextrestored", () => build().then(() => isReady && back?.()));

	// The room that light falls into: each of the pictures takes all of it, and no more.
	function aim({ width, deep, px }, far) {
		const wide = width / px / 2 / far + 0.05, [x, z] = [-wide, -deep - PAST], ends = [-wide, wide].flatMap((a) => [0, ROOM].flatMap((b) => [0.05, -deep - PAST * 0.5].map((c) => [a, b, c])));
		spot = [x, z, wide * 2, deep + PAST + 0.02];
		sees = new Float32Array(FROM.flatMap((way) => {
			const aside = unit(cross([0, 0, -1], way)), up = cross(way, aside), rows = [aside, up, way.map((one) => -one)].map((axis) => {
				const all = ends.map((one) => dot(one, axis)), [from, to] = [Math.min(...all), Math.max(...all)];
				return [...axis.map((one) => (one * 2) / (to - from)), -(from + to) / (to - from)];
			});
			return [0, 1, 2, 3].flatMap((k) => rows.map((row) => row[k]));
		}));
	}

	// Of its triangles so many, from there on
	const draw = ({ many }, [from, all] = [0, many]) => gl.drawElements(gl.TRIANGLES, all, gl.UNSIGNED_SHORT, from * 2);
	// Clothes. What is right under them doesn't poke through, as they are drawn a little nearer than they are, and a little more where that is the garment under them.
	// And folded cloth may have gone through itself: where its inside is only just in front of its outside, it looks like that, too. In the stencil each garment has two bits: 1 where its outside
	// can be seen, and 2 where its inside can, or could but for something hard. mark: the first of them. isAgain: it is the second time, and known already what of it can be seen.
	function drape({ parts, outside, inside, thick }, mark, isAgain) {
		const { BACK, EQUAL, FRONT, NOTEQUAL } = gl, below = mark - 1;
		gl.enable(gl.CULL_FACE);
		gl.enable(gl.STENCIL_TEST);
		gl.stencilMask(mark * 3);
		for (const [side, push, when, leaves, mask, within] of [
			[BACK, NEARER, EQUAL, mark, below, 1], // its outside
			[BACK, OVER, NOTEQUAL, mark, below, 1], // over another garment
			[FRONT, NEARER, EQUAL, mark * 2, mark | below, 1], // its inside, where there is no outside behind it
			[FRONT, OVER, EQUAL, 0, mark * 3, 1], // over another garment: that is where there is no mark of it yet
			[FRONT, 0.05, EQUAL, mark * 3, mark, 1], // and where its outside is far behind it, as in a sleeve
			[FRONT, NEARER, EQUAL, mark, mark * 3, 0], // and the rest of it
		]) {
			if (push === OVER && !below) continue;
			gl.stencilOp(gl.KEEP, leaves === mark * 2 && !isAgain ? gl.REPLACE : gl.KEEP, isAgain ? gl.KEEP : gl.REPLACE);
			use(programs.CLOTH, { uWithin: within, uSide: side === FRONT ? 1 : 0, uUnder: side === FRONT ? thick : 0, uPush: push });
			gl.cullFace(side);
			gl.stencilFunc(when, leaves, mask);
			draw(parts, side === FRONT ? inside : outside);
		}
		gl.stencilMask(255);
		for (const what of [gl.STENCIL_TEST, gl.CULL_FACE]) gl.disable(what);
	}
	// What is in the way of the light now. some: all that throws a shadow. shade: how much of one, 0 to 1: then it only stands in the way of some of the light. isHalf: only every other picture is made
	// anew, and the rest the next time. So a phone has half as much to do. See OPEN for what is late then.
	function cast(some, isHalf) {
		late = isHalf ? (late === 1 ? 0 : 1) : -1;
		gl.disable(gl.BLEND);
		gl.enable(gl.DEPTH_TEST);
		gl.enable(gl.POLYGON_OFFSET_FILL);
		gl.polygonOffset(1.5, 2);
		gl.viewport(0, 0, SHADE, SHADE);
		for (let k = isHalf ? 1 - late : 0; k < MANY; k += isHalf ? 2 : 1) {
			gl.bindFramebuffer(gl.FRAMEBUFFER, frames[k]);
			gl.clear(gl.DEPTH_BUFFER_BIT);
			use(programs.CAST, { uOne: sees.subarray(k * 12, k * 12 + 12) });
			for (const { net, place, shade } of some) {
				if (((k * 7) % MANY) / MANY >= shade) continue;
				use(programs.CAST, { uPlace: place || STILL });
				gl.bindVertexArray(net.parts.all);
				if (net.isCloth) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); } // its inside doesn't shade its outside, for when it has gone through that
				draw(net.parts, net.casts || [0, net.parts.solid]);
				gl.disable(gl.CULL_FACE);
			}
		}
		gl.disable(gl.POLYGON_OFFSET_FILL);
		gl.disable(gl.DEPTH_TEST);
		// The floor
		look(1, gl.TEXTURE_2D_ARRAY, shades);
		gl.viewport(0, 0, ...GROUND);
		gl.bindFramebuffer(gl.FRAMEBUFFER, ground[0].frame);
		use(programs.FLOOR, { uShades: 1, uSees: sees, uFrom: FROM.flat(), uGround: spot });
		rectangle();
		look(0, gl.TEXTURE_2D, ground[0].made);
		gl.generateMipmap(gl.TEXTURE_2D);
		gl.bindFramebuffer(gl.FRAMEBUFFER, ground[1].frame);
		use(programs.SOFT, { uPicture: 0, uDot: GROUND.map((one) => 1 / one) });
		rectangle();
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	}

	// Puts up the wall in front of the cat, with what is in front of it cut out of it, see draw()
	function putUp(some, { matrix }, { x, z, slope, tall, stands }) {
		gl.colorMask(false, false, false, false);
		gl.enable(gl.STENCIL_TEST);
		gl.depthFunc(gl.ALWAYS);
		gl.depthMask(false);
		gl.stencilFunc(gl.ALWAYS, 1, 255);
		gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
		for (const { net, place, ahead, high } of some) {
			if (ahead < 2 && !(net.isCloth && high[1] > tall)) continue;
			use(programs.MASK, { uView: matrix, uPlace: place || STILL, uCloth: ahead > 1 ? [-FAR, -FAR] : [tall, stands[1] + 0.05] });
			gl.bindVertexArray(net.parts.all);
			draw(net.parts, net.casts || [0, net.parts.solid]);
		}
		gl.depthFunc(gl.LESS);
		gl.depthMask(true);
		gl.stencilFunc(gl.NOTEQUAL, 1, 255);
		use(programs.WALL, { uView: matrix, uWall: [x, z, slope] });
		rectangle();
		gl.disable(gl.STENCIL_TEST);
		gl.clear(gl.STENCIL_BUFFER_BIT);
		gl.colorMask(true, true, true, true);
	}

	const buffer = (kind, data, how = gl.STATIC_DRAW) => { const made = gl.createBuffer(); gl.bindBuffer(kind, made); gl.bufferData(kind, data, how); return made; };
	const point = (at, size, kind, isPart = false) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, kind, isPart, 0, 0); };
	// The pictures of what a thing looks like, or its cloth, with smaller ones of them for when it is further away. They are only handed over once, and stay there.
	// Those of a thing are four in one, and those of a cloth two. They are cut apart here, as Firefox can't do that right when it hands them over.
	function looks({ name, picture: one, many = 4, isSmall = false }) {
		if (kept.has(name)) return;
		const made = gl.createTexture(), kind = gl.TEXTURE_2D_ARRAY, wide = one.width / 2, high = (one.height / many) * 2, whole = gl.createTexture(), deep = runs(name, isSmall);
		kept.set(name, made);
		look(0, kind, made);
		gl.texStorage3D(kind, Math.log2(Math.max(wide, high)) + 1, gl.RGBA8, wide, high, many);
		look(7, gl.TEXTURE_2D, whole);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, one);
		const from = onto(whole);
		look(0, kind, made);
		for (let k = 0; k < many; k++) {
			const isRight = k % 2, isLow = k >> 1, cut = ([x, y], [left, top], ...size) => gl.copyTexSubImage3D(kind, 0, x, y, k, isRight * wide + left, isLow * high + top, ...size);
			cut([0, 0], [0, 0], wide, high);
			for (let n = 0; n < deep; n++) { // there goes what is next to that, or a line of other colors could be seen on the thing
				cut([isRight ? n : wide - 1 - n, 0], [isRight ? deep : wide - 1 - deep, 0], 1, high);
				if (many > 2) cut([0, isLow ? n : high - 1 - n], [0, isLow ? deep : high - 1 - deep], wide, 1);
			}
		}
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.deleteFramebuffer(from);
		gl.deleteTexture(whole);
		gl.generateMipmap(kind);
		gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
		for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(kind, side, gl.CLAMP_TO_EDGE);
		if (sharpest) gl.texParameterf(kind, sharpest.TEXTURE_MAX_ANISOTROPY_EXT, 4);
	}
	// A net goes there when it is drawn first. What is in it: see solids.js for a hard thing, and garments.js for clothes.
	function put(net) {
		const all = gl.createVertexArray();
		gl.bindVertexArray(all);
		const at = buffer(gl.ARRAY_BUFFER, net.points, net.isCloth ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
		point(0, 3, net.isCloth ? gl.FLOAT : gl.SHORT, true);
		const uv = buffer(gl.ARRAY_BUFFER, net.uv);
		point(1, 2, gl.UNSIGNED_SHORT, true);
		let out = null, shines = null;
		if (net.isCloth) { out = buffer(gl.ARRAY_BUFFER, net.outs, gl.DYNAMIC_DRAW); point(2, 3, gl.FLOAT); shines = buffer(gl.ARRAY_BUFFER, net.shines); point(3, 1, gl.UNSIGNED_BYTE, true); }
		const index = buffer(gl.ELEMENT_ARRAY_BUFFER, net.index);
		gl.bindVertexArray(null);
		net.parts = { all, at, out, rest: [uv, index, shines], many: net.index.length, solid: net.index.length - (net.through || 0) * 3 };
		net.isNew = false;
	}
	function forget(net) {
		if (!net.parts) return;
		const { all, at, out, rest } = net.parts;
		gl.deleteVertexArray(all);
		for (const one of [at, out, ...rest]) if (one) gl.deleteBuffer(one);
		net.parts = null;
	}
	// The points of clothes are somewhere else now.
	function move(net) {
		if (!net.parts) return;
		gl.bindBuffer(gl.ARRAY_BUFFER, net.parts.at);
		gl.bufferSubData(gl.ARRAY_BUFFER, 0, net.points);
		gl.bindBuffer(gl.ARRAY_BUFFER, net.parts.out);
		gl.bufferSubData(gl.ARRAY_BUFFER, 0, net.outs);
	}

	return {
		aim, forget, looks,
		gl, // for the tests
		load: () => built,
		isReady: () => isReady && !gl.isContextLost(),
		// Waits until all of it is drawn, and gives the colors of a small square of it: where its middle is, in parts of how wide and high the panel is, and how many dots wide it is
		finish(x = 0.5, y = 0.5, wide = 1) { const all = new Uint8Array(wide * wide * 4); gl.readPixels(Math.round(x * canvas.width - wide / 2), Math.round((1 - y) * canvas.height - wide / 2), wide, wide, gl.RGBA, gl.UNSIGNED_BYTE, all); return all; },
		// view: see view.js. some: all there is, from the one that is furthest away to the nearest. Each has its net, where it is (place, and turn, how it is turned),
		// how many came before it (came, for clothes), and how it is lit (gives, and lit, far and door as in stage.js), and how far it has got since the last picture (moved, m). hasMoved: if not, the shadows are as they were, and isHalf: see cast().
		// spots: light on the floor, each as where it is, how large, its color, how much, and how soon it gets less. glow: where a tear is, and how much light comes out of it
		// wall: for what is in front of the cat: an upright plane there, see before() and rank() in solids.js. Then only what is nearer than that is drawn, and nothing of the floor. But the wall isn't there where something can be seen that is in front of her as a whole (ahead is 2), or clothes that are
		// higher than she can reach (tall), in front of where she stands (stands): there all is drawn, also what is over that. So what is drawn is always the same as in the real picture. Says if something hides her (hides). If not, nothing was drawn.
		draw({ view, some, hasMoved, isHalf = false, spots, glow, wall = null }) {
			some = some.filter(({ net }) => kept.has(net.name)); // after the graphics were away, some of them have to be loaded again
			for (const { net } of some) if (!net.parts) put(net); else if (net.isNew) { move(net); net.isNew = false; }
			if (hasMoved) cast(some.filter(({ shade }) => shade > 0), isHalf);
			if (wall) some = some.filter(({ ahead }) => ahead);
			if (wall && !some.some(({ hides }) => hides)) return false;
			gl.viewport(0, 0, canvas.width, canvas.height);
			gl.depthMask(true);
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
			gl.enable(gl.BLEND);
			const size = [view.width, view.height];
			if (!wall) {
				if (last) last.isNow = false;
				for (const [x, y, wide, high, color, much, soft] of spots) { use(programs.SPOT, { uSize: size, uBox: [x, y, wide, high], uColor: [...color, much], uSoft: soft }); rectangle(); }
				look(0, gl.TEXTURE_2D, ground[1].made);
				use(programs.GROUNDED, { uPicture: 0, uView: view.matrix, uGround: spot });
				rectangle();
			} else { // what is lower than her window can't be seen
				gl.enable(gl.SCISSOR_TEST);
				gl.scissor(0, Math.max(Math.floor((1 - wall.foot / view.height) * canvas.height), 0), canvas.width, canvas.height);
			}
			gl.enable(gl.DEPTH_TEST);
			look(1, gl.TEXTURE_2D_ARRAY, shades);
			look(2, gl.TEXTURE_2D, mirror);
			const base = { ...colors, uSize: size, uView: view.matrix, uEye: view.eye, uShades: 1, uSees: sees, uFrom: FROM.flat(), uMirror: 2, uLook: 0, uGlow: glow, uWide: 1, uLate: late };
			for (const one of ["SOLID", "CLOTH"]) use(programs[one], base);
			// First what hides all that is behind it, from the nearest on, and the clothes as they lie on each other. And then what one can see through, each over the ones further away.
			const isClear = ({ door, net }) => Boolean(door) || net.through > 0, full = some.filter((one) => !isClear(one)), cloth = full.filter(({ net }) => net.isCloth).sort((a, b) => a.came - b.came);
			let mark = 1;
			const paint = (one) => {
				const { net, place, turn, gives, lit = 0, far = 0, moved = 0, door = null } = one;
				look(0, gl.TEXTURE_2D_ARRAY, kept.get(net.name));
				gl.bindVertexArray(net.parts.all);
				use(net.isCloth ? programs.CLOTH : programs.SOLID, { uPlace: place || STILL, uTurn: turn, uGives: gives, uLit: [lit, far], uMoved: moved, uOpen: door ? 1 : 0, ...(door && { uDoor: [...door.n, ...door.at], uRim: door.rim, uWide: door.wide }), uTone: net.tone, uInside: net.lining, uRough: net.rough, uFuzz: net.fuzz });
				if (net.isCloth && (mark > 64 || isClear(one))) { gl.clear(gl.STENCIL_BUFFER_BIT); mark = 1; }
				const shape = (isAgain = false) => (net.isCloth ? drape(net, mark, isAgain) : draw(net.parts));
				if (door) { // only its front can be seen, and not what of itself is behind that
					gl.colorMask(false, false, false, false);
					shape();
					gl.colorMask(true, true, true, true);
					gl.depthFunc(gl.EQUAL);
					shape(true);
					gl.depthFunc(gl.LESS);
				} else shape();
				if (net.isCloth) mark *= 4;
			};
			const order = [...full.filter(({ net }) => !net.isCloth).reverse(), ...cloth, ...some.filter(isClear)];
			if (wall) putUp(order, view, wall);
			order.forEach(paint);
			for (const what of [gl.DEPTH_TEST, gl.SCISSOR_TEST]) gl.disable(what);
			return true;
		},
		// Keeps all that was drawn last, and puts it back. That is a lot less work than to draw it once more. isNow: nothing else was drawn since then. again: says if there was something.
		keep() {
			const { width, height } = canvas;
			if (last?.width !== width || last.height !== height) { gl.deleteTexture(last?.made ?? null); last = { made: picture(width, height), width, height }; }
			look(0, gl.TEXTURE_2D, last.made);
			gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height);
			last.isNow = true;
		},
		again() {
			if (!last?.isNow || last.width !== canvas.width || last.height !== canvas.height) return false;
			gl.viewport(0, 0, last.width, last.height);
			gl.disable(gl.BLEND);
			look(0, gl.TEXTURE_2D, last.made);
			use(programs.AGAIN, { uPicture: 0 });
			rectangle();
			gl.enable(gl.BLEND);
			return true;
		},
		end: giveBack,
	};
}
