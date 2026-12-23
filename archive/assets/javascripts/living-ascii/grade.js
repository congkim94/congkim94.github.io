// Day-phase grades for the court photo. Photography notes, not UI tokens:
// dawn    ~ blue hour, sky-lit only, >10kK, blue-green, low contrast
// sunrise ~ 3500K beam + cool skylight shadows (peach vs blue)
// noon    ~ 5300–5500K, full color, blue shade fill (source)
// sunset  ~ ~2000K, scarleter than sunrise, amber light, deeper midtones
// dusk    ~ afterglow, no direct sun: rose sky on the walls, violet shade
// evening ~ post-sunset blue hour, ozone-blue skylight, dark teal
import { createSurface } from "./surface.js";
import { LIGHT, PHOTO, rgb } from "./scene.js?v=6";

export const PHASES = {
	dawn: {
		light: (100 * Math.PI) / 180,
		grade: gradeDawn,
	},
	sunrise: {
		light: (155 * Math.PI) / 180,
		grade: gradeSunrise,
	},
	noon: {
		light: (130 * Math.PI) / 180,
		grade: gradeNoon,
	},
	sunset: {
		light: (25 * Math.PI) / 180,
		grade: gradeSunset,
	},
	dusk: {
		light: (60 * Math.PI) / 180,
		grade: gradeDusk,
	},
	evening: {
		light: (95 * Math.PI) / 180,
		grade: gradeEvening,
	},
};

export function resolvePhase(key) {
	return PHASES[key] ? key : "noon";
}

