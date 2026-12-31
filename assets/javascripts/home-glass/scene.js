// The left panel of the home page: a sheet of glass standing on cloth, in the light of a
// window. One WebGL2 canvas, no library.
//
// Everything on the panel has a cause that is also on the panel. The sun comes
// through a window and follows the time slider. The glass stands in that light and
// can be moved. What falls on the cloth beyond it is what the glass does to the light.
//
// The light is traced, not painted. A fine grid of rays is bent by the glass and
// dropped where each one lands; where rays pile up, the panel is bright. Each color
// bends by a slightly different amount.
//
// This file holds the sun, the window, the cloth, and being picked up. The glass itself is
// the piece it is given, see ripple.js. A piece brings
//   rays       vertex shader, where each ray lands
//   glass      find(at), shadowAt(at), touch(at), glaze(c, at) for the panel's shader
//   trace, paint   the numbers those two need, for this frame
// and how it is sized, moved and lit.

const FPS = 30;
const MAX_DPR = 2;
const FINE = 1.5; // light pixels per css pixel, on every screen
const TURN = 900; // ms, between themes
const SET_DOWN = 1050; // ms after the page opens, the glass is put down
const SWAPS = 800; // ms, for the glass to turn from one drawing to the other

// The panel in the sun, the panel in the shade, and the light through the glass. The light
// has its own color at each time: rose before the sun is up, pink gold as it rises, nearly
// white at midday with the blue of the sky in the shade, amber as it sets, the last
// rose of the sky once it is down, silver at night.
const MOOD = {
	dawn: { lit: "#35505f", shade: "#1d3441", light: [1.3, 0.82, 0.74], power: 0.46, dark: 1 },
	sunrise: { lit: "#fdece0", shade: "#dfc1ae", light: [1.55, 0.96, 0.5], power: 1.2, dark: 0 },
	noon: { lit: "#fcfbf8", shade: "#c5cbcd", light: [1.18, 1.08, 0.92], power: 1.55, dark: 0 },
	sunset: { lit: "#ffdcba", shade: "#d89a70", light: [1.7, 0.8, 0.2], power: 1.15, dark: 0 },
	dusk: { lit: "#543e56", shade: "#2f2437", light: [1.85, 0.86, 0.74], power: 0.6, dark: 1 },
	evening: { lit: "#2f3246", shade: "#191b27", light: [1.02, 1.06, 1.14], power: 0.5, dark: 1 },
};

const BASICS = `
const float TAU = 6.2831853;
float sq(float x) { return x * x; }
float line(float x, float at, float wide) { return exp(-sq((x - at) / wide)); }`;

const RAYS = `#version 300 es
precision highp float;
uniform vec2 uGrid;
uniform vec2 uPanel; // css px, y up from the bottom left
uniform vec2 uGlass, uAim, uPane; // where the glass stands, the way the light travels, the middle of the window's light
uniform float uRound, uTime, uStir, uLift, uHalf; // uRound: the glass's size; uHalf: half the window's width
flat out vec3 vHue;
out vec2 vRay; // css px, where this ray would land with no glass in the way
out float vPass; // how much of it gets through
${BASICS}
vec2 gridAt() {
	int row = int(uGrid.x) + 1;
	return vec2(gl_VertexID % row, gl_VertexID / row) / uGrid;
}
vec4 onPanel(vec2 at) { return vec4(at / uPanel * 2.0 - 1.0, 0.0, 1.0); }
`;

// How many rays land on this pixel: the grid's own area over the area it covers
// here. Constant across a triangle, so no light is made or lost.
const LAND = `#version 300 es
precision highp float;
flat in vec3 vHue;
in vec2 vRay;
in float vPass;
uniform float uScale;
out vec4 color;
void main() {
	vec2 a = dFdx(vRay), b = dFdy(vRay);
	float rays = min(abs(a.x * b.y - a.y * b.x) * uScale * uScale, 16.0) * max(vPass, 0.0);
	color = vec4(vHue * rays, 1.0);
}`;

