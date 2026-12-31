// Draws the cat (cat-body.js) as she is at this moment. Her fur is a number of thin layers over the skin, each a little
// further out, of which only the hairs can be seen. Her eyes are balls in their sockets, with the lids on them.
//
// Her body is made from "3d modelling my cat: Fripouille" by guillaume bolis, licensed under CC BY 4.0
// (https://sketchfab.com/3d-models/3d-modelling-my-cat-fripouille-0ab14bf98e754f8d90fe1bf1c84ca66c,
// http://creativecommons.org/licenses/by/4.0/). It was changed: the pose, the bones, the ears, the eyes and the coat are new.
const HAIRS = 14; // layers
const EYES = { at: [3.7, 3.812, 0.286], size: 0.172, turned: 0.24 }, UNIT = 0.71, FLOOR = 0.108; // in the units of the model, and what they are in dm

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
out vec2 vCoat; out vec3 vOut, vWay, vAt; out float vLayer, vOpen, vLong;
void main() {
	mat3x4 m = mat3x4(0.0);
	for (int i = 0; i < 4; i++) { int b = int(aBones[i] + 0.5) * 3; float w = aParts[i]; m[0] += uBones[b] * w; m[1] += uBones[b + 1] * w; m[2] += uBones[b + 2] * w; }
	vec4 p = vec4(aAt.xyz * uReach, 1.0);
	vec3 at = vec3(dot(m[0], p), dot(m[1], p), dot(m[2], p)), n = normalize(vec3(dot(m[0].xyz, aOut.xyz), dot(m[1].xyz, aOut.xyz), dot(m[2].xyz, aOut.xyz))), way = normalize(vec3(dot(m[0].xyz, aWay.xyz), dot(m[1].xyz, aWay.xyz), dot(m[2].xyz, aWay.xyz)) + 1e-5);
	float s = uLayers > 0.0 ? (float(gl_InstanceID) + 1.0) / uLayers : 0.0, back = smoothstep(0.2, 0.9, aOut.y) * uUp, length_ = max(aWay.w, 0.0) * 1.2 * 0.115 * (1.0 + uUp * 0.9 + back * 1.1);
	// It lies flat, along the way it grows. When it stands on end it doesn't.
	vec3 hair = normalize(n * mix(0.62, 1.5, uUp) + way * mix(1.0, 0.35, uUp) + vec3(0.0, -0.1, 0.0));
	at += mix(n, hair, 0.35 + 0.65 * s) * s * length_ - n * length_ * 0.35;
	vCoat = aCoat; vOut = n; vWay = way; vAt = at; vLayer = s; vOpen = 0.2 + 0.8 * aOut.w; vLong = aWay.w;
	gl_Position = uView * vec4(at, 1.0);
}`;
const FUR = `#version 300 es
precision highp float;
in vec2 vCoat; in vec3 vOut, vWay, vAt; in float vLayer, vOpen, vLong;
uniform sampler2D uCoat, uHairs; uniform float uUp;
out vec4 color;
${LIGHT}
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
	color = vec4(seen(c) * alpha, alpha);
}`;

const EYE = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aAt;
uniform mat4 uView; uniform vec4 uHead[3]; uniform vec3 uAt; uniform float uSize;
out vec3 vBall, vOut;
void main() {
	vBall = aAt;
	vec4 p = vec4(uAt + aAt * uSize, 1.0);
	vOut = normalize(vec3(dot(uHead[0].xyz, aAt), dot(uHead[1].xyz, aAt), dot(uHead[2].xyz, aAt)));
	gl_Position = uView * vec4(dot(uHead[0], p), dot(uHead[1], p), dot(uHead[2], p), 1.0);
}`;
const SEES = `#version 300 es
precision highp float;
in vec3 vBall, vOut;
uniform vec3 uGaze; uniform float uPupil, uLids, uSide; uniform vec4 uHead[3];
out vec4 color;
${LIGHT}
void main() {
	vec3 b = normalize(vBall), gaze = normalize(uGaze), up = normalize(vec3(0.0, 1.0, 0.0) - gaze * gaze.y), side = cross(gaze, up), n = normalize(vOut);
	vec2 p = vec2(dot(b, side), dot(b, up)) / 0.63; // 1 is the edge of the iris
	float r = length(p), a = atan(p.y, p.x);
	// Olive around the pupil, greener further out, with fine lines, and a dark edge.
	float lines = sin(a * 46.0 + sin(a * 9.0) * 2.0) * 0.5 + sin(a * 23.0 + 1.7) * 0.5;
	vec3 iris = mix(vec3(0.27, 0.285, 0.125), vec3(0.165, 0.22, 0.115), smoothstep(0.3, 0.85, r)) * (1.0 + lines * 0.12 * smoothstep(0.25, 0.6, r));
	iris = mix(iris, vec3(0.03, 0.035, 0.02), smoothstep(0.82, 1.02, r));
	// The pupil: a slit with a point at both ends in the light, and nearly round when it is excited.
	vec2 q = abs(p) / vec2(mix(0.1, 0.62, uPupil), mix(0.62, 0.7, uPupil));
	iris = mix(vec3(0.004), iris, smoothstep(0.86, 1.08, mix(q.x + q.y * q.y, length(q), smoothstep(0.25, 0.8, uPupil))));
	// The light comes from the front too, and the upper lid throws a shadow on it.
	float key = max(dot(n, normalize(vec3(-0.3, 0.45, 0.8))), 0.0);
	vec3 c = iris * (0.5 + key * 0.95) * mix(1.0, 0.4, smoothstep(0.16, 0.62, b.y));
	vec3 h = normalize(KEY + vec3(0.0, 0.0, 1.0)), h2 = normalize(vec3(0.42, 0.1, 0.9));
	c += vec3(0.86, 0.93, 1.0) * (smoothstep(0.98, 0.993, dot(n, h)) * 0.8 + smoothstep(0.965, 0.995, dot(n, h2)) * 0.08);
	// Its lids, one from above and one from below. Together they leave an almond open.
	float x = b.z * uSide, above = mix(0.55 - x * x * 0.85 + x * 0.22, -0.38 + x * 0.12, uLids), below = -0.6 + x * x * 0.6 + x * 0.2 + uLids * 0.2;
	float lid = max(smoothstep(-0.03, 0.05, b.y - above), smoothstep(-0.03, 0.05, below - b.y)), edge = max(smoothstep(-0.12, -0.02, b.y - above), smoothstep(-0.12, -0.02, below - b.y));
	c = mix(c, vec3(0.012, 0.01, 0.01), edge);
	// There is fur on them, as on the rest of her face, and a dark line where they meet.
	vec3 ahead = normalize(vec3(uHead[0].x, uHead[1].x, uHead[2].x));
	c = mix(c, lit(vec3(0.088, 0.08, 0.077) * (1.0 + sin(x * 31.0 + b.y * 7.0) * 0.14) * mix(0.12, 1.0, smoothstep(0.05, 0.2, abs(b.y + 0.4 - x * 0.12 - x * x * 0.3))), normalize(mix(n, ahead, 0.65)), 0.8), lid * uLids);
	color = vec4(seen(c), 1.0);
}`;
const THIN = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aAt; uniform mat4 uView; uniform vec4 uHead[3]; out float vPart;
void main() { vec4 p = vec4(aAt.xyz, 1.0); vPart = aAt.w; gl_Position = uView * vec4(dot(uHead[0], p), dot(uHead[1], p), dot(uHead[2], p), 1.0); }`;
const WHISKER = `#version 300 es
precision highp float;
in float vPart; out vec4 color;
void main() { float a = 0.62 * (1.0 - vPart * 0.75); color = vec4(vec3(0.86, 0.84, 0.82) * a, a); }`;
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
	const furs = program(BODY.replace("BONES", bones.length), FUR), eyes = program(EYE, SEES), whiskers = program(THIN, WHISKER), shades = program(SHADE, DARK), all = [furs, eyes, whiskers, shades], apart = gl.getExtension("KHR_parallel_shader_compile");
	// They are made on the side where that can be done, so that the page doesn't stop for it.
	const ready = new Promise((done, fail) => {
		const ask = () => {
			if (apart && !gl.isContextLost() && !all.every(({ made }) => gl.getProgramParameter(made, apart.COMPLETION_STATUS_KHR))) return void setTimeout(ask, 12);
			try { all.forEach(find); done(); } catch (error) { fail(error); }
		};
		ask();
	});

	// --- What it is made of: her body, a ball, whiskers and a square.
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
	const ball = [], RINGS = 14, SPOKES = 24;
	for (let i = 0; i < RINGS; i++) for (let k = 0; k < SPOKES; k++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const t = ((i + a) / RINGS) * 1.9, u = ((k + b) / SPOKES) * Math.PI * 2; ball.push(Math.cos(t), Math.sin(t) * Math.cos(u), Math.sin(t) * Math.sin(u)); } // it looks along x
	const eye = shape([[0, 3, gl.FLOAT, false, 0, 0]], new Float32Array(ball));
	const dm = ([x, y, z]) => [x * UNIT, y * UNIT + FLOOR, z * UNIT], hairs = [];
	const strand = (points, thick) => { // a thin band that is seen from the side as well as from the front
		for (const [ox, oy] of [[0, 1], [0.7, 0.7]]) for (let k = 0; k < points.length - 1; k++) {
			const [a, b] = [points[k], points[k + 1]], u = k / (points.length - 1), v = (k + 1) / (points.length - 1), w = (t) => thick * (1 - t * 0.7);
			const p = [[a, 1, u], [a, -1, u], [b, 1, v], [b, 1, v], [a, -1, u], [b, -1, v]];
			for (const [[x, y, z], s, t] of p) hairs.push(x + ox * s * w(t), y + oy * s * w(t), z, t);
		}
	};
	const curve = (a, b, c, n = 7) => Array.from({ length: n }, (_, k) => { const t = k / (n - 1); return dm([0, 1, 2].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i])); });
	for (const s of [1, -1]) {
		for (let k = 0; k < 7; k++) { const u = k / 6 - 0.5, more = k % 2 ? 0.05 : 0; strand(curve([4.0 - more, 3.455 + u * 0.12, s * (0.15 + more)], [4.04 - more, 3.54 + u * 0.35, s * 0.55], [3.72 - Math.abs(u) * 0.25, 3.36 + u * 0.95, s * (1.12 - Math.abs(u) * 0.25)]), 0.0048); }
		for (let k = 0; k < 3; k++) strand(curve([3.82, 4.0, s * (0.24 + k * 0.05)], [3.95, 4.2, s * (0.3 + k * 0.07)], [3.9 - k * 0.05, 4.42 - k * 0.04, s * (0.36 + k * 0.12)]), 0.004);
	}
	const thin = shape([[0, 4, gl.FLOAT, false, 0, 0]], new Float32Array(hairs)), square = shape([[0, 2, gl.FLOAT, false, 0, 0]], new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));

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
			gl.uniform1f(furs.at.uLayers, 0);
			gl.drawElements(gl.TRIANGLES, head.triangles * 3, gl.UNSIGNED_SHORT, 0);

			gl.useProgram(eyes.made); gl.bindVertexArray(eye);
			gl.uniformMatrix4fv(eyes.at.uView, false, view); gl.uniform4fv(eyes.at.uHead, headAt);
			gl.uniform1f(eyes.at.uSize, EYES.size * UNIT); gl.uniform1f(eyes.at.uPupil, pupil); gl.uniform1f(eyes.at.uLids, lids);
			for (const s of [1, -1]) {
				const yaw = s * EYES.turned * 0.35 + gaze[0], c = Math.cos(gaze[1]);
				gl.uniform3f(eyes.at.uAt, EYES.at[0] * UNIT, EYES.at[1] * UNIT + FLOOR, EYES.at[2] * UNIT * s); gl.uniform1f(eyes.at.uSide, s);
				gl.uniform3f(eyes.at.uGaze, c * Math.cos(yaw), Math.sin(gaze[1]), c * Math.sin(yaw));
				gl.drawArrays(gl.TRIANGLES, 0, ball.length / 3);
			}

			gl.useProgram(furs.made); gl.bindVertexArray(body);
			gl.uniform1f(furs.at.uLayers, HAIRS);
			gl.drawElementsInstanced(gl.TRIANGLES, head.triangles * 3, gl.UNSIGNED_SHORT, 0, HAIRS);

			gl.useProgram(whiskers.made); gl.bindVertexArray(thin);
			gl.uniformMatrix4fv(whiskers.at.uView, false, view); gl.uniform4fv(whiskers.at.uHead, headAt);
			gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, hairs.length / 4); gl.depthMask(true);
		},
		end() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
	};
}