function clamp01(v) {
	return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(lo, hi, v) {
	const t = clamp01((v - lo) / (hi - lo));
	return t * t * (3 - 2 * t);
}

function luma(r, g, b) {
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function satToward(r, g, b, amount) {
	const y = luma(r, g, b);
	return [
		clamp01(y + (r - y) * amount),
		clamp01(y + (g - y) * amount),
		clamp01(y + (b - y) * amount),
	];
}

export function cropTo(img, aspect, [fx = 0.5, fy = 0.5]) {
	let w = img.width;
	let h = img.height;
	if (w / h > aspect) w = Math.round(h * aspect);
	else h = Math.round(w / aspect);
	const clamp = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5);
	const { canvas, ctx } = createSurface(w, h);
	ctx.drawImage(
		img,
		(img.width - w) * clamp(fx),
		(img.height - h) * clamp(fy),
		w,
		h,
		0,
		0,
		w,
		h
	);
	// Where the crop sits in the full photo, to find the horizon in it.
	canvas.photoTop = ((img.height - h) * clamp(fy)) / img.height;
	canvas.photoSpan = h / img.height;
	return canvas;
}

// Blue pixels above the horizon are sky. That leaves out the palm and the house.
// v is the height in the full photo: 0 top, 1 bottom.
function skyAt(r, b, v) {
	return smoothstep(0.05, 0.13, b - r) * (1 - smoothstep(PHOTO.horizon - 0.015, PHOTO.horizon + 0.005, v));
}

// Blue pixels between the horizon and the foot of the stone wall are sea.
function seaAt(r, b, v) {
	return smoothstep(0.06, 0.18, b - r) * smoothstep(PHOTO.horizon - 0.01, PHOTO.horizon + 0.005, v) * (1 - smoothstep(0.53, 0.56, v));
}

// Puts the panel's glow on a graded photo: its color falls on the lit surfaces,
// left to right as it does in the sky, and the sea mirrors it, most at the
// horizon. fall and mirror are how strongly. sat keeps the court as soft as the
// glow.
function lit(phase, { fall, mirror, sat = 1 }, grade) {
	const left = rgb(LIGHT[phase].highlight);
	const right = rgb(LIGHT[phase].warmth);
	const shine = rgb(LIGHT[phase].water);
	return (r, g, b, v, u) => {
		const out = satToward(...grade(r, g, b), sat);
		const y = luma(out[0], out[1], out[2]);
		const side = smoothstep(0.2, 0.7, u);
		const water = seaAt(r, b, v) * mirror * (1 - 0.75 * smoothstep(PHOTO.horizon, 0.53, v));
		const light = left.map((c, i) => c + (right[i] - c) * side);
		const level = luma(light[0], light[1], light[2]);
		const land = fall * smoothstep(0.15, 0.7, y);
		return out.map((c, i) => {
			const fallen = c + (c * (light[i] / level) - c) * land;
			return fallen + (shine[i] - fallen) * water;
		});
	};
}

// Grades the color and writes the sky into alpha: 0.5 sky, 1 land. The upper
// half of the range is enough, and keeps the color intact when it is premultiplied.
// fn gets a pixel's color and its place in the full photo, down then across.
function mapPixels(src, fn) {
	const { canvas, ctx } = createSurface(src.width, src.height);
	ctx.drawImage(src, 0, 0);
	const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
	const px = data.data;
	const { photoTop = 0, photoSpan = 1 } = src;
	const rowBytes = canvas.width * 4;
	for (let i = 0; i < px.length; i += 4) {
		const v = photoTop + (Math.floor(i / rowBytes) / canvas.height) * photoSpan;
		const u = (i % rowBytes) / rowBytes;
		const sky = skyAt(px[i] / 255, px[i + 2] / 255, v);
		const out = fn(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255, v, u);
		px[i] = Math.round(clamp01(out[0]) * 255);
		px[i + 1] = Math.round(clamp01(out[1]) * 255);
		px[i + 2] = Math.round(clamp01(out[2]) * 255);
		px[i + 3] = Math.round((1 - 0.5 * sky) * 255);
	}
	ctx.putImageData(data, 0, 0);
	return canvas;
}

// Noon source — clear daylight. The strokes darken and grey the photo a little,
// so color and exposure go up here, a little past it: the panel around the
// court is bright. BRIGHT below 1 lifts the shadows and midtones most, which
// lightens the scene without pushing the red court into neon.
const BRIGHT = 0.84;

function gradeNoon(src) {
	return mapPixels(src, lit("noon", { fall: 0.16, mirror: 0.5, sat: 0.96 }, (r, g, b) => {
		let [sr, sg, sb] = satToward(r ** BRIGHT * 1.08, g ** BRIGHT * 1.08, b ** BRIGHT * 1.08, 1.22);
		const y = luma(sr, sg, sb);
		// Highlights pick up a little sun, then roll off so the white walls
		// and lines don't clip.
		if (y > 0.55) {
			sr = clamp01(sr * 1.01 + 0.008);
			sg = clamp01(sg * 1.02 + 0.005);
			sb = clamp01(sb * 0.97);
		}
		if (y > 0.72) {
			const t = (y - 0.72) / 0.28;
			const keep = 1 - t * t * 0.1;
			sr *= keep;
			sg *= keep;
			sb *= keep;
		}
		return [sr, sg, sb];
	}));
}

// Dawn / pre-sunrise blue hour: sky is the only light (>10kK). Colors go
// cooler, darker, lower contrast, toward the teal of the dawn glow.
function gradeDawn(src) {
	return mapPixels(src, lit("dawn", { fall: 0.12, mirror: 0.5 }, (r, g, b) => {
		const y = luma(r, g, b);
		const [sr, sg, sb] = satToward(r, g, b, 0.7);
		const gain = 0.72 + y * 0.16;
		return [
			(y * 0.2 + sr * 0.6 + 0.02) * gain,
			(y * 0.4 + sg * 0.46 + 0.06) * gain,
			(y * 0.46 + sb * 0.46 + 0.11) * gain,
		];
	}));
}

// Golden light on the lit surfaces, cool skylight left in the shade. warm is
// what the beam does to white, so walls and lines go peach instead of yellow.
function lowSun({ warm, lift, cool, dim }) {
	return (r, g, b) => {
		const beam = clamp01((luma(r, g, b) - 0.18) / 0.5);
		const shade = 1 - beam;
		return [
			(r * (1 + (warm[0] - 1) * beam) + lift * beam) * (1 - cool * shade) * dim,
			g * (1 + (warm[1] - 1) * beam) * (1 - cool * 0.5 * shade) * dim,
			(b * (1 + (warm[2] - 1) * beam) + cool * 0.3 * shade) * dim,
		];
	};
}

// Sunrise: ~3500K beam, soft and clear.
function gradeSunrise(src) {
	return mapPixels(src, lit("sunrise", { fall: 0.16, mirror: 0.62, sat: 0.76 }, lowSun({ warm: [1.08, 0.95, 0.8], lift: 0.05, cool: 0.14, dim: 1 })));
}

// Sunset: ~2000K, redder and deeper than sunrise.
function gradeSunset(src) {
	return mapPixels(src, lit("sunset", { fall: 0.16, mirror: 0.68, sat: 0.76 }, lowSun({ warm: [1.14, 0.82, 0.68], lift: 0.09, cool: 0.16, dim: 0.94 })));
}

// Dusk: the sun has gone and the rose sky is the light. Bright surfaces keep the
// rose, and the shade goes violet.
function gradeDusk(src) {
	return mapPixels(src, lit("dusk", { fall: 0.16, mirror: 0.55 }, (r, g, b) => {
		const y = luma(r, g, b);
		const [sr, sg, sb] = satToward(r, g, b, 0.72);
		const gain = 0.6 + y * 0.26;
		return [
			(y * 0.4 + sr * 0.5 + 0.05) * gain,
			(y * 0.3 + sg * 0.42 + 0.035) * gain,
			(y * 0.44 + sb * 0.4 + 0.1) * gain,
		];
	}));
}

// Evening blue hour: ozone-blue skylight only, low contrast. Reds sink
// (Purkinje) but keep enough hue to tell the court from the grass.
function gradeEvening(src) {
	return mapPixels(src, lit("evening", { fall: 0.14, mirror: 0.45 }, (r, g, b) => {
		const y = luma(r, g, b);
		const [sr, sg, sb] = satToward(r, g, b, 0.75);
		const gain = 0.5 + y * 0.3;
		return [
			(y * 0.1 + sr * 0.5 + 0.02) * gain,
			(y * 0.4 + sg * 0.38 + 0.05) * gain,
			(y * 0.5 + sb * 0.4 + 0.1) * gain * 1.08,
		];
	}));
}
