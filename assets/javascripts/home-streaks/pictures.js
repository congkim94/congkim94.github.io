// A picture, or a part of one, as large as it is needed: most are larger than that. Made small in one go it would get rough, and glitter when it moves.
// So that is done by halves. from: x, y, width and height of the part. Gives a canvas.
export function sized(source, [x, y, w, h], width, height) {
	let one = source;
	while (w > width * 2 && h > height * 2) {
		const half = make(Math.ceil(w / 2), Math.ceil(h / 2));
		half.drawImage(one, x, y, w, h, 0, 0, half.canvas.width, half.canvas.height);
		[one, x, y, w, h] = [half.canvas, 0, 0, half.canvas.width, half.canvas.height];
	}
	const made = make(Math.max(Math.round(width), 1), Math.max(Math.round(height), 1));
	made.drawImage(one, x, y, w, h, 0, 0, made.canvas.width, made.canvas.height);
	return made.canvas;
}
function make(width, height) {
	const on = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d");
	on.imageSmoothingQuality = "high";
	return on;
}
