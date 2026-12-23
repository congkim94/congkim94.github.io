// Live living-ascii at the bottom of the split intro panel. The source is a
// daylight photo of a tennis court by the sea; each day-phase gets a
// photographic grade, lit by the glow at the top of the panel. The photo's own
// sky is cut out: the panel's sky (home-split-shader.js) runs down behind it.
// Wind moves the sea and the palm only, see living-ascii/motion.js.
//
// Boot stays light: this file schedules after first paint, then dynamic-imports
// Three + living-ascii. Grade and map work run in a worker when the browser
// can host one; the WebGL frame loop stays on the page. Only the active
// day-phase is graded/mapped before the first frame; the rest fill in after.

const IMG = "/assets/images/home-v2/court-ascii.jpg?v=1";
const LOOP = 12;
const WIND = (18 * Math.PI) / 180;
const DENSITY = 1;
// Bright strokes over a darker glow, so the characters still read on the
// court. The overall exposure stays close to the photo. Only the palm, the
// lines, and the net are clear enough in direction to be drawn as strokes.
const STROKES = { lift: 0.96, highlightBoost: 1.4, strokeFrom: 0.6 };
const AMP = 1;
const PREP_WORKER = "/assets/javascripts/living-ascii/prep.worker.js?v=15";

const page = document.querySelector("body.home-split");
const host = document.querySelector(".home-split__ascii");
const canvas = document.getElementById("home-split-ascii");
const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!page || !host || !canvas) {
	// Markup missing — nothing to mount.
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

function canUsePrepWorker() {
	return (
		typeof Worker === "function" &&
		typeof createImageBitmap === "function" &&
		typeof OffscreenCanvas === "function"
	);
}

function currentPhase() {
	const key = document.documentElement.dataset.timeOfDay || "noon";
	return key;
}

async function boot() {
	const [THREE, mapsMod, fieldMod, postMod, gradeMod, surfaceMod, motionMod, sceneMod] = await Promise.all([
		import("/assets/javascripts/vendor/three.module.js"),
		import("./living-ascii/maps.js?v=9"),
		import("./living-ascii/field.js?v=14"),
		import("./living-ascii/post.js?v=16"),
		import("./living-ascii/grade.js?v=15"),
		import("./living-ascii/surface.js?v=1"),
		import("./living-ascii/motion.js?v=15"),
		import("./living-ascii/scene.js?v=6"),
	]);
	const { loadImage, deriveMaps, mapsFromData } = mapsMod;
	const { buildField } = fieldMod;
	const { makePost } = postMod;
	const { PHASES, cropTo, resolvePhase } = gradeMod;
	const { releaseBitmap } = surfaceMod;
	const { sceneMap } = motionMod;
	const { FOCUS } = sceneMod;

	const renderer = new THREE.WebGLRenderer({
		canvas,
		antialias: false,
		powerPreference: "high-performance",
		alpha: true,
		preserveDrawingBuffer: true,
	});
	renderer.setPixelRatio(1);

	let W = 0;
	let H = 0;
	let field = null;
	let post = null;
	let variants = {};
	let active = null;
	let running = false;
	let frame = 0;
	let raf = 0;
	let buildGen = 0;
	let idleId = null;
	let worker = null;
	let source = null;
	let cropRef = null;
	const start = performance.now();
	const pending = new Map();

	// Reduced motion gets one still frame, redrawn only when the day theme changes.
	function phase() {
		if (!motionOk) return 0;
		return (((performance.now() - start) / 1000) % LOOP) / LOOP;
	}

	function releaseVariants() {
		for (const variant of Object.values(variants)) {
			releaseBitmap(variant.image);
			if (variant.maps && variant.maps.tex) variant.maps.tex.dispose();
		}
		variants = {};
	}

	function textureImage(image) {
		if (typeof ImageBitmap === "undefined" || !(image instanceof ImageBitmap)) return image;
		const surface = document.createElement("canvas");
		surface.width = image.width;
		surface.height = image.height;
		surface.getContext("2d").drawImage(image, 0, 0);
		releaseBitmap(image);
		return surface;
	}

	function remember(key, image, maps, light) {
		variants[key] = { image: textureImage(image), maps, light };
		return variants[key];
	}

	function buildLocalVariant(key) {
		const phaseKey = resolvePhase(key);
		if (variants[phaseKey]) return variants[phaseKey];
		if (!cropRef || !PHASES[phaseKey]) return null;
		const graded = PHASES[phaseKey].grade(cropRef);
		return remember(phaseKey, graded, deriveMaps(graded), PHASES[phaseKey].light);
	}

	function waiterKey(type, gen, phase) {
		return type === "boot" ? `boot:${gen}` : `fill:${gen}:${phase || ""}`;
	}

	function askWorker(type, payload) {
		return new Promise((resolve, reject) => {
			if (!worker) {
				reject(new Error("prep worker missing"));
				return;
			}
			const key = waiterKey(type, payload.gen, payload.phase);
			const waiters = pending.get(key) || [];
			waiters.push({ resolve, reject });
			pending.set(key, waiters);
			worker.postMessage({ type, ...payload });
		});
	}

	function settle(key, value, error) {
		const waiters = pending.get(key);
		if (!waiters) return;
		pending.delete(key);
		for (const waiter of waiters) {
			if (error) waiter.reject(error);
			else waiter.resolve(value);
		}
	}

	function dropPending(error) {
		for (const waiters of pending.values()) {
			for (const waiter of waiters) waiter.reject(error);
		}
		pending.clear();
	}

	function onWorkerMessage(event) {
		const msg = event.data || {};
		if (msg.gen !== buildGen) {
			releaseBitmap(msg.bitmap);
			return;
		}
		if (msg.type === "error") {
			const error = new Error(msg.message || "prep worker failed");
			settle(waiterKey("boot", msg.gen), null, error);
			settle(waiterKey("fill", msg.gen, msg.phase), null, error);
			return;
		}
		if (msg.type !== "ready" && msg.type !== "variant") return;
		const maps = mapsFromData(msg.map);
		const variant = remember(msg.phase, msg.bitmap, maps, msg.light);
		if (msg.type === "ready") {
			// rebuild() mounts a new field with this. The current field was built
			// for the old size, so it must not take the new image.
			settle(waiterKey("boot", msg.gen), variant);
			return;
		}
		settle(waiterKey("fill", msg.gen, msg.phase), variant);
		if (active !== msg.phase && resolvePhase(currentPhase()) === msg.phase) {
			applyTheme();
			draw();
		}
	}

	function startWorker() {
		worker = new Worker(PREP_WORKER, { type: "module" });
		worker.addEventListener("message", onWorkerMessage);
		worker.addEventListener("error", (event) => {
			dropPending(new Error(event.message || "prep worker failed"));
		});
	}

	function scheduleRemainingVariants(gen) {
		cancelIdle(idleId);
		const keys = Object.keys(PHASES).filter((key) => !variants[key]);
		if (!keys.length) {
			idleId = null;
			return;
		}

		let i = 0;
		const step = () => {
			if (gen !== buildGen) return;
			const key = keys[i++];
			if (!key) {
				idleId = null;
				return;
			}
			const done = () => {
				if (i < keys.length && gen === buildGen) idleId = whenIdle(step, 2000);
				else idleId = null;
			};
			if (worker) {
				askWorker("fill", { gen, phase: key }).then(done, done);
			} else {
				buildLocalVariant(key);
				done();
			}
		};
		idleId = whenIdle(step, 2000);
	}

	const isDark = () => document.documentElement.style.colorScheme === "dark";

	function applyTheme() {
		if (!field) return;
		post.setDark(isDark());
		const key = resolvePhase(currentPhase());
		const next = variants[key] || variants.noon;
		if (!next) {
			if (worker) askWorker("fill", { gen: buildGen, phase: key }).catch(() => {});
			return;
		}
		if (active === key) {
			field.setLight(next.light);
			return;
		}
		active = key;
		field.setMaps(next.image, next.maps);
		field.setLight(next.light);
		host.dataset.asciiPhase = key;
	}

	function mountField(variant, key) {
		if (field) {
			field.uniforms.tScene.value.dispose();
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
			image: variant.image,
			maps: variant.maps,
			sceneMap: sceneMap(W / H),
			width: W,
			height: H,
			wind: WIND,
			light: variant.light,
			amp: AMP,
			density: DENSITY,
		});
		post = makePost(renderer, W, H, field, STROKES);
		post.setDark(isDark());
		active = key;
		host.dataset.asciiPhase = key;
		host.classList.add("is-live");
	}

	async function rebuild(width, height) {
		W = even(width);
		H = even(height);
		if (W < 4 || H < 4) return;

		buildGen += 1;
		const gen = buildGen;
		cancelIdle(idleId);
		idleId = null;
		dropPending(new Error("prep superseded"));
		const previous = variants;
		variants = {};
		active = null;

		const key = resolvePhase(currentPhase());
		let variant;
		try {
			if (worker) {
				variant = await askWorker("boot", {
					gen,
					url: IMG,
					width: W,
					height: H,
					phase: key,
					focus: FOCUS,
				});
			} else {
				if (!source) source = await loadImage(IMG);
				cropRef = cropTo(source, W / H, FOCUS);
				variant = buildLocalVariant(key);
			}
		} catch (error) {
			if (gen !== buildGen) return;
			throw error;
		}
		if (gen !== buildGen || !variant) {
			for (const stale of Object.values(previous)) {
				releaseBitmap(stale.image);
				if (stale.maps && stale.maps.tex) stale.maps.tex.dispose();
			}
			return;
		}

		mountField(variant, key);
		for (const stale of Object.values(previous)) {
			releaseBitmap(stale.image);
			if (stale.maps && stale.maps.tex) stale.maps.tex.dispose();
		}
		scheduleRemainingVariants(gen);
	}

	// Fades the court in once it is drawn. home-split-shader.js watches these
	// classes and brings in the haze over the sea at the same time.
	function reveal() {
		if (!motionOk) {
			host.classList.add("is-revealed");
			return;
		}
		canvas.addEventListener("animationend", () => host.classList.replace("is-revealing", "is-revealed"), { once: true });
		host.classList.add("is-revealing");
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
		if (running || !motionOk) return;
		running = true;
		raf = requestAnimationFrame(tick);
	}

	function stopLoop() {
		running = false;
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
	}

	if (canUsePrepWorker()) {
		try {
			startWorker();
		} catch (error) {
			console.warn("Split living-ascii prep worker unavailable.", error);
			worker = null;
		}
	}

	const first = sizeFromHost();
	try {
		await rebuild(first.width, first.height);
	} catch (error) {
		if (!worker) throw error;
		console.warn("Split living-ascii prep worker failed; grading on the page.", error);
		worker.terminate();
		worker = null;
		dropPending(error);
		await rebuild(first.width, first.height);
	}
	draw();
	startLoop();
	reveal();

	const ro = new ResizeObserver(() => {
		const next = sizeFromHost();
		if (Math.abs(next.width - W) < 8 && Math.abs(next.height - H) < 8) return;
		rebuild(next.width, next.height)
			.then(() => draw())
			.catch((error) => {
				console.warn("Split living-ascii resize failed.", error);
			});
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
		releaseVariants();
		releaseBitmap(source);
		if (worker) worker.terminate();
		renderer.dispose();
	});
}
