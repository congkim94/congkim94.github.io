// A small picker for trying versions of the home page. groups: [kind, title, [[key, name, swatch, data], ...]].
// swatch: a CSS background to show in front of the name, if any. data: what the swatch carries as data-*.
// chosen: the key picked in each kind. The choice is kept in the address, so that it can be shared.
// onPick may change the rest of chosen: null is none. Returns the groups, to hide and show.
export function showPicker(groups, chosen, onPick) {
	const url = new URL(location.href), bar = document.createElement("div");
	bar.className = "home-picker";
	const buttons = [];
	const mark = () => { for (const [kind, key, button] of buttons) button.setAttribute("aria-pressed", String(chosen[kind] === key)); };
	// Where a row is longer than the screen, bring the chosen one into it.
	const show = () => { for (const [kind, key, button] of buttons) if (chosen[kind] === key) button.parentElement.scrollLeft = button.offsetLeft - (button.parentElement.clientWidth - button.offsetWidth) / 2; };
	for (const [kind, title, options] of groups) {
		const group = document.createElement("div");
		group.className = "home-picker__group";
		group.setAttribute("role", "group");
		group.setAttribute("aria-label", title);
		for (const [key, name, swatch, data] of options) {
			const button = document.createElement("button");
			button.type = "button";
			button.className = "type-label home-picker__option";
			button.dataset.key = key;
			button.textContent = name;
			if (swatch) {
				const dot = document.createElement("span");
				dot.className = "home-picker__swatch";
				Object.assign(dot.dataset, data);
				dot.style.background = swatch;
				button.prepend(dot);
			}
			button.addEventListener("click", () => {
				chosen[kind] = key;
				onPick(chosen);
				for (const [each, one] of Object.entries(chosen)) one ? url.searchParams.set(each, one) : url.searchParams.delete(each);
				history.replaceState(history.state, "", url.href.replace("explore=&", "explore&"));
				mark();
				show();
			});
			buttons.push([kind, key, button]);
			group.append(button);
		}
		bar.append(group);
	}
	mark();
	document.body.append(bar);
	show();
	return [...bar.children];
}

// What the address asks for, or the first option.
export const asked = (kind, options) => {
	const key = new URLSearchParams(location.search).get(kind);
	return options.some(([one]) => one === key) ? key : options[0][0];
};
