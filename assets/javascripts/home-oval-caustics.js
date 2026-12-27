// The light on the home page's hero, as if it had come through glass. There are four drafts of
// it. The page shows the ribbon. With ?idea=lens, water, cup or ribbon in the address there is a
// small switch to go from one to the next.
import { mountCaustics, names } from "./home-caustics/caustics.js?v=2";

const hero = document.querySelector(".hero-oval");
const CHOSEN = "ribbon";

// Where it can't be drawn the page is the sentence alone.
const caustics = hero && mountCaustics({
	banner: hero.querySelector(".hero-v2__banner"),
	stage: hero.querySelector(".hero-oval__stage"),
	words: hero.querySelector(".hero-oval__tagline"),
	idea: CHOSEN,
});

const asked = new URLSearchParams(location.search).get("idea");
if (caustics && asked !== null) {
	const bar = document.createElement("nav");
	bar.className = "idea-switch";
	bar.setAttribute("aria-label", "Drafts of the light");
	const pick = (key) => {
		caustics.show(key);
		for (const button of bar.children) button.setAttribute("aria-pressed", String(button.dataset.idea === key));
		const url = new URL(location.href);
		url.searchParams.set("idea", key);
		history.replaceState(history.state, "", url);
	};
	for (const [key, name] of names) {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "type-label idea-switch__option";
		button.dataset.idea = key;
		button.textContent = name;
		button.addEventListener("click", () => pick(key));
		bar.append(button);
	}
	document.body.append(bar);
	pick(names.some(([key]) => key === asked) ? asked : CHOSEN);
	window.__caustics = caustics; // for the tests
}
