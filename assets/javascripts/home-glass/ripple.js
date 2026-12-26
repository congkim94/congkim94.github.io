// A sheet of rippled glass with a window behind it, and the words in its light.
//
// You know rippled glass by what it does to straight lines, so the shadows of the window's
// bars pass behind the sheet and come through it bent.
//
// The ripples look like chance, but they are the one smooth surface that sends the sun to a
// drawing: every ray keeps its order, and at the right distance they pile up into it. Hold
// the sheet up and they overshoot. There are two drawings, in shapes/, made by
// scripts/glass-shapes. The glass itself
// flows from the one to the other when it is pointed at, and the light goes with it.
//
// Set down, it throws loose threads of light, and they draw together into writing.

import { smooth } from "./scene.js?v=4";
import { lightAt, today } from "./sun.js?v=1";

// Half its width, its height as drawn, its thickness seen from above, and how far down the
// cloth its light reaches, all in units of its size.
const WIDE = 1.72, TALL = 1.02, DEEP = 0.055, LONG = 1.84;
const RIM = 0.05; // how wide the polished edge round its face is
const ACROSS = 0.68; // the share of the panel's width it takes up
const SUNLIT = 0.82; // and the share the sun takes up, so the shade shows on both sides of it
const LOOSE = 2.5, SHARP = 1.14; // how far past its sharpest the light falls, when set down and at rest
const RAD = Math.PI / 180;
const LEAN = 13; // degrees, the most the light leans
const STRETCH = 0.2;
const REACH = TALL + DEEP + LONG * (1 + STRETCH); // from its top edge to the end of its light, at the longest
// The sheet stands on the cloth and the window is farther off, so the edges of the sheet's
// shadow fall sharper than the shadows of the window's bars.
const EDGE = 1.3; // how soft the window falls
const BARRED = 0.68; // how much its bars dim the words. A real bar would take 0.8, the same as beside the sheet
const SPARE = 32, SPARE_PHONE = 68; // css px, the least that is left over above it and below its light
const LOWER = 0.58; // of the room left over, the share that goes above it
// The real surface is shallow, since its light has far to go. The ripples are drawn this much
// deeper than they are, or they would hardly show, and this much finer than the sheet would
// make them.
const DEPTH = 2.8;
const FINE = 1.3;
const SHOWS = 0.16; // how plainly the words can be made out in the glass
// By day the words are already as bright as the cloth can be. To stand out more they need less
// light around them: THIN dims the loose threads, and DEEPER darkens the shadow.
const THIN = 0.6, DEEPER = 0.25;
const num = (value) => value.toFixed(3);

const rays = `
const vec3 SPECTRUM[5] = vec3[5](vec3(0.5, 0.0, 0.0), vec3(0.38, 0.28, 0.0), vec3(0.12, 0.44, 0.08), vec3(0.0, 0.28, 0.4), vec3(0.0, 0.0, 0.52));
uniform sampler2D uMap; // how far each spot on the sheet throws its ray, in sheet heights: xy for one drawing, zw for the other
uniform float uWide, uLong, uBend, uSwap;
uniform float uBar, uSill, uReach, uEdge; // the window's bars, where the panel's shader has them
uniform float uBarred; // uBarred: how much of the sun they keep from the glass
void main() {
	vHue = SPECTRUM[gl_InstanceID];
	float hue = float(gl_InstanceID) * 0.5 - 1.0; // -1 red to 1 violet
	vec2 g = gridAt(); // across the sheet, and up it from the cloth
	vec4 both = textureLod(uMap, g, 0.0);
	vec2 bend = mix(both.xy, both.zw, uSwap);

	// The farther the sheet is from the cloth, the farther each ray goes past its place.
	float shake = uStir * 0.16 * sin(uTime * 13.0 + g.x * 2.0);
	float far = uBend * (1.0 + 0.95 * uLift + shake) * (1.0 + 0.045 * hue);
	vec2 lands = vec2(g.x * 2.0 - 1.0, g.y + 0.42 * uLift) + bend * far;
	vec2 at = uGlass + vec2(lands.x * uWide, 0.0) + uAim * lands.y * uLong;
	gl_Position = onPanel(at);
	vRay = vec2(g.x * 2.0 * uWide, g.y * uLong);

	// Only the part of the sheet that stands in the sun has light to bend.
	vec2 from = uGlass + vec2((g.x * 2.0 - 1.0) * uWide, 0.0) - uPane;
	vPass = 0.94 * smoothstep(uHalf + 7.0, uHalf - 7.0, abs(dot(from, vec2(-uAim.y, uAim.x))));
	// The window's bars throw their shadow on the sheet too, and the light it sends on goes
	// without. Where that shadow would have fallen says which rays it takes.
	vec2 falls = from + uAim * (g.y + 0.42 * uLift) * uLong;
	vec2 off = abs(vec2(falls.x - falls.y * uAim.x / uAim.y - uBar, uSill - falls.y / uReach));
	vec2 bars = smoothstep(vec2(6.0 + 3.0 * uEdge), vec2(6.0 - 3.0 * uEdge), off);
	vPass *= 1.0 - uBarred * max(bars.x, bars.y);
}`;

