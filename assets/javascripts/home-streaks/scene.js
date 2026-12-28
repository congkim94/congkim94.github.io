// Draws the panel of the home page as a plain surface with light behind it, which comes out in streaks where
// it is pulled (pull.js). Nothing is drawn while there are none.
import { createPull, MOST } from "./pull.js?v=1";

export const parts = ["room", "smoke", "haze", "hot", "gold", "white"]; // --flame-… of the theme, darker to hotter
const STRANDS = 13; // in each streak
// The light is a little out of focus, so it is drawn with fewer dots than the screen has, and with fewer
// still if that is too much. The grain lies over it in the dots of the screen, as in home-flame/scene.js.
const DOTS = [1.5, 1, 0.7], FINEST = 3;
const GRAIN = [0.062, 0.092], ON_PHONE = 0.8, COARSE = 0.26;
const TOO_SLOW = 24; // frames a second
const phone = window.matchMedia("(max-width: 549px)"); // as in the stylesheet
const inShader = (part) => `u${part[0].toUpperCase()}${part.slice(1)}`; // room is uRoom

const QUAD = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const CHANCE = `// Chance without a pattern (PCG), in whole numbers, which come out the same on every graphics chip.
float chance(ivec2 p) {
	uvec2 v = uvec2(p) * 1664525u + 1013904223u;
	v.x += v.y * 1664525u; v.y += v.x * 1664525u;
	v ^= v >> 16u;
	v.x += v.y * 1664525u; v.y += v.x * 1664525u;
	v ^= v >> 16u;
	return float(v.y >> 8u) / 16777216.0;
}
`;

