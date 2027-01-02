// Draws the cat (cat-body.js) as she is at this moment. Her face, and each hair of her coat, is in a picture. Over that her fur
// is a number of thin layers, each a little further out, of which only the hairs can be seen, so that her outline is soft.
//
// Her body is made from "Orange Tabby Cat: Textured Pet" by itzKiiro, licensed under CC BY 4.0
// (https://sketchfab.com/3d-models/orange-tabby-cat-textured-pet-a71b283d016049bcaa372bbb7886436a,
// http://creativecommons.org/licenses/by/4.0/). It was changed: the pose, the bones, the eyes and the colors of the coat are new.
const HAIRS = 10; // layers
const mix = (a, b, t) => a + (b - a) * t;
const UNIT = 0.71, FLOOR = 0.108; // the units of the model in dm, and where its floor is
const FACE_AT = [2.6, 2.62, 0]; // in the middle of her face, under her eyes, dm

// Light comes from above on the left, as on the things that fall out of the tear, with a weaker one from behind on the right.
const LIGHT = `
const vec3 KEY = vec3(-0.46, 0.68, 0.57), BACK = vec3(0.72, 0.42, -0.55);
vec3 lit(vec3 color, vec3 n, float open) {
	float key = pow(max(dot(n, KEY) * 0.62 + 0.38, 0.0), 1.35), back = pow(max(dot(n, BACK) * 0.7 + 0.3, 0.0), 2.0), sky = n.y * 0.5 + 0.5;
	return color * (vec3(1.0, 0.965, 0.92) * key * 2.1 * mix(0.35, 1.0, open) + vec3(1.0, 0.93, 0.86) * back * 0.72 * open + mix(vec3(0.12, 0.115, 0.12), vec3(0.46, 0.485, 0.53), sky) * 0.8 * open);
}
vec3 seen(vec3 c) { c = c / (1.0 + max(max(c.r, c.g), c.b) * 0.12); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }`;

