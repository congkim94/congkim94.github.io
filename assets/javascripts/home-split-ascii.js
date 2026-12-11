// Live living-ascii in the split intro rail. The noon photo is the source;
// each day-phase gets a photographic grass-field grade (color temp + foliage
// response), not the site UI palette.
//
// Boot stays light: this file schedules after first paint, then dynamic-imports
// Three + living-ascii. Only the active day-phase is graded/mapped before the
// first frame; the rest fill in during idle time.

const IMG = "/assets/images/home-v2/grass-ascii.jpg?v=7";
const LOOP = 12;
// Valley still — mountains + house with grass along the base.
const FOCUS = [0.5, 0.42];
const WIND = (18 * Math.PI) / 180;
const DENSITY = 0.8;
const AMP = 1.15;

// Kelvin / foliage notes (photography, not UI tokens):
// dawn    ~ blue hour, sky-lit only, >10kK, blue-green, low contrast
// sunrise ~ 2000–3500K beam + cool skylight shadows (gold vs blue-violet)
// noon    ~ 5300–5500K, saturated yellow-green, blue shade fill (source)
// sunset  ~ ~2000K, scarleter than sunrise, amber blades, deeper midtones
// evening ~ post-sunset blue hour, ozone-blue skylight, dark teal grass
const PHASES = {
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

const page = document.querySelector("body.home-split");
const host = document.querySelector(".home-split__ascii");
const canvas = document.getElementById("home-split-ascii");
const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!page || !host || !canvas) {
	// Markup missing — nothing to mount.
} else if (!motionOk) {
	host.classList.add("is-still");
} else {
	scheduleBoot();
}

function whenIdle(cb, timeout = 1200) {
	if (typeof window.requestIdleCallback === "function") {
		return window.requestIdleCallback((deadline) => cb(deadline), { timeout });
	}
	return window.setTimeout(() => cb({ timeRemaining: () => 16, didTimeout: true }), 1);
}

function cancelIdle(id) {
	if (id == null) return;
	if (typeof window.cancelIdleCallback === "function") {
		window.cancelIdleCallback(id);
	} else {
		window.clearTimeout(id);
	}
}

// Wait two frames so the poster and enter transition can commit, then idle
// before pulling Three (~1.3MB) and the living-ascii graph.
function scheduleBoot() {
	window.requestAnimationFrame(() => {
		window.requestAnimationFrame(() => {
			whenIdle(() => {
				boot().catch((error) => {
					console.warn("Split living-ascii unavailable.", error);
					host.classList.add("is-still");
				});
			}, 800);
		});
	});
}

function even(v) {
	return Math.max(2, Math.round(v / 2) * 2);
}

function clamp01(v) {
	return v < 0 ? 0 : v > 1 ? 1 : v;
}

