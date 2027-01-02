// The physics engine (Rapier, scripts/rapier.mjs), and the room that it keeps the hard things in. That has a floor and a wall at the back. On all
// the other sides it ends where the panel does, as seen from the camera (view.js): so nothing can get out of sight, and what leans there leans on the
// edge of the panel. In meters and seconds.
import { CoefficientCombineRule, ColliderDesc, Ray, RigidBodyDesc, World, start } from "../../vendor/rapier3d.js?v=1";
import { CELL, kinds } from "./beds.js?v=2";
import { between, cross, dot, plus, times, turned, undone, unit } from "./space.js?v=1";

const FILE = "/assets/javascripts/vendor/rapier3d.bin?v=1";
export let STEP = 1 / 120; // s. A phone takes steps that are twice as long, see createEngine()
export const FALLS = 7.1; // m/s². That is a little slower than it really is, as in the pictures of them
const FLOOR = 0.5, CLOTH = 0.8, THICK = 1; // how well the floor holds on to things, and cloth, and m that the walls are thick
const WALL = 1, THING = 2, BED = 4, ALL = 0xffff, kind = (its, meets = ALL) => ((its << 16) | meets) >>> 0; // what something is, and what it can touch
const PULL = 19, FASTEST = 9, STRONG = 40, SWINGS = 3.5, KEEPS = 14; // how fast the hand draws a thing to it, per second and m/s at most, and how hard, in times its weight. How soon it stops swinging, and how firmly the hand keeps its front to the front

const way = ([x, y, z]) => ({ x, y, z }), turn = ([x, y, z, w]) => ({ x, y, z, w }), list = ({ x, y, z }) => [x, y, z], listed = ({ x, y, z, w }) => [x, y, z, w];

let isThere = null; // once is enough, also when the experience is changed and comes back. When it fails it can be tried again
export const loadEngine = () => (isThere ||= fetch(FILE).then((answer) => {
	if (!answer.ok) throw new Error(FILE);
	return start(new Response(answer.body.pipeThrough(new DecompressionStream("gzip")), { headers: { "Content-Type": "application/wasm" } }));
}).catch((error) => { isThere = null; throw error; }));