const GLASS = `
uniform float uLong;
const float WIDE = ${num(WIDE)}, TALL = ${num(TALL)}, DEEP = ${num(DEEP)}, DEPTH = ${num(DEPTH)}, RIM = ${num(RIM)}, FINE = ${num(FINE)}, SHOWS = ${num(SHOWS)}, THIN = ${num(THIN)}, DEEPER = ${num(DEEPER)};

// The ripples as you see them, from the same surface that bends the light.
uniform sampler2D uMap;
uniform float uSwap;
vec2 slope = vec2(0.0), sway = vec2(0.0); // the bend of the glass here, and of the glass around here
float raised = 0.0, lit = 0.0; // how much this spot belongs to the writing, and which way its edge faces

vec2 slopeAt(vec2 spot) {
	// Finer ripples do not fill the sheet. Past their edge they go on as their own reflection.
	spot = mod(spot + 1.0, 2.0) - 1.0;
	vec2 way = sign(spot);
	vec4 both = texture(uMap, abs(spot));
	return mix(both.xy, both.zw, uSwap) * DEPTH * way;
}
// Where the sheet gathers light, it swells. That is where the writing is.
float swell(vec2 spot) {
	const vec2 E = vec2(1.5 / 256.0, 1.5 / 128.0);
	float gathers = slopeAt(spot - vec2(E.x, 0.0)).x - slopeAt(spot + vec2(E.x, 0.0)).x + slopeAt(spot - vec2(0.0, E.y)).y - slopeAt(spot + vec2(0.0, E.y)).y;
	return smoothstep(-0.05, 1.15, gathers * 128.0 / 3.0);
}

// p is from the middle of the sheet's foot. The ripples are drawn in toward the middle of the sheet.
vec2 finer(vec2 p) { return vec2(p.x * FINE, (p.y / TALL - 0.5) * FINE * TALL + 0.5 * TALL); }
void ripplesAt(vec2 p) {
	p = finer(p);
	vec2 spot = vec2(p.x / WIDE * 0.5 + 0.5, p.y / TALL);
	// The writing stands upside down in the glass, since the foot of the sheet lights
	// the near end of the cloth. Here it is turned the right way up, to be read.
	spot.y = 1.0 - spot.y;
	raised = swell(spot) * SHOWS;
	vec2 to = vec2(0.0035, -0.012); // toward the window, in the glass
	lit = (swell(spot - to) - swell(spot + to)) * SHOWS;
	// And written once, not again in the reflection.
	vec2 in_ = smoothstep(vec2(0.0), vec2(0.08), 0.5 - abs(spot - 0.5));
	raised *= in_.x * in_.y;
	lit *= in_.x * in_.y;
	slope = slopeAt(spot);
	sway = slope;
	// A reflection runs over the small steps between letters, and follows the swells.
	for (int i = 0; i < 12; i++) {
		float a = float(i) * 2.4, far = sqrt((float(i) + 0.5) / 12.0);
		sway += slopeAt(spot + vec2(cos(a) * 0.07, sin(a) * 0.15) * far);
	}
	sway /= 13.0;
	slope.y = -slope.y;
	sway.y = -sway.y;
}

// Light is coming through from behind. What shows is what shows on any old window:
// long thin gleams that wander over the swells, never the word itself.
void shadeRipples(vec2 p, inout float dark, inout float shine) {
	vec2 at = finer(p);
	vec2 lean = sway + 0.05 * vec2(sin(at.y * 5.0 + at.x * 2.2), sin(at.x * 3.4 - at.y * 2.0));
	float tilt = dot(lean, vec2(0.62, 0.78)), turn = dot(lean, vec2(0.86, -0.5));
	dark += 0.05 + 0.07 * smoothstep(0.0, TALL, p.y) + 0.05 * smoothstep(-0.12, 0.12, tilt) + 0.05 * smoothstep(0.02, 0.16, abs(turn));
	shine += 0.1 * smoothstep(0.0, -0.12, tilt);
	float toSun = tilt - uAim.x * 0.05;
	shine += (0.42 * line(toSun, 0.03, 0.006) + 0.2 * line(toSun, -0.055, 0.008)) * (1.0 - 0.65 * SHOWS);
	dark += 0.3 * max(-lit, 0.0) + 0.03 * (SHOWS - raised);
	shine += 0.42 * max(lit, 0.0) + 0.07 * raised;
}

vec2 p; // from the middle of its foot
float edge, face; // how far to the edge of all of it, and of the side toward us
float sheet = 0.0; // how much of this pixel is the sheet
float fans = 0.0, sent = 0.0; // how far into the light it sends out, and how much lands here

float slab(vec2 at, vec2 half_, float corner) {
	vec2 d = abs(at) - half_ + corner;
	return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - corner;
}

void find(vec2 at) {
	p = (at - uGlass) / uRound - vec2(0.0, 0.42 * uLift);
	float px = 1.2 / (uScale * uRound);
	edge = slab(p - vec2(0.0, (TALL + DEEP) * 0.5), vec2(WIDE, (TALL + DEEP) * 0.5), 0.03);
	face = slab(p - vec2(0.0, TALL * 0.5), vec2(WIDE, TALL * 0.5), 0.018);
	sheet = smoothstep(px, -px, edge);
	inGlass = 1.0; // all of the panel goes through glaze()
	if (sheet <= 0.0) return;
	if (face >= 0.0) return;
	ripplesAt(p);
	// The view bends by what the surface really is, and less through smaller ripples.
	seen += uRound * slope / (DEPTH * FINE) * vec2(1.5, 1.1);
}

// The cloth in front of the sheet gets no plain sun, only what the glass sends there, and
// that is the light that was traced.
float shadowAt(vec2 at) {
	vec2 from = at - uGlass;
	float down = from.y / uAim.y, x = (from.x - uAim.x * down) / uRound;
	float along = down / uLong - 0.42 * uLift; // 0 at its foot, 1 where its top edge falls
	float soft = 0.008 + 0.014 * clamp(along, 0.0, 1.0) + 0.08 * uLift;
	float out_ = max(abs(x) - WIDE, max(-along, along - 1.0)); // to the edge of the light it sends out
	fans = smoothstep(soft, -soft, out_) * smoothstep(-0.02, 0.02, along) * (1.0 - sheet);
	vec2 uv = at / uPanel;
	// Bent sunlight can be stronger than plain sun. The scale leaves room for that, so the
	// words, where most of it goes, stay brighter than the threads around them.
	sent = 0.95 * (1.0 - exp(-0.42 * texture(uLight, uv).g - 0.08 * texture(uHalo, uv).g));
	sent = mix(sent, sent * sent * (3.0 - 2.0 * sent), THIN * (1.0 - uDark));
	// Farther out the light from around the sheet closes in again.
	sent += (0.9 * window_(at) - sent) * 0.5 * smoothstep(0.68, 1.02, along);
	// Its polished edges let nothing through.
	sent *= 1.0 - 0.4 * line(out_, -0.4 * RIM, 0.4 * RIM + 0.5 * soft);
	return fans * (1.0 - sent / max(window_(at), 0.15));
}

float touch(vec2 at) {
	vec2 from = at - uGlass;
	return length(vec2(max(abs(from.x) - WIDE * uRound, 0.0), from.y)) * 1.6;
}

vec3 through(vec3 c) {
	float dark = 0.0, shine = 0.0;
	c *= mix(vec3(0.93, 0.968, 0.955), vec3(0.96, 1.0, 1.02), uDark); // the green of window glass
	if (face < 0.0) {
		// The weave is half as plain through glass.
		c *= 1.0 - 0.025 * weave(seen) * WEAVE;
		shadeRipples(p, dark, shine);
		// The rim: a hard line, a bright band, and a fainter line where the face begins. And the
		// light that runs down inside and out at the foot.
		dark += 0.3 * line(face, 0.0, 0.2 * RIM) + 0.16 * line(face, -RIM, 0.17 * RIM);
		shine += 0.6 * line(face, -0.52 * RIM, 0.24 * RIM) + 0.8 * line(p.y, 0.3 * RIM, 0.3 * RIM) * (1.0 - uLift);
	} else {
		// The top edge, seen from above, where the sun strikes first. White on lit cloth, it
		// needs an outline to be seen.
		float rim = smoothstep(-0.36 * RIM, -0.06 * RIM, edge);
		shine += 0.95 * (1.0 - rim);
		dark += 0.3 * rim;
	}
	return gleam(c, dark, shine, smoothstep(-0.36 * RIM, -0.06 * RIM, max(face, edge)));
}

vec3 glaze(vec3 c, vec2 at) {
	// Around the words the light has been taken away, so the cloth is darkest there.
	c *= mix(vec3(1.0), pow(robbed(), vec3(1.0 + DEEPER * (1.0 - uDark))), fans * (1.0 - sent));
	// Where the sheet stands on the cloth.
	c *= 1.0 - 0.3 * pow(1.0 - uLift, 6.0) * (1.0 - sheet) * exp(-touch(at) / 4.0);
	return sheet > 0.0 ? mix(c, through(c), sheet) : c;
}`;

