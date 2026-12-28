// Moving gradients for the panel of the split home page: a light far out of focus, cool on the side
// of the dark above it and warm on the side of the ground below, with the grain of film.
//
// Every gradient answers three questions for a place in the panel. ground: how far down into the
// warm ground it is, 0 to 1. far: how far from the light, 1 at its edge. warm: 0 on the cool side
// of the light, 1 on the warm one. The colors follow from these. The pointer leads the light, and
// stirs the picture like wet paint: what it drags along flows back by itself.

const WIDE = 20, HIGH = 40; // cells of the stirring
const DOTS = [1.5, 1, 0.75]; // the most dots to a pixel. Nothing in it is sharp
const TOO_SLOW = 24; // frames a second

const QUAD = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

// p: a place, x from -1 to 1 across the panel, y from 0 under the words to 1 at the bottom.
// at: where the light is led to, in the same terms. T: the time.
const MOVES = {
	halo: {
		name: "Halo",
		move: `
	// One long light over a horizon that sags beneath it.
	vec2 c = at, r = vec2(0.61 + 0.05 * sin(T * 0.31), 0.150 + 0.018 * sin(T * 0.43 + 1.0)) * (1.0 + 0.22 * uPress);
	vec2 q = (p - c) / r;
	q.y += 0.10 * sin(p.x * 2.2 + T * 0.37);
	far = pow(pow(abs(q.x), 2.5) + pow(abs(q.y), 2.5), 0.4);
	warm = smoothstep(-0.55, 0.75, q.y + 0.25 * abs(q.x));
	ground = smoothstep(0.02, 0.66, p.y - c.y - 0.20 + 0.20 * (p.x - c.x) * (p.x - c.x) + 0.02 * sin(p.x * 3.0 - T * 0.3));`,
	},
	tide: {
		name: "Tide",
		move: `
	// Bands of light that roll in, one behind the other.
	float wave = 0.10 * sin(p.x * 1.7 + T * 0.42) + 0.055 * sin(p.x * 3.4 - T * 0.31 + 1.3), y = p.y + wave * (0.4 + p.y) + 0.10 * soft(vec2(p.x * 0.9, p.y * 1.6 - T * 0.05));
	float lift = 0.16 * exp(-pow((p.x - at.x) * 1.5, 2.0)) * (1.0 + uPress);
	y += lift * smoothstep(0.0, 0.4, p.y);
	float roll = y * 1.75 - T * 0.055, n = fract(roll), band = abs(n - 0.42);
	far = band / 0.165 + 0.9 * smoothstep(0.30, 0.0, p.y);
	warm = smoothstep(0.30, 0.56, n) * smoothstep(1.0, 0.90, n);
	ground = smoothstep(0.16, 1.0, p.y - 0.17 * sin(6.2831853 * (n + 0.08)));`,
	},
	echo: {
		name: "Echo",
		move: `
	// Rings that open from the light, each wider and fainter than the last.
	vec2 q = (p - at) * vec2(0.62, 1.25);
	float d = length(q) + 0.05 * soft(p * 1.6 + T * 0.05), n = fract(d * 1.85 - T * 0.075 - 0.5 * uPress);
	float ring = sqrt((n - 0.5) * (n - 0.5) + 0.010) / 0.27 + 0.12 + d * 1.25 + 2.4 * smoothstep(0.30, 0.16, d) + 1.9 * smoothstep(0.46, 0.06, p.y);
	float core = d / 0.150, k = clamp(0.5 + 0.5 * (ring - core) / 0.5, 0.0, 1.0);
	far = mix(ring, core, k) - 0.25 * k * (1.0 - k);
	warm = smoothstep(-0.10, 0.22, q.y + 0.05 * sin(6.2831853 * n));
	ground = smoothstep(0.10, 0.92, p.y - 0.12 + 0.10 * p.x * p.x);`,
	},
	aurora: {
		name: "Aurora",
		move: `
	// Curtains of light. They hang, sway, and part for the pointer.
	float part = (p.x - at.x), x = p.x + 0.34 * part * exp(-part * part * 5.0) * (1.0 + 1.4 * uPress) * -1.0 + 0.22 * soft(vec2(p.y * 1.3, T * 0.09)) + 0.10 * sin(p.y * 3.0 - T * 0.4);
	float slant = x + 0.22 * p.y, fold = 0.5 + 0.30 * sin(slant * 5.6 + 1.6 * soft(vec2(x * 1.1, T * 0.07)) + T * 0.14) + 0.20 * sin(slant * 11.0 - 1.4 * soft(vec2(x * 1.7 + 4.0, T * 0.06)) - T * 0.10);
	float hem = 0.66 + 0.10 * sin(x * 2.1 + T * 0.23) + 0.035 * sin(x * 4.4 - T * 0.3);
	float up = (hem - p.y) / 0.46;
	far = mix(1.52, 0.18, smoothstep(0.02, 0.95, fold)) + 1.5 * smoothstep(0.30, 1.12, up + 0.25 * (0.5 - fold)) + 2.3 * smoothstep(0.12, -0.40, up);
	warm = smoothstep(0.52, -0.12, up);
	ground = smoothstep(-0.06, 0.56, p.y - hem + 0.05);`,
	},
	orbs: {
		name: "Orbs",
		move: `
	// Lights that drift, and run together where they meet. One of them is yours.
	float sum = 0.0, low = 0.0;
	for (int i = 0; i < 5; i++) {
		float k = float(i);
		vec2 c = i == 0 ? vec2(at.x, max(at.y, 0.40)) : vec2(0.72 * sin(T * (0.13 + 0.025 * k) + k * 2.4), 0.60 + 0.20 * cos(T * (0.11 + 0.02 * k) + k * 1.7));
		float r = (i == 0 ? 0.180 + 0.08 * uPress : 0.092 + 0.035 * sin(k * 3.1)), near = r * r / (dot((p - c) * vec2(0.62, 1.0), (p - c) * vec2(0.62, 1.0)) + 0.0012);
		sum += near; low += near * (p.y - c.y) / r;
	}
	far = 1.0 / sqrt(sum);
	warm = smoothstep(-0.75, 0.85, low / sum);
	ground = smoothstep(0.10, 0.95, p.y - 0.16 + 0.05 * sin(p.x * 2.0 + T * 0.2));`,
	},
};

