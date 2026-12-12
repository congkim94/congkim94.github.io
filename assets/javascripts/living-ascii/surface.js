// 2D surfaces and image decode that work on the page and inside a worker.
// OffscreenCanvas is preferred so crop, grade, and map reads never need the DOM.

export function createSurface(width, height) {
	if (typeof OffscreenCanvas === "function") {
		const canvas = new OffscreenCanvas(width, height);
		const ctx = canvas.getContext("2d", { willReadFrequently: true });
		if (ctx) return { canvas, ctx };
	}
	if (typeof document !== "undefined") {
		const canvas = document.createElement("canvas");
		canvas.width = width;
		canvas.height = height;
		const ctx = canvas.getContext("2d", { willReadFrequently: true });
		if (ctx) return { canvas, ctx };
	}
	throw new Error("no 2d surface");
}

export async function loadBitmap(url) {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`could not load image: ${url}`);
	const blob = await response.blob();
	if (typeof createImageBitmap === "function") {
		return createImageBitmap(blob);
	}
	if (typeof Image === "function") {
		const objectUrl = URL.createObjectURL(blob);
		try {
			return await new Promise((resolve, reject) => {
				const img = new Image();
				img.onload = () => resolve(img);
				img.onerror = () => reject(new Error(`could not load image: ${url}`));
				img.src = objectUrl;
			});
		} finally {
			URL.revokeObjectURL(objectUrl);
		}
	}
	throw new Error(`could not decode image: ${url}`);
}

export function releaseBitmap(image) {
	if (image && typeof image.close === "function") image.close();
}
