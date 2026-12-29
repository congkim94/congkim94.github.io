// The panel of the home page can be several things (_data/experiences.yml), and this changes between them. Each has
// a script that exports enter({ panel, canvas, signal }). It draws on the canvas, may put more into the panel, and
// stops when the signal says so. What it has put there is taken away here.
//
// One is only loaded when it is chosen. The one before stays until then, fades, and gives its memory back before
// the next one comes in.
const root = document.documentElement, panel = document.querySelector(".home-split__panel"), box = panel.querySelector(".experiences");
const button = box.querySelector(".experiences__button"), menu = box.querySelector(".experiences__menu"), status = box.querySelector("[role=status]");
const options = [...menu.querySelectorAll(".experiences__option")], own = [...panel.children]; // what is in the panel for all of them
const intro = panel.querySelector(".home-split__copy p"), usual = intro.dataset.usual, sentence = intro.dataset.rest;
const words = [".home-split__name", ".home-split__copy", ".home-split__year"].map((one) => panel.querySelector(one));
const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(0.23, 1, 0.32, 1)"; // --land-ease

let on = null, end = null; // the option that is on, and what ends it
let wanted = null, busy = false; // the last one chosen, and whether it is on its way

// How the page looks for one of them, apart from what it draws itself.
function dress({ dataset: { experience, panel: kind, control, intro: begins } }) {
	for (const one of options) panel.classList.toggle(`home-split__panel--${one.dataset.panel}`, one.dataset.panel === kind);
	root.dataset.experience = experience;
	box.dataset.control = control;
	const text = `${begins || usual}${sentence}`;
	if (intro.textContent !== text) intro.textContent = text;
}

// Its colors: those of the theme that was chosen, those of the time of day, or the one theme it has.
const themes = [...menu.querySelectorAll(".theme-switch__input")];
const kept = () => {
	const asked = new URLSearchParams(location.search).get("theme");
	if (themes.some(({ value }) => value === asked)) return asked;
	try { return localStorage.getItem("theme"); } catch { return null; }
};
let chosen = "", smooth = null;
const fades = 700; // ms, a little longer than theme-switch.js takes for it
let settled = 0;
function color({ dataset: { control, wears } }, across) {
	smooth ??= root.style.transition;
	clearTimeout(settled);
	// The words are away while light turns to dark, and come back in their new color.
	root.style.transition = across ? smooth.split(", ").filter((one) => !one.startsWith("--day-ink ")).join(", ") : smooth;
	if (!on) chosen = kept();
	else if (on.dataset.control === "themes") chosen = root.dataset.theme;
	const theme = themes.find(({ value }) => value === chosen) || themes[0];
	if (control === "day") {
		window.ovalDayRest(false);
		delete root.dataset.theme;
		// From here on home-day.js fades by itself when the time moves on.
		settled = setTimeout(() => { root.style.transition = "none"; }, fades);
	} else {
		root.dataset.theme = wears || theme.value;
		theme.checked = true;
		window.ovalDayRest?.(true);
	}
}

const load = async ({ dataset: { script, control } }) => {
	const [scene] = await Promise.all([import(script), control === "day" && !window.ovalDayRest ? import("/assets/javascripts/home-day.js?v=76") : null]);
	if (control === "day") window.ovalDayMount();
	return scene;
};

const look = () => words.map((one) => ({ one, text: one.textContent, seen: one.checkVisibility?.() ?? Boolean(one.offsetParent), ...(({ left, top }) => ({ left, top }))(one.getBoundingClientRect()) }));
const play = (one, frames, duration, easing, delay = 0) => one.animate(frames, { duration, easing, delay, fill: "both" });

// The words that will be somewhere else, or say something else, or all of them. The others stay as they are.
function movers(to, all) {
	const now = look();
	dress(to);
	const then = look();
	dress(on);
	return now.map((a, i) => ({ one: a.one, goes: a.seen, comes: then[i].seen, down: then[i].top - a.top, same: !all && a.seen === then[i].seen && Math.abs(a.left - then[i].left) < 2 && Math.abs(a.top - then[i].top) < 2 && a.text === then[i].text })).filter(({ same }) => !same);
}

