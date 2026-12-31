// Day-phase grades for the grass photo. Photography notes, not UI tokens:
// dawn    ~ blue hour, sky-lit only, >10kK, blue-green, low contrast
// sunrise ~ 2000–3500K beam + cool skylight shadows (gold vs blue-violet)
// noon    ~ 5300–5500K, saturated yellow-green, blue shade fill (source)
// sunset  ~ ~2000K, scarleter than sunrise, amber blades, deeper midtones
// evening ~ post-sunset blue hour, ozone-blue skylight, dark teal grass
import { createSurface } from "./surface.js";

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
	return canvas;
}

function mapPixels(src, fn) {
	const { canvas, ctx } = createSurface(src.width, src.height);
	ctx.drawImage(src, 0, 0);
	const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
	const px = data.data;
	for (let i = 0; i < px.length; i += 4) {
		const out = fn(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255);
		px[i] = Math.round(clamp01(out[0]) * 255);
		px[i + 1] = Math.round(clamp01(out[1]) * 255);
		px[i + 2] = Math.round(clamp01(out[2]) * 255);
	}
	ctx.putImageData(data, 0, 0);
	return canvas;
}

// Noon source — keep photographic daylight greens (slight yellow-green hit,
// blue fill in shade). Mild contrast only.
function gradeNoon(src) {
	return mapPixels(src, (r, g, b) => {
		let [sr, sg, sb] = satToward(r, g, b, 1.06);
		const y = luma(sr, sg, sb);
		// Tip highlights pick up a little chlorophyll yellow under noon sun,
		// then roll off so wave crests don't clip.
		if (y > 0.55) {
			sr = clamp01(sr * 1.01 + 0.008);
			sg = clamp01(sg * 1.02 + 0.005);
			sb = clamp01(sb * 0.97);
		}
		if (y > 0.72) {
			const t = (y - 0.72) / 0.28;
			const keep = 1 - t * t * 0.28;
			sr *= keep;
			sg *= keep;
			sb *= keep;
		}
		return [sr, sg, sb];
	});
}

// Dawn / pre-sunrise blue hour: sky is the only light (>10kK). Greens go
// cooler, darker, lower contrast — silvery blue-green, not UI purple.
function gradeDawn(src) {
	return mapPixels(src, (r, g, b) => {
		const y = luma(r, g, b);
		let [sr, sg, sb] = satToward(r, g, b, 0.55);
		// Lift blue, pull red; flatten contrast toward a cool mid.
		sr = clamp01(y * 0.42 + sr * 0.28 + 0.04);
		sg = clamp01(y * 0.5 + sg * 0.38 + 0.05);
		sb = clamp01(y * 0.48 + sb * 0.42 + 0.1);
		const outY = luma(sr, sg, sb);
		const gain = 0.62 + outY * 0.22;
		return [sr * gain, sg * gain, sb * gain * 1.05];
	});
}

// Sunrise golden hour: warm ~2–3.5kK beam on lit blades, cool skylight in
// shade (gold vs blue-violet). Keep greens from going fully yellow.
function gradeSunrise(src) {
	return mapPixels(src, (r, g, b) => {
		const y = luma(r, g, b);
		let sr = r;
		let sg = g;
		let sb = b;
		const lit = clamp01((y - 0.22) / 0.5);
		const shade = 1 - lit;
		// Warm beam on lit grass — honey / straw tips.
		sr = clamp01(sr * (1 + 0.42 * lit) + 0.12 * lit);
		sg = clamp01(sg * (1 + 0.18 * lit) + 0.06 * lit);
		sb = clamp01(sb * (1 - 0.48 * lit));
		// Cool violet-blue fill in shade.
		sr = clamp01(sr * (1 - 0.22 * shade) + 0.03 * shade);
		sg = clamp01(sg * (1 - 0.06 * shade) + 0.04 * shade);
		sb = clamp01(sb * (1 + 0.32 * shade) + 0.1 * shade);
		return satToward(sr, sg, sb, 1.08);
	});
}

// Sunset: scarleter / amber than sunrise, greens desaturate toward brown-
// olive, lit tips go amber-rose, shade stays cool. Lower overall level.
function gradeSunset(src) {
	return mapPixels(src, (r, g, b) => {
		const y = luma(r, g, b);
		let sr = r;
		let sg = g;
		let sb = b;
		const lit = clamp01((y - 0.22) / 0.5);
		const shade = 1 - lit;
		sr = clamp01(sr * (1 + 0.4 * lit) + 0.12 * lit);
		sg = clamp01(sg * (1 + 0.02 * lit) + 0.02 * lit);
		sb = clamp01(sb * (1 - 0.48 * lit));
		// Midtones lose chlorophyll punch → olive / brown-green.
		sr = clamp01(sr * 0.92 + y * 0.1);
		sg = clamp01(sg * 0.88 + y * 0.08);
		sb = clamp01(sb * 0.78 + 0.05 * shade);
		sr = clamp01(sr * (1 - 0.12 * shade));
		sg = clamp01(sg * (1 - 0.08 * shade));
		sb = clamp01(sb * (1 + 0.18 * shade) + 0.05 * shade);
		const dim = 0.82;
		return [sr * dim, sg * dim, sb * dim];
	});
}

// Evening blue hour: ozone-blue skylight only. Dark teal / indigo grass,
// reds collapse (Purkinje), low contrast.
function gradeEvening(src) {
	return mapPixels(src, (r, g, b) => {
		const y = luma(r, g, b);
		let [sr, sg, sb] = satToward(r, g, b, 0.45);
		sr = clamp01(y * 0.22 + sr * 0.18 + 0.02);
		sg = clamp01(y * 0.38 + sg * 0.32 + 0.04);
		sb = clamp01(y * 0.48 + sb * 0.4 + 0.1);
		const gain = 0.38 + y * 0.28;
		return [sr * gain, sg * gain * 1.05, sb * gain * 1.18];
	});
}
