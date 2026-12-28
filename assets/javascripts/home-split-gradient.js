// Moving gradients in the left panel of the split home page, with a picker to try them. The page says
// which set it shows. Where they can't be drawn the panel shows a still one from the stylesheet.
import { mountGradient } from "./home-gradient/gradient.js?v=2";
import { showPicker, asked } from "./home-picker.js?v=2";

const panel = document.querySelector(".home-split__panel");
const { default: set } = await (panel.dataset.gradient === "ember" ? import("./home-gradient/ember.js?v=2") : import("./home-gradient/dawn.js?v=1"));
const gradient = mountGradient({ canvas: panel.querySelector(".home-split__shader"), words: panel.querySelector(".home-split__copy"), set });

if (gradient) {
	panel.classList.add("is-lit");
	const named = (all) => Object.entries(all).map(([key, one]) => [key, one.name, set.swatch && one.tones && set.swatch(one.tones)]), moves = named(set.moves), colors = named(set.colors);
	const chosen = { move: asked("move", moves), color: asked("color", colors) };
	const put = () => gradient.wear(chosen.move, chosen.color);
	showPicker([["move", "Movement", moves], ["color", "Color", colors]], chosen, put);
	put();
	window.__gradient = gradient; // to look at a given moment: __gradient.at(seconds, [x, y])
}
