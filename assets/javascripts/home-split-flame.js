// The flame in the panel of the home page, in the colors of the page's theme. The panel is plain
// until then. Where it can't be drawn a still one from the stylesheet comes in instead.
import { mountFlame } from "./home-flame/scene.js?v=4";
import { parts } from "./home-flame/flame.js?v=4";

const panel = document.querySelector(".home-split__panel");
const colors = () => {
	const style = getComputedStyle(document.documentElement);
	return parts.map((part) => style.getPropertyValue(`--flame-${part}`).trim());
};
let flame = null;
try {
	flame = mountFlame({ canvas: panel.querySelector(".home-split__shader"), words: panel.querySelector(".home-split__copy"), colors: colors() });
} catch (error) {
	console.warn("The flame can't be drawn.", error);
}

if (flame) {
	panel.classList.add("is-lit");
	window.addEventListener("theme", () => flame.wear(colors()));
	window.__flame = flame; // to look at a given moment: __flame.at(seconds, [x, y])
} else panel.classList.add("is-still");
