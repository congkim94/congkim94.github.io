// Rings of light at the top of the panel, seen almost from their side. They open from the middle one after the
// other, and light pours down from them in fine threads. It takes seconds on its way, so further on it still has
// the shape a ring had before. Red is slowest and blue fastest, which parts the colors. A hand in it draws the
// threads together, and where they are close they are bright. That goes on along with the light and loosens again.
// A press opens one more ring in line with that place.
import { keepPicture } from "./picture.js?v=3";
import { createRings, RINGS, DROPS, ROWS, LINES } from "./rings.js?v=4";
import { createWords } from "../home-streaks/words.js?v=3";

const LOW = -4, HIGH = 28, STEPS = 512; // of the table for through()
const ACROSS = 1024, ALONG = 80; // of the one for the threads
const WAY = 1; // 1: down from the top of the panel, -1: up from its foot
const BESIDE = 40; // px between the rings and that edge, where the name is

const LIGHT = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uBase, uReach, uFlat, uShown; // px: where the rings are, how far it is from there to the other end, and how far their near side is below the middle
uniform highp sampler2D uRows, uThrough, uThreads; // see table() in rings.js, and THROUGH and THREADS
in vec2 vUv;
out vec4 color;
const float AROUND = 30.0; // px, to the sides of a hand

vec4 row(int line) { return texture(uRows, vec2(1.0 - vUv.y, (float(line) + 0.5) / ${LINES}.0)); }
// How much of a ring is in the way when it is looked through from the side, inside its edge by u of its thickness.
float through(float u) { return texture(uThrough, vec2((u - ${LOW.toFixed(1)}) / ${(HIGH - LOW).toFixed(1)}, 0.5)).r; }
// Threads: across they are apart, and on their way they change as the ring does. own: the number of the ring. x: of its far side, y: of its near one.
vec2 threads(float across, float along, float own) {
	float place = floor(across) + 0.5 + smoothstep(0.15, 0.85, fract(across));
	return texture(uThreads, vec2(fract((place + own * 37.0) / ${ACROSS}.0), (along + mod(own, 6.0) * 13.0 + 1.0) / ${ALONG}.0)).xy; // a ring keeps to 13 rows of its own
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

	// The hand: what is here was further to the side before.
	vec2 hand = row(${LINES - 1}).xy;
	float far = px.x - (hand.x + 1.0) * middle, near = 1.65 * hand.y * exp(-far * far / (2.0 * AROUND * AROUND));
	float dense = 1.0 + near - near * far * far / (AROUND * AROUND);
	px.x += far * near;

	float x = (px.x - middle) / middle, drift = max(gone, 0.0) / uReach, thick = 0.062 + 0.10 * drift;
	vec3 light = vec3(0.0);
	for (int k = 0; k < ${RINGS + DROPS}; k++) {
		vec4 much = row(k * 2 + 1);
		if (much.r + much.g + much.b < 0.004) continue;
		vec4 ring = row(k * 2);
		float beside = abs(x - ring.w);
		vec3 wide = max(ring.rgb, 0.02), inside = (wide - beside) / thick;
		if (max(inside.r, max(inside.g, inside.b)) < -3.9) continue;
		vec3 wall = sqrt(2.0 * wide * thick) * vec3(through(inside.r), through(inside.g), through(inside.b)) * sqrt(2.0 * wide / (wide + min(vec3(beside), wide)));
		// Its far side and its near side: that one hangs a little lower.
		float deep = sqrt(max(wide.g * wide.g - beside * beside, 0.0)), across = px.x * 0.85, along = wide.g * 9.0, rim = smoothstep(-0.6, 1.1, inside.g);
		vec2 both = vec2(faded(gone - deep * uFlat, rim), faded(gone + deep * uFlat, rim)) * (0.45 + 1.1 * threads(across, along, floor(texelFetch(uRows, ivec2(0, k * 2 + 1), 0).a + 0.5)));
		light += much.rgb * wall * 0.5 * (both.x + both.y);
	}
	light *= 0.154 / thick * dense;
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

// words: which of the panel's words and icons there are, see home-streaks/words.js.
export function mountCurtain({ canvas, words, room, ink }) {
	const panel = canvas.parentElement, rings = createRings(), letters = createWords({ panel, ...words });
	let clock = 11, since = 0, size = null;

	function fit(width, height) {
		const flat = Math.min(width * 0.05, 24), edge = BESIDE + flat * 1.25;
		size = { width, height, base: WAY > 0 ? edge : height - edge, reach: height - edge, flat, way: WAY };
	}
	// The values for the picture, elapsed seconds later.
	function step(elapsed) {
		clock += elapsed;
		since += elapsed;
		rings.step(elapsed);
		return { uBase: size.base, uReach: size.reach, uFlat: size.flat, uShown: 1 - (1 - Math.min(since / 2.4, 1)) ** 3 };
	}
	const picture = keepPicture({
		canvas, shader: LIGHT, room, ink, words: letters.edges, fit, step, watch: panel.querySelector(words.blocks), calm: panel.querySelector(words.calm), still: 9,
		tables: {
			uRows: { width: ROWS, height: LINES, values: () => rings.table(clock, size) },
			uThrough: { width: STEPS, height: 1, values: () => THROUGH, once: true },
			uThreads: { width: ACROSS, height: ALONG, values: () => THREADS, once: true },
		},
	});
	if (!picture) return null;

	const place = ({ clientX, clientY }) => { const edge = canvas.getBoundingClientRect(); return [clientX - edge.left, clientY - edge.top]; };
	const drop = ([x]) => rings.drop((x / size.width) * 2 - 1);
	if (picture.moves()) {
		panel.addEventListener("pointermove", (event) => rings.hold(place(event)), { passive: true });
		panel.addEventListener("pointerdown", (event) => {
			rings.hold(place(event));
			if (!event.button && !event.target.closest("a, button, p")) drop(place(event));
		}, { passive: true });
		for (const type of ["pointerleave", "pointercancel"]) panel.addEventListener(type, () => rings.hold(null));
		panel.addEventListener("pointerup", ({ pointerType }) => { if (pointerType !== "mouse") rings.hold(null); });
	}
	return {
		// for the tests
		pass: picture.pass,
		at(time) { clock = time; since = 9; },
		hold: rings.hold,
		drop,
	};
}
