// The home page's left panel as a window with a view: a meadow, one old tree and the weather
// outside. It is a second direction next to the window's shadow (home-split-leaves.js), and
// shows with ?look=view in the address. Where it can't be drawn the panel falls back to the
// plain window light from the stylesheet.
import { mountView } from "./home-view/view.js?v=1";

const panel = document.querySelector(".home-split__panel");

async function mount() {
	const plain = (error) => {
		console.warn("The view is unavailable.", error);
		panel.classList.add("is-plain");
	};
	try {
		const ready = mountView({
			canvas: document.getElementById("home-split-shader"),
			copy: document.querySelector(".home-split__copy"),
			onReady: () => panel.classList.add("is-lit", "is-view"),
		});
		if (!ready) return plain("No WebGL2.");
		await ready;
	} catch (error) {
		plain(error);
	}
}

if (panel) mount();