// How her bones hold a point of her: where it is, which way is out of her there, and which way her fur lies and how long it is.
const HELD = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aAt; layout(location = 1) in vec4 aOut; layout(location = 2) in vec2 aCoat; layout(location = 3) in vec4 aBones; layout(location = 4) in vec4 aParts; layout(location = 5) in vec4 aWay;
uniform vec4 uBones[BONES * 3]; uniform mat4 uView; uniform float uReach, uUp;
out vec2 vCoat; out vec3 vOut; out float vOpen, vLong;
vec3 at, n, way; float tall;
void hold() {
	mat3x4 m = mat3x4(0.0);
	for (int i = 0; i < 4; i++) { int b = int(aBones[i] + 0.5) * 3; float w = aParts[i]; m[0] += uBones[b] * w; m[1] += uBones[b + 1] * w; m[2] += uBones[b + 2] * w; }
	vec4 p = vec4(aAt.xyz * uReach, 1.0);
	at = vec3(dot(m[0], p), dot(m[1], p), dot(m[2], p));
	n = normalize(vec3(dot(m[0].xyz, aOut.xyz), dot(m[1].xyz, aOut.xyz), dot(m[2].xyz, aOut.xyz)));
	way = normalize(vec3(dot(m[0].xyz, aWay.xyz), dot(m[1].xyz, aWay.xyz), dot(m[2].xyz, aWay.xyz)) + 1e-5);
	tall = max(aWay.w, 0.0) * 1.2 * 0.115 * (1.0 + uUp * 0.9 + smoothstep(0.2, 0.9, aOut.y) * uUp * 1.1);
	at -= n * tall * 0.35; // her skin is that much further in
	vCoat = aCoat; vOut = n; vOpen = 0.2 + 0.8 * aOut.w; vLong = aWay.w;
}`;
// Her skin and her fur are drawn by programs of their own. One that did both, and told them apart by a number, left out the
// skin on some phones: her face was gone, and the rest full of holes.
const SKIN = `${HELD}
out vec3 vRest;
void main() { hold(); vRest = aAt.xyz * uReach; gl_Position = uView * vec4(at, 1.0); }`;
const FUR = `${HELD}
out vec3 vWay; out float vLayer;
void main() {
	hold();
	float s = (float(gl_InstanceID) + 1.0) / ${HAIRS}.0;
	// It lies flat, along the way it grows. When it stands on end it doesn't.
	vec3 hair = normalize(n * mix(0.62, 1.5, uUp) + way * mix(1.0, 0.35, uUp) + vec3(0.0, -0.1, 0.0));
	vWay = way; vLayer = s;
	gl_Position = uView * vec4(at + mix(n, hair, 0.35 + 0.65 * s) * s * tall, 1.0);
}`;
// Her skin, and her eyes in it, with their lids. What is around them is in her coat. In here 1 is as far as from the middle of an eye
// to its edge, x goes to its outer corner and y up. How they look, and their shape, were measured from photos of Cong's cat.
const FACE = `#version 300 es
precision highp float;
in vec2 vCoat; in vec3 vOut, vRest; in float vOpen, vLong;
uniform highp sampler2D uCoat, uHairs; uniform vec4 uHead[3]; uniform mat4 uView; uniform vec3 uGaze; uniform float uPupil, uLids;
out vec4 color;
const vec3 AT = vec3(2.6457, 2.8612, 0.2013); const float HALF = 0.0746; // dm
${LIGHT}
float both(float a, float b, float round_) { float h = clamp(0.5 + 0.5 * (b - a) / round_, 0.0, 1.0); return mix(b, a, h) - round_ * h * (1.0 - h); }
// How far inside of the opening between her lids a place is. Her eye is round, the upper lid lies over the top of it as an arch, and at the nose there is a dark corner.
float opening(vec2 p) {
	float ball = 0.98 - length(p), corner = both(p.y + 1.0, -0.25 - p.x, 0.1);
	return both(1.35 - length(p - vec2(0.06, -0.52)), -both(-ball, -corner, 0.18), 0.12);
}
// How far inside of her lids a place is, as they close. The upper one comes down as an arch, the lower one meets it at last, and they leave a line that hangs a little.
float between(vec2 p) {
	float u = (p.x + 0.125) / 1.13, line = 0.4 * p.x - 0.78 + 0.38 * u * u, top = min(-0.52 + sqrt(max(1.8225 - (p.x - 0.06) * (p.x - 0.06), 0.0)), p.x < 0.0 ? 9.0 : sqrt(max(0.96 - p.x * p.x, 0.0)));
	return min(mix(top, mix(-0.78, line, uLids * uLids) + 0.02, uLids) - p.y, p.y - line + 1.02 - uLids);
}
// What is at p. shine: where the light mirrors in it. fine: how large a dot of the screen is there.
vec3 eye(vec2 p, vec2 looks, vec2 shine, float fine, vec3 fur) {
	float open = opening(p), lid = uLids > 0.0 ? between(p) : 9.0, inside = min(open, lid);
	vec3 dark = vec3(0.02, 0.017, 0.017);
	// around it: a thin dark line, and then the fur, which is on her lid, too
	if (inside < 0.0) return mix(dark, fur * (open > 0.0 ? mix(0.55, 1.04, smoothstep(0.0, 0.3, -inside)) : 1.0), smoothstep(-0.01, 0.08, -inside));
	// the iris: like mint at the pupil and yellower further out, brightest at the bottom
	vec2 q = (p - looks) / 0.96, eyed = (q - vec2(0.0, 0.07)) / mix(vec2(0.47, 0.66), vec2(0.62, 0.76), uPupil);
	float r = length(q), hole = length(eyed), a = atan(q.y, q.x + 1e-5), lines = sin(a * 23.0 + sin(a * 5.0) * 3.0) * sin(a * 11.0 + r * 5.0);
	vec3 c = mix(vec3(0.38, 0.53, 0.28), vec3(0.62, 0.66, 0.3), smoothstep(1.0, 1.75, hole)) * mix(1.0, 0.6, smoothstep(-0.7, 0.8, p.y)) * (1.0 + lines * 0.03);
	c *= mix(0.75, 1.0, smoothstep(1.0, 1.25, hole));
	c = mix(c, vec3(0.1, 0.105, 0.045), smoothstep(0.91, 1.02, r));
	c = mix(c, vec3(0.016, 0.01, 0.007), smoothstep(0.99, 1.05, r)); // the corner
	c = mix(mix(vec3(0.014, 0.016, 0.026), vec3(0.006), smoothstep(-0.5, 0.3, q.y)), c, smoothstep(0.96, 1.05, hole));
	// the upper lid throws a shadow on it, and it is wet
	c *= mix(0.06, 1.0, smoothstep(0.0, 0.44, min(1.35 - length(p - vec2(0.06, -0.52)), lid)));
	float glint = max(0.07, fine * 0.4);
	c += vec3(0.98, 1.0, 1.03) * ((1.0 - smoothstep(glint * 0.8, glint * 1.2, length(p - shine))) + 0.6 * (1.0 - smoothstep(glint * 0.5, glint * 0.9, length(p - shine - vec2(0.2, 0.1)))) * (1.0 - smoothstep(0.05, 0.15, fine)));
	return mix(dark, c, smoothstep(0.0, 0.05, inside));
}
void main() {
	vec3 coat = pow(texture(uCoat, vCoat).rgb, vec3(2.2)), n = normalize(vOut), c = lit(coat * mix(1.0, 0.62, smoothstep(0.03, 0.2, vLong)), n, vOpen);
	// Where this is, next to the eye on its side. All that needs to know what is beside it comes before the question if it is an eye.
	float s = vRest.z > 0.0 ? 1.0 : -1.0, tuft = mix(0.86, 1.1, smoothstep(0.0, 0.9, texture(uHairs, vCoat * 5.5).r)); // short fur, where the layers have none
	vec3 ahead = vec3(0.9901, 0.0436, 0.1339 * s), side = vec3(-0.134, 0.0, 0.991 * s), up = normalize(vec3(0.0, 1.0, 0.0) - ahead * ahead.y), d = vRest - AT * vec3(1.0, 1.0, s);
	mat3 head = mat3(normalize(vec3(uHead[0].x, uHead[1].x, uHead[2].x)), normalize(vec3(uHead[0].y, uHead[1].y, uHead[2].y)), normalize(vec3(uHead[0].z, uHead[1].z, uHead[2].z)));
	// Her lids stand out further than her eye. So that it stays round, it is where the line of sight meets the plane that it lies in.
	vec3 from = transpose(head) * normalize(-vec3(uView[0].z, uView[1].z, uView[2].z));
	vec2 p = (vec2(dot(d, side), dot(d, up)) - dot(d, ahead) * clamp(vec2(dot(from, side), dot(from, up)) / max(dot(from, ahead), 0.3), -0.7, 0.7)) / HALF, dx = dFdx(p), dy = dFdy(p);
	if (vRest.x > 2.35 && dot(p, p) < 3.2) { // it is looked at in 16 places, as an eye is only a few dots wide
		vec3 light = lit(vec3(0.46), normalize(mix(n, vec3(-0.25, 0.4, 0.88), 0.6)), 1.0), sum = vec3(0.0); // eyes catch the light from the front, more than from above
		vec3 off = normalize(uGaze) - vec3(0.9986, 0.0, 0.0523 * s), h = transpose(head) * normalize(KEY + vec3(0.0, 0.0, 1.0));
		vec2 looks = clamp(vec2(dot(off, side), dot(off, up)) * 0.85, -0.26, 0.26), shine = vec2(0.0, 0.08) + clamp(vec2(dot(h, side), dot(h, up)) * 0.6, -0.36, 0.36);
		float fine = max(length(dx), length(dy));
		for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) sum += eye(p + dx * (float(i) - 1.5) * 0.25 + dy * (float(j) - 1.5) * 0.25, looks, shine, fine, c / light * tuft);
		c = sum / 16.0 * light;
	}
	color = vec4(seen(c), 1.0);
}`;
const HAIR = `#version 300 es
precision highp float;
in vec2 vCoat; in vec3 vOut, vWay; in float vLayer, vOpen, vLong;
uniform highp sampler2D uCoat, uHairs;
out vec4 color;
${LIGHT}
void main() {
	// a hair gets thinner towards its tip, and some are shorter than others
	vec2 h = texture(uHairs, vCoat * 5.5).rg;
	vec3 coat = pow(texture(uCoat, vCoat).rgb, vec3(2.2)), n = normalize(vOut), t = normalize(vWay + n * 0.35);
	float s = vLayer / (0.45 + 0.55 * h.g), alpha = smoothstep(0.0, 0.32, h.r - s * 0.78) * (1.0 - smoothstep(0.75, 1.0, s)) * smoothstep(0.02, 0.1, vLong);
	if (alpha < 0.03) discard;
	// Hairs shine across, not along
	float a = dot(t, normalize(KEY + vec3(0.0, 0.0, 1.0))), b = dot(t, normalize(BACK + vec3(0.0, 0.0, 1.0))), key = sqrt(max(1.0 - a * a, 0.0)), rim = sqrt(max(1.0 - b * b, 0.0));
	vec3 c = lit(coat * mix(0.56, 1.16, smoothstep(0.0, 0.85, vLayer)), n, vOpen) + (coat * 0.6 + 0.05) * (pow(key, 26.0) * 0.32 * max(dot(n, KEY) + 0.25, 0.0) + pow(rim, 18.0) * 0.4 * max(dot(n, BACK) + 0.1, 0.0)) * vOpen * vLayer;
	// its outline catches the light, as the hairs there are seen from the side
	c += coat * pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0) * 0.55 * vLayer * smoothstep(-0.4, 0.8, n.y + n.x * 0.35);
	color = vec4(seen(c) * alpha, alpha);
}`;

// A whisker is thinner than a dot of the screen. It is drawn as wide as that, and fainter for it, so that it doesn't break up.
const THIN = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aAt; layout(location = 1) in vec4 aWay;
uniform mat4 uView; uniform vec4 uHead[3]; uniform vec2 uSize; uniform float uDots;
out float vPart, vFaint, vSide;
vec4 seenAt(vec3 at) { vec4 p = vec4(at, 1.0); return uView * vec4(dot(uHead[0], p), dot(uHead[1], p), dot(uHead[2], p), 1.0); }
void main() {
	vec4 p = seenAt(aAt.xyz), q = seenAt(aAt.xyz + aWay.xyz * 0.02);
	vec2 along = (q.xy / q.w - p.xy / p.w) * uSize, across = normalize(vec2(-along.y, along.x) + 1e-6);
	float half_ = 0.0052 * (1.0 - aAt.w * 0.75) * uDots, drawn = max(half_, 0.75);
	p.xy += across * aWay.w * (drawn + 0.5) * 2.0 / uSize * p.w;
	vPart = aAt.w; vFaint = half_ / drawn; vSide = aWay.w * (drawn + 0.5);
	gl_Position = p;
}`;
const WHISKER = `#version 300 es
precision highp float;
in float vPart, vFaint, vSide; uniform float uDots; out vec4 color;
void main() {
	float half_ = max(0.0052 * (1.0 - vPart * 0.75) * uDots, 0.75), a = 0.8 * (1.0 - vPart * 0.6) * vFaint * clamp(half_ + 0.5 - abs(vSide), 0.0, 1.0);
	color = vec4(vec3(0.86, 0.84, 0.82) * a, a);
}`;
const SHADE = `#version 300 es
layout(location = 0) in vec2 aAt; uniform mat4 uView; uniform vec4 uSpot; uniform float uHigh; out vec2 vAt;
void main() { vAt = aAt; gl_Position = uView * vec4(uSpot.x + aAt.x * uSpot.z, uHigh + 0.012, uSpot.y + aAt.y * uSpot.w, 1.0); }`;
const DARK = `#version 300 es
precision highp float;
in vec2 vAt; uniform float uDark; out vec4 color;
void main() { float a = uDark * pow(max(1.0 - length(vAt), 0.0), 1.6); color = vec4(0.0, 0.0, 0.0, a); }`;

