// The ragged edges of a tear. The shader draws them (scene.js), and they cut off what falls through it (through.js). So all of
// this is here twice, and has to stay the same: once for the graphics chip, and once for the page.
// x is how far along the tear it is, body how far that is open there, most how far a tear of this length opens, and flap
// how large the lips are that fold back.
export const PASSES = 8; // things that come through at once

export const CHANCE = `// Chance without a pattern (PCG), in whole numbers, which come out the same on every graphics chip.
float chance(ivec2 p) {
	uvec2 v = uvec2(p) * 1664525u + 1013904223u;
	v.x += v.y * 1664525u; v.y += v.x * 1664525u;
	v ^= v >> 16u;
	v.x += v.y * 1664525u; v.y += v.x * 1664525u;
	v ^= v >> 16u;
	return float(v.y >> 8u) / 16777216.0;
}
`;
// Smooth chance: the values of NOISES, and in between what is in between. The same in every 256th place.
export const RAGGED = `uniform highp sampler2D uNoise;
float noise(vec2 p) { vec2 i = floor(p), f = p - i; return texture(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0).r; }
float widest(float long_) { return clamp(2.2 + long_ * 0.026, 3.4, 11.0); }
float flaps(float long_) { return clamp(1.6 + long_ * 0.012, 2.0, 5.4); }
// It doesn't run straight: the surface gives way to one side and then the other, px.
float astray(float x, float body, float flap, float grain) {
	return min(body * 2.5, 1.0) * (flap + 1.5) * (1.8 * (noise(vec2(x / 38.0, grain)) - 0.5) + 0.8 * (noise(vec2(x / 11.0, grain + 5.0)) - 0.5) + 0.4 * (noise(vec2(x / 4.0, grain + 11.0)) - 0.5));
}
// Half the opening on one side, px.
float edge(float x, float body, float most, float seed) { return pow(body, 0.85) * most * (0.32 + 1.12 * noise(vec2(x / 30.0, seed))); }
// How much further the edge is, or less far, where it goes through this place, px. Where it hardly is open yet that is nothing.
float bitten(vec2 at, float body) { return smoothstep(0.03, 0.24, body) * (1.3 * noise(at / 7.0 + 9.0) + 0.9 * noise(at / 2.7 + 40.0) - 0.85); }
// Between two of its points it goes on as a curve, from the way it has at the one to the way it has at the other: how far that is from the straight
// line, in parts of how long that is. t: how far along it, and the ways there as how steep they are against it.
float curved(float t, float from, float to) { return t * (1.0 - t) * (from * (1.0 - t) - to * t); }
uniform vec4 uPasses[${PASSES}]; // where something comes through, px, how far that goes along the tear, and how far it is on its way
uniform float uMany; // of them
// How much of that is at this point of the tear, 0 to 1.
float passes(vec2 at) {
	float much = 0.0;
	for (int i = 0; i < int(uMany); i++) much = max(much, uPasses[i].w * smoothstep(1.35, 0.7, distance(at, uPasses[i].xy) / uPasses[i].z));
	return much;
}
`;
export const GIVES = 5; // px that both sides of the tear give way for what comes through

const clamp = (x, low, high) => Math.min(Math.max(x, low), high), mix = (a, b, t) => a + (b - a) * t, smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function chance(x, y) {
	const add = (one, other) => (one + Math.imul(other, 1664525)) >>> 0, fold = (one) => (one ^ (one >>> 16)) >>> 0;
	let a = add(1013904223, x), b = add(1013904223, y);
	for (let i = 0; i < 2; i++) { a = add(a, b); b = add(b, a); a = fold(a); b = fold(b); }
	return (b >>> 8) / 16777216;
}
export const NOISES = Float32Array.from({ length: 256 * 256 }, (_, k) => chance((k % 256) + 4096, (k >> 8) + 4096));
function noise(x, y) {
	const i = Math.floor(x), j = Math.floor(y), u = smoothstep(0, 1, x - i), v = smoothstep(0, 1, y - j), at = (a, b) => NOISES[((b & 255) << 8) | (a & 255)];
	return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
}
export const widest = (long) => clamp(2.2 + long * 0.026, 3.4, 11), flaps = (long) => clamp(1.6 + long * 0.012, 2, 5.4);
export const astray = (x, body, flap, grain) => Math.min(body * 2.5, 1) * (flap + 1.5) * (1.8 * (noise(x / 38, grain) - 0.5) + 0.8 * (noise(x / 11, grain + 5) - 0.5) + 0.4 * (noise(x / 4, grain + 11) - 0.5));
export const edge = (x, body, most, seed) => body ** 0.85 * most * (0.32 + 1.12 * noise(x / 30, seed));
export const bitten = ([x, y], body) => smoothstep(0.03, 0.24, body) * (1.3 * noise(x / 7 + 9, y / 7 + 9) + 0.9 * noise(x / 2.7 + 40, y / 2.7 + 40) - 0.85);
export const curved = (t, from, to) => t * (1 - t) * (from * (1 - t) - to * t);
export const passing = (far, { wide, much }) => much * smoothstep(1.35, 0.7, far / wide);
