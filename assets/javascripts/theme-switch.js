// The switch for the page's theme (home-v2/theme-switch.html). The colors are in _themes.scss. The
// choice is kept for the next visit, where the head of the page puts it on before the first paint.
// Whatever draws with the colors itself hears of a new one by the event "theme" on window.
const root = document.documentElement, box = document.querySelector(".theme-switch"), button = box.querySelector(".theme-switch__button"), inputs = [...box.querySelectorAll(".theme-switch__input")];

if (button) {
	// It stays open while themes are tried, and closes with the button, Escape, or a turn to something else.
	const isOpen = () => box.classList.contains("is-open");
	const open = (yes) => {
		box.classList.toggle("is-open", yes);
		button.setAttribute("aria-expanded", String(yes));
	};
	button.addEventListener("click", () => open(!isOpen()));
	document.addEventListener("pointerdown", (event) => { if (!box.contains(event.target)) open(false); });
	box.addEventListener("focusout", ({ relatedTarget }) => { if (relatedTarget && !box.contains(relatedTarget)) open(false); });
	// On the document, since Safari gives a button that is clicked no focus.
	document.addEventListener("keydown", (event) => {
		if (event.key !== "Escape" || !isOpen()) return;
		open(false);
		button.focus();
	});
}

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
