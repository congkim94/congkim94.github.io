// A glass of water on the home page's hero, seen from above, with light shining through it.
//
// Everything follows from one glass and one light. The water bends the light together, the wall
// is not quite even, and water bends violet more than red, so behind the glass the light lands
// in bright folded lines that come apart into color. These are called caustics.
//
// - RAYS sends the light through the water, in several colors, and lays it on the table as a mesh
//   of triangles. How bright a triangle is follows from how much it was squeezed.
// - SCENE draws the table: the page itself, the shadow of the glass, the light from RAYS. Where
//   the glass stands it follows the look back through the glass to the place on the table it sees.
//
// Lengths are in px at a scale of 1. The glass stands at 0, 0 on the table, and z is up.

// How finely it is worked out, for its share of the grids and colors. A device that can't keep up
// goes down a step, and past the last one the light stands still.
const FINE = [1, 0.75, 0.55];
const DOTS = [2, 2, 1.25]; // and the most dots to a pixel
const TOO_SLOW = 24; // frames a second
const DETAIL = 1.5; // drawn at this many dots to a pixel on any screen, or fine lines come out dotted
const SIDE = [340, 56]; // rays that enter by the wall: around it, and up it
const TOP = [84, 84]; // rays that enter by the surface of the water
const COLORS = 11;

const GLASS = `
const float R = 84.0, INNER = 77.5, TALL = 184.0, BASE = 12.0, WATER = 142.0; // WATER: how high it stands
// Glass that was blown is not quite even. How far its wall is turned here, in radians.
float uneven(vec2 at, float z) {
	float a = atan(at.y, at.x);
	return 0.034 * sin(a * 9.0 + 0.6) + 0.030 * sin(a * 15.0 + 2.1 + z * 0.006) + 0.012 * sin(a * 26.0 + 4.0 - z * 0.013);
}
vec3 wallAt(vec3 p) {
	vec2 n = normalize(p.xy);
	float turn = uneven(n, p.z), c = cos(turn), s = sin(turn);
	return vec3(n.x * c - n.y * s, n.x * s + n.y * c, 0.0);
}
`;

const RAYS = (colors) => `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uGrid, uSize, uAt, uToward; // uToward: the way the light goes along the table
uniform float uScale, uTime, uSteep, uTop; // uSteep: how far down it goes for that. uTop: 1 for rays that enter by the surface
flat out vec3 vColor;
out vec2 vFrom;
out float vLight;
${GLASS}
// One of the colors, chosen so that all of them together are white.
vec3 colorOf(float x) {
	vec3 c = exp(-pow((x - vec3(0.16, 0.50, 0.84)) / vec3(0.20, 0.17, 0.18), vec3(2.0)));
	c.r += 0.22 * exp(-pow((x - 1.0) / 0.10, 2.0)); // violet has a little red in it
	return c;
}
void main() {
	int row = int(uGrid.x) + 1;
	vec2 q = vec2(gl_VertexID % row, gl_VertexID / row) / uGrid;
	float x = float(gl_InstanceID) / ${colors - 1}.0; // red to violet
	vec3 sum = vec3(0.0);
	for (int i = 0; i < ${colors}; i++) sum += colorOf(float(i) / ${colors - 1}.0);
	vColor = colorOf(x) / sum;
	float bends = 1.298 + 0.100 * x; // water is 1.331 to 1.344. More here, as in heavy crystal, for the colors

	vec3 light = normalize(vec3(uToward, -uSteep)), p, way;
	vec2 across = vec2(-uToward.y, uToward.x);
	vLight = 1.0;
	if (uTop < 0.5) {
		float s = (q.x * 2.0 - 1.0) * 0.998;
		p = vec3(R * (across * s - uToward * sqrt(1.0 - s * s)), q.y * WATER);
		way = refract(light, wallAt(p), 1.0 / bends);
		float facing = -dot(light, wallAt(p));
		vLight = facing <= 0.0 ? 0.0 : 1.0 - pow(1.0 - facing, 5.0);
	} else {
		p = vec3((q * 2.0 - 1.0) * R, WATER);
		vec2 k = p.xy * 0.045; // the water is barely moving
		vec2 slope = 0.016 * vec2(cos(k.x * 1.3 + k.y * 0.6 + uTime * 0.9), cos(k.y * 1.5 - k.x * 0.7 - uTime * 0.8)) + 0.010 * vec2(sin(k.y * 2.7 + uTime * 1.3), sin(k.x * 2.4 - uTime * 1.1));
		way = refract(light, normalize(vec3(-slope, 1.0)), 1.0 / bends);
		vLight = 0.78 * smoothstep(INNER, INNER - 2.0, length(p.xy));
		p.xy *= min(1.0, (R - 0.5) / max(length(p.xy), 1.0));
	}
	// Through the water, to the far wall or to the bottom, whichever is first.
	float a = dot(way.xy, way.xy), b = dot(p.xy, way.xy), c = dot(p.xy, p.xy) - R * R;
	float wall = (-b + sqrt(max(b * b - a * c, 0.0))) / a, floor_ = p.z / -way.z;
	vec2 to;
	if (floor_ < wall) {
		to = p.xy + way.xy * floor_;
	} else {
		p += way * wall;
		vec3 out_ = refract(way, -wallAt(p), bends);
		if (dot(out_, out_) < 0.5) { vLight = 0.0; out_ = vec3(way.xy, way.z); } // it stays inside
		else { float facing = dot(out_, wallAt(p)); vLight *= 1.0 - pow(1.0 - clamp(facing, 0.0, 1.0), 5.0); }
		to = p.xy + out_.xy * (p.z / -out_.z);
	}
	vFrom = q;
	vec2 px = uAt + uScale * to;
	gl_Position = vec4(px / uSize * 2.0 - 1.0, 0.0, 1.0);
}`;