const QUAD = `#version 300 es
out vec2 vUv;
void main() {
	vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
	vUv = p;
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uFrom;
uniform vec2 uStep;
uniform float uSigma;
in vec2 vUv;
out vec4 color;
void main() {
	vec3 sum = texture(uFrom, vUv).rgb;
	float total = 1.0;
	int reach = int(clamp(ceil(uSigma * 2.5), 1.0, 24.0));
	for (int i = 1; i <= reach; i++) {
		float w = exp(-0.5 * float(i * i) / (uSigma * uSigma));
		sum += (texture(uFrom, vUv + uStep * float(i)).rgb + texture(uFrom, vUv - uStep * float(i)).rgb) * w;
		total += 2.0 * w;
	}
	color = vec4(sum / total, 1.0);
}`;

const panelShader = (glass) => `#version 300 es
precision highp float;
uniform sampler2D uLight, uHalo;
uniform vec2 uPanel, uYear, uGlass, uAim, uPane; // css px; uPane is the middle of the window's light
uniform float uBar; // the window's upright bar, from its middle
uniform float uScale, uText, uRound, uReach, uHalf, uSill; // uText: bottom of the words, uHalf: half the window's width
uniform vec3 uLit, uShade, uTint; // linear light
uniform float uBloom; // how much the light spreads past its own edges
uniform float uPower, uDark, uLift, uEdge; // uEdge: how soft the window falls
out vec4 color;
${BASICS}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec3 toScreen(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

// The cloth where the glass has taken the light away: the color of the shade.
vec3 robbed() { return pow(uShade / uLit, vec3(mix(0.6, 0.45, uDark))); }

// The color of the light that lands. Rose light spread thin over blue cloth only makes
// gray, so after dark a little light shows the cloth's own color, and mostly fades into
// the shadow. Where it gathers it shows its own.
vec3 dye() { return uLit / max(max(uLit.r, uLit.g), uLit.b); }
vec3 landed(float much) {
	float gathers = smoothstep(0.35, 2.6, much);
	return mix(uTint, mix(dye(), uTint, gathers) * mix(0.3, 1.0, gathers), uDark);
}

// How plainly the cloth's threads show.
const float WEAVE = 2.0;
// Plain weave: threads over and under, each a little uneven along its length.
float weave(vec2 at) {
	vec2 t = at / 2.6;
	vec2 id = floor(t), f = fract(t) - 0.5;
	float over = mod(id.x + id.y, 2.0);
	float warp = (1.0 - 3.2 * f.x * f.x) * (0.72 + 0.56 * noise(vec2(id.x * 7.3, at.y * 0.09)));
	float weft = (1.0 - 3.2 * f.y * f.y) * (0.72 + 0.56 * noise(vec2(at.x * 0.09, id.y * 5.1)));
	return mix(warp, weft, over) - 0.72;
}

// Sun through a window with bars. The light lies along the way it travels, and a low
// sun draws it out.
float window_(vec2 at) {
	vec2 from = at - uPane;
	// On a flat surface only what is upright leans, and all by the same amount.
	float along = -from.y / uReach, across = from.x - from.y * uAim.x / uAim.y;
	float soft = min(7.0 * uEdge, uHalf * 0.25);
	float open = smoothstep(uHalf + soft, uHalf - soft, abs(across));
	float bar = smoothstep(6.0 + 3.0 * uEdge, 6.0 - 3.0 * uEdge, abs(across - uBar));
	float sill = smoothstep(6.0 + 3.0 * uEdge, 6.0 - 3.0 * uEdge, abs(along + uSill));
	return open * (1.0 - 0.8 * max(bar, sill));
}

// Set by find(): how much of this pixel is glass, and which spot on the cloth is seen
// here, once the glass has bent the view.
float inGlass = 0.0;
vec2 seen;

// Glass over what is behind it: darker where it turns the view away, bright where it
// catches the sun. At night the edges of a glass are light, not dark.
vec3 gleam(vec3 c, float dark, float shine, float edge) {
	vec3 g = c * (1.0 - clamp(dark, 0.0, 0.8) * mix(1.0, 0.55, uDark));
	shine += uDark * 0.25 * edge;
	vec3 glint = mix(vec3(1.0), uTint, 0.45) * mix(vec3(1.0), dye(), uDark * smoothstep(0.4, 0.1, shine)) * shine * mix(1.0, 0.42, uDark) * (0.4 + 0.6 * min(uPower, 1.0));
	return g + (1.0 - g) * (1.0 - exp(-glint));
}
${glass}
void main() {
	vec2 at = gl_FragCoord.xy / uScale;
	seen = at;
	find(at);

	// ---- the cloth
	float calm = mix(1.0, 0.3, smoothstep(uText - 120.0, uText + 40.0, seen.y));
	float sun = mix(1.0, window_(seen), calm);
	float shadow = shadowAt(seen) * (1.0 - 0.25 * uLift);
	vec3 base = mix(uShade, uLit, sun * (1.0 - shadow));
	// Where the glass touches the cloth.
	base *= 1.0 - 0.42 * (1.0 - uLift) * (1.0 - inGlass) * exp(-max(touch(seen), 0.0) / 5.0);
	float thread = weave(seen) * WEAVE * mix(1.0, 0.5, inGlass);
	base *= 1.0 + 0.1 * thread;

	vec2 uv = seen / uPanel;
	vec3 light = texture(uLight, uv).rgb * 0.72 + texture(uHalo, uv).rgb * uBloom;
	light *= 1.0 - 0.95 * uDark * smoothstep(1.0, 0.3, length((seen - uYear) / vec2(92.0, 58.0)));
	light *= landed(dot(light, vec3(1.0 / 3.0))) * uPower * (1.0 + mix(0.5, 0.2, uDark) * thread) * mix(1.0, 0.6, inGlass);
	vec3 c = base + (1.0 - base) * (1.0 - exp(-light));

	if (inGlass > 0.0) c = mix(c, glaze(c, at), inGlass);
	c = toScreen(c) + (hash(gl_FragCoord.xy) - 0.5) / 160.0;
	color = vec4(c, 1.0);
}`;

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const linear = (value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const rgb = (hex) => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
const mix = (a, b, t) => (Array.isArray(a) ? a.map((value, i) => value + (b[i] - value) * t) : a + (b - a) * t);
const clamp = (value, low, high) => Math.min(Math.max(high, low), Math.max(low, value));
const toward = (ms, elapsed) => 1 - Math.exp(-elapsed / ms);

function program(gl, vertex, fragment) {
	const made = gl.createProgram();
	for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
		const shader = gl.createShader(type);
		gl.shaderSource(shader, text);
		gl.compileShader(shader);
		gl.attachShader(made, shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
	}
	gl.linkProgram(made);
	if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made));
	const at = {};
	for (let i = 0; i < gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS); i++) {
		const { name, type } = gl.getActiveUniform(made, i);
		at[name] = { place: gl.getUniformLocation(made, name), sampler: type === gl.SAMPLER_2D };
	}
	return { made, at };
}

