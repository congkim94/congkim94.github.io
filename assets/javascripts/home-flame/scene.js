// Draws the flame (flame.js) in the panel of the home page, out of focus and with the grain of film.
// The pointer leads the light, and stirs the picture like wet paint: what it drags along flows back by
// itself. On a touch screen a tap leaves a flare, and the flame leans in the draft of a page that scrolls.
import { parts, pace, least, leastOnPhone, rest, reach, helpers, paint } from "./flame.js?v=4";

const WIDE = 20, HIGH = 40; // cells of the stirring
// The picture is out of focus, so it is drawn with few dots to a px, and with fewer if that is too much.
// The grain lies over it in the dots of the screen: each covers a whole number of them, or there would be
// lines where the two fall in and out of step.
const DOTS = [1, 0.7, 0.45], FINEST = 3;
// How strong the grain is in the darkest and lightest tones, and in the middle ones, how much of that a
// phone gets, and how coarse it is, px.
const GRAIN = [0.062, 0.092], ON_PHONE = 0.8, COARSE = 0.26;
const KINDLE = 2.4; // seconds it takes to catch and climb when the page lands
const TOO_SLOW = 24; // frames a second
const FLARES = 3; // taps that can still be seen, as many as in flame.js
// On a phone there is little room under the words. So that the flame is as slender there as on a wide screen
// it begins beside the icons, higher by RISE of that room, and is no wider than WIDEST of its height for the
// whole panel. CLEAR px under the words it can't be pushed up as easily.
const RISE = 0.22, WIDEST = 0.9, CLEAR = 130;
const ABOVE = 26; // px. The light keeps out from under a finger, which would hide it
const phone = window.matchMedia("(max-width: 549px)"); // as in the stylesheet
const touch = window.matchMedia("(pointer: coarse)");

const inShader = (part) => `u${part[0].toUpperCase()}${part.slice(1)}`; // room is uRoom

const QUAD = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const CHANCE = `// Chance without a pattern (PCG), in whole numbers. Those come out the same on every graphics chip. A
// fraction of a large product does not, and where two squares of a grid disagree there is a seam.
float chance(ivec2 p) {
	uvec2 v = uvec2(p) * 1664525u + 1013904223u;
	v.x += v.y * 1664525u; v.y += v.x * 1664525u;
	v ^= v >> 16u;
	v.x += v.y * 1664525u; v.y += v.x * 1664525u;
	v ^= v >> 16u;
	return float(v.y >> 8u) / 16777216.0; // y is mixed once more than x, which still has a pattern in it
}
`;