const LAND = `#version 300 es
precision highp float;
flat in vec3 vColor;
in vec2 vFrom;
in float vLight;
uniform float uArea; // px of the picture the whole sheet would cover if nothing stood in its way
out vec4 color;
void main() {
	vec2 a = dFdx(vFrom), b = dFdy(vFrom);
	float squeezed = min(abs(a.x * b.y - a.y * b.x) * uArea, 30.0);
	color = vec4(vColor * squeezed * max(vLight, 0.0), 1.0);
}`;

const QUAD = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uFrom;
uniform vec2 uStep;
uniform float uSigma;
in vec2 vUv;
out vec4 color;
void main() {
	vec4 sum = texture(uFrom, vUv);
	float all = 1.0;
	for (int i = 1; i <= int(clamp(ceil(uSigma * 2.5), 1.0, 28.0)); i++) {
		float w = exp(-0.5 * float(i * i) / (uSigma * uSigma));
		sum += (texture(uFrom, vUv + uStep * float(i)) + texture(uFrom, vUv - uStep * float(i))) * w;
		all += 2.0 * w;
	}
	color = sum / all;
}`;

const SCENE = (looks) => `#version 300 es
precision highp float;
uniform sampler2D uSharp, uNear;
uniform vec2 uSize, uAt, uToward, uEye; // uEye: where the look comes from, over the table
uniform vec4 uWords; // left, bottom, right, top of the sentence
uniform float uDark, uCloud, uShown, uScale, uSteep, uDots; // uCloud: 1 when it snows or rains, and the light has no one direction
uniform vec3 uPage, uTint; // as on screen, not linear. uTint: the color light has at this hour
in vec2 vUv;
out vec4 color;
${GLASS}
const float EYE = 1650.0; // how high over the table
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
// Plain weave: threads over and under each other, none quite as thick as the next. -1 to 1
float weave(vec2 p) {
	p += 0.5 * vec2(noise(p * 0.02), noise(p * 0.02 + 9.0));
	vec2 at = p / 2.5, i = floor(at), f = fract(at) - 0.5;
	float over = mod(i.x + i.y, 2.0);
	float thread = mix(1.0 - 4.0 * f.y * f.y, 1.0 - 4.0 * f.x * f.x, over);
	float slub = noise(vec2(at.x * 0.13, i.y * 7.1)) + noise(vec2(i.x * 5.3, at.y * 0.13)) - 1.0;
	return clamp((thread - 0.66) * 0.9 + slub * 0.42 + (hash(i) - 0.5) * 0.7, -1.0, 1.0);
}

