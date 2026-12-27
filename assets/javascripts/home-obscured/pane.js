// A pane of obscured glass across the home page's hero, and something behind it.
//
// Obscured glass does not blur. Its surface is pressed full of small dimples, and each one bends
// the look through it another way, so every spot shows a place a little beside the one behind it.
// Where the view is even nothing seems to happen. Where a light ends, its edge breaks up into
// facets, and they lie around the light like the lines of a fingerprint. The farther behind the
// glass a thing is, the farther beside it the look lands, and the less is left of its shape.
//
// - PRESSED works out the dimples once, as slopes on a tile that repeats.
// - SCENES are what is behind the glass, at three distances from it: far, mid and close. They are
//   drawn sharp and small, and once more as a haze, since a dimple is not perfectly smooth either.
// - PANE looks through the dimples at all of them.

const TILE = 270; // px the tile covers
const FINE = 1024; // dots across it
const DOTS = [2, 1.5, 1]; // the most dots to a pixel. A device that can't keep up goes down a step, and past the last one the view stands still
const TOO_SLOW = 22; // frames a second. It is drawn at 30

const QUAD = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const PRESSED = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 color;
vec2 way(vec2 i, float n) {
	i = mod(i, n);
	float a = fract(sin(dot(i, vec2(127.1, 311.7)) + n) * 43758.5453) * 6.2831853;
	return vec2(cos(a), sin(a));
}
// Smooth noise, n cells across the tile, so that it repeats with it.
float noise(vec2 uv, float n) {
	vec2 p = uv * n, i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	return mix(mix(dot(way(i, n), f), dot(way(i + vec2(1, 0), n), f - vec2(1, 0)), u.x),
		mix(dot(way(i + vec2(0, 1), n), f - vec2(0, 1)), dot(way(i + vec2(1, 1), n), f - vec2(1, 1)), u.x), u.y);
}
float height(vec2 uv) {
	uv += 0.0035 * vec2(noise(uv, 31.0), noise(uv + 0.37, 29.0)); // no two dimples alike
	return noise(uv, 71.0) + 0.55 * noise(uv + 0.21, 109.0) + 0.50 * noise(uv + 0.53, 41.0) + 0.10 * noise(uv + 0.71, 180.0);
}
void main() {
	const float e = 0.5 / ${FINE}.0;
	vec2 slope = vec2(height(vUv + vec2(e, 0)) - height(vUv - vec2(e, 0)), height(vUv + vec2(0, e)) - height(vUv - vec2(0, e))) / (2.0 * e);
	color = vec4(slope / 62.0, 0.0, 1.0); // about 1 on average
}`;

// What every scene can use. Places are in px from the top left of the pane, y down.
const SCENE = (behind) => `#version 300 es
precision highp float;
uniform vec2 uSize, uFrom; // uFrom: where the glow has its center
uniform vec4 uWords; // left, top, right, bottom of the sentence
uniform vec3 uPointer; // where it is, and how much of it there is
uniform float uTime, uScale, uBox, uDark, uSnow, uRain, uBare, uPhone; // uBare: 1 in winter, when trees have no leaves
uniform vec3 uPage, uPaper, uPaperB, uWarmth, uHighlight, uDay; // linear. uDay: what the light of the hour does to colors
in vec2 vUv;
layout(location = 0) out vec4 far;
layout(location = 1) out vec4 mid;
layout(location = 2) out vec4 close;
float disc(vec2 p, vec2 at, float r, float soft) { return smoothstep(r + soft, r - soft, length(p - at)); }
// A light: a solid middle, and the haze around it.
float lamp(vec2 p, vec2 at, float r) { float d = length(p - at) / r; return 0.82 * exp(-pow(d, 4.0)) + 0.24 * exp(-d * d * 0.32) + 0.05 * exp(-d * 0.42); }
float oval(vec2 p, vec2 at, vec2 r) { p = (p - at) / r; return exp(-dot(p, p)); }
float box(vec2 p, vec2 from, vec2 to, float soft) { vec2 a = smoothstep(from - soft, from + soft, p) * smoothstep(to + soft, to - soft, p); return a.x * a.y; }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float clumps(vec2 p) { return 0.52 * noise(p) + 0.30 * noise(p * 2.1 + 7.0) + 0.18 * noise(p * 4.3 + 3.0); }
// A stroke that tapers, for trunks and branches.
float stroke(vec2 p, vec2 a, vec2 b, float from, float to) {
	vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0), w = mix(from, to, t);
	return smoothstep(w + 2.5, w - 2.5, length(p - a - d * t));
}
// Snow on its way down, in cells of this size.
float flakes(vec2 p, float cell, float speed) {
	p += vec2(14.0 * sin(uTime * 0.5 + p.y / 160.0), -uTime * speed);
	vec2 i = floor(p / cell), at = (i + 0.2 + 0.6 * vec2(hash(i), hash(i + 17.0))) * cell;
	return step(0.35, hash(i + 5.0)) * disc(p, at, cell * (0.05 + 0.05 * hash(i + 9.0)), cell * 0.05);
}
void over(inout vec4 c, vec3 with, float a) { c = c * (1.0 - a) + vec4(with, 1.0) * a; }
void main() {
	vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize, W = uSize;
	float s = uScale;
	vec2 beside = max(max(uWords.xy - uPointer.xy, uPointer.xy - uWords.zw), 0.0);
	float held = uPointer.z * smoothstep(10.0, 110.0 * uScale, length(beside)); // its light goes out behind the words
	far = vec4(0.0, 0.0, 0.0, 1.0); mid = vec4(0.0); close = vec4(0.0);
${behind}
}`;

const SCENES = {
	glow: {
		name: "Glow",
		away: [34, 22, 12],
		behind: `
	// The site's glow: a leaning oval in the colors of the hour.
	vec2 drift = vec2(sin(uTime * 0.11), cos(uTime * 0.09)) * 10.0 * s;
	float turn = 0.785 + 0.05 * sin(uTime * 0.07);
	vec2 q = (p - uFrom - drift) / uBox, r = vec2(q.x * cos(turn) + q.y * sin(turn), q.y * cos(turn) - q.x * sin(turn)), uv = q + 0.5;
	vec3 c = uPaper;
	c = mix(c, uHighlight, smoothstep(0.44, 0.0, length((uv - vec2(0.23, 0.48 + 0.03 * sin(uTime * 0.17))) / vec2(0.9, 1.1))));
	c = mix(c, uWarmth, smoothstep(0.50, 0.0, length((uv - vec2(0.68, 0.64 + 0.03 * cos(uTime * 0.13))) / vec2(1.1, 0.95))));
	c = mix(c, uPaperB, smoothstep(0.50, 0.0, length((uv - vec2(0.81, 0.19)) / vec2(1.0, 0.95))));
	c *= 1.0 - uDark * mix(0.06, 0.42, uPhone); // so that white words can be read on it
	far.rgb = mix(uPage, c, smoothstep(1.08, 0.90, length(r / vec2(0.2932, 0.4139))));
	// The pointer holds a small light close behind the glass.
	over(close, mix(uHighlight, vec3(1.0), 0.25), 0.9 * held * min(lamp(p, uPointer.xy, 26.0 * s), 1.0));`,
	},
	street: {
		name: "Street",
		away: [46, 25, 15],
		behind: `
	// Pale sky and a building, what stands on the pavement, and the lights that drive by.
	float lamps = mix(0.72, 1.0, max(uDark, 0.6 * uRain));
	vec3 c = mix(vec3(0.60, 0.61, 0.56), vec3(0.40, 0.45, 0.47), smoothstep(0.0, 0.85, p.y / W.y));
	c = mix(c, vec3(0.21, 0.42, 0.66), 0.85 * oval(p, W * vec2(-0.02, 0.50), W * vec2(0.17, 0.22)));
	c = mix(c, vec3(0.27, 0.52, 0.58), 0.75 * oval(p, W * vec2(0.09, 0.90), W * vec2(0.13, 0.17)));
	vec3 stone = mix(vec3(0.085, 0.115, 0.115), vec3(0.060, 0.080, 0.080), p.y / W.y);
	stone = mix(stone, vec3(0.17, 0.29, 0.27), 0.9 * oval(p, W * vec2(0.90, 0.36), W * vec2(0.085, 0.10)));
	stone = mix(stone, vec3(0.13, 0.115, 0.10), 0.8 * oval(p, W * vec2(0.93, 0.62), W * vec2(0.07, 0.07)));
	c = mix(c, stone, smoothstep(-34.0 * s, 34.0 * s, p.x - W.x * mix(0.765, 1.02, uPhone * smoothstep(uWords.y - 110.0, uWords.y - 40.0, p.y) + uPhone * 0.18 * smoothstep(uWords.y - 40.0, uWords.y - 110.0, p.y))) * smoothstep(-22.0, 22.0, p.y - 96.0)); // its roof, and sky behind the menu
	c = mix(c, vec3(0.035, 0.040, 0.048), 0.70 * smoothstep(0.90, 1.06, p.y / W.y) * smoothstep(0.10, 0.26, p.x / W.x));
	far.rgb = c * uDay;
	far.rgb += vec3(1.25, 1.20, 1.00) * oval(p, W * vec2(0.0, 0.0), W * vec2(0.13, 0.20)) * (1.0 - uDark) * mix(1.0, 0.25, max(uRain, uSnow));
	far.rgb += uDark * vec3(0.16, 0.30, 0.30) * oval(p, W * vec2(0.90, 0.36), W * vec2(0.07, 0.09));
	far.rgb += uDark * vec3(0.05, 0.13, 0.30) * oval(p, W * vec2(0.02, 0.55), W * vec2(0.10, 0.16));

	over(mid, vec3(0.16, 0.18, 0.20) * uDay, 0.60 * box(p, vec2(W.x * 0.165, W.y * 0.50), vec2(W.x * 0.205, W.y * 1.2), 12.0 * s));
	// The traffic light: red for a while, then green, then amber.
	vec2 post = vec2(W.x * mix(0.720, 0.70, uPhone), W.y * mix(0.36, 0.17, uPhone));
	float turn = mod(uTime, 34.0), red = smoothstep(0.0, 0.25, turn) * smoothstep(17.25, 17.0, turn), green = smoothstep(17.0, 17.25, turn) * smoothstep(30.25, 30.0, turn), amber = smoothstep(30.0, 30.25, turn) * smoothstep(34.0, 33.75, turn);
	vec3 now = (red * vec3(1.25, 0.12, 0.17) + green * vec3(0.10, 0.92, 0.52) + amber * vec3(1.35, 0.72, 0.10)) * lamps;
	far.rgb += now * 0.12 * oval(p, post + vec2(72.0 * s, 4.0 * s), vec2(38.0, 26.0) * s); // and in the wet wall beside it
	over(mid, now, min(lamp(p, post, 36.0 * s), 1.0));
	// Cars. Headlights come from the right, tail lights go after them on the other side.
	float road = W.y * mix(0.83, 0.86, uPhone), a = fract(uTime / 27.0 + 0.23), b = fract(uTime / 36.0 + 0.70);
	vec2 car = vec2(mix(W.x + 260.0 * s, -300.0 * s, a), road), gone = vec2(mix(-260.0 * s, W.x + 260.0 * s, b), road + 44.0 * s);
	over(mid, vec3(0.045, 0.050, 0.060) * mix(vec3(1.0), uDay, 0.6), 0.72 * box(p, car + vec2(8.0, -46.0) * s, car + vec2(330.0, 34.0) * s, 20.0 * s));
	over(mid, vec3(0.045, 0.050, 0.060) * mix(vec3(1.0), uDay, 0.6), 0.55 * box(p, car + vec2(92.0, -84.0) * s, car + vec2(262.0, -40.0) * s, 20.0 * s));
	mid.rgb += vec3(2.7, 2.6, 2.15) * lamps * (0.62 * lamp(p, car, 42.0 * s) + 0.42 * lamp(p, car + vec2(78.0, -4.0) * s, 32.0 * s));
	mid.rgb += vec3(1.3, 0.07, 0.06) * lamps * (lamp(p, gone, 18.0 * s) + lamp(p, gone + vec2(-62.0, 0.0) * s, 18.0 * s));

	// A shop's lamp, and a small tree in front of it, close to the glass.
	vec2 shop = vec2(W.x * mix(0.640, 0.22, uPhone), W.y * mix(0.665, 0.22, uPhone)), tree = shop + vec2(52.0, 118.0) * s; // no room for the tree on a phone
	over(mid, vec3(1.35, 0.95, 0.42) * lamps, min(lamp(p, shop, 34.0 * s), 1.0));
	vec2 sway = p + vec2(4.0 * s * sin(uTime * 0.6 + p.y / (120.0 * s)), 0.0);
	float round_ = length((sway - tree) / vec2(84.0, 92.0) / s), leaves = smoothstep(0.10, -0.06, round_ - 0.72 - 0.95 * (clumps(sway / (46.0 * s)) - 0.5));
	vec3 leaf = mix(vec3(0.060, 0.072, 0.024), vec3(0.27, 0.27, 0.085), clamp(0.55 - dot(sway - tree, vec2(0.5, 1.0)) / (170.0 * s) + 0.9 * (noise(sway / (24.0 * s)) - 0.5), 0.0, 1.0)) * mix(vec3(1.0), vec3(1.0, 0.86, 0.80), uBare) * uDay;
	leaf += vec3(0.26, 0.17, 0.05) * uDark * exp(-length(sway - shop) / (58.0 * s)); // lit by the lamp behind it
	over(close, vec3(0.05, 0.045, 0.04) * uDay, (1.0 - uPhone) * 0.85 * stroke(sway, tree, vec2(tree.x + 4.0 * s, W.y * 1.1), 7.0 * s, 8.0 * s));
	over(close, leaf, (1.0 - uPhone) * 0.94 * leaves);
	over(mid, vec3(1.0) * uDay * 0.9, uSnow * 0.8 * flakes(p, 62.0 * s, 46.0 * s));
	over(close, vec3(1.0) * uDay * 0.9, uSnow * 0.8 * flakes(p + 31.0, 94.0 * s, 74.0 * s));
	close.rgb += vec3(1.5, 1.35, 1.0) * mix(0.10, 0.55, uDark) * held * lamp(p, uPointer.xy, 26.0 * s);`,
	},
	garden: {
		name: "Garden",
		away: [44, 24, 13],
		behind: `
	// Sky over a hedge, a tree in the wind, and a branch that reaches almost to the glass.
	vec3 sky = mix(vec3(0.40, 0.56, 0.68), vec3(0.74, 0.77, 0.70), smoothstep(-0.05, 0.62, p.y / W.y));
	sky = mix(sky, mix(vec3(0.66, 0.50, 0.55), vec3(0.78, 0.70, 0.58), smoothstep(-0.05, 0.5, p.y / W.y)), clamp((uDay.r - uDay.b) * 1.8, 0.0, 1.0) * (1.0 - uDark)); // a low sun
	sky = mix(sky, vec3(0.66, 0.68, 0.70), max(uRain, uSnow) * 0.85);
	vec3 hedge = mix(vec3(0.20, 0.27, 0.10), vec3(0.36, 0.42, 0.17), noise(p / (150.0 * s)));
	hedge = mix(hedge, vec3(0.42, 0.39, 0.33), uBare * 0.80);
	hedge = mix(hedge, vec3(0.80, 0.83, 0.86), uSnow * 0.75);
	float ground = W.y * 0.80 + 26.0 * s * sin(p.x / (210.0 * s)) + 40.0 * s * (noise(vec2(p.x / (90.0 * s), 1.0)) - 0.5);
	far.rgb = mix(sky, hedge, smoothstep(-30.0 * s, 30.0 * s, p.y - ground)) * uDay;
	// The sun, or the moon.
	vec2 sun = W * mix(vec2(0.70, 0.27), vec2(0.36, 0.20), uPhone);
	float open = 1.0 - 0.92 * max(uRain, uSnow);
	far.rgb += open * mix(vec3(2.2, 1.95, 1.35), vec3(0.62, 0.72, 0.92), uDark) * lamp(p, sun, mix(46.0, 34.0, uDark) * s);
	far.rgb += open * mix(vec3(0.30, 0.25, 0.12), vec3(0.018, 0.026, 0.046), uDark) * oval(p, sun, vec2(300.0, 260.0) * s);
	// A window with a light in it, across the garden, by night.
	far.rgb += uDark * vec3(1.0, 0.62, 0.22) * box(p, W * mix(vec2(0.105, 0.60), vec2(0.14, 0.83), uPhone), W * mix(vec2(0.105, 0.60), vec2(0.14, 0.83), uPhone) + vec2(58.0, 74.0) * s, 6.0 * s);

	float wind = 7.0 * s * sin(uTime * 0.55 + p.y / (170.0 * s)) + 3.0 * s * sin(uTime * 1.3 + p.x / (90.0 * s));
	vec2 q = p + vec2(wind * smoothstep(1.0, 0.2, p.y / W.y), 0.0), root = vec2(W.x * mix(0.845, 0.97, uPhone), W.y * 1.04);
	vec3 bark = vec3(0.085, 0.066, 0.052);
	vec2 fork = root + vec2(-14.0 * s, -W.y * mix(0.42, 0.63, uPhone)), l = fork + vec2(-150.0, -170.0) * s, r = fork + vec2(120.0, -230.0) * s, m = fork + vec2(-20.0, -290.0) * s;
	float wood = max(stroke(q, root, fork, 17.0 * s, 11.0 * s), max(stroke(q, fork, l, 8.0 * s, 2.0 * s), max(stroke(q, fork, r, 8.0 * s, 2.0 * s), stroke(q, fork, m, 8.0 * s, 2.0 * s))));
	// Its smaller branches, and the twigs as the brown mist they are from here. Only seen when it is bare.
	if (uBare > 0.0) for (int i = 0; i < 18; i++) {
		float k = float(i), t = 0.25 + 0.72 * fract(k * 0.618), side = mod(k, 2.0) * 2.0 - 1.0;
		vec2 end = i % 3 == 0 ? l : i % 3 == 1 ? r : m, from = mix(fork, end, t), d = normalize(end - fork);
		d = normalize(d + side * (0.55 + 0.5 * fract(k * 0.37)) * vec2(-d.y, d.x));
		wood = max(wood, uBare * stroke(q, from, from + d * (150.0 - 78.0 * t) * s, 3.6 * s, 0.8 * s));
	}
	over(mid, bark * uDay, 0.92 * wood);
	vec2 crown = (q - fork - vec2(-6.0, -150.0) * s) / vec2(285.0, 235.0) / s;
	float mass = clumps(q / (74.0 * s) + 3.0) - 0.36 - 0.75 * smoothstep(0.45, 1.25, length(crown));
	float leaf = smoothstep(-0.015, 0.045, mass) * (1.0 - uBare);
	float toSun = clamp(0.5 + 0.9 * dot(normalize(sun - fork + 1.0), crown) * 0.6 + 1.6 * (noise(q / (30.0 * s)) - 0.5), 0.0, 1.0);
	vec3 green = mix(vec3(0.045, 0.095, 0.030), vec3(0.34, 0.44, 0.09), toSun);
	over(mid, green * uDay, 0.94 * leaf);
	over(mid, vec3(0.20, 0.155, 0.125) * uDay, 0.42 * uBare * smoothstep(1.15, 0.35, length(crown) + 0.5 * (clumps(q / (60.0 * s)) - 0.5)));
	over(mid, vec3(1.0) * uDay * 0.92, uSnow * 0.75 * flakes(p, 62.0 * s, 46.0 * s));

	// The near branch, from the lower left.
	vec2 n = p + vec2(0.0, 5.0 * s * sin(uTime * 0.7) + 3.0 * s * sin(uTime * 1.7)) * smoothstep(0.0, 260.0 * s, p.x);
	vec2 tip = vec2(230.0 * s, W.y * mix(0.70, 0.86, uPhone)), base = vec2(-30.0 * s, W.y * mix(0.93, 1.02, uPhone));
	over(close, bark * uDay * 0.8, 0.9 * stroke(n, base, tip, 7.0 * s, 2.5 * s));
	for (int i = 0; i < 9; i++) {
		float k = float(i), up = mod(k, 2.0) * 2.0 - 1.0;
		vec2 at = mix(base, tip, 0.22 + k * 0.094) + vec2(6.0, up * 24.0) * s, d = n - at;
		float a = -0.55 + up * 0.85 + 0.25 * sin(k * 2.3) + 0.06 * sin(uTime * 1.1 + k);
		d = vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a)) / s;
		float one = smoothstep(1.12, 0.86, length(d / vec2(27.0, 11.0 * (1.0 - 0.012 * d.x))));
		over(close, mix(vec3(0.06, 0.12, 0.035), vec3(0.24, 0.36, 0.08), fract(k * 0.618)) * uDay, 0.95 * one * (1.0 - uBare));
	}
	over(close, vec3(1.0) * uDay * 0.92, uSnow * 0.8 * flakes(p + 31.0, 94.0 * s, 74.0 * s));
	close.rgb += vec3(1.5, 1.35, 1.0) * mix(0.12, 0.50, uDark) * held * lamp(p, uPointer.xy, 26.0 * s);`,
	},
};

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uStep;
uniform float uSigma;
in vec2 vUv;
out vec4 color;
void main() {
	vec4 sum = texture(uImage, vUv);
	float all = 1.0;
	for (int i = 1; i <= int(clamp(ceil(uSigma * 2.5), 1.0, 24.0)); i++) {
		float w = exp(-0.5 * float(i * i) / (uSigma * uSigma));
		sum += (texture(uImage, vUv + uStep * float(i)) + texture(uImage, vUv - uStep * float(i))) * w;
		all += 2.0 * w;
	}
	color = sum / all;
}`;

