// How a thing comes through the opening (scene.js) from the other side. At first it is far away in the light: small, dark
// against it and without an edge, a little out of shape, and it can only be seen inside the opening. There it weighs
// nothing. Then it slides out over one side of the opening, while the rest of it is still behind the panel, and the light
// falls over its edges. What is out has its colors and its weight.
import { GAPE, gapes } from "./pull.js?v=8";

export const COMES = 0.78; // seconds until it has its full size
const LATEST = 1.14; // seconds until all of it is out

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const between = (age, from, to) => smooth((age - from) / (to - from));

// By how long it has been on its way, in seconds: how large it looks, how much of its weight it has, how fast it goes to
// the side, in parts of what it will be, and how much time that costs it in all.
export const grows = (age) => 0.1 + 0.9 * between(age, 0.02, COMES) ** 1.25;
export const weighs = (age) => clamp((age - 0.29) / 0.5, 0, 1);
export const drifts = (age) => between(age, 0.42, 0.82);
export const LATE = 0.62;

// door: where it comes through (x and y), which way is out of it (nx and ny), and how far it opens there along the tear (wide)
// and to its sides (high), px. reach: how large the thing is. Gives how far out it is, how far it is open, and how much further
// than the opening it can be seen: on the side that it comes out of, and on the other.
function seen({ x, y, age, door }, reach) {
	const [from, open, shuts, shut] = GAPE, gap = door.high * between(age, from, open) * (1 - between(age, shuts, shut));
	const at = (x - door.x) * door.nx + (y - door.y) * door.ny;
	// Where the tear runs up and down it can't fall out of it, so it comes straight to the front.
	const late = 0.5 + 0.44 * clamp((Math.abs(door.ny) - 0.55) / 0.3, 0, 1);
	return { at, gap, out: between(age, 0.4, 0.7) * (reach * 2.6 + Math.max(at, 0)), back: between(age, late, late + 0.2) * reach * 2.4 };
}
export const isThrough = (thing, reach) => { const { at, gap } = seen(thing, reach); return thing.age > LATEST || (thing.age > 0.7 && at - reach > -gap - 3); };

let desk = null; // it is put together here, and then goes on the page

// turn(on, x, y, stretch) turns the paper so that put(on, what) puts it down with its middle there. what: "picture", "soft" (its
// outline, dark and blurred), or a color for its outline.
export function draw({ paint, dots, thing, reach, light, dark, turn, put }) {
	const { age, door } = thing, { at, gap, out, back } = seen(thing, reach), half = reach * 1.35 + 14, size = Math.ceil(half * 2 * dots);
	desk ||= document.createElement("canvas").getContext("2d");
	if (Math.min(desk.canvas.width, desk.canvas.height) < size) Object.assign(desk.canvas, { width: size, height: size });
	desk.setTransform(1, 0, 0, 1, 0, 0);
	desk.globalCompositeOperation = "source-over";
	desk.clearRect(0, 0, desk.canvas.width, desk.canvas.height);
	// On the other side everything is drawn out towards where it goes.
	const stretch = 1 + 0.34 * (1 - between(age, 0.2, 0.74)), near = between(age, 0.2, 0.52);
	turn(desk, half, half, { nx: door.nx, ny: door.ny, much: stretch });
	desk.globalAlpha = 0.85 * (1 - near) * between(age, 0.05, 0.2);
	put(desk, "soft");
	desk.globalAlpha = near;
	put(desk, "picture");
	desk.setTransform(dots, 0, 0, dots, 0, 0);
	// Along the way out, from px to px, seen from the opening.
	const along = (from, to, stops) => {
		const fade = desk.createLinearGradient(half + door.nx * (from - at), half + door.ny * (from - at), half + door.nx * (to - at), half + door.ny * (to - at));
		for (const [part, color] of stops) fade.addColorStop(part, color);
		desk.fillStyle = fade;
		desk.fillRect(0, 0, half * 2, half * 2);
	};
	// It is dark against the light, which falls over the part of it that is next to the opening.
	desk.globalCompositeOperation = "source-atop";
	desk.globalAlpha = 0.7 * (1 - between(age, 0.42, 0.8));
	desk.fillStyle = dark;
	desk.fillRect(0, 0, half * 2, half * 2);
	const lit = clamp(gap / 7, 0, 1), wash = 18 + reach * 0.5;
	desk.globalAlpha = lit * 0.95 * (1 - clamp(back / reach, 0, 1));
	along(-gap - 2, -gap + wash, [[0, light], [0.16, `${light}d0`], [0.45, `${light}48`], [1, `${light}00`]]);
	// Only what is in the opening, or has come out of it.
	desk.globalCompositeOperation = "destination-in";
	desk.globalAlpha = 1;
	desk.fillStyle = "#000";
	desk.beginPath();
	const aside = (thing.x - door.x) * door.ny - (thing.y - door.y) * door.nx, edge = (u, far) => { // u: how far along the tear, far: how far out of the opening
		const px = u * door.wide - aside, py = far - at;
		desk.lineTo(half + door.ny * px + door.nx * py, half - door.nx * px + door.ny * py);
	};
	const most = (half + Math.abs(aside)) / door.wide + 0.1, MANY = 36;
	for (let k = 0; k <= MANY; k++) { const u = (k / MANY * 2 - 1) * most; edge(u, -1.5 - gap * gapes(u) - back); }
	for (let k = MANY; k >= 0; k--) { const u = (k / MANY * 2 - 1) * most; edge(u, 2 + gap * gapes(u) + out); }
	desk.fill();
	desk.globalCompositeOperation = "source-over";
	paint.setTransform(1, 0, 0, 1, 0, 0);
	paint.globalAlpha = 1;
	paint.drawImage(desk.canvas, 0, 0, size, size, Math.round((thing.x - half) * dots), Math.round((thing.y - half) * dots), size, size);
}