const PICTURE = `#version 300 es
precision highp float;
precision highp int; // or a phone keeps 16 bits of them, which is not enough for chance()
uniform vec2 uSize;
uniform float uEnd, uTime; // uEnd: where the words end, px
uniform vec3 ${parts.map(inShader).join(", ")};
uniform vec4 uStreaks[${MOST * 3}]; // see numbers() in pull.js
in vec2 vUv;
out vec4 color;
${CHANCE}float noise(vec2 p) {
	vec2 i = floor(p), f = p - i, u = f * f * (3.0 - 2.0 * f);
	ivec2 k = ivec2(i) + 4096;
	return mix(mix(chance(k), chance(k + ivec2(1, 0)), u.x), mix(chance(k + ivec2(0, 1)), chance(k + ivec2(1, 1)), u.x), u.y);
}
// The light of one streak in this place, for red, green and blue apart: they part a little as they travel.
vec3 streak(vec2 px, vec4 ends, vec4 way, vec4 more) {
	vec2 from = ends.xy, to = ends.zw, bend = way.xy;
	float open = way.z, gone = way.w, len = more.y;
	int which = int(more.x);
	if (open < 0.003) return vec3(0.0);

	// The nearest place on the curve: roughly, then closer.
	vec2 a = bend - from, b = from - 2.0 * bend + to;
	float t = 0.0, best = 1e9, halo = 0.0, reach = clamp(len * 0.17 - 1.0, 7.0, 66.0);
	for (int i = 0; i <= 8; i++) {
		float k = float(i) / 8.0;
		vec2 q = from + 2.0 * a * k + b * k * k - px;
		if (dot(q, q) < best) { best = dot(q, q); t = k; }
		float r = 26.0 + reach * k * 1.25 + len * 0.10; // of the halo, which has no edges anywhere
		halo += exp(-dot(q, q) / (r * r)) * (1.0 - 0.55 * k) * smoothstep(gone * 2.0 - 0.45, gone * 2.0, k + 0.02);
	}
	for (int i = 0; i < 3; i++) {
		vec2 q = from + 2.0 * a * t + b * t * t - px, dq = 2.0 * a + 2.0 * b * t;
		t = clamp(t - dot(q, dq) / max(dot(dq, dq) + dot(q, 2.0 * b), 1.0), 0.0, 1.0);
	}
	vec2 off = px - (from + 2.0 * a * t + b * t * t), along = normalize(2.0 * a + 2.0 * b * t + vec2(0.0, -0.001));
	float n = along.x * off.y - along.y * off.x, past = dot(off, along);
	float s = t <= 0.0 ? min(past, 0.0) / len : t >= 1.0 ? 1.0 + max(past, 0.0) / len : t; // 0 at the slit, 1 at the hand, and on
	float on = max(s, 0.0), wide = 2.2 + reach * pow(on, 0.85);
	float near = length(px - from);
	float out0 = smoothstep(-5.0, 3.0, s * len), fade = smoothstep(2.0, 0.45, s), left = smoothstep(gone * 2.0 - 0.45, gone * 2.0, s + 0.02);
	vec3 light = vec3(0.0);
	if (abs(n) < wide * 2.4 + 40.0) {
		const vec3 k = vec3(-1.0, 0.0, 1.0);
		vec3 m = n * (1.0 + 0.026 * k) + k * (0.35 + 1.15 * on), u = m / wide;
		// A sheet of light, uneven across, and threads in it: broad and dim, or fine and bright.
		light = 0.42 * exp(-1.5 * u * u) * (0.25 + 0.75 * noise(vec2(u.y * 2.6 + 9.0, float(which % 97) + on * 0.7))) * (0.75 + 0.25 * noise(vec2(u.y * 11.0 + 30.0, float(which % 53) + on * 0.4)));
		for (int i = 0; i < ${STRANDS}; i++) {
			float r1 = chance(ivec2(i, which)), r2 = chance(ivec2(i + 31, which)), r3 = chance(ivec2(i + 67, which)), r4 = chance(ivec2(i + 101, which));
			// Some leave the slit, some come out further on, each with a bright tip.
			bool first = i < 6;
			float start = first ? 0.0 : 0.08 + 0.56 * r2, end = 0.95 + 1.15 * r3, broad = first ? r4 * r4 : 0.40 * r4;
			float place = ((r1 * 2.0 - 1.0) * 0.86 + (r2 - 0.5) * 0.55 * (on - 0.5) + 0.12 * sin(uTime * (0.30 + 0.45 * r4) + r2 * 6.28 + on * 2.1)) * wide;
			float thick = mix(1.0, 2.6 + 20.0 * broad, smoothstep(start, start + 1.1, on)), tip = first ? 0.0 : 0.54 * exp(-max(s - start, 0.0) * 9.0);
			vec3 x = (m - place) / thick;
			light += (exp(-x * x) + 0.24 * exp(-abs(x) * 0.55)) * (mix(0.72, 0.24, broad) + tip) * (0.45 + 0.75 * r3) * smoothstep(start - 0.015, start + 0.07, s) * (1.0 - smoothstep(end * 0.22, end, s));
		}
	}
	light *= out0 * fade * left;
	// What it throws on the surface: a soft halo along it, and a faint spill from the slit, the way it goes.
	vec2 r = px - from, ahead = normalize(a + 0.35 * (to - from) + vec2(0.0, -0.001));
	float turn = atan(ahead.x * r.y - ahead.y * r.x, dot(ahead, r));
	light += 0.042 * halo;
	light += (1.0 - smoothstep(0.0, 0.7, gone)) * 0.17 * smoothstep(1.9, 0.2, abs(turn)) * (0.35 + 0.65 * noise(vec2(turn * 3.4 + 40.0, float(which % 89) + uTime * 0.10))) * exp(-near / (len * 0.42 + 38.0));
	light += 0.22 * exp(-near * near / 130.0) * (1.0 - smoothstep(0.0, 0.3, gone));
	return light * open;
}
// From how much light there is to a color: that of the surface, then of light that comes through it, then of
// the light itself.
vec3 tone(float h) {
	vec3 c = mix(uRoom, uSmoke, smoothstep(0.03, 0.28, h));
	c = mix(c, uHaze, 0.8 * smoothstep(0.16, 0.42, h));
	c = mix(c, uHot, smoothstep(0.32, 0.62, h));
	c = mix(c, uGold, smoothstep(0.55, 0.92, h));
	return mix(c, uWhite, smoothstep(0.84, 1.25, h));
}
void main() {
	vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uSize;
	vec3 light = vec3(0.0);
	for (int i = 0; i < ${MOST}; i++) light += streak(px, uStreaks[i * 3], uStreaks[i * 3 + 1], uStreaks[i * 3 + 2]);
	// Behind the words and the year there is only so much of it, however hard it is pulled.
	vec2 year = (uSize - px) / vec2(170.0, 84.0);
	float free = smoothstep(uEnd - 16.0, uEnd + 150.0, px.y) * smoothstep(0.45, 1.35, length(year)), most = 0.105 + 36.0 * free * free * free;
	light = light * most / (light + most);
	light = 1.5 * (1.0 - exp(-light * 0.95)); // the more there is, the slower it grows
	color = vec4(tone(light.r).r, tone(light.g).g, tone(light.b).b, 1.0);
}`;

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

