// A form for the home page, on its hero or in the panel of the split version: many circles that all
// pass through one point.
//
// Their centers lie on a loose ring. Because every circle has to go through the same point, they
// fan out from it and lean on each other, and their edges draw a folded outline with a notch at
// the point. What color a place has follows from how many circles cover it: few are the cool rim,
// more are cream, then warm, and where all of them lie over each other it falls away into a dark
// hollow, or lights up. The pointer takes hold of the point, and the whole form follows.

const MANY = 72; // circles
const STRAY = 9; // of them stand farther out, thin as soap bubbles
const DOTS = [2, 1.5, 1]; // the most dots to a pixel. A device that can't keep up goes down a step, and past the last one the form stands still
const TOO_SLOW = 24; // frames a second

const QUAD = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const BLOOM = `#version 300 es
precision highp float;
uniform vec4 uCircles[${MANY}]; // where its center is, how large it is, and how much it counts
uniform vec2 uSize, uPoint;
uniform vec3 uReach; // the circle that all of it lies in: its center, and how large it is
uniform vec4 uWords; // left, top, right, bottom of the sentence
uniform float uScale, uTime, uDark, uShown, uOpen, uLoose, uFoot, uGain, uLines, uBehind; // uGain: for shapes whose circles never all lie over each other // uOpen: 1 when the middle is a hollow, 0 when it is alight
uniform vec3 uRim, uMid, uWarm, uDeep, uHollow, uFlush, uLight, uLine, uVeil; // linear
in vec2 vUv;
out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float cloud(vec2 p) { return 0.55 * noise(p) + 0.28 * noise(p * 2.03 + 7.1) + 0.17 * noise(p * 4.1 + 3.7) - 0.5; }
void main() {
	vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize, off = p - uPoint;
	if (length(p - uReach.xy) > uReach.z) { color = vec4(0.0); return; }
	float s = uScale, from = length(off), sum = 0.0, all = 0.0, lines = 0.0, thin = 0.0;
	vec2 way = off / max(from, 0.001);
	// Nothing in it is quite even: it drifts like ink, most of all far from the point.
	float loft = smoothstep(0.0, 220.0 * s, from);
	vec2 at = p + loft * 26.0 * s * vec2(cloud(p / (120.0 * s) + uTime * 0.020), cloud(p / (120.0 * s) + 31.0 - uTime * 0.017));
	for (int i = 0; i < ${MANY}; i++) {
		vec4 c = uCircles[i];
		float own = hash(vec2(float(i), 3.0));
		if (i < ${STRAY}) { // a bubble: an outline, and hardly anything in it
			float in_ = c.z - length(p - c.xy);
			thin += (0.35 + 0.65 * own) * smoothstep(-0.8, 0.8, in_) * (0.55 + 0.45 * exp(-max(in_, 0.0) / (46.0 * s)));
			lines += (0.6 + 0.6 * own) * exp(-in_ * in_ / 0.8);
			continue;
		}
		float in_ = c.z - length(at - c.xy);
		// Sharp at the point they share, and softer away from it, each as much as it likes.
		float soft = 0.8 + from * mix(0.07, 0.24, own) * mix(1.0, 0.55, uLoose);
		sum += c.w * mix(smoothstep(-soft, soft, in_), smoothstep(-1.0, 1.0, in_), 0.05 + 0.10 * uLoose);
		all += c.w;
		lines += 0.7 * exp(-in_ * in_ / 0.8) * smoothstep(0.55, 1.0, own);
	}
	float d = min(sum / all * uGain, 1.0);
	// Fibers, combed out from the point.
	float comb = 0.8 * noise(way * 4.0 + from / (520.0 * s) + uTime * 0.03) + 0.7 * noise(way * 10.0 - from / (380.0 * s) + 9.0) + 0.30 * noise(way * 27.0 + from / (300.0 * s) + 4.0) - 0.90;
	float body = smoothstep(0.04, 0.42, d) * smoothstep(0.86, 0.60, d); // smooth at the rim and at the heart
	d += body * (0.125 * comb * smoothstep(10.0 * s, 120.0 * s, from) + 0.10 * cloud(at / (85.0 * s) + vec2(uTime * 0.03, 5.0)));

	// Where it goes on behind the words its heart stays shut, whatever the pointer does.
	float beside = length(max(max(uWords.xy - p, p - uWords.zw), 0.0));
	d = mix(d, min(d, 0.62), uBehind * smoothstep(46.0 * s, 0.0, beside));

	vec3 c = mix(uRim, uMid, smoothstep(0.20, 0.56, d));
	c = mix(c, uWarm, smoothstep(0.46, 0.74, d));
	vec3 hollow = mix(mix(uWarm, uDeep, smoothstep(0.62, 0.86, d)), uHollow, smoothstep(0.78, 0.98, d));
	vec3 lit = mix(mix(uWarm, uFlush, smoothstep(0.66, 0.83, d)), uLight, smoothstep(0.76, 0.96, d));
	// From one to the other by way of the warm color, or it would turn to mud.
	vec3 between = mix(uWarm, uFlush, smoothstep(0.66, 0.90, d));
	c = mix(c, uOpen > 0.5 ? mix(between, hollow, uOpen * 2.0 - 1.0) : mix(lit, between, uOpen * 2.0), smoothstep(0.62, 0.72, d));
	float a = smoothstep(0.0, 0.34, d) * mix(0.72, 1.0, smoothstep(0.2, 0.5, d));

	// The bubbles around it, and the outlines, which are lost where the form is full.
	float veil = min(thin * 0.16, 0.42) * mix(0.55, 0.62, uDark);
	c = mix(uVeil, c, a / max(a + veil * (1.0 - a), 0.001));
	a = a + veil * (1.0 - a);
	float line = min(lines * uLines, 1.6) * smoothstep(8.0 * s, 110.0 * s, from) * mix(0.50, 0.10, smoothstep(0.12, 0.62, d)) * smoothstep(0.90, 0.68, d);
	line *= mix(1.0, mix(0.45, 1.0, smoothstep(0.0, 40.0 * s, beside)), uBehind * uDark);
	c = mix(c, uLine, min(line * 1.2, 0.9));
	a = max(a, line * mix(0.75, 0.95, uDark));
	// Dust inside the bubbles, by night.
	vec2 cell = floor(p / 13.0), speck = (cell + 0.2 + 0.6 * vec2(hash(cell), hash(cell + 7.0))) * 13.0;
	float dust = uDark * step(0.90, hash(cell + 3.0)) * smoothstep(1.1, 0.3, length(p - speck)) * min(thin, 1.0) * (1.0 - smoothstep(0.1, 0.4, d)) * (0.5 + 0.5 * sin(uTime * 0.7 + 40.0 * hash(cell + 11.0)));
	c = mix(c, uLight, 0.8 * dust);
	a = max(a, 0.6 * dust);

	// The point itself is a small light, to be taken hold of.
	float spark = exp(-from * from / (190.0 * s * s)) + 0.16 * exp(-from / (11.0 * s));
	spark *= mix(1.0, smoothstep(4.0, 46.0 * s, beside), uBehind); // it goes out behind the words
	c = mix(c, uLight, min(spark, 1.0) * mix(0.75, 0.9, uDark));
	a = max(a, min(spark, 1.0) * mix(0.55, 0.9, uDark));

	if (uBehind < 0.5) a *= mix(0.16, 1.0, smoothstep(0.0, 1.0, beside / (112.0 * s))); // It thins out toward the words
	a *= smoothstep(46.0, 124.0, p.y); // and under the menu
	if (uFoot > 0.0) a *= smoothstep(uSize.y - uFoot, uSize.y - uFoot * 4.0, p.y);

	c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)) + (hash(gl_FragCoord.xy) - 0.5) / 70.0; // and has a little grain
	a = clamp(a * uShown, 0.0, 1.0);
	color = vec4(clamp(c, 0.0, 1.0) * a, a);
}`;

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
// A color no lighter than this, and a purer one, so that it does not turn grey or brown on the way.
const tone = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
const deepened = (c, most) => { const pure = c.map((v) => Math.max(tone(c) + (v - tone(c)) * 1.45, 0)); return pure.map((v) => v * Math.min(1, most / tone(pure))); };
const lightened = (c, least) => mix(c, [1, 1, 1], Math.max(0, (least - tone(c)) / (1 - tone(c))));
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);
const chance = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