// The sheet's heights, and from them how far each spot bends its ray.
function slopes({ across, up, range, data }) {
	const bytes = Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0));
	const high = new Uint16Array(bytes.buffer);
	const at = (x, y) => (high[Math.min(up - 1, Math.max(0, y)) * across + Math.min(across - 1, Math.max(0, x))] / 65535) * range;
	const out = [];
	for (let y = 0; y < up; y++) for (let x = 0; x < across; x++) {
		// It is one tall and two wide, so a step is 1 / up either way.
		out.push([((at(x + 1, y) - at(x - 1, y)) * up) / 2, ((at(x, y + 1) - at(x, y - 1)) * up) / 2]);
	}
	return out;
}
function map(gl, one, other) {
	const [a, b] = [slopes(one), slopes(other)];
	const { across, up } = one;
	const out = new Float32Array(a.flatMap((bend, i) => [...bend, ...b[i]]));
	const texture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, across, up, 0, gl.RGBA, gl.FLOAT, out);
	smooth(gl);
	return texture;
}

// Where the window's bars are: one upright, and one across behind the sheet.
const bars = (half, round) => ({ uBar: half * 0.22, uSill: round * TALL * 0.55 });

// How far the sheet is through its arrival, from 0 to 1. The time is kept in glass.turn,
// which the scene watches: it draws again while that moves, and sleeps once it is 1.
const ARRIVES = 2300; // ms
const still = window.matchMedia("(prefers-reduced-motion: reduce)");
function arrival() {
	let last = 0;
	return (glass) => {
		const time = performance.now();
		const passed = Math.min(time - last, 250);
		last = time;
		if (still.matches) glass.turn = 1;
		else if (!glass.up) glass.turn = Math.min(1, glass.turn + passed / ARRIVES);
		return glass.turn;
	};
}

