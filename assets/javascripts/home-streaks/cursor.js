// The mouse pointer over the surface of Rift. It shows what can be done there: the arrow trembles in white light (cursor-arrow.js), and the surface
// cracks under its tip (cursor-cracks.js). On a press it tears along the crack, and the arrow trembles on. Who has torn it once knows, and then it fades.
//
// It is only loaded where there is a mouse. Without it, and wherever it can't be drawn, the pointer of the system is there.
import { motionOk } from "./cursor-surface.js?v=2";
import { createArrow } from "./cursor-arrow.js?v=2";
import { createCracks } from "./cursor-cracks.js?v=2";

const CATCHES = 450; // ms after the hand has let go until the surface cracks again, as the tear closes until then
const AGAIN = 120; // ms until it is looked again if the letters are back on the page, see below

// surface: the canvas of the tear, which the cracks lie on. words and colors: as in scene.js. signal: ends it. All places are in px from the corner of the panel.
// Gives null when there is nothing to draw it with.
export async function createCursor({ panel, surface, words, colors, signal }) {
	const sheets = ["home-split__cracks", "home-split__arrow"].map((className) => Object.assign(document.createElement("canvas"), { className }));
	for (const sheet of sheets) sheet.setAttribute("aria-hidden", "true");
	surface.after(...sheets);
	let arrow = null, cracks = null, pressed = false, fades = false, over = false, later = 0, where = null; // over: it has ended. where: where the pointer was last
	function end() {
		if (over) return;
		over = true;
		clearTimeout(later);
		arrow?.end();
		cracks?.end();
		for (const sheet of sheets) sheet.remove();
	}
	signal?.addEventListener("abort", end);
	// When the graphics are taken away it is the pointer of the system again.
	for (const sheet of sheets) sheet.addEventListener("webglcontextlost", end);
	try {
		arrow = createArrow({ panel, canvas: sheets[1], words, room: colors[0] });
		if (arrow && motionOk) cracks = createCracks({ panel, canvas: sheets[0], words, colors, shakes: arrow.shakes }); // a crack that doesn't run is no crack
		await Promise.all([arrow?.ready, cracks?.ready]);
	} catch (error) {
		end();
		throw error;
	}
	if (!arrow) end();
	if (over || signal?.aborted) return null;

	// While a tear goes through the words, the letters are in its picture (scene.js), and a crack would lie over them.
	const crack = () => { clearTimeout(later); if (panel.classList.contains("is-torn")) later = setTimeout(crack, AGAIN); else cracks?.move(where); };
	return {
		// The pointer is there, over the surface.
		move(at) { if (over) return; where = at; arrow.move(at); if (!fades) crack(); },
		// The surface tears there from now on. What comes back, if anything, is how its first slit should lie.
		press(at) { if (fades) end(); if (over) return undefined; pressed = true; where = at; clearTimeout(later); arrow.press(at); return cracks?.press(at); },
		drag(at) { if (over || !pressed) return; where = at; arrow.drag(at); },
		release() { if (over || !pressed) return; pressed = false; arrow.release(); cracks?.release(); clearTimeout(later); later = setTimeout(crack, CATCHES); }, // also when the mouse is at rest
		// It isn't there any more, or it is on something that has a pointer of its own.
		leave() { if (fades) end(); if (over) return; pressed = false; clearTimeout(later); arrow.leave(); cracks?.leave(); },
		// It isn't needed any more. It dies down, and then the pointer of the system is back.
		fade() { if (over) return; pressed = false; fades = true; clearTimeout(later); cracks?.leave(); arrow.fade(end); },
		look: () => ({ over, fades, ...arrow.look() }),
	};
}
