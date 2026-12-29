// The words and icons of the panel, drawn as the page has set them, so they can be torn along with it. And a soft
// edge around each letter, so the light can keep to what lets them be read there.
const EDGE = 11, FULL = 2; // px around each letter: as far as the soft edge goes, and where it is full

// blocks: what is torn. icons: those of it that are pictures. still: what stays as it is, but has to be seen as well.
export function createWords({ panel, blocks, icons, still }) {
	const [soft, sharp] = [0, 1].map(() => document.createElement("canvas").getContext("2d"));
	const find = (selector) => [...panel.querySelectorAll(selector)];
	const box = (one, edge) => { const { left, top, width, height } = one.getBoundingClientRect(); return { x: left - edge.left, y: top - edge.top, width, height }; };
	const pictures = new Map(find(icons).map((one) => {
		const style = getComputedStyle(one), picture = new Image();
		picture.src = (style.maskImage || style.webkitMaskImage).replace(/^url\("?|"?\)$/g, "");
		return [one, picture];
	}));

	// Every word where it is on the page, with its font.
	function words(edge) {
		const all = [], range = document.createRange();
		for (const block of find(blocks)) for (const texts = document.createTreeWalker(block, NodeFilter.SHOW_TEXT); texts.nextNode();) {
			const text = texts.currentNode, { fontStyle, fontWeight, fontSize, fontFamily, color } = getComputedStyle(text.parentElement);
			soft.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
			const { font } = soft, { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = soft.measureText("x");
			for (const { index, 0: word } of text.data.matchAll(/\S+/g)) {
				range.setStart(text, index);
				range.setEnd(text, index + word.length);
				const { x, y, width, height } = box(range, edge);
				if (width) all.push({ word, font, color, x, y: y + (height + up - down) / 2 });
			}
		}
		return all;
	}
	function start(pen, width, height) {
		Object.assign(pen.canvas, { width, height }); // which also wipes it
		return panel.getBoundingClientRect();
	}
	return {
		// The soft edges, one dot to a px, in red.
		edges() {
			const { width, height } = panel.getBoundingClientRect(), edge = start(soft, Math.ceil(width), Math.ceil(height));
			const all = words(edge), boxes = find(`${icons}, ${still}`).map((one) => box(one, edge));
			soft.lineJoin = "round";
			// From far to near and faint to full, for all of them at once: where they meet, the nearest counts.
			for (let wide = EDGE; wide >= FULL; wide -= 1) {
				soft.fillStyle = soft.strokeStyle = `rgb(${Math.round((255 * (EDGE + 1 - wide)) / (EDGE + 1 - FULL))} 0 0)`;
				for (const { x, y, width: w, height: h } of boxes) soft.fillRect(x - wide, y - wide, w + wide * 2, h + wide * 2);
				soft.lineWidth = wide * 2;
				for (const { word, font, x, y } of all) {
					if (soft.font !== font) soft.font = font;
					soft.strokeText(word, x, y);
				}
			}
			return soft.canvas;
		},
		// The letters and icons themselves, in the dots of the screen.
		letters(width, height, dots) {
			const edge = start(sharp, width, height);
			sharp.scale(dots, dots);
			for (const { word, font, color, x, y } of words(edge)) {
				Object.assign(sharp, { font, fillStyle: color });
				sharp.fillText(word, x, Math.round(y)); // as the browser does, or they jump
			}
			for (const [one, picture] of pictures) {
				const { x, y, width: w, height: h } = box(one, edge);
				if (picture.complete && picture.naturalWidth) sharp.drawImage(picture, x, y, w, h);
			}
			return sharp.canvas;
		},
		boxes() { const edge = panel.getBoundingClientRect(); return find(blocks).map((one) => box(one, edge)); },
	};
}
