// The form on the home page's hero. Where it can't be drawn the page is the sentence alone.
import { mountBloom } from "./home-bloom/bloom.js?v=3";

const hero = document.querySelector(".hero-oval");

if (hero) {
	const canvas = document.createElement("canvas");
	canvas.className = "hero-bloom";
	canvas.setAttribute("aria-hidden", "true");
	hero.querySelector(".hero-v2__banner").prepend(canvas);
	window.__bloom = mountBloom({ // to look at a given moment: __bloom.at(seconds, [x, y])
		canvas,
		words: hero.querySelector(".hero-oval__tagline"),
		place(width, height, [, top, right, bottom]) {
			// It opens away from the end of the sentence, or upward from it on a phone.
			if (window.innerWidth < 550) return { from: [width * 0.46, top - 62], away: -Math.PI / 2 - 0.12, ring: Math.min(width * 0.18, top * 0.16), tall: [1.1, 0.86] };
			const ring = Math.min((width - right) * 0.178, height * 0.132);
			return { from: [right + ring * 1.02, (top + bottom) / 2 - ring * 0.05], away: -0.05, ring, tall: [0.86, 1.12] };
		},
	});
	if (!window.__bloom) canvas.remove();
}

if (window.__bloom && new URLSearchParams(location.search).has("explore")) import("./home-bloom/explore.js?v=1").then(({ explore }) => explore(window.__bloom));
