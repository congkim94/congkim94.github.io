// The panel as a window, and the view out of it: a meadow with one old tree, woods and hills
// behind, and the weather and the light of the moment.
//
// The place is a real scene, modeled and rendered once (assets/images/home-view). Light adds up,
// so it was rendered four times over: under a plain white sky, and under a white sun in the
// morning, at midday and in the evening. Here those are given the color and strength they have
// now and added together, so one place serves every hour. The haze, the clouds, the wind, what
// falls and the window itself are drawn live.
import { lightAt, today } from "../home-leaves/sun.js?v=1";
import { pane } from "../home-leaves/rain.js?v=5";
import { moodAt } from "./moods.js?v=2";

const IMAGES = "/assets/images/home-view/";
const VERSION = "?v=3";
const LAND = [900, 440, 190]; // css px: how wide and tall the picture is, and how far down the horizon is
const TREE = 569; // where on it the tree stands
const CLOUDS = [1400, 440];
const FRAME = [11, 9]; // css px, the sides of the window frame, and the top
const FRAME_NARROW = [7, 7]; // on a phone, where the words start closer to the edge
const SILL = 66; // css px
const MAX_DPR = 2;
const FPS = 30, FPS_FALLING = 60;
const RETRY = 30000; // ms, before a picture that did not load is asked for again
const TURN = 230, SETTLE = 1600, SWAP = 700; // ms: for the light to change, for the weather, and from one season to the next

const QUAD = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }`;

// ---- the water on the glass: how deep it is, in css px. Where drops touch, the deeper one counts.
const DROPS = `#version 300 es
precision highp float;
uniform sampler2D uWater; // see rain.js
uniform vec2 uPanel;
uniform float uUnit;
out vec2 vAt; // from the middle of a drop, or along and across a trail
flat out vec4 vDrop; // its size, whether it is a trail, how wet that still is, and a number of its own
void main() {
	ivec2 spot = ivec2((gl_InstanceID % 256) * 2, gl_InstanceID / 256);
	vec4 p = texelFetch(uWater, spot, 0), q = texelFetch(uWater, spot + ivec2(1, 0), 0);
	vec2 g = vec2(gl_VertexID & 1, gl_VertexID >> 1), at;
	if (q.x < 0.5) {
		vAt = (g * 2.0 - 1.0) * vec2(1.25, 1.25 + p.w);
		at = p.xy + vAt * p.z;
		vDrop = vec4(p.z, 0.0, p.w, q.w);
	} else {
		vec2 along = q.yz - p.xy, across = normalize(vec2(-along.y, along.x) + 1e-5);
		float wide = p.z * (0.35 + 0.65 * p.w);
		vAt = vec2(g.x, g.y * 2.0 - 1.0);
		at = p.xy + along * mix(-0.08, 1.08, g.x) + across * vAt.y * 0.5 * wide;
		vDrop = vec4(wide * 0.5, 1.0, p.w, 0.0);
	}
	gl_Position = vec4((at + vec2(uPanel.x * 0.5, 0.0)) / uPanel * 2.0 - 1.0, 0.0, 1.0);
}`;
const DEPTH = `#version 300 es
precision highp float;
in vec2 vAt;
flat in vec4 vDrop;
out vec4 color;
void main() {
	float deep;
	if (vDrop.y < 0.5) {
		// no two alike: uneven around the edge, drawn out upward, heaviest at the bottom
		vec2 p = vAt;
		if (p.y > 0.0) { p.y /= 1.0 + 0.8 * vDrop.z; p.x /= 1.0 - 0.24 * p.y * p.y; }
		float turn = atan(p.y, p.x), edge = 1.0 + 0.08 * sin(turn * 2.0 + vDrop.w) + 0.045 * sin(turn * 3.0 + vDrop.w * 1.7);
		float r = length(p) / edge;
		deep = sqrt(max(1.0 - r * r, 0.0)) * vDrop.x;
	} else deep = sqrt(max(1.0 - vAt.y * vAt.y, 0.0)) * vDrop.x * 0.55 * smoothstep(0.0, 0.35, vDrop.z);
	color = vec4(deep, 0.0, 0.0, 1.0);
}`;

const VIEW = `#version 300 es
precision highp float;
uniform sampler2D uBase, uLight, uBase2, uLight2; // the land this season, and the season it is turning into
uniform sampler2D uClouds, uNoise, uDeep;
uniform vec2 uPanel;
uniform float uScale, uTime, uFrame, uSwap;
uniform vec3 uTop, uMid, uLow, uSky, uSun, uHaze, uGlow, uRoom; // linear light
uniform vec3 uSuns; // how much of the midday, evening and morning sun
uniform vec4 uPlace; // css px: where the left of the picture is, its bottom, its scale, and where the horizon is
uniform float uCloudy; // how much the clouds shade the land: only by day
uniform float uStill; // 1 when the tree is bare, and there are no leaves to flutter
uniform float uReach, uOver, uRain, uSnow, uDark, uStars, uSill, uSide; // uSide: where the sun is, -1 in the east and 1 in the west
uniform vec2 uEdge; // the window frame
uniform vec2 uWords; // css px, the bottom and the top of the text on the panel
out vec4 color;

