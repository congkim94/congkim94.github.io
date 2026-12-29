// Rings of light around the top edge of the panel, seen almost from their side, so only their near half shows.
// They open from the middle and draw together again, and light pours down from them in fine threads. It takes seconds
// on its way, so further on it still has the shape a ring had before. Red is slowest and blue fastest, which parts
// the colors. It plays by itself and answers to nothing.
import { keepPicture } from "./picture.js?v=5";
import { table, RINGS, ROWS, LINES, BAND } from "./rings.js?v=7";
import { createWords } from "./words.js?v=4";

const LOW = -4, HIGH = 28, STEPS = 512; // of the table for through()
const ACROSS = 1024, ALONG = 80; // of the one for the threads
const START = 967.5; // seconds. After a pause, just before a wide and bright ring opens
const WAY = 1; // 1: down from the top of the panel, -1: up from its foot

const LIGHT = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uBase, uReach, uFlat, uShown; // px: where the rings are, how far it is from there to the other end, and how far their near side is below the middle
uniform highp sampler2D uRows, uThrough, uThreads; // see table() in rings.js, and THROUGH and THREADS
in vec2 vUv;
out vec4 color;

vec4 row(int line) { return texture(uRows, vec2(1.0 - vUv.y, (float(line) + 0.5) / ${LINES}.0)); }
// How much of a ring is in the way when it is looked through from the side, inside its edge by u of its thickness.
float through(float u) { return texture(uThrough, vec2((u - ${LOW.toFixed(1)}) / ${(HIGH - LOW).toFixed(1)}, 0.5)).r; }
// Threads: each is brighter and darker by turns, which goes down along with the light. So do wider folds, a few of
// them side by side. along: the row they are at, see rings.js. x: of the far side of the ring, y: of its near one.
vec2 threads(float across, float along) {
	float ring = floor(along / ${BAND}.0), place = floor(across) + 0.5 + smoothstep(0.15, 0.85, fract(across));
	vec2 thin = texture(uThreads, vec2(fract((place + ring * 137.0) / ${ACROSS}.0), along / ${ALONG}.0)).xy;
	vec2 folds = texture(uThreads, vec2(fract((across / 34.0 + ring * 61.0) / ${ACROSS}.0), along / ${ALONG}.0)).zw;
	return (0.45 + 1.1 * thin) * (0.55 + 0.9 * folds);
}
// How bright light is that has come this far, px: most where it leaves the ring, on its rim.
float faded(float came, float rim) {
	float far = max(came, 0.0);
	return smoothstep(-4.0, 5.0, came) * (0.7 * rim * exp(-far / 10.0) + 0.55 * exp(-far / (uReach * 0.09)) + 0.72 * exp(-far / (uReach * 0.50)));
}

void main() {
	vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uSize;
	float gone = (px.y - uBase) * ${WAY}.0, middle = uSize.x * 0.5;
	color = vec4(0.0, 0.0, 0.0, 1.0);
	if (gone < -uFlat * 1.5 - 4.0 || gone > uReach) return;

	float x = (px.x - middle) / middle, drift = max(gone, 0.0) / uReach, thick = 0.062 + 0.10 * drift;
	vec3 light = vec3(0.0);
	for (int k = 0; k < ${RINGS}; k++) {
		vec4 much = row(k * 2 + 1);
		if (much.r + much.g + much.b < 0.004) continue;
		vec4 ring = row(k * 2);
		float beside = abs(x - ring.a);
		vec3 wide = max(ring.rgb, 0.02), inside = (wide - beside) / thick;
		if (max(inside.r, max(inside.g, inside.b)) < -3.9) continue;
		vec3 wall = sqrt(2.0 * wide * thick) * vec3(through(inside.r), through(inside.g), through(inside.b)) * sqrt(2.0 * wide / (wide + min(vec3(beside), wide)));
		// Its far side and its near side: that one hangs a little lower.
		float deep = sqrt(max(wide.g * wide.g - beside * beside, 0.0)), across = px.x * 0.85, rim = smoothstep(-0.6, 1.1, inside.g);
		vec2 both = vec2(faded(gone - deep * uFlat, rim), faded(gone + deep * uFlat, rim)) * threads(across, much.a);
		light += much.rgb * wall * 0.5 * (both.x + both.y);
	}
	light *= 0.154 / thick;
	light = light * light / (light + 0.17) * 1.18; // what is faint gets fainter, so the dark stays dark
	light *= 1.0 - smoothstep(0.30, 0.96, drift); // weaker and weaker towards the end
	// Not quite white: warm, and the colors not too far apart.
	light = mix(vec3(dot(light, vec3(0.3, 0.55, 0.15))), light, 0.78) * vec3(1.05, 0.99, 0.93);
	color = vec4(light * uShown, 1.0);
}`;

// The sum of exp(-(s * s - u) ** 2) over all s, for each u.
const THROUGH = Float32Array.from({ length: STEPS }, (_, i) => {
	const u = LOW + ((i + 0.5) / STEPS) * (HIGH - LOW), fine = 0.004;
	let sum = 0;
	for (let s = fine / 2; s < 6; s += fine) sum += Math.exp(-((s * s - u) ** 2));
	return sum * fine * 2;
});

// How bright each thread is, by chance, but the same on every visit.
const THREADS = Float32Array.from({ length: ACROSS * ALONG * 4 }, ((seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(94));

// words: which of the panel's words and icons there are, see words.js.
// signal: ends it, when something else takes its place.
export function mountCurtain({ canvas, words, room, ink, signal }) {
	const panel = canvas.parentElement, letters = createWords({ panel, ...words });
	let clock = START, since = 0, size = null;

	function fit(width, height) {
		size = { width, height, base: WAY > 0 ? 0 : height, reach: height, flat: Math.min(width * 0.05, 24), way: WAY };
	}
	// The values for the picture, elapsed seconds later.
	function step(elapsed) {
		clock += elapsed;
		since += elapsed;
		return { uBase: size.base, uReach: size.reach, uFlat: size.flat, uShown: 1 - (1 - Math.min(since / 2.4, 1)) ** 3 };
	}
	const picture = keepPicture({
		canvas, shader: LIGHT, room, ink, words: letters.edges, fit, step, watch: panel.querySelector(words.blocks), calm: panel.querySelector(words.calm), still: 5.4, signal,
		tables: {
			uRows: { width: ROWS, height: LINES, values: () => table(clock, size) },
			uThrough: { width: STEPS, height: 1, values: () => THROUGH, once: true },
			uThreads: { width: ACROSS, height: ALONG, values: () => THREADS, once: true },
		},
	});
	if (!picture) return null;

	return {
		// for the tests
		pass: picture.pass,
		at(time) { clock = time; since = 9; },
	};
}
