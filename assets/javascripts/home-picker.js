// A small picker for trying versions of the home page. groups: [kind, title, [[key, name], ...]].
// chosen: the key picked in each kind. The choice is kept in the address, so that it can be shared.
export function showPicker(groups, chosen, onPick) {
	const url = new URL(location.href), bar = document.createElement("div");
	bar.className = "home-picker";
	const buttons = [];
	const mark = () => { for (const [kind, key, button] of buttons) button.setAttribute("aria-pressed", String(chosen[kind] === key)); };
	for (const [kind, title, options] of groups) {
		const group = document.createElement("div");
		group.className = "home-picker__group";
		group.setAttribute("role", "group");
		group.setAttribute("aria-label", title);
		for (const [key, name] of options) {
			const button = document.createElement("button");
			button.type = "button";
			button.className = "type-label home-picker__option";
			button.dataset.key = key;
			button.textContent = name;
			button.addEventListener("click", () => {
				chosen[kind] = key;
				url.searchParams.set(kind, key);
				history.replaceState(history.state, "", url.href.replace("explore=&", "explore&"));
				mark();
				onPick(chosen);
			});
			buttons.push([kind, key, button]);
			group.append(button);
		}
		bar.append(group);
	}
	mark();
	document.body.append(bar);
}

// What the address asks for, or the first option.
export const asked = (kind, options) => {
	const key = new URLSearchParams(location.search).get(kind);
	return options.some(([one]) => one === key) ? key : options[0][0];
};
