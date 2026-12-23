// The sky of the split intro panel. Three soft lights in the day theme's colors,
// drawn as characters: dense at the top edge, thinning to dots and then clear
// air behind the text, then gathering again as haze over the sea. The court
// (home-split-ascii.js) stands in front of it with its own sky cut out. Both use
// the same 5×7 characters on the same grid, counted from the bottom left corner.
//
// Kept cheap on purpose: one fragment pass on one canvas, drawn only in the two
// bands that have any sky in them, no library, and no CSS blur or mask over a
// live canvas. The light drifts slowly, so it draws FPS times a second instead
// of every frame, and only while it is on screen. The CSS glow in
// .home-split__disc shows until the first draw, and stays if WebGL2 is missing.
import { G, RAMP, CELL_W, CELL_H } from "./living-ascii/font5x7.js?v=6";
import { LIGHT, horizonIn, rgb } from "./living-ascii/scene.js?v=6";

const FPS = 15;
const MAX_DPR = 1.7; // same as the court, so the characters match in size
const GLOW = 200; // css px the glow reaches down from the top edge
const HAZE = 230; // css px the haze reaches up from the horizon, if there is room
const ARRIVE = 900; // ms, same as home-split-ascii-reveal in _home-v2.scss
const NOON = { paper: "#e6f5ef", warmth: "#ffa861", highlight: "#ffdb4d" };

const page = document.querySelector("body.home-split");
const canvas = document.getElementById("home-split-shader");
const copy = document.querySelector(".home-split__copy");
const foot = document.querySelector(".home-split__foot");
const court = document.querySelector(".home-split__ascii");
const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const VERTEX = `#version 300 es
void main() {
	vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;      // canvas pixels
uniform float uGlow;    // how far the glow reaches down, canvas pixels
uniform float uHorizon; // the sea's horizon above the canvas bottom, canvas pixels
uniform float uReach;   // how far the haze reaches up from it, canvas pixels
uniform float uTime, uDark, uHaze;
uniform vec3 uPaper, uWarmth, uHighlight;
uniform uvec2 uGlyphs[${RAMP.length}]; // one bit per pixel, top row first
out vec4 color;
const ivec2 CELL = ivec2(${CELL_W}, ${CELL_H});

void main() {
	ivec2 px = ivec2(gl_FragCoord.xy);
	ivec2 cell = px / CELL;
	vec2 at = (vec2(cell) + 0.5) * vec2(CELL);
	float x = at.x / uRes.x, down = (uRes.y - at.y) / uGlow, up = (at.y - uHorizon) / uReach;
	color = vec4(0.0);

	// Glow: full at the top edge, half by a third of the way, then gone.
	float glowing = down < 0.36 ? mix(1.0, 0.5, down / 0.36) : mix(0.5, 0.0, min((down - 0.36) / 0.5, 1.0));
	// Quieter in the top right corner, where the clock needs the contrast.
	glowing *= 1.0 - 0.55 * smoothstep(0.58, 0.82, x) * (1.0 - smoothstep(0.22, 0.5, down));

	// Haze: the same fade upside down, from the horizon up. It runs a little way
	// behind the court so nothing shows through at the waterline.
	float haze = up < -0.1 ? 0.0 : uHaze * pow(clamp(1.0 - up, 0.0, 1.0), 1.7);

	float fade = max(glowing, haze);
	if (fade <= 0.0) return;

	// A square a little wider than the panel, centered near its top edge, with
	// a slow swell running through it. The haze mirrors it, so each color sits
	// over the sea on the side it glows from.
	float depth = haze > glowing ? max(up, 0.0) * uReach : uRes.y - at.y;
	vec2 q = vec2(x - 0.5, depth / uRes.x - 0.11) / 1.1 + 0.5;
	float swell = sin(dot(q, vec2(5.2, 6.6)) - uTime * 0.38 + 1.4 * sin(q.x * 4.1 + uTime * 0.21));
	vec2 r = q + vec2(-0.79, 0.61) * swell * 0.05;

	// Three lights, blended by distance.
	vec3 d = vec3(distance(r, vec2(0.6, 0.86)), distance(r, vec2(0.62, 0.5)), distance(r, vec2(0.24, 0.44)));
	vec3 w = 1.0 / pow(d * d + 0.014, vec3(1.4));
	vec3 glow = (uPaper * w.x + uWarmth * w.y + uHighlight * w.z) / (w.x + w.y + w.z);

	// Which character: the light's strength, moved by the swell. The scatter
	// keeps the steps from lining up as bands.
	float scatter = fract(52.9829189 * fract(dot(vec2(cell), vec2(0.06711056, 0.00583715)))) - 0.5;
	float strength = fade * (0.86 + 0.2 * swell);
	int glyph = clamp(int(strength * ${RAMP.length - 1}.0 + 0.5 + scatter * 1.1), 0, ${RAMP.length - 1});
	ivec2 in_ = px - cell * CELL;
	int bit = (CELL.y - 1 - in_.y) * CELL.x + in_.x;
	uvec2 rows = uGlyphs[glyph];
	float ink = float(((bit < 32 ? rows.x >> bit : rows.y >> (bit - 32)) & 1u));

	// Light pages take deeper characters, dark pages take brighter ones.
	vec3 stroke = mix(pow(glow, vec3(1.55)), min(glow * 1.3 + 0.03, 1.0), uDark);
	float a = mix(fade * 0.55, min(fade * 0.95 + 0.1, 1.0), ink);
	color = vec4(mix(glow, stroke, ink) * a, a);
}`;

