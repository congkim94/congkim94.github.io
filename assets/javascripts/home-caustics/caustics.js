// The light on the home page's hero: light that has come through glass.
//
// Light bent by glass piles up where the surface folds it, in thin bright lines called
// caustics. Glass bends violet more than red, so the lines come apart into color. Here that is
// done the way it happens. A sheet of rays in eight colors or more is sent through a surface, and lands
// as a mesh of triangles. How bright a triangle is follows from how much it was squeezed.
//
// Each idea is another surface. What they share is the way the light comes into focus, that it
// belongs to the hour, and that it is quiet behind the sentence.


// How finely it is worked out, for its share of grid and colors. A device that can't keep up goes
// down a step, and past the last one the light stands still.
const FINE = [1, 0.75, 0.55];
const TOO_SLOW = 24; // frames a second
const DETAIL = 1.5; // drawn at this many dots to a pixel on any screen, or fine lines come out dotted
const LARGER = 1.16; // than the oval it used to lie in

const BASICS = `
const float TAU = 6.2831853;
const vec2 LONG = vec2(0.70710678, 0.70710678), WIDE = vec2(0.70710678, -0.70710678); // the axes of the oval it falls in
const float SLIM = 0.708; // how wide it is for its length
`;

// p: a place in the oval, 1 is the end of its long axis. Returns where a ray from there lands,
// and in z how much light it carries. grid: how many rays, more of them across its folds.
// colors: how many the light is split into, more where they land far apart.
// spread: how much more violet bends than red. Far more than in real glass, or it would not show.
const IDEAS = {
	lens: {
		name: "Lens",
		grid: [170, 170],
		colors: 8,
		spread: 0.20,
		focus: `
	// An uneven piece of glass, slowly turning. It gathers the light a little as well.
	float a = uTime * 0.05;
	mat2 turn = mat2(cos(a), sin(a), -sin(a), cos(a));
	vec2 slope = turn * slopeOf(p * turn * 0.78, uTime * 0.06, 0.74, 0.07);
	vec2 to = p * mix(1.0, 0.84, min(bend, 1.0)) - slope * bend * 0.62;
	return vec3(to, 0.9 * soft(p, 0.35, 1.0));`,
	},
	water: {
		name: "Water",
		grid: [190, 190],
		colors: 8,
		spread: 0.42,
		focus: `
	// The surface of clear water, a hand deep.
	vec2 slope = vec2(0.0);
	for (int i = 0; i < 10; i++) {
		float k = 9.0 + 1.5 * float(i), a = float(i) * 2.39996 + 0.5;
		vec2 way = vec2(cos(a), sin(a));
		slope += way * cos(dot(p, way) * k + uTime * 0.36 * sqrt(k) + float(i) * 1.7) * 0.36 / k;
	}
	return vec3(p - slope * bend, 0.95 * soft(p, 0.30, 1.0));`,
	},
	cup: {
		name: "Cup",
		grid: [260, 100],
		colors: 18,
		spread: 0.16,
		focus: `
	// Light that falls into a round glass, and gathers along the curve of its wall.
	float a = mix(0.62, -1.15, uNarrow) + 0.22 * sin(uTime * 0.13), s = clamp(p.x * 0.985, -0.985, 0.985), path = (p.y * 0.5 + 0.5) * 2.0;
	vec2 in_ = vec2(cos(a), sin(a)), side = vec2(-in_.y, in_.x);
	vec2 wall = in_ * sqrt(1.0 - s * s) + side * s;
	float wave = 0.07 * sin(s * 5.0 + uTime * 0.4) + 0.025 * sin(s * 11.0 - uTime * 0.3);
	vec2 back = reflect(in_, normalize(wall));
	float off = (bend - 1.0) * 1.1 + wave;
	back = mat2(cos(off), sin(off), -sin(off), cos(off)) * back;
	vec2 to = wall + back * path;
	return vec3(mix(p, to, min(bend, 1.0)), 0.85 * exp(-path * 0.9) * smoothstep(0.0, 0.30, path) * smoothstep(2.0, 1.0, path) * smoothstep(1.0, 0.70, abs(p.x)));`,
	},
	ribbon: {
		name: "Ribbon",
		grid: [130, 330],
		colors: 10,
		spread: 0.19,
		focus: `
	// Light through a long folded sheet, so it falls in bands that run the way the oval leans.
	vec2 q = p * vec2(1.75, 1.0) - vec2(0.35, 0.0);
	float t = uTime * 0.06;
	vec2 slope = slopeOf(vec2(q.x * 0.42 + 0.3 * sin(q.y * 1.3 + t * 2.0), q.y * 1.25), t, 0.80, 0.30) * vec2(0.42, 1.25);
	vec2 to = q - slope * bend * vec2(0.35, 0.85);
	return vec3(to, 1.30 * soft(p, 0.25, 1.0));`,
	},
};