const PANE = `#version 300 es
precision highp float;
uniform sampler2D uGlass, uFar, uMid, uClose, uFarHaze, uMidHaze, uCloseHaze;
uniform vec2 uSize;
uniform vec3 uAway, uPage; // uAway: how far beside itself each of the three is seen, in px
uniform float uDots, uDark, uShown;
uniform int uLooks;
in vec2 vUv;
out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec4 through(sampler2D sharp, sampler2D haze, vec2 uv, vec2 off) {
	// Glass bends violet a little more than red.
	vec4 c = texture(sharp, uv + off);
	c.r = texture(sharp, uv + off * 0.955).r;
	c.b = texture(sharp, uv + off * 1.045).b;
	return mix(c, texture(haze, uv + off * 0.55), 0.46);
}
void main() {
	vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize, tilt = vec2(0.0);
	vec3 c = vec3(0.0);
	for (int i = 0; i < uLooks; i++) {
		vec2 at = p + (vec2(fract(float(i) * 0.618 + 0.25), (float(i) + 0.5) / float(uLooks)) - 0.5) / uDots;
		vec2 bent = texture(uGlass, at / ${TILE}.0).xy;
		bent += 0.20 * vec2(sin(at.y / 61.0 + sin(at.x / 97.0)), sin(at.x / 73.0 + 1.7 * sin(at.y / 113.0))); // and the pane itself is not quite flat
		tilt += bent;
		vec2 uv = vec2(at.x, uSize.y - at.y) / uSize, off = bent * vec2(1.0, -1.0) / uSize;
		vec3 one = through(uFar, uFarHaze, uv, off * uAway.x).rgb;
		vec4 mid = through(uMid, uMidHaze, uv, off * uAway.y), close = through(uClose, uCloseHaze, uv, off * uAway.z);
		one = one * (1.0 - mid.a) + mid.rgb;
		c += one * (1.0 - close.a) + close.rgb;
	}
	c /= float(uLooks);
	tilt /= float(uLooks);
	// The front of the pane catches the light of the room on the side of each dimple that faces it.
	float faces = dot(tilt, normalize(vec2(-0.5, -1.0)));
	c *= 1.0 + 0.015 * faces;
	c += 0.0035 * pow(max(faces, 0.0), 3.0) * mix(1.0, 0.25, uDark);
	c = mix(uPage, c, uShown);
	c = c / (1.0 + max(c - 1.0, 0.0) * 0.6);
	c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
	c += (hash(gl_FragCoord.xy) - 0.5) / 220.0;
	color = vec4(c, 1.0);
}`;

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);

