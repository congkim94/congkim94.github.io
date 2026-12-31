// Keeps a moving picture in a panel, with the grain of film over it: sizes, frames, and when to rest. What is
// in the picture comes from outside, as a shader (scene.js).

// The picture is soft, so it is drawn with few dots to a px, and with fewer if that is too much. The grain lies
// over it in the dots of the screen.
const DOTS = [1.1, 0.8, 0.55], FINEST = 3;
const GRAIN = [0.062, 0.092], ON_PHONE = 0.8, COARSE = 0.26; // as strong and as coarse as in home-flame/scene.js
const TOO_SLOW = 24; // frames a second
const READABLE = "4.9"; // to 1, the contrast of the words with the light behind them. A little over 4.5, for the grain
const phone = window.matchMedia("(max-width: 549px)"); // as in the stylesheet
const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

// The light on the panel, with the glow that bright light has around it. It also comes out behind the words, but
// close to the letters only as bright as lets them be read.
const MIX = `#version 300 es
precision highp float;
uniform highp sampler2D uPicture;
uniform sampler2D uWords; // the letters with a soft edge around them, in red
uniform vec3 uRoom, uInk;
uniform vec2 uSize;
uniform vec4 uCalm; // px: left, top, right and bottom of the words and what is under them
in vec2 vUv;
out vec4 color;
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 screen(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float brightness(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); } // to the eye, as contrast is measured
float held(float much, float knee, float most) { return much > knee ? knee + (most - knee) * (1.0 - exp((knee - much) / (most - knee))) : much; } // below most, and up to the knee as it is
vec3 shown(vec3 light) { return 1.0 - (1.0 - uRoom) * exp(-light * 1.15); }
void main() {
	vec3 around = textureLod(uPicture, vUv, 5.0).rgb, light = texture(uPicture, vUv).rgb + 0.22 * textureLod(uPicture, vUv, 3.0).rgb + 0.20 * around;
	vec3 c = shown(light);
	// All of the light behind a longer text is held back alike, or each letter would have a shadow around it. That
	// begins well before the text, and stays so after it. A letter by itself has its own.
	vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uSize, off = max(max(uCalm.xy - px, px - uCalm.zw), 0.0);
	float near = max(texture(uWords, vec2(vUv.x, 1.0 - vUv.y)).r, 1.0 - smoothstep(4.0, 84.0, length(off)));
	if (near > 0.0) {
		float most = (brightness(linear(uInk)) + 0.05) / ${READABLE} - 0.05;
		// First by how bright it is around here, which leaves the threads in it as they are, and then what is still too much.
		float whole = brightness(linear(shown(1.42 * mix(around, textureLod(uPicture, vUv, 4.0).rgb, 0.5))));
		vec3 calm = max(linear(c) * held(whole, most * 0.34, most * 0.62) / whole, linear(uRoom));
		float much = brightness(calm);
		calm *= held(much, most * 0.66, most) / much;
		c = mix(c, screen(calm), smoothstep(0.0, 1.0, near));
	}
	color = vec4(c, 1.0);
}`;