const PICTURE = `#version 300 es
precision highp float;
precision highp int; // or a phone keeps 16 bits of them, which is not enough for chance()
uniform highp sampler2D uStir;
uniform vec2 uSize, uAt;
uniform float uEnd, uTop, uTall, uSlim, uClear, uTime, uPress, uShown; // uEnd: where the words end, px, and uTop: where the flame begins
uniform vec3 ${parts.map(inShader).join(", ")};
uniform vec4 uFlares[${FLARES}];
in vec2 vUv;
out vec4 color;
${CHANCE}const ivec2 START = ivec2(248808256, 0); // of the many, one that gives the flame a good shape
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
${helpers}
void main() {
	vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uSize;
	vec2 push = stirred(vec2(vUv.x, 1.0 - vUv.y));
	// Close under the icons it gives way less and less, or a finger could push the flame over them.
	if (uClear > 0.0 && push.y < 0.0) push.y *= smoothstep(-0.1, 1.0, (px.y - uEnd) / uClear) / (1.0 - push.y / uClear);
	px -= push;
	float tall = uTall, T = uTime;
	vec2 p = vec2(px.x / uSize.x * 2.0 * uSlim - 1.0, (px.y - uTop) / tall), at = uAt;
${paint}
	color = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

// The grain by itself, from -1 to 1, drawn once for each size. Each dot takes in its neighbors, more of
// them where dots are small, so that it is as coarse and as strong on every screen.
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
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);
const entered = () => document.body.classList.contains("is-entered"); // the page has begun to land (split.html)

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
		else if (name.endsWith("[0]")) gl.uniform4fv(place, value.flat());
		else if (Array.isArray(value)) gl[`uniform${value.length}fv`](place, value);
		else gl.uniform1f(place, value);
	}
}

// colors: one for each of the parts, "#rrggbb". signal: ends it, when something else takes its place.
export function mountFlame({ canvas, words, colors, signal }) {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
	if (!gl) return null;
	const root = document.documentElement, panel = canvas.parentElement, stirred = new Float32Array(WIDE * HIGH * 2), before = new Float32Array(WIDE * HIGH * 2), bent = new Float32Array(WIDE * HIGH * 2);
	// Each texture stays in a place of its own: the stirring in 0, the picture in 1, the grain in 2.
	const texture = (place) => {
		const made = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0 + place);
		gl.bindTexture(gl.TEXTURE_2D, made);
		for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
		return made;
	};
	let burn, finish, specks, picture, grains, frame;
	function build() {
		gl.bindVertexArray(gl.createVertexArray());
		[, picture, grains] = [0, 1, 2].map(texture);
		frame = gl.createFramebuffer();
		burn = program(gl, QUAD, PICTURE);
		finish = program(gl, QUAD, FINISH);
		specks = program(gl, QUAD, SPECKS);
	}
	build();
	const drawOn = (made, wide, high) => {
		gl.bindFramebuffer(gl.FRAMEBUFFER, made ? frame : null);
		if (made) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0);
		gl.viewport(0, 0, wide, high);
	};

	let tones = null, wanted = colors.map(rgb);
	let size = null, step = 0, moving = motionOk, clock = 8, since = motionOk ? 0 : 99, last = 0, counted = 0, frames = 0, raf = 0, visible = true, slow = false;
	let light = null, speed = [0, 0], held = null, grip = 0, press = 0, pressed = false, was = null;
	let flares = [], finger = null, lingering = 0, scrolled = window.scrollY, dragged = 0, draft = 0;

	function measure() {
		const { clientWidth: width, clientHeight: height } = panel;
		if (!width || !height) return;
		const screen = window.devicePixelRatio || 1, dots = screen / Math.ceil(screen / FINEST), w = Math.ceil(width * dots), h = Math.ceil(height * dots);
		if (canvas.width !== w || canvas.height !== h || !size) {
			Object.assign(canvas, { width: w, height: h });
			gl.activeTexture(gl.TEXTURE2);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null);
			drawOn(grains, w, h);
			put(gl, specks, { uDots: dots, uCoarse: COARSE });
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
		Object.assign(canvas.style, { width: `${w / dots}px`, height: `${h / dots}px` }); // up to a dot past the panel's edge, to stay in step
		const end = words.offsetTop + words.offsetHeight; // by its offset, which holds while it is still sliding into place
		size = { width, height, end, top: end - (phone.matches ? (height - end) * RISE : 0) };
		size.picture = [width, height].map((one) => Math.ceil(one * Math.min(dots, DOTS[step])));
		gl.activeTexture(gl.TEXTURE1);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, ...size.picture, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null); // ten bits, or slow fades show steps
		size.tall = Math.max(height - size.top, phone.matches ? leastOnPhone : least);
		size.slim = phone.matches ? Math.max(width / size.tall / WIDEST, 1) : 1;
		draw(0);
	}
	// From px in the panel to the terms of the gradients, and no higher than the light may go.
	const spot = ([x, y]) => [(x / size.width) * 2 * size.slim - 1, (y - size.top) / size.tall];
	const place = (px) => {
		const [x, y] = spot(px);
		return [Math.min(Math.max(x, -0.95), 2 * size.slim - 1.05), Math.min(Math.max(y, reach[0]), reach[1])];
	};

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
	// A flare swells in a moment, then spreads and dies down.
	const flaring = () => Array.from({ length: FLARES }, (_, i) => {
		const flare = flares[i];
		return flare ? [...flare.at, 1.5 * (1 - Math.exp(-flare.age / 0.3)) * Math.exp(-flare.age / 0.85), 0.5 + 0.6 * (1 - Math.exp(-flare.age / 0.9))] : [0, 0, 0, 1];
	});
	// The page takes the flame along as it scrolls, and its tip lags behind: 1 is all the way. Adds that to
	// the stirring. It goes down further than up, where the words are.
	function lean(elapsed) {
		const now = window.scrollY;
		dragged = (dragged + now - scrolled) * Math.exp(-elapsed / 0.3);
		scrolled = now;
		draft = mix(draft, Math.tanh(dragged / 100), 1 - Math.exp(-elapsed / 0.14));
		if (Math.abs(draft) < 0.002) return stirred;
		for (let y = 0; y < HIGH; y++) {
			const tip = Math.min(Math.max(1 - (((y + 0.5) * size.height) / HIGH - size.top) / size.tall, 0), 1);
			for (let x = 0; x < WIDE; x++) {
				const i = (y * WIDE + x) * 2;
				bent[i] = stirred[i] + draft * tip * 66;
				bent[i + 1] = stirred[i + 1] + draft * tip * (draft > 0 ? 80 : 16);
			}
		}
		return bent;
	}
	function draw(elapsed) {
		if (!size) return;
		tones = tones && moving && elapsed ? tones.map((tone, i) => mix(tone, wanted[i], 1 - Math.exp(-elapsed / 0.35))) : tones && moving ? tones : wanted;
		// Left alone the light wanders.
		const own = rest(clock);
		grip = mix(grip, held ? 1 : 0, 1 - Math.exp(-elapsed / (held ? 0.3 : 1.4)));
		const to = held ? mix(own, place([held[0], held[1] - (finger ? ABOVE : 0)]), Math.max(grip, 0.04)) : own;
		if (!light || !elapsed || !moving) { light = to; speed = [0, 0]; }
		else for (let i = 0, n = Math.max(1, Math.ceil(elapsed / 0.012)), s = elapsed / n; i < n; i++) for (const k of [0, 1]) { // a slow spring
			speed[k] += ((to[k] - light[k]) * 15 - speed[k] * 6.2) * s;
			light[k] += speed[k] * s;
		}
		press = mix(press, pressed ? 1 : 0, 1 - Math.exp(-elapsed / 0.35));
		if (moving) stir(elapsed);
		flares = flares.filter((flare) => (flare.age += elapsed) < 5);

		gl.activeTexture(gl.TEXTURE0);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, WIDE, HIGH, 0, gl.RG, gl.FLOAT, moving && touch.matches ? lean(elapsed) : stirred);
		drawOn(picture, ...size.picture);
		const values = { uStir: 0, uSize: [size.width, size.height], uAt: light, uEnd: size.end, uTop: size.top, uTall: size.tall, uSlim: size.slim, uClear: phone.matches ? CLEAR : 0, uTime: clock, uPress: press, uShown: ease(since / KINDLE), "uFlares[0]": flaring() };
		parts.forEach((part, i) => { values[inShader(part)] = tones[i]; });
		put(gl, burn, values);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		drawOn(null, canvas.width, canvas.height);
		put(gl, finish, { uPicture: 1, uGrains: 2, uGrain: GRAIN.map((one) => one * (phone.matches ? ON_PHONE : 1)) });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}
	// Every second and a half: does it keep up? Once too slow can be a busy moment, or a laptop that slept.
	function keepUp(now) {
		frames++;
		if (now - counted < 1500) return;
		const rate = (frames * 1000) / (now - counted);
		frames = 0;
		counted = now;
		const again = slow;
		slow = rate < TOO_SLOW;
		if (!slow || !again) return;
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
		if (entered()) since += elapsed;
		keepUp(now);
		if (!moving) return draw(1);
		clock += elapsed * pace;
		draw(elapsed);
		raf = requestAnimationFrame(tick);
	}
	const covered = () => root.classList.contains("is-case-open"); // by a case study
	function run() {
		cancelAnimationFrame(raf);
		last = counted = performance.now();
		frames = 0;
		scrolled = window.scrollY;
		if (moving && visible && !document.hidden && !covered()) raf = requestAnimationFrame(tick);
		else draw(1);
	}
	const resized = new ResizeObserver(measure);
	resized.observe(panel);
	resized.observe(words); // which can wrap anew in a panel that stays as tall, when the font comes in late
	const inView = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); });
	inView.observe(canvas);
	document.addEventListener("visibilitychange", run, { signal });
	let wasCovered = covered();
	const behind = new MutationObserver(() => { if (covered() !== wasCovered) { wasCovered = !wasCovered; run(); } });
	behind.observe(root, { attributeFilter: ["class"] });
	// A phone can take the graphics away while the page is in the background. It gives them back if asked.
	canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); cancelAnimationFrame(raf); }, { signal });
	canvas.addEventListener("webglcontextrestored", () => { build(); size = null; measure(); run(); }, { signal });
	const hold = ({ clientX, clientY }) => {
		const edge = canvas.getBoundingClientRect(), at = [clientX - edge.left, clientY - edge.top];
		held = at[0] > 0 && at[1] > 0 && at[0] < edge.width && at[1] < edge.height ? at : null;
	};
	const letGo = () => { held = finger = null; pressed = false; };
	const unlessTouch = (then) => (event) => { if (event.pointerType !== "touch") then(event); };
	window.addEventListener("pointermove", unlessTouch(hold), { passive: true, signal });
	window.addEventListener("pointerdown", unlessTouch((event) => { hold(event); pressed = !!held; }), { passive: true, signal });
	window.addEventListener("pointerup", unlessTouch((event) => { pressed = false; if (event.pointerType !== "mouse") letGo(); }), { signal });
	window.addEventListener("pointercancel", unlessTouch(letGo), { signal });
	root.addEventListener("pointerleave", unlessTouch(letGo), { signal });
	// A finger goes by its touches: they keep coming when the page scrolls, where the pointer is cancelled.
	panel.addEventListener("touchstart", ({ touches }) => {
		clearTimeout(lingering);
		if (touches.length > 1) return letGo();
		hold(touches[0]);
		pressed = !!held;
		finger = { x: touches[0].clientX, y: touches[0].clientY, since: performance.now(), tap: true };
	}, { passive: true, signal });
	panel.addEventListener("touchmove", ({ touches }) => {
		if (!finger) return;
		hold(touches[0]);
		const across = Math.abs(touches[0].clientX - finger.x), down = Math.abs(touches[0].clientY - finger.y);
		if (!finger.tap || Math.hypot(across, down) < 10) return;
		finger.tap = false;
		if (down > across) pressed = false; // it is there to scroll
	}, { passive: true, signal });
	panel.addEventListener("touchend", () => {
		if (!finger?.tap || !held || performance.now() - finger.since > 500) return letGo();
		// Not for the words and links above it
		if (held[1] > size.end + 16) flares = [{ at: spot(held), age: 0 }, ...flares].slice(0, FLARES);
		pressed = false;
		lingering = setTimeout(letGo, 450); // or the light would hardly have set out
	}, { signal });
	panel.addEventListener("touchcancel", letGo, { signal });
	signal?.addEventListener("abort", () => {
		cancelAnimationFrame(raf);
		for (const one of [resized, inView, behind]) one.disconnect();
	});
	measure();
	run();
	return {
		wear(next) {
			wanted = next.map(rgb);
			if (!moving) draw(1);
		},
		// for the tests: a given moment, with the pointer somewhere, pressed, having come from there, or so many seconds after the page began to land
		at(time, where = null, down = false, path = null, { flare = null, wind = 0, landed = 99 } = {}) {
			clock = time; since = landed; held = where; grip = where ? 1 : 0; pressed = down; press = down ? 1 : 0; light = null; stirred.fill(0); was = null;
			if (path) { for (const next of path) { held = next; stir(0.016); } held = where; }
			tones = wanted;
			flares = flare ? [{ at: spot(flare.px), age: flare.age }] : []; draft = wind; dragged = Math.atanh(wind) * 100; scrolled = window.scrollY;
			const kept = moving; moving = true; draw(0); moving = kept;
		},
	};
}
