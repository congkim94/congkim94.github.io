// How far away from the panel's corner the first whole dot of the screen in it is, px
export function corner(panel) {
	const screen = window.devicePixelRatio || 1, { left, top } = panel.getBoundingClientRect();
	return [left, top].map((one) => Math.ceil(one * screen - 0.01) / screen - one);
}

// Puts a canvas over the panel, on whole dots of the screen: in between them the browser would blur it. So its corner can be a part of a dot away from the panel's,
// and its other sides up to a dot past the panel's. What is there of the panel's own color can't be told from it.
// dots: how many of its dots there are to a px. Returns how large it is, px.
export function cover(canvas, panel, dots) {
	const at = corner(panel), size = [panel.clientWidth, panel.clientHeight].map((one, k) => Math.ceil((one - at[k]) * dots - 0.01));
	if (canvas.width !== size[0] || canvas.height !== size[1]) Object.assign(canvas, { width: size[0], height: size[1] }); // which also wipes it
	Object.assign(canvas.style, { left: `${at[0]}px`, top: `${at[1]}px`, width: `${size[0] / dots}px`, height: `${size[1] / dots}px` });
	return size.map((one) => one / dots);
}
