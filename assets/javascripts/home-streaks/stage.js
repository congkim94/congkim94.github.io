// Draws the things on the graphics chip, each over the one before it: pictures, clothes (garments.js), and soft spots of
// light and shadow. One pass for each thing does all there is to it: what it looks like, the light on it, and how much
// of it has come through a tear. So a phone keeps up, and nothing has to be copied back and forth.
// Everything is in px of the panel, from its upper left corner.
export const RIM = 33; // places along the edge of a tear that something comes out from behind
const PAD = 0.14, LEAST = 12; // empty room around each picture, in parts of its longer side, and px. Its shadow needs that
const SHARP = -0.4; // a little sharper than a picture that is made smaller would be
const FINE = 1.5, LARGEST = 1280; // clothes are drawn with so many times the dots of the screen, or their edges would be rough, and no larger than that, px
const DARK = 128, SOFT = 64; // px, how large the shadow of clothes is worked out, and how large that is when it is soft

const QUAD = `layout(location = 0) in vec2 aAt;`;
const PLACE = `uniform vec2 uSize;
vec4 place(vec2 at, float z) { return vec4(at.x / uSize.x * 2.0 - 1.0, 1.0 - at.y / uSize.y * 2.0, z, 1.0); }`;
// What a tear does to what comes out of it. Behind its edge nothing can be seen of that, and next to it the light is so strong that it
// swallows the rest. Further away it only falls on its outline.
const LIGHT = `
uniform vec3 uLight, uDark; // the colors of the brightest light and of the panel
uniform vec2 uLit; // how much light there is on all of it, and how much less because it is far back
uniform vec4 uDoor; // the way out of the tear, and its middle
uniform float uRim[${RIM}], uWide; // how far its edge is from there along that way, px, from so far to the one side to as far to the other
uniform float uOpen; // 1 as long as it comes through one
vec4 lit(vec4 c, vec2 at) {
	c.rgb = mix(c.rgb, uDark * c.a, uLit.y);
	c.rgb = mix(c.rgb * (1.0 + 2.4 * uLit.x), uLight * c.a, 0.25 * uLit.x);
	if (uOpen > 0.0) {
		vec2 q = at - uDoor.zw;
		float x = clamp((dot(q, vec2(-uDoor.y, uDoor.x)) / uWide * 0.5 + 0.5) * ${RIM - 1}.0, 0.0, ${RIM - 1}.0), past = dot(q, uDoor.xy);
		int k = min(int(x), ${RIM - 2});
		past -= mix(uRim[k], uRim[k + 1], x - float(k));
		c.rgb = mix(c.rgb * (1.0 + 0.55 * exp(-max(past, 0.0) / 40.0)), uLight * c.a, 0.86 * exp(-max(past, 0.0) / 6.5) + 0.09 * exp(-max(past, 0.0) / 30.0));
		c *= smoothstep(-1.0, 7.0, past);
	}
	return c;
}`;
const SPOT = [`#version 300 es
${QUAD} ${PLACE}
uniform vec4 uBox; out vec2 vAt;
void main() { vAt = aAt * 2.0 - 1.0; gl_Position = place(uBox.xy + vAt * uBox.zw, 0.0); }`, `#version 300 es
precision highp float;
in vec2 vAt; uniform vec4 uColor; uniform float uSoft; out vec4 color;
void main() { float a = pow(max(1.0 - dot(vAt, vAt), 0.0), uSoft) * uColor.a; color = vec4(uColor.rgb * a, a); }`];

