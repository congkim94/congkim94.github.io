// The panel of curtain.html: rings of light with light streaming up from them.
import { mountCurtain } from "./home-curtain/scene.js?v=3";

const panel = document.querySelector(".home-split__panel");
const style = getComputedStyle(document.documentElement);
const color = (part) => { const hex = style.getPropertyValue(`--flame-${part}`).trim(); return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); };
const curtain = mountCurtain({
	canvas: panel.querySelector(".home-split__shader"),
	words: { blocks: ".home-split__name a, .home-split__copy p, .home-split__year", icons: ".home-split__contact-icon", still: ".theme-switch" },
	room: color("room"),
	ink: color("ink"),
});

if (curtain) {
	panel.classList.add("is-lit");
	window.__curtain = curtain;
}