// Where the panel is short, see .home-split__foot in _home-v2.scss.
const phone = window.matchMedia("(max-width: 549px)");

// shape, other: the two drawings.
export function ripple({ shape, other }) {
	const arrive = arrival();
	return {
		rays,
		glass: GLASS,
		map: (gl) => map(gl, shape, other),
		reads([x, y], { at, aim, round, reach }) {
			const down = (y - at[1]) / aim[1];
			return down > 0 && down < round * LONG * reach && Math.abs(x - at[0] - aim[0] * down) < round * WIDE;
		},
		grid: [256, 128],
		copies: 5,
		stretch: STRETCH,
		blur: 0.017, // of its size, how far out of focus the words go in the hand. They can still be read
		power: 0.42, // the panel dims it: all of it goes through glaze()
		night: 0.9,
		lifts: 0.3, // it is a wide sheet, so a little is enough
		// It follows the sun without a break all the way round the clock.
		sky(minutes) {
			const { side, height, highest } = lightAt(minutes, today());
			return { lean: LEAN * RAD * side, low: 1 - Math.max(Math.sin(height * RAD), 0) / Math.sin(highest * RAD) };
		},
		round: (width, text) => Math.min((width * ACROSS) / (2 * WIDE), (text - (phone.matches ? SPARE_PHONE : SPARE)) / REACH),
		home: (width, text, round) => [width * 0.5, text - Math.max(18, (text - round * REACH) * LOWER) - round * (TALL + DEEP)],
		box: (round) => ({ side: round * WIDE, up: round * (TALL + DEEP), down: 0, corner: 4 }),
		half: ({ width }) => (width * SUNLIT) / 2,
		room: ({ text, round, home }) => [
			home[0] - round * 0.6,
			home[0] + round * 0.6,
			Math.min(round * LONG * 0.95, home[1]),
			text - round * (TALL + DEEP) - 6,
		],
		trace({ round, reach, half, glass }) {
			const left = (1 - arrive(glass)) ** 3; // it draws together fast, then settles
			return {
				uSwap: glass.swap, uWide: round * WIDE, uLong: round * LONG * reach, uBend: SHARP + (LOOSE - SHARP) * left,
				...bars(half, round), uReach: reach, uEdge: EDGE, uBarred: BARRED,
			};
		},
		paint: ({ round, reach, half, glass: { swap } }) => ({
			uSwap: swap, uLong: round * LONG * reach, uBloom: 0.16, uEdge: EDGE,
			...bars(half, round),
		}),
	};
}
