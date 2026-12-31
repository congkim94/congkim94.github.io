// Draws the cat (cat-body.js) as she is at this moment. Her fur is a number of thin layers over the skin, each a little
// further out, of which only the hairs can be seen. Her eyes are drawn on the skin of her face, so they lie in it as they should.
//
// Her body is made from "3d modelling my cat: Fripouille" by guillaume bolis, licensed under CC BY 4.0
// (https://sketchfab.com/3d-models/3d-modelling-my-cat-fripouille-0ab14bf98e754f8d90fe1bf1c84ca66c,
// http://creativecommons.org/licenses/by/4.0/). It was changed: the pose, the bones, the ears, the eyes and the coat are new.
const HAIRS = 14; // layers
const mix = (a, b, t) => a + (b - a) * t;
const UNIT = 0.71, FLOOR = 0.108; // the units of the model in dm, and where its floor is

// Light comes from above on the left, as on the things that fall out of the tear, with a weaker one from behind on the right.
const LIGHT = `
const vec3 KEY = vec3(-0.46, 0.68, 0.57), BACK = vec3(0.72, 0.42, -0.55);
vec3 lit(vec3 color, vec3 n, float open) {
	float key = pow(max(dot(n, KEY) * 0.62 + 0.38, 0.0), 1.35), back = pow(max(dot(n, BACK) * 0.7 + 0.3, 0.0), 2.0), sky = n.y * 0.5 + 0.5;
	return color * (vec3(1.0, 0.965, 0.92) * key * 2.5 * mix(0.35, 1.0, open) + vec3(1.0, 0.93, 0.86) * back * 0.85 * open + mix(vec3(0.12, 0.115, 0.12), vec3(0.46, 0.485, 0.53), sky) * 0.95 * open);
}
vec3 seen(vec3 c) { c = c / (1.0 + max(max(c.r, c.g), c.b) * 0.12); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }`;

