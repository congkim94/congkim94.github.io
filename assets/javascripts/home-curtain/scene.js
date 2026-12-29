// Rings of light under the words, seen almost from their side. They breathe, and light pours down from them in
// fine threads. It takes seconds to fall, so further down it still has the shape a ring had before. Red falls
// slowest and blue fastest, which parts the colors. A hand in it draws the threads together, and where they are
// close they are bright. That goes down along with the light and loosens again. A press opens one more ring above
// that place.
import { keepPicture } from "./picture.js?v=1";
import { createRings, RINGS, DROPS, ROWS, LINES } from "./rings.js?v=1";

const LOW = -4, HIGH = 28, STEPS = 512; // of the table for through()
const ACROSS = 1024, ALONG = 80; // of the one for the threads

const LIGHT = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uTop, uFall, uFlat, uShown; // px: where the rings are, how far it is from there to the end, and how far their near side is below the middle
uniform highp sampler2D uRows, uThrough, uThreads; // see table() in rings.js, and THROUGH and THREADS
in vec2 vUv;
out vec4 color;
const float AROUND = 30.0; // px, to the sides of a hand

vec4 row(int line) { return texture(uRows, vec2(1.0 - vUv.y, (float(line) + 0.5) / ${LINES}.0)); }
// How much of a ring is in the way when it is looked through from the side, inside its edge by u of its thickness.
float through(float u) { return texture(uThrough, vec2((u - ${LOW.toFixed(1)}) / ${(HIGH - LOW).toFixed(1)}, 0.5)).r; }
// Threads: across they are apart, and on their way down they change as the ring does. x: of its far side, y: of its near one.
vec2 threads(float across, float along, int which) {
	float own = floor(across) + 0.5 + smoothstep(0.15, 0.85, fract(across));
	return texture(uThreads, vec2(fract(own / ${ACROSS}.0), fract((along + float(which) * 13.0 + 1.0) / ${ALONG}.0))).xy;
}
// How bright light is that has fallen this far, px: most where it leaves the ring, on its rim.
float faded(float fallen, float rim) {
	float far = max(fallen, 0.0);
	return smoothstep(-4.0, 5.0, fallen) * (0.7 * rim * exp(-far / 10.0) + 0.80 * exp(-far / (uFall * 0.16)) + 0.36 * exp(-far / (uFall * 0.52)));
}

void main() {
	vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uSize;
	float down = px.y - uTop, middle = uSize.x * 0.5;
	color = vec4(0.0, 0.0, 0.0, 1.0);
	if (down < -uFlat * 1.4 - 4.0) return;

	// The hand: what is here was further to the side before.
	vec2 hand = row(${LINES - 1}).xy;
	float far = px.x - (hand.x + 1.0) * middle, near = 1.45 * hand.y * exp(-far * far / (2.0 * AROUND * AROUND));
	float dense = 1.0 + near - near * far * far / (AROUND * AROUND);
	px.x += far * near;

	float x = (px.x - middle) / middle, drift = max(down, 0.0) / uFall, thick = 0.062 + 0.10 * drift;
	vec3 light = vec3(0.0);
	for (int k = 0; k < ${RINGS + DROPS}; k++) {
		vec3 much = row(k * 2 + 1).rgb;
		if (much.r + much.g + much.b < 0.004) continue;
		vec4 ring = row(k * 2);
		float beside = abs(x - ring.w);
		vec3 wide = max(ring.rgb, 0.02), inside = (wide - beside) / thick;
		if (max(inside.r, max(inside.g, inside.b)) < -3.9) continue;
		vec3 wall = sqrt(2.0 * wide * thick) * vec3(through(inside.r), through(inside.g), through(inside.b)) * sqrt(2.0 * wide / (wide + min(vec3(beside), wide)));
		// Its far side and its near side: that one hangs a little lower.
		float deep = sqrt(max(wide.g * wide.g - beside * beside, 0.0)), across = px.x * 0.85, along = wide.g * 9.0, rim = smoothstep(-0.6, 1.1, inside.g);
		vec2 both = vec2(faded(down + deep * uFlat, rim), faded(down - deep * uFlat, rim)) * (0.45 + 1.1 * threads(across, along, k));
		light += much * wall * 0.5 * (both.x + both.y);
	}
	light *= 0.154 / thick * dense;
	light = light * light / (light + 0.09) * 1.05; // what is faint gets fainter, so the dark stays dark
	light *= 1.0 - 0.75 * smoothstep(0.45, 1.0, drift);
	// Not quite white: warm, and the colors not too far apart.
	light = mix(vec3(dot(light, vec3(0.3, 0.55, 0.15))), light, 0.82) * vec3(1.04, 0.99, 0.94);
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

export function mountCurtain({ canvas, words, room }) {
	const panel = canvas.parentElement, rings = createRings();
	let clock = 11, since = 0, size = null;

	function fit(width, height) {
		const end = words.offsetTop + words.offsetHeight, top = end + Math.min(Math.max((height - end) * 0.15, 38), 76);
		size = { width, height, top, fall: height - top, flat: Math.min(width * 0.05, 24) };
	}
	// The values for the picture, elapsed seconds later.
	function step(elapsed) {
		clock += elapsed;
		since += elapsed;
		rings.step(elapsed);
		return { uTop: size.top, uFall: size.fall, uFlat: size.flat, uShown: 1 - (1 - Math.min(since / 2.4, 1)) ** 3 };
	}
	const picture = keepPicture({
		canvas, shader: LIGHT, room, fit, step, watch: words, still: 9,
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
