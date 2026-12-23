// Puts window light with the shadow of a tree in it on the home page's left panel. It uses
// the same markup and styles as the rippled glass (home-split-glass.js).
import { mountGlass } from "./home-leaves/scene.js?v=1";
import { leaves } from "./home-leaves/leaves.js?v=1";

const panel = document.querySelector(".home-split__panel");
const handle = document.querySelector(".home-split__glass");
if (panel && handle) {
	try {
		const scene = mountGlass({
			canvas: document.getElementById("home-split-shader"),
			handle, // stays hidden: there is nothing to pick up
			copy: document.querySelector(".home-split__copy"),
			year: document.querySelector(".home-split__year"),
			piece: leaves,
		});
		panel.classList.toggle("is-lit", Boolean(scene));
	} catch (error) {
		console.warn("The window light is unavailable.", error);
	}
}