const vec2 LAND = vec2(${LAND[0]}.0, ${LAND[1]}.0);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float noise(vec2 p) { return texture(uNoise, p / 256.0).r; } // smooth, and repeats every 256
float cloudy(vec2 p) { return 0.5 * noise(p) + 0.27 * noise(p * 2.03 + 17.0) + 0.15 * noise(p * 4.1 + 5.0) + 0.08 * noise(p * 8.3); }
vec3 toScreen(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
const vec3 GRAY = vec3(0.2126, 0.7152, 0.0722);

// One of the six gray pictures: lit by the midday sun and by the evening's, then by the morning's
// and what comes through the haze, then what is land and not sky, and what is the tree.
float part(sampler2D from, vec2 uv, vec2 cell) {
	uv = clamp(uv, vec2(0.001, 0.002), vec2(0.999, 0.998));
	float v = texture(from, (cell + uv) / vec2(2.0, 3.0)).r;
	return v * v;
}
float cloud(vec2 uv, vec2 cell) {
	float v = texture(uClouds, (cell + vec2(fract(uv.x) * 0.999 + 0.0005, clamp(uv.y, 0.002, 0.998))) / vec2(2.0, 3.0)).r;
	return v * v;
}

// Behind the words everything is quieter: 1 there, 0 away from them.
float wordsAt(vec2 at) { return smoothstep(uWords.x - 14.0, uWords.x + 6.0, at.y) * smoothstep(uWords.y + 22.0, uWords.y + 4.0, at.y); }

vec3 skyAt(vec2 at) {
	float up = (at.y - uPlace.w) / (uPanel.y - uPlace.w); // from the horizon to the top
	vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.42, up));
	c = mix(c, uTop, smoothstep(0.30, 1.0, up));
	// The light along the horizon, on the side the sun is.
	float side = 0.5 + 0.5 * (at.x / uPanel.x * 2.0 - 1.0) * sign(uSide);
	c += uGlow * exp(-max(up, 0.0) * 6.5) * mix(0.05, 0.34, side) * smoothstep(0.2, 0.9, abs(uSide)) * (1.0 - uOver);
	// Where the words reach down to a bright horizon, light words need it a little darker.
	c *= 1.0 - 0.74 * uDark * smoothstep(0.34, 0.02, up) * smoothstep(uWords.x - 44.0, uWords.x + 14.0, at.y);
	if (uStars > 0.01) {
		vec2 cell = floor(at / 23.0), in_ = fract(at / 23.0); float h = hash(cell);
		vec2 where = 0.2 + 0.6 * vec2(hash(cell + 3.1), hash(cell + 7.7));
		float twinkle = 0.75 + 0.25 * sin(uTime * (0.6 + h * 1.4) + h * 40.0);
		c += uStars * vec3(0.75, 0.82, 1.0) * step(0.62, h) * pow(fract(h * 17.3), 3.0) * exp(-dot(in_ - where, in_ - where) * 900.0) * twinkle * smoothstep(0.12, 0.6, up) * 0.75 * (1.0 - wordsAt(at));
	}
	if (uOver > 0.004) { // a gray ceiling, seen from below, so it closes up toward the horizon
		float far = 1.0 / (max(up, 0.0) + 0.16);
		vec2 p = vec2((at.x - uPanel.x * 0.5) / uPanel.x * far * 2.6, far * 5.2) * 3.0 + vec2(uTime * 0.035, uTime * 0.01);
		float heavy = cloudy(p + 1.2 * vec2(noise(p * 0.5 + 40.0), noise(p * 0.5 + 11.0)));
		c *= mix(1.0, 0.74 + 0.52 * heavy, uOver * smoothstep(0.0, 0.25, up));
	}
	if (uOver < 0.996) {
		vec2 p = vec2((at.x + uTime * 1.1) / uPlace.z + 415.0, (at.y - uPlace.w) / uPlace.z + 2.0) / vec2(${CLOUDS[0]}.0, ${CLOUDS[1]}.0);
		if (p.y > 0.0 && p.y < 1.0) {
			float much = cloud(p, vec2(0, 2));
			if (much > 0.002) {
				float lit = dot(uSuns, vec3(cloud(p, vec2(0, 1)), cloud(p, vec2(1, 1)), cloud(p, vec2(0, 0)))) / 0.42;
				vec3 white = cloud(p, vec2(1, 2)) * uSky * 0.80 + lit * uSun * 0.25;
				float near = (1.0 - 0.60 * exp(-p.y * 12.0)) * (1.0 - 0.45 * uDark * wordsAt(at)); // the lower, the farther off and the paler
				c = c * (1.0 - much * near * (1.0 - uOver)) + white * near * (1.0 - uOver);
			}
		}
	}
	return c;
}

