// What is in front of the cat. She has a canvas of her own over the things, so those of them that are nearer than she is are drawn once more, on this canvas over her. It lies in a window
// that is as large as hers and goes along with her, as that is the only place where it makes a difference.
// box: where it goes. Both versions of the things draw it, with copy().
export function createFront(box) {
	const pane = Object.assign(document.createElement("div"), { className: "home-split__before", hidden: true }), canvas = document.createElement("canvas");
	pane.append(canvas);
	box.append(pane);
	return {
		// What is on this other canvas now, or nothing
		copy(from) {
			pane.hidden = !from;
			if (!from) return;
			if (canvas.width !== from.width || canvas.height !== from.height) Object.assign(canvas, { width: from.width, height: from.height });
			for (const side of ["left", "top", "width", "height"]) canvas.style[side] = from.style[side];
			const pen = canvas.getContext("2d");
			pen.globalCompositeOperation = "copy";
			pen.drawImage(from, 0, 0);
		},
		// Where the window is, px
		place(left, top, wide, high) {
			Object.assign(pane.style, { width: `${wide}px`, height: `${high}px`, transform: `translate3d(${left}px, ${top}px, 0)` });
			canvas.style.transform = `translate3d(${-left}px, ${-top}px, 0)`;
		},
	};
}
