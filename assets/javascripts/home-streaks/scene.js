// Draws the panel of the home page as a plain surface with light behind it. Where it is pulled it tears
// (pull.js), and the light comes out. Nothing is drawn while it is whole.
import { createPull, MOST } from "./pull.js?v=2";

export const parts = ["room", "smoke", "haze", "hot", "gold", "white"]; // --flame-… of the theme, darker to hotter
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
uniform vec4 uTears[${MOST * 4}]; // see numbers() in pull.js
in vec2 vUv;
out vec4 color;
${CHANCE}float noise(vec2 p) {
	vec2 i = floor(p), f = p - i, u = f * f * (3.0 - 2.0 * f);
	ivec2 k = ivec2(i) + 4096;
	return mix(mix(chance(k), chance(k + ivec2(1, 0)), u.x), mix(chance(k + ivec2(0, 1)), chance(k + ivec2(1, 1)), u.x), u.y);
}
float widest(float len) { return clamp(len * 0.056, 2.4, 17.0); } // of half the opening, px
// How far it is torn at t: 0 at its ends, 1 where it is open the most. It closes from its ends.
float torn(float t, float gone) {
	float ends = 0.5 * smoothstep(0.0, 1.0, gone), u = clamp((t - ends) / max(1.0 - 2.0 * ends, 0.001), 0.0, 1.0);
	return max(4.0 * u * (1.0 - u), 0.0) * (0.78 + 0.44 * u);
}
// Half the opening on one side, px. It is where the surface folds back, so it is quite smooth.
float edge(float t, float len, float open, float gone, float seed) {
	float x = t * len, body = torn(t, gone);
	return max(open, 0.0) * (pow(body, 0.85) * widest(len) * (0.62 + 0.76 * noise(vec2(x / 38.0, seed))) + min(body * 6.0, 1.0) * (0.5 + 1.8 * (noise(vec2(x / 9.0, seed + 9.0)) - 0.4)));
}
// The lip that is folded back there, px. It ends in a ragged edge: large bites, small ones, and fibers.
float lip(float t, float len, float open, float gone, float seed) {
	float x = t * len, body = torn(t, gone), wide = widest(len), bite = noise(vec2(x / 21.0, seed + 33.0));
	return max(open, 0.0) * min(body * 4.0, 1.0) * max(wide * (0.34 + 2.5 * bite * bite) + (noise(vec2(x / 6.0, seed + 44.0)) - 0.5) * min(wide * 0.9, 8.0) + (noise(vec2(x / 1.9, seed + 55.0)) - 0.5) * min(wide * 0.3, 2.6), 0.0);
}
// From how much light there is to a color: that of the surface, then of light that comes through it, then of
// the light itself.
vec3 tone(vec3 surface, vec3 light) {
	vec3 c = mix(surface, uSmoke, smoothstep(0.03, 0.28, light));
	c = mix(c, uHaze, 0.8 * smoothstep(0.16, 0.42, light));
	c = mix(c, uHot, smoothstep(0.32, 0.62, light));
	c = mix(c, uGold, smoothstep(0.55, 0.92, light));
	return mix(c, uWhite, smoothstep(0.84, 1.25, light));
}
// One tear: its light, the shade it puts on the surface around it (above 0 where it faces the lamp of the
// room), and how much of the back of the surface shows here, and how that is lit.
void tear(vec2 px, vec4 ends, vec4 way, vec4 more, float crease, inout vec3 light, inout float shade, inout vec2 back) {
	if (crease < 0.02) return;
	vec2 from = ends.xy, to = ends.zw, bend = way.xy, aim = normalize(more.zw);
	float open = way.z, gone = way.w, len = more.y;
	int which = int(more.x);

	// The nearest place on it: roughly, then closer.
	vec2 a = bend - from, b = from - 2.0 * bend + to;
	float t = 0.0, best = 1e9;
	for (int i = 0; i <= 8; i++) {
		float k = float(i) / 8.0;
		vec2 q = from + 2.0 * a * k + b * k * k - px;
		if (dot(q, q) < best) { best = dot(q, q); t = k; }
	}
	for (int i = 0; i < 3; i++) {
		vec2 q = from + 2.0 * a * t + b * t * t - px, dq = 2.0 * a + 2.0 * b * t;
		t = clamp(t - dot(q, dq) / max(dot(dq, dq) + dot(q, 2.0 * b), 1.0), 0.0, 1.0);
	}
	vec2 off = px - (from + 2.0 * a * t + b * t * t), along = normalize(2.0 * a + 2.0 * b * t + vec2(0.001, 0.0)), across = vec2(-along.y, along.x);
	float wide = widest(len) * open, x = t * len, body = torn(t, gone), at = float(which % 173);
	// It doesn't run straight: the surface gives way to one side and then the other.
	float astray = min(body * 2.5, 1.0) * widest(len) * (1.8 * (noise(vec2(x / 38.0, at)) - 0.5) + 0.8 * (noise(vec2(x / 11.0, at + 5.0)) - 0.5) + 0.4 * (noise(vec2(x / 4.0, at + 11.0)) - 0.5));
	off -= across * astray;
	float n = dot(off, across), side = n < 0.0 ? 0.0 : 1.0, away = length(off), seed = float(which % 211) + side * 57.0;
	float gap = edge(t, len, open, gone, seed), d = away - gap, fold = lip(t, len, open, gone, seed), past = d - fold; // d is below 0 in the opening
	float lamp = dot(off / max(away, 0.001), normalize(vec2(-0.55, -0.85))); // the lamp of the room is at the upper left
	float roughly = open * min(body * 4.0, 1.0) * widest(len) * (0.34 + 1.5 * noise(vec2(x / 34.0, seed + 33.0))); // the lip, for its shadow
	float hole = smoothstep(0.6, -0.6, d) * smoothstep(0.0, 0.06, body), folded = smoothstep(0.6, -0.6, past) * (1.0 - hole) * smoothstep(0.3, 1.5, fold), lifted = min(open * body * 3.0, 1.0);

	// The lip is round where it folds over the opening, and flat where it ends, in pale fibers.
	float v = clamp(d / max(fold, 0.5), 0.0, 1.0), pale = smoothstep(-2.6, -0.4, past) * (0.35 + 0.65 * noise(vec2(x / 1.6, d * 0.8)));
	back = mix(back, vec2(1.0, 0.80 + 0.36 * sin(v * 2.6) + 0.30 * lamp * (0.4 + v) + 0.70 * pale + 0.14 * (noise(vec2(x / 7.0, d / 3.0)) - 0.5)), folded);
	// It throws a shadow on the surface, longer away from the lamp, and the surface rises to it.
	shade -= lifted * (1.0 - hole) * (1.0 - folded) * (0.60 - 0.36 * lamp) * exp(-max(d - 0.75 * roughly, 0.0) / (3.0 + roughly * 0.60 + wide * 0.30));
	shade += lifted * (1.0 - hole) * (1.0 - folded) * 0.20 * lamp * exp(-max(d - roughly, 0.0) / (10.0 + wide * 1.6));
	// The crease that is left when it has closed.
	float healed = crease * smoothstep(0.35, 1.0, gone) * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.88, t), m = n + 1.6 * (noise(vec2(x / 14.0, seed)) - 0.5);
	shade += healed * 0.60 * m / 1.9 * exp(-m * m / 5.0) * (0.6 + 0.8 * noise(vec2(x / 11.0, 3.0)));

	// The light in the opening is too much for the eye, and spills over its edges.
	float depth = smoothstep(0.0, -max(gap * 0.75, 1.4), d);
	light += hole * smoothstep(0.02, 0.30, open) * (1.05 + 1.1 * depth);
	light += (1.0 - hole) * open * smoothstep(0.0, 0.5, body) * (0.60 * exp(-max(d, 0.0) / (1.2 + wide * 0.13)) + 0.17 * exp(-max(d, 0.0) / (3.0 + wide * 0.55)));
	// It catches the round of the lip, and shines through it, and through the surface next to it.
	light += folded * open * (0.26 * exp(-max(d, 0.0) / (1.3 + fold * 0.14)) + 0.07 * (1.0 - 0.6 * v) + 0.06 * pale);
	light += (1.0 - hole) * open * body * (0.10 * exp(-max(d, 0.0) / (8.0 + wide * 1.4)));

	// And it comes out in shafts. The lamp behind the surface is on the other side of the tear, so each place
	// has one way to it, which goes through the opening or not.
	vec2 middle = from + a + 0.25 * b, lampBehind = middle - aim * (len * 0.80 + 64.0) + vec2(-aim.y, aim.x) * len * 0.20 * sin(uTime * 0.45), view = px - lampBehind;
	float far = length(view);
	view /= far;
	vec2 f = from - lampBehind;
	float A = view.x * b.y - view.y * b.x, B = 2.0 * (view.x * a.y - view.y * a.x), C = view.x * f.y - view.y * f.x, root = B * B - 4.0 * A * C;
	if (root > 0.0 && dot(view, aim) > 0.0) {
		float q = -0.5 * (B + (B < 0.0 ? -1.0 : 1.0) * sqrt(root)), s0 = abs(A) > 0.001 ? q / A : -1.0, s1 = abs(q) > 0.001 ? C / q : -1.0;
		float s = s1 >= 0.0 && s1 <= 1.0 ? s1 : s0;
		float beyond = far - length(from + 2.0 * a * s + b * s * s - lampBehind);
		if (s >= 0.0 && s <= 1.0 && beyond > -wide) {
			float soft = clamp(beyond / (len * 0.9 + 60.0), 0.0, 1.0), y = s * len;
			// How much comes through there, for red, green and blue a little apart.
			vec3 part = y + vec3(-1.0, 0.0, 1.0) * (0.25 + 2.1 * soft);
			float through = (edge(s, len, open, gone, float(which % 211)) + edge(s, len, open, gone, float(which % 211) + 57.0)) / (2.0 * widest(len));
			vec3 shafts;
			for (int c = 0; c < 3; c++) {
				float fine = noise(vec2(part[c] / 5.5, float(which % 131) + uTime * 0.10)), mid = noise(vec2(part[c] / 15.0, float(which % 71) + uTime * 0.07)), large = noise(vec2(part[c] / 44.0, float(which % 37) - uTime * 0.05));
				shafts[c] = (0.30 + 1.05 * large * large) * (0.26 + 0.95 * mid * mid + 1.55 * pow(fine, 4.0) * (1.0 - 0.45 * soft));
			}
			light += shafts * clamp(through, 0.0, 1.2) * (0.42 * exp(-max(beyond, 0.0) / 26.0) + 0.80 * exp(-max(beyond, 0.0) / (len * 0.50 + 46.0))) * smoothstep(1.0, 0.5, soft) * smoothstep(-wide, wide * 0.5, beyond) * mix(1.0, 0.8, hole);
		}
	}
}
void main() {
	vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uSize;
	vec3 light = vec3(0.0);
	float shade = 0.0;
	vec2 back = vec2(0.0);
	for (int i = 0; i < ${MOST}; i++) tear(px, uTears[i * 4], uTears[i * 4 + 1], uTears[i * 4 + 2], uTears[i * 4 + 3].x, light, shade, back);
	// Behind the words and the year there is only so much of it, however hard it is pulled.
	vec2 year = (uSize - px) / vec2(170.0, 84.0);
	float free = smoothstep(uEnd - 16.0, uEnd + 150.0, px.y) * smoothstep(0.45, 1.35, length(year)), most = 0.09 + 36.0 * free * free * free;
	light = light * most / (light + most);
	light = 1.5 * (1.0 - exp(-light * 0.95)); // the more there is, the slower it grows
	shade = clamp(shade, -0.6, 0.6) * mix(0.2, 1.0, free);
	vec3 surface = shade > 0.0 ? mix(uRoom, vec3(1.0), shade * 0.42) : uRoom * (1.0 + shade * mix(1.1, 0.75, smoothstep(0.2, 0.7, dot(uRoom, vec3(0.3, 0.59, 0.11)))));
	// Its back is paler.
	float bright = dot(uRoom, vec3(0.3, 0.59, 0.11));
	surface = mix(surface, clamp(mix(uRoom, vec3(1.0), mix(0.17, 0.46, smoothstep(0.2, 0.7, bright))) * back.y, 0.0, 1.0), back.x * mix(0.06, 1.0, free));
	color = vec4(tone(surface, light), 1.0);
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
		const values = { uSize: [size.width, size.height], uEnd: size.end, uTime: clock, "uTears[0]": pull.numbers() };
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