// Each glyph's 35 pixels as two 32-bit words.
function packGlyphs() {
	const words = new Uint32Array(RAMP.length * 2);
	[...RAMP].forEach((char, g) => {
		[...G[char].join("")].forEach((dot, bit) => {
			if (dot === "#") words[g * 2 + (bit >> 5)] |= 1 << (bit & 31);
		});
	});
	return words;
}

function createProgram(gl) {
	const program = gl.createProgram();
	for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
		const shader = gl.createShader(type);
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		throw new Error(gl.getProgramInfoLog(program) || "glow shader did not link");
	}
	return program;
}

function mount(gl) {
	const program = createProgram(gl);
	gl.useProgram(program);
	const at = (name) => gl.getUniformLocation(program, name);
	const uniform = {
		res: at("uRes"),
		glow: at("uGlow"),
		horizon: at("uHorizon"),
		reach: at("uReach"),
		time: at("uTime"),
		dark: at("uDark"),
		haze: at("uHaze"),
	};
	const lights = { paper: at("uPaper"), warmth: at("uWarmth"), highlight: at("uHighlight") };
	gl.uniform2uiv(at("uGlyphs"), packGlyphs());

	let visible = true;
	let running = false;
	let timer = 0;
	let raf = 0;
	let bands = []; // [bottom, height] in canvas pixels
	let haze = 0;
	let arriving = 0; // when the court started to show, 0 until then

	// The haze only makes sense with the sea under it. It waits for the court,
	// which takes a moment to load, and fades in with it as one image.
	function arrived() {
		if (!arriving) return 0;
		if (!motionOk) return 1;
		const left = 1 - Math.min(1, (performance.now() - arriving) / ARRIVE);
		return 1 - left * left * left;
	}

	function draw() {
		gl.uniform1f(uniform.time, motionOk ? performance.now() / 1000 : 0);
		gl.uniform1f(uniform.haze, haze * arrived());
		for (const [bottom, height] of bands) {
			gl.scissor(0, bottom, canvas.width, height);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
	}

	// The timer sets the pace, so the page sleeps between draws. Only the fade in
	// needs every frame.
	function tick() {
		draw();
		if (arriving && arrived() < 1) {
			raf = requestAnimationFrame(tick);
			return;
		}
		timer = window.setTimeout(() => {
			raf = requestAnimationFrame(tick);
		}, 1000 / FPS - 8);
	}

	function setRunning() {
		const run = motionOk && visible && !document.hidden;
		if (run === running) return;
		running = run;
		window.clearTimeout(timer);
		cancelAnimationFrame(raf);
		if (run) raf = requestAnimationFrame(tick);
	}

	function arrive() {
		if (arriving || !(court.classList.contains("is-revealing") || court.classList.contains("is-revealed"))) return;
		arriving = performance.now();
		if (!running) {
			draw();
			return;
		}
		window.clearTimeout(timer);
		cancelAnimationFrame(raf);
		raf = requestAnimationFrame(tick);
	}

	function applyColors() {
		const colors = { ...NOON, ...window.__ovalDayTheme };
		for (const key of Object.keys(lights)) gl.uniform3fv(lights[key], rgb(colors[key]));
		const root = document.documentElement;
		gl.uniform1f(uniform.dark, root.style.colorScheme === "dark" ? 1 : 0);
		haze = (LIGHT[root.dataset.timeOfDay] || LIGHT.noon).haze;
		draw();
	}

	// Layout offsets, not client rects: the enter animation moves the boxes.
	function applySize() {
		const scale = Math.min(window.devicePixelRatio || 1, MAX_DPR);
		const width = Math.max(1, Math.round(canvas.clientWidth * scale));
		const height = Math.max(1, Math.round(canvas.clientHeight * scale));
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
			gl.viewport(0, 0, width, height);
		}
		const above = horizonIn(foot.offsetWidth / foot.offsetHeight) * foot.offsetHeight;
		const horizon = above * scale;
		// Stop short of the text above.
		const room = foot.offsetTop + foot.offsetHeight - above - (copy.offsetTop + copy.offsetHeight);
		const reach = Math.min(HAZE, Math.max(room, 60)) * scale;
		const glow = GLOW * scale;
		gl.uniform2f(uniform.res, width, height);
		gl.uniform1f(uniform.glow, glow);
		gl.uniform1f(uniform.horizon, horizon);
		gl.uniform1f(uniform.reach, reach);
		const low = Math.max(0, Math.floor(horizon - reach * 0.1) - CELL_H);
		const lowTop = Math.ceil(horizon + reach) + CELL_H;
		const high = Math.floor(height - glow);
		bands = lowTop >= high ? [[low, height - low]] : [[low, lowTop - low], [high, height - high]];
		draw();
	}

	gl.enable(gl.SCISSOR_TEST);
	applySize();
	applyColors();
	page.classList.add("is-shader");

	const resized = new ResizeObserver(applySize);
	for (const box of [canvas, copy, foot]) resized.observe(box);
	new IntersectionObserver((entries) => {
		visible = entries[entries.length - 1].isIntersecting;
		setRunning();
	}).observe(canvas);
	new MutationObserver(arrive).observe(court, { attributes: true, attributeFilter: ["class"] });
	document.addEventListener("visibilitychange", setRunning);
	window.addEventListener("oval-day-theme", applyColors);
	canvas.addEventListener("webglcontextlost", () => {
		visible = false;
		setRunning();
		page.classList.remove("is-shader");
	});
	setRunning();
	arrive();
}

if (page && canvas && copy && foot && court) {
	const gl = canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false });
	if (gl) {
		try {
			mount(gl);
		} catch (error) {
			console.warn("Split glow shader unavailable.", error);
		}
	}
}
