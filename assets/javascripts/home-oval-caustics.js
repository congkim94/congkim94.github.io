// Drafts of the glow as light through glass, to choose from. They show only with ?idea=lens,
// water, cup or ribbon in the address, with a small switch to go from one to the next.
const hero = document.querySelector(".hero-oval");
const asked = new URLSearchParams(location.search).get("idea");

if (hero && asked !== null) {
	const { mountCaustics, names } = await import("./home-caustics/caustics.js?v=1"); // not for anyone else
	const caustics = mountCaustics({
		banner: hero.querySelector(".hero-v2__banner"),
		stage: hero.querySelector(".hero-oval__stage"),
		words: hero.querySelector(".hero-oval__tagline"),
		onReady: () => document.documentElement.classList.add("has-caustics"),
	});
	if (caustics) {
		const options = [["", "Today"], ...names];
		const bar = document.createElement("nav");
		bar.className = "idea-switch";
		bar.setAttribute("aria-label", "Drafts of the glow");
		const pick = (key) => {
			document.documentElement.classList.toggle("has-caustics", key !== "");
			if (key) caustics.show(key);
			for (const button of bar.children) button.setAttribute("aria-pressed", String(button.dataset.idea === key));
			const url = new URL(location.href);
			url.searchParams.set("idea", key);
			history.replaceState(history.state, "", url);
		};
		for (const [key, name] of options) {
			const button = document.createElement("button");
			button.type = "button";
			button.className = "type-label idea-switch__option";
			button.dataset.idea = key;
			button.textContent = name;
			button.addEventListener("click", () => pick(key));
			bar.append(button);
		}
		document.body.append(bar);
		pick(options.some(([key]) => key === asked) ? asked : names[0][0]);
		window.__caustics = caustics;
	}
}
