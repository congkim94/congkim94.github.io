// Moving gradients in the left panel of the split home page. The page says which set it shows. Where
// they can't be drawn the panel shows a still one from the stylesheet.
//
// A set with a shape that has been chosen shows that one, in the colors of the page's theme. ?explore in
// the address is for the other shapes and colors.
import { mountGradient } from "./home-gradient/gradient.js?v=12";
import { showPicker, asked } from "./home-picker.js?v=5";

const panel = document.querySelector(".home-split__panel"), root = document.documentElement;
const { default: set } = await (panel.dataset.gradient === "ember" ? import("./home-gradient/ember.js?v=10") : import("./home-gradient/dawn.js?v=1"));
const gradient = mountGradient({ canvas: panel.querySelector(".home-split__shader"), words: panel.querySelector(".home-split__copy"), set });

if (gradient) {
	panel.classList.add("is-lit");
	if (set.chosen && !new URLSearchParams(location.search).has("explore")) {
		wearTheme();
		window.addEventListener("theme", wearTheme);
	} else explore();
	window.__gradient = gradient; // to look at a given moment: __gradient.at(seconds, [x, y])
}

// The colors of the flame, from _themes.scss: uRoom is --flame-room.
function wearTheme() {
	const style = getComputedStyle(root);
	gradient.wear(set.chosen, set.parts.map((part) => style.getPropertyValue(`--flame-${part.slice(1).toLowerCase()}`).trim()));
}

function explore() {
	const named = (all) => Object.entries(all).map(([key, one]) => [key, one.name, set.swatch && one.tones && set.swatch(one.tones)]), moves = named(set.moves), colors = named(set.colors);
	const chosen = { move: asked("move", moves), color: asked("color", colors) };
	const put = () => gradient.wear(chosen.move, chosen.color);
	showPicker([["move", "Movement", moves], ["color", "Color", colors]], chosen, put);
	put();
}