// The wind comes in slow gusts and crosses the meadow.
float gust(float x) { return clamp(0.5 + 0.30 * sin(uTime * 0.43 - x * 0.006) + 0.2 * sin(uTime * 0.71 - x * 0.011 + 1.9), 0.05, 1.0) * (1.0 + 0.5 * uRain); }

vec4 landOf(sampler2D base, sampler2D light, vec2 uv, float blow, vec2 p) {
	float solid = sqrt(part(light, uv, vec2(0, 0)));
	if (solid < 0.004) return vec4(0.0);
	vec3 c = texture(base, clamp(uv, vec2(0.001, 0.002), vec2(0.999, 0.998))).rgb;
	float sun = dot(uSuns, vec3(part(light, uv, vec2(0, 2)), part(light, uv, vec2(1, 2)), part(light, uv, vec2(0, 1)))), air = part(light, uv, vec2(1, 1));
	// The clouds that pass overhead lay their shadows on the meadow, and the far fields are not all one green.
	sun *= 1.0 - 0.50 * smoothstep(0.52, 0.72, 0.7 * noise(vec2(p.x * 0.0065 + uTime * 0.016, p.y * 0.021)) + 0.3 * noise(vec2(p.x * 0.02 + uTime * 0.05, p.y * 0.06 + 40.0))) * uCloudy;
	c *= 1.0 + 0.20 * (noise(vec2(p.x * 0.16, p.y * 1.1)) + noise(vec2(p.x * 0.5, p.y * 2.3)) - 1.0) * smoothstep(0.93, 0.78, air) * smoothstep(0.25, 0.5, air);
	float gray = max(dot(c, GRAY), 0.004), share = sun / gray;
	// Where the sun comes through leaves and grass it is yellower.
	vec3 hue = c / gray * mix(vec3(1.0), vec3(1.10, 1.04, 0.72), smoothstep(1.2, 3.4, share) * step(c.b, c.g));
	vec3 lit = c * uSky + hue * sun * uSun;
	lit *= 1.0 + blow * smoothstep(0.86, 0.97, air); // grass shines as it bends
	lit = mix(vec3(dot(lit, GRAY)), lit, 1.0 + 0.28 * uRain); // wet, every color is deeper
	float through = pow(max(air, 1e-4), 600.0 / uReach);
	return vec4(mix(uHaze, lit, through), solid);
}