// A picture, or one that turns into another: then both lie on each other all the while, so that there is only one outline.
// uMap: from a place in the picture, 0 to 1, to the panel. uOnto: from there to the same place in the other one.
const PICTURE = [`#version 300 es
${QUAD} ${PLACE}
uniform mat3x2 uMap, uOnto; uniform vec4 uFrom; out vec2 vUv, vNext, vAt;
void main() { vUv = uFrom.xy + aAt * uFrom.zw; vNext = uOnto * vec3(vUv, 1.0); vAt = uMap * vec3(vUv, 1.0); gl_Position = place(vAt, 0.0); }`, `#version 300 es
precision highp float;
in vec2 vUv, vNext, vAt;
uniform sampler2D uPicture, uNext; uniform vec4 uPad, uPadNext; // the part of the texture that is the picture
uniform float uMix, uMuch, uSoft; // how much of the other one, how much of it can be seen, and above 0 it is only its shadow
uniform vec3 uEdge; // the light on its outline: the way to where that comes from, in the picture, and how much
out vec4 color;
${LIGHT}
vec4 look(vec2 uv, float bias) { return texture(uPicture, uPad.xy + uv * uPad.zw, bias); }
float blurred(vec2 uv) {
	float a = 0.0;
	for (int k = 0; k < 4; k++) a += textureLod(uPicture, uPad.xy + (uv + (vec2(k & 1, k >> 1) - 0.5) * 0.045) * uPad.zw, uSoft).a;
	return a / 4.0;
}
void main() {
	if (uSoft > 0.0) { color = vec4(uDark * 0.25, 1.0) * blurred(vUv) * uMuch; if (uOpen > 0.0) color *= lit(vec4(1.0), vAt).a; return; }
	vec4 c = look(vUv, ${SHARP.toFixed(1)});
	if (uMix > 0.0) c = mix(c, texture(uNext, uPadNext.xy + vNext * uPadNext.zw, ${SHARP.toFixed(1)}), uMix);
	if (uEdge.z > 0.0) c.rgb = min(c.rgb + uLight * uEdge.z * (c.a * 2.0 - look(vUv + uEdge.xy, 1.0).a - look(vUv + uEdge.xy * 2.2, 1.6).a) * 0.5, vec3(c.a));
	color = lit(c, vAt) * uMuch;
}`];

