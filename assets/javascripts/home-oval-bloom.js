// The form on the home page's hero. Where it can't be drawn the page is the sentence alone.
import { mountBloom } from "./home-bloom/bloom.js?v=1";

const hero = document.querySelector(".hero-oval");

if (hero) {
	window.__bloom = mountBloom({ // to look at a given moment: __bloom.at(seconds, [x, y])
		banner: hero.querySelector(".hero-v2__banner"),
		words: hero.querySelector(".hero-oval__tagline"),
	});
}
