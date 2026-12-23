// Puts the sheet of rippled glass on the home page's left panel. Until it is ready, and
// wherever there is no WebGL2, the panel shows plain window light from the stylesheet.
import { mountGlass } from "./home-glass/scene.js?v=1";
import { ripple } from "./home-glass/ripple.js?v=2";

const drawing = (file) => import(`./home-glass/shapes/${file}.js?v=1`).then(({ SHAPE }) => SHAPE);

const panel = document.querySelector(".home-split__panel");
const handle = document.querySelector(".home-split__glass");
if (panel && handle) {
	try {
		const [shape, other] = await Promise.all([drawing("xin-chao"), drawing("hello")]);
		const lit = mountGlass({
			canvas: document.getElementById("home-split-shader"),
			handle,
			copy: document.querySelector(".home-split__copy"),
			year: document.querySelector(".home-split__year"),
			piece: ripple({ shape, other }),
		});
		handle.hidden = !lit;
		panel.classList.toggle("is-lit", lit);
	} catch (error) {
		console.warn("The glass panel is unavailable.", error);
	}
}
