// The panel of curtain.html: rings of light with light pouring down from them.
import { mountCurtain } from "./home-curtain/scene.js?v=6";

const panel = document.querySelector(".home-split__panel");
const style = getComputedStyle(document.documentElement);
const color = (part) => { const hex = style.getPropertyValue(`--flame-${part}`).trim(); return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); };
const curtain = mountCurtain({
	canvas: panel.querySelector(".home-split__shader"),
	words: { blocks: ".home-split__name a, .home-split__copy p", icons: ".home-split__contact-icon", still: ".theme-switch", calm: ".home-split__copy" },
	room: color("room"),
	ink: color("ink"),
});

if (curtain) {
	panel.classList.add("is-lit");
	window.__curtain = curtain;
}
