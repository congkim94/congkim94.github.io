// The dots that switch the page's theme (home-v2/theme-switch.html). The colors are in _themes.scss. The
// choice is kept for the next visit, where the head of the page puts it on before the first paint.
// Whatever draws with the colors itself hears of a new one by the event "theme" on window.
const root = document.documentElement, inputs = [...document.querySelectorAll(".theme-switch__input")];

// The page changes along with the flame, not at once.
if (window.CSS?.registerProperty && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
	const parts = ["page", "sky", "ink", "muted", "tile", "on-tile", "on-tile-muted"].map((part) => `--day-${part}`), style = getComputedStyle(root);
	for (const name of parts) CSS.registerProperty({ name, syntax: "<color>", inherits: true, initialValue: style.getPropertyValue(name).trim() });
	root.style.transition = parts.map((part) => `${part} 600ms ease`).join(", ");
}

for (const input of inputs) {
	input.checked = input.value === root.dataset.theme;
	input.addEventListener("change", () => {
		root.dataset.theme = input.value;
		try { localStorage.setItem("theme", input.value); } catch (e) {}
		// An address that asks for a theme would win over the choice.
		const url = new URL(location.href);
		if (url.searchParams.has("theme")) {
			url.searchParams.set("theme", input.value);
			history.replaceState(history.state, "", url);
		}
		window.dispatchEvent(new Event("theme"));
	});
}
