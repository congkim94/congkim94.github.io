// Draws the cracks under the cursor (cursor-cracks.js) in the surface of the panel: in its own color and grain, and with the light behind it, in the same
// tones as the tear. They only say how much light comes through, and how the surface is bent there.
//
// It is a canvas over the one of the tear, under the words, and only a square of it is drawn. Outside of that, and wherever nothing has cracked, it is
// clear. Nothing runs while there is nothing to see.
import { cover } from "./dots.js?v=1";
import { createPrograms } from "./gl.js?v=1";
import { TONE, inShader, parts } from "./opening.js?v=3";
import { CHANCE, NOISES, RAGGED } from "./ragged.js?v=2";
import { COARSE, FINEST, grain } from "./scene.js?v=19";
import { createWords } from "./words.js?v=6";

const QUIET = 0.5; // how much of it there is while the pointer is on words, as somebody is reading then
const LATEST = 0.05; // seconds that go by from one frame to the next, at most
export const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const towards = (now, goal, seconds, passed) => now + (goal - now) * (1 - Math.exp(-passed / seconds)); // closer to it, by the same part each second
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

const SQUARE = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec4 uSquare; // its middle, px, and how far it goes to the sides, and up and down
out vec2 vPx;
void main() {
	vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); // one large triangle, cut off at the square
	vPx = uSquare.xy + (corner * 2.0 - 1.0) * uSquare.zw;
	gl_Position = vec4(vPx.x / uSize.x * 2.0 - 1.0, 1.0 - vPx.y / uSize.y * 2.0, 0.0, 1.0);
}`;
// The part in the middle has to have: void hint(vec2 px, inout vec3 light, inout float shade, inout float much)
// light: how much of it comes through, as in the tear (0.1 is a shimmer, 1.2 is white). shade: how the lamp of the room falls on
// the surface, above 0 where it faces that. much: how much of all this there is here, 0 to 1. Where that is 0 the canvas is clear.
const START = `#version 300 es
precision highp float;
precision highp int;
${CHANCE}${RAGGED}${TONE}uniform vec2 uSize, uGrain; // px, and see grain() in scene.js
uniform float uDots, uFade;
uniform sampler2D uWords; // words.js
in vec2 vPx;
out vec4 color;
`;
const FINISH = `
float specks() {
	float near = exp(-1.0 / (2.0 * ${COARSE} * ${COARSE} * uDots * uDots)), sum = 0.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) sum += (chance(ivec2(gl_FragCoord.xy) + ivec2(x, y) + 1) - 0.5) * (x == 0 ? 1.0 : near) * (y == 0 ? 1.0 : near);
	return 0.60 * sum / (1.0 + 2.0 * near * near); // as in scene.js, or the grain would change where a crack begins
}
void main() {
	float shade = 0.0, much = 0.0;
	vec3 light = vec3(0.0);
	hint(vPx, light, shade, much);
	much *= uFade;
	if (much < 0.004) discard;
	light *= 1.0 - 0.72 * texture(uWords, vPx / uSize).r; // less of it near the letters, so that they stay easy to read
	light = 1.5 * (1.0 - exp(-light * 0.95)); // as in the tear: the more there is, the slower it grows
	shade = clamp(shade, -0.6, 0.6);
	vec3 surface = shade > 0.0 ? mix(uRoom, vec3(1.0), shade * 0.42) : uRoom * (1.0 + shade * 1.1);
	vec3 c = tone(surface, light);
	float bright = dot(c, vec3(0.3, 0.59, 0.11));
	c += specks() * mix(uGrain.x, uGrain.y, smoothstep(0.02, 0.35, bright) * smoothstep(1.15, 0.45, bright));
	color = vec4(clamp(c, 0.0, 1.0) * much, much);
}`;

// fragment: what there is to see, see START. step(passed): goes on by that many seconds, and gives the values for the shader, or null when there is nothing
// to see any more. Of those, uTip is where the pointer is, and square what has to be drawn: its middle, px, and how far that goes to the sides, and up and down.
export function createSurface({ panel, canvas, colors, words: chosen, fragment, step }) {
	const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false });
	if (!gl) return null;
	const { program, use, ready } = createPrograms(gl), drawn = program([SQUARE, START + fragment + FINISH]), words = createWords({ panel, canvas, ...chosen }), tones = Object.fromEntries(parts.map((part, i) => [inShader(part), rgb(colors[i])]));
	let size = null, raf = 0, last = 0, known = "", ended = false, boxes = [], quiet = 1;

	const texture = (place, wraps) => {
		gl.activeTexture(gl.TEXTURE0 + place);
		gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
		for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wraps], [gl.TEXTURE_WRAP_T, wraps]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
	};
	gl.bindVertexArray(gl.createVertexArray());
	texture(0, gl.REPEAT);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 256, 256, 0, gl.RED, gl.FLOAT, NOISES);
	texture(1, gl.CLAMP_TO_EDGE);

	function measure() {
		if (!panel.clientWidth || !panel.clientHeight) return;
		const screen = window.devicePixelRatio || 1, dots = screen / Math.ceil(screen / FINEST), [width, height] = cover(canvas, panel, dots);
		size = { width, height, dots };
		known = "";
	}
	// The soft edges of the letters, made again when something about them has changed.
	function look() {
		const now = words.state();
		if (!now || now === known) return;
		known = now;
		boxes = words.boxes();
		gl.activeTexture(gl.TEXTURE1);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, words.edges());
	}
	function draw(values) {
		if (!size) return;
		gl.viewport(0, 0, canvas.width, canvas.height);
		gl.disable(gl.SCISSOR_TEST);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		if (!values) return;
		const [x, y, wide, high] = values.square;
		gl.enable(gl.SCISSOR_TEST);
		gl.scissor(Math.floor((x - wide) * size.dots), Math.floor((size.height - y - high) * size.dots), Math.ceil(wide * 2 * size.dots), Math.ceil(high * 2 * size.dots));
		use(drawn, { uSize: [size.width, size.height], uDots: size.dots, uGrain: grain(), uSquare: [x, y, wide * 2, high * 2], uNoise: 0, uWords: 1, ...tones, ...values, uFade: values.uFade * quiet });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}
	const onWords = ([x, y]) => boxes.some((one) => x > one.x - 4 && x < one.x + one.width + 4 && y > one.y - 2 && y < one.y + one.height + 2);
	function tick() {
		const now = performance.now(), passed = clamp((now - last) / 1000, 0, LATEST);
		last = now;
		const values = step(passed);
		if (values) quiet = towards(quiet, onWords(values.uTip) ? QUIET : 1, 0.12, passed);
		draw(values);
		raf = values ? requestAnimationFrame(tick) : 0;
	}
	// It goes on until step() says that there is nothing more to see.
	function wake() {
		if (raf || ended || document.hidden) return;
		look();
		last = performance.now() - 1000 / 60;
		raf = requestAnimationFrame(tick);
	}
	const stop = new AbortController(), resized = new ResizeObserver(() => { measure(); wake(); });
	resized.observe(panel);
	document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); raf = 0; if (!document.hidden) wake(); }, { signal: stop.signal });
	measure();
	return {
		wake,
		ready: ready([drawn]),
		end() {
			ended = true;
			cancelAnimationFrame(raf);
			raf = 0;
			resized.disconnect();
			stop.abort();
			gl.getExtension("WEBGL_lose_context")?.loseContext();
		},
	};
}