// The two together. The grain is strongest in the middle tones.
const FINISH = `#version 300 es
precision highp float;
uniform highp sampler2D uPicture, uGrains;
uniform vec2 uGrain; // GRAIN
in vec2 vUv;
out vec4 color;
void main() {
	vec3 c = texture(uPicture, vUv).rgb;
	float grain = texelFetch(uGrains, ivec2(gl_FragCoord.xy), 0).r * 2.0 - 1.0, tone = dot(c, vec3(0.3, 0.59, 0.11));
	c += grain * mix(uGrain.x, uGrain.y, smoothstep(0.02, 0.35, tone) * smoothstep(1.15, 0.45, tone));
	color = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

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
export function mountStreaks({ canvas, words, colors }) {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
	if (!gl) return null;
	const panel = canvas.parentElement, pull = createPull();
	// Each texture stays in a place of its own: the picture in 0, the grain in 1.
	const texture = (place) => {
		const made = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0 + place);
		gl.bindTexture(gl.TEXTURE_2D, made);
		for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
		return made;
	};
	let glow, finish, specks, picture, grains, frame;
	function build() {
		gl.bindVertexArray(gl.createVertexArray());
		[picture, grains] = [0, 1].map(texture);
		frame = gl.createFramebuffer();
		glow = program(gl, QUAD, PICTURE);
		finish = program(gl, QUAD, FINISH);
		specks = program(gl, QUAD, SPECKS);
	}
	build();
	const drawOn = (made, wide, high) => {
		gl.bindFramebuffer(gl.FRAMEBUFFER, made ? frame : null);
		if (made) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0);
		gl.viewport(0, 0, wide, high);
	};

	let tones = colors.map(rgb), wanted = tones, changing = 0;
	let size = null, step = 0, clock = 0, last = 0, counted = 0, frames = 0, raf = 0, slow = false;

	function measure() {
		const { clientWidth: width, clientHeight: height } = panel;
		if (!width || !height) return;
		const screen = window.devicePixelRatio || 1, dots = screen / Math.ceil(screen / FINEST), w = Math.ceil(width * dots), h = Math.ceil(height * dots);
		if (canvas.width !== w || canvas.height !== h || !size) {
			Object.assign(canvas, { width: w, height: h });
			gl.activeTexture(gl.TEXTURE1);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null);
			drawOn(grains, w, h);
			put(gl, specks, { uDots: dots, uCoarse: COARSE });
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
		Object.assign(canvas.style, { width: `${w / dots}px`, height: `${h / dots}px` }); // up to a dot past the panel's edge, to stay in step
		size = { width, height, end: words.offsetTop + words.offsetHeight };
		size.picture = [width, height].map((one) => Math.ceil(one * Math.min(dots, DOTS[step])));
		gl.activeTexture(gl.TEXTURE0);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, ...size.picture, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null); // ten bits, or slow fades show steps
		draw();
	}
	function draw() {
		if (!size) return;
		drawOn(picture, ...size.picture);
		// The surface, and the light where there is some.
		gl.clearColor(...tones[0], 1);
		gl.clear(gl.COLOR_BUFFER_BIT);
		if (!pull.isIdle()) light();
		drawOn(null, canvas.width, canvas.height);
		put(gl, finish, { uPicture: 0, uGrains: 1, uGrain: GRAIN.map((one) => one * (phone.matches ? ON_PHONE : 1)) });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}
	function light() {
		const [left, top, right, bottom] = pull.box(), dots = size.picture[0] / size.width;
		gl.enable(gl.SCISSOR_TEST);
		gl.scissor(Math.floor(left * dots), Math.floor((size.height - bottom) * dots), Math.ceil((right - left) * dots), Math.ceil((bottom - top) * dots));
		const values = { uSize: [size.width, size.height], uEnd: size.end, uTime: clock, "uStreaks[0]": pull.numbers() };
		parts.forEach((part, i) => { values[inShader(part)] = tones[i]; });
		put(gl, glow, values);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.disable(gl.SCISSOR_TEST);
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
		const now = performance.now(), elapsed = Math.min((now - last) / 1000, 0.05);
		last = now;
		clock += elapsed;
		keepUp(now);
		pull.step(elapsed);
		changing = Math.max(changing - elapsed, 0);
		tones = changing ? tones.map((tone, i) => mix(tone, wanted[i], 1 - Math.exp(-elapsed / 0.2))) : wanted;
		draw();
		raf = pull.isIdle() && !changing ? 0 : requestAnimationFrame(tick);
	}
	// It only runs while there is something to see.
	function wake() {
		if (!motionOk) {
			tones = wanted;
			pull.step(1);
			return draw();
		}
		if (raf || document.hidden) return;
		last = counted = performance.now();
		frames = 0;
		raf = requestAnimationFrame(tick);
	}
	const resized = new ResizeObserver(measure);
	resized.observe(panel);
	resized.observe(words); // which can wrap anew in a panel that stays as tall, when the font comes in late
	document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); raf = 0; if (!pull.isIdle()) wake(); });
	// A phone can take the graphics away while the page is in the background. It gives them back if asked.
	canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); cancelAnimationFrame(raf); raf = 0; });
	canvas.addEventListener("webglcontextrestored", () => { build(); size = null; measure(); });
	measure();
	return {
		press(at) { pull.press(at); wake(); },
		drag(at) { pull.drag(at); wake(); },
		release() {
			pull.release();
			if (!motionOk) pull.step(9); // nothing slips away: it is gone
			wake();
		},
		wear(next) { wanted = next.map(rgb); changing = 1.2; wake(); },
		// for the tests: seconds that go by, whatever the clock says
		pass(seconds) { cancelAnimationFrame(raf); raf = 0; for (let t = 0; t < seconds; t += 0.016) { clock += 0.016; pull.step(0.016); } draw(); },
	};
}
