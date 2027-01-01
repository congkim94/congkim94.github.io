// How a thing comes through a tear (pull.js), and how that looks. It has been falling on the other side already, and goes on like
// that: nothing holds it, and nothing draws it out.
const EDGE = 14; // px from the middle of a tear to the edge that things come out from behind
const CLEAR = 6; // px past that edge until it is out
const STEP = 1 / 60, LONGEST = 1.3; // seconds
const NARROW = 0.84, SPREADS = 0.8, LOOSE = 0.5, FOLDS = 26; // how much of its length a tear lets cloth through, how soon that gets wider behind it, how much of that isn't gathered, and px that its folds are deep
export const SLOWS = 0.18; // how much of its speed the air takes, in parts per second

// What happens to it on its way through a tear (at, n and along, see door() in pull.js), when it comes like this: angle and yaw, how it is turned, and
// spin and yaws, how fast that changes. vx and vy: its speed, falls: how much of that it gets in a second, and air: how much the air holds it up.
// circles: what it is made of. Gives how much of the tear it takes to both sides, where it is when its first bit can be seen, how long it is until it is out, and
// where it is then, with how far it reaches to the left, the right and down. null when it doesn't get out.
export function pass(circles, { at, n, along }, { angle, spin, yaw, yaws, vx, vy, falls, air }) {
	const turned = () => { const c = Math.cos(angle), s = Math.sin(angle), wide = Math.cos(yaw); return circles.map(([x, y, r]) => [x * wide * c - y * s, x * wide * s + y * c, r]); };
	// How far it reaches that way. Turned to its side it is less wide, and so are its circles.
	const thin = ([ax, ay]) => { const c = Math.cos(angle), s = Math.sin(angle); return Math.hypot(Math.cos(yaw) * (ax * c + ay * s), ay * c - ax * s); }, reaches = (to) => Math.max(...now.map(([px, py, r]) => px * to[0] + py * to[1] + r * thin(to)));
	let now = turned(), x = 0, y = 0, lo = Infinity, hi = -Infinity;
	const starts = -reaches(n);
	for (let lasts = 0; lasts < LONGEST; lasts += STEP) {
		const gone = starts + x * n[0] + y * n[1], aside = x * along[0] + y * along[1], [ahead, wide] = [n, along].map(thin);
		let isOut = true;
		for (const [px, py, r] of now) {
			const past = gone + px * n[0] + py * n[1], place = aside + px * along[0] + py * along[1];
			if (past < r * ahead + CLEAR) isOut = false;
			if (Math.abs(past) < r * ahead) { const half = Math.sqrt(1 - (past / (r * ahead)) ** 2) * r * wide; lo = Math.min(lo, place - half); hi = Math.max(hi, place + half); }
		}
		if (isOut) {
			const from = [0, 1].map((k) => at[k] + n[k] * (starts - EDGE) - (along[k] * (lo + hi)) / 2);
			return { wide: (hi - lo) / 2 + 3, from, lasts, to: [from[0] + x, from[1] + y], reach: [[-1, 0], [1, 0], [0, 1]].map(reaches) };
		}
		vy = (vy + falls * STEP) * Math.exp(-(air + SLOWS) * STEP);
		vx *= Math.exp(-SLOWS * STEP);
		x += vx * STEP; y += vy * STEP; angle += spin * STEP; yaw += yaws * STEP;
		now = turned();
	}
	return null;
}

// Cloth is gathered where the tear is narrower than that, and spreads out again behind it. Gives where a point of it goes, and how far to the front, px.
export function gathers({ rim, n, along }) {
	const line = rim(), [from, to] = [line[0], line.at(-1)], middle = [0, 1].map((k) => (from[k] + to[k]) / 2), half = (Math.hypot(to[0] - from[0], to[1] - from[1]) / 2) * NARROW;
	return (x, y) => {
		const dx = x - middle[0], dy = y - middle[1], past = Math.max(dx * n[0] + dy * n[1], 0), aside = dx * along[0] + dy * along[1], most = half + past * SPREADS + (past / 90) ** 2 * 40, part = Math.abs(aside) / most;
		if (part < LOOSE) return [x, y, 0];
		const now = LOOSE + (1 - LOOSE) * Math.tanh((part - LOOSE) / (1 - LOOSE)), by = Math.sign(aside) * most * (now - part);
		return [x + along[0] * by, y + along[1] * by, (1 - now / part) * FOLDS * Math.sin(aside / 8)];
	};
}

// --- As much of it can be seen as is past the edge that it comes out from behind. There it is lost in the light, which falls over it as far as it
// reaches.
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
	if (thing.cloth) thing.cloth.draw(desk, dots, 1, true, 1, 0, null, [half - thing.x, half - thing.y]);
	else {
		turn(desk, half, half);
		put(desk, "picture");
	}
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