vec3 outside(vec2 at) {
	vec3 c = skyAt(at);
	vec2 p = (at - uPlace.xy) / uPlace.z, uv = p / LAND;
	if (uv.y < 1.0) {
		// The crown sways about the foot of the tree, and its leaves flutter.
		vec2 from = p - vec2(${TREE}.0, ${LAND[1] - LAND[2]}.0 + 28.0);
		float crown = 1.0 - smoothstep(0.75, 1.15, length(from / vec2(172.0, 122.0))), g = gust(at.x);
		vec2 to = p;
		to.x -= crown * g * (1.5 + 1.1 * sin(uTime * 1.25 + from.y * 0.012) + 0.5 * sin(uTime * 2.3 + from.x * 0.03)) * clamp((from.y + 118.0) / 170.0, 0.0, 1.3);
		vec2 flutter = vec2(noise(p * 0.55 + vec2(uTime * 1.5, 0.0)), noise(p * 0.55 + vec2(31.0, uTime * 1.2))) - 0.5;
		to += crown * smoothstep(-92.0, -35.0, from.y) * flutter * (0.25 + 0.95 * g) * (1.0 - 0.8 * uStill);
		// Waves run through the grass, longer near by.
		float low = clamp((${LAND[1] - LAND[2]}.0 - 60.0 - p.y) / 190.0, 0.0, 1.0), wave = noise(vec2(p.x * 0.035 / (0.4 + low) - uTime * 0.9, p.y * 0.16)) - 0.5;
		to.x += low * (1.0 - crown) * wave * 3.2 * g * (1.0 - 0.8 * uSnow);
		uv = to / LAND;
		float blow = wave * low * 0.42 * g * (1.0 - uSnow);
		vec4 land = landOf(uBase, uLight, uv, blow, p);
		if (uSwap > 0.002) land = mix(land, landOf(uBase2, uLight2, uv, blow, p), uSwap);
		c = mix(c, land.rgb, land.a);
	}
	if (uRain > 0.004) { // rain in the air: fine slanted lines, the near ones long and faint
		float wet = 0.0;
		for (int i = 0; i < 3; i++) {
			float k = float(i), wide = 7.0 + 7.0 * k, long_ = 46.0 + 46.0 * k, fast = 620.0 + 330.0 * k;
			vec2 q = vec2(at.x + at.y * (0.05 + 0.05 * gust(0.0)), at.y);
			float col = floor(q.x / wide), h = hash1(col + 57.0 * k), y = (q.y + uTime * fast * (0.85 + 0.3 * h)) / (long_ * 5.0) + h * 13.0, row = floor(y), n = hash(vec2(col, row + 31.0 * k));
			float x = fract(q.x / wide) - (0.2 + 0.6 * n), along = fract(y) * 5.0 - 4.0 * fract(n * 7.7);
			wet += step(0.58, n) * smoothstep(0.75 / wide, 0.0, abs(x)) * smoothstep(0.0, 0.25, along) * smoothstep(1.0, 0.5, along) * (0.50 - 0.13 * k);
		}
		c = mix(c, mix(uHaze, vec3(1.0), 0.35) * mix(1.0, 0.45, uDark) + 0.06, uRain * wet * 0.36);
	}
	if (uSnow > 0.004) { // flakes, near and far, in the swirls of the air
		float white = 0.0;
		for (int i = 0; i < 5; i++) {
			float k = float(i), cell = 17.0 + 13.0 * k, fast = 15.0 + 11.0 * k;
			vec2 q = at + vec2(uTime * (3.0 + 3.5 * k) + 9.0 * sin(uTime * 0.35 + at.y * 0.011 + k * 2.0) + k * 91.0, uTime * fast);
			vec2 id = floor(q / cell), in_ = (fract(q / cell) - 0.5) * cell; float h = hash(id + 19.0 * k);
			vec2 where = (vec2(hash(id + 1.7 + k), hash(id + 8.3 + k)) - 0.5) * cell * 0.62 + vec2(2.0 * sin(uTime * (0.8 + h) + h * 30.0), 0.0);
			float big = (0.55 + 0.42 * k) * (0.7 + 0.6 * fract(h * 9.1)), soft = 0.45 + 0.34 * k;
			white += step(0.42, h) * smoothstep(big + soft, big - soft * 0.6, length(in_ - where)) * (0.95 - 0.13 * k);
		}
		vec3 flake = mix(uSky * 1.05 + 0.02, vec3(1.0), 0.45 * (1.0 - uDark));
		c = mix(c, flake, min(white, 1.0) * uSnow * 0.85);
	}
	return c;
}

