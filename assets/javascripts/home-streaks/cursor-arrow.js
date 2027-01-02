// The arrow of the cursor (cursor.js). It is under tension: it trembles all the time over the surface, also when the mouse is at rest and while the
// surface is torn. White light lies around it, as wide on all sides, and comes apart into its colors at the edge, as through a lens. There is little of it
// until the hand draws the surface open, and then somewhat more.
//
// The arrow is drawn here, and the one of the system is hidden meanwhile, so that all parts of it move together. Its tip stays exactly where the pointer
// is, whatever the rest of it does.
import { clamp, mix, motionOk, towards } from "./cursor-surface.js?v=3";
import { createPrograms } from "./gl.js?v=1";

const ROOM = 64; // px from the pointer to each side of the canvas
// The arrow of a Mac, px: its line, and the fill in that. Windows has the same the other way round, a white arrow with a dark line.
const LINE = [[0.011, 0.407], [0.011, 16.422], [3.327, 13.201], [6.148, 18.473], [9.626, 16.631], [7.058, 11.815], [11.39, 11.815]];
const FILL = [[1, 2.814], [1, 14.002], [3.53, 11.56], [6.431, 17], [8.196, 16.059], [5.421, 10.857], [9.025, 10.857]];
const TIP = [0.011, 0.815]; // the place in it that points
const AXIS = [0.407, 0.9135], LONG = 18; // from the tip to the tail, and how far that is, px
const MIDDLE = [4.4, 9.2]; // of it: around that its colors lie
const MAP = { left: -16, top: -16, wide: 48, high: 52, dots: 4 }; // of how far each place is from its line, and from its fill
const APART = 0.9; // px from the arrow to its light
const RESTS = [3.9, 0.82, 1.1], DRAWN = [6.6, 0.9, 1.25]; // how wide that is, px, how strong, and how long it stays so on its way out: as a rule, and while the hand tears
const TREMBLES = 1.75, TURNS = 0.06, SWELLS = 0.9; // px that its tail is shaken aside, radians around its tip, and px that its light gets wider and narrower
const CALM = 0.3; // how much of all this there is while the pointer is on words, as somebody is reading then
const TIRES = 30; // seconds without a move, and it rests until the next one
const FADES = 0.4, GONE = 0.012; // how fast all of it dies down for good, seconds, and when there is so little left that the pointer of the system looks the same
const isWindows = /win/i.test(navigator.userAgentData?.platform || navigator.platform || "");

const VERTEX = `#version 300 es
out vec2 vPx;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0; vPx = vec2(p.x, -p.y) * ${ROOM}.0; gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uArrow; // px to its line, and to its fill, below 0 inside
uniform float uDots, uWindows;
uniform vec4 uWay; // from the screen to the arrow, as it is turned and stretched now
uniform vec3 uSpread; // px that its light spreads, the same to all sides, or it would look as if the arrow flies somewhere. Then see RESTS
uniform vec3 uRoom;
in vec2 vPx;
out vec4 color;
const vec2 MIDDLE = vec2(${MIDDLE.join(", ")}), ACROSS = vec2(${AXIS[1]}, ${-AXIS[0]});
// Its light is white, and only its edges are colored. From next to the arrow, 0, to where it ends, 1: on one side it goes over cream and peach to a dusty rose, and on the
// other over a little mint and aqua to steel blue.
vec3 three(float s, vec3 a, vec3 b, vec3 c) { return mix(mix(mix(vec3(1.0), a, smoothstep(0.16, 0.40, s)), b, smoothstep(0.34, 0.60, s)), c, smoothstep(0.56, 0.90, s)); }
vec3 warm(float s) { return three(s, vec3(1.0, 0.95, 0.76), vec3(1.0, 0.79, 0.57), vec3(0.94, 0.55, 0.45)); }
vec3 cold(float s) { return three(s, vec3(0.82, 1.0, 0.94), vec3(0.58, 0.87, 1.0), vec3(0.36, 0.58, 0.96)); }
void main() {
	vec2 q = vec2(dot(uWay.xy, vPx), dot(uWay.zw, vPx)), far = texture(uArrow, (q - vec2(${MAP.left}.0, ${MAP.top}.0)) / vec2(${MAP.wide}.0, ${MAP.high}.0)).rg;
	vec2 there = clamp(0.5 - far * uDots, 0.0, 1.0); // how much of the arrow is here, and of its fill
	float whole = there.x, shines = uWindows > 0.5 ? there.y : whole - there.y; // on a Mac its line is white, and in Windows its fill
	vec3 light = vec3(0.0);
	float s = (far.x - ${APART}) / max(uSpread.x, 0.01); // it begins a little apart from the arrow, so that this stays clear
	if (s < 1.0) {
		float side = smoothstep(0.15, 0.85, 0.5 + 0.5 * dot(normalize(q - MIDDLE), ACROSS));
		light = mix(warm(s), cold(s), side) * (1.0 - pow(max(s, 0.0), uSpread.z)) * uSpread.y;
		light *= smoothstep(-0.7, 0.5, far.x - ${APART}) * min(uSpread.x / 1.5, 1.0) * (1.0 - whole);
	}
	vec3 ink = shines + light * (1.0 - shines), cover = max(vec3(whole), light);
	float all = max(cover.r, max(cover.g, cover.b));
	color = vec4(min(ink + (all - cover) * uRoom, vec3(1.0)), all);
}`;