// From the rim inward: rim, mid, warm. Then deep and hollow, or flush and light. Then the thin
// outlines, and what the bubbles are filled with.
const HOURS = {
	dawn: ["#2c6a94", "#b4cdc6", "#dd9478", "#5a2f26", "#0c1a22", "#f0a9a0", "#f6ebdf", "#9cc9e0", "#24506e"],
	sunrise: ["#8fa6e6", "#ffe2b8", "#ff9468", "#9c4222", "#2e110c", "#ff8f8a", "#fff0ae", "#7d84c4", "#c9c4ea"],
	noon: ["#6fa8ea", "#ffe9c2", "#ff8f6c", "#a0431f", "#220c08", "#ff8f98", "#fff0a6", "#5b8fcb", "#bcd6f3"],
	sunset: ["#b184cf", "#ffd59c", "#ff7448", "#8c2f18", "#270b09", "#ff7f7c", "#ffeaa0", "#9468ae", "#e3c3dc"],
	dusk: ["#6a5bb4", "#e6b8a2", "#f37a5c", "#5e2028", "#140c18", "#f58a92", "#ffeee2", "#b7a1e2", "#4b3d72"],
	evening: ["#2f62ad", "#dccaa6", "#f78a68", "#5c220d", "#0b0708", "#f59aa4", "#fff6ee", "#93b6ea", "#2a3a66"],
};
// How the centers lie. at: the place of a center, in rings, seen the way the form opens. rest: how
// far before the middle the point rests, and how far it drifts. Without at it is the loose ring.
const RING = { rest: [1.18, 0.42], gain: 1 };

