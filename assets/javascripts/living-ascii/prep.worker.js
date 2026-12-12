// Grade and map the grass photo off the page. Three stays on the main
// thread; this worker only fetches, decodes, crops, grades, and derives maps.
import { loadImage, deriveMapData } from "./maps-data.js";
import { PHASES, cropTo, resolvePhase } from "./grade.js";

let source = null;
let crop = null;
let gen = 0;
const built = new Set();

function pack(key) {
	const phase = resolvePhase(key);
	const graded = PHASES[phase].grade(crop);
	const map = deriveMapData(graded);
	const bitmap = typeof graded.transferToImageBitmap === "function"
		? graded.transferToImageBitmap()
		: null;
	if (!bitmap) throw new Error("graded surface cannot transfer a bitmap");
	built.add(phase);
	return {
		phase,
		bitmap,
		map,
		light: PHASES[phase].light,
	};
}

function postPacked(type, packed) {
	self.postMessage(
		{ type, gen, ...packed },
		[packed.bitmap, packed.map.data.buffer]
	);
}

self.onmessage = async (event) => {
	const msg = event.data || {};
	try {
		if (msg.type === "boot") {
			gen = msg.gen;
			built.clear();
			if (!source) source = await loadImage(msg.url);
			crop = cropTo(source, msg.width / msg.height, msg.focus);
			postPacked("ready", pack(msg.phase));
			return;
		}
		if (msg.type === "fill") {
			if (msg.gen !== gen || !crop) return;
			const phase = resolvePhase(msg.phase);
			if (built.has(phase)) return;
			postPacked("variant", pack(phase));
		}
	} catch (error) {
		self.postMessage({
			type: "error",
			gen: msg.gen,
			message: error && error.message ? error.message : String(error),
		});
	}
};
