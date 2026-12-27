// Drafts: the glow on the home page as light that has come through glass.
//
// Light bent by glass piles up where the surface folds it, in thin bright lines called
// caustics. Glass bends violet more than red, so the lines come apart into color. Here that is
// done the way it happens. A sheet of rays in eight colors or more is sent through a surface, and lands
// as a mesh of triangles. How bright a triangle is follows from how much it was squeezed.
//
// Each idea is another surface. What they share is the glow, the way it comes into focus, the
// colors of the hour, and that everything is quieter behind the sentence.


const BASICS = `
const float TAU = 6.2831853;
const vec2 LONG = vec2(0.70710678, 0.70710678), WIDE = vec2(0.70710678, -0.70710678); // the axes of the glow
const float SLIM = 0.708; // how wide it is for its length
`;

// p: a place on the glow, 1 is the end of its long axis. Returns where a ray from there lands,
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
		grid: [90, 400],
		colors: 12,
		spread: 0.19,
		focus: `
	// Light through a long folded sheet, so it falls in bands that run the way the glow leans.
	vec2 q = p * vec2(1.75, 1.0) - vec2(0.35, 0.0);
	float t = uTime * 0.06;
	vec2 slope = slopeOf(vec2(q.x * 0.42 + 0.3 * sin(q.y * 1.3 + t * 2.0), q.y * 1.25), t, 0.80, 0.30) * vec2(0.42, 1.25);
	vec2 to = q - slope * bend * vec2(0.35, 0.85);
	return vec3(to, 0.85 * soft(p, 0.25, 1.0));`,
	},
};

