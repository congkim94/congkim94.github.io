// Moving gradients in the left panel of the split home page, with a picker to try them. Where they
// can't be drawn the panel shows a still one from the stylesheet.
import { mountGradient, moves, colors } from "./home-gradient/gradient.js?v=1";
import { showPicker, asked } from "./home-picker.js?v=1";

const panel = document.querySelector(".home-split__panel");
const gradient = panel && mountGradient({ canvas: panel.querySelector(".home-split__shader"), words: panel.querySelector(".home-split__copy") });

if (gradient) {
	panel.classList.add("is-lit");
	const chosen = { move: asked("move", moves), color: asked("color", colors) };
	const put = () => gradient.wear(chosen.move, chosen.color);
	showPicker([["move", "Movement", moves], ["color", "Color", colors]], chosen, put);
	put();
	window.__gradient = gradient; // to look at a given moment: __gradient.at(seconds, [x, y])
}
