// What falls out of a tear, one after the other, and what it is made of.

// How long the longer side of each really is, cm, and how much it jumps. So next to each other they have the sizes they have in a room. The first is
// what the hint lets out. The last number is how much the air holds it up, for what is light.
// The bike is put aside for now. This brings it back: ["bike", 162, 0.24]
export const THINGS = [
	["ball", 6.7, 0.66], ["passport", 12.6, 0.2, false, 0.8], ["macbook", 30.5, 0.2], ["pants", 108, 0, false, 0.6], ["cap", 25.5, 0.1, false, 1], ["racket", 68.4, 0.3], ["ball", 6.7, 0.66],
	["bomber", 103, 0, false, 0.7], ["boot", 27.5, 0.18], ["pixel", 14.75, 0.28], ["shirt", 104, 0, false, 1.1], ["aer", 56.5, 0.12], ["manta", 20, 0.1, false, 1.2], ["tabi", 29, 0.18],
	["blazer", 85, 0, false, 0.6], ["roller", 34.5, 0.34], ["racket_black", 68.4, 0.3], ["boot", 27.5, 0.18, true], ["sony", 19.2, 0.18], ["suitcase", 72.4, 0.2], ["tabi", 29, 0.18, true], ["ball", 6.7, 0.66],
];
export const HEAVY = 0.28; // kg. The cat runs from what is heavier than that, when it falls on her
// What they are made of. kg: how heavy the real one is. grips: how well it holds on to what it lies on, from slick
// metal to rubber. dulls: how much of a jump it swallows when something lands on it.
// What is flat doesn't stand. lies: how thick it is then, cm, and clothes, too. deep: how far the others go back, in parts of their longer side.
// swings: how far it can be turned to its side when it comes, radians. leans: it leans at the wall, behind all the others. flops: it is so soft that it can't stand on its edge.
export const MADE = {
	ball: { kg: 0.06, grips: 0.6, deep: 1 }, passport: { kg: 0.04, grips: 0.4, lies: 0.7, swings: 0.9 }, racket: { kg: 0.3, grips: 0.4, lies: 2.2, swings: 0.7 }, racket_black: { kg: 0.3, grips: 0.4, lies: 2.2, swings: 0.7 }, cap: { kg: 0.1, grips: 0.7, dulls: 0.75, deep: 0.7 },
	macbook: { kg: 1.6, grips: 0.34, lies: 1.6, swings: 0.6 }, boot: { kg: 0.8, grips: 0.62, deep: 0.36 }, roller: { kg: 0.5, grips: 0.75, dulls: 0.3, deep: 0.44 }, manta: { kg: 0.06, grips: 0.7, dulls: 0.7, deep: 0.8, flops: true },
	bike: { kg: 11, grips: 0.55, deep: 0.05, swings: 1.27, leans: true }, tabi: { kg: 0.35, grips: 0.62, lies: 8 }, pixel: { kg: 0.19, grips: 0.3, lies: 1.1, swings: 0.9 }, aer: { kg: 1.7, grips: 0.6, dulls: 0.5, deep: 0.4 },
	bomber: { kg: 1.3, grips: 0.75, lies: 9 }, pants: { kg: 0.7, grips: 0.8, lies: 5 }, blazer: { kg: 1, grips: 0.7, lies: 6 }, sony: { kg: 0.25, grips: 0.5, lies: 7 }, suitcase: { kg: 3.5, grips: 0.36, deep: 0.42 }, shirt: { kg: 0.3, grips: 0.7, lies: 4 },
};
