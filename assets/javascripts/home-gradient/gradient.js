// Moving gradients for the panel of the split home page, out of focus and with the grain of film.
//
// What there is to see is painted by a set: dawn.js or ember.js. Here is what they share. The
// pointer leads the light, and stirs the picture like wet paint: what it drags along flows back by
// itself.
//
// A set has moves (each a piece of shader), colors, and parts, which name the colors in the shader.
// paint(move) sets c, the color of a place, from
// p: the place, x from -1 to 1 across the panel, y from 0 under the words to 1 at the bottom.
// at: where the light is led to, in the same terms. T: the time.
// grain is how strong it is in the darkest and lightest tones, and in the middle ones. grainOnPhone is
// how much of that a phone gets, if not all.
// pace is how fast its time goes by, 1 if it is not given.
// least is how tall it is drawn at the least, px. With less room its foot is cut off, not squashed.

const WIDE = 20, HIGH = 40; // cells of the stirring
// The most dots to a pixel. Nothing in it is sharp. Each dot covers a whole number of the screen's own,
// or the grain would show lines where the two fall in and out of step.
const DOTS = [2, 1, 0.5];
const TOO_SLOW = 24; // frames a second
const phone = window.matchMedia("(max-width: 549px)"); // as in the stylesheet

const QUAD = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const PICTURE = (set, move) => `#version 300 es
precision highp float;
precision highp int; // or a phone keeps 16 bits of them, and there is no grain
uniform highp sampler2D uStir;
uniform vec2 uSize, uAt;
uniform float uTop, uTall, uTime, uPress, uShown, uDots, uGrain; // uTop: where the words end, px. uDots: to a px
const float GRAIN = 0.42; // how coarse, px
uniform vec3 ${set.parts.join(", ")};
in vec2 vUv;
out vec4 color;
// Chance without a pattern (PCG), in whole numbers. Those come out the same on every graphics chip. A
// fraction of a large product does not, and where two squares of a grid disagree there is a seam.
float chance(ivec2 p) {
	uvec2 v = uvec2(p) * 1664525u + 1013904223u;
	v.x += v.y * 1664525u; v.y += v.x * 1664525u;
	v ^= v >> 16u;
	v.x += v.y * 1664525u; v.y += v.x * 1664525u;
	v ^= v >> 16u;
	return float(v.y >> 8u) / 16777216.0; // y is mixed once more than x, which still has a pattern in it
}
const ivec2 START = ivec2(248808256, 0); // of the many, one that gives the flame a good shape
float noise(vec2 p) {
	vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	ivec2 k = ivec2(i) + START;
	return mix(mix(chance(k), chance(k + ivec2(1, 0)), u.x), mix(chance(k + ivec2(0, 1)), chance(k + ivec2(1, 1)), u.x), u.y);
}
float soft(vec2 p) { return noise(p) + 0.5 * noise(p * 1.9 + 5.0) - 0.75; }
// The stirring between its cells, along a curve. Straight lines from cell to cell would leave creases.
vec2 stirred(vec2 uv) {
	vec2 cells = vec2(textureSize(uStir, 0)), q = uv * cells - 0.5, i = floor(q), f = q - i;
	vec2 a = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, b = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, d = f * f * f / 6.0, c = 1.0 - a - b - d;
	vec2 low = (i - 0.5 + b / (a + b)) / cells, high = (i + 1.5 + d / (c + d)) / cells, much = a + b;
	return mix(mix(texture(uStir, high).xy, texture(uStir, vec2(low.x, high.y)).xy, much.x), mix(texture(uStir, vec2(high.x, low.y)).xy, texture(uStir, low).xy, much.x), much.y);
}
${set.helpers || ""}
void main() {
	vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uSize;
	px -= stirred(vec2(vUv.x, 1.0 - vUv.y));
	float tall = uTall, T = uTime;
	vec2 p = vec2(px.x / uSize.x * 2.0 - 1.0, (px.y - uTop) / tall), at = uAt;
${set.paint(move)}
	c = mix(${set.parts[0]}, c, uShown);
	// Grain, strongest in the middle tones. Each dot takes in its neighbors, more of them where dots are
	// small, so that the grain is as coarse and as strong on every screen.
	float near = exp(-1.0 / (2.0 * GRAIN * GRAIN * uDots * uDots)), grain = 0.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) grain += (chance(ivec2(gl_FragCoord.xy) + ivec2(x, y) + 1) - 0.5) * (x == 0 ? 1.0 : near) * (y == 0 ? 1.0 : near);
	grain *= 0.60 * uGrain / (1.0 + 2.0 * near * near);
	float tone = dot(c, vec3(0.3, 0.59, 0.11));
	c += grain * mix(${set.grain[0].toFixed(3)}, ${set.grain[1].toFixed(3)}, smoothstep(0.02, 0.35, tone) * smoothstep(1.15, 0.45, tone));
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

export function mountGradient({ canvas, words, set }) {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
	if (!gl) return null;
	gl.bindVertexArray(gl.createVertexArray());
	const panel = canvas.parentElement, programs = {}, stirred = new Float32Array(WIDE * HIGH * 2), before = new Float32Array(WIDE * HIGH * 2), texture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, texture);
	for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

	let move = Object.keys(set.moves)[0], tones = null, wanted = Object.values(set.colors)[0].tones.map(rgb);
	let size = null, step = 0, moving = motionOk, clock = 8, since = motionOk ? 0 : 99, last = 0, counted = 0, frames = 0, raf = 0, visible = true;
	let light = null, speed = [0, 0], held = null, grip = 0, press = 0, pressed = false, was = null;

	function measure() {
		const { clientWidth: width, clientHeight: height } = panel;
		if (!width || !height) return;
		const screen = window.devicePixelRatio || 1, dots = screen / Math.ceil(screen / DOTS[step]), w = Math.ceil(width * dots), h = Math.ceil(height * dots);
		if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
		Object.assign(canvas.style, { width: `${w / dots}px`, height: `${h / dots}px` }); // up to a dot past the panel's edge, to stay in step
		size = { width, height, dots, top: words.offsetTop + words.offsetHeight }; // by its offset, which holds while it is still sliding into place
		size.tall = Math.max(height - size.top, set.least || 0);
		draw(0);
	}
	// From px in the panel to the terms of the gradients, and no higher than the light may go.
	const place = ([x, y]) => [Math.min(Math.max((x / size.width) * 2 - 1, -0.95), 0.95), Math.min(Math.max((y - size.top) / size.tall, set.reach[0]), set.reach[1])];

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
		const own = set.rest(clock);
		grip = mix(grip, held ? 1 : 0, 1 - Math.exp(-elapsed / (held ? 0.3 : 1.4)));
		const to = held ? mix(own, place(held), Math.max(grip, 0.04)) : own;
		if (!light || !elapsed || !moving) { light = to; speed = [0, 0]; }
		else for (let i = 0, n = Math.max(1, Math.ceil(elapsed / 0.012)), s = elapsed / n; i < n; i++) for (const k of [0, 1]) { // a slow spring
			speed[k] += ((to[k] - light[k]) * 15 - speed[k] * 6.2) * s;
			light[k] += speed[k] * s;
		}
		press = mix(press, pressed ? 1 : 0, 1 - Math.exp(-elapsed / 0.35));
		if (moving) stir(elapsed);

		programs[move] ||= program(gl, QUAD, PICTURE(set, set.moves[move].move));
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, WIDE, HIGH, 0, gl.RG, gl.FLOAT, stirred);
		gl.viewport(0, 0, canvas.width, canvas.height);
		const values = { uStir: 0, uSize: [size.width, size.height], uAt: light, uTop: size.top, uTall: size.tall, uDots: size.dots, uGrain: phone.matches ? set.grainOnPhone ?? 1 : 1, uTime: clock, uPress: press, uShown: ease(since / 2.2) };
		set.parts.forEach((part, i) => { values[part] = tones[i]; });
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
		clock += elapsed * (set.pace ?? 1);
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
	const resized = new ResizeObserver(measure);
	resized.observe(panel);
	resized.observe(words); // which can wrap anew in a panel that stays as tall, when the font comes in late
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
			if (set.moves[nextMove]) move = nextMove;
			const next = Array.isArray(nextColor) ? nextColor : set.colors[nextColor]?.tones; // the colors themselves, or the name of a set of them
			if (next) wanted = next.map(rgb);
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
