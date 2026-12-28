// The form in the left panel of the split home page, below the intro. Where it can't be drawn the
// panel is plain.
import { mountBloom } from "./home-bloom/bloom.js?v=4";

const panel = document.querySelector(".home-split__panel");

if (panel) {
	const bloom = mountBloom({
		canvas: panel.querySelector(".home-split__shader"),
		words: panel.querySelector(".home-split__copy"),
		foot: 34, // the year
		place(width, height, [, , , bottom]) {
			// It hangs from a point under the intro and opens downward, as large as there is room for.
			const room = height - bottom, ring = Math.min(width * 0.21, room < 340 ? room / 3.9 : (room - 90) / 4.3);
			const top = bottom + Math.max(ring * 0.80, 46);
			return { from: [width * 0.47, top], away: Math.PI / 2 - 0.10, ring, tall: [1.12, 0.92], room: height - top - 44 };
		},
	});
	if (bloom) panel.classList.add("is-lit");
	window.__bloom = bloom; // to look at a given moment: __bloom.at(seconds, [x, y])
}

if (window.__bloom && new URLSearchParams(location.search).has("explore")) import("./home-bloom/explore.js?v=2").then(({ explore }) => explore(window.__bloom));
