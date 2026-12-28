// Shapes and colors to try on the form. Only loaded with ?explore in the address.
import { showPicker, asked } from "../home-picker.js?v=1";
import { SHAPES, COLORS } from "./variations.js?v=2";

export function explore(bloom) {
	const shapes = Object.entries(SHAPES).map(([key, { name }]) => [key, name]), colors = Object.entries(COLORS).map(([key, { name }]) => [key, name]);
	const chosen = { shape: asked("shape", shapes), color: asked("color", colors) };
	const put = () => bloom.wear(SHAPES[chosen.shape].shape, COLORS[chosen.color].colors);
	showPicker([["shape", "Shape", shapes], ["color", "Color", colors]], chosen, put);
	put();
}
