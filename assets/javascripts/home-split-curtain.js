// The panel of curtain.html: rings of light with light streaming up from them.
import { mountCurtain } from "./home-curtain/scene.js?v=2";

const panel = document.querySelector(".home-split__panel");
const color = getComputedStyle(document.documentElement).getPropertyValue("--flame-room").trim();
const curtain = mountCurtain({
	canvas: panel.querySelector(".home-split__shader"),
	words: panel.querySelector(".home-split__copy"),
	room: [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255),
});

if (curtain) {
	panel.classList.add("is-lit");
	window.__curtain = curtain;
}