const PARTS = ["uRim", "uMid", "uWarm", "uDeep", "uHollow", "uFlush", "uLight", "uLine", "uVeil"];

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

// canvas: what it is drawn on. words: the text it keeps clear of. place: where it stands, worked out
// from the size of the canvas and the place of the words. behind: it goes on behind the words, and is
// only held to tones they can be read on. foot: px at the bottom it keeps clear of.
export function mountBloom({ canvas, words, place: stand, behind = false, foot = 0 }) {
	const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
	if (!gl) return null;
	gl.bindVertexArray(gl.createVertexArray());
	const bloom = program(gl, QUAD, BLOOM);

	const opening = document.documentElement.classList.contains("oval-landing");
	let size = null, colors = null, step = 0, moving = motionOk;
	let clock = 6, since = !motionOk ? 99 : opening ? -3.2 : 0, last = 0, counted = 0, frames = 0, raf = 0, visible = true;
	let shape = RING, palette = null;
	let point = null, speed = [0, 0], grip = 0, held = null, loose = 0.3, pressed = false;

	const wanted = () => {
		const root = document.documentElement, hour = root.dataset.timeOfDay, weather = root.dataset.weather, now = {};
		(palette ? palette[["dawn", "dusk", "evening"].includes(hour) ? "night" : "day"] : HOURS[hour] || HOURS.noon).forEach((hex, i) => { now[PARTS[i]] = linear(hex); });
		if (weather === "snow" || weather === "rain") for (const part of PARTS) { // under clouds the colors are quieter
			const grey = now[part][0] * 0.3 + now[part][1] * 0.5 + now[part][2] * 0.2;
			now[part] = mix(now[part], [grey * 0.94, grey * 0.99, grey * 1.07], weather === "rain" ? 0.5 : 0.38);
		}
		if (behind && ["dawn", "dusk", "evening"].includes(hour)) { // white words stand on it: jewel tones in place of cream and coral
			now.uMid = deepened(mix(now.uRim, now.uWarm, 0.45), 0.122);
			now.uWarm = deepened(now.uWarm, 0.134);
			now.uRim = deepened(now.uRim, 0.112);
		} else if (behind) for (const part of ["uRim", "uMid", "uWarm"]) now[part] = lightened(now[part], 0.30); // and dark words by day
		now.uDark = ["dawn", "dusk", "evening"].includes(hour) ? 1 : 0;
		return now;
	};
	function measure() {
		const width = canvas.clientWidth, height = canvas.clientHeight;
		if (!width || !height) return;
		const dots = Math.min(window.devicePixelRatio || 1, DOTS[step]), w = Math.round(width * dots), h = Math.round(height * dots);
		if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
		// By their offsets, which hold while they are still sliding into place. Both stand in the same box.
		const place = [words.offsetLeft, words.offsetTop, words.offsetLeft + words.offsetWidth, words.offsetTop + words.offsetHeight];
		// rest: how far before the middle it does, and how far it drifts. The farther, the larger the heart.
		// from: where the point rests. away: the way it opens from there. ring: how large. tall: its proportions.
		// room: px it has from there, if that is little. The usual ring may run over the edge. Other shapes may not.
		const { from, away, ring: wished, tall, room = Infinity, rest = shape.rest } = stand(width, height, place, !!shape.at), ring = shape.at ? Math.min(wished, room / 3.5) : wished;
		size = { width, height, place, ring, away, tall, rest: shape.at ? shape.rest : rest, scale: ring / 118, center: [0, 1].map((k) => from[k] + (k ? Math.sin(away) : Math.cos(away)) * ring * (shape.stand || 1.2)) };
		draw(0);
	}
	function draw(elapsed) {
		if (!size) return;
		const { ring, center, away, tall, scale, rest } = size, t = clock, next = wanted();
		if (!colors || !moving) colors = next;
		else for (const key of Object.keys(next)) colors[key] = mix(colors[key], next[key], 1 - Math.exp(-elapsed / 0.3));

		// Left alone, the point drifts in and out of the ring by itself.
		const deep = rest[0] + rest[1] * Math.sin(t * 0.21 - 0.6), side = (shape.sway || 0.30) * Math.sin(t * 0.13 + 0.8);
		const own = [center[0] - Math.cos(away + side) * ring * deep, center[1] - Math.sin(away + side) * ring * deep];
		grip = mix(grip, held ? 1 : 0, 1 - Math.exp(-elapsed / (held ? 0.35 : 1.1)));
		let to = own;
		if (held) {
			const d = [held[0] - center[0], held[1] - center[1]], far = Math.hypot(...d) || 1, kept = Math.min(far, ring * (shape.pull || 1.85));
			to = mix(own, [center[0] + (d[0] / far) * kept, center[1] + (d[1] / far) * kept], Math.max(grip, 0.05));
		}
		if (!point || !elapsed || !moving) { point = to; speed = [0, 0]; }
		else for (let i = 0, n = Math.max(1, Math.ceil(elapsed / 0.012)), s = elapsed / n; i < n; i++) for (const k of [0, 1]) { // a spring, so that it swings a little
			speed[k] += ((to[k] - point[k]) * 34 - speed[k] * 8.4) * s;
			point[k] += speed[k] * s;
		}
		const rush = Math.min(Math.hypot(...speed) / (ring * 6), 1);
		loose = mix(loose, pressed ? 1 : 0.30 + 0.22 * Math.sin(t * 0.17) + 0.4 * rush, 1 - Math.exp(-elapsed / 0.4));

		// A shape around its point leans after it. The ring gives way when the point is pulled past it.
		const lean = shape.at ? 0.4 : 0;
		const past = shape.at ? 0 : Math.max(((point[0] - center[0]) * Math.cos(away) + (point[1] - center[1]) * Math.sin(away)) / ring + 0.5, 0) * 0.44 * ring;
		const middle = [center[0] + Math.cos(away) * past + (point[0] - own[0]) * lean, center[1] + Math.sin(away) * past + (point[1] - own[1]) * lean];
		const apart = Math.hypot(point[0] - middle[0], point[1] - middle[1]) / ring, wide = ring * (shape.size || mix(1.16, 0.80, ease((apart - 0.5) / 1.3)));
		const circles = new Float32Array(MANY * 4);
		let reachAll = 0;
		for (let i = 0; i < MANY; i++) {
			const stray = i < STRAY, a = stray ? chance(i + 90) * Math.PI * 2 + t * 0.03 * (i % 2 ? 1 : -0.7) : ((i + 0.5 - STRAY) / (MANY - STRAY)) * Math.PI * 2 + t * 0.035;
			const more = stray ? 1.10 + 0.34 * chance(i + 60) * (0.7 + 0.3 * Math.sin(t * 0.19 + i * 2)) + 0.25 * loose : 1;
			let x, y;
			if (shape.at) {
				const [along, across] = shape.at(a, t, i).map((v) => v * wide * (stray ? 0.5 + 0.55 * more : 1));
				const way = shape.upright ? 0 : away; // some have a top and a bottom
				x = middle[0] + Math.cos(way) * along - Math.sin(way) * across;
				y = middle[1] + Math.sin(way) * along + Math.cos(way) * across;
			} else {
				const reach = wide * more * (1 + 0.13 * Math.sin(a * 2 + t * 0.23 + 1) + 0.09 * Math.sin(a * 3 - t * 0.17) + 0.05 * Math.sin(a * 5 + t * 0.29));
				x = middle[0] + Math.cos(a) * reach * tall[0];
				y = middle[1] + Math.sin(a) * reach * tall[1];
			}
			const r = Math.hypot(x - point[0], y - point[1]) * (1 + (chance(i) - 0.5) * 0.15 * loose);
			const streak = 0.55 + 0.9 * (0.5 + 0.5 * Math.sin(i * 0.9 + t * 0.11)) * (0.4 + 0.6 * chance(i + 40));
			circles.set([x, y, r, streak], i * 4);
			reachAll = Math.max(reachAll, Math.hypot(x - middle[0], y - middle[1]) + r);
		}
		gl.viewport(0, 0, canvas.width, canvas.height);
		put(gl, bloom, {
			...colors, uSize: [size.width, size.height], uPoint: point, uReach: [...middle, reachAll + 24 * scale], uWords: size.place, uScale: scale, uFoot: foot, uBehind: behind ? 1 : 0, uGain: shape.gain, uLines: shape.lines || 1, uTime: t, uLoose: loose, uShown: ease(since / 2.6),
			uOpen: 0.5 + 0.5 * Math.tanh(4.5 * Math.sin(t * 0.105 + 0.35)),
		});
		gl.uniform4fv(gl.getUniformLocation(bloom.made, "uCircles"), circles);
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
		if (rate > 8 && step < DOTS.length - 1) {
			step++;
			return measure();
		}
		moving = false;
		since = 99;
	}
	function tick() {
		const now = performance.now(), elapsed = Math.min((now - last) / 1000, 0.1);
		last = now;
		if (since < 0 && document.documentElement.classList.contains("oval-landing")) { // the letters come first
			since += elapsed;
			counted = now;
		} else {
			since = Math.max(since, 0) + elapsed;
			keepUp(now);
			if (!moving) return draw(1);
			clock += elapsed;
			draw(elapsed);
		}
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
	window.addEventListener("oval-day-theme", () => { if (!moving) draw(1); });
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
		// Another shape, or other colors. Either may be left out for the usual one.
		wear(next = RING, colorsOf = null) {
			shape = next || RING;
			palette = colorsOf;
			point = null;
			measure();
		},
		// for the tests: a given moment, with the point held somewhere, and pressed or not
		at(time, where = null, down = false) {
			clock = time; since = 99; held = where; grip = where ? 1 : 0; pressed = down; point = null; loose = down ? 1 : loose;
			draw(0);
		},
	};
}
