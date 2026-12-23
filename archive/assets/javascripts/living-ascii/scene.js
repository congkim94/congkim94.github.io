// What the sky (home-split-shader.js) and the court (home-split-ascii.js)
// share, so the split panel reads as one place: where the photo's horizon
// lands, and the colors of the light.

// The court photo. horizon is its height in the photo: 0 top, 1 bottom.
export const PHOTO = { width: 863, height: 575, horizon: 0.41 };

// When the strip is wider than the photo, keep the palm, the horizon, and the net.
export const FOCUS = [0.5, 0.52];

// Height of the horizon above the strip's bottom edge, 0..1, for a strip of
// this shape. Mirrors cropTo in grade.js.
export function horizonIn(aspect) {
	const span = Math.min(1, PHOTO.width / aspect / PHOTO.height);
	const top = (1 - span) * FOCUS[1];
	return 1 - (PHOTO.horizon - top) / span;
}

// The two lights in each day theme's glow, from home-day.js: highlight on the
// left, warmth right of center. haze is how much of the glow gathers over the
// sea: thin at midday, thick when the sun is low. water is that light once the
// sea has mirrored it.
export const LIGHT = {
	dawn: { highlight: "#4a7084", warmth: "#5a6e72", water: "#6f97a8", haze: 0.6 },
	sunrise: { highlight: "#ffd078", warmth: "#f08a4a", water: "#f6b79c", haze: 0.66 },
	noon: { highlight: "#ffdb4d", warmth: "#ffa861", water: "#c4e2f0", haze: 0.46 },
	sunset: { highlight: "#fabc54", warmth: "#f7854d", water: "#f79a80", haze: 0.78 },
	dusk: { highlight: "#8a5476", warmth: "#b8706f", water: "#b98299", haze: 0.7 },
	evening: { highlight: "#34507a", warmth: "#7aa4d0", water: "#7aa4d0", haze: 0.62 },
};

export function rgb(hex) {
	const n = parseInt(hex.slice(1), 16);
	return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