// How far a place is from an outline, px, and below 0 in it.
function distance(outline, x, y) {
	let best = Infinity, inside = false;
	outline.forEach(([ax, ay], i) => {
		const [bx, by] = outline[(i + 1) % outline.length], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
		best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
		if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
	});
	return inside ? -best : best;
}
function makeMap() {
	const { left, top, wide, high, dots } = MAP, map = new Float32Array(wide * high * dots * dots * 2);
	for (let j = 0, k = 0; j < high * dots; j++) for (let i = 0; i < wide * dots; i++) {
		const x = left + (i + 0.5) / dots + TIP[0], y = top + (j + 0.5) / dots + TIP[1];
		map[k++] = distance(LINE, x, y);
		map[k++] = distance(FILL, x, y);
	}
	return map;
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// From the screen to the arrow: turned around its tip, and with its tail drawn aside.
function way(angle, sway) {
	const c = Math.cos(angle), s = Math.sin(angle), [ax, ay] = AXIS;
	const m = [c + (sway[0] * ax) / LONG, -s + (sway[0] * ay) / LONG, s + (sway[1] * ax) / LONG, c + (sway[1] * ay) / LONG], all = m[0] * m[3] - m[1] * m[2];
	return [m[3] / all, -m[1] / all, -m[2] / all, m[0] / all];
}

// room: the color of the surface, "#rrggbb". Gives null when it can't be drawn.
export function createArrow({ panel, canvas, words, room }) {
	const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false });
	if (!gl) return null;
	const { program, use, ready } = createPrograms(gl), drawn = program([VERTEX, FRAGMENT]), tone = rgb(room);
	gl.bindVertexArray(gl.createVertexArray());
	gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
	for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, MAP.wide * MAP.dots, MAP.high * MAP.dots, 0, gl.RG, gl.FLOAT, makeMap());
	Object.assign(canvas.style, { width: `${ROOM * 2}px`, height: `${ROOM * 2}px` });

	let tip = null, seen = null, speed = [0, 0]; // where the pointer is on the screen, where it was for the last picture, and how fast it goes, px/s
	let raf = 0, last = 0, clock = 0, still = 0, shown = false; // still: seconds without a move
	let energy = 0, glows = 0, shakes = 0; // how much of all this there is now, how much more light there is as the hand tears, both 0 to 1, and how far it has just been shaken
	let held = false, pulls = false, boxes = [], faded = null; // whether the hand presses, whether it tears, where the words are on the screen, and what to do when it has died down
	const sway = [{ at: 0, speed: 0 }, { at: 0, speed: 0 }]; // how far its tail hangs behind, px
	// A spring that goes back and forth so many times a second. calm: 1 when it doesn't overshoot.
	function spring(one, goal, often, calm, passed) {
		const stiff = (Math.PI * 2 * often) ** 2, damp = 2 * calm * Math.sqrt(stiff);
		for (let i = 0, n = Math.max(1, Math.ceil(passed / 0.002)), s = passed / n; i < n; i++) { one.speed += ((goal - one.at) * stiff - one.speed * damp) * s; one.at += one.speed * s; }
	}
	const shiver = (k) => Math.sin(clock * 2 * Math.PI * (31 + k * 2.7) + k * 2.1) * 0.55 + Math.sin(clock * 2 * Math.PI * (43.3 - k * 1.9) + k) * 0.35 + (Math.random() - 0.5) * 0.7;

	function step(passed) {
		clock += passed;
		const moved = seen ? [tip[0] - seen[0], tip[1] - seen[1]] : [0, 0], reads = boxes.some((one) => tip[0] > one.left - 4 && tip[0] < one.right + 4 && tip[1] > one.top - 2 && tip[1] < one.bottom + 2);
		seen = [...tip];
		for (const k of [0, 1]) speed[k] = towards(speed[k], moved[k] / Math.max(passed, 0.001), 0.045, passed);
		const fast = Math.hypot(...speed);
		still = fast > 25 ? 0 : still + passed;
		const goal = faded ? 0 : held ? 1 : still > TIRES ? 0 : reads ? CALM : 1;
		energy = towards(energy, goal, faded ? FADES : 0.14, passed);
		glows = towards(glows, pulls ? 1 : 0, pulls ? 0.13 : 0.3, passed);
		const lag = Math.min(0.0075 * energy, 5.5 / Math.max(fast, 1));
		for (const k of [0, 1]) spring(sway[k], -speed[k] * lag, 11, 0.34, passed);
		return shown && (goal > 0 || energy > 0.004 || glows > 0.004 || fast > 1 || sway.some((one) => Math.abs(one.at) > 0.003 || Math.abs(one.speed) > 0.05));
	}
	function draw() {
		const dots = window.devicePixelRatio || 1, size = Math.round(ROOM * 2 * dots), tremble = motionOk ? energy : 0; // nothing trembles when less motion is asked for
		if (canvas.width !== size) Object.assign(canvas, { width: size, height: size });
		canvas.style.transform = `translate3d(${Math.round(tip[0] * dots) / dots - ROOM}px, ${Math.round(tip[1] * dots) / dots - ROOM}px, 0)`;
		shakes = tremble * shiver(2);
		const [wide, strong, stays] = RESTS.map((one, k) => mix(one, DRAWN[k], glows));
		gl.viewport(0, 0, size, size);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		use(drawn, {
			uArrow: 0, uDots: dots, uWindows: isWindows ? 1 : 0, uRoom: tone, uSpread: [Math.max(wide * energy + SWELLS * shakes, 0), strong, stays],
			uWay: way(TURNS * tremble * shiver(0), sway.map(({ at }, k) => at + TREMBLES * tremble * shiver(k + 4))),
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}
	function tick() {
		const now = performance.now(), passed = clamp((now - last) / 1000, 0.001, 0.05);
		last = now;
		const goes = step(passed);
		if (faded && energy < GONE) { raf = 0; return faded(); }
		draw();
		raf = goes ? requestAnimationFrame(tick) : 0;
	}
	function wake() {
		if (!motionOk) { energy = 0.8; glows = pulls ? 1 : 0; draw(); return; } // it stands still, and there is only its light
		if (raf || document.hidden) return;
		last = performance.now() - 1000 / 60;
		raf = requestAnimationFrame(tick);
	}
	const see = (yes) => { canvas.style.visibility = yes ? "visible" : "hidden"; };
	function show(yes) {
		if (shown === yes) return;
		shown = yes;
		see(yes);
		panel.style.cursor = yes ? "none" : "";
		if (!yes) { energy = glows = 0; held = pulls = false; return; }
		seen = null;
		speed = [0, 0];
		boxes = [...panel.querySelectorAll(words.blocks)].map((one) => one.getBoundingClientRect());
	}
	const place = (at) => { const edge = panel.getBoundingClientRect(); return [edge.left + at[0], edge.top + at[1]]; };
	return {
		ready: ready([drawn]),
		move(at) { tip = place(at); show(true); wake(); },
		press(at) { tip = place(at); show(true); held = true; wake(); },
		// Outside of the panel the arrow of the system is there.
		drag([x, y]) { tip = place([x, y]); pulls = true; see(x >= 0 && y >= 0 && x < panel.clientWidth && y < panel.clientHeight); wake(); },
		release() { held = pulls = false; still = 0; see(shown); wake(); },
		leave() { show(false); },
		// It dies down, and then it is done. Until then it goes along with the pointer.
		fade(done) { if (!motionOk || !shown || document.hidden) return done(); held = pulls = false; faded = done; wake(); },
		end() { cancelAnimationFrame(raf); raf = 0; show(false); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
		shakes: () => (raf && shown && !held ? shakes : null), // how far it has just been shaken, about -1 to 1, or nothing while it is at rest
		look: () => ({ shown, energy, glows, shakes, runs: Boolean(raf) }),
	};
}
