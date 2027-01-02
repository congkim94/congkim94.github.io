// Draws the panel of the home page as a plain surface with light behind it. Where it is pulled it tears
// (pull.js), and the light comes out. Nothing is drawn while it is whole.
import { createPull, MOST, POINTS, ROWS, STAYS } from "./pull.js?v=14";
import { BEAM, BEAMS, BESIDE, CLOSE, OPENINGS, PUSH, SQUARES, inShader, parts, reaches } from "./opening.js?v=4";
import { CHANCE, NOISES } from "./ragged.js?v=2";
import { createWords } from "./words.js?v=6";
import { cover } from "./dots.js?v=1";

export { parts };

// The light is a little out of focus, so it is drawn with fewer dots than the screen has, and with fewer
// still if that is too much. The grain lies over it in the dots of the screen, as in home-flame/scene.js.
const DOTS = [1.5, 1], BEAM_DOTS = 0.5; // and its beams with half as many again
export const FINEST = 3, COARSE = 0.26;
const GRAIN = [0.062, 0.092], ON_PHONE = 0.8;
const TOO_SLOW = 24; // frames a second
const NEAR = 66; // px from the letters, where a tear begins to push them aside
const LATEST = 0.1; // seconds that go by from one frame to the next, at most
const phone = window.matchMedia("(max-width: 549px)"); // as in the stylesheet
export const grain = () => GRAIN.map((one) => one * (phone.matches ? ON_PHONE : 1)); // how strong it is

const QUAD = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

// The grain by itself, from -1 to 1, drawn once for each size.
const SPECKS = `#version 300 es
precision highp float;
precision highp int;
uniform float uDots, uCoarse; // dots to a px, and how coarse the grain is, px
out vec4 color;
${CHANCE}void main() {
	float near = exp(-1.0 / (2.0 * uCoarse * uCoarse * uDots * uDots)), grain = 0.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) grain += (chance(ivec2(gl_FragCoord.xy) + ivec2(x, y) + 1) - 0.5) * (x == 0 ? 1.0 : near) * (y == 0 ? 1.0 : near);
	color = vec4(0.5 + 0.5 * 0.60 * grain / (1.0 + 2.0 * near * near), 0.0, 0.0, 1.0);
}`;

// The two together, and the letters on top where they are torn. The grain is strongest in the middle tones.
const FINISH = `#version 300 es
precision highp float;
uniform highp sampler2D uPicture, uGrains, uTorn, uLetters;
uniform vec2 uGrain, uSize; // GRAIN, and px
uniform vec3 uInk;
uniform float uPrinted; // 1 when the letters are drawn here
in vec2 vUv;
out vec4 color;
void main() {
	vec3 c = texture(uPicture, vUv).rgb;
	float grain = texelFetch(uGrains, ivec2(gl_FragCoord.xy), 0).r * 2.0 - 1.0, tone = dot(c, vec3(0.3, 0.59, 0.11));
	c += grain * mix(uGrain.x, uGrain.y, smoothstep(0.02, 0.35, tone) * smoothstep(1.15, 0.45, tone));
	c = clamp(c, 0.0, 1.0);
	if (uPrinted > 0.0) {
		vec3 torn = texture(uTorn, vUv).xyz;
		vec2 push = (torn.xy * 1023.0 - 512.0) / 511.0 * ${PUSH}.0;
		c = mix(c, uInk, texture(uLetters, vec2(vUv.x, 1.0 - vUv.y) - push / uSize).a * torn.z);
	}
	color = vec4(c, 1.0);
}`;

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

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
		at[name] = [gl.getUniformLocation(made, name), type];
	}
	return { made, at };
}
function put(gl, { made, at }, values) {
	gl.useProgram(made);
	const how = { [gl.SAMPLER_2D]: "uniform1i", [gl.FLOAT]: "uniform1f", [gl.FLOAT_VEC2]: "uniform2fv", [gl.FLOAT_VEC3]: "uniform3fv", [gl.FLOAT_VEC4]: "uniform4fv" };
	for (const [name, value] of Object.entries(values)) if (at[name]) gl[how[at[name][1]]](at[name][0], value);
}

