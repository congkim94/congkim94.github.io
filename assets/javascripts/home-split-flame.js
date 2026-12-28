// The flame in the panel of the home page, in the colors of the page's theme. Where it can't be drawn
// the panel shows a still one from the stylesheet.
import { mountFlame } from "./home-flame/scene.js?v=1";
import { parts } from "./home-flame/flame.js?v=1";

const panel = document.querySelector(".home-split__panel");
const colors = () => {
	const style = getComputedStyle(document.documentElement);
	return parts.map((part) => style.getPropertyValue(`--flame-${part}`).trim());
};
const flame = mountFlame({ canvas: panel.querySelector(".home-split__shader"), words: panel.querySelector(".home-split__copy"), colors: colors() });

if (flame) {
	panel.classList.add("is-lit");
	window.addEventListener("theme", () => flame.wear(colors()));
	window.__flame = flame; // to look at a given moment: __flame.at(seconds, [x, y])
}
