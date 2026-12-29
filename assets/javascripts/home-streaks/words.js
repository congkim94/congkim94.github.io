// Where the letters of the panel are, with a soft edge around each, so the light can keep to what lets them be
// read there. White on black, one dot to a px.
const EDGE = 11, FULL = 2; // px around each letter: as far as it goes, and where it is full

// boxes: what isn't text, such as an icon.
export function createWords({ panel, boxes }) {
	const canvas = document.createElement("canvas"), pen = canvas.getContext("2d");

	// Every word where the page has set it, with its font.
	function* words(edge) {
		const texts = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT), range = document.createRange();
		while (texts.nextNode()) {
			const text = texts.currentNode, style = getComputedStyle(text.parentElement);
			if (!text.data.trim() || style.visibility === "hidden") continue;
			const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
			const spacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
			pen.font = font;
			const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText("x");
			for (const { index, 0: word } of text.data.matchAll(/\S+/g)) {
				range.setStart(text, index);
				range.setEnd(text, index + word.length);
				const { left, top, width, height } = range.getBoundingClientRect();
				if (width) yield { word, font, spacing, x: left - edge.left, y: top - edge.top + (height + up - down) / 2 };
			}
		}
	}
	return function draw() {
		const edge = panel.getBoundingClientRect(), all = [...words(edge)];
		const others = [...panel.querySelectorAll(boxes)].map((one) => one.getBoundingClientRect());
		Object.assign(canvas, { width: Math.ceil(edge.width), height: Math.ceil(edge.height) }); // which also wipes it
		pen.lineJoin = "round";
		// From far to near and faint to full, for all of them at once: where they meet, the nearest counts.
		for (let wide = EDGE; wide >= FULL; wide -= 1) {
			pen.fillStyle = pen.strokeStyle = `rgb(${Math.round((255 * (EDGE + 1 - wide)) / (EDGE + 1 - FULL))} 0 0)`;
			for (const { left, top, width, height } of others) pen.fillRect(left - edge.left - wide, top - edge.top - wide, width + wide * 2, height + wide * 2);
			pen.lineWidth = wide * 2;
			for (const { word, font, spacing, x, y } of all) {
				if (pen.font !== font) pen.font = font;
				if ("letterSpacing" in pen) pen.letterSpacing = spacing;
				pen.strokeText(word, x, y);
			}
		}
		return canvas;
	};
}
