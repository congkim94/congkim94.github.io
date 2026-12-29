// The panel with a sheet of rippled glass in window light, which goes by the time of day (home-day.js). Its light
// writes xin chào, and hello when it is pointed at.
import { mountGlass } from "./home-glass/scene.js?v=5";
import { ripple } from "./home-glass/ripple.js?v=7";
import { SHAPE as xinChao } from "./home-glass/shapes/xin-chao.js?v=1";
import { SHAPE as hello } from "./home-glass/shapes/hello.js?v=1";

const LABEL = "Sheet of rippled glass. Its light writes xin chào, and hello when you point at it. Drag it or use the arrow keys to move the light.";

// signal: ends it, when another experience takes its place (experiences.js).
export function enter({ panel, canvas, signal }) {
	// The part you can hold. The scene keeps it over the drawing.
	const handle = Object.assign(document.createElement("button"), { type: "button", className: "home-split__glass" });
	handle.setAttribute("aria-label", LABEL);
	panel.append(handle);
	let lit = false;
	try {
		lit = mountGlass({
			canvas, handle, signal,
			copy: panel.querySelector(".home-split__copy"),
			year: panel.querySelector(".home-split__year"),
			piece: ripple({ shape: xinChao, other: hello }),
		});
	} catch (error) {
		console.warn("The glass can't be drawn.", error);
	}
	if (!lit) handle.remove();
	panel.classList.add(lit ? "is-lit" : "is-still");
}
