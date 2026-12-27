// The light on the home page's hero: sunlight that has come through a glass standing just out of
// sight on the right, and falls on cloth.
//
// A glass throws a shadow, and gathers the light it took from there into bright lines called
// caustics. Its curve lays the light down along one edge, and the unevenness of the wall pinches
// that edge into points. Past the points the light runs out in thin rays. Behind them it opens
// into a fan. Glass bends violet more than red, so the edge is orange outside and blue inside,
// and everywhere else the colors fall together again and are white.
//
// It is done the way it happens: a sheet of rays in several colors is bent, and lands as a mesh
// of triangles. How bright a triangle is follows from how much it was squeezed. The sheet is
// drawn sharp once, and twice more far out of focus, for the faint shapes beside it.

// How finely it is worked out, for its share of grid and colors. A device that can't keep up goes
// down a step, and past the last one the light stands still.
const FINE = [1, 0.75, 0.55];
const TOO_SLOW = 24; // frames a second
const DETAIL = 1.5; // drawn at this many dots to a pixel on any screen, or fine lines come out dotted
const GRID = [300, 100]; // rays along the edge, and away from it
const COLORS = 11;

const RAYS = (colors) => `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uGrid, uSize, uAt, uTurn, uAim; // uTurn: cos and sin
uniform float uScale, uTime, uFocus, uSplit, uSeed, uPoints; // uPoints: how much it is pinched
flat out vec3 vColor;
out vec2 vFrom;
out float vLight;
const float PI = 3.14159265;
const float EVERY = 7.6; // px along the edge for one of u, so a point every 48
// One of the colors, chosen so that all of them together are white.
vec3 colorOf(float x) {
	vec3 c = exp(-pow((x - vec3(0.16, 0.50, 0.84)) / vec3(0.20, 0.17, 0.18), vec3(2.0)));
	c.r += 0.22 * exp(-pow((x - 1.0) / 0.10, 2.0)); // violet has a little red in it
	return c;
}
void main() {
	int row = int(uGrid.x) + 1;
	vec2 q = vec2(gl_VertexID % row, gl_VertexID / row) / uGrid;
	float x = float(gl_InstanceID) / ${colors - 1}.0; // red to violet
	vec3 sum = vec3(0.0);
	for (int i = 0; i < ${colors}; i++) sum += colorOf(float(i) / ${colors - 1}.0);
	vColor = colorOf(x) / sum;

	// u runs along the edge. The wall of the glass is uneven every 2 PI of it, four times, and
	// not quite evenly so. That drifts, as if the drink in it were barely moving.
	float u = (q.x * 2.0 - 1.0) * 23.0, t = uTime, far = abs(u);
	float v = u + PI + 0.80 * sin(u * 0.31 + 1.3 + uSeed + t * 0.21) + 0.42 * sin(u * 0.73 + uSeed * 2.0 - t * 0.16);
	float rough = smoothstep(13.0, 9.9, abs(v - PI)) * uFocus * uPoints; // four points, and none half made after them
	float strong = rough * (0.90 + 0.10 * sin(u * 0.46 + 2.0 + uSeed + t * 0.13) + 0.08 * sin(u * 0.21 + uSeed - t * 0.11));
	// Past the last point on each side the edge bends back toward the glass.
	float past = max(far - 8.8, 0.0);
	float edge = -9.4 * strong * cos(v) + past * past * (u > 0.0 ? 0.85 : 1.35);
	float dim = exp(-past * past / 40.0);

	vec2 to;
	if (q.y < 0.74) {
		// The fan. The edge is where the sheet folds back over itself, at h = 0.
		float h = q.y / 0.74 * 2.0 - 1.0, away = h * h;
		float pinch = EVERY * strong * (1.0 - 0.42 * abs(h) + 0.26 * h);
		to.x = edge + 350.0 * away;
		to.y = EVERY * u * (1.0 + 1.10 * away) - pinch * sin(v) + 46.0 * away;
		vLight = dim * (1.0 - smoothstep(0.38, 1.0, abs(h))) * (0.85 + 0.15 * sin(u * 0.9 + uSeed + h * 2.0));
	} else {
		// The rays that run on past the points.
		float g = (q.y - 0.75) / 0.25;
		float reach = 330.0 * (1.12 - 0.30 * x);
		to.x = edge - reach * g;
		to.y = EVERY * u * (1.0 + 0.42 * g) - EVERY * min(strong, 0.93) * (1.0 - 0.42 * g) * sin(v) - 30.0 * g;
		vLight = g < 0.0 ? 0.0 : 0.80 * dim * exp(-g * 2.3) * (1.0 - g) * smoothstep(12.5, 9.0, far) * (0.70 + 0.50 * sin(u * 0.61 + uSeed + t * 0.19));
	}
	to.x += uSplit * (x - 0.42);
	to += uAim * (x - 0.42) * 14.0; // the pointer looks at it from the side
	vFrom = q;
	vec2 px = uAt + uScale * vec2(to.x * uTurn.x - to.y * uTurn.y, to.x * uTurn.y + to.y * uTurn.x);
	gl_Position = vec4(px / uSize * 2.0 - 1.0, 0.0, 1.0);
}`;

