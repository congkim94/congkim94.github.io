// A small pane of obscured glass beside the sentence. A switch changes what is behind it, and so
// does ?behind= in the address. Where it can't be drawn the pane is an even tone.
import { mountPane, names } from "./home-obscured/pane.js?v=2";

const hero = document.querySelector(".hero-oval");
const asked = new URLSearchParams(location.search).get("behind");
const first = names.some(([key]) => key === asked) ? asked : names[0][0];

if (hero) {
	// The pane hangs level with the middle of the sentence, however many lines that takes.
	const words = hero.querySelector(".hero-oval__tagline");
	new ResizeObserver(() => hero.style.setProperty("--copy-middle", `${words.offsetHeight / 2}px`)).observe(words);
}

const view = hero && mountPane({ pane: hero.querySelector(".hero-pane"), scene: first });

if (view) {
	const bar = document.createElement("nav");
	bar.className = "scene-switch";
	bar.setAttribute("aria-label", "What is behind the glass");
	const pick = (key) => {
		view.show(key);
		for (const button of bar.children) button.setAttribute("aria-pressed", String(button.dataset.key === key));
	};
	for (const [key, name] of names) {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "type-label scene-switch__option";
		button.dataset.key = key;
		button.textContent = name;
		button.addEventListener("click", () => {
			pick(key);
			const url = new URL(location.href);
			url.searchParams.set("behind", key);
			history.replaceState(history.state, "", url);
		});
		bar.append(button);
	}
	document.body.append(bar);
	pick(first);
	window.__pane = view; // to look at a given moment: __pane.at(seconds)
}