const RAYS = (idea) => `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uGrid, uSize, uCenter, uAim;
uniform float uBox, uTime, uFocus, uSpread, uNarrow; // uNarrow: 1 on a phone, where only the left of the oval shows
flat out vec3 vColor;
out vec2 vFrom;
out float vLight;
${BASICS}
vec3 hash3(vec3 p) {
	p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
	return fract(sin(p) * 43758.5453) * 2.0 - 1.0;
}
float noise(vec3 p) {
	vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	#define AT(o) dot(hash3(i + o), f - o)
	return mix(mix(mix(AT(vec3(0, 0, 0)), AT(vec3(1, 0, 0)), u.x), mix(AT(vec3(0, 1, 0)), AT(vec3(1, 1, 0)), u.x), u.y),
		mix(mix(AT(vec3(0, 0, 1)), AT(vec3(1, 0, 1)), u.x), mix(AT(vec3(0, 1, 1)), AT(vec3(1, 1, 1)), u.x), u.y), u.z);
}
// How a smooth uneven surface tilts here: large folds, and smaller ones on them.
float height(vec2 p, float t, float big, float small) { return big * noise(vec3(p, t + 3.7)) + small * 0.5 * noise(vec3(p * 2.1 + 8.0, t * 1.4 + 1.2)); }
vec2 slopeOf(vec2 p, float t, float big, float small) {
	const float e = 0.01;
	float h = height(p, t, big, small);
	return vec2(height(p + vec2(e, 0), t, big, small) - h, height(p + vec2(0, e), t, big, small) - h) / e;
}
float soft(vec2 p, float from, float to) { return smoothstep(to, from, length(p)); }

vec3 land(vec2 p, float bend) {${idea.focus}
}
// One of the colors, chosen so that all of them together are white.
vec3 colorOf(float x) {
	vec3 c = exp(-pow((x - vec3(0.16, 0.50, 0.84)) / vec3(0.20, 0.17, 0.18), vec3(2.0)));
	c.r += 0.22 * exp(-pow((x - 1.0) / 0.10, 2.0)); // violet has a little red in it
	return c;
}
void main() {
	int row = int(uGrid.x) + 1;
	vec2 p = vec2(gl_VertexID % row, gl_VertexID / row) / uGrid * 2.0 - 1.0;
	p *= 1.06;
	float x = float(gl_InstanceID) / ${idea.colors - 1}.0; // red to violet
	vec3 sum = vec3(0.0);
	for (int i = 0; i < ${idea.colors}; i++) sum += colorOf(float(i) / ${idea.colors - 1}.0);
	vColor = colorOf(x) / sum;
	vec3 at = land(p, uFocus * (1.0 + (x - 0.45) * uSpread));
	vec2 to = at.xy + uAim * (x - 0.45) * uSpread * uFocus; // the pointer looks at it from the side
	vFrom = p;
	vLight = at.z;
	vec2 px = uCenter + uBox * 0.4139 * (LONG * to.x + WIDE * to.y * SLIM);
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
	float squeezed = min(abs(a.x * b.y - a.y * b.x) * uArea, 24.0);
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
uniform sampler2D uSharp, uSoft;
uniform vec2 uSize;
uniform vec4 uWords; // left, bottom, right, top of the sentence
uniform float uDark, uShown;
uniform vec3 uPage, uTint; // as on screen, not linear. uTint: the color light has at this hour
in vec2 vUv;
out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
	vec2 at = vUv * uSize;
	// Quiet behind the words.
	vec2 in_ = smoothstep(uWords.xy - 96.0, uWords.xy - 10.0, at) * smoothstep(uWords.zw + 96.0, uWords.zw + 10.0, at);
	float calm = 1.0 - mix(0.82, 1.0, uDark) * in_.x * in_.y;
	vec3 light = texture(uSharp, vUv).rgb * calm, near = texture(uSoft, vUv).rgb * calm;
	float all = dot(light, vec3(1.0 / 3.0));
	light = mix(vec3(all), light, 0.80); // glass gives softer colors than a screen can
	vec3 split = light - all; // what is left of the colors where they do not all fall together
	split /= 1.0 + 0.75 * length(split);
	vec3 lines = max(light - 0.55 * near - 0.15, 0.0); // only what is folded, and nothing of the even light around it
	lines /= 1.0 + 0.32 * lines;
	lines = mix(vec3(dot(lines, vec3(1.0 / 3.0))), lines, 0.82);

	// By day the page is already as bright as it can be, so a line cannot shine. It shows as it
	// does under a crystal on paper: by the colors that are not there, where they do not all fall
	// together, and by a little shade beside it, where its light was gathered from.
	float most = max(max(light.r, light.g), light.b);
	vec3 gone = max((most - light) / (0.75 + 0.50 * most) - 0.055, 0.0);
	gone *= 0.62 / (0.62 + 0.55 * dot(gone, vec3(0.30, 0.59, 0.11))); // blue is dark by nature, and is held back most
	float missing = clamp(dot(near, vec3(1.0 / 3.0)) - 0.9 * all - 0.26, 0.0, 1.0);
	vec3 day = uPage * (1.0 - 0.66 * gone) * (1.0 - 0.13 * missing);
	day = 1.0 - (1.0 - day) * exp(-max(min(min(lines.r, lines.g), lines.b) - 0.35, 0.0) * 0.9);
	// By night it adds.
	vec3 night = uPage + lines * mix(vec3(0.62), uTint, 0.28) * 1.15 + split * 0.16;
	vec3 c = clamp(mix(day, night, uDark), 0.0, 1.0);
	c += (hash(gl_FragCoord.xy) - 0.5) / 170.0;
	color = vec4(c * uShown, uShown);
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

export const names = Object.entries(IDEAS).map(([key, { name }]) => [key, name]);

export function mountCaustics({ banner, stage, words, idea }) {
	const canvas = document.createElement("canvas");
	canvas.className = "hero-caustics";
	canvas.setAttribute("aria-hidden", "true");
	const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
	if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
	gl.getExtension("EXT_float_blend");
	banner.prepend(canvas);

	const plain = gl.createVertexArray();
	function lattice([across, up]) {
		const index = new Uint32Array(across * up * 6);
		for (let y = 0, n = 0; y < up; y++) for (let x = 0; x < across; x++, n += 6) {
			const a = y * (across + 1) + x;
			index.set([a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1], n);
		}
		const array = gl.createVertexArray();
		gl.bindVertexArray(array);
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
		return { array, count: index.length };
	}
	gl.bindVertexArray(plain);

	const blur = program(gl, QUAD, BLUR), page = program(gl, QUAD, PAGE), rays = {};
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
		now.uDark = ["dawn", "dusk", "evening"].includes(document.documentElement.dataset.timeOfDay) ? 1 : 0;
		return now;
	};
	function measure() {
		const width = canvas.clientWidth, height = canvas.clientHeight;
		if (!width || !height) return;
		const scale = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(width * scale), h = Math.round(height * scale);
		if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
		const wide = stage.offsetWidth, box = wide * (width < 550 ? 1 : LARGER), line = words.getBoundingClientRect(), edge = canvas.getBoundingClientRect();
		size = {
			width, height, scale, box, center: [stage.offsetLeft + wide / 2, height - (stage.offsetTop + wide / 2)],
			words: [line.left - edge.left, edge.bottom - line.bottom, line.right - edge.left, edge.bottom - line.top],
			w: Math.round(width * DETAIL), h: Math.round(height * DETAIL),
		};
		draw(0);
	}
	function draw(elapsed) {
		if (!size) return;
		const next = wanted();
		if (!colors || !moving) colors = next;
		else for (const key of Object.keys(next)) colors[key] = mix(colors[key], next[key], 1 - Math.exp(-elapsed / 0.24));
		aim = mix(aim, to, 1 - Math.exp(-elapsed / 0.35));
		const per = size.w / size.width, focus = ease(since / 3.4);
		const { spread } = IDEAS[idea], key = `${idea}-${step}`;
		if (!rays[key]) {
			const grid = IDEAS[idea].grid.map((n) => Math.round(n * FINE[step])), few = { ...IDEAS[idea], colors: Math.max(7, Math.round(IDEAS[idea].colors * FINE[step])) };
			rays[key] = { ...program(gl, RAYS(few), LAND), mesh: lattice(grid), grid, colors: few.colors };
		}
		const { mesh, grid, colors: many } = rays[key];

		const raw = target("raw", size.w, size.h);
		into(raw);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE);
		put(gl, rays[key], {
			uGrid: grid, uSize: [size.width, size.height], uCenter: size.center, uBox: size.box, uTime: clock, uFocus: focus, uSpread: spread, uAim: aim, uNarrow: size.width < 550 ? 1 : 0,
			uArea: (size.box * 0.4139 * per) ** 2 * 0.708,
		});
		gl.bindVertexArray(mesh.array);
		gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0, many);
		gl.bindVertexArray(plain);
		gl.disable(gl.BLEND);

		const sharp = soften(raw, "sharp", size.w, size.h, 1.2 * per);
		const small = [Math.ceil(size.w / 4), Math.ceil(size.h / 4)], near = soften(sharp, "near", ...small, (size.box * 0.016 * per) / 4);
		into(null);
		gl.clear(gl.COLOR_BUFFER_BIT);
		bind(0, sharp);
		bind(1, near);
		put(gl, page, { ...colors, uSharp: 0, uSoft: 1, uSize: [size.width, size.height], uWords: size.words, uShown: ease((since + 0.4) / 1.6) });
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
		show(next) {
			idea = next;
			since = moving ? 0 : 99; // comes into focus again
			if (!moving) draw(1);
		},
		// for the tests: a given moment, in focus
		at(time) { clock = time; since = 99; aim = to = [0, 0]; draw(0); },
	};
}
