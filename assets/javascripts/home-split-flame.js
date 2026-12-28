// The flame in the panel of the home page, in the colors of the page's theme. Where it can't be drawn
// the panel shows a still one from the stylesheet. A page can ask for another picture (data-picture on the
// panel), which brings colors of its own.
import { mountPicture } from "./home-flame/scene.js?v=4";
import * as flame from "./home-flame/flame.js?v=4";

const panel = document.querySelector(".home-split__panel"), other = panel.dataset.picture;
const picture = other ? await import(`./home-flame/${other}.js?v=1`) : flame;
const colors = () => {
	const style = getComputedStyle(document.documentElement);
	return picture.parts.map((part) => picture.colors?.[part] || style.getPropertyValue(`--flame-${part}`).trim());
};
const mounted = mountPicture({ canvas: panel.querySelector(".home-split__shader"), words: panel.querySelector(".home-split__copy"), colors: colors(), picture });

if (mounted) {
	panel.classList.add("is-lit");
	window.addEventListener("theme", () => mounted.wear(colors()));
	window.__flame = mounted; // to look at a given moment: __flame.at(seconds, [x, y])
}
