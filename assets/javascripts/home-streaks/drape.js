// Draws a picture on a net of points (cloth.js), with light and shadow on its folds. All of them share one canvas,
// and each takes its picture from there at once.
const VERTEX = `#version 300 es
in vec2 at; in vec2 uv; in vec3 up;
uniform vec2 size;
out vec2 vUv; out vec3 vUp;
void main() { vUv = uv; vUp = up; gl_Position = vec4(at.x / size.x * 2.0 - 1.0, 1.0 - at.y / size.y * 2.0, 0.0, 1.0); }`;
// The light comes from above on the left. What is flat stays as it is in the picture.
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vUp;
uniform sampler2D picture;
out vec4 color;
void main() {
	color = texture(picture, vUv);
	float light = dot(normalize(vUp), vec3(-0.36, -0.62, 0.7)) - 0.7;
	color.rgb = light < 0.0 ? mix(color.rgb, vec3(0.12, 0.1, 0.09) * color.a, min(-light * 0.5, 0.45)) : mix(color.rgb, vec3(1.0, 0.99, 0.96) * color.a, min(light * 0.45, 0.32));
}`;

let desk = null;

function createDesk() {
	const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { antialias: true });
	if (!gl) return null;
	const program = gl.createProgram();
	for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
		const shader = gl.createShader(kind);
		gl.shaderSource(shader, text);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	gl.useProgram(program);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
	for (const [name, many, from] of [["at", 2, 0], ["uv", 2, 8], ["up", 3, 16]]) {
		const place = gl.getAttribLocation(program, name);
		gl.enableVertexAttribArray(place);
		gl.vertexAttribPointer(place, many, gl.FLOAT, false, 28, from);
	}
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
	return { canvas, gl, size: gl.getUniformLocation(program, "size"), pictures: new Map() };
}

const KEEPS = 12; // pictures, those that were drawn last

function show({ gl, pictures }, picture) {
	const old = pictures.get(picture);
	if (old) {
		pictures.delete(picture);
		pictures.set(picture, old); // it is the last one now
		return gl.bindTexture(gl.TEXTURE_2D, old);
	}
	if (pictures.size >= KEEPS) {
		const [first, its] = pictures.entries().next().value;
		gl.deleteTexture(its);
		pictures.delete(first);
	}
	pictures.set(picture, gl.createTexture());
	gl.bindTexture(gl.TEXTURE_2D, pictures.get(picture));
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
	gl.generateMipmap(gl.TEXTURE_2D);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

// nodes: x, y and z in px, u and v in the picture. cells: four of them each. onto: the canvas it goes to, which
// shows the part of the panel that begins at left and top, with so many dots to a px. False when it can't be done.
export function drape({ nodes, cells, picture, onto, left, top, dots }) {
	if (!desk || desk.gl.isContextLost()) desk = createDesk(); // a phone can take the graphics away
	if (!desk || desk.gl.isContextLost()) return false;
	const { canvas, gl, size } = desk, { width, height } = onto;
	const ups = nodes.map(() => [0, 0, 0]);
	for (const cell of cells) for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) {
		const [a, b, c] = [nodes[cell[i]], nodes[cell[j]], nodes[cell[k]]], p = b.x - a.x, q = b.y - a.y, e = b.z - a.z, r = c.x - a.x, s = c.y - a.y, f = c.z - a.z;
		const up = [q * f - e * s, e * r - p * f, p * s - q * r], way = up[2] < 0 ? -1 : 1; // folded over, it shows its back
		for (const one of [cell[i], cell[j], cell[k]]) for (const n of [0, 1, 2]) ups[one][n] += up[n] * way;
	}
	const deep = (cell) => cell.reduce((sum, one) => sum + nodes[one].z, 0);
	const order = cells.map((cell) => [deep(cell), cell]).sort((one, other) => one[0] - other[0]).flatMap(([, [a, b, c, d]]) => [a, b, c, a, c, d]);
	if (canvas.width < width || canvas.height < height) Object.assign(canvas, { width: Math.max(canvas.width, width), height: Math.max(canvas.height, height) });
	gl.viewport(0, canvas.height - height, width, height);
	gl.clear(gl.COLOR_BUFFER_BIT);
	gl.uniform2f(size, width / dots, height / dots);
	show(desk, picture);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(nodes.flatMap((one, i) => [one.x - left, one.y - top, one.u, one.v, ...ups[i]])), gl.DYNAMIC_DRAW);
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.DYNAMIC_DRAW);
	gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
	onto.getContext("2d").drawImage(canvas, 0, 0, width, height, 0, 0, width, height);
	return true;
}