const BODY = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aAt; layout(location = 1) in vec4 aOut; layout(location = 2) in vec2 aCoat; layout(location = 3) in vec4 aBones; layout(location = 4) in vec4 aParts; layout(location = 5) in vec4 aWay;
uniform vec4 uBones[BONES * 3]; uniform mat4 uView; uniform float uReach, uLayers, uUp, uTime;
out vec2 vCoat; out vec3 vOut, vWay, vRest; out float vLayer, vOpen, vLong;
void main() {
	mat3x4 m = mat3x4(0.0);
	for (int i = 0; i < 4; i++) { int b = int(aBones[i] + 0.5) * 3; float w = aParts[i]; m[0] += uBones[b] * w; m[1] += uBones[b + 1] * w; m[2] += uBones[b + 2] * w; }
	vec4 p = vec4(aAt.xyz * uReach, 1.0);
	vec3 at = vec3(dot(m[0], p), dot(m[1], p), dot(m[2], p)), n = normalize(vec3(dot(m[0].xyz, aOut.xyz), dot(m[1].xyz, aOut.xyz), dot(m[2].xyz, aOut.xyz))), way = normalize(vec3(dot(m[0].xyz, aWay.xyz), dot(m[1].xyz, aWay.xyz), dot(m[2].xyz, aWay.xyz)) + 1e-5);
	float s = uLayers > 0.0 ? (float(gl_InstanceID) + 1.0) / uLayers : 0.0, back = smoothstep(0.2, 0.9, aOut.y) * uUp, length_ = max(aWay.w, 0.0) * 1.2 * 0.115 * (1.0 + uUp * 0.9 + back * 1.1);
	// It lies flat, along the way it grows. When it stands on end it doesn't.
	vec3 hair = normalize(n * mix(0.62, 1.5, uUp) + way * mix(1.0, 0.35, uUp) + vec3(0.0, -0.1, 0.0));
	at += mix(n, hair, 0.35 + 0.65 * s) * s * length_ - n * length_ * 0.35;
	vCoat = aCoat; vOut = n; vWay = way; vRest = p.xyz; vLayer = s; vOpen = 0.2 + 0.8 * aOut.w; vLong = aWay.w;
	gl_Position = uView * vec4(at, 1.0);
}`;
// Her eyes. In here 1 is half the way from one corner of an eye to the other. x goes to the outer corner, which is the
// higher one, and y goes up from the line between them.
const EYES = `
const vec3 AT = vec3(2.6374, 2.7989, 0.1441); const float HALF = 0.0831; // dm
uniform vec4 uHead[3]; uniform vec3 uGaze; uniform float uPupil, uLids;
float upper(float x) { return 0.95 * pow(max(1.0 - x * x, 0.0), mix(0.8, 0.62, smoothstep(-1.0, 0.8, x))); }
float lower(float x) { return -0.44 * pow(max(1.0 - x * x, 0.0), 0.78); }
// What is at p: its color, and in w how much of it hides the fur. shine: where the light mirrors in it.
vec4 eye(vec2 p, vec2 looks, vec2 shine, vec3 fur) {
	float top = upper(p.x), low = lower(p.x), closes = mix(top, low + 0.03, uLids), opens = mix(low, low + 0.1, uLids);
	float under = closes - p.y, over = p.y - opens, inside = min(under, over);
	// the iris: olive around the pupil, greener further out, with fine lines, and darker at its edge
	vec2 q = (p - looks) / 0.8;
	float r = length(q), a = atan(q.y, q.x), lines = sin(a * 37.0 + sin(a * 8.0) * 2.0) * 0.5 + sin(a * 19.0 + 1.7) * 0.5;
	vec3 c = mix(vec3(0.225, 0.225, 0.092), vec3(0.17, 0.205, 0.094), smoothstep(0.35, 0.8, r)) * (1.0 + lines * 0.1 * smoothstep(0.3, 0.6, r));
	c = mix(c, vec3(0.022, 0.022, 0.016), smoothstep(0.84, 1.04, r));
	// the pupil: a slit with a point at both ends in the light, wide and nearly round when she plays
	vec2 w = abs(q) / vec2(mix(0.16, 0.6, uPupil), mix(0.66, 0.72, uPupil));
	c = mix(vec3(0.009, 0.01, 0.012), c, smoothstep(0.88, 1.1, mix(w.x + w.y * w.y, length(w), smoothstep(0.2, 0.75, uPupil))));
	// the upper lid throws a shadow on it, it is round, and it is wet
	c *= mix(0.34, 1.0, smoothstep(0.0, 0.55, under)) * mix(0.72, 1.0, smoothstep(0.0, 0.3, over)) * (1.0 - 0.3 * smoothstep(0.5, 1.0, abs(p.x)));
	c += vec3(0.62, 0.7, 0.78) * (0.62 * (1.0 - smoothstep(0.07, 0.2, length((p - shine) * vec2(1.25, 1.0)))) + 0.02 * smoothstep(-0.3, 0.7, p.y));
	// a thin dark line around it, and in the corner at her nose. Around that the skin is a little darker
	float line = 1.0 - smoothstep(0.03, 0.15, min(under, over * 1.3)), corner = smoothstep(-0.66, -0.9, p.x);
	c = mix(c, vec3(0.012, 0.01, 0.009), max(line, corner));
	float out_ = max(max(p.y - top, low - p.y), abs(p.x) > 1.0 ? length(vec2(abs(p.x) - 1.0, p.y)) : 0.0);
	vec3 skin = fur * mix(0.14, 0.82, smoothstep(0.05, 0.3, out_ * (p.y > 0.0 ? 0.85 : 1.1))) * mix(1.0, 1.22, smoothstep(0.3, 0.8, out_));
	// closed: there is short fur on the lids, and a line where they meet
	float lid = max(p.y - closes, opens - p.y);
	skin = mix(skin, fur * 0.88 * mix(0.14, 1.0, smoothstep(0.03, 0.2, lid)) * mix(1.0, 0.86, uLids * smoothstep(0.5, 0.0, abs(p.y - top))), smoothstep(0.04, -0.04, out_));
	// closed, only the line where they meet is left of the dark one around them
	skin = mix(skin, fur * 0.88, uLids * smoothstep(-0.12, 0.05, out_) * smoothstep(0.5, 0.1, out_));
	skin *= mix(1.0, 0.1, smoothstep(0.6, 0.95, uLids) * (1.0 - smoothstep(0.04, 0.17, abs(p.y - low - 0.05))) * smoothstep(1.08, 0.9, abs(p.x)));
	return vec4(mix(skin, c, smoothstep(-0.02, 0.03, inside)), 1.0);
}
// The light that comes from the eye and what is right around it. It is looked at in 16 places, as an eye is only a few dots wide.
bool eyes(vec3 rest, vec3 fur, out vec3 c) {
	float s = rest.z > 0.0 ? 1.0 : -1.0;
	vec3 ahead = vec3(0.9101, 0.1908, 0.3677 * s), side = vec3(-0.3746, 0.0, 0.9272 * s), up = normalize(vec3(0.0, 1.0, 0.0) - ahead * ahead.y), d = rest - AT * vec3(1.0, 1.0, s);
	vec2 p = vec2(dot(d, side), dot(d, up)) / HALF;
	mat2 tilt = mat2(0.9659, -0.2588, 0.2588, 0.9659); // 15 degrees
	p = tilt * p;
	vec2 dx = dFdx(p), dy = dFdy(p);
	c = fur;
	if (rest.x < 2.4 || length(p - vec2(0.0, 0.15)) > 1.7) return false;
	mat3 head = mat3(normalize(vec3(uHead[0].x, uHead[1].x, uHead[2].x)), normalize(vec3(uHead[0].y, uHead[1].y, uHead[2].y)), normalize(vec3(uHead[0].z, uHead[1].z, uHead[2].z)));
	vec3 middle = vec3(0.9927, 0.06, 0.1045 * s), off = normalize(uGaze) - middle, h = transpose(head) * normalize(KEY + vec3(0.0, 0.0, 1.0));
	vec2 looks = vec2(0.0, 0.17) + clamp(tilt * vec2(dot(off, side), dot(off, up)) * 1.05, -0.34, 0.34), shine = vec2(0.0, 0.17) + clamp(tilt * vec2(dot(h, side), dot(h, up)) * 0.75, -0.42, 0.42);
	vec3 sum = vec3(0.0);
	for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) sum += eye(p + dx * (float(i) - 1.5) * 0.25 + dy * (float(j) - 1.5) * 0.25, looks, shine, fur).rgb;
	c = sum / 16.0;
	return true;
}`;
const FUR = `#version 300 es
precision highp float;
in vec2 vCoat; in vec3 vOut, vWay, vRest; in float vLayer, vOpen, vLong;
uniform sampler2D uCoat, uHairs; uniform float uUp, uLayers;
out vec4 color;
${LIGHT}
${EYES}
void main() {
	vec3 coat = pow(texture(uCoat, vCoat).rgb, vec3(2.2)), n = normalize(vOut);
	float alpha = 1.0, deep = 1.0;
	if (vLayer > 0.0) {
		// a hair gets thinner towards its tip, and some are shorter than others
		vec2 h = texture(uHairs, vCoat * 5.5).rg;
		float long_ = 0.45 + 0.55 * h.g, s = vLayer / long_;
		alpha = smoothstep(0.0, 0.32, h.r - s * 0.78) * (1.0 - smoothstep(0.75, 1.0, s));
		alpha *= smoothstep(0.02, 0.1, vLong);
		if (alpha < 0.03) discard;
		deep = mix(0.56, 1.16, smoothstep(0.0, 0.85, vLayer));
	} else deep = mix(1.0, 0.62, smoothstep(0.03, 0.2, vLong));
	vec3 to = vec3(0.0, 0.0, 1.0), t = normalize(vWay + n * 0.35);
	// Hairs shine across, not along
	float key = sqrt(max(1.0 - pow(dot(t, normalize(KEY + to)), 2.0), 0.0)), rim = sqrt(max(1.0 - pow(dot(t, normalize(BACK + to)), 2.0), 0.0));
	vec3 c = lit(coat * deep, n, vOpen) + (coat * 0.6 + 0.05) * (pow(key, 26.0) * 0.32 * max(dot(n, KEY) + 0.25, 0.0) + pow(rim, 18.0) * 0.4 * max(dot(n, BACK) + 0.1, 0.0)) * vOpen * vLayer;
	// its outline catches the light, as the hairs there are seen from the side
	c += coat * pow(1.0 - max(n.z, 0.0), 3.0) * 0.55 * vLayer * smoothstep(-0.4, 0.8, n.y + n.x * 0.35);
	if (uLayers == 0.0) { // her eyes catch the light from the front, more than from above
		vec3 light = lit(vec3(0.46), normalize(mix(n, vec3(-0.25, 0.4, 0.88), 0.6)), 1.0), seenEye;
		float tuft = mix(0.86, 1.1, smoothstep(0.0, 0.9, texture(uHairs, vCoat * 5.5).r)); // short fur, where the layers have none
		if (eyes(vRest, c / light * tuft, seenEye)) c = seenEye * light;
	}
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
layout(location = 0) in vec2 aAt; uniform mat4 uView; uniform vec4 uSpot; out vec2 vAt;
void main() { vAt = aAt; gl_Position = uView * vec4(uSpot.x + aAt.x * uSpot.z, 0.012, uSpot.y + aAt.y * uSpot.w, 1.0); }`;
const DARK = `#version 300 es
precision highp float;
in vec2 vAt; uniform float uDark; out vec4 color;
void main() { float a = uDark * pow(max(1.0 - length(vAt), 0.0), 1.6); color = vec4(0.0, 0.0, 0.0, a); }`;

// width, height: what it shows, dm. below: how much of that is under the floor.
export function createDrawing({ canvas, file, coat, width, height, below }) {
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
	const furs = program(BODY.replace("BONES", bones.length), FUR), whiskers = program(THIN, WHISKER), shades = program(SHADE, DARK), all = [furs, whiskers, shades], apart = gl.getExtension("KHR_parallel_shader_compile");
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
	const from = 4 + long, SIZE = 28;
	const body = shape([[0, 4, gl.SHORT, true, SIZE, 0], [1, 4, gl.BYTE, true, SIZE, 8], [2, 2, gl.UNSIGNED_SHORT, true, SIZE, 12], [3, 4, gl.UNSIGNED_BYTE, false, SIZE, 16], [4, 4, gl.UNSIGNED_BYTE, true, SIZE, 20], [5, 4, gl.BYTE, true, SIZE, 24]], new Uint8Array(file, from, head.points * SIZE), new Uint16Array(file.slice(from + head.points * SIZE)));
	const dm = ([x, y, z]) => [x * UNIT, y * UNIT + FLOOR, z * UNIT], hairs = [];
	const strand = (points, from = 0) => { // from: 0 is as thick as one can be, 1 as thin
		const last = points.length - 1, way = (k) => { const a = points[Math.max(k - 1, 0)], b = points[Math.min(k + 1, last)]; return b.map((one, i) => one - a[i]); }, at = (k, side) => hairs.push(...points[k], mix(from, 1, k / last), ...way(k), side);
		for (let k = 0; k < last; k++) for (const [i, side] of [[k, 1], [k, -1], [k + 1, 1], [k + 1, 1], [k, -1], [k + 1, -1]]) at(i, side);
	};
	const curve = (a, b, c, n = 7) => Array.from({ length: n }, (_, k) => { const t = k / (n - 1); return dm([0, 1, 2].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i])); });
	for (const s of [1, -1]) {
		for (let k = 0; k < 7; k++) { const u = k / 6 - 0.5, more = k % 2 ? 0.05 : 0; strand(curve([4.02 - more, 3.35 + u * 0.12, s * (0.17 + more)], [4.04 - more, 3.43 + u * 0.35, s * 0.55], [3.72 - Math.abs(u) * 0.25, 3.25 + u * 0.95, s * (1.12 - Math.abs(u) * 0.25)], 12)); }
		for (let k = 0; k < 3; k++) strand(curve([3.86, 3.98, s * (0.22 + k * 0.05)], [3.97, 4.14, s * (0.27 + k * 0.06)], [3.92 - k * 0.05, 4.32 - k * 0.04, s * (0.32 + k * 0.1)]), 0.62);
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
	// It is seen from the side, a little from above, and from not too far, so that what is near is larger.
	function look(x) {
		const far = 26, down = 0.1, c = Math.cos(down), s = Math.sin(down), w = 2 / width, h = 2 / height, mid = height / 2 - below;
		// (x - its middle, y, z) -> turned by `down` -> projected
		const row = (a, b, d, e) => [a, b, d, e], X = row(w, 0, 0, -x * w), Y = row(0, h * c, -h * s, -mid * h), Z = row(0, s, c, 0), W = row(0, -s / far, -c / far, 1);
		const D = [-Z[0] / 9, -Z[1] / 9, -Z[2] / 9, 0];
		for (let k = 0; k < 4; k++) { view[k * 4] = X[k]; view[k * 4 + 1] = Y[k]; view[k * 4 + 2] = D[k]; view[k * 4 + 3] = W[k]; }
	}

	return {
		bones, gl, ready,
		resize(dots) { canvas.width = Math.round(width * dots); canvas.height = Math.round(height * dots); },
		// x: what is in the middle. more: how her fur, her eyes and her lids are, and where her paws stand.
		draw(matrices, { x, fur = 0, pupil = 0.4, lids = 0, gaze = [0, 0], feet = [], dark = 1 }) {
			look(x);
			gl.viewport(0, 0, canvas.width, canvas.height);
			gl.clearColor(0, 0, 0, 0);
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
			// her shadow on the floor
			gl.disable(gl.DEPTH_TEST);
			gl.useProgram(shades.made); gl.bindVertexArray(square); gl.uniformMatrix4fv(shades.at.uView, false, view);
			for (const [px, pz, w, d, much] of feet) { gl.uniform4f(shades.at.uSpot, px, pz, w, d); gl.uniform1f(shades.at.uDark, much * dark); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
			gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);

			headAt.set(matrices.subarray(HEAD * 12, HEAD * 12 + 12));
			gl.useProgram(furs.made); gl.bindVertexArray(body);
			gl.uniform4fv(furs.at.uBones, matrices); gl.uniformMatrix4fv(furs.at.uView, false, view);
			gl.uniform1f(furs.at.uReach, head.reach); gl.uniform1f(furs.at.uUp, fur); gl.uniform1i(furs.at.uCoat, 0); gl.uniform1i(furs.at.uHairs, 1);
			const [turn, lift] = gaze, c = Math.cos(lift);
			gl.uniform4fv(furs.at.uHead, headAt); gl.uniform3f(furs.at.uGaze, c * Math.cos(turn), Math.sin(lift), c * Math.sin(turn)); gl.uniform1f(furs.at.uPupil, pupil); gl.uniform1f(furs.at.uLids, lids);
			gl.uniform1f(furs.at.uLayers, 0);
			gl.drawElements(gl.TRIANGLES, head.triangles * 3, gl.UNSIGNED_SHORT, 0);

			gl.uniform1f(furs.at.uLayers, HAIRS);
			gl.drawElementsInstanced(gl.TRIANGLES, head.triangles * 3, gl.UNSIGNED_SHORT, 0, HAIRS);

			gl.useProgram(whiskers.made); gl.bindVertexArray(thin);
			gl.uniformMatrix4fv(whiskers.at.uView, false, view); gl.uniform4fv(whiskers.at.uHead, headAt);
			gl.uniform2f(whiskers.at.uSize, canvas.width, canvas.height); gl.uniform1f(whiskers.at.uDots, canvas.width / width);
			gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, hairs.length / 8); gl.depthMask(true);
		},
		end() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
	};
}
