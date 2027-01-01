// How things look when they lie on the floor. They have pictures of their own for that (lying.js), as they are seen from there,
// with the shadow that they throw. While a thing falls over, that takes the place of its front. Clothes crumple instead. What they
// do until they lie there was worked out before (models/streaks/clothes_drop.py), and there are pictures of it: each one bends into the next.
import { lying } from "./lying.js?v=3";
import { drape } from "./drape.js?v=2";
import { sized } from "./pictures.js?v=1";
import { TILT, nearness } from "./floor.js?v=4";

export const FADED = 0.07; // seconds after it touched the floor until nothing can be seen of its front any more
const FADES = 0.02; // and when that begins

const clamp = (x, low, high) => Math.min(Math.max(x, low), high), mix = (a, b, t) => a + (b - a) * t, smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const all = { ...lying }, sheets = {}; // and the clothes, once they are there
const known = ({ name, flip }) => all[flip ? `${name}-other` : name];
// The one of some angles that is reached from there with the least turning.
export const closest = (angles, to) => angles.map((angle) => angle + Math.round((to - angle) / (Math.PI * 2)) * Math.PI * 2).reduce((best, angle) => (Math.abs(angle - to) < Math.abs(best - to) ? angle : best));

// The ways that a thing can lie, as angles. None, when there are no pictures of it.
export const ways = (thing) => known(thing)?.poses.map(({ angle }) => angle) || [];
// The one of them that it reaches with the least turning: its picture, and the angle.
export function nearest(thing) {
	const poses = known(thing)?.poses;
	if (!poses) return { pose: null, lands: thing.angle };
	const lands = closest(ways(thing), thing.angle);
	return { lands, pose: poses.find(({ angle }) => Math.abs(Math.sin((angle - lands) / 2)) < 1e-3) };
}
// What clothes take of the floor in each of the ways they can come down, px: circles, to the side and to the back from where they touch it first.
// And how tall they look there, seen from above, in parts of their longer side.
export const heaps = (thing) => known(thing)?.poses.filter(({ feet }) => feet).map((pose) => {
	const [x, z] = gone(thing, pose, 1);
	return { angle: pose.angle, tall: pose.comes[0].at[3] / pose.net.LESS / known(thing).dots, feet: pose.feet.map(([fx, fz, r]) => [x + fx * thing.size, z + fz * thing.size, r * thing.size]) };
});
// How far they have got from there when so much of it is over, 0 to 1: the middle of their front edge, to the side and to the back, px.
export function gone(thing, pose, part) {
	const [x, y] = reached(pose, part), [fromX, fromY] = pose.comes[0].foot, much = thing.size / known(thing).dots;
	return [(x - fromX) * much, ((fromY - y) * much) / TILT];
}
function reached(pose, part) {
	const { k, part: t } = taken(pose, part), all = [...pose.comes, pose];
	return [0, 1].map((n) => mix(all[k].foot[n], all[k + 1].foot[n], t));
}
// Which two of its pictures it is between then, and how far it has got from the one to the other.
function taken({ comes, times }, part) {
	const passed = part * times.at(-1), k = clamp(times.findLastIndex((time) => time <= passed), 0, comes.length - 1), t = clamp((passed - times[k]) / (times[k + 1] - times[k]), 0, 1);
	return { k, part: k === comes.length - 1 ? 1 - (1 - t) ** 2 : t }; // it calms down in the last one
}

