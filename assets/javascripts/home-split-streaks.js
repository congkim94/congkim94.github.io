// Rift: the panel is plain, until someone presses it and tears it open. In the colors of the page's theme (_themes.scss).
// The further it is torn, the more things fall out. When the page opens a small tear shows that it can be done, and
// the cat comes to play with what falls out of that. Later she comes when nothing has fallen for a while, and plays among all that lies there.
import { mountStreaks, parts } from "./home-streaks/scene.js?v=20";
import { createCat } from "./home-streaks/cat.js?v=21";

// The things are solid: they lean on each other, and lie on top of each other. That is a lot to load and to work out, so a computer or a phone that
// can't do it has pictures of them instead. Both do the same for the panel. Some phones are known to be too small for it, or should load or move as little
// as they can: see default.html.
const isPhone = !window.matchMedia("(hover: hover) and (pointer: fine)").matches;
async function makeThings(how) {
	if (document.documentElement.dataset.things !== "pictures") {
		let solids = null;
		try {
			solids = (await import("./home-streaks/solid/solids.js?v=13")).createSolids({ ...how, isPhone });
			if (solids) { await solids.load(); return solids; }
		} catch { solids?.end(); }
	}
	return (await import("./home-streaks/things.js?v=38")).createThings(how);
}

let isLearned = false; // whether somebody has torn it by hand, also before another experience was on
const SOON = 800, LATER = 5000; // ms after the ball of the hint until the cat comes, and after the last thing that fell

