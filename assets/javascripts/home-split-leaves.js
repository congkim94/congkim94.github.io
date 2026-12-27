// Puts window light with the shadow of a tree in it on the home page's left panel, and of
// snow or rain when there is any. It uses the same markup and styles as the rippled glass
// (home-split-glass.js). Where there is no WebGL2 the panel shows plain window light from
// the stylesheet instead.
import { mountGlass } from "./home-leaves/scene.js?v=13";
import { leaves } from "./home-leaves/leaves.js?v=21";

const panel = document.querySelector(".home-split__panel");
const handle = document.querySelector(".home-split__glass");

function mount() {
	try {
		return mountGlass({
			canvas: document.getElementById("home-split-shader"),
			handle, // stays hidden: there is nothing to pick up
			copy: document.querySelector(".home-split__copy"),
			year: document.querySelector(".home-split__year"),
			piece: leaves,
		});
	} catch (error) {
		console.warn("The window light is unavailable.", error);
		return null;
	}
}

if (panel && handle) {
	panel.classList.add(mount() ? "is-lit" : "is-plain");
}