// lit(one, color): the outline of a picture in a color. loaded: is called when the pictures are there.
export function createLies({ paint, lit, loaded }) {
	const cuts = new Map(), bends = [0, 1].map(() => document.createElement("canvas"));
	let isDressed = false;

	const fetched = async (name) => {
		if (sheets[name]) return;
		const picture = new Image();
		picture.src = `/assets/images/streaks/${name}.webp?v=4`;
		await picture.decode();
		sheets[name] = picture;
	};
	// one: a picture in a sheet. part: how large it is needed at most, in parts of how large it is in there.
	function cut(one, part) {
		if (cuts.has(one)) return cuts.get(one);
		const { at, sheet = "lying" } = one, [, , w, h] = at, wide = Math.ceil(w / 4), high = Math.ceil(h / 4);
		let data = null;
		const made = {
			picture: sized(sheets[sheet], at, w * Math.min(part, 1), h * Math.min(part, 1)), lit: {},
			// Is there anything of it, there in the picture? Spokes and strings count too.
			isAt(x, y) {
				data ||= sized(sheets[sheet], at, wide, high).getContext("2d").getImageData(0, 0, wide, high).data;
				const i = Math.floor((x / w) * wide), j = Math.floor((y / h) * high);
				return i >= 0 && j >= 0 && i < wide && j < high && data[(j * wide + i) * 4 + 3] > 16;
			},
		};
		cuts.set(one, made);
		return made;
	}
	// A picture of clothes, with every part of it so much of the way to where it goes. moves: that way, for each point of the net. Gives it, and where it is.
	function bent(one, part, moves, much, scale, { ACROSS, DOWN, cells }, dots, onto) {
		const [, , w, h] = one.at, nodes = Array.from({ length: (ACROSS + 1) * (DOWN + 1) }, (_, n) => {
			const u = (n % (ACROSS + 1)) / ACROSS, v = Math.floor(n / (ACROSS + 1)) / DOWN;
			return { u, v, x: (u * w + moves[n * 2] * much) * scale, y: (v * h + moves[n * 2 + 1] * much) * scale, z: 0 };
		});
		const xs = nodes.map(({ x }) => x), ys = nodes.map(({ y }) => y), left = Math.min(...xs) - 1, top = Math.min(...ys) - 1, width = Math.ceil((Math.max(...xs) + 1 - left) * dots), height = Math.ceil((Math.max(...ys) + 1 - top) * dots);
		Object.assign(onto, { width, height });
		return drape({ nodes, cells, picture: cut(one, part).picture, onto, left, top, dots }) ? { made: { picture: onto, lit: {} }, box: [left, top, width / dots, height / dots] } : null;
	}

	return {
		load: () => fetched("lying").then(loaded, () => {}),
		// The clothes have large pictures. So they are only fetched when the first thing has come.
		async dress() {
			if (isDressed) return;
			isDressed = true;
			const { clothes, LESS, ACROSS, DOWN } = await import("./clothes.js?v=2");
			const net = { ACROSS, DOWN, LESS, cells: Array.from({ length: ACROSS * DOWN }, (_, n) => { const a = n + Math.floor(n / ACROSS); return [a, a + 1, a + ACROSS + 2, a + ACROSS + 1]; }) };
			const unpacked = (text) => Int8Array.from(atob(text || ""), (one) => one.charCodeAt(0));
			for (const [name, { dots, settles, poses }] of Object.entries(clothes)) {
				if (!all[name]) {
					for (const pose of poses) {
						for (const take of [...pose.comes, pose]) {
							const part = take === pose ? 1 : LESS, { at: [, , w, h], middle: [mx, my] } = take;
							Object.assign(take, { sheet: `lying-${name}`, on: unpacked(take.on), back: unpacked(take.back), foot: [(w / 2 - mx) / part, (h - my) / part] }); // foot: where the middle of its front edge is
						}
						Object.assign(pose, { times: [...pose.comes.map(({ after }) => after), settles], settles, net });
					}
					await fetched(`lying-${name}`).then(() => { all[name] = { dots, poses }; }, () => {});
				}
			}
			loaded();
		},
		isDressed: (thing) => Boolean(known(thing)),
		isLoaded: () => Boolean(sheets.lying),
		forget: () => cuts.clear(), // when they are needed in another size
		// How a thing looks that falls over, or lies there already. dots: of the screen, to a px.
		// front: how much of its front can still be seen, 0 to 1, and bend: how far a point of that has gone, px. layers: the pictures of it, from below, and how much
		// of each can be seen.
		of(thing, dots) {
			const { pose, lands, angle, size, leaving, back, tips, flat, outline, heaps: isCloth, soles } = thing;
			if (!pose || !sheets[pose.sheet || "lying"]) return null;
			const near = nearness(back), big = (size * near * (leaving ? 1 - 0.3 * leaving : 1)) / known(thing).dots, c = Math.cos(angle), s = Math.sin(angle), foot = thing.y + thing.low * flat, part = clamp(tips / (Math.PI / 2), 0, 1);
			// It may still have to turn a little: on the floor, which is seen from the side, and clothes as they still stand at first.
			const lower = pose.comes ? mix(1, TILT, smooth(part * 2.4)) : TILT, turn = (x, y) => { const u = Math.cos(angle - lands), v = Math.sin(angle - lands); paint.translate(x, y); paint.transform(u, v * lower, -v / lower, u, 0, 0); };
			const shadow = (x, y) => (alpha) => {
				const [sx, sy, sw, sh] = pose.shade, [mx, my] = pose.under;
				paint.setTransform(dots, 0, 0, dots, 0, thing.hop * 0.6 * dots);
				paint.globalAlpha = alpha * Math.max(1 - thing.hop / 40, 0.3);
				turn(x, y);
				paint.drawImage(sheets[pose.sheet || "lying"], sx, sy, sw, sh, -mx * 2 * big, -my * 2 * big, sw * 2 * big, sh * 2 * big);
			};
			const most = (size * dots) / known(thing).dots, isAt = (x, y) => (px, py, reach) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => cut(pose, most).isAt((px + i * reach - x) / big + pose.middle[0], (py + j * reach - y) / big + pose.middle[1]));
			const at = (isCloth ? soles : outline).map(([x, y, r]) => [(x * c - y * s) * near, (x * s + y * c) * near, r * near]), ends = (k) => [Math.min(...at.map((one) => one[k] - one[2])), Math.max(...at.map((one) => one[k] + one[2]))], [left, right] = ends(0), middle = thing.x + (left + right) / 2;
			// how: its picture, and what box of the panel that takes, px from x and y
			const lay = (how, x, y, tall = 1) => (what, dx, dy) => {
				const { made, box } = how();
				paint.setTransform(dots, 0, 0, dots * tall, dx * dots, (foot * (1 - tall) + dy) * dots);
				turn(x, y);
				paint.drawImage(what === "picture" ? made.picture : lit(made, what), ...box);
			};
			const whole = (one, scale) => () => { const [, , w, h] = one.at, [mx, my] = one.middle; return { made: cut(one, most * (scale / big)), box: [-mx * scale, -my * scale, w * scale, h * scale] }; };
			if (pose.comes) {
				// They stay where they are while they fall together: the middle of the picture is a place on the floor, and the thing is where its front edge has got to.
				// What is light comes down a moment after its body.
				const late = thing.trails ? 1 - clamp((part * pose.settles) / thing.trails.lasts, 0, 1) : 0, [behindX, behindY] = late ? thing.trails.far.map((far) => far * late) : [0, 0];
				const { k, part: t } = taken(pose, part), [fx, fy] = reached(pose, part), x = middle - fx * big + behindX, y = foot - fy * big + behindY, { net } = pose, { LESS } = net, pictures = [...pose.comes, pose];
				const scale = (one) => (one === pose ? big : big / LESS), step = (one) => (one === pose ? 1 / LESS : 1); // the ways are in px of LESS of the size
				if (part === 1) {
					for (const one of pose.comes) cuts.delete(one);
					return { front: 0, layers: [[lay(whole(pose, big), x, y), 1]], shade: shadow(x, y), shades: 1, isAt: isAt(x, y) };
				}
				const bending = (one, moves, much, onto) => {
					let done = null;
					return () => {
						if (done) return done;
						const made = bent(one, most * (scale(one) / big), moves, much * step(one), scale(one), net, dots, onto), [mx, my] = one.middle;
						return (done = made ? { made: made.made, box: [made.box[0] - mx * scale(one), made.box[1] - my * scale(one), made.box[2], made.box[3]] } : whole(one, scale(one))());
					};
				};
				const passed = part * pose.settles, front = 1 - smooth((passed - FADES) / (FADED - FADES)), shown = k ? 1 : smooth(passed / FADES);
				// The front goes the same way as the first picture of it, as long as it can be seen. It stays where it touched the floor, too.
				const [wentX, wentY] = [fx - pose.comes[0].foot[0], fy - pose.comes[0].foot[1]].map((far) => far * big);
				const bend = (px, py) => {
					const one = pictures[0], [, , w, h] = one.at, much = scale(one), i = clamp(((px - x) / much + one.middle[0]) / w, 0, 1) * net.ACROSS, j = clamp(((py - y) / much + one.middle[1]) / h, 0, 1) * net.DOWN, i0 = Math.min(Math.floor(i), net.ACROSS - 1), j0 = Math.min(Math.floor(j), net.DOWN - 1);
					const move = (n) => { const on = (a, b) => one.on[((j0 + b) * (net.ACROSS + 1) + i0 + a) * 2 + n]; return mix(mix(on(0, 0), on(1, 0), i - i0), mix(on(0, 1), on(1, 1), i - i0), j - j0) * (k ? 1 : t) * much; };
					return [move(0) - wentX, move(1) - wentY];
				};
				return {
					front, bend, shade: shadow(x, y), shades: smooth((part - 0.09) / 0.7), isAt: isAt(x, y),
					layers: [[lay(bending(pictures[k], pictures[k].on, t, bends[0]), x, y), shown], [lay(bending(pictures[k + 1], pictures[k + 1].back, 1 - t, bends[1]), x, y), shown * smooth(t)]],
				};
			}
			// Else the middle of the floor under it is where the middle of its front comes down. The two look equally high all the while, so that they are one.
			const [up, low] = ends(1), high = low - up, y = foot - (high / 2) * TILT, own = pose.at[3] * big, tall = ((high * flat) / own) * mix(1, own / (high * TILT), smooth(part));
			return { front: 1 - smooth((part - 0.4) / 0.2), layers: [[lay(whole(pose, big), middle, y, tall), smooth((part - 0.3) / 0.14)]], shade: shadow(middle, y), shades: smooth((part - 0.35) / 0.4), isAt: isAt(middle, y) };
		},
	};
}
