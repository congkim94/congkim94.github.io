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
export const RAGGED = `${CHANCE}float noise(vec2 p) {
	vec2 i = floor(p), f = p - i, u = f * f * (3.0 - 2.0 * f);
	ivec2 k = ivec2(i) + 4096;
	return mix(mix(chance(k), chance(k + ivec2(1, 0)), u.x), mix(chance(k + ivec2(0, 1)), chance(k + ivec2(1, 1)), u.x), u.y);
}
float widest(float long_) { return clamp(2.2 + long_ * 0.026, 3.4, 11.0); }
float flaps(float long_) { return clamp(1.6 + long_ * 0.012, 2.0, 5.4); }
// It doesn't run straight: the surface gives way to one side and then the other, px.
float astray(float x, float body, float flap, float grain) {
	return min(body * 2.5, 1.0) * (flap + 1.5) * (1.8 * (noise(vec2(x / 38.0, grain)) - 0.5) + 0.8 * (noise(vec2(x / 11.0, grain + 5.0)) - 0.5) + 0.4 * (noise(vec2(x / 4.0, grain + 11.0)) - 0.5));
}
// Half the opening on one side, px. It is where the surface folds back, so it is quite smooth.
float edge(float x, float body, float most, float seed) {
	return pow(body, 0.85) * most * (0.32 + 1.12 * noise(vec2(x / 30.0, seed))) + min(body * 6.0, 1.0) * (0.35 + 1.1 * (noise(vec2(x / 7.0, seed + 9.0)) - 0.4));
}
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
	const add = (a, b) => (a + Math.imul(b, 1664525)) >>> 0, fold = (a) => (a ^ (a >>> 16)) >>> 0;
	let a = add(1013904223, x), b = add(1013904223, y);
	for (let i = 0; i < 2; i++) { a = add(a, b); b = add(b, a); a = fold(a); b = fold(b); }
	return (b >>> 8) / 16777216;
}
function noise(x, y) {
	const i = Math.floor(x), j = Math.floor(y), u = smoothstep(0, 1, x - i), v = smoothstep(0, 1, y - j), a = i + 4096, b = j + 4096;
	return mix(mix(chance(a, b), chance(a + 1, b), u), mix(chance(a, b + 1), chance(a + 1, b + 1), u), v);
}
export const widest = (long) => clamp(2.2 + long * 0.026, 3.4, 11), flaps = (long) => clamp(1.6 + long * 0.012, 2, 5.4);
export const astray = (x, body, flap, grain) => Math.min(body * 2.5, 1) * (flap + 1.5) * (1.8 * (noise(x / 38, grain) - 0.5) + 0.8 * (noise(x / 11, grain + 5) - 0.5) + 0.4 * (noise(x / 4, grain + 11) - 0.5));
export const edge = (x, body, most, seed) => body ** 0.85 * most * (0.32 + 1.12 * noise(x / 30, seed)) + Math.min(body * 6, 1) * (0.35 + 1.1 * (noise(x / 7, seed + 9) - 0.4));
export const passing = (far, { wide, much }) => much * smoothstep(1.35, 0.7, far / wide);