// colors: one for each of the parts, "#rrggbb".
// words: which of the panel's words and icons there are, see words.js.
// signal: ends it, when something else takes its place.
export function mountStreaks({ canvas, words: chosen, colors, signal }) {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
	if (!gl) return null;
	const panel = canvas.parentElement, pull = createPull(), words = createWords({ panel, canvas, ...chosen });
	// Each texture stays in a place of its own: the picture in 0, the grain in 1, the points of the tears in 2, the soft
	// edges of the letters in 3, where the surface is torn in 4, the letters in 5, smooth chance (ragged.js) in 6, and the
	// beams of light in 7.
	const texture = (place) => {
		const made = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0 + place);
		gl.bindTexture(gl.TEXTURE_2D, made);
		for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
		return made;
	};
	let glow, rays, finish, specks, picture, grains, torn, beams, frame, both;
	function build() {
		gl.bindVertexArray(gl.createVertexArray());
		[picture, grains, , torn, , beams] = [0, 1, 3, 4, 5, 7, 2].map(texture);
		for (const one of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, one, gl.NEAREST); // or it can't be read
		texture(6);
		for (const one of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, one, gl.REPEAT);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 256, 256, 0, gl.RED, gl.FLOAT, NOISES);
		[frame, both] = [0, 1].map(() => gl.createFramebuffer());
		glow = program(gl, SQUARES, OPENINGS);
		rays = program(gl, BEAMS, BEAM);
		finish = program(gl, QUAD, FINISH);
		specks = program(gl, QUAD, SPECKS);
	}
	build();
	const drawOn = (made, wide, high) => {
		gl.bindFramebuffer(gl.FRAMEBUFFER, made.length ? (made.length > 1 ? both : frame) : null);
		made.forEach((one, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, one, 0));
		if (made.length > 1) gl.drawBuffers(made.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
		gl.viewport(0, 0, wide, high);
	};

	const tones = colors.map(rgb);
	let size = null, step = 0, clock = 0, last = 0, counted = 0, frames = 0, raf = 0, slow = false, printed = false, known = "", soon = 0;

	function measure() {
		if (!panel.clientWidth || !panel.clientHeight) return;
		const screen = window.devicePixelRatio || 1, dots = screen / Math.ceil(screen / FINEST), before = [canvas.width, canvas.height].join(), [width, height] = cover(canvas, panel, dots);
		if (!size || before !== [canvas.width, canvas.height].join()) {
			gl.activeTexture(gl.TEXTURE1);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, canvas.width, canvas.height, 0, gl.RED, gl.UNSIGNED_BYTE, null);
			drawOn([grains], canvas.width, canvas.height);
			put(gl, specks, { uDots: dots, uCoarse: COARSE });
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
		size = { width, height, dots };
		size.picture = [width, height].map((one) => Math.ceil(one * Math.min(dots, DOTS[step])));
		size.beams = size.picture.map((one) => Math.ceil(one * BEAM_DOTS));
		for (const [place, wide] of [[gl.TEXTURE0, size.picture], [gl.TEXTURE4, size.picture], [gl.TEXTURE7, size.beams]]) {
			gl.activeTexture(place);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, ...wide, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null); // ten bits, or slow fades show steps
		}
		known = "";
		if (pull.isIdle()) prepareSoon();
		else prepare();
		draw();
	}
	// The pictures of the words, as they are on the page now. They take a moment, so they are made as soon as the words stand still, and again only when
	// something about them has changed.
	function prepare() {
		clearTimeout(soon);
		const now = words.state();
		if ((now && now === known) || !canvas.offsetWidth) return; // it isn't shown in a contrast mode
		known = now;
		gl.activeTexture(gl.TEXTURE3);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, words.edges());
		gl.activeTexture(gl.TEXTURE5);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, gl.ALPHA, gl.UNSIGNED_BYTE, words.letters(canvas.width, canvas.height, size.dots));
	}
	function prepareSoon(before = "") {
		clearTimeout(soon);
		soon = setTimeout(() => {
			const now = words.state();
			if (now && now === before && words.isSet()) prepare();
			else prepareSoon(now);
		}, 300);
	}
	function draw() {
		if (!size) return;
		const open = !pull.isIdle(), touched = open && (printed || (words.isSet() && pull.touches(words.boxes(), NEAR)));
		// A tear that gets to the letters takes them along: then they are drawn in the picture, and those of the page can't be seen until it has closed.
		if (touched !== printed) {
			if (touched) prepare();
			printed = touched;
			panel.classList.toggle("is-torn", printed);
		}
		const values = open && light();
		drawOn([picture, torn], ...size.picture);
		// The surface, and the openings where there are some.
		gl.clearBufferfv(gl.COLOR, 0, [...tones[0], 1]);
		gl.clearBufferfv(gl.COLOR, 1, [512 / 1023, 512 / 1023, 1, 1]);
		if (open) {
			put(gl, glow, values);
			gl.drawArrays(gl.TRIANGLES, 0, values.squares * 6);
		}
		drawOn([], canvas.width, canvas.height);
		put(gl, finish, { uPicture: 0, uGrains: 1, uTorn: 4, uLetters: 5, uPrinted: printed ? 1 : 0, uInk: tones[parts.indexOf("ink")], uSize: [size.width, size.height], uGrain: grain() });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}
	// The light that goes out from the tears, and what the openings need to know.
	function light() {
		const [squares, uSquare] = pull.squares(size.width, size.height, printed ? BESIDE : CLOSE, reaches), [passes, many] = pull.passes(), tears = pull.tears();
		const values = { uSize: [size.width, size.height], uTime: clock, "uTears[0]": tears, "uPasses[0]": passes, uMany: many, uSquare, uPoints: 2, uWords: 3, uNoise: 6, uBeams: 7 };
		parts.forEach((part, i) => { values[inShader(part)] = tones[i]; });
		gl.activeTexture(gl.TEXTURE2);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, POINTS, ROWS, 0, gl.RGBA, gl.FLOAT, pull.points());
		drawOn([beams], ...size.beams);
		gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE); // where the light of two of them meets, it adds up
		for (let one = 0; one < MOST; one++) if (tears[one * 8 + 3] > 1) {
			put(gl, rays, { ...values, uOne: one });
			gl.drawArrays(gl.TRIANGLES, 0, (tears[one * 8 + 3] - 1) * 6);
		}
		gl.disable(gl.BLEND);
		return { ...values, squares };
	}
	// Every second: does it keep up? If not, it is drawn with fewer dots.
	function keepUp(now) {
		frames++;
		if (now - counted < 1000) return;
		const again = slow;
		slow = (frames * 1000) / (now - counted) < TOO_SLOW;
		frames = 0;
		counted = now;
		if (slow && again && step < DOTS.length - 1) {
			step++;
			measure();
		}
	}
	function tick() {
		const now = performance.now(), passed = (now - last) / 1000, elapsed = Math.min(passed, LATEST);
		last = now;
		clock += elapsed;
		keepUp(now);
		pull.step(elapsed, passed);
		draw();
		raf = pull.isIdle() ? 0 : requestAnimationFrame(tick);
	}
	// It only runs while there is something to see.
	function wake() {
		if (!motionOk) {
			if (signal?.aborted) return;
			const now = performance.now();
			pull.step(2, (now - last) / 1000); // long enough for it to be done
			last = now;
			return draw();
		}
		if (raf || document.hidden || signal?.aborted) return;
		last = counted = performance.now();
		frames = 0;
		raf = requestAnimationFrame(tick);
	}
	const resized = new ResizeObserver(measure);
	resized.observe(panel);
	document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); raf = 0; if (!pull.isIdle()) wake(); }, { signal });
	// A phone can take the graphics away while the page is in the background. It gives them back if asked.
	canvas.addEventListener("webglcontextlost", (event) => {
		event.preventDefault();
		cancelAnimationFrame(raf);
		raf = 0;
		printed = false;
		panel.classList.remove("is-torn"); // the page's own letters are all there is now
	}, { signal });
	canvas.addEventListener("webglcontextrestored", () => { build(); size = null; measure(); if (!pull.isIdle()) wake(); }, { signal });
	signal?.addEventListener("abort", () => {
		cancelAnimationFrame(raf);
		clearTimeout(soon);
		resized.disconnect();
		printed = false;
		panel.classList.remove("is-torn");
	});
	measure();
	return {
		press(at, way) { prepare(); pull.press(at, way); wake(); }, // way: see pull.js
		drag(at) { pull.drag(at); wake(); },
		door: (...how) => pull.door(...how), // where something can come through
		glow: () => pull.glow(),
		// stays: the seconds until it closes
		release(stays = STAYS) {
			wake();
			pull.release(stays);
			if (!motionOk) setTimeout(wake, stays * 1000 + 50); // nothing slips away: then it is gone at once
		},
		// for the tests: seconds that go by, whatever the clock says
		pass(seconds) { cancelAnimationFrame(raf); raf = 0; for (let t = 0; t < seconds; t += 0.016) { clock += 0.016; pull.step(0.016); } draw(); },
	};
}