// The window from the room side: painted wood. It stands against the light, so it is in soft
// shade, and what shows its shape is the light on the edges that face the glass.
float grainOf(vec2 p) { return 0.6 * noise(p) + 0.4 * noise(p * 2.7 + 9.0) - 0.5; }
vec3 frameAt(vec2 at, float in_, vec2 way) {
	vec2 along = abs(way.x) > 0.5 ? at.yx : at; // the brush follows each piece of wood
	vec3 paint = uRoom * (1.0 + 0.018 * grainOf(along * vec2(0.05, 0.8)));
	float up = max(way.y, 0.0), down = max(-way.y, 0.0), across = abs(way.x);
	vec3 daylight = uSky * (0.80 * up + 0.52 * across + 0.24 * down) + mix(uMid, uLow, up) * 0.10;
	// The low sun reaches the side across from it.
	daylight += uSun * (max(way.x * sign(uSide), 0.0) * 0.6 + up * 0.3) * smoothstep(0.45, 0.95, abs(uSide)) * 0.20;
	float cut = smoothstep(-4.6, -3.4, in_); // the last few px before the glass are cut at an angle
	vec3 c = mix(paint * (1.0 - 0.10 * smoothstep(-11.0, -4.6, in_)), mix(paint * 0.62, daylight, 0.42), cut);
	return c * (1.0 - 0.16 * smoothstep(1.1, 0.0, abs(in_ + 4.4)) - 0.34 * smoothstep(1.5, 0.0, -in_));
}
vec3 sillAt(vec2 at) {
	float y = at.y / uSill, edge = 0.40; // above this the board, seen from above, and below it its front
	vec3 paint = uRoom * (1.0 + 0.02 * grainOf(at * vec2(0.035, 0.55)));
	// The board is satin. It holds a blurred trace of the sky, more toward the glass.
	float back = clamp((y - edge) / (1.0 - edge), 0.0, 1.0);
	vec3 board = paint * mix(0.97, 0.90, back) + mix(uMid, uLow, 0.5) * mix(0.02, 0.13, back * back);
	// Sunlight lies on it when the sun is low enough to come in.
	float sun = smoothstep(0.35, 0.85, uSide) * (1.0 - uOver), x = at.x / uPanel.x + (1.0 - back) * 0.10;
	float leaves = mix(0.45, 1.0, smoothstep(0.25, 0.75, noise(vec2(at.x * 0.03 + 0.5 * sin(uTime * 0.6), back * 1.3 + 9.0))));
	board += uSun * sun * leaves * smoothstep(-0.05, 0.22, x) * smoothstep(1.0, 0.6, x) * smoothstep(0.0, 0.5, back) * 0.075;
	board *= 1.0 - 0.30 * smoothstep(0.16, 0.0, 1.0 - back); // where it meets the frame
	// Its front is in shade, below a rounded edge that catches the light.
	vec3 front = paint * mix(0.80, 0.90, y / edge) + uLow * 0.06 * smoothstep(edge - 0.10, edge, y);
	return mix(front, board, smoothstep(edge - 0.015, edge + 0.05, y));
}

