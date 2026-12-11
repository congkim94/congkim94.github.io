const page = document.querySelector("body.home-split");
const canvas = document.getElementById("home-split-shader");
const field = document.querySelector(".home-split__field");
const disc = document.querySelector(".home-split__disc");

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const gradientId = "idmnj829dad4e2znhfh";
const waveId = "idmnj82qycixav782fm";
const paperId = "idmnj83b5954tzc41gk";
const grainId = "idmnj835n6dmajlns09";

const noon = {
	colorA: "#e6f5ef",
	colorB: "#ffa861",
	colorC: "#ffdb4d",
};

const eveningColors = {
	colorA: "#1a2744",
	colorB: "#7aa4d0",
	colorC: "#34507a",
};

// Glow only lights the top of the intro rail. Keep the disc near that
// footprint so the WebGPU buffer stays small; CSS scale recovers soft spill,
// and blur hides the upscale. Target ~1.1× panel width, not full-bleed.
const size = {
	width: 100,
	height: 200,
	// Layout size drives the WebGPU buffer. Scale restores ~110% visual spill.
	disc: 50,
	scale: 2.2,
	shift: -28,
	blur: 28,
	maskY: 82,
};

const look = {
	gradient: {
		...currentColors(window.__ovalDayTheme),
		positionA: { x: 0.6, y: 0.82 },
		positionB: { x: 0.51, y: 0.59 },
		positionC: { x: 0.23, y: 0.48 },
		smoothness: 1.3,
	},
	wave: { angle: 52, frequency: 0.8, strength: 0.45, speed: 0.38 },
	paper: { displacement: 1, grainScale: 0.1, roughness: 0.1, seed: 26 },
	grain: { strength: 0.4 },
};

function themeColors(colors) {
	if (!colors) return noon;
	return {
		colorA: colors.paper || noon.colorA,
		colorB: colors.warmth || noon.colorB,
		colorC: colors.highlight || noon.colorC,
	};
}

function currentColors(colors) {
	if (document.documentElement.dataset.timeOfDay === "evening") {
		return { ...eveningColors };
	}
	return themeColors(colors);
}

function applySize() {
	const panel = document.querySelector(".home-split__panel");
	const glow = field.parentElement;
	if (!panel || !glow) return;
	field.style.left = "0";
	field.style.transform = "none";
	field.style.width = size.width + "%";
	field.style.height = size.height + "px";
	field.style.filter = "none";
	// Fade to nothing inside the field. A clip on the box reads as a hard edge.
	const reach = Math.max(70, Math.min(100, size.maskY));
	const vertical = "linear-gradient(to bottom, #000 0%, rgba(0,0,0,0.5) 36%, transparent " + reach + "%)";
	field.style.maskImage = vertical;
	field.style.webkitMaskImage = vertical;
	field.style.maskComposite = "add";
	field.style.webkitMaskComposite = "source-over";
	disc.style.width = size.disc + "%";
	disc.style.left = "50%";
	disc.style.filter = "blur(" + size.blur + "px)";
	disc.style.transform =
		"translate(-50%, " + size.shift + "%) scale(" + size.scale + ")";
}

function themeGradient(colors) {
	const next = currentColors(colors);
	Object.assign(look.gradient, next);
	return next;
}

function applyShader() {
	if (!shader) return;
	const gradient = look.gradient;
	// MultiPointGradient always blends five points. Park D and E on A so
	// only three colors shape the light.
	shader.update(gradientId, {
		colorA: gradient.colorA,
		colorB: gradient.colorB,
		colorC: gradient.colorC,
		colorD: gradient.colorA,
		colorE: gradient.colorA,
		positionA: gradient.positionA,
		positionB: gradient.positionB,
		positionC: gradient.positionC,
		positionD: gradient.positionA,
		positionE: gradient.positionA,
		smoothness: gradient.smoothness,
	});
	shader.update(waveId, look.wave);
	shader.update(paperId, look.paper);
	shader.update(grainId, look.grain);
}

let shader;

if (page && canvas && field && disc) {
	themeGradient(window.__ovalDayTheme);
	applySize();

	window.addEventListener("oval-day-theme", function (event) {
		themeGradient(event.detail);
		applyShader();
	});
	window.addEventListener("resize", applySize);
	window.addEventListener("pagehide", function () {
		if (shader) shader.destroy();
	});

	if (navigator.gpu && motionOk) {
		canvas.style.width = "100%";
		canvas.style.height = "100%";

		try {
			const { createShader } = await import("./shaders-js.js?v=2");
			const gradient = look.gradient;
			shader = await createShader(canvas, {
				components: [
					{
						type: "MultiPointGradient",
						id: gradientId,
						props: {
							colorA: gradient.colorA,
							colorB: gradient.colorB,
							colorC: gradient.colorC,
							colorD: gradient.colorA,
							colorE: gradient.colorA,
							positionA: gradient.positionA,
							positionB: gradient.positionB,
							positionC: gradient.positionC,
							positionD: gradient.positionA,
							positionE: gradient.positionA,
							smoothness: gradient.smoothness,
						},
					},
					{ type: "WaveDistortion", id: waveId, props: look.wave },
					{ type: "Paper", id: paperId, props: look.paper },
					{ type: "FilmGrain", id: grainId, props: look.grain },
				],
			});

			applyShader();

			let frames = 0;
			const revealWhenDrawn = () => {
				frames += 1;
				if (frames < 3) {
					requestAnimationFrame(revealWhenDrawn);
					return;
				}
				page.classList.add("is-shader");
			};
			requestAnimationFrame(revealWhenDrawn);
		} catch (error) {
			console.warn("Split oval shader unavailable.", error);
		}
	}
}
