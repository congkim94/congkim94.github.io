// A soft edge around each letter and icon of the panel, where the page has set them, so the light can keep to what
// lets them be read there.
const EDGE = 11, FULL = 2; // px around each letter: as far as the soft edge goes, and where it is full

// blocks: the words. icons: the pictures among them. still: what else has to be seen.
export function createWords({ panel, blocks, icons, still }) {
	const soft = document.createElement("canvas").getContext("2d");
	const find = (selector) => [...panel.querySelectorAll(selector)];
	const box = (one, edge) => { const { left, top, width, height } = one.getBoundingClientRect(); return { x: left - edge.left, y: top - edge.top, width, height }; };

	// Every line of the words where it is on the page, with its font. A whole line at once, so the spaces in it are
	// those of the font: Safari only tells to the px where a word is, which would eat into them.
	function lines(edge) {
		const all = [], range = document.createRange();
		for (const block of find(blocks)) for (const texts = document.createTreeWalker(block, NodeFilter.SHOW_TEXT); texts.nextNode();) {
			const text = texts.currentNode, parent = text.parentElement;
			const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(parent);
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
					line, font, y: y + (height + up - down) / 2,
					x: Math.abs(x - own.x) < 1.5 ? own.x : x, // the element's own edge is exact
					fit: Math.abs(drawn - width) > 2 ? width / drawn : 1, // where the letters come out wider or narrower than on the page
				});
			}
		}
		return all;
	}
	return {
		// The soft edges, one dot to a px, in red.
		edges() {
			const edge = panel.getBoundingClientRect(), { width, height } = edge;
			Object.assign(soft.canvas, { width: Math.ceil(width), height: Math.ceil(height) }); // which also wipes it
			const all = lines(edge), boxes = find(`${icons}, ${still}`).map((one) => box(one, edge));
			soft.lineJoin = "round";
			// From far to near and faint to full, for all of them at once: where they meet, the nearest counts.
			for (let wide = EDGE; wide >= FULL; wide -= 1) {
				soft.fillStyle = soft.strokeStyle = `rgb(${Math.round((255 * (EDGE + 1 - wide)) / (EDGE + 1 - FULL))} 0 0)`;
				for (const { x, y, width: w, height: h } of boxes) soft.fillRect(x - wide, y - wide, w + wide * 2, h + wide * 2);
				soft.lineWidth = wide * 2;
				for (const one of all) {
					if (soft.font !== one.font) soft.font = one.font;
					soft.save();
					soft.translate(one.x, one.y);
					soft.scale(one.fit, 1);
					soft.strokeText(one.line, 0, 0);
					soft.restore();
				}
			}
			return soft.canvas;
		},
	};
}
