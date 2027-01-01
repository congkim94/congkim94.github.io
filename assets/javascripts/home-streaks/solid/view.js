// Where everything is in the room, and where that is seen in the panel. It is the same floor as on a phone (floor.js), seen from the same place.
// But here that is a camera: what is higher up is nearer to it, and so looks a little larger.
// In meters: x goes to the right, y up and z to the front, and 0 is in the middle of the front edge of the floor.
import { RISES, TILT } from "../floor.js?v=6";
import { cross, dot, plus, times, unit } from "./space.js?v=1";

export const RIGHT = [1, 0, 0], UP = [0, RISES, -TILT], AHEAD = [0, -TILT, -RISES]; // as the camera sees it
export const NEAR = 0.4, FAR = 9; // m from the camera: nothing nearer or further than that is drawn

// room: see measure() in solids.js. floor: see floor.js.
export function createView({ width, height, px }, floor) {
	const far = floor.near(1), deep = floor.rise() / (far * px * TILT), away = (deep * RISES) / (1 / far - 1), eye = AHEAD.map((one) => -one * away), front = floor.line(0), lens = px * away;
	const depth = ([, y, z]) => away - y * TILT - z * RISES; // m from the camera, straight ahead
	// How things get to the place where they are seen, for the graphics chip: in columns, as that wants it.
	const wide = (2 * lens) / width, high = (2 * lens) / height, lift = 1 - (2 * front) / height, a = (FAR + NEAR) / (FAR - NEAR), b = (-2 * FAR * NEAR) / (FAR - NEAR);
	const matrix = [
		wide, 0, 0, 0,
		0, high * RISES - lift * TILT, -a * TILT, -TILT,
		0, -high * TILT - lift * RISES, -a * RISES, -RISES,
		0, lift * away, a * away + b, away,
	];
	// The way from the camera through a place in the panel, px. It goes one meter ahead.
	const way = ([x, y]) => { const u = (x - width / 2) / lens, v = (front - y) / lens; return [0, 1, 2].map((k) => AHEAD[k] + RIGHT[k] * u + UP[k] * v); };
	return {
		width, height, px, deep, eye, matrix, way, depth,
		// Where that is seen: x and y, px, and how many px a meter is there.
		sees(at) { const big = lens / depth(at); return [width / 2 + at[0] * big, front - (at[1] * RISES - at[2] * TILT) * big, big]; },
		// The place that is seen there, on an upright wall so far back.
		onWall(at, z) { const to = way(at), far_ = (z - eye[2]) / to[2]; return plus(eye, to, far_); },
		// And the one at a height
		atHeight(at, y) { const to = way(at), far_ = (y - eye[1]) / to[1]; return far_ > 0 ? plus(eye, to, far_) : null; },
		// What is seen in the lower right corner of the panel, from there on: eight places around that, from below the floor up to near the camera
		corner: ([left, top]) => [[left, top], [width + 40, top], [left, height + 60], [width + 40, height + 60]].map((at) => { const to = way(at); return plus(eye, to, (-0.02 - eye[1]) / to[1]); }).flatMap((at) => [at, plus(times(at, 0.3), eye, 0.7)]),
		// The side that goes from the camera through two places at the edge of the panel, as the way to the inside. Seen from the camera it is no more than a line.
		side(one, other) { const to = unit(cross(way(one), way(other))); return dot(to, way([width / 2, height / 2])) < 0 ? times(to, -1) : to; },
	};
}