// void: the dark above. deep, cool: the cool side of the light. light. cream, ember, shade: its warm
// side, down into the valley before the ground. amber: the ground.
const COLORS = {
	amber: { name: "Amber", tones: ["#030b0c", "#17404f", "#8ca2ce", "#c0d7e5", "#dcc49a", "#c8640e", "#47200c", "#dfac32"] },
	rose: { name: "Rose", tones: ["#0c0611", "#41206a", "#b48fdc", "#f8dfe9", "#f8b7a2", "#dd4463", "#4f1030", "#f59a78"] },
	lagoon: { name: "Lagoon", tones: ["#020c12", "#0c3f63", "#62b4da", "#dcf4ee", "#a9e4bd", "#1c9784", "#06362f", "#a5da86"] },
	violet: { name: "Violet", tones: ["#07060f", "#1d1f70", "#7381f2", "#e1e6ff", "#e4bbff", "#8a30de", "#250a58", "#f071b6"] },
	bone: { name: "Bone", tones: ["#0a0a0a", "#2b2c2f", "#8d9095", "#ebe8e1", "#d2cabb", "#8e8375", "#29241f", "#cabfad"] },
};
const PARTS = ["uVoid", "uDeep", "uCool", "uLight", "uCream", "uEmber", "uShade", "uAmber"];