// Clothes: a net of points with a picture of the cloth on it, and how much light each point gets. Each is drawn by itself first, and only when it
// moves. Then that is put down like any other picture. Its colors are as Blender shows them (AgX), so that they look the same as all the others,
// which are pictures from there.
const CLOTH = [`#version 300 es
layout(location = 0) in vec3 aAt; layout(location = 1) in vec2 aUv; layout(location = 2) in vec2 aLit; // on its outside, and inside
uniform vec4 uBox; uniform float uDeep; out vec2 vUv, vLit;
void main() { vUv = aUv; vLit = aLit; gl_Position = vec4((aAt.xy - uBox.xy) / uBox.zw * 2.0 - 1.0, -aAt.z / uDeep, 1.0); }`, `#version 300 es
precision highp float;
in vec2 vUv, vLit;
uniform sampler2D uPicture; uniform vec3 uTone, uInside; out vec4 color;
vec3 shown(vec3 c) {
	const mat3 IN = mat3(0.842479, 0.042328, 0.042376, 0.078434, 0.878469, 0.078434, 0.079224, 0.079166, 0.879143), OUT = mat3(1.196879, -0.052897, -0.052972, -0.098021, 1.151903, -0.098043, -0.099030, -0.098961, 1.151074);
	c = clamp((log2(max(IN * c, 1e-6)) + 12.47393) / 16.5, 0.0, 1.0);
	vec3 s = c * c, q = s * s;
	c = pow(max(15.5 * q * s - 40.14 * q * c + 31.96 * q - 6.868 * s * c + 0.4298 * s + 0.1191 * c - 0.00232, 0.0), vec3(1.35));
	return clamp(OUT * mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.4), 0.0, 1.0);
}
void main() {
	vec3 cloth = texture(uPicture, vUv, ${SHARP.toFixed(1)}).rgb;
	cloth *= cloth * uTone;
	color = vec4(shown(gl_FrontFacing ? cloth * vLit.x : mix(cloth, uInside, 0.5) * vLit.y), 1.0);
}`];
// The shadow of clothes: what there is of them right above each place of the floor, and the lower, the darker.
const ABOVE = [`#version 300 es
layout(location = 0) in vec3 aAt; uniform vec4 uBox; out float vHigh;
void main() { vHigh = aAt.z; gl_Position = vec4((aAt.xy - uBox.xy) / uBox.zw * 2.0 - 1.0, 0.0, 1.0); }`, `#version 300 es
precision highp float;
in float vHigh; out vec4 color;
void main() { color = vec4(exp(-max(vHigh, 0.0) / 0.085), exp(-max(vHigh, 0.0) / 0.3), 0.0, 1.0); }`];
// Then it is made soft, and the further from the floor the softer.
const BLUR = [`#version 300 es
${QUAD} out vec2 vUv;
void main() { vUv = aAt; gl_Position = vec4(aAt * 2.0 - 1.0, 0.0, 1.0); }`, `#version 300 es
precision highp float;
in vec2 vUv; uniform sampler2D uPicture; out vec4 color;
void main() {
	vec2 dark = vec2(0.0);
	for (int k = 0; k < 12; k++) { float t = float(k) * 2.4, r = sqrt((float(k) + 0.5) / 12.0); vec2 way = vec2(cos(t), sin(t)) * r; dark += vec2(textureLod(uPicture, vUv + way * 0.022, 1.0).r, textureLod(uPicture, vUv + way * 0.07, 3.0).g); }
	color = vec4(1.0 - (1.0 - 0.62 * dark.x / 12.0) * (1.0 - 0.34 * dark.y / 12.0));
}`];
const UNDER = [`#version 300 es
${QUAD} ${PLACE}
uniform mat3x2 uMap; out vec2 vUv;
void main() { vUv = aAt; gl_Position = place(uMap * vec3(aAt, 1.0), 0.0); }`, `#version 300 es
precision highp float;
in vec2 vUv; uniform sampler2D uPicture; uniform float uMuch; out vec4 color;
void main() { color = vec4(0.0, 0.0, 0.0, uMuch * texture(uPicture, vUv).r); }`];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// light and dark: the colors of the brightest and of the panel, "#rrggbb". lost: is called when a phone has given the graphics back.
export function createStage(canvas, { light, dark, back }) {
	const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, depth: false, antialias: false });
	if (!gl) return null;
	const colors = { uLight: rgb(light), uDark: rgb(dark) };
	let programs = null, square = null, pictures = new Map(), nets = new Set(), room = { width: 1, height: 1, dots: 1 }, sharpest = null, deep = null;

	function program([vertex, fragment]) {
		const made = gl.createProgram();
		for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
			const shader = gl.createShader(type);
			gl.shaderSource(shader, text);
			gl.compileShader(shader);
			gl.attachShader(made, shader);
		}
		gl.linkProgram(made);
		return { made, at: null };
	}
	// It is used with these values. What it needs them as is asked once.
	const HOW = { [gl.FLOAT]: "uniform1f", [gl.FLOAT_VEC2]: "uniform2fv", [gl.FLOAT_VEC3]: "uniform3fv", [gl.FLOAT_VEC4]: "uniform4fv", [gl.SAMPLER_2D]: "uniform1i" };
	function use(one, values) {
		gl.useProgram(one.made);
		if (!one.at) {
			if (!gl.getProgramParameter(one.made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(one.made) || gl.getAttachedShaders(one.made).map((shader) => gl.getShaderInfoLog(shader)).join());
			one.at = {};
			for (let k = gl.getProgramParameter(one.made, gl.ACTIVE_UNIFORMS) - 1; k >= 0; k--) { const { name, type, size } = gl.getActiveUniform(one.made, k); one.at[name.replace("[0]", "")] = [gl.getUniformLocation(one.made, name), type, size]; }
		}
		for (const name in values) {
			const at = one.at[name];
			if (!at) continue;
			if (at[1] === gl.FLOAT_MAT3x2) gl.uniformMatrix3x2fv(at[0], false, values[name]);
			else gl[at[2] > 1 ? "uniform1fv" : HOW[at[1]]](at[0], values[name]);
		}
	}
	function build() {
		programs = Object.fromEntries(Object.entries({ SPOT, PICTURE, CLOTH, ABOVE, BLUR, UNDER }).map(([name, text]) => [name, program(text)]));
		square = gl.createVertexArray();
		gl.bindVertexArray(square);
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
		gl.enableVertexAttribArray(0);
		gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
		sharpest = gl.getExtension("EXT_texture_filter_anisotropic");
		deep = null;
		pictures = new Map();
		for (const net of nets) net.parts = null;
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
		gl.enable(gl.BLEND);
		gl.clearColor(0, 0, 0, 0);
	}
	build();

	function texture(unit, source, many = 5, size = DARK) {
		const made = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, made);
		if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
		else gl.texStorage2D(gl.TEXTURE_2D, many, gl.RGBA8, size, size);
		if (source) gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, many > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
		for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
		if (source && sharpest) gl.texParameteri(gl.TEXTURE_2D, sharpest.TEXTURE_MAX_ANISOTROPY_EXT, 4);
		return made;
	}
	// A picture, or a part of one, with empty room around it. It is put there when it is needed first. one: { image, at: x, y, width and height of the part }
	function shown(unit, one) {
		let its = pictures.get(one);
		if (!its) {
			const { image, at: [x, y, w, h] = [0, 0, image.width, image.height], isCloth } = one, pad = isCloth ? 0 : Math.ceil(Math.max(Math.max(w, h) * PAD, LEAST));
			let source = image;
			if (pad) {
				source = Object.assign(document.createElement("canvas"), { width: w + pad * 2, height: h + pad * 2 });
				source.getContext("2d").drawImage(image, x, y, w, h, pad, pad, w, h);
			}
			its = { made: texture(unit, source), pad: [pad / source.width, pad / source.height, w / source.width, h / source.height], roomy: [pad / w, pad / h], dots: Math.max(w, h) };
			pictures.set(one, its);
		}
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, its.made);
		return its;
	}
	const over = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	const base = () => ({ uSize: [room.width, room.height] });
	// how: lit, far and door. door: what comes out of a tear: n, at, wide and rim, see LIGHT
	const light_ = ({ lit = 0, far = 0, door = null }) => ({ ...colors, uLit: [lit, far], uOpen: door ? 1 : 0, ...(door && { uDoor: [...door.n, ...door.at], uRim: door.rim, uWide: door.wide }) });
	function rectangle() {
		gl.bindVertexArray(square);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	}

	// A picture that is in the first place, and what it turns into in the second.
	const SAME = [1, 0, 0, 1, 0, 0], NONE = [0, 0, 0];
	function lay(map, values, how) {
		use(programs.PICTURE, { ...base(), ...light_(how), uPicture: 0, uNext: 1, uMap: map, ...values });
		rectangle();
	}

	canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
	canvas.addEventListener("webglcontextrestored", () => { build(); back?.(); });
	return {
		gl,
		isLost: () => gl.isContextLost(),
		// How large it is, px, and how many dots there are to a px.
		size(width, height, dots) { room = { width, height, dots }; },
		// Wipes it, for the next picture.
		start() {
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			gl.viewport(0, 0, canvas.width, canvas.height);
			gl.clear(gl.COLOR_BUFFER_BIT);
			over();
		},
		// A soft spot of light or shadow. x and y: its middle, wide and high: how far it goes from there. soft: how soon it gets less
		spot(x, y, wide, high, [r, g, b], much, soft = 2) {
			if (much < 0.004) return;
			use(programs.SPOT, { ...base(), uBox: [x, y, wide, high], uColor: [r, g, b, much], uSoft: soft });
			rectangle();
		},
		// map: where it goes, as [a, b, c, d, e, f] from a place in it, 0 to 1. next: what it turns into: { one, onto, part }. edge: the light on its outline.
		// soft: above 0 only its shadow.
		picture(one, map, { much = 1, next = null, edge = null, soft = 0, ...how } = {}) {
			if (much < 0.004) return;
			const { pad, roomy: [rx, ry], dots } = shown(0, one), its = next && shown(1, next.one);
			lay(map, { uFrom: [-rx, -ry, 1 + rx * 2, 1 + ry * 2], uPad: pad, uMuch: much, uSoft: soft ? Math.max(Math.log2(dots * 0.022), 0.01) : 0, uMix: next ? next.part : 0, uOnto: next ? next.onto : SAME, uPadNext: its ? its.pad : pad, uEdge: edge || NONE }, how);
		},
		// A net of clothes: uv and triangles stay as they are. It is drawn by move(), and put down by cloth().
		// one: the picture of its cloth. tone: what its colors are multiplied with. inside: the color of its lining.
		net({ uv, triangles, one, tone, inside }) {
			const net = { uv, triangles, one, tone, inside, parts: null, box: [0, 0, 1, 1], part: [1, 1] };
			nets.add(net);
			return net;
		},
		forget(net) {
			nets.delete(net);
			if (!net.parts) return;
			const { all, above, at, under, rest, whole, dark, soft, frames } = net.parts;
			for (const one of [all, above]) gl.deleteVertexArray(one);
			for (const one of [at, under, ...rest]) gl.deleteBuffer(one);
			for (const one of [whole, dark, soft]) gl.deleteTexture(one);
			for (const one of frames) gl.deleteFramebuffer(one);
			net.parts = null;
		},
		// Where its points are now: x, y and how near, px, then how much light they get outside and inside, 5 numbers for each.
		// box: how much of the panel it takes, x, y, width and height, and deep: how far it goes to the front and back at most, px.
		// flat: the same seen from right above, m: x, to the front, and how high. ground: how much of the floor that is, from x and z on.
		move(net, points, box, far, flat, ground) {
			if (!net.parts) {
				const make = (kind, data, use_) => { const made = gl.createBuffer(); gl.bindBuffer(kind, made); gl.bufferData(kind, data, use_); return made; };
				const all = gl.createVertexArray(), above = gl.createVertexArray();
				gl.bindVertexArray(all);
				const at = make(gl.ARRAY_BUFFER, points.byteLength, gl.DYNAMIC_DRAW);
				for (const [k, many, from] of [[0, 3, 0], [2, 2, 12]]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, many, gl.FLOAT, false, 20, from); }
				const uv = make(gl.ARRAY_BUFFER, net.uv, gl.STATIC_DRAW);
				gl.enableVertexAttribArray(1);
				gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 0, 0);
				const index = make(gl.ELEMENT_ARRAY_BUFFER, net.triangles, gl.STATIC_DRAW);
				gl.bindVertexArray(above);
				const under = make(gl.ARRAY_BUFFER, flat.byteLength, gl.DYNAMIC_DRAW);
				gl.enableVertexAttribArray(0);
				gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
				gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
				const [whole, dark, soft] = [texture(0, null, 1, LARGEST), texture(0, null), texture(0, null, 1, SOFT)], frames = [whole, dark, soft].map((one) => {
					const frame = gl.createFramebuffer();
					gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
					gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, one, 0);
					return frame;
				});
				net.parts = { all, above, at, under, rest: [uv, index], whole, dark, soft, frames };
			}
			const { all, at, under, above, dark, frames } = net.parts, part = Math.min(room.dots * (room.dots < 2 ? 2 : FINE), (LARGEST - 2) / Math.max(box[2], box[3])), wide = Math.ceil(box[2] * part), high = Math.ceil(box[3] * part);
			gl.bindVertexArray(null);
			gl.bindBuffer(gl.ARRAY_BUFFER, at);
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, points);
			Object.assign(net, { box, part: [wide / LARGEST, high / LARGEST] });
			// Itself. It is upside down in there, as all pictures are.
			gl.bindFramebuffer(gl.FRAMEBUFFER, frames[0]);
			if (!deep) { deep = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, deep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, LARGEST, LARGEST); }
			gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep);
			gl.viewport(0, 0, wide, high);
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			gl.enable(gl.DEPTH_TEST);
			gl.frontFace(gl.CW);
			shown(0, net.one);
			use(programs.CLOTH, { uPicture: 0, uTone: net.tone, uInside: net.inside, uBox: box, uDeep: far });
			gl.bindVertexArray(all);
			gl.drawElements(gl.TRIANGLES, net.triangles.length, gl.UNSIGNED_SHORT, 0);
			gl.disable(gl.DEPTH_TEST);
			gl.frontFace(gl.CCW);
			// What is above each place of the floor
			gl.bindBuffer(gl.ARRAY_BUFFER, under);
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, flat);
			gl.bindFramebuffer(gl.FRAMEBUFFER, frames[1]);
			gl.viewport(0, 0, DARK, DARK);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.blendEquation(gl.MAX);
			use(programs.ABOVE, { uBox: ground });
			gl.bindVertexArray(above);
			gl.drawElements(gl.TRIANGLES, net.triangles.length, gl.UNSIGNED_SHORT, 0);
			gl.blendEquation(gl.FUNC_ADD);
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, dark);
			gl.generateMipmap(gl.TEXTURE_2D);
			gl.bindFramebuffer(gl.FRAMEBUFFER, frames[2]);
			gl.viewport(0, 0, SOFT, SOFT);
			gl.blendFunc(gl.ONE, gl.ZERO);
			use(programs.BLUR, { uPicture: 0 });
			rectangle();
			over();
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			gl.viewport(0, 0, canvas.width, canvas.height);
		},
		hasMoved: (net) => Boolean(net.parts),
		// Its shadow on the floor. map: from the box that it was worked out for, 0 to 1, to the panel
		under(net, map, much) {
			if (!net.parts || much < 0.004) return;
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, net.parts.soft);
			use(programs.UNDER, { ...base(), uPicture: 0, uMap: map, uMuch: much });
			rectangle();
		},
		// edge and how: as for a picture
		cloth(net, { much = 1, edge = null, ...how }) {
			if (!net.parts || much < 0.004) return;
			const { box: [x, y, w, h], part: [wide, high] } = net;
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, net.parts.whole);
			lay([w, 0, 0, h, x, y], { uFrom: [0, 0, 1, 1], uPad: [0, 0, wide, high], uMuch: much, uSoft: 0, uMix: 0, uOnto: SAME, uPadNext: [0, 0, 1, 1], uEdge: edge || NONE }, how);
		},
		end() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
	};
}
