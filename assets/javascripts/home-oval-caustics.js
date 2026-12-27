// The light on the home page's hero, as if a glass stood beside it. Where it can't be drawn the
// page is the sentence alone.
import { mountCaustics } from "./home-caustics/caustics.js?v=3";

const hero = document.querySelector(".hero-oval");

if (hero) {
	window.__caustics = mountCaustics({ // to look at a given moment: __caustics.at(seconds)
		banner: hero.querySelector(".hero-v2__banner"),
		words: hero.querySelector(".hero-oval__tagline"),
	});
}