const PICTURE = (move) => `#version 300 es
precision highp float;
uniform sampler2D uStir;
uniform vec2 uSize, uAt;
uniform float uTop, uTime, uPress, uShown; // uTop: where the words end, px
uniform vec3 uVoid, uDeep, uCool, uLight, uCream, uEmber, uShade, uAmber;
in vec2 vUv;
out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float soft(vec2 p) { return noise(p) + 0.5 * noise(p * 1.9 + 5.0) - 0.75; }
vec3 steps(float x, vec3 a, vec3 b, vec3 c, vec3 d, vec3 stops) {
	vec3 o = mix(a, b, smoothstep(0.0, stops.x, x));
	o = mix(o, c, smoothstep(stops.x, stops.y, x));
	return mix(o, d, smoothstep(stops.y, stops.z, x));
}
void main() {
	vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uSize;
	vec2 stir = texture(uStir, vec2(vUv.x, 1.0 - vUv.y)).xy;
	px -= stir;
	float tall = uSize.y - uTop, T = uTime;
	vec2 p = vec2(px.x / uSize.x * 2.0 - 1.0, (px.y - uTop) / tall), at = uAt;
	float ground, far, warm;
	{${move}
	}
	// Nothing of it reaches up into the words.
	float below = smoothstep(-0.02, 0.24, p.y);
	far += 2.2 * (1.0 - below);
	ground *= below;

	vec3 c = steps(ground, uVoid, uShade, uEmber, uAmber, vec3(0.26, 0.62, 1.0));
	vec3 cold = steps(far, uLight, uCool, uDeep, uVoid, vec3(1.02, 1.52, 2.15));
	vec3 hot = steps(far, uLight, uCream, uEmber, uShade, vec3(0.98, 1.40, 2.05));
	c = mix(c, mix(cold, hot, warm), smoothstep(2.35, 1.15, far) * mix(1.0, smoothstep(2.3, 1.5, far), warm * ground));

	// Light that leaks in at the sides, as in an old camera.
	float side = min(vUv.x, 1.0 - vUv.x) * uSize.x;
	c = mix(c, mix(uLight, uCream, clamp(p.y, 0.0, 1.0)), 0.26 * exp(-side / 7.0) * smoothstep(0.05, 0.5, p.y));

	// The bottom is always ground, for the year to stand on.
	c = mix(c, uAmber, 0.82 * smoothstep(uSize.y - 104.0, uSize.y - 30.0, (1.0 - vUv.y) * uSize.y));

	c = mix(uVoid, c, uShown);
	// Grain, coarser than the dots, and strongest in the middle tones.
	vec2 g = vec2(vUv.x, 1.0 - vUv.y) * uSize * 1.15;
	float grain = 0.6 * hash(floor(g)) + 0.4 * noise(g * 0.9 + 31.0) - 0.5, tone = dot(c, vec3(0.3, 0.59, 0.11));
	c += grain * mix(0.050, 0.150, smoothstep(0.02, 0.35, tone) * smoothstep(1.15, 0.45, tone));
	color = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);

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
		at[name] = [gl.getUniformLocation(made, name), type === gl.SAMPLER_2D];
	}
	return { made, at };
}
function put(gl, { made, at }, values) {
	gl.useProgram(made);
	for (const [name, value] of Object.entries(values)) {
		if (!at[name]) continue;
		const [place, sampler] = at[name];
		if (sampler) gl.uniform1i(place, value);
		else if (Array.isArray(value)) gl[`uniform${value.length}fv`](place, value);
		else gl.uniform1f(place, value);
	}
}

export const moves = Object.entries(MOVES).map(([key, { name }]) => [key, name]);
export const colors = Object.entries(COLORS).map(([key, { name }]) => [key, name]);

export function mountGradient({ canvas, words }) {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
	if (!gl) return null;
	gl.bindVertexArray(gl.createVertexArray());
	const programs = {}, stirred = new Float32Array(WIDE * HIGH * 2), before = new Float32Array(WIDE * HIGH * 2), texture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, texture);
	for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

	let move = moves[0][0], tones = null, wanted = COLORS.amber.tones.map(rgb);
	let size = null, step = 0, moving = motionOk, clock = 8, since = motionOk ? 0 : 99, last = 0, counted = 0, frames = 0, raf = 0, visible = true;
	let light = null, speed = [0, 0], held = null, grip = 0, press = 0, pressed = false, was = null;

	function measure() {
		const width = canvas.clientWidth, height = canvas.clientHeight;
		if (!width || !height) return;
		const dots = Math.min(window.devicePixelRatio || 1, DOTS[step]), w = Math.round(width * dots), h = Math.round(height * dots);
		if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
		size = { width, height, top: words.offsetTop + words.offsetHeight }; // by its offset, which holds while it is still sliding into place
		draw(0);
	}
	// From px in the panel to the terms of the gradients, and no higher than the light may go.
	const place = ([x, y]) => [Math.min(Math.max((x / size.width) * 2 - 1, -0.95), 0.95), Math.min(Math.max((y - size.top) / (size.height - size.top), 0.26), 0.74)];

	// What the pointer drags along, and how it runs back.
	function stir(elapsed) {
		if (held && was && elapsed) {
			const dx = held[0] - was[0], dy = held[1] - was[1], cell = [size.width / WIDE, size.height / HIGH], reach = 62;
			if (dx || dy) for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) {
				const far = ((x + 0.5) * cell[0] - held[0]) ** 2 + ((y + 0.5) * cell[1] - held[1]) ** 2, much = Math.exp(-far / (2 * reach * reach)) * 0.85, i = (y * WIDE + x) * 2;
				stirred[i] += dx * much;
				stirred[i + 1] += dy * much;
			}
		}
		was = held;
		before.set(stirred);
		const keep = Math.exp(-elapsed / 1.5), spread = Math.min(elapsed * 5, 0.2);
		for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) for (let k = 0; k < 2; k++) {
			const at = (cx, cy) => before[(Math.min(Math.max(cy, 0), HIGH - 1) * WIDE + Math.min(Math.max(cx, 0), WIDE - 1)) * 2 + k];
			const around = (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) / 4, i = (y * WIDE + x) * 2 + k;
			const next = mix(before[i], around, spread) * keep;
			stirred[i] = Math.max(-170, Math.min(170, next));
		}
	}
	function draw(elapsed) {
		if (!size) return;
		tones = tones && moving && elapsed ? tones.map((tone, i) => mix(tone, wanted[i], 1 - Math.exp(-elapsed / 0.35))) : tones && moving ? tones : wanted;
		// Left alone the light wanders.
		const own = [0.30 * Math.sin(clock * 0.19), 0.43 + 0.055 * Math.sin(clock * 0.27 + 1)];
		grip = mix(grip, held ? 1 : 0, 1 - Math.exp(-elapsed / (held ? 0.3 : 1.4)));
		const to = held ? mix(own, place(held), Math.max(grip, 0.04)) : own;
		if (!light || !elapsed || !moving) { light = to; speed = [0, 0]; }
		else for (let i = 0, n = Math.max(1, Math.ceil(elapsed / 0.012)), s = elapsed / n; i < n; i++) for (const k of [0, 1]) { // a slow spring
			speed[k] += ((to[k] - light[k]) * 15 - speed[k] * 6.2) * s;
			light[k] += speed[k] * s;
		}
		press = mix(press, pressed ? 1 : 0, 1 - Math.exp(-elapsed / 0.35));
		if (moving) stir(elapsed);

		programs[move] ||= program(gl, QUAD, PICTURE(MOVES[move].move));
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, WIDE, HIGH, 0, gl.RG, gl.FLOAT, stirred);
		gl.viewport(0, 0, canvas.width, canvas.height);
		const values = { uStir: 0, uSize: [size.width, size.height], uAt: light, uTop: size.top, uTime: clock, uPress: press, uShown: ease(since / 2.2) };
		PARTS.forEach((part, i) => { values[part] = tones[i]; });
		put(gl, programs[move], values);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}
	// Every second and a half: does it keep up?
	function keepUp(now) {
		frames++;
		if (now - counted < 1500) return;
		const rate = (frames * 1000) / (now - counted);
		frames = 0;
		counted = now;
		if (rate >= TOO_SLOW) return;
		if (rate > 7 && step < DOTS.length - 1) {
			step++;
			return measure();
		}
		moving = false;
		since = 99;
	}
	function tick() {
		const now = performance.now(), elapsed = Math.min((now - last) / 1000, 0.1);
		last = now;
		since += elapsed;
		keepUp(now);
		if (!moving) return draw(1);
		clock += elapsed;
		draw(elapsed);
		raf = requestAnimationFrame(tick);
	}
	function run() {
		cancelAnimationFrame(raf);
		last = counted = performance.now();
		frames = 0;
		if (moving && visible && !document.hidden) raf = requestAnimationFrame(tick);
		else draw(1);
	}
	new ResizeObserver(measure).observe(canvas);
	new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(canvas);
	document.addEventListener("visibilitychange", run);
	const hold = (event) => {
		const edge = canvas.getBoundingClientRect(), at = [event.clientX - edge.left, event.clientY - edge.top];
		held = at[0] > 0 && at[1] > 0 && at[0] < edge.width && at[1] < edge.height ? at : null;
	};
	const letGo = () => { held = null; pressed = false; };
	window.addEventListener("pointermove", hold, { passive: true });
	window.addEventListener("pointerdown", (event) => { hold(event); pressed = !!held; }, { passive: true });
	window.addEventListener("pointerup", (event) => { pressed = false; if (event.pointerType !== "mouse") letGo(); });
	window.addEventListener("pointercancel", letGo);
	document.documentElement.addEventListener("pointerleave", letGo);
	measure();
	run();
	return {
		wear(nextMove, nextColor) {
			if (MOVES[nextMove]) move = nextMove;
			if (COLORS[nextColor]) wanted = COLORS[nextColor].tones.map(rgb);
			if (!moving) draw(1);
		},
		// for the tests: a given moment, with the pointer somewhere, pressed, and having come from there
		at(time, where = null, down = false, path = null) {
			clock = time; since = 99; held = where; grip = where ? 1 : 0; pressed = down; press = down ? 1 : 0; light = null; stirred.fill(0); was = null;
			if (path) { for (const next of path) { held = next; stir(0.016); } held = where; }
			tones = wanted;
			const kept = moving; moving = true; draw(0); moving = kept;
		},
	};
}
