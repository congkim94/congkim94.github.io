// Field: a field at the foot of the panel, drawn in moving letters and signs, and a glow at its top. Both go by the time of
// day (home-day.js). The photo of the field at noon is the source. Each time of day grades it like a photo, with
// colors of its own, not those of the page.
//
// It needs Three (~1.3MB), which is only loaded for it. The grading runs in a worker where there can be one. The
// time of day that is seen is graded before the first frame, and the others after it.
import { enterGlow } from "./home-ascii/glow.js?v=1";

const IMG = "/assets/images/home-v2/grass-ascii.jpg?v=8";
const LOOP = 12;
// Valley still — mountains + house with grass along the base.
const FOCUS = [0.5, 0.42];
const WIND = (18 * Math.PI) / 180;
const DENSITY = 1;
const AMP = 1;
const PREP_WORKER = "/assets/javascripts/home-ascii/prep.worker.js?v=1";

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// signal: ends it, when another experience takes its place (experiences.js).
export function enter({ panel, canvas: spare, signal }) {
	spare.remove(); // the glow and the field have canvases of their own
	enterGlow({ panel, signal });
	const host = Object.assign(document.createElement("figure"), { className: "home-split__ascii" });
	host.setAttribute("aria-hidden", "true");
	const canvas = Object.assign(document.createElement("canvas"), { className: "home-split__ascii-canvas" });
	host.append(canvas);
	panel.append(host);
	const still = () => host.classList.add("is-still");
	if (!motionOk) return still();
	whenIdle(() => {
		if (signal?.aborted) return;
		boot({ host, canvas, signal }).catch((error) => {
			if (signal?.aborted) return;
			console.warn("The ASCII field can't be drawn.", error);
			still();
		});
	}, 400);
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

async function boot({ host, canvas, signal }) {
	const [THREE, mapsMod, fieldMod, postMod, gradeMod, surfaceMod] = await Promise.all([
		import("/assets/javascripts/vendor/three.module.js"),
		import("./home-ascii/maps.js?v=9"),
		import("./home-ascii/field.js?v=9"),
		import("./home-ascii/post.js?v=9"),
		import("./home-ascii/grade.js?v=1"),
		import("./home-ascii/surface.js?v=1"),
	]);
	const { loadImage, deriveMaps, mapsFromData } = mapsMod;
	const { buildField } = fieldMod;
	const { makePost } = postMod;
	const { PHASES, cropTo, resolvePhase } = gradeMod;
	const { releaseBitmap } = surfaceMod;
	if (signal?.aborted) return;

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

	function phase() {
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
		if (msg.type === "ready") settle(waiterKey("boot", msg.gen), variant);
		else settle(waiterKey("fill", msg.gen, msg.phase), variant);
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

	function applyTheme() {
		if (!field) return;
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
			width: W,
			height: H,
			wind: WIND,
			light: variant.light,
			amp: AMP,
			density: DENSITY,
		});
		post = makePost(renderer, W, H, field);
		active = key;
		host.dataset.asciiPhase = key;
		host.classList.add("is-live");
		revealOnce();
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
		if (!signal?.aborted) scheduleRemainingVariants(gen);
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
		if (!worker || signal?.aborted) throw error;
		console.warn("Split living-ascii prep worker failed; grading on the page.", error);
		worker.terminate();
		worker = null;
		dropPending(error);
		await rebuild(first.width, first.height);
	}
	if (signal?.aborted) return end();
	draw();
	startLoop();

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

	// It rests where it isn't seen, also behind a case study.
	let visible = true;
	const covered = () => document.documentElement.classList.contains("is-case-open");
	const run = () => (visible && !document.hidden && !covered() ? startLoop() : stopLoop());
	const io = new IntersectionObserver(
		(entries) => {
			visible = entries[entries.length - 1].isIntersecting;
			run();
		},
		{ threshold: 0.05 }
	);
	io.observe(host);
	const behind = new MutationObserver(run);
	behind.observe(document.documentElement, { attributeFilter: ["class"] });

	document.addEventListener("visibilitychange", run, { signal });

	window.addEventListener("oval-day-theme", () => {
		applyTheme();
		draw();
	}, { signal });
	signal?.addEventListener("abort", () => {
		ro.disconnect();
		io.disconnect();
		behind.disconnect();
		end();
	});

	function end() {
		stopLoop();
		cancelIdle(idleId);
		buildGen += 1;
		dropPending(new Error("left"));
		releaseVariants();
		releaseBitmap(source);
		if (worker) worker.terminate();
		renderer.dispose();
	}
}
