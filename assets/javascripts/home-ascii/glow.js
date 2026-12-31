// The glow at the top of the panel, in the colors of the time of day (home-day.js). Where there is WebGPU it moves,
// like light through paper. Elsewhere the one from the stylesheet stands still.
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

export async function enterGlow({ panel, signal }) {
	const glow = Object.assign(document.createElement("div"), { className: "home-split__glow" });
	glow.setAttribute("aria-hidden", "true");
	glow.innerHTML = '<div class="home-split__field"><div class="home-split__disc"><canvas class="home-split__light"></canvas></div></div>';
	panel.prepend(glow);
	const field = glow.firstElementChild, disc = field.firstElementChild, canvas = disc.firstElementChild;
	let shader = null;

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

	themeGradient(window.__ovalDayTheme);
	window.addEventListener("oval-day-theme", (event) => {
		themeGradient(event.detail);
		applyShader();
	}, { signal });
	signal?.addEventListener("abort", () => shader?.destroy());
	if (!navigator.gpu || !motionOk) return;
	try {
		const { createShader } = await import("../shaders-js.js?v=2");
		if (signal?.aborted) return;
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
		if (signal?.aborted) return shader.destroy();
		applyShader();
		// Shown once it has really drawn.
		let frames = 0;
		const seen = () => { if (++frames < 3) requestAnimationFrame(seen); else glow.classList.add("is-drawn"); };
		requestAnimationFrame(seen);
	} catch (error) {
		console.warn("The glow stands still.", error);
	}
}