// Takes the one that is on away, and all it has left behind.
function clear() {
	end?.abort();
	for (const one of [...panel.children]) if (!own.includes(one)) {
		// Its memory is given back, or it would wait for the browser to clean up, which only has room for so many.
		for (const canvas of one.matches("canvas") ? [one] : one.querySelectorAll("canvas")) canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
		one.remove();
	}
	panel.classList.remove("is-lit", "is-still", "is-torn");
}
function bring(scene, option) {
	const canvas = Object.assign(document.createElement("canvas"), { className: "home-split__shader" });
	canvas.setAttribute("aria-hidden", "true");
	panel.prepend(canvas);
	getComputedStyle(canvas).opacity; // so that it fades in
	end = new AbortController();
	on = option;
	try {
		scene.enter({ panel, canvas, signal: end.signal });
	} catch (error) {
		console.warn(`${option.textContent.trim()} can't be shown.`, error);
		panel.classList.add("is-still");
	}
}

async function change(to) {
	const scene = await load(to);
	if (to !== wanted) return; // another one was chosen in the meantime
	// Between a theme and the time of day the whole page can turn from dark to light.
	const across = on.dataset.control === "day" !== (to.dataset.control === "day");
	const animate = motionOk && !document.hidden, moving = animate ? movers(to, across) : [];
	if (animate) {
		const parts = [...panel.children].filter((one) => !own.includes(one));
		await Promise.all([
			...parts.map((one) => play(one, [{ opacity: getComputedStyle(one).opacity }, { opacity: 0 }], 380, "ease")),
			...moving.filter(({ goes }) => goes).map(({ one, down }) => play(one, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateY(${Math.sign(down) * 14}px)` }], 260, "ease-in")),
		].map(({ finished }) => finished.catch(() => {})));
	}
	clear();
	color(to, across);
	dress(to);
	bring(scene, to);
	for (const { one, comes, down } of moving) {
		for (const old of one.getAnimations()) if (old instanceof Animation && !(old instanceof CSSTransition)) old.cancel();
		if (comes) play(one, [{ opacity: 0, transform: `translateY(${Math.sign(down) * -18}px)` }, { opacity: 1, transform: "none" }], 620, EASE, across ? 160 : 0).finished.then((done) => done.cancel(), () => {});
	}
}

// One change at a time. Whoever chooses quickly gets the last one chosen.
const mark = (option) => { for (const one of options) one.setAttribute("aria-pressed", String(one === option)); };
async function go(option) {
	wanted = option;
	mark(option);
	if (busy) return;
	busy = true;
	box.classList.add("is-loading");
	while (wanted !== on) {
		try {
			await change(wanted);
		} catch (error) {
			console.warn("This experience can't be loaded.", error);
			wanted = on; // what was there stays
			mark(on);
		}
	}
	busy = false;
	box.classList.remove("is-loading");
	keep(on.dataset.experience);
	status.textContent = `${on.textContent.trim()} is on.`;
}
// For the next visit. An address that asks for one would win over that, so it changes along.
function keep(name) {
	try { localStorage.setItem("experience", name); } catch {}
	const url = new URL(location.href);
	if (!url.searchParams.has("experience")) return;
	url.searchParams.set("experience", name);
	history.replaceState(history.state, "", url);
}

// The menu. It closes with a choice, so that the change can be seen, but stays open while a theme or time is tried.
const isOpen = () => box.classList.contains("is-open");
const open = (yes) => {
	box.classList.toggle("is-open", yes);
	button.setAttribute("aria-expanded", String(yes));
};
button.addEventListener("click", () => open(!isOpen()));
document.addEventListener("pointerdown", ({ target }) => { if (!box.contains(target)) open(false); });
box.addEventListener("focusout", ({ relatedTarget }) => { if (relatedTarget && !box.contains(relatedTarget)) open(false); });
document.addEventListener("keydown", ({ key }) => {
	if (key !== "Escape" || !isOpen()) return;
	open(false);
	button.focus();
});
for (const option of options) {
	option.addEventListener("click", () => {
		open(false);
		button.focus({ preventScroll: true });
		go(option);
	});
	for (const type of ["pointerenter", "focus"]) option.addEventListener(type, () => { import(option.dataset.script).catch(() => {}); }, { once: true });
}

// The first one. The page is already dressed for it (split.html).
wanted = options.find((one) => one.dataset.experience === root.dataset.experience) || options[0];
mark(wanted);
busy = true;
load(wanted).then((scene) => [scene, wanted], async (error) => {
	console.warn("This experience can't be loaded.", error);
	return [await load(options[0]), options[0]];
}).then(([scene, option]) => {
	color(option);
	dress(option);
	bring(scene, option);
	busy = false;
	if (wanted !== on) go(wanted); // chosen before it was here
}, () => { panel.classList.add("is-still"); });
window.__experiences = { go: (name) => go(options.find((one) => one.dataset.experience === name)), on: () => on?.dataset.experience, busy: () => busy }; // for the tests