const RAYS = (idea) => `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uGrid, uSize, uCenter, uAim;
uniform float uBox, uTime, uFocus, uSpread, uNarrow; // uNarrow: 1 on a phone, where only the left of the glow shows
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
uniform vec2 uSize, uCenter;
uniform vec4 uWords; // left, bottom, right, top of the sentence
uniform float uBox, uDark, uShown, uScale, uFocus;
uniform vec3 uPage, uPaper, uPaperB, uWarmth, uHighlight; // as on screen, not linear
in vec2 vUv;
out vec4 color;
${BASICS}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
	vec2 at = vUv * uSize, from = (at - uCenter) / uBox;
	// The glow as it always was: its oval, blurred, with the same four colors in the same places.
	vec2 q = vec2(dot(from, LONG) / 0.4139, dot(from, WIDE) / 0.2932);
	float oval = smoothstep(1.16, 0.70, length(q));
	vec2 s = from * vec2(1, -1) + 0.5;
	vec3 glow = uPaper;
	glow = mix(glow, uHighlight, max(1.0 - length((s - vec2(0.23, 0.48)) / vec2(0.479, 0.323)), 0.0));
	glow = mix(glow, uWarmth, max(1.0 - length((s - vec2(0.68, 0.64)) / vec2(0.540, 0.507)), 0.0));
	glow = mix(glow, uPaperB, max(1.0 - length((s - vec2(0.81, 0.19)) / vec2(0.596, 0.596)), 0.0));

	vec3 light = texture(uSharp, vUv).rgb, haze = texture(uSoft, vUv).rgb;
	// Quieter behind the words.
	vec2 in_ = smoothstep(uWords.xy - 96.0, uWords.xy - 10.0, at) * smoothstep(uWords.zw + 96.0, uWords.zw + 10.0, at);
	float words = in_.x * in_.y, calm = 1.0 - mix(0.86, 1.0, uDark) * words;
	float even = dot(haze, vec3(1.0 / 3.0));
	vec3 lines = light - haze, split = light - dot(light, vec3(1.0 / 3.0)); // what is folded, and what is colored
	lines = calm * lines / (1.0 + 0.30 * abs(lines));
	split = calm * split / (1.0 + 0.85 * length(split)); // never neon
	float much = clamp(oval + (1.0 - oval) * (1.0 - exp(-even * 0.9)), 0.0, 1.0);

	// By day light on a pale page can only show as less color in the glow, down to white, and as
	// the colors at its edges. By night it simply adds.
	vec3 day = mix(uPage, glow, much);
	day = mix(day, day * mix(vec3(1.0), glow, 0.35), clamp(-lines * 1.1, 0.0, 1.0) * much);
	day = 1.0 - (1.0 - day) * exp(-max(lines, 0.0) * 1.35);
	day += split * 0.34 * (0.45 + 0.55 * much);
	vec3 bright = max(light - 0.6 * haze, 0.0) * calm;
	bright /= 1.0 + 0.35 * bright;
	vec3 night = mix(uPage, glow, much * (0.92 - 0.16 * words)) + bright * (0.34 * glow + mix(0.34, 0.15, much)) + split * 0.22 * much;
	vec3 c = clamp(mix(day, night, uDark), 0.0, 1.0);
	float shown = clamp(max(much, max(max(abs(split.r), abs(split.g)), abs(split.b)) * 2.2 + max(max(bright.r, bright.g), bright.b) * mix(1.5, 3.0, uDark)), 0.0, 1.0) * uShown;
	c += (hash(gl_FragCoord.xy) - 0.5) / 170.0;
	color = vec4(c * shown, shown);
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

export function mountCaustics({ banner, stage, words, onReady }) {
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

	let size = null, idea = "lens", colors = null, clock = motionOk ? 0 : 9, since = !motionOk ? 99 : document.documentElement.classList.contains("oval-landing") ? -3.2 : -0.4, last = performance.now();
	let aim = [0, 0], to = [0, 0], visible = true, raf = 0;

	const wanted = () => {
		const root = document.documentElement, c = { ...window.__ovalDayTheme, page: root.style.getPropertyValue("--day-page").trim() }, now = {};
		for (const [key, name] of [["uPage", "page"], ["uPaper", "paper"], ["uPaperB", "paperB"], ["uWarmth", "warmth"], ["uHighlight", "highlight"]]) now[key] = rgb(c[name] || "#fcfcfc");
		now.uDark = ["dawn", "dusk", "evening"].includes(document.documentElement.dataset.timeOfDay) ? 1 : 0;
		return now;
	};
	function measure() {
		const width = canvas.clientWidth, height = canvas.clientHeight;
		if (!width || !height) return;
		const scale = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(width * scale), h = Math.round(height * scale);
		if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
		const box = stage.offsetWidth, line = words.getBoundingClientRect(), edge = canvas.getBoundingClientRect();
		size = {
			width, height, scale, box, center: [stage.offsetLeft + box / 2, height - (stage.offsetTop + box / 2)],
			words: [line.left - edge.left, edge.bottom - line.bottom, line.right - edge.left, edge.bottom - line.top],
			w: Math.round(width * Math.min(scale, 1.5)), h: Math.round(height * Math.min(scale, 1.5)),
		};
		draw(0);
	}
	function draw(elapsed) {
		if (!size) return;
		const next = wanted();
		if (!colors || !motionOk) colors = next;
		else for (const key of Object.keys(next)) colors[key] = mix(colors[key], next[key], 1 - Math.exp(-elapsed / 0.24));
		aim = mix(aim, to, 1 - Math.exp(-elapsed / 0.35));
		const per = size.w / size.width, focus = ease(since / 3.4);
		const { grid, spread } = IDEAS[idea];
		rays[idea] ||= { ...program(gl, RAYS(IDEAS[idea]), LAND), mesh: lattice(grid) };

		const raw = target("raw", size.w, size.h);
		into(raw);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE);
		put(gl, rays[idea], {
			uGrid: grid, uSize: [size.width, size.height], uCenter: size.center, uBox: size.box, uTime: clock, uFocus: focus, uSpread: spread, uAim: aim, uNarrow: size.width < 550 ? 1 : 0,
			uArea: (size.box * 0.4139 * per) ** 2 * 0.708,
		});
		gl.bindVertexArray(rays[idea].mesh.array);
		gl.drawElementsInstanced(gl.TRIANGLES, rays[idea].mesh.count, gl.UNSIGNED_INT, 0, IDEAS[idea].colors);
		gl.bindVertexArray(plain);
		gl.disable(gl.BLEND);

		const sharp = soften(raw, "sharp", size.w, size.h, 1.2 * per);
		const small = [Math.ceil(size.w / 6), Math.ceil(size.h / 6)], hazy = soften(sharp, "hazy", ...small, (size.box * 0.055 * per) / 6);
		into(null);
		gl.clear(gl.COLOR_BUFFER_BIT);
		bind(0, sharp);
		bind(1, hazy);
		put(gl, page, { ...colors, uSharp: 0, uSoft: 1, uSize: [size.width, size.height], uCenter: size.center, uWords: size.words, uBox: size.box, uShown: ease((since + 0.4) / 1.2), uScale: size.scale, uFocus: focus });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		onReady?.();
		onReady = null;
	}
	function tick() {
		const now = performance.now(), elapsed = Math.min((now - last) / 1000, 0.1);
		last = now;
		clock += elapsed;
		since += elapsed;
		draw(elapsed);
		raf = requestAnimationFrame(tick);
	}
	function run() {
		cancelAnimationFrame(raf);
		last = performance.now();
		if (motionOk && visible && !document.hidden) raf = requestAnimationFrame(tick);
		else draw(1);
	}
	new ResizeObserver(measure).observe(canvas);
	new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(canvas);
	document.addEventListener("visibilitychange", run);
	window.addEventListener("oval-day-theme", () => { if (!motionOk) draw(1); });
	window.addEventListener("pointermove", (event) => {
		if (event.pointerType === "mouse") to = [(event.clientX / innerWidth - 0.5) * 1.6, (0.5 - event.clientY / innerHeight) * 1.6];
	});
	measure();
	run();
	return {
		show(next) {
			idea = next;
			since = motionOk ? 0 : 99; // comes into focus again
			if (!motionOk) draw(1);
		},
		// for the tests: a given moment, in focus
		at(time) { clock = time; since = 99; aim = to = [0, 0]; draw(0); },
	};
}