const LAND = `#version 300 es
precision highp float;
flat in vec3 vColor;
in vec2 vFrom;
in float vLight;
uniform float uArea; // px of the picture for one of the sheet
out vec4 color;
void main() {
	vec2 a = dFdx(vFrom), b = dFdy(vFrom);
	float squeezed = min(abs(a.x * b.y - a.y * b.x) * uArea, 40.0);
	color = vec4(vColor * squeezed * max(vLight, 0.0), 1.0);
}`;

const QUAD = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uFrom;
uniform vec2 uStep;
uniform float uSigma;
in vec2 vUv;
out vec4 color;
void main() {
	vec4 sum = texture(uFrom, vUv);
	float all = 1.0;
	for (int i = 1; i <= int(clamp(ceil(uSigma * 2.5), 1.0, 28.0)); i++) {
		float w = exp(-0.5 * float(i * i) / (uSigma * uSigma));
		sum += (texture(uFrom, vUv + uStep * float(i)) + texture(uFrom, vUv - uStep * float(i))) * w;
		all += 2.0 * w;
	}
	color = sum / all;
}`;

const PAGE = `#version 300 es
precision highp float;
uniform sampler2D uSharp, uNear, uWide, uFaint;
uniform vec2 uSize, uAt, uTurn;
uniform vec4 uWords; // left, bottom, right, top of the sentence
uniform float uDark, uCloud, uShown, uScale, uFocus; // uCloud: 1 when it snows or rains, and there is no sun to come through
uniform vec3 uPage, uTint; // as on screen, not linear. uTint: the color light has at this hour
in vec2 vUv;
out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
// Plain weave: threads over and under each other, none quite as thick as the next. -1 to 1
float weave(vec2 p) {
	p += 0.5 * vec2(noise(p * 0.02), noise(p * 0.02 + 9.0));
	vec2 at = p / 2.5, i = floor(at), f = fract(at) - 0.5;
	float over = mod(i.x + i.y, 2.0);
	float thread = mix(1.0 - 4.0 * f.y * f.y, 1.0 - 4.0 * f.x * f.x, over);
	float slub = noise(vec2(at.x * 0.13, i.y * 7.1)) + noise(vec2(i.x * 5.3, at.y * 0.13)) - 1.0;
	return clamp((thread - 0.66) * 0.9 + slub * 0.42 + (hash(i) - 0.5) * 0.7, -1.0, 1.0);
}
// How much of a rounded shape is over this place, seen by a light as large as the shape is soft.
float lies(vec2 p, vec2 at, vec2 half_, float soft) {
	float round_ = min(half_.x, half_.y);
	vec2 q = abs(p - at) - half_ + round_;
	return smoothstep(soft, -soft, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round_);
}
void main() {
	vec2 at = vUv * uSize, p = (at - uAt) / uScale;
	p = vec2(p.x * uTurn.x + p.y * uTurn.y, p.y * uTurn.x - p.x * uTurn.y); // as the rays have it

	// The shadow of the glass: round at the end, and softer the farther from the glass. Another,
	// fainter, lies across it. Nothing at the bottom, where the projects begin.
	float shade = 0.62 * lies(p, vec2(340.0, -8.0), vec2(425.0, 190.0), mix(150.0, 46.0, smoothstep(-120.0, 420.0, p.x)))
		+ 0.20 * lies(p, vec2(420.0, -70.0), vec2(330.0, 120.0), 70.0) + 0.32 * lies(p, vec2(250.0, -40.0), vec2(640.0, 225.0), 200.0);
	float menu = smoothstep(24.0, 150.0, uSize.y - at.y); // and nothing under the menu
	shade *= menu * smoothstep(0.0, 0.30 * uSize.y, at.y) * uShown * (1.0 - 0.22 * uCloud);

	// Sharp at the points, softer the farther from them.
	float off = max(smoothstep(6.0, 150.0, p.x), smoothstep(4.0, -150.0, p.x));
	off = max(off, max(1.0 - uFocus, 0.42 * uCloud));
	vec3 near = texture(uNear, vUv).rgb, wide = texture(uWide, vUv).rgb;
	vec3 light = mix(texture(uSharp, vUv).rgb, near, min(off * 1.5, 1.0));
	light = mix(light, wide, clamp(off * 1.5 - 0.65, 0.0, 0.8)) + 0.22 * wide; // and a little is scattered by the cloth
	light += texture(uFaint, vUv).rgb;
	light = mix(vec3(dot(light, vec3(0.3, 0.5, 0.2))), light, mix(1.08, 0.62, uDark)); // the dark makes colors louder than they are

	// Quiet behind the words.
	vec2 in_ = smoothstep(uWords.xy - 90.0, uWords.xy - 6.0, at) * smoothstep(uWords.zw + 90.0, uWords.zw + 6.0, at);
	light *= menu * (1.0 - mix(0.55, 0.92, uDark) * in_.x * in_.y) * uShown * (1.0 - 0.34 * uCloud);

	// The cloth shows where something falls on it, and is lost in the plain page.
	float much = dot(light, vec3(1.0 / 3.0));
	float cloth = 1.0 + weave(at) * mix(0.05 * smoothstep(0.02, 0.4, shade), 0.12, uDark);

	vec3 page = pow(uPage, vec3(2.2)), sun = mix(mix(vec3(1.0, 0.90, 0.72), vec3(1.0, 0.68, 0.36), uDark), pow(uTint, vec3(2.2)) / max(max(uTint.r, uTint.g), uTint.b), mix(0.18, 0.06, uDark));
	sun = mix(sun, vec3(0.93, 0.96, 1.0), 0.75 * uCloud);
	vec3 base = page * (1.0 - vec3(0.42, 0.47, 0.53) * shade * mix(1.0, 0.45, uDark));
	base = mix(page, base * cloth, smoothstep(0.0, 0.05, shade));
	vec3 add = light * sun * cloth * mix(0.70, 0.36, uDark);
	vec3 room = max(1.0 - base, 0.004);
	vec3 c = 1.0 - room * exp(-add / room); // as much as it adds, until there is no room left
	c *= 1.0 - vec3(0.0, 0.05, 0.17) * (1.0 - uDark) * (1.0 - 0.85 * uCloud) * much / (0.22 + much) * smoothstep(0.02, 0.25, shade); // by day it is warmer than the page, not brighter
	c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
	c += (hash(gl_FragCoord.xy) - 0.5) / 200.0;
	color = vec4(c, 1.0);
}`;

const TURN = 0.16; // the way the light comes from: the right, and a little above
// The same light by other ways through the glass, far out of focus.
const FAINT = [
	{ x: 150, y: -215, turn: 1.95, larger: 0.95, seed: 2.4, split: 34, bright: 0.34, points: 0.55 },
	{ x: 200, y: 215, turn: -1.10, larger: 1.5, seed: 5.1, split: 38, bright: 0.09, points: 0 },
];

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


export function mountCaustics({ banner, words }) {
	const canvas = document.createElement("canvas");
	canvas.className = "hero-caustics";
	canvas.setAttribute("aria-hidden", "true");
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
	if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
	gl.getExtension("EXT_float_blend");
	banner.prepend(canvas);

	const plain = gl.createVertexArray();
	function lattice(grid) {
		const [across, up] = grid;
		const index = new Uint32Array(across * up * 6);
		for (let y = 0, n = 0; y < up; y++) for (let x = 0; x < across; x++, n += 6) {
			const a = y * (across + 1) + x;
			index.set([a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1], n);
		}
		const array = gl.createVertexArray();
		gl.bindVertexArray(array);
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
		return { array, count: index.length, grid };
	}
	gl.bindVertexArray(plain);

	const blur = program(gl, QUAD, BLUR), page = program(gl, QUAD, PAGE), sheets = {};
	const targets = {};
	function target(name, w, h) {
		const old = targets[name];
		if (old && old.w === w && old.h === h) return old;
		if (old) gl.deleteTexture(old.texture);
		const texture = gl.createTexture(), buffer = old ? old.buffer : gl.createFramebuffer();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
		for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
		return (targets[name] = { texture, buffer, w, h });
	}
	function into(to) {
		gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.buffer : null);
		gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height);
	}
	function bind(unit, { texture }) {
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, texture);
	}
	function soften(from, name, w, h, sigma) {
		const half = target(`${name}-half`, w, h), done = target(name, w, h);
		for (const [read, write, x, y] of [[from, half, 1 / w, 0], [half, done, 0, 1 / h]]) {
			bind(0, read);
			put(gl, blur, { uFrom: 0, uSigma: sigma, uStep: [x, y] });
			into(write);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
		return done;
	}

	let size = null, colors = null, clock = motionOk ? 0 : 9, since = !motionOk ? 99 : document.documentElement.classList.contains("oval-landing") ? -3.2 : -0.4, last = performance.now();
	let aim = [0, 0], to = [0, 0], visible = true, raf = 0;
	let moving = motionOk, step = window.innerWidth < 550 ? 1 : 0, frames = 0, counted = 0, odd = false;

	const wanted = () => {
		const root = document.documentElement, c = { ...window.__ovalDayTheme, page: root.style.getPropertyValue("--day-page").trim() }, now = {};
		for (const [key, name] of [["uPage", "page"], ["uTint", "warmth"]]) now[key] = rgb(c[name] || "#fcfcfc");
		now.uCloud = ["snow", "rain"].includes(root.dataset.weather) ? 1 : 0;
		now.uDark = ["dawn", "dusk", "evening"].includes(root.dataset.timeOfDay) ? 1 : 0;
		return now;
	};
	function measure() {
		const width = canvas.clientWidth, height = canvas.clientHeight;
		if (!width || !height) return;
		const dots = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(width * dots), h = Math.round(height * dots);
		if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
		const line = words.getBoundingClientRect(), edge = canvas.getBoundingClientRect(), phone = width < 550;
		const [left, bottom, right, top] = [line.left - edge.left, edge.bottom - line.bottom, line.right - edge.left, edge.bottom - line.top];
		// Beside the sentence, or above it on a phone.
		const scale = phone ? width / 470 : Math.min(Math.max(Math.min(width / 1440, height / 860), 0.5), 1.5);
		size = {
			width, height, scale, words: [left, bottom, right, top],
			at: phone ? [width * 0.42, Math.min(top + 200 * scale, height - 150)] : [Math.min(right + 165 * scale, width - 250 * scale), (top + bottom) / 2 + 26 * scale],
			w: Math.round(width * DETAIL), h: Math.round(height * DETAIL),
		};
		draw(0);
	}
	function draw(elapsed) {
		if (!size) return;
		const next = wanted();
		if (!colors || !moving) colors = next;
		else for (const key of Object.keys(next)) colors[key] = key === "uPage" ? next[key] : mix(colors[key], next[key], 1 - Math.exp(-elapsed / 0.24)); // the page around it changes at once
		aim = mix(aim, to, 1 - Math.exp(-elapsed / 0.35));
		const per = size.w / size.width, focus = ease(since / 3.4);
		sheets[step] ||= {
			...program(gl, RAYS(Math.round(COLORS * FINE[step])), LAND), colors: Math.round(COLORS * FINE[step]),
			fine: lattice(GRID.map((n) => Math.round(n * FINE[step]))), rough: lattice(GRID.map((n) => Math.round(n * 0.4))),
		};
		const sheet = sheets[step];
		// One sheet of light. x, y: from the points of the sharp one. turn: which way it runs.
		function fall(mesh, dots, { x = 0, y = 0, turn = TURN, larger = 1, seed = 0, split = 24, bright = 1, points = 1 }) {
			const scale = size.scale * larger;
			put(gl, sheet, {
				uGrid: mesh.grid, uSize: [size.width, size.height], uAt: [size.at[0] + x * size.scale, size.at[1] + y * size.scale], uTurn: [Math.cos(turn), Math.sin(turn)],
				uScale: scale, uTime: clock, uFocus: 0.55 + 0.45 * focus, uSplit: split, uSeed: seed, uPoints: points, uAim: aim, uArea: 46 * 7.6 * 700 * (scale * dots) ** 2 * 0.2 * bright,
			});
			gl.bindVertexArray(mesh.array);
			gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0, sheet.colors);
		}
		function open(name, w, h) {
			const to = target(name, w, h);
			into(to);
			gl.clearColor(0, 0, 0, 0);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE);
			return to;
		}
		const small = [Math.ceil(size.w / 4), Math.ceil(size.h / 4)], css = (size.scale * per) / 4;
		const raw = open("raw", size.w, size.h);
		fall(sheet.fine, per, {});
		const far = open("far", ...small);
		for (const one of FAINT) fall(sheet.rough, per / 4, one);
		gl.bindVertexArray(plain);
		gl.disable(gl.BLEND);

		const sharp = soften(raw, "sharp", size.w, size.h, 1.15 * per);
		const near = soften(sharp, "near", ...small, 5 * css), wide = soften(near, "wide", ...small, 17 * css), faint = soften(far, "faint", ...small, 17 * css);
		into(null);
		[sharp, near, wide, faint].forEach((from, unit) => bind(unit, from));
		put(gl, page, {
			...colors, uSharp: 0, uNear: 1, uWide: 2, uFaint: 3, uSize: [size.width, size.height], uAt: size.at, uTurn: [Math.cos(TURN), Math.sin(TURN)],
			uWords: size.words, uScale: size.scale, uFocus: focus, uShown: ease((since + 0.4) / 2.2),
		});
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
		if (rate > 8 && step < FINE.length - 1) return void step++;
		moving = false;
		since = 99;
	}
	function tick() {
		const now = performance.now();
		if (since < -0.45 && document.documentElement.classList.contains("oval-landing")) { // the letters come first
			since += Math.min((now - last) / 1000, 0.1);
			last = counted = now;
			return void (raf = requestAnimationFrame(tick));
		}
		keepUp(now);
		if (!moving) return draw(1);
		odd = !odd;
		if (odd && size && size.width < 550) return void (raf = requestAnimationFrame(tick)); // it is slow enough for half the frames on a phone
		const elapsed = Math.min((now - last) / 1000, 0.1);
		last = now;
		clock += elapsed;
		since = Math.max(since, -0.45) + elapsed; // sooner if the opening was skipped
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
	window.addEventListener("oval-day-theme", () => { if (!moving) draw(1); });
	window.addEventListener("pointermove", (event) => {
		if (event.pointerType === "mouse") to = [(event.clientX / innerWidth - 0.5) * 1.6, (0.5 - event.clientY / innerHeight) * 1.6];
	});
	measure();
	run();
	return {
		// for the tests: a given moment, in focus
		at(time) { clock = time; since = 99; aim = to = [0, 0]; draw(0); },
	};
}