// How much of the light comes straight to this place on the table, past the glass or through the
// part of it that stands empty. What goes through the water is RAYS' to say.
float straight(vec2 p, vec2 toward, float steep) {
	float a = dot(p, toward), b = p.x * -toward.y + p.y * toward.x, soft = 0.7 + 0.004 * max(a, 0.0);
	float in_ = smoothstep(R + soft, R - soft, abs(b));
	float half_ = sqrt(max(R * R - b * b, 0.0));
	float low = (a - half_) * steep, high = (a + half_) * steep, edge = 1.6 * steep + 0.5; // where it goes through the far wall, and the near one
	if (in_ <= 0.0 || high <= 0.0) return 1.0;
	float thin = 0.90 * (1.0 - 0.80 * exp(-(1.0 - min(abs(b) / R, 1.0)) / 0.045)); // a wall seen along itself lets little through
	float past = thin * mix(thin, 1.0, smoothstep(TALL - edge, TALL + edge, high));
	float blur = 1.0 + 4.0 * uCloud; // thin things are lost first when the light is large
	past *= 1.0 - (0.62 * exp(-pow((low - TALL + 3.0) / (3.2 * blur), 2.0)) + 0.35 * exp(-pow((high - TALL + 3.0) / (3.2 * blur), 2.0))) / blur; // the rim
	past *= 1.0 - 0.55 / blur * exp(-pow((low - WATER) / (2.6 * blur), 2.0)); // the edge of the water
	past *= smoothstep(WATER - edge, WATER + edge, low);
	past = mix(past, 1.0, smoothstep(TALL - edge, TALL + edge, low));
	return mix(1.0, past, in_);
}
// The light is not a point, so shadows soften the farther they fall.
float direct(vec2 p) {
	float a = dot(p, uToward), b = abs(p.x * -uToward.y + p.y * uToward.x);
	if (a < -R - 4.0 || b > R + 4.0 + 0.12 * max(a, 0.0) || a > R + 30.0 + TALL / uSteep * 1.2) return 1.0; // nowhere near its shadow
	float sum = 0.0, size = mix(0.030, 0.085, uCloud);
	for (int i = 0; i < 24; i++) {
		float r = sqrt((float(i) + 0.5) / 24.0) * size, a = float(i) * 2.39996;
		vec2 off = r * vec2(cos(a), sin(a));
		sum += straight(p, normalize(uToward + vec2(-uToward.y, uToward.x) * off.x), uSteep * (1.0 + off.y * 1.6));
	}
	return sum / 24.0;
}
vec3 linear(vec3 c) { return pow(c, vec3(2.2)); }
vec3 sunColor() {
	vec3 tint = linear(uTint) / max(max(linear(uTint).r, linear(uTint).g), linear(uTint).b);
	vec3 sun = mix(mix(vec3(1.0, 0.92, 0.76), vec3(1.0, 0.72, 0.42), uDark), tint, mix(0.22, 0.06, uDark));
	return mix(sun, vec3(0.93, 0.96, 1.0), 0.75 * uCloud);
}
// The light as it falls on the table before the glass takes any: a wide beam from the light.
float beam(vec2 p) {
	float a = dot(p, uToward), b = p.x * -uToward.y + p.y * uToward.x, wide = 158.0 + 0.13 * a;
	return exp(-pow(abs(b) / wide, 4.0)) * smoothstep(560.0, -60.0, a) * (1.0 + 0.9 * smoothstep(-60.0, -640.0, a));
}
vec3 table(vec2 p, float spread) {
	vec2 at = uAt + p * uScale, uv = at / uSize;
	float menu = smoothstep(20.0, 120.0, uSize.y - at.y), clear_ = menu * smoothstep(0.0, 0.16 * uSize.y, at.y) * uShown;
	float lit = mix(1.0, 0.10 + 0.90 * direct(p), clear_); // some always finds a way around inside the glass
	float close = max(length(p) - R, 0.0);
	float under = smoothstep(R + 2.0, R - 8.0, length(p));
	float open = 1.0 - mix(0.30 * exp(-close / 9.0) + 0.14 * exp(-close / 46.0), 0.0, under) * uShown; // the glass is in the way of the sky as well

	lit = max(lit, 0.62 * under * uShown); // under clear water it is nearly as light as beside it
	vec2 off = (uv - uAt / uSize) * spread;
	float far = max(smoothstep(60.0, 420.0, length(p)), 0.6 * uCloud);
	vec3 fell = mix(vec3(texture(uSharp, uv - off).r, texture(uSharp, uv).g, texture(uSharp, uv + off).b), vec3(texture(uNear, uv - off).r, texture(uNear, uv).g, texture(uNear, uv + off).b), min(far, 0.85));
	fell += 0.10 * texture(uNear, uv).rgb;
	fell = max(mix(vec3(dot(fell, vec3(0.3, 0.5, 0.2))), fell, mix(1.95, 1.25, uDark)), 0.0);
	vec2 in_ = smoothstep(uWords.xy - 70.0, uWords.xy - 6.0, at) * smoothstep(uWords.zw + 70.0, uWords.zw + 6.0, at);
	fell *= clear_ * (1.0 - mix(0.5, 0.9, uDark) * in_.x * in_.y);

	float shade = 1.0 - lit * open, much = dot(fell, vec3(1.0 / 3.0)), b = beam(p) * uShown * mix(smoothstep(36.0, 130.0, uSize.y - at.y), 1.0, uDark);
	float shows = mix(0.05 * smoothstep(0.01, 0.3, shade + much * 0.3), 0.11 * min(b + much, 1.0), uDark), cloth = shows > 0.001 ? 1.0 + weave(at) * shows : 1.0;
	vec3 page = linear(uPage), sun = sunColor();
	// By day the page is the table in full light. By night only the beam lights it.
	vec3 day = page * (1.0 - vec3(0.40, 0.43, 0.46) * mix(1.0, 0.62, uCloud) * shade) * (1.0 - vec3(0.0, 0.028, 0.125) * b * (1.0 - uCloud));
	day = mix(page * (1.0 - vec3(0.0, 0.028, 0.125) * b * (1.0 - uCloud)), day * cloth, smoothstep(0.0, 0.04, shade));
	vec3 night = page * mix(1.0, open, 0.6) + sun * 0.050 * b * lit * open * cloth;
	vec3 base = mix(day, night, uDark), add = fell * sun * cloth * mix(0.38, 0.17 * (0.35 + 0.65 * min(b, 1.0)), uDark) * mix(1.0, 0.7, uCloud);
	vec3 room = max(1.0 - base, 0.004);
	vec3 c = 1.0 - room * exp(-add / room); // as much as it adds, until there is no room left
	return c * (1.0 - vec3(0.0, 0.05, 0.16) * (1.0 - uDark) * (1.0 - 0.85 * uCloud) * much / (0.5 + much) * (1.0 - 0.7 * under)); // by day it is warmer than the page, not brighter
}