void main() {
	vec2 at = gl_FragCoord.xy / uScale;
	// How far inside the glass this is, and which side of the frame is nearest.
	float left = at.x - uEdge.x, right = uPanel.x - uEdge.x - at.x, top = uPanel.y - uEdge.y - at.y, sill = at.y - uSill - 6.0;
	float in_ = min(min(left, right), min(top, sill));
	vec2 way = in_ == left ? vec2(1, 0) : in_ == right ? vec2(-1, 0) : in_ == top ? vec2(0, -1) : vec2(0, 1);
	vec3 c;
	if (at.y < uSill) c = sillAt(at);
	else if (in_ < 0.0) c = frameAt(at, in_, way);
	else {
		vec2 seen = at; float dim = 1.0, shine = 0.0;
		if (uRain > 0.004) {
			vec2 px = 0.75 / uPanel, uv = at / uPanel;
			float deep = texture(uDeep, uv).r;
			vec2 slope = vec2(texture(uDeep, uv + vec2(px.x, 0)).r - texture(uDeep, uv - vec2(px.x, 0)).r, texture(uDeep, uv + vec2(0, px.y)).r - texture(uDeep, uv - vec2(0, px.y)).r) / 1.5;
			float steep = length(slope);
			slope *= min(1.0, 1.9 / max(steep, 1e-3));
			// Water is a strong lens: a drop holds the whole view, small and upside down, so it is
			// dark at the top, where the meadow is, and light at the bottom. Its rim turns the light away.
			float wet = smoothstep(0.0, 0.45, deep) * uRain * mix(1.0, 0.30, wordsAt(at));
			seen += slope * vec2(120.0, 250.0) * wet;
			seen = vec2(abs(seen.x), clamp(seen.y, uSill + 14.0, uPanel.y - 8.0));
			seen.x = uPanel.x - abs(uPanel.x - seen.x);
			dim = 1.0 - 0.50 * smoothstep(1.1, 3.0, steep) * wet;
			shine = smoothstep(0.35, 0.8, slope.y * 0.8 - slope.x * 0.5) * smoothstep(1.5, 0.9, steep) * smoothstep(1.6, 3.0, deep) * wet;
		}
		c = outside(seen) * dim + shine * uLow * 0.55;
		if (uRain > 0.004) c = mix(c, mix(uHaze, uLow, 0.4), uRain * 0.20 * smoothstep(120.0, 0.0, min(in_ * 1.6, sill)) * (0.55 + 0.6 * cloudy(at * 0.05))); // breath on the glass, around the edge
		if (uSnow > 0.004) { // what has settled on the ledge outside
			float x = at.x / uPanel.x, heap = 6.0 + 7.0 * noise(vec2(at.x * 0.05, 3.0)) + 3.0 * noise(vec2(at.x * 0.19, 8.0)) + 12.0 * (exp(-x * 11.0) + exp(-(1.0 - x) * 9.0));
			float on = smoothstep(heap + 1.0, heap - 1.0, sill) * uSnow;
			c = mix(c, uSky * mix(0.72, 1.04, smoothstep(-2.0, heap, sill)), on);
		}
		c *= 1.0 - 0.30 * smoothstep(9.0, 0.0, in_) * mix(1.0, 0.6, uDark); // the depth of the frame outside
	}
	c = c * (1.0 + c * 0.06) / (1.0 + c * 0.13); // the brightest light rolls off, as on film
	c = toScreen(c) + (hash(gl_FragCoord.xy + mod(uFrame, 61.0) * 7.13) - 0.5) / 150.0;
	color = vec4(c, 1.0);
}`;

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const linear = (value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const rgb = (hex) => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
const mix = (a, b, t) => (Array.isArray(a) ? a.map((value, i) => value + (b[i] - value) * t) : a + (b - a) * t);
const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
const smooth = (low, high, value) => { const t = clamp((value - low) / (high - low), 0, 1); return t * t * (3 - 2 * t); };
const toward = (ms, elapsed) => 1 - Math.exp(-elapsed / ms);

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
		at[name] = { place: gl.getUniformLocation(made, name), sampler: type === gl.SAMPLER_2D };
	}
	return { made, at };
}
function put(gl, { at }, values) {
	for (const [name, value] of Object.entries(values)) {
		const it = at[name];
		if (!it) continue;
		if (it.sampler) gl.uniform1i(it.place, value);
		else if (Array.isArray(value)) gl[`uniform${value.length}fv`](it.place, value);
		else gl.uniform1f(it.place, value);
	}
}

export function mountView({ canvas, copy, onReady }) {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
	if (!gl) return null;
	if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;
	const view = program(gl, QUAD, VIEW), drops = program(gl, DROPS, DEPTH);
	const slider = document.getElementById("day-range");
	const water = pane({ usual: 21, lands: 46, varies: 3.6, comes: 2.4, lasts: [5, 10] });
	gl.bindVertexArray(gl.createVertexArray());

	function texture(filter, wrap = gl.CLAMP_TO_EDGE) {
		const made = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, made);
		for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
		return made;
	}
	function bind(unit, made) {
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, made);
	}

	const table = texture(gl.NEAREST);
	gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, water.wide, water.high);
	const deep = { texture: texture(gl.LINEAR), buffer: gl.createFramebuffer(), w: 0, h: 0 };
	const grain = texture(gl.LINEAR, gl.REPEAT); // even noise. Read between its points it is smooth.
	{
		const points = new Uint8Array(256 * 256);
		let seed = 77;
		for (let i = 0; i < points.length; i++) points[i] = ((seed = (seed * 16807) % 2147483647) / 2147483647) * 256;
		gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, points);
	}

	// ---- the pictures. Each season has two, and is fetched the first time it is needed.
	async function picture(name, gray) {
		const image = new Image();
		image.src = `${IMAGES}${name}.webp${VERSION}`;
		await image.decode();
		const made = texture(gl.LINEAR);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
		gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
		if (gray) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image);
		else gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
		return made;
	}
	const seasons = new Map();
	function load(it) {
		it.failed = 0;
		it.loading = Promise.all([picture(it.name), picture(`${it.name}-light`, true)]).then(([base, light]) => {
			Object.assign(it, { base, light, ready: true });
			repaint();
		});
		it.loading.catch(() => {
			it.failed = performance.now(); // what is on screen stays, and it is asked for again in a while
		});
		return it;
	}
	function season(name) {
		if (!seasons.has(name)) seasons.set(name, load({ name, ready: false }));
		const it = seasons.get(name);
		return it.failed && performance.now() - it.failed > RETRY ? load(it) : it;
	}

	let sky = null;
	let size = null;
	let now = null;
	let shown = null; // the season on screen
	let next = null; // the one it is turning into
	let swap = 0;
	let clock = motionOk ? 0 : 40;
	let last = performance.now();
	let frame = 0, timer = 0, raf = 0;
	let running = false, visible = true;
	let scrubbed = 0;

	const seasonNow = () => {
		const { weather, season: is } = document.documentElement.dataset;
		return weather === "snow" ? "snow" : is === "winter" ? "bare" : "green";
	};
	function wanted() {
		const { timeOfDay, weather } = document.documentElement.dataset;
		const mood = moodAt(timeOfDay, weather);
		for (const key of ["top", "mid", "low", "sky", "sun", "haze", "glow", "room"]) mood[key] = rgb(mood[key]);
		mood.sky = mood.sky.map((value) => value * mood.power);
		mood.sun = mood.sun.map((value) => value * mood.heat);
		mood.side = lightAt(Number(slider ? slider.value : 720), today()).side;
		return mood;
	}
	function settle(elapsed) {
		const to = wanted();
		if (!now || !motionOk) now = to;
		else for (const [key, value] of Object.entries(to)) {
			const slow = ["rain", "snow", "over"].includes(key) ? SETTLE : key === "side" ? 140 : TURN;
			now[key] = mix(now[key], value, toward(slow, elapsed));
		}
		const it = season(seasonNow());
		if (!shown) {
			if (it.ready) shown = it;
			return;
		}
		if (it !== shown && it.ready) next = it;
		else if (it === shown && next && swap < 0.5) next = null;
		if (!next) swap = 0;
		else {
			swap = motionOk ? Math.min(swap + elapsed / SWAP, 1) : 1;
			if (swap === 1) {
				shown = next;
				next = null;
				swap = 0;
			}
		}
	}

	// Where the picture goes: the tree stands in the open part under the words, right of the middle.
	function place() {
		const { width, height, text } = size;
		// Its woods stay below the icons, so those have only sky behind them.
		const fits = Math.min((text - SILL + 34) / 394, (text - SILL - 10) / 286);
		const scale = Math.max(clamp(fits, 0.5, 1.7), width / LAND[0]);
		const left = clamp(width * (width > 560 ? 0.68 : 0.755) - TREE * scale, width - LAND[0] * scale, 0);
		return [left, SILL + 4, scale, SILL + 4 + (LAND[1] - LAND[2]) * scale];
	}

	function draw() {
		if (!size) return;
		const time = performance.now(), elapsed = Math.min(time - last, 100);
		last = time;
		if (motionOk) clock += elapsed / 1000;
		settle(elapsed);
		if (!shown || !sky) return;
		const { width, height, w, h } = size;

		if (now.rain > 0.004) {
			bind(6, table);
			gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, water.wide, water.high, gl.RGBA, gl.FLOAT, water.at(clock, { height, round: 21 }, 0, 1, width / 2));
			gl.bindFramebuffer(gl.FRAMEBUFFER, deep.buffer);
			gl.viewport(0, 0, deep.w, deep.h);
			gl.clearColor(0, 0, 0, 1);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.enable(gl.BLEND);
			gl.blendEquation(gl.MAX);
			gl.useProgram(drops.made);
			put(gl, drops, { uWater: 6, uPanel: [width, height] });
			gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, water.count);
			gl.disable(gl.BLEND);
			gl.blendEquation(gl.FUNC_ADD);
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, w, h);
		gl.useProgram(view.made);
		const to = next || shown;
		[shown.base, shown.light, to.base, to.light, sky, grain].forEach((made, i) => bind(i, made));
		bind(7, deep.texture);
		const evening = smooth(0.3, 0.92, now.side), morning = smooth(0.3, 0.92, -now.side);
		put(gl, view, {
			uBase: 0, uLight: 1, uBase2: 2, uLight2: 3, uClouds: 4, uNoise: 5, uDeep: 7,
			uPanel: [width, height], uScale: size.scale, uTime: clock, uFrame: motionOk ? frame++ : 0, uSwap: swap * swap * (3 - 2 * swap),
			uTop: now.top, uMid: now.mid, uLow: now.low, uSky: now.sky, uSun: now.sun, uHaze: now.haze, uGlow: now.glow, uRoom: now.room,
			uSuns: [1 - evening - morning, evening, morning], uPlace: place(), uReach: now.reach, uOver: now.over, uRain: now.rain, uSnow: now.snow,
			uDark: now.dark, uCloudy: (1 - now.dark) * (1 - now.over), uStill: to.name === "green" ? 0 : 1, uStars: now.stars, uSill: SILL, uSide: now.side, uEdge: width < 420 ? FRAME_NARROW : FRAME, uWords: size.words,
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		if (onReady) {
			onReady();
			onReady = null;
		}
	}

	function tick() {
		draw();
		if (performance.now() < scrubbed) {
			raf = requestAnimationFrame(tick);
			return;
		}
		timer = window.setTimeout(() => {
			raf = requestAnimationFrame(tick);
		}, 1000 / (now && Math.max(now.rain, now.snow) > 0.01 ? FPS_FALLING : FPS) - 8);
	}
	function setRunning(again = false) {
		const run = motionOk && visible && !document.hidden;
		if (run === running && !again) return;
		running = run;
		window.clearTimeout(timer);
		cancelAnimationFrame(raf);
		last = performance.now();
		if (run) raf = requestAnimationFrame(tick);
	}
	function repaint() {
		if (!running) draw();
	}
	function measure() {
		const width = canvas.clientWidth, height = canvas.clientHeight;
		if (!width || !height) return;
		const scale = Math.min(window.devicePixelRatio || 1, MAX_DPR), w = Math.round(width * scale), h = Math.round(height * scale);
		if (canvas.width !== w || canvas.height !== h) {
			canvas.width = w;
			canvas.height = h;
		}
		if (deep.w !== w || deep.h !== h) {
			Object.assign(deep, { w, h });
			bind(7, deep.texture);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.HALF_FLOAT, null);
			gl.bindFramebuffer(gl.FRAMEBUFFER, deep.buffer);
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, deep.texture, 0);
		}
		size = { width, height, scale, w, h, text: height - (copy.offsetTop + copy.offsetHeight), words: [height - (copy.offsetTop + copy.offsetHeight), height - copy.offsetTop] };
		draw();
	}

	slider?.addEventListener("input", () => {
		scrubbed = performance.now() + 900;
	});
	const resized = new ResizeObserver(measure);
	resized.observe(canvas);
	resized.observe(copy);
	new IntersectionObserver((entries) => {
		visible = entries[entries.length - 1].isIntersecting;
		setRunning();
	}).observe(canvas);
	document.addEventListener("visibilitychange", () => setRunning());
	window.addEventListener("oval-day-theme", repaint);
	measure();
	setRunning(true);
	return Promise.all([picture("clouds", true), season(seasonNow()).loading]).then(([made]) => {
		sky = made;
		repaint();
	});
}