// isPhone: it has half as much to do then, with steps that are twice as long
export function createEngine(isPhone = false) {
	STEP = isPhone ? 1 / 60 : 1 / 120;
	const turns = isPhone ? 0.36 : 0.2; // how much of that the hand does in one step
	const world = new World(way([0, -FALLS, 0])), ray = new Ray(way([0, 0, 0]), way([0, 0, -1])), owners = new Map(), beds = [];
	let walls = [];
	world.timestep = STEP;
	world.numSolverIterations = 6;

	// What holds on to what: both count, so that the one that is slick makes the other slide.
	const surface = (shape, grips, jumps) => shape.setFriction(Math.sqrt(grips)).setFrictionCombineRule(CoefficientCombineRule.Multiply).setRestitution(jumps).setRestitutionCombineRule(CoefficientCombineRule.Max);
	const wall = (shape, grips = 0) => { if (shape) walls.push(world.createCollider(surface(shape, grips, 0).setCollisionGroups(kind(WALL)))); };
	// A side that goes through a place, and what is inside is that way.
	const side = (at, inside, grips) => wall(ColliderDesc.cuboid(THICK / 2, 6, 6).setTranslation(...plus(at, inside, -THICK / 2)).setRotation(turn(between([1, 0, 0], inside))), grips);

	return {
		// view: see view.js. corner: the part of the panel at its lower right that has to stay free, as a shape
		build({ width, height, deep, eye, side: between_ }, corner) {
			for (const one of walls) world.removeCollider(one, false);
			walls = [];
			side([0, 0, 0], [0, 1, 0], FLOOR);
			side([0, 0, -deep], [0, 0, 1]);
			for (const [one, other] of [[[0, 0], [0, 1]], [[1, 0], [0, 0]], [[1, 1], [1, 0]], [[0, 1], [1, 1]]]) side(eye, between_([one[0] * width, one[1] * height], [other[0] * width, other[1] * height]));
			wall(ColliderDesc.convexHull(Float32Array.from(corner.flat())));
		},
		// A hard thing comes into the room. model: see models.js. at, turn, speed and spin: how it moves. like: what it is made of (made.js), and air: how much that holds it up
		add(owner, { model, flip, at, turned: how, speed, spin, kg, grips, jumps, air, rolls }) {
			const body = world.createRigidBody(RigidBodyDesc.dynamic().setTranslation(...at).setRotation(turn(how)).setLinvel(...speed).setAngvel(way(spin)).setLinearDamping(air).setAngularDamping(rolls).setCcdEnabled(true));
			const shapes = model.round ? [round(model)] : model.hulls.map((one) => ColliderDesc.convexHull(Float32Array.from(one, (value, k) => (flip && k % 3 === 0 ? -value : value))));
			const all = shapes.filter(Boolean).map((shape) => world.createCollider(surface(shape, grips, jumps).setCollisionGroups(kind(THING, WALL | THING)).setDensity(1), body)), whole = all.reduce((sum, one) => sum + one.volume(), 0);
			for (const one of all) one.setDensity(kg / whole);
			owners.set(body.handle, owner);
			return body;
		},
		remove(body) { owners.delete(body.handle); world.removeRigidBody(body); },
		// The bed of a garment (beds.js), or null when it has none any more. which: 0 to 3. Only what lies on the garment meets it, and of that only the one for how heavy that is.
		bed(which, bed) {
			for (const one of beds[which] || []) world.removeCollider(one, false);
			beds[which] = bed && bed.heights.map((all, its) => {
				const { left, back, wide, deep } = bed, rows = Float32Array.from(all, (_, n) => all[(n % deep) * wide + Math.floor(n / deep)]), size = { x: (wide - 1) * CELL, y: 1, z: (deep - 1) * CELL };
				return world.createCollider(surface(ColliderDesc.heightfield(deep - 1, wide - 1, rows, size, 1), CLOTH, 0).setTranslation(left + size.x / 2, 0, back + size.z / 2).setCollisionGroups(kind(BED << (which * kinds + its), THING)));
			});
		},
		// Which beds something meets, and its kind of weight
		meets(body, which, its) { const all = kind(THING, which.reduce((sum, one) => sum | (BED << (one * kinds + its)), WALL | THING)); for (let k = 0; k < body.numColliders(); k++) body.collider(k).setCollisionGroups(all); },
		where: (body) => ({ at: list(body.translation()), turn: listed(body.rotation()) }),
		// Does it touch anything?
		touches(body) {
			let is = false;
			for (let k = 0; k < body.numColliders(); k++) { const its = body.collider(k); world.contactPairsWith(its, (other) => world.contactPair(its, other, (where) => { is ||= where.numContacts() > 0; })); }
			return is;
		},
		// The first thing on that way, and how far it is, or null. but: one that doesn't count
		first(from, to, but = null) {
			Object.assign(ray.origin, way(from));
			Object.assign(ray.dir, way(to));
			const hit = world.castRay(ray, 12, true, undefined, kind(ALL, THING), undefined, but || undefined), owner = hit && owners.get(hit.collider.parent()?.handle);
			return owner ? { owner, far: hit.timeOfImpact } : null;
		},

		// --- The hand takes a thing at a place on it.
		hold(body, at, camera) {
			const { at: middle, turn: how } = this.where(body);
			return { body, anchor: turned(undone(how), plus(at, middle, -1)), front: turned(undone(how), unit(plus(camera, at, -1))), faces: unit(plus(camera, at, -1)) };
		},
		// Draws it to a place, no harder than it can. What is in the hand swings like a picture on a nail: it hangs down from there, with its front to the front.
		pull({ body, anchor, front, faces }, to) {
			const { at, turn: how } = this.where(body), held = plus(at, turned(how, anchor)), mass = body.mass(), arm = plus(held, list(body.worldCom()), -1), eased = body.effectiveWorldInvInertia();
			const loosely = ([x, y, z]) => [eased.m11 * x + eased.m12 * y + eased.m13 * z, eased.m12 * x + eased.m22 * y + eased.m23 * z, eased.m13 * x + eased.m23 * y + eased.m33 * z];
			let wants = times(plus(to, held, -1), PULL / (1 + 0.28 * mass ** 0.6));
			const fast = Math.hypot(...wants);
			if (fast > FASTEST) wants = times(wants, FASTEST / fast);
			const lacks = plus(wants, list(body.velocityAtPoint(way(held))), -1);
			// How much faster that place gets when it is pushed, for a push along each axis, and the other way round
			const gives = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((push) => plus(times(push, 1 / mass), cross(loosely(cross(arm, push)), arm))), whole = dot(gives[0], cross(gives[1], gives[2]));
			let push = [cross(gives[1], gives[2]), cross(gives[2], gives[0]), cross(gives[0], gives[1])].map((row) => dot(row, lacks) / whole);
			const hard = Math.hypot(...push), most = STRONG * mass * FALLS * STEP;
			if (hard > most) push = times(push, most / hard);
			body.applyImpulseAtPoint(way(push), way(held), true);
			const spin = list(body.angvel()), around = times(faces, dot(spin, faces)), off = times(cross(turned(how, front), faces), KEEPS);
			body.setAngvel(way(plus(times(around, Math.exp(-SWINGS * STEP)), plus(times(plus(spin, around, -1), 1 - turns), off, turns))), true);
		},
		step() { world.step(); },
		end() { world.free(); },
	};
}
// What rolls is as round as it really is: a ball, or a roller, which lies along the z axis of its model.
function round({ round: kind, size }) {
	if (kind === "ball") return ColliderDesc.ball(size[0] / 2);
	return ColliderDesc.cylinder(size[2] / 2, (size[0] + size[1]) / 4).setRotation(turn(between([0, 1, 0], [0, 0, 1])));
}
