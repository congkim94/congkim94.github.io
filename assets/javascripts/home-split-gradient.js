// Moving gradients in the left panel of the split home page. The page says which set it shows. Where
// they can't be drawn the panel shows a still one from the stylesheet.
//
// A set with a shape that has been chosen shows that one, in the colors of the page's theme. If the page
// has themes to choose from there is a picker for them. ?explore in the address is for the other shapes.
import { mountGradient } from "./home-gradient/gradient.js?v=7";
import { showPicker, asked } from "./home-picker.js?v=4";

const panel = document.querySelector(".home-split__panel"), root = document.documentElement;
const { default: set } = await (panel.dataset.gradient === "ember" ? import("./home-gradient/ember.js?v=6") : import("./home-gradient/dawn.js?v=1"));
const gradient = mountGradient({ canvas: panel.querySelector(".home-split__shader"), words: panel.querySelector(".home-split__copy"), set });
const settled = set.chosen && !new URLSearchParams(location.search).has("explore");

if (gradient) {
	panel.classList.add("is-lit");
	if (settled) wearTheme();
	else explore();
	window.__gradient = gradient; // to look at a given moment: __gradient.at(seconds, [x, y])
}
if (settled && panel.dataset.themes) chooseTheme(panel.dataset.themes.split(" "), JSON.parse(panel.dataset.flames) || {});

// The colors of the flame, from _themes.scss: uRoom is --flame-room.
function wearTheme() {
	const style = getComputedStyle(root);
	gradient?.wear(set.chosen, set.parts.map((part) => style.getPropertyValue(`--flame-${part.slice(1).toLowerCase()}`).trim()));
}

// Some themes have a choice of flames too, in a row of their own.
function chooseTheme(names, flames) {
	const named = (key) => key[0].toUpperCase() + key.slice(1);
	const themes = names.map((theme) => [theme, named(theme), "linear-gradient(90deg, var(--flame-room) 36%, var(--flame-hot) 36% 64%, var(--day-tile) 64%)", { theme }]);
	const rows = Object.entries(flames).map(([theme, kinds]) => [theme, kinds.map((flame) => [flame, named(flame), "linear-gradient(45deg, var(--flame-gold) 24%, var(--flame-hot) 52%, var(--flame-smoke) 84%)", { theme, flame }])]);
	const flamesOf = (theme) => rows.find(([one]) => one === theme)?.[1];
	// The page changes along with the flame, not at once.
	if (window.CSS?.registerProperty && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		const parts = ["page", "sky", "ink", "muted", "tile", "on-tile", "on-tile-muted"].map((part) => `--day-${part}`), style = getComputedStyle(root);
		for (const name of parts) CSS.registerProperty({ name, syntax: "<color>", inherits: true, initialValue: style.getPropertyValue(name).trim() });
		root.style.transition = parts.map((part) => `${part} 600ms ease`).join(", ");
	}
	const chosen = { theme: asked("theme", themes) };
	chosen.flame = flamesOf(chosen.theme) ? asked("flame", flamesOf(chosen.theme)) : null;
	let last = chosen.theme;
	const groups = showPicker([["theme", "Theme", themes], ...rows.map(([theme, kinds]) => ["flame", `Flame in ${named(theme)}`, kinds])], chosen, () => {
		if (chosen.theme !== last) chosen.flame = flamesOf(chosen.theme)?.[0][0] ?? null;
		last = chosen.theme;
		wear();
	});
	const wear = () => {
		root.dataset.theme = chosen.theme;
		if (chosen.flame) root.dataset.flame = chosen.flame;
		else delete root.dataset.flame;
		rows.forEach(([theme], i) => { groups[i + 1].hidden = theme !== chosen.theme; });
		wearTheme();
	};
	wear();
}

function explore() {
	const named = (all) => Object.entries(all).map(([key, one]) => [key, one.name, set.swatch && one.tones && set.swatch(one.tones)]), moves = named(set.moves), colors = named(set.colors);
	const chosen = { move: asked("move", moves), color: asked("color", colors) };
	const put = () => gradient.wear(chosen.move, chosen.color);
	showPicker([["move", "Movement", moves], ["color", "Color", colors]], chosen, put);
	put();
}
