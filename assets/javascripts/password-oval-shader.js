const page = document.querySelector(".gate-page");
const canvas = document.getElementById("gate-oval-shader");

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Watercolor on Paper 3 needs WebGPU. Without it, the still oval stays.
if (page && canvas && navigator.gpu && motionOk) {
	canvas.style.width = "100%";
	canvas.style.height = "100%";

	const gradientId = "idmnj829dad4e2znhfh";
	let shader;
	const applyDayTheme = (colors) => {
		if (!shader || !colors) return;
		shader.update(gradientId, {
			colorA: colors.paper,
			colorB: colors.paperB,
			colorC: colors.warmth,
			colorD: colors.paperD,
			colorE: colors.highlight,
		});
	};
	window.addEventListener("oval-day-theme", (event) => applyDayTheme(event.detail));

	try {
		const { createShader } = await import("./shaders-js.js?v=2");
		shader = await createShader(canvas, {
			components: [
				{
					type: "MultiPointGradient",
					id: gradientId,
					props: {
						colorA: "#e6f5ef",
						colorB: "#e6f5ef",
						colorC: "#ffa861",
						colorD: "#e6f5ef",
						colorE: "#ffdb4d",
						positionA: { x: 0.24, y: 0.08 },
						positionB: { x: 0.81, y: 0.19 },
						positionC: { x: 0.68, y: 0.64 },
						positionD: { x: 0.35, y: 1 },
						positionE: { x: 0.23, y: 0.48 },
						smoothness: 2.1,
					},
				},
				{
					type: "WaveDistortion",
					id: "idmnj82qycixav782fm",
					props: {
						angle: 196,
						frequency: 0.8,
						strength: 0.45,
						speed: 1.5,
					},
				},
				{
					type: "Liquify",
					id: "idmnj8439jww4padfya",
					props: {
						damping: 0.7,
						radius: 1.5,
						stiffness: 15,
					},
				},
				{
					type: "Paper",
					id: "idmnj83b5954tzc41gk",
					props: {
						displacement: 1,
						grainScale: 0.1,
						roughness: 0.1,
						seed: 26,
					},
				},
				{
					type: "FilmGrain",
					id: "idmnj835n6dmajlns09",
					props: {
						strength: 0.4,
					},
				},
			],
		});

		applyDayTheme(window.__ovalDayTheme);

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

		window.addEventListener("pagehide", function () {
			shader.destroy();
		});
	} catch (error) {
		console.warn("Password oval shader unavailable.", error);
	}
}
