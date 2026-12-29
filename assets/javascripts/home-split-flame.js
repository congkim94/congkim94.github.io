// The flame in the panel of the home page, in the colors of the page's theme. The panel is plain
// until then. Where it can't be drawn a still one from the stylesheet comes in instead.
import { mountFlame } from "./home-flame/scene.js?v=5";
import { parts } from "./home-flame/flame.js?v=4";

// signal: ends it, when another experience takes its place (experiences.js).
export function enter({ panel, canvas, signal }) {
	const colors = () => {
		const style = getComputedStyle(document.documentElement);
		return parts.map((part) => style.getPropertyValue(`--flame-${part}`).trim());
	};
	let flame = null;
	try {
		flame = mountFlame({ canvas, words: panel.querySelector(".home-split__copy"), colors: colors(), signal });
	} catch (error) {
		console.warn("The flame can't be drawn.", error);
	}
	if (flame) {
		panel.classList.add("is-lit");
		window.addEventListener("theme", () => flame.wear(colors()), { signal });
		window.__flame = flame; // to look at a given moment: __flame.at(seconds, [x, y])
	} else panel.classList.add("is-still");
}

// On a page where it is the only one it starts by itself.
if (!document.documentElement.dataset.experience) enter({ panel: document.querySelector(".home-split__panel"), canvas: document.querySelector(".home-split__shader") });
