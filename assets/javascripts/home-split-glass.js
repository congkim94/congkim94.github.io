// Puts the sheet of rippled glass on the home page's left panel. The panel is plain until it
// is ready. Where there is no WebGL2 it shows window light from the stylesheet instead.
import { mountGlass } from "./home-glass/scene.js?v=3";
import { ripple } from "./home-glass/ripple.js?v=5";
import { SHAPE as xinChao } from "./home-glass/shapes/xin-chao.js?v=1";
import { SHAPE as hello } from "./home-glass/shapes/hello.js?v=1";

const panel = document.querySelector(".home-split__panel");
const handle = document.querySelector(".home-split__glass");

function mount() {
	try {
		return mountGlass({
			canvas: document.getElementById("home-split-shader"),
			handle,
			copy: document.querySelector(".home-split__copy"),
			year: document.querySelector(".home-split__year"),
			piece: ripple({ shape: xinChao, other: hello }),
		});
	} catch (error) {
		console.warn("The glass panel is unavailable.", error);
		return false;
	}
}

if (panel && handle) {
	const lit = mount();
	handle.hidden = !lit;
	panel.classList.add(lit ? "is-lit" : "is-plain");
}