// signal: ends it, when another experience takes its place (experiences.js).
export function enter({ panel, canvas, signal }) {
	const words = panel.querySelector(".home-split__copy");
	const style = getComputedStyle(document.documentElement), colors = parts.map((part) => style.getPropertyValue(`--flame-${part}`).trim());
	const WORDS = {
		blocks: ".home-split__name a, .home-split__copy p, .home-split__contact-icon, .home-split__year",
		icons: ".home-split__contact-icon",
		still: ".experiences__button",
	};
	const streaks = mountStreaks({ canvas, words: WORDS, colors, signal });

	if (!streaks) return;

	panel.classList.add("is-lit");
	const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	let things = null, cat = null, calling = 0; // until they are there it can be torn, and nothing falls out
	const loaded = makeThings({
		panel, after: canvas, under: words, ledge: panel.querySelector(".home-split__year"),
		light: colors[parts.indexOf("white")], dark: colors[parts.indexOf("room")], glow: () => streaks.glow(),
		motionOk, signal,
	}).then((made) => {
		if (signal?.aborted) return;
		things = made;
		cat = createCat({ panel, things, signal });
		Object.assign(window, { __streaks: streaks, __things: things, __cat: cat });
		return things.load();
	});

	// The cat runs away from what falls, and comes back when nothing more does.
	const startle = (at) => {
		cat.flee(at);
		clearTimeout(calling);
		if (!motionOk) return;
		cat.load().catch(() => {}); // without her it goes on just the same
		calling = setTimeout(() => cat.come(), LATER);
	};
	signal?.addEventListener("abort", () => clearTimeout(calling));

	// One for every so many px that are torn.
	const FIRST = 58, EVERY = 96;
	let torn = 0, before = null, when = 0, way = [0, 0]; // way: how fast the hand goes, px/s
	const tear = (at, slit) => { torn = EVERY - FIRST; before = at; when = performance.now(); way = [0, 0]; streaks.press(at, slit); things?.wake(); }; // slit: how it lies that opens first
	const tearOn = (at) => {
		const now = performance.now(), passed = Math.max((now - when) / 1000, 0.004), part = 1 - Math.exp(-passed / 0.05);
		way = way.map((one, k) => one + ((at[k] - before[k]) / passed - one) * part);
		when = now;
		torn += Math.hypot(at[0] - before[0], at[1] - before[1]);
		if (torn >= EVERY && things?.drop(streaks.door, way)) {
			torn = Math.min(torn - EVERY, EVERY - 1); // no more than one at a time
			if (drawing) cat.come(SOON);
			else startle(at);
		}
		before = at;
		streaks.drag(at);
		things?.wake();
	};

	const place = ({ clientX, clientY }) => { const edge = canvas.getBoundingClientRect(); return [clientX - edge.left, clientY - edge.top]; };
	// Links keep their press. So does everything when the panel isn't drawn, as in a contrast mode.
	const isTaken = (target) => target.closest("a, button, input, label, .experiences") || !canvas.offsetWidth;

	// The hint: a small tear is drawn in the empty part of the panel, a little uphill, and closes again. It waits
	// until the page holds still and that part can be seen. Someone who presses first doesn't need it.
	const LONG = 112, DRAWN = 0.95, WAIT = 700; // px, seconds and ms
	let known = !motionOk, waiting = 0, drawing = 0;
	const hintSoon = () => { if (!known) waiting = setTimeout(() => loaded.then(() => { if (waiting) hint(); }), WAIT); };
	const stopHint = () => {
		clearTimeout(waiting);
		cancelAnimationFrame(drawing);
		if (drawing) streaks.release(0);
		waiting = drawing = 0;
	};
	function hint() {
		waiting = 0;
		const { left, top, width, height } = canvas.getBoundingClientRect(), end = words.offsetTop + words.offsetHeight;
		const from = [(width - LONG) / 2, end + (height - end) * 0.56];
		// Not scrolled away, light and all, and not under a case study.
		const seen = [from[1] - 90, from[1] + 10].every((y) => panel.contains(document.elementFromPoint(left + width / 2, top + y)));
		if (document.hidden || !seen || !document.body.classList.contains("is-landed")) return hintSoon();
		const at = (t) => [from[0] + LONG * t, from[1] - 26 * t - 13 * Math.sin(t * Math.PI)];
		let gone = 0, last = performance.now();
		cat.load().catch(() => {});
		tear(at(0));
		const draw = (now) => {
			gone += Math.min(Math.max(now - last, 0) / 1000, 0.1);
			last = now;
			const t = Math.min(gone / DRAWN, 1);
			tearOn(at(t * t * (3 - 2 * t))); // as a hand does, slower at both ends
			if (t < 1) drawing = requestAnimationFrame(draw);
			else {
				known = true;
				drawing = 0;
				streaks.release();
			}
		};
		drawing = requestAnimationFrame(draw);
	}
	window.addEventListener("scroll", () => { if (waiting) { clearTimeout(waiting); hintSoon(); } }, { passive: true, signal });
	signal?.addEventListener("abort", () => { known = true; clearTimeout(waiting); cancelAnimationFrame(drawing); waiting = 0; cursor(""); });
	hintSoon();

	// Over the surface a mouse gets an arrow that shows what can be done there (cursor.js), until the first tear. It is loaded when one is moved there first.
	const LEARNS = 60; // px. Who has torn it this far knows
	let arrow = null, asked = false, spot = null, drawn = 0; // spot: where the mouse is over the surface, or null. drawn: how far the hand has torn it now, px
	const point = (at) => {
		spot = at;
		if (arrow) return at ? arrow.move(at) : arrow.leave();
		if (!at || asked || isLearned) return;
		asked = true;
		import("./home-streaks/cursor.js?v=2").then(({ createCursor }) => createCursor({ panel, surface: canvas, words: WORDS, colors, signal })).then((made) => {
			arrow = window.__arrow = made;
			if (isLearned) arrow?.fade();
			else if (spot && !pulling) arrow?.move(spot);
		}).catch(() => {}); // without it the pointer of the system stays
	};

	// A press on a thing takes it, and then it can be carried and thrown. Anywhere else the surface tears.
	let pulling = false, carrying = false, held = null; // held: where the hand was last
	const cursor = (name) => { panel.classList.toggle("is-carrying", name === "carrying"); panel.classList.toggle("is-over", name === "over"); };
	const press = (event, isFinger = false) => {
		stopHint();
		drawn = 0;
		pulling = true;
		held = place(event);
		carrying = Boolean(things?.take(held, isFinger));
		if (carrying || isFinger) point(null);
		if (carrying) { cursor("carrying"); cat.wake(); }
		else tear(held, isFinger ? undefined : arrow?.press(held));
	};
	const pull = (event) => {
		const from = held;
		held = place(event);
		if (carrying) return things.carry(held);
		drawn += Math.hypot(held[0] - from[0], held[1] - from[1]);
		tearOn(held);
		arrow?.drag(held);
	};
	const release = (stays) => {
		if (!pulling) return;
		if (carrying) {
			if (things.letGo() && cat.isUnder(held)) startle(held);
			cursor("");
			pulling = carrying = false;
			return hintSoon();
		}
		pulling = false;
		streaks.release(stays);
		isLearned ||= drawn > LEARNS && stays !== 0;
		if (isLearned) arrow?.fade();
		else arrow?.release();
		if (held.some((one, k) => one < 0 || one > [panel.clientWidth, panel.clientHeight][k])) point(null); // it was let go outside
		if (stays === 0) hintSoon();
		else known = true;
	};
	const undo = () => release(0); // it wasn't meant, so it doesn't stay open

	panel.addEventListener("pointerdown", (event) => {
		if (event.pointerType === "touch" || event.button || isTaken(event.target)) return;
		press(event);
	}, { signal });
	panel.addEventListener("mousedown", (event) => { if (!isTaken(event.target)) event.preventDefault(); }, { signal }); // or it would select the words it passes
	window.addEventListener("pointermove", (event) => { if (pulling && event.pointerType !== "touch") pull(event); }, { signal });
	panel.addEventListener("pointermove", (event) => {
		if (pulling || event.pointerType === "touch") return;
		const at = place(event), taken = isTaken(event.target), isOver = !taken && Boolean(things?.find(at));
		cursor(isOver ? "over" : "");
		point(taken || isOver ? null : at);
	}, { signal });
	panel.addEventListener("pointerleave", () => { if (!pulling) { cursor(""); point(null); } }, { signal });
	window.addEventListener("pointerup", (event) => { if (event.pointerType !== "touch") release(); }, { signal });
	window.addEventListener("pointercancel", (event) => { if (event.pointerType !== "touch") undo(); }, { signal });

	// A finger can also be there to scroll. It tears or carries when it goes across, or when it was held for a moment first. On a thing that is a very short
	// moment, so that only a flick scrolls from there. Until it is clear what the finger wants, a thing that lies under it stays as it is.
	const HELD = 170, TAKES = 65, LATE = 45, MOVED = 7; // ms, the same on a thing, how late a move can come when the page is busy, ms, and px
	let start = null, stays = false, holding = 0; // stays: it is clear that the page doesn't scroll
	const take = () => { clearTimeout(holding); if (!pulling) press(start, true); };
	const leave = () => { clearTimeout(holding); start = null; };
	panel.addEventListener("touchstart", ({ touches, target, timeStamp }) => {
		leave();
		if (touches.length > 1 || isTaken(target)) return undo();
		const { clientX, clientY } = touches[0], lies = Boolean(things?.isLying(place(touches[0])));
		start = { clientX, clientY, when: timeStamp };
		stays = false;
		if (lies) holding = setTimeout(take, TAKES + LATE);
		else take();
		start.takes = lies || carrying ? TAKES : HELD;
	}, { passive: true, signal });
	panel.addEventListener("touchmove", (event) => {
		if (!start) return;
		const finger = event.touches[0];
		if (!stays && event.timeStamp - start.when < start.takes) { // by its own time
			const across = Math.abs(finger.clientX - start.clientX), down = Math.abs(finger.clientY - start.clientY);
			if (Math.hypot(across, down) < MOVED) return;
			if (down > across) { leave(); return undo(); }
		}
		if (!event.cancelable) { leave(); return undo(); } // the page scrolls already, and it never does both
		event.preventDefault();
		stays = true;
		take();
		pull(finger);
	}, { passive: false, signal });
	panel.addEventListener("touchend", () => { leave(); release(); }, { signal });
	panel.addEventListener("touchcancel", () => { leave(); undo(); }, { signal });
	signal?.addEventListener("abort", leave);
}