// width, height: what it shows, dm. below: how much of that is under the floor. down: how far from above she is seen, radians.
export function createDrawing({ canvas, file, coat, width, height, below, down }) {
	const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: "low-power" });
	if (!gl) return null;
	const data = new DataView(file), long = data.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))), bones = head.bones, HEAD = bones.findIndex(({ n }) => n === "head");

	function program(vertex, fragment) {
		const made = gl.createProgram();
		for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
			const shader = gl.createShader(type);
			gl.shaderSource(shader, text);
			gl.compileShader(shader);
			gl.attachShader(made, shader);
		}
		gl.linkProgram(made);
		return { made, at: {} };
	}
	// Where they are to be told things. It can be asked when they are ready.
	function find({ made, at }) {
		if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) || gl.getAttachedShaders(made).map((one) => gl.getShaderInfoLog(one)).join());
		for (let k = gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS) - 1; k >= 0; k--) { const { name } = gl.getActiveUniform(made, k); at[name.replace("[0]", "")] = gl.getUniformLocation(made, name); }
	}
	const [skin, fur] = [[SKIN, FACE], [FUR, HAIR]].map(([vertex, fragment]) => program(vertex.replace("BONES", bones.length), fragment)), whiskers = program(THIN, WHISKER), shades = program(SHADE, DARK), all = [skin, fur, whiskers, shades], apart = gl.getExtension("KHR_parallel_shader_compile");
	// They are made on the side where that can be done, so that the page doesn't stop for it.
	const ready = new Promise((done, fail) => {
		const ask = () => {
			if (apart && !gl.isContextLost() && !all.every(({ made }) => gl.getProgramParameter(made, apart.COMPLETION_STATUS_KHR))) return void setTimeout(ask, 12);
			try { all.forEach(find); done(); } catch (error) { fail(error); }
		};
		ask();
	});

	// --- What it is made of: her body, whiskers and a square.
	function shape(parts, buffer, index) {
		const made = gl.createVertexArray();
		gl.bindVertexArray(made);
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ARRAY_BUFFER, buffer, gl.STATIC_DRAW);
		for (const [k, count, type, isWhole, stride, offset] of parts) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, count, type, isWhole, stride, offset); }
		if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
		return made;
	}
	// Of most numbers the file only has how much they differ from the one before them (models/streaks/cat_body.py).
	const numbers = file.slice(4 + long), undo = (list, step) => { for (let k = step; k < list.length; k++) list[k] += list[k - step]; return list; };
	let from = 0;
	const lists = [[4, gl.SHORT, true, Int16Array], [4, gl.BYTE, true, Int8Array], [2, gl.UNSIGNED_SHORT, true, Uint16Array], [4, gl.UNSIGNED_BYTE, false], [4, gl.UNSIGNED_BYTE, true], [4, gl.BYTE, true, Int8Array]].map(([count, type, isWhole, List], k) => {
		const at = from;
		from += head.points * count * (List?.BYTES_PER_ELEMENT || 1);
		if (List) undo(new List(numbers, at, head.points * count), count);
		return [k, count, type, isWhole, 0, at];
	});
	const body = shape(lists, new Uint8Array(numbers, 0, from), undo(new Uint16Array(numbers, from), 1));
	const dm = ([x, y, z]) => [x * UNIT, y * UNIT + FLOOR, z * UNIT], hairs = [];
	const strand = (points, from = 0) => { // from: 0 is as thick as one can be, 1 as thin
		const last = points.length - 1, way = (k) => { const a = points[Math.max(k - 1, 0)], b = points[Math.min(k + 1, last)]; return b.map((one, i) => one - a[i]); }, at = (k, side) => hairs.push(...points[k], mix(from, 1, k / last), ...way(k), side);
		for (let k = 0; k < last; k++) for (const [i, side] of [[k, 1], [k, -1], [k + 1, 1], [k + 1, 1], [k, -1], [k + 1, -1]]) at(i, side);
	};
	const curve = (a, b, c, n = 7) => Array.from({ length: n }, (_, k) => { const t = k / (n - 1); return dm([0, 1, 2].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i])); });
	// Where each whisker grows, and how much it rises on its way out. Then the three over an eye
	const PADS = [[3.965, 3.56, 0.27, 0.16], [3.9, 3.565, 0.345, 0.04], [3.98, 3.505, 0.265, -0.05], [3.94, 3.5, 0.335, -0.12], [3.87, 3.505, 0.375, -0.2], [3.975, 3.45, 0.26, -0.3], [3.92, 3.445, 0.33, -0.4]];
	for (const s of [1, -1]) {
		PADS.forEach(([x, y, z, rise], k) => { const far = 1.02 - (k % 3) * 0.12; strand(curve([x, y, s * z], [x + 0.05, y + rise * 0.3 + 0.05, s * (z + far * 0.5)], [x - 0.3 - Math.abs(rise) * 0.4, y + rise * far, s * (z + far * 0.92)], 12)); });
		for (let k = 0; k < 3; k++) strand(curve([3.73 - k * 0.035, 4.07, s * (0.23 + k * 0.05)], [3.8 - k * 0.04, 4.2, s * (0.27 + k * 0.05)], [3.72 - k * 0.06, 4.36 - k * 0.03, s * (0.31 + k * 0.09)]), 0.7);
	}
	const thin = shape([[0, 4, gl.FLOAT, false, 32, 0], [1, 4, gl.FLOAT, false, 32, 16]], new Float32Array(hairs)), square = shape([[0, 2, gl.FLOAT, false, 0, 0]], new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));

	// --- Her coat, and where her hairs are.
	function picture(unit, set, repeats) {
		const made = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, made);
		set();
		gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
		for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, repeats ? gl.REPEAT : gl.CLAMP_TO_EDGE);
	}
	picture(0, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, coat));
	const N = 256, spots = new Uint8Array(N * N * 4);
	{ // each hair is a round spot, thickest in its middle. They stand close, and cover each other
		let seed = 7;
		const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
		for (let k = 0; k < 5200; k++) {
			const x = random() * N, y = random() * N, r = 1.5 + random() * 1.4, tall = random() * 255;
			for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
				const px = Math.floor(x + i), py = Math.floor(y + j), far = Math.hypot(px + 0.5 - x, py + 0.5 - y) / r, at = (((py + N) % N) * N + ((px + N) % N)) * 4, thick = Math.max(1 - far, 0) * 255;
				if (thick > spots[at]) { spots[at] = thick; spots[at + 1] = tall; }
			}
		}
	}
	picture(1, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, spots), true);

	const view = new Float32Array(16), headAt = new Float32Array(12);
	// She is seen from the side, from above, and from not too far, so that what is near is larger. x, y and z: where she is, and big: how large she is there.
	function look(x, y, z, big) {
		const far = 26, c = Math.cos(down), s = Math.sin(down), w = (2 * big) / width, h = (2 * big) / height, mid = 1 - (2 * below) / height;
		// (x, y and z - its middle) -> turned by `down` -> projected
		const row = (a, b, d, e) => [a, b, d, e], X = row(w, 0, 0, -x * w), Y = row(0, h * c, -h * s, h * (s * z - c * y) - mid), Z = row(0, s, c, -c * z - s * y), W = row(0, -s / far, -c / far, 1 + (c * z + s * y) / far);
		const D = Z.map((one) => -one / 9);
		for (let k = 0; k < 4; k++) { view[k * 4] = X[k]; view[k * 4 + 1] = Y[k]; view[k * 4 + 2] = D[k]; view[k * 4 + 3] = W[k]; }
	}

	return {
		bones, gl, ready,
		resize(dots) { canvas.width = Math.round(width * dots); canvas.height = Math.round(height * dots); },
		// x, y and z: what is in the middle, and big: how large that is. y is how high what she stands on is. more: how her fur, her eyes and her lids are, and where her paws stand.
		draw(matrices, { x, y = 0, z = 0, big = 1, fur: up = 0, pupil = 0.4, lids = 0, gaze: [turn, lift] = [0, 0], feet = [], dark = 1 }) {
			look(x, y, z, big);
			gl.viewport(0, 0, canvas.width, canvas.height);
			gl.clearColor(0, 0, 0, 0);
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
			// her shadow on the floor
			gl.disable(gl.DEPTH_TEST);
			gl.useProgram(shades.made); gl.bindVertexArray(square); gl.uniformMatrix4fv(shades.at.uView, false, view);
			for (const [px, pz, w, d, much, high = 0] of feet) { gl.uniform4f(shades.at.uSpot, px, pz, w, d); gl.uniform1f(shades.at.uHigh, high); gl.uniform1f(shades.at.uDark, much * dark); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
			gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);

			headAt.set(matrices.subarray(HEAD * 12, HEAD * 12 + 12));
			gl.bindVertexArray(body);
			for (const { made, at } of [skin, fur]) {
				gl.useProgram(made);
				gl.uniform4fv(at.uBones, matrices); gl.uniformMatrix4fv(at.uView, false, view); gl.uniform1f(at.uReach, head.reach); gl.uniform1f(at.uUp, up); gl.uniform1i(at.uCoat, 0); gl.uniform1i(at.uHairs, 1);
				if (made === fur.made) { gl.drawElementsInstanced(gl.TRIANGLES, head.furred * 3, gl.UNSIGNED_SHORT, 0, HAIRS); continue; }
				gl.uniform4fv(at.uHead, headAt); gl.uniform3f(at.uGaze, Math.cos(lift) * Math.cos(turn), Math.sin(lift), Math.cos(lift) * Math.sin(turn)); gl.uniform1f(at.uPupil, pupil); gl.uniform1f(at.uLids, lids);
				gl.drawElements(gl.TRIANGLES, head.triangles * 3, gl.UNSIGNED_SHORT, 0);
			}

			gl.useProgram(whiskers.made); gl.bindVertexArray(thin);
			gl.uniformMatrix4fv(whiskers.at.uView, false, view); gl.uniform4fv(whiskers.at.uHead, headAt);
			gl.uniform2f(whiskers.at.uSize, canvas.width, canvas.height); gl.uniform1f(whiskers.at.uDots, (canvas.width / width) * big);
			gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, hairs.length / 8); gl.depthMask(true);
		},
		// Is her face there, in what was just drawn? Only her skin covers all of that, so this tells if a phone can draw her.
		hasFace() {
			const at = [0, 4, 8].map((k) => headAt[k] * FACE_AT[0] + headAt[k + 1] * FACE_AT[1] + headAt[k + 2] * FACE_AT[2] + headAt[k + 3]), [px, py, , pw] = [0, 1, 2, 3].map((k) => view[k] * at[0] + view[k + 4] * at[1] + view[k + 8] * at[2] + view[k + 12]), dot = new Uint8Array(4);
			gl.readPixels(Math.round((px / pw / 2 + 0.5) * canvas.width), Math.round((py / pw / 2 + 0.5) * canvas.height), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
			return dot[3] > 250 && dot[0] + dot[1] + dot[2] > 20; // neither open nor black
		},
		end() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
	};
}
