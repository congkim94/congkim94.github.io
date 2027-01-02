// What is in front of the cat. She has a canvas of her own over the things, so those of them that are nearer than she is are drawn once more, on this canvas over her. It lies in a window
// that is as large as hers and goes along with her, as that is the only place where it makes a difference.
// A canvas that gets another size, or that wasn't there, is empty for one picture on some phones, and then all of her could be seen through what is in front of her. So this one is always there,
// and as sharp as the things can ever be, also while they have fewer dots.
// box: where it goes. Both versions of the things draw it, with copy().
import { cover } from "./dots.js?v=2";

const DOTS = 3, MOST = 3.2e6; // to a px, and in all: no version of the things has more
const SPARE = 4; // px that are drawn over and under the window, as she moves on a little before it is drawn again

export function createFront(box, panel) {
	const pane = Object.assign(document.createElement("div"), { className: "home-split__before" }), canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
	pane.append(canvas);
	box.append(pane);
	let dots = 1, tall = 0, seen = [0, 0], drawn = null; // how high the panel is, between which heights in that it can be seen, px, and what was drawn last
	return {
		// The panel has another size
		fit() {
			tall = panel.clientHeight;
			dots = Math.min(window.devicePixelRatio || 1, DOTS, Math.sqrt(MOST / (panel.clientWidth * tall)));
			cover(canvas, panel, dots);
			drawn = null;
		},
		// What is on this other canvas now, or nothing
		copy(from) {
			pen.setTransform(dots, 0, 0, dots, 0, 0);
			if (drawn) pen.clearRect(0, drawn[0], canvas.width / dots, drawn[1] - drawn[0]);
			drawn = from && seen;
			if (!from) return;
			const [top, foot] = seen, wide = parseFloat(from.style.width), part = from.width / wide; // how many dots that one has to a px
			for (const side of ["left", "top"]) canvas.style[side] = from.style[side];
			pen.drawImage(from, 0, top * part, from.width, (foot - top) * part, 0, top, wide, foot - top);
		},
		// Where the window is, px
		place(left, top, wide, high) {
			seen = [Math.max(Math.floor(top - SPARE), 0), Math.min(Math.ceil(top + high + SPARE), tall)];
			Object.assign(pane.style, { width: `${wide}px`, height: `${high}px`, transform: `translate3d(${left}px, ${top}px, 0)` });
			canvas.style.transform = `translate3d(${-left}px, ${-top}px, 0)`;
		},
	};
}
