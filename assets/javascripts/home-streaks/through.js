// How a thing falls through a tear (pull.js): at its full size, and as much of it can be seen as is past the edge that it
// comes out from behind. There it is lost in the light, which falls over it as far as it reaches.
const FADES = [[8, 0.2], [6, 0.26], [4.2, 0.34], [2.8, 0.44], [1.4, 0.6], [0, 1]]; // px from the edge, and how much of what is left is gone up to there
const LIT = [[0, 0.96], [0.12, 0.72], [0.28, 0.42], [0.5, 0.18], [0.75, 0.05], [1, 0]]; // how much light falls on it, from the edge on, in parts of how far that reaches

let desk = null; // it is put together here, and then goes on the page

// turn(on, x, y) turns the paper so that put(on, what) puts it down with its middle there. what: "picture", or a color for its outline.
export function draw({ paint, dots, thing, reach, light, turn, put }) {
	const { door: { n, along, rim } } = thing, half = reach + 6, size = Math.ceil(half * 2 * dots);
	desk ||= document.createElement("canvas").getContext("2d");
	if (Math.min(desk.canvas.width, desk.canvas.height) < size) Object.assign(desk.canvas, { width: size, height: size });
	desk.setTransform(1, 0, 0, 1, 0, 0);
	desk.globalCompositeOperation = "source-over";
	desk.globalAlpha = 1;
	desk.clearRect(0, 0, desk.canvas.width, desk.canvas.height);
	turn(desk, half, half);
	put(desk, "picture");
	desk.setTransform(dots, 0, 0, dots, 0, 0);
	const line = rim().map(([x, y]) => [x - thing.x + half, y - thing.y + half]), ends = [line[0], line.at(-1)].map(([x, y], k) => [x + along[0] * half * (k ? 3 : -3), y + along[1] * half * (k ? 3 : -3)]);
	// All that is behind the edge, or no more than this far past it.
	const behind = (far) => {
		desk.beginPath();
		for (const [x, y] of [ends[0], ...line, ends[1]]) desk.lineTo(x + n[0] * far, y + n[1] * far);
		for (const [x, y] of [ends[1], ends[0]]) desk.lineTo(x - n[0] * half * 4, y - n[1] * half * 4);
		desk.fill();
	};
	const from = line.reduce((sum, [x, y]) => sum + (x * n[0] + y * n[1]) / line.length, 0) - half * (n[0] + n[1]), far = 26 + reach * 0.42, glow = desk.createLinearGradient(half + n[0] * from, half + n[1] * from, half + n[0] * (from + far), half + n[1] * (from + far));
	for (const [part, much] of LIT) glow.addColorStop(part, `${light}${Math.round(much * 255).toString(16).padStart(2, "0")}`);
	desk.fillStyle = glow;
	desk.globalCompositeOperation = "source-atop";
	desk.fillRect(0, 0, half * 2, half * 2);
	desk.globalCompositeOperation = "destination-out";
	for (const [far, much] of FADES) { desk.globalAlpha = much; behind(far); }
	paint.setTransform(1, 0, 0, 1, 0, 0);
	paint.globalAlpha = 1;
	paint.drawImage(desk.canvas, 0, 0, size, size, Math.round((thing.x - half) * dots), Math.round((thing.y - half) * dots), size, size);
}
