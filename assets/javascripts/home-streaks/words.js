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

	// Every line of the words where it is on the page, with its font. A whole line at once, so the spaces in it are
	// those of the font: Safari only tells to the px where a word is, which would eat into them.
	function lines(edge) {
		const all = [], range = document.createRange();
		for (const block of find(blocks)) for (const texts = document.createTreeWalker(block, NodeFilter.SHOW_TEXT); texts.nextNode();) {
			const text = texts.currentNode, parent = text.parentElement;
			const { fontStyle, fontWeight, fontSize, fontFamily, color } = getComputedStyle(parent);
			soft.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
			const { font } = soft, { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = soft.measureText("x");
			const place = (from, to) => { range.setStart(text, from); range.setEnd(text, to); return box(range, edge); };
			const found = [];
			for (const { index, 0: word } of text.data.matchAll(/\S+/g)) {
				const { y, height } = place(index, index + word.length), last = found[found.length - 1];
				if (last && Math.abs(last.y - y) < height / 2) last.to = index + word.length;
				else found.push({ y, from: index, to: index + word.length });
			}
			const own = box(parent, edge);
			for (const { from, to } of found) {
				const { x, y, width, height } = place(from, to), line = text.data.slice(from, to).replace(/\s+/g, " ");
				if (!width) continue;
				const drawn = soft.measureText(line).width;
				all.push({
					line, font, color, y: y + (height + up - down) / 2,
					x: Math.abs(x - own.x) < 1.5 ? own.x : x, // the element's own edge is exact
					fit: Math.abs(drawn - width) > 2 ? width / drawn : 1, // where the letters come out wider or narrower than on the page
				});
			}
		}
		return all;
	}
	// Draws it with how: fillText or strokeText.
	function write(pen, how, { line, x, y, fit }) {
		pen.save();
		pen.translate(x, y);
		pen.scale(fit, 1);
		pen[how](line, 0, 0);
		pen.restore();
	}
	function start(pen, width, height) {
		Object.assign(pen.canvas, { width, height }); // which also wipes it
		return panel.getBoundingClientRect();
	}
	return {
		// The soft edges, one dot to a px, in red.
		edges() {
			const { width, height } = panel.getBoundingClientRect(), edge = start(soft, Math.ceil(width), Math.ceil(height));
			const all = lines(edge), boxes = find(still ? `${icons}, ${still}` : icons).map((one) => box(one, edge));
			soft.lineJoin = "round";
			// From far to near and faint to full, for all of them at once: where they meet, the nearest counts.
			for (let wide = EDGE; wide >= FULL; wide -= 1) {
				soft.fillStyle = soft.strokeStyle = `rgb(${Math.round((255 * (EDGE + 1 - wide)) / (EDGE + 1 - FULL))} 0 0)`;
				for (const { x, y, width: w, height: h } of boxes) soft.fillRect(x - wide, y - wide, w + wide * 2, h + wide * 2);
				soft.lineWidth = wide * 2;
				for (const one of all) {
					if (soft.font !== one.font) soft.font = one.font;
					write(soft, "strokeText", one);
				}
			}
			return soft.canvas;
		},
		// The letters and icons themselves, in the dots of the screen.
		letters(width, height, dots) {
			const edge = start(sharp, width, height);
			sharp.scale(dots, dots);
			for (const one of lines(edge)) {
				Object.assign(sharp, { font: one.font, fillStyle: one.color });
				write(sharp, "fillText", { ...one, y: Math.round(one.y) }); // as the browser does, or they jump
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