// Uniforms by name. A shader that has no use for one leaves it out.
function put(gl, { at }, values) {
	for (const [name, value] of Object.entries(values)) {
		const it = at[name];
		if (!it) continue;
		if (it.sampler) gl.uniform1i(it.place, value);
		else if (Array.isArray(value)) gl[`uniform${value.length}fv`](it.place, value);
		else gl.uniform1f(it.place, value);
	}
}

// Triangles over a grid of rays. The positions come from the vertex's own number.
function lattice(gl, across, up) {
	const index = new Uint32Array(across * up * 6);
	let n = 0;
	for (let y = 0; y < up; y++) for (let x = 0; x < across; x++) {
		const a = y * (across + 1) + x;
		index.set([a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1], n);
		n += 6;
	}
	const buffer = gl.createBuffer();
	const array = gl.createVertexArray();
	gl.bindVertexArray(array);
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
	gl.bindVertexArray(null);
	return { array, count: index.length };
}

// Draws the panel and keeps it up to date. False where there is no WebGL2.
// signal: ends it, when something else takes its place.
export function mountGlass({ canvas, copy, year, handle, piece, signal }) {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
	if (!gl) return false;
	gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
	const blur = program(gl, QUAD, BLUR);
	const plain = gl.createVertexArray();
	const slider = document.getElementById("day-range");
	const targets = {};
	const parts = {
		rays: program(gl, RAYS + piece.rays, LAND),
		panel: program(gl, QUAD, panelShader(piece.glass)),
		grid: lattice(gl, ...piece.grid),
		map: piece.map(gl),
	};

	let size = null;
	let now = null; // the light on screen, on its way to the theme's
	let clock = 0;
	let last = 0;
	let visible = true;
	let running = false;
	let timer = 0;
	let raf = 0;
	let drawn = "";
	let scrubbed = 0; // until when the light is still catching up with the slider
	// The glass: how far it stands from its place, how far it is lifted, how far through its
	// arrival it is (turn), how much it is still shaking, and which drawing it makes.
	const glass = { x: 0, y: 0, toX: 0, toY: 0, lift: 0, up: false, held: false, turn: 0, stir: 0, over: false, way: 0, swap: 0 };

	const wanted = () => {
		const theme = document.documentElement.dataset.timeOfDay;
		const mood = MOOD[theme] || MOOD.noon;
		const minutes = Number(slider ? slider.value : 720);
		return { ...mood, lit: rgb(mood.lit), shade: rgb(mood.shade), ...piece.sky(minutes) };
	};

	function settle(elapsed) {
		const next = wanted();
		if (!now || !motionOk) {
			now = next;
			Object.assign(glass, { x: glass.toX, y: glass.toY, lift: 0, stir: 0, way: glass.over ? 1 : 0, swap: glass.over ? 1 : 0 });
			return;
		}
		const blend = toward(TURN / 4.2, elapsed);
		for (const key of ["lit", "shade", "light", "power", "dark"]) now[key] = mix(now[key], next[key], blend);
		for (const key of ["lean", "low"]) now[key] = mix(now[key], next[key], toward(140, elapsed));

		const was = [glass.x, glass.y];
		glass.x = mix(glass.x, glass.toX, toward(55, elapsed));
		glass.y = mix(glass.y, glass.toY, toward(55, elapsed));
		const moved = Math.hypot(glass.x - was[0], glass.y - was[1]);
		// It eases away from one drawing and into the other, and can turn back halfway.
		glass.way = clamp(glass.way + ((glass.over ? 1 : -1) * elapsed) / SWAPS, 0, 1);
		glass.swap = glass.way ** 2 * (3 - 2 * glass.way);
		glass.stir = Math.min(1, glass.stir + (moved / size.round) * 0.5) * Math.exp(-elapsed / 620);
		// lifts: how high it is held in the hand, as a share of where it is put down from.
		const high = glass.up ? 1 : glass.held ? piece.lifts : 0;
		glass.lift = mix(glass.lift, high, toward(glass.up || glass.held ? 110 : 210, elapsed));
	}

	function target(name, w, h) {
		const old = targets[name];
		if (old && old.w === w && old.h === h) return old;
		if (old) {
			gl.deleteTexture(old.texture);
			gl.deleteFramebuffer(old.buffer);
		}
		const texture = gl.createTexture();
		bind(0, texture);
		gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
		smooth(gl);
		const buffer = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
		return (targets[name] = { texture, buffer, w, h });
	}

	function into(to) {
		gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.buffer : null);
		gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height);
	}

	function bind(unit, texture) {
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, texture);
	}

	function soften(from, name, w, h, sigma) {
		const half = target(`${name}-half`, w, h);
		const done = target(name, w, h);
		gl.useProgram(blur.made);
		put(gl, blur, { uFrom: 0, uSigma: Math.max(sigma, 0.05) });
		for (const [read, write, x, y] of [[from, half, 1 / w, 0], [half, done, 0, 1 / h]]) {
			bind(0, read.texture);
			put(gl, blur, { uStep: [x, y] });
			into(write);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
		return done;
	}

	// Where everything stands at this moment.
	function place() {
		const { round, home } = size;
		const angle = -now.lean;
		const aim = [Math.sin(angle), -Math.cos(angle)];
		const at = [home[0] + glass.x, home[1] + glass.y];
		return { size, glass, aim, at, home, low: now.low, reach: 1 + piece.stretch * now.low, half: piece.half(size), round };
	}

	function draw() {
		if (!size) return;
		const time = performance.now();
		const elapsed = Math.min(time - last, 100);
		last = time;
		if (motionOk) clock += elapsed / 1000;
		settle(elapsed);

		// The glass is still once it is put down. Then there is nothing to draw.
		const state = [...now.lit, ...now.shade, ...now.light, now.power, now.dark, now.lean, now.low, glass.x / 40, glass.y / 40, glass.turn, glass.lift, glass.stir, glass.swap].map((v) => v.toFixed(3)).join() + size.id;
		if (state === drawn) return;
		drawn = state;

		const at = place();
		const { w, h } = size.light;
		const per = w / size.width;
		const shared = {
			uPanel: [size.width, size.height], uGlass: at.at, uAim: at.aim, uPane: at.home, uRound: size.round,
			uHalf: at.half, uTime: clock, uStir: glass.stir, uLift: glass.lift, uMap: 2,
		};
		bind(2, parts.map);

		const raw = target("raw", w, h);
		into(raw);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE);
		gl.useProgram(parts.rays.made);
		gl.bindVertexArray(parts.grid.array);
		put(gl, parts.rays, { ...shared, uGrid: piece.grid, uScale: per, ...piece.trace(at) });
		gl.drawElementsInstanced(gl.TRIANGLES, parts.grid.count, gl.UNSIGNED_INT, 0, piece.copies);
		gl.disable(gl.BLEND);
		gl.bindVertexArray(plain);

		// Lifted, the glass is too far from the cloth to focus. It is never softer than in the hand.
		const lost = piece.blur * size.round * Math.min(glass.lift / piece.lifts, 1);
		const light = soften(raw, "light", w, h, (0.85 + lost) * per);
		const halo = soften(light, "halo", Math.ceil(w / 5), Math.ceil(h / 5), (22 * per) / 5);

		gl.useProgram(parts.panel.made);
		bind(0, light.texture);
		bind(1, halo.texture);
		put(gl, parts.panel, {
			...shared, uLight: 0, uHalo: 1, uYear: size.year, uScale: size.scale, uText: size.text, uReach: at.reach,
			uLit: now.lit, uShade: now.shade, uTint: now.light, uDark: now.dark, uPower: now.power * piece.power * mix(1, piece.night, now.dark),
			...piece.paint(at),
		});
		into(null);
		gl.drawArrays(gl.TRIANGLES, 0, 3);

		const { box } = size;
		handle.style.transform = `translate(${at.at[0] - box.side}px, ${size.height - at.at[1] - box.up}px)`;
	}

	// The timer sets the pace, so the page sleeps between draws. In the hand, or while
	// the time is being changed, it keeps up with the screen.
	function tick() {
		draw();
		if (glass.held || glass.lift > 0.02 || glass.way !== (glass.over ? 1 : 0) || performance.now() < scrubbed) {
			raf = requestAnimationFrame(tick);
			return;
		}
		timer = window.setTimeout(() => {
			raf = requestAnimationFrame(tick);
		}, 1000 / FPS - 8);
	}

	function setRunning(again = false) {
		const run = motionOk && visible && !document.hidden;
		if (run === running && !again) return;
		running = run;
		window.clearTimeout(timer);
		cancelAnimationFrame(raf);
		if (!again) last = performance.now();
		if (run) raf = requestAnimationFrame(tick);
	}

	function measure() {
		const scale = Math.min(window.devicePixelRatio || 1, MAX_DPR);
		const width = canvas.clientWidth;
		const height = canvas.clientHeight;
		if (!width || !height) return;
		const w = Math.round(width * scale);
		const h = Math.round(height * scale);
		if (canvas.width !== w || canvas.height !== h) {
			canvas.width = w;
			canvas.height = h;
		}
		const frame_ = canvas.getBoundingClientRect();
		const mark = year.getBoundingClientRect();
		const text = height - (copy.offsetTop + copy.offsetHeight);
		const round = piece.round(width, text);
		size = {
			id: (size?.id || 0) + 1, width, height, scale, text, round,
			home: piece.home(width, text, round),
			box: piece.box(round),
			year: [(mark.left + mark.right) / 2 - frame_.left, frame_.bottom - (mark.top + mark.bottom) / 2],
			light: { w: Math.round(width * FINE), h: Math.round(height * FINE) },
		};
		const { box } = size;
		handle.style.width = `${box.side * 2}px`;
		handle.style.height = `${box.up + box.down}px`;
		handle.style.borderRadius = `${box.corner}px`;
		move(glass.toX, glass.toY);
		draw();
	}

	// The glass can go anywhere its light still falls on the open part of the panel.
	function move(x, y) {
		const [left, right, low, high] = piece.room(size);
		glass.toX = clamp(x, left - size.home[0], right - size.home[0]);
		glass.toY = clamp(y, low - size.home[1], high - size.home[1]);
	}

	function repaint() {
		if (!running) draw();
	}

	let grip = null;
	handle.addEventListener("pointerdown", (event) => {
		if (event.button) return;
		handle.setPointerCapture(event.pointerId);
		grip = { x: event.clientX, y: event.clientY, toX: glass.toX, toY: glass.toY };
		glass.held = true;
		setRunning(true);
	});
	handle.addEventListener("pointermove", (event) => {
		if (!grip) return;
		move(grip.toX + event.clientX - grip.x, grip.toY + grip.y - event.clientY);
		repaint();
	});
	const drop = () => {
		if (!grip) return;
		grip = null;
		glass.held = false;
		repaint();
	};
	for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) handle.addEventListener(type, drop);

	// Glass with two drawings shows the second while it, or what it draws, is pointed at.
	// With a finger, a tap on either turns it over and another turns it back. From the
	// keyboard, it turns while it is chosen.
	let leaving = 0;
	function point(over) {
		window.clearTimeout(leaving);
		if (over === glass.over) return;
		leaving = window.setTimeout(() => {
			glass.over = over;
			if (running) setRunning(true);
			else draw();
		}, over ? 40 : 160);
	}
	const panel = handle.parentElement;
	const pointedAt = (event) => {
		if (event.target === handle) return true;
		const frame_ = canvas.getBoundingClientRect();
		return Boolean(now) && piece.reads([event.clientX - frame_.left, frame_.bottom - event.clientY], place());
	};
	panel.addEventListener("pointermove", (event) => {
		if (event.pointerType === "mouse") point(glass.held || pointedAt(event));
	}, { signal });
	panel.addEventListener("pointerleave", (event) => {
		if (event.pointerType === "mouse" && !glass.held) point(false);
	}, { signal });

	// A finger that moves is dragging the glass or scrolling the page, and not tapping.
	let tap = null;
	panel.addEventListener("pointerdown", (event) => {
		const { pointerType, pointerId, clientX, clientY } = event;
		tap = pointerType !== "mouse" && event.isPrimary && pointedAt(event) ? { pointerId, clientX, clientY } : null;
	}, { signal });
	panel.addEventListener("pointerup", (event) => {
		if (tap?.pointerId === event.pointerId && Math.hypot(event.clientX - tap.clientX, event.clientY - tap.clientY) <= 10) point(!glass.over);
		tap = null;
	}, { signal });
	panel.addEventListener("pointercancel", () => {
		tap = null;
	}, { signal });

	let chosen = false; // from the keyboard
	handle.addEventListener("focus", () => {
		chosen = handle.matches(":focus-visible");
		if (chosen) point(true);
	});
	handle.addEventListener("blur", () => {
		if (chosen) point(false);
		chosen = false;
	});

	const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
	handle.addEventListener("keydown", (event) => {
		const step = STEPS[event.key];
		if (!step && event.key !== "Home") return;
		event.preventDefault();
		const far = event.shiftKey ? 40 : 12;
		if (step) move(glass.toX + step[0] * far, glass.toY + step[1] * far);
		else move(0, 0);
		repaint();
	});
	slider?.addEventListener("input", () => {
		scrubbed = performance.now() + 900;
	}, { signal });

	// It arrives in the air and is put down, and the light comes into focus.
	gl.bindVertexArray(plain);
	last = performance.now();
	if (motionOk) {
		glass.lift = 1;
		glass.up = true;
		window.setTimeout(() => {
			glass.up = false;
			glass.stir = Math.max(glass.stir, 0.3);
		}, SET_DOWN);
	}
	measure();
	setRunning(true);
	const resized = new ResizeObserver(measure);
	resized.observe(canvas);
	resized.observe(copy);
	const inView = new IntersectionObserver((entries) => {
		visible = entries[entries.length - 1].isIntersecting;
		setRunning();
	});
	inView.observe(canvas);
	document.addEventListener("visibilitychange", () => setRunning(), { signal });
	window.addEventListener("oval-day-theme", repaint, { signal });
	signal?.addEventListener("abort", () => {
		running = false;
		for (const one of [timer, leaving]) window.clearTimeout(one);
		cancelAnimationFrame(raf);
		for (const one of [resized, inView]) one.disconnect();
	});

	return true;
}

export function smooth(gl) {
	for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
		gl.texParameteri(gl.TEXTURE_2D, key, value);
	}
}
