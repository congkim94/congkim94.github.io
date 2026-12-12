// Everything the motion needs is read from the image itself:
//   R  ridge height   — heavily blurred luminance (the big hills)
//   G  clump height   — lightly blurred luminance (tufts that sway more)
//   BA strand direction, as a doubled-angle vector whose length is how
//      clearly the texture runs one way (structure tensor)
// The analysis runs on a copy MAP_WIDTH wide, so blur sizes mean the same
// thing for any input size and large photos don't stall the page.
import * as THREE from "/assets/javascripts/vendor/three.module.js";
import { deriveMapData, loadImage } from "./maps-data.js";

export { loadImage, deriveMapData };

export function mapsFromData(map) {
	const tex = new THREE.DataTexture(map.data, map.width, map.height, THREE.RGBAFormat);
	tex.minFilter = tex.magFilter = THREE.LinearFilter;
	tex.needsUpdate = true;
	return {
		tex,
		dominant: map.dominant,
		coherence: map.coherence,
		tint: map.tint,
	};
}

// Returns the map texture, the image's dominant strand direction (radians,
// y up, pointing rightward) which becomes the default wind, and its average
// linear colour scaled to a max channel of 1, which tints the gust sheen.
export function deriveMaps(img) {
	return mapsFromData(deriveMapData(img));
}
