// A small picker to try shapes and colors on the form. Only loaded with ?explore in the address,
// which also keeps the choice (?explore&shape=petals&color=iris), so that it can be sent to someone.
import { SHAPES, COLORS } from "./variations.js?v=1";

export function explore(bloom) {
	const url = new URL(location.href), chosen = { shape: url.searchParams.get("shape"), color: url.searchParams.get("color") };
	if (!SHAPES[chosen.shape]) chosen.shape = "bloom";
	if (!COLORS[chosen.color]) chosen.color = "hours";

	const bar = document.createElement("div");
	bar.className = "bloom-picker";
	const groups = [["shape", "Shape", SHAPES], ["color", "Color", COLORS]].map(([kind, title, all]) => {
		const group = document.createElement("div");
		group.className = "bloom-picker__group";
		group.setAttribute("role", "group");
		group.setAttribute("aria-label", title);
		for (const [key, one] of Object.entries(all)) {
			const button = document.createElement("button");
			button.type = "button";
			button.className = "type-label bloom-picker__option";
			button.dataset.key = key;
			button.textContent = one.name;
			button.addEventListener("click", () => {
				chosen[kind] = key;
				url.searchParams.set(kind, key);
				history.replaceState(history.state, "", url.href.replace("explore=&", "explore&"));
				put();
			});
			group.append(button);
		}
		bar.append(group);
		return [kind, group];
	});
	function put() {
		bloom.wear(SHAPES[chosen.shape].shape, COLORS[chosen.color].colors);
		for (const [kind, group] of groups) for (const button of group.children) button.setAttribute("aria-pressed", String(button.dataset.key === chosen[kind]));
	}
	document.body.append(bar);
	put();
}