// What the glass mirrors: the room, darker toward the sides, and the light.
vec3 room(vec3 way) {
	vec3 light = normalize(vec3(-uToward, uSteep));
	float up = smoothstep(-0.25, 0.85, way.z), to = max(dot(way, light), 0.0);
	vec3 c = linear(uPage) * mix(0.30, 1.04, up) * mix(1.0, 1.6, uDark);
	return c + sunColor() * (pow(to, 420.0) * 60.0 + pow(to, 40.0) * mix(1.4, 0.5, uDark)) * mix(1.0, 0.25, uCloud) * uShown;
}
// Air 0, glass 1, water 2
int stuff(vec3 p) {
	float r = length(p.xy);
	if (r > R || p.z > TALL || p.z < 0.0) return 0;
	return r < INNER && p.z > BASE ? (p.z < WATER ? 2 : 0) : 1;
}
float bendsBy(int what) { return what == 0 ? 1.0 : what == 1 ? 1.50 : 1.333; }
float round_(vec3 p, vec3 way, float r, float from, float to) {
	float a = dot(way.xy, way.xy), b = dot(p.xy, way.xy), c = dot(p.xy, p.xy) - r * r, d = b * b - a * c;
	if (d <= 0.0 || a < 1e-9) return 1e6;
	d = sqrt(d);
	float t = (-b - d) / a, z = p.z + way.z * t;
	if (t > 0.02 && z > from && z < to) return t;
	t = (-b + d) / a; z = p.z + way.z * t;
	return t > 0.02 && z > from && z < to ? t : 1e6;
}
float flat_(vec3 p, vec3 way, float z, float from, float to) {
	float t = (z - p.z) / way.z, r = length(p.xy + way.xy * t);
	return t > 0.02 && r >= from && r < to ? t : 1e6;
}
vec3 look(vec2 at) {
	vec3 p = vec3(uEye, EYE), way = normalize(vec3(at, 0.0) - p), seen = vec3(0.0), left = vec3(1.0);
	float first = min(round_(p, way, R, 0.0, TALL), flat_(p, way, TALL, 0.0, R));
	if (first > 1e5) return table(at, 0.0);
	for (int i = 0; i < 10; i++) {
		float t = 1e6, hit; vec3 n = vec3(0.0, 0.0, 1.0); int kind = 0;
		hit = round_(p, way, R, 0.0, TALL); if (hit < t) { t = hit; kind = 1; }
		hit = round_(p, way, INNER, BASE, TALL); if (hit < t) { t = hit; kind = 2; }
		hit = flat_(p, way, TALL, INNER, R); if (hit < t) { t = hit; kind = 3; }
		hit = flat_(p, way, WATER, 0.0, INNER); if (hit < t) { t = hit; kind = 4; }
		hit = flat_(p, way, BASE, 0.0, INNER); if (hit < t) { t = hit; kind = 5; }
		hit = way.z < 0.0 ? -p.z / way.z : 1e6; if (hit < t) { t = hit; kind = 6; }
		if (kind == 0) { seen += left * room(way); left = vec3(0.0); break; }
		p += way * t;
		if (kind == 6) break;
		float r = length(p.xy); vec2 out_ = p.xy / max(r, 1e-3);
		if (kind <= 2) {
			n = wallAt(p);
			float foot = smoothstep(9.0, 0.0, p.z) * float(kind == 1); // the edges are rounded
			n = normalize(n - vec3(0.0, 0.0, foot * 1.2));
		} else if (kind == 3) {
			float s = clamp((r - (R + INNER) * 0.5) / ((R - INNER) * 0.5), -0.97, 0.97);
			n = vec3(out_ * s, sqrt(1.0 - s * s));
		} else if (kind == 4) {
			n = normalize(vec3(-out_ * 1.1 * exp(-(INNER - r) / 3.0), 1.0)); // it climbs the wall a little
		} else {
			n = normalize(vec3(-out_ * 1.6 * exp(-(INNER - r) / 7.0), 1.0));
		}
		int from = stuff(p - way * 0.05), to = stuff(p + way * 0.05);
		if (dot(n, way) > 0.0) n = -n;
		float ratio = bendsBy(from) / bendsBy(to), facing = -dot(n, way);
		vec3 on = from == to ? way : refract(way, n, ratio), back = reflect(way, n);
		if (dot(on, on) < 0.5) { way = back; left *= 0.97; p += way * 0.03; continue; }
		float f0 = (ratio - 1.0) / (ratio + 1.0); f0 *= f0;
		float mirrored = from == to ? 0.0 : f0 + (1.0 - f0) * pow(1.0 - min(facing, from == 0 ? facing : -dot(on, -n) * -1.0), 5.0);
		mirrored = clamp(mirrored, 0.0, 1.0);
		if (back.z > -0.35) seen += left * mirrored * room(back);
		left *= 1.0 - mirrored;
		if (to == 1) left *= vec3(0.984, 0.995, 0.991); // glass is a little green
		way = on;
		p += way * 0.03;
	}
	return seen + left * table(p.xy, 0.012);
}
void main() {
	vec2 at = vUv * uSize;
	vec3 c = vec3(0.0);
	vec2 mid = (at - uAt) / uScale;
	bool near = length(mid) < R * 2.5;
	int many = near ? ${looks} : 1;
	for (int i = 0; i < many; i++) {
		vec2 off = many == 1 ? vec2(0.0) : (vec2(float(i) + 0.5, (fract(float(i) * 0.618 + 0.3)) * float(many)) / float(many) - 0.5) * 1.3 / uDots;
		vec2 p = (at + off - uAt) / uScale;
		c += near ? min(mix(table(p, 0.0), look(p), uShown), 1.0) : table(p, 0.0);
	}
	c = pow(clamp(c / float(many), 0.0, 1.0), vec3(1.0 / 2.2));
	c += (hash(gl_FragCoord.xy) - 0.5) / 200.0;
	color = vec4(c, 1.0);
}`;

// Where the light comes from at each hour: how far it is turned from TOWARD, and how steep it
// falls. By night it is a lamp.
const TOWARD = -2.50;
const HOURS = { dawn: [0.10, 0.50], sunrise: [0.18, 0.47], noon: [0, 0.62], sunset: [0.07, 0.45], dusk: [-0.06, 0.50], evening: [0, 0.54] };

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);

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
		at[name] = [gl.getUniformLocation(made, name), type === gl.SAMPLER_2D];
	}
	return { made, at };
}
function put(gl, { made, at }, values) {
	gl.useProgram(made);
	for (const [name, value] of Object.entries(values)) {
		if (!at[name]) continue;
		const [place, sampler] = at[name];
		if (sampler) gl.uniform1i(place, value);
		else if (Array.isArray(value)) gl[`uniform${value.length}fv`](place, value);
		else gl.uniform1f(place, value);
	}
}


export function mountCaustics({ banner, words }) {
	const canvas = document.createElement("canvas");
	canvas.className = "hero-caustics";
	canvas.setAttribute("aria-hidden", "true");
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
	if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
	gl.getExtension("EXT_float_blend");
	banner.prepend(canvas);

	const plain = gl.createVertexArray();
	function lattice(grid) {
		const [across, up] = grid;
		const index = new Uint32Array(across * up * 6);
		for (let y = 0, n = 0; y < up; y++) for (let x = 0; x < across; x++, n += 6) {
			const a = y * (across + 1) + x;
			index.set([a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1], n);
		}
		const array = gl.createVertexArray();
		gl.bindVertexArray(array);
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
		return { array, count: index.length, grid };
	}
	gl.bindVertexArray(plain);

	const blur = program(gl, QUAD, BLUR), scene = program(gl, QUAD, SCENE((window.devicePixelRatio || 1) >= 2 ? 4 : 8)), sheets = {};
	const targets = {};
	function target(name, w, h) {
		const old = targets[name];
		if (old && old.w === w && old.h === h) return old;
		if (old) gl.deleteTexture(old.texture);
		const texture = gl.createTexture(), buffer = old ? old.buffer : gl.createFramebuffer();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
		for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
		return (targets[name] = { texture, buffer, w, h });
	}
	function into(to) {
		gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.buffer : null);
		gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height);
	}
	function bind(unit, { texture }) {
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, texture);
	}
	function soften(from, name, w, h, sigma) {
		const half = target(`${name}-half`, w, h), done = target(name, w, h);
		for (const [read, write, x, y] of [[from, half, 1 / w, 0], [half, done, 0, 1 / h]]) {
			bind(0, read);
			put(gl, blur, { uFrom: 0, uSigma: sigma, uStep: [x, y] });
			into(write);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
		return done;
	}

	let size = null, colors = null, clock = motionOk ? 0 : 9, since = !motionOk ? 99 : document.documentElement.classList.contains("oval-landing") ? -3.2 : -0.4, last = performance.now();
	let aim = [0, 0], to = [0, 0], visible = true, raf = 0;
	let moving = motionOk, step = window.innerWidth < 550 ? 1 : 0, frames = 0, counted = 0, odd = false;

	const wanted = () => {
		const root = document.documentElement, c = { ...window.__ovalDayTheme, page: root.style.getPropertyValue("--day-page").trim() }, now = {};
		for (const [key, name] of [["uPage", "page"], ["uTint", "warmth"]]) now[key] = rgb(c[name] || "#fcfcfc");
		[now.turn, now.steep] = HOURS[root.dataset.timeOfDay] || HOURS.noon;
		now.uCloud = ["snow", "rain"].includes(root.dataset.weather) ? 1 : 0;
		now.uDark = ["dawn", "dusk", "evening"].includes(root.dataset.timeOfDay) ? 1 : 0;
		return now;
	};
	function measure() {
		const width = canvas.clientWidth, height = canvas.clientHeight;
		if (!width || !height) return;
		const dots = Math.min(window.devicePixelRatio || 1, DOTS[step]), w = Math.round(width * dots), h = Math.round(height * dots);
		if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
		const line = words.getBoundingClientRect(), edge = canvas.getBoundingClientRect(), phone = width < 550;
		const [left, bottom, right, top] = [line.left - edge.left, edge.bottom - line.bottom, line.right - edge.left, edge.bottom - line.top];
		// Beside the sentence, or above it on a phone.
		const scale = phone ? width / 590 : Math.min(Math.max(Math.min(width / 1440, height / 860), 0.5), 1.5);
		size = {
			width, height, scale, dots, words: [left, bottom, right, top],
			at: phone ? [width * 0.72, height - 300 * scale] : [Math.min(right + 305 * scale, width - 215 * scale), height - 268 * scale],
			w: Math.round(width * DETAIL), h: Math.round(height * DETAIL),
		};
		// Seen from over the middle of the page, but never so far from the side that the glass seems to fall over.
		const eye = [(width * 0.5 - size.at[0]) / scale, (height * 0.5 - size.at[1]) / scale], away = Math.hypot(...eye);
		size.eye = eye.map((n) => n * Math.min(1, 560 / away));
		draw(0);
	}
	function draw(elapsed) {
		if (!size) return;
		const next = wanted();
		if (!colors || !moving) colors = next;
		else for (const key of Object.keys(next)) colors[key] = key === "uPage" ? next[key] : mix(colors[key], next[key], 1 - Math.exp(-elapsed / (key === "turn" || key === "steep" ? 0.7 : 0.24))); // the page around it changes at once
		aim = mix(aim, to, 1 - Math.exp(-elapsed / 0.35));
		const per = size.w / size.width, scaled = (n) => Math.round(n * FINE[step]);
		sheets[step] ||= { ...program(gl, RAYS(scaled(COLORS)), LAND), colors: scaled(COLORS), side: lattice(SIDE.map(scaled)), top: lattice(TOP.map(scaled)) };
		const sheet = sheets[step], turn = TOWARD + colors.turn + aim[0] * 0.16 + 0.012 * Math.sin(clock * 0.17), steep = colors.steep * (1 + aim[1] * 0.14);
		const light = { uSize: [size.width, size.height], uAt: size.at, uScale: size.scale, uToward: [Math.cos(turn), Math.sin(turn)], uSteep: steep, uTime: clock };

		const raw = target("raw", size.w, size.h);
		into(raw);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE);
		for (const [mesh, top, area] of [[sheet.side, 0, (2 * 84 * 0.998 * 142) / steep], [sheet.top, 1, 168 * 168]]) {
			put(gl, sheet, { ...light, uGrid: mesh.grid, uTop: top, uArea: area * (size.scale * per) ** 2 });
			gl.bindVertexArray(mesh.array);
			gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0, sheet.colors);
		}
		gl.bindVertexArray(plain);
		gl.disable(gl.BLEND);

		const sharp = soften(raw, "sharp", size.w, size.h, 1.0 * per);
		const near = soften(sharp, "near", Math.ceil(size.w / 3), Math.ceil(size.h / 3), (5.5 * size.scale * per) / 3);
		into(null);
		bind(0, sharp);
		bind(1, near);
		put(gl, scene, {
			...light, ...colors, uSharp: 0, uNear: 1, uWords: size.words, uDots: size.dots, uShown: ease((since + 0.4) / 2.2),
			uEye: size.eye,
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}
	// Every second and a half: does it keep up?
	function keepUp(now) {
		frames++;
		if (now - counted < 1500) return;
		const rate = (frames * 1000) / (now - counted);
		frames = 0;
		counted = now;
		if (rate >= TOO_SLOW) return;
		if (rate > 8 && step < FINE.length - 1) {
			step++;
			return measure();
		}
		moving = false;
		since = 99;
	}
	function tick() {
		const now = performance.now();
		if (since < -0.45 && document.documentElement.classList.contains("oval-landing")) { // the letters come first
			since += Math.min((now - last) / 1000, 0.1);
			last = counted = now;
			return void (raf = requestAnimationFrame(tick));
		}
		keepUp(now);
		if (!moving) return draw(1);
		odd = !odd;
		if (odd && size && size.width < 550) return void (raf = requestAnimationFrame(tick)); // it is slow enough for half the frames on a phone
		const elapsed = Math.min((now - last) / 1000, 0.1);
		last = now;
		clock += elapsed;
		since = Math.max(since, -0.45) + elapsed; // sooner if the opening was skipped
		draw(elapsed);
		raf = requestAnimationFrame(tick);
	}
	function run() {
		cancelAnimationFrame(raf);
		last = counted = performance.now();
		frames = 0;
		if (moving && visible && !document.hidden) raf = requestAnimationFrame(tick);
		else draw(1);
	}
	new ResizeObserver(measure).observe(canvas);
	new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(canvas);
	document.addEventListener("visibilitychange", run);
	window.addEventListener("oval-day-theme", () => { if (!moving) draw(1); });
	window.addEventListener("pointermove", (event) => {
		if (event.pointerType === "mouse") to = [(event.clientX / innerWidth - 0.5) * 1.6, (0.5 - event.clientY / innerHeight) * 1.6];
	});
	measure();
	run();
	return {
		// for the tests: a given moment, with the pointer somewhere
		at(time, from = [0, 0]) { clock = time; since = 99; aim = to = from; draw(0); },
	};
}
