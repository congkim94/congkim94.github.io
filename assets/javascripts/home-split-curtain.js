// The panel of curtain.html: rings of light with light pouring down from them.
import { mountCurtain } from "./home-curtain/scene.js?v=12";

// signal: ends it, when another experience takes its place (experiences.js).
export function enter({ panel, canvas, signal }) {
	const style = getComputedStyle(document.documentElement);
	const color = (part) => { const hex = style.getPropertyValue(`--flame-${part}`).trim(); return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); };
	const curtain = mountCurtain({
		canvas,
		words: { blocks: ".home-split__copy p", icons: ".home-split__contact-icon", still: ".experiences__button", calm: ".home-split__copy" },
		room: color("room"),
		ink: color("ink"),
		signal,
	});
	if (curtain) {
		panel.classList.add("is-lit");
		window.__curtain = curtain;
	}
}

// On a page where it is the only one it starts by itself.
if (!document.documentElement.dataset.experience) enter({ panel: document.querySelector(".home-split__panel"), canvas: document.querySelector(".home-split__shader") });
