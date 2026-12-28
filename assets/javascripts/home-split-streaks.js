// The panel of streaks.html: plain, until someone presses it and pulls light out. In the colors of the theme.
import { mountStreaks, parts } from "./home-streaks/scene.js?v=1";

const panel = document.querySelector(".home-split__panel"), canvas = panel.querySelector(".home-split__shader");
// The flame of Cocoa grows darker where it is hotter, which would look like a burn here.
const LIGHT = { cocoa: { smoke: "#e39c58", haze: "#c06f33", hot: "#a34a1e", gold: "#ffb45e", white: "#fff6e2" } };
const colors = () => {
	const style = getComputedStyle(document.documentElement), own = LIGHT[document.documentElement.dataset.theme] || {};
	return parts.map((part) => own[part] || style.getPropertyValue(`--flame-${part}`).trim());
};
const streaks = mountStreaks({ canvas, words: panel.querySelector(".home-split__copy"), colors: colors() });

if (streaks) {
	panel.classList.add("is-lit");
	window.addEventListener("theme", () => streaks.wear(colors()));
	window.__streaks = streaks;

	const place = ({ clientX, clientY }) => { const edge = canvas.getBoundingClientRect(); return [clientX - edge.left, clientY - edge.top]; };
	const isTaken = (target) => target.closest("a, button, input, label, p"); // links, the switch, and words that can be selected
	let pulling = false;
	const release = () => { if (pulling) streaks.release(); pulling = false; };

	panel.addEventListener("pointerdown", (event) => {
		if (event.pointerType === "touch" || event.button || isTaken(event.target)) return;
		pulling = true;
		streaks.press(place(event));
	});
	panel.addEventListener("mousedown", (event) => { if (!isTaken(event.target)) event.preventDefault(); }); // or it would select the words it passes
	window.addEventListener("pointermove", (event) => { if (pulling && event.pointerType !== "touch") streaks.drag(place(event)); });
	window.addEventListener("pointerup", (event) => { if (event.pointerType !== "touch") release(); });
	window.addEventListener("pointercancel", (event) => { if (event.pointerType !== "touch") release(); });

	// A finger can also be there to scroll. It pulls when it goes across, or when it was held for a moment first.
	const HELD = 170, MOVED = 7; // ms and px
	let start = null, grips = false;
	panel.addEventListener("touchstart", ({ touches, target, timeStamp }) => {
		if (touches.length > 1 || isTaken(target)) return release();
		start = { x: touches[0].clientX, y: touches[0].clientY, when: timeStamp };
		grips = false;
		pulling = true;
		streaks.press(place(touches[0]));
	}, { passive: true });
	panel.addEventListener("touchmove", (event) => {
		if (!pulling) return;
		if (!grips) {
			const across = Math.abs(event.touches[0].clientX - start.x), down = Math.abs(event.touches[0].clientY - start.y);
			if (Math.hypot(across, down) < MOVED) return;
			if (down > across && event.timeStamp - start.when < HELD) return release();
			grips = true;
		}
		if (event.cancelable) event.preventDefault();
		streaks.drag(place(event.touches[0]));
	}, { passive: false });
	for (const type of ["touchend", "touchcancel"]) panel.addEventListener(type, release);
}
