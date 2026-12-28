// The form on the home page's hero. Where it can't be drawn the page is the sentence alone.
import { mountBloom } from "./home-bloom/bloom.js?v=4";

const hero = document.querySelector(".hero-oval");

if (hero) {
	const canvas = document.createElement("canvas");
	canvas.className = "hero-bloom";
	canvas.setAttribute("aria-hidden", "true");
	hero.querySelector(".hero-v2__banner").prepend(canvas);
	window.__bloom = mountBloom({ // to look at a given moment: __bloom.at(seconds, [x, y])
		canvas,
		words: hero.querySelector(".hero-oval__tagline"),
		behind: true,
		place(width, height, [left, top, right, bottom], around) {
			// The point rests to the right of the sentence and the form opens over it, so that its pale side
			// is behind the words and its heart beside them. Shapes that lie around their point stand at the
			// end of the sentence.
			const phone = window.innerWidth < 550, middle = (top + bottom) / 2, tall = [0.88, 1.12], rest = [1.05, 0.24];
			if (phone) {
				const ring = Math.min(width * 0.20, top * 0.18, 92);
				return { from: [width * 0.74, top - ring * (around ? 2.2 : 1.75)], away: Math.PI * 0.70, ring, tall, rest };
			}
			const ring = Math.min((right - left) * 0.25, height * 0.124);
			return { from: [right + ring * (around ? 2.5 : 1.95), middle + ring * 0.12], away: Math.PI + 0.04, ring, tall, rest };
		},
	});
	if (!window.__bloom) canvas.remove();
}

if (window.__bloom && new URLSearchParams(location.search).has("explore")) import("./home-bloom/explore.js?v=2").then(({ explore }) => explore(window.__bloom));