// The light of each hour, as a color that things are seen in.
const HOURS = {
	dawn: [0.070, 0.120, 0.172], sunrise: [1.12, 0.96, 0.82], noon: [1.12, 1.12, 1.10],
	sunset: [1.18, 0.88, 0.66], dusk: [0.17, 0.115, 0.20], evening: [0.034, 0.042, 0.070],
};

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

export const names = Object.entries(SCENES).map(([key, { name }]) => [key, name]);

export function mountPane({ pane, words, scene: first }) {
	const canvas = document.createElement("canvas");
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
	if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null;
	pane.append(canvas);
	gl.bindVertexArray(gl.createVertexArray());

	const glass = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, glass);
	gl.texStorage2D(gl.TEXTURE_2D, Math.log2(FINE) + 1, gl.RGBA16F, FINE, FINE);
	const press = gl.createFramebuffer();
	gl.bindFramebuffer(gl.FRAMEBUFFER, press);
	gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, glass, 0);
	gl.viewport(0, 0, FINE, FINE);
	put(gl, program(gl, QUAD, PRESSED), {});
	gl.drawArrays(gl.TRIANGLES, 0, 3);
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	gl.generateMipmap(gl.TEXTURE_2D);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

	const views = {}, blur = program(gl, QUAD, BLUR), look = program(gl, QUAD, PANE), held = {};
	function target(name, w, h) {
		const old = held[name];
		if (old && old.w === w && old.h === h) return old;
		if (old) gl.deleteTexture(old.texture);
		const texture = gl.createTexture(), buffer = old ? old.buffer : gl.createFramebuffer();
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
		for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
		return (held[name] = { texture, buffer, w, h });
	}
	const all = gl.createFramebuffer(); // to draw the three distances at once
	const bind = (unit, { texture }) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture); };
	const fill = (buffer, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
	function haze(from, name, w, h, sigma) {
		const half = target(`${name}-half`, w, h), done = target(name, w, h);
		for (const [read, write, x, y] of [[from, half, 1 / w, 0], [half, done, 0, 1 / h]]) {
			bind(1, read);
			put(gl, blur, { uImage: 1, uSigma: sigma, uStep: [x, y] });
			fill(write.buffer, w, h);
		}
		return done;
	}
	const opening = document.documentElement.classList.contains("oval-landing");
	let scene = first, size = null, colors = null, step = 0, moving = motionOk;
	let clock = 4, since = !motionOk ? 99 : opening ? -3.2 : 0, last = 0, counted = 0, frames = 0, raf = 0, visible = true;
	let pointer = [0, 0, 0], to = [0, 0, 0];

	const wanted = () => {
		const root = document.documentElement, c = window.__ovalDayTheme || {}, hour = root.dataset.timeOfDay, weather = root.dataset.weather, now = {};
		for (const [key, value] of [["uPage", root.style.getPropertyValue("--day-page").trim()], ["uPaper", c.paper], ["uPaperB", c.paperB], ["uWarmth", c.warmth], ["uHighlight", c.highlight]]) now[key] = linear(value || "#fcfcfc");
		now.uDay = HOURS[hour] || HOURS.noon;
		now.uDark = ["dawn", "dusk", "evening"].includes(hour) ? 1 : 0;
		now.uSnow = weather === "snow" ? 1 : 0;
		now.uRain = weather === "rain" ? 1 : 0;
		now.uBare = root.dataset.season === "winter" || weather === "snow" ? 1 : 0;
		if (weather === "snow" || weather === "rain") now.uDay = mix(now.uDay, Array(3).fill((now.uDay[0] + now.uDay[1] + now.uDay[2]) / 3), 0.7).map((v) => v * (weather === "snow" ? 1.08 : 0.82));
		return now;
	};
	function measure() {
		const width = pane.clientWidth, height = pane.clientHeight;
		if (!width || !height) return;
		const dots = Math.min(window.devicePixelRatio || 1, DOTS[step]), w = Math.round(width * dots), h = Math.round(height * dots);
		if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
		const edge = pane.getBoundingClientRect(), line = words.getBoundingClientRect(), phone = window.innerWidth < 550;
		const place = [line.left - edge.left, line.top - edge.top, line.right - edge.left, line.bottom - edge.top];
		size = {
			dots, uSize: [width, height], uWords: place, uPhone: phone ? 1 : 0, uScale: phone ? 0.72 : Math.min(Math.max(Math.min(width / 1392, height / 796), 0.55), 1.5),
			// The glow leans on the end of the sentence, as on the home page.
			uFrom: phone ? [(370 / 440) * window.innerWidth - (edge.left), 0.414 * window.innerHeight - 12] : [place[2], place[1] + 66],
			uBox: phone ? 1.73 * window.innerWidth : 440 + ((window.innerWidth - 550) * 340) / 920,
		};
		draw(0);
	}
	function draw(elapsed) {
		if (!size) return;
		const next = wanted();
		if (!colors || !moving) colors = next;
		else for (const key of Object.keys(next)) colors[key] = mix(colors[key], next[key], 1 - Math.exp(-elapsed / 0.24));
		pointer = [...mix(pointer.slice(0, 2), to.slice(0, 2), 1 - Math.exp(-elapsed / 0.16)), mix(pointer[2], to[2], 1 - Math.exp(-elapsed / 0.45))];
		const [width, height] = size.uSize, away = SCENES[scene].away.map((n) => n * size.uScale), w = Math.ceil(width / 2), h = Math.ceil(height / 2);
		views[scene] ||= program(gl, QUAD, SCENE(SCENES[scene].behind));
		const sharp = ["far", "mid", "close"].map((name) => target(name, w, h));
		gl.bindFramebuffer(gl.FRAMEBUFFER, all);
		sharp.forEach(({ texture }, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0));
		gl.drawBuffers(sharp.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
		put(gl, views[scene], { ...size, ...colors, uTime: clock, uPointer: pointer });
		fill(all, w, h);
		const soft = sharp.map((one, i) => haze(one, `haze${i}`, Math.ceil(width / 5), Math.ceil(height / 5), (away[i] * 0.95) / 5));

		[{ texture: glass }, ...sharp, ...soft].forEach((one, unit) => bind(unit, one));
		put(gl, look, {
			...size, ...colors, uGlass: 0, uFar: 1, uMid: 2, uClose: 3, uFarHaze: 4, uMidHaze: 5, uCloseHaze: 6, uAway: away, uShown: ease(since / 2.4),
		});
		gl.uniform1i(gl.getUniformLocation(look.made, "uLooks"), size.dots >= 1.5 ? 2 : 4);
		gl.uniform1f(gl.getUniformLocation(look.made, "uDots"), size.dots);
		fill(null, canvas.width, canvas.height);
	}
	// Every second and a half: does it keep up?
	function keepUp(now) {
		frames++;
		if (now - counted < 1500) return;
		const rate = (frames * 1000) / (now - counted);
		frames = 0;
		counted = now;
		if (rate >= TOO_SLOW) return;
		if (rate > 7 && step < DOTS.length - 1) {
			step++;
			return measure();
		}
		moving = false;
		since = 99;
	}
	function tick() {
		const now = performance.now();
		if (now - last < 30) return void (raf = requestAnimationFrame(tick));
		const elapsed = Math.min((now - last) / 1000, 0.1), waits = since < 0 && document.documentElement.classList.contains("oval-landing");
		last = now;
		since = waits ? since + elapsed : Math.max(since, 0) + elapsed;
		if (waits) counted = now;
		else {
			keepUp(now);
			if (!moving) return draw(1);
			clock += elapsed;
			draw(elapsed);
		}
		raf = requestAnimationFrame(tick);
	}
	function run() {
		cancelAnimationFrame(raf);
		last = counted = performance.now();
		frames = 0;
		if (moving && visible && !document.hidden) raf = requestAnimationFrame(tick);
		else draw(1);
	}
	new ResizeObserver(measure).observe(pane);
	new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(pane);
	document.addEventListener("visibilitychange", run);
	window.addEventListener("oval-day-theme", () => { if (!moving) draw(1); });
	window.addEventListener("pointermove", (event) => {
		if (event.pointerType !== "mouse" || !moving) return;
		const edge = pane.getBoundingClientRect(), at = [event.clientX - edge.left, event.clientY - edge.top], over = at[0] > 0 && at[1] > 0 && at[0] < edge.width && at[1] < edge.height;
		if (over && to[2] === 0) pointer = [...at, pointer[2]];
		to = over ? [...at, 1] : [to[0], to[1], 0];
	});
	document.documentElement.addEventListener("pointerleave", () => { to[2] = 0; });
	measure();
	run();
	return {
		show(next) { scene = next; draw(moving ? 0 : 1); },
		// for the tests: a given moment, with the pointer somewhere
		at(time, held = [0, 0, 0]) { clock = time; since = 99; pointer = to = held; draw(0); },
	};
}