function cropTo(img, aspect, [fx = 0.5, fy = 0.5]) {
	let w = img.width;
	let h = img.height;
	if (w / h > aspect) w = Math.round(h * aspect);
	else h = Math.round(w / aspect);
	const clamp = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5);
	const cv = document.createElement("canvas");
	cv.width = w;
	cv.height = h;
	cv.getContext("2d").drawImage(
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
	return cv;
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

function mapPixels(src, fn) {
	const cv = document.createElement("canvas");
	cv.width = src.width;
	cv.height = src.height;
	const ctx = cv.getContext("2d");
	ctx.drawImage(src, 0, 0);
	const data = ctx.getImageData(0, 0, cv.width, cv.height);
	const px = data.data;
	for (let i = 0; i < px.length; i += 4) {
		const out = fn(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255);
		px[i] = Math.round(clamp01(out[0]) * 255);
		px[i + 1] = Math.round(clamp01(out[1]) * 255);
		px[i + 2] = Math.round(clamp01(out[2]) * 255);
	}
	ctx.putImageData(data, 0, 0);
	return cv;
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

function currentPhase() {
	const key = document.documentElement.dataset.timeOfDay || "noon";
	return PHASES[key] ? key : "noon";
}

async function boot() {
	const [THREE, mapsMod, fieldMod, postMod] = await Promise.all([
		import("/assets/javascripts/vendor/three.module.js"),
		import("./living-ascii/maps.js?v=7"),
		import("./living-ascii/field.js?v=7"),
		import("./living-ascii/post.js?v=7"),
	]);
	const { loadImage, deriveMaps } = mapsMod;
	const { buildField } = fieldMod;
	const { makePost } = postMod;

	const source = await loadImage(IMG);
	const renderer = new THREE.WebGLRenderer({
		canvas,
		antialias: false,
		powerPreference: "high-performance",
		alpha: false,
		preserveDrawingBuffer: true,
	});
	renderer.setPixelRatio(1);

	let W = 0;
	let H = 0;
	let field = null;
	let post = null;
	let cropRef = null;
	let variants = {};
	let active = null;
	let running = false;
	let frame = 0;
	let raf = 0;
	let buildGen = 0;
	let idleId = null;
	const start = performance.now();

	function phase() {
		return (((performance.now() - start) / 1000) % LOOP) / LOOP;
	}

	function buildVariant(crop, key) {
		const graded = PHASES[key].grade(crop);
		return {
			image: graded,
			maps: deriveMaps(graded),
			light: PHASES[key].light,
		};
	}

	function ensureVariant(key) {
		if (variants[key]) return variants[key];
		if (!cropRef || !PHASES[key]) return null;
		variants[key] = buildVariant(cropRef, key);
		return variants[key];
	}

	function scheduleRemainingVariants(gen) {
		cancelIdle(idleId);
		const pending = Object.keys(PHASES).filter((key) => !variants[key]);
		if (!pending.length) {
			idleId = null;
			return;
		}

		let i = 0;
		const step = () => {
			if (gen !== buildGen) return;
			// One deriveMaps per idle slice — each is a multi-blur CPU hit.
			const key = pending[i++];
			if (key && !variants[key] && cropRef) {
				variants[key] = buildVariant(cropRef, key);
			}
			if (i < pending.length && gen === buildGen) {
				idleId = whenIdle(step, 2000);
			} else {
				idleId = null;
			}
		};
		idleId = whenIdle(step, 2000);
	}

	function applyTheme() {
		if (!field || !cropRef) return;
		const key = currentPhase();
		const next = ensureVariant(key) || ensureVariant("noon");
		if (!next) return;
		if (active === key) {
			field.setLight(next.light);
			return;
		}
		active = key;
		field.setMaps(next.image, next.maps);
		field.setLight(next.light);
		host.dataset.asciiPhase = key;
	}

	function rebuild(width, height) {
		W = even(width);
		H = even(height);
		if (W < 4 || H < 4) return;

		buildGen += 1;
		const gen = buildGen;
		cancelIdle(idleId);
		idleId = null;

		cropRef = cropTo(source, W / H, FOCUS);
		variants = {};
		active = null;

		const key = currentPhase();
		variants[key] = buildVariant(cropRef, key);
		const initial = variants[key];

		if (field) {
			field.scene.traverse((obj) => {
				if (obj.geometry) obj.geometry.dispose();
				if (obj.material) {
					const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
					mats.forEach((m) => m.dispose());
				}
			});
		}
		if (post && post.rt) {
			post.rt.dispose();
			post.rt = null;
		}

		renderer.setSize(W, H, false);
		field = buildField(renderer, {
			image: initial.image,
			maps: initial.maps,
			width: W,
			height: H,
			wind: WIND,
			light: initial.light,
			amp: AMP,
			density: DENSITY,
		});
		post = makePost(renderer, W, H, field);
		active = key;
		host.dataset.asciiPhase = key;
		host.classList.add("is-live");
		revealOnce();
		scheduleRemainingVariants(gen);
	}

	function revealOnce() {
		if (host.classList.contains("is-revealed") || host.classList.contains("is-revealing")) {
			return;
		}
		// Let the page enter settle a beat before the field wipes in.
		const delay = motionOk ? 420 : 0;
		window.setTimeout(() => {
			if (host.classList.contains("is-revealed") || host.classList.contains("is-revealing")) {
				return;
			}
			host.classList.add("is-revealing");
			let done = false;
			const finish = (event) => {
				if (done) return;
				if (event && event.type === "animationend") {
					if (event.target !== host) return;
					if (event.animationName !== "home-split-ascii-reveal") return;
				}
				done = true;
				window.clearTimeout(fallback);
				host.classList.remove("is-revealing");
				host.classList.add("is-revealed");
				host.removeEventListener("animationend", finish);
			};
			host.addEventListener("animationend", finish);
			const fallback = window.setTimeout(finish, 1100);
		}, delay);
	}

	function sizeFromHost() {
		const rect = host.getBoundingClientRect();
		const dpr = Math.min(window.devicePixelRatio || 1, 1.7);
		return {
			width: Math.max(2, Math.round(rect.width * dpr)),
			height: Math.max(2, Math.round(rect.height * dpr)),
		};
	}

	function draw() {
		if (!field || !post) return;
		field.update(phase());
		post.renderScene(frame++);
		post.output("ascii");
	}

	function tick() {
		if (!running) return;
		draw();
		raf = requestAnimationFrame(tick);
	}

	function startLoop() {
		if (running) return;
		running = true;
		raf = requestAnimationFrame(tick);
	}

	function stopLoop() {
		running = false;
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
	}

	const first = sizeFromHost();
	rebuild(first.width, first.height);
	draw();
	startLoop();

	const ro = new ResizeObserver(() => {
		const next = sizeFromHost();
		if (Math.abs(next.width - W) < 8 && Math.abs(next.height - H) < 8) return;
		rebuild(next.width, next.height);
		draw();
	});
	ro.observe(host);

	const io = new IntersectionObserver(
		(entries) => {
			const visible = entries.some((e) => e.isIntersecting);
			if (visible && !document.hidden) startLoop();
			else stopLoop();
		},
		{ threshold: 0.05 }
	);
	io.observe(host);

	document.addEventListener("visibilitychange", () => {
		if (document.hidden) stopLoop();
		else if (host.getBoundingClientRect().height > 0) startLoop();
	});

	window.addEventListener("oval-day-theme", () => {
		applyTheme();
		draw();
	});

	window.addEventListener("pagehide", () => {
		stopLoop();
		cancelIdle(idleId);
		buildGen += 1;
		ro.disconnect();
		io.disconnect();
		renderer.dispose();
	});
}