// The grain on top. It is strongest in the middle tones.
const FINISH = `#version 300 es
precision highp float;
uniform highp sampler2D uMixed, uGrains;
uniform vec2 uGrain; // GRAIN
in vec2 vUv;
out vec4 color;
void main() {
	vec3 c = texture(uMixed, vUv).rgb;
	float grain = texelFetch(uGrains, ivec2(gl_FragCoord.xy), 0).r * 2.0 - 1.0, tone = dot(c, vec3(0.3, 0.59, 0.11));
	c += grain * mix(uGrain.x, uGrain.y, smoothstep(0.02, 0.35, tone) * smoothstep(1.15, 0.45, tone));
	color = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

function program(gl, fragment) {
	const made = gl.createProgram();
	for (const [type, text] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, fragment]]) {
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

// shader: gives the light at each place, above 0. room and ink: the colors of the panel and its words, from 0 to 1.
// words: gives a picture of the letters with a soft edge around them, in red. calm: the longer text among them.
// fit(width, height): the sizes it needs, whenever the panel has a new one. step(elapsed): the values of its
// uniforms. tables: numbers for it, by the name of the uniform, one or four in each place. watch: what else can
// change those sizes. still: the second it stands at where nothing should move. signal: ends it.
export function keepPicture({ canvas, shader, room, ink, words, fit, step, tables, watch, calm, still, signal }) {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
	if (!gl || !gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;
	const root = document.documentElement, panel = canvas.parentElement;
	let glow, blend, finish, specks, picture, grains, mixed, frame;
	// Each texture stays in a place of its own: the picture in 0, the grain in 1, the light on the panel in 2, the
	// letters in 3, and the tables from 4 on.
	function build() {
		gl.getExtension("EXT_color_buffer_float");
		gl.getExtension("EXT_color_buffer_half_float");
		gl.bindVertexArray(gl.createVertexArray());
		[picture, grains, mixed] = [gl.LINEAR_MIPMAP_NEAREST, ...Array(3 + Object.keys(tables).length).fill(gl.LINEAR)].map((smooth, place) => {
			const made = gl.createTexture();
			gl.activeTexture(gl.TEXTURE0 + place);
			gl.bindTexture(gl.TEXTURE_2D, made);
			for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, smooth], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
			return made;
		});
		frame = gl.createFramebuffer();
		[glow, blend, finish, specks] = [shader, MIX, FINISH, SPECKS].map((one) => program(gl, one));
		fill(true);
	}
	function fill(all) {
		Object.values(tables).forEach(({ width, height, values, once }, i) => {
			if (!!once !== all) return;
			const four = height > 1;
			gl.activeTexture(gl.TEXTURE4 + i);
			gl.texImage2D(gl.TEXTURE_2D, 0, four ? gl.RGBA16F : gl.R16F, width, height, 0, four ? gl.RGBA : gl.RED, gl.FLOAT, values());
		});
	}
	build();
	const drawOn = (made, wide, high) => {
		gl.bindFramebuffer(gl.FRAMEBUFFER, made ? frame : null);
		if (made) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0);
		gl.viewport(0, 0, wide, high);
	};

	let size = null, less = 0, last = 0, counted = 0, frames = 0, raf = 0, visible = true, slow = false, moving = motionOk;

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
		const { offsetLeft: left, offsetTop: top, offsetWidth: across } = calm;
		size = { width, height, calm: [left, top, left + across, height], picture: [width, height].map((one) => Math.ceil(one * Math.min(dots, DOTS[less]))) };
		gl.activeTexture(gl.TEXTURE0);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, ...size.picture, 0, gl.RGBA, gl.HALF_FLOAT, null);
		gl.activeTexture(gl.TEXTURE2);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, ...size.picture, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null); // ten bits, or slow fades show steps
		read();
		fit(width, height);
		draw(0);
	}
	function read() {
		gl.activeTexture(gl.TEXTURE3);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, words());
	}
	function draw(elapsed) {
		if (!size) return;
		const values = step(elapsed);
		fill(false);
		drawOn(picture, ...size.picture);
		put(gl, glow, { uSize: [size.width, size.height], ...values, ...Object.fromEntries(Object.keys(tables).map((name, i) => [name, 4 + i])) });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.activeTexture(gl.TEXTURE0);
		gl.generateMipmap(gl.TEXTURE_2D);
		drawOn(mixed, ...size.picture);
		put(gl, blend, { uPicture: 0, uWords: 3, uRoom: room, uInk: ink, uSize: [size.width, size.height], uCalm: size.calm });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		drawOn(null, canvas.width, canvas.height);
		put(gl, finish, { uMixed: 2, uGrains: 1, uGrain: GRAIN.map((one) => one * (phone.matches ? ON_PHONE : 1)) });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}
	// Does it keep up? If not twice in a row it is drawn with fewer dots, and at last it stands still.
	function keepUp(now) {
		frames++;
		if (now - counted < 1500) return;
		const again = slow;
		slow = (frames * 1000) / (now - counted) < TOO_SLOW;
		frames = 0;
		counted = now;
		if (!slow || !again) return;
		if (less < DOTS.length - 1) {
			less++;
			slow = false;
			measure();
		} else moving = false;
	}
	function tick() {
		const now = performance.now(), elapsed = Math.min((now - last) / 1000, 0.05);
		last = now;
		keepUp(now);
		draw(elapsed);
		raf = moving ? requestAnimationFrame(tick) : 0;
	}
	const covered = () => root.classList.contains("is-case-open"); // by a case study
	function run() {
		cancelAnimationFrame(raf);
		raf = 0;
		last = counted = performance.now();
		frames = 0;
		if (moving && visible && !document.hidden && !covered()) raf = requestAnimationFrame(tick);
	}
	const resized = new ResizeObserver(measure);
	resized.observe(panel);
	resized.observe(watch);
	// The letters slide into place when the page opens, and change when their font comes in.
	const again = () => { if (size && !signal?.aborted) { read(); if (!raf) draw(0); } };
	panel.addEventListener("transitionend", again, { signal });
	document.fonts?.ready.then(again);
	const inView = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); });
	inView.observe(canvas);
	document.addEventListener("visibilitychange", run, { signal });
	let was = covered();
	const behind = new MutationObserver(() => { if (covered() !== was) { was = !was; run(); } });
	behind.observe(root, { attributeFilter: ["class"] });
	// A phone can take the graphics away while the page is in the background. It gives them back if asked.
	canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); cancelAnimationFrame(raf); raf = 0; }, { signal });
	canvas.addEventListener("webglcontextrestored", () => { build(); size = null; measure(); run(); }, { signal });
	signal?.addEventListener("abort", () => {
		cancelAnimationFrame(raf);
		for (const one of [resized, inView, behind]) one.disconnect();
	});
	measure();
	if (!moving) draw(still);
	run();
	return {
		// for the tests: seconds that go by, whatever the clock says
		pass(seconds) { cancelAnimationFrame(raf); raf = 0; for (let t = 0.016; t < seconds; t += 0.016) step(0.016); draw(0.016); },
	};
}
