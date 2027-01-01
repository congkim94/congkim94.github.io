// What everything that is drawn on the graphics chip needs: programs for it, and a way to hand them their values.
export function createPrograms(gl) {
	// How each kind of value is handed over. What is a list of them has its own way.
	const HOW = { [gl.FLOAT]: "1f", [gl.FLOAT_VEC2]: "2fv", [gl.FLOAT_VEC3]: "3fv", [gl.FLOAT_VEC4]: "4fv", [gl.INT]: "1i" }, TURNS = { [gl.FLOAT_MAT3]: "3fv", [gl.FLOAT_MAT4]: "4fv", [gl.FLOAT_MAT3x2]: "3x2fv", [gl.FLOAT_MAT4x3]: "4x3fv" };

	// It is only looked at when it is used first, so that the chip can put them together at the same time.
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
	// Where its values go is asked once.
	function look(one) {
		if (!gl.getProgramParameter(one.made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(one.made) || gl.getAttachedShaders(one.made).map((shader) => gl.getShaderInfoLog(shader)).join());
		one.at = {};
		for (let k = gl.getProgramParameter(one.made, gl.ACTIVE_UNIFORMS) - 1; k >= 0; k--) {
			const { name, type, size } = gl.getActiveUniform(one.made, k), at = gl.getUniformLocation(one.made, name);
			if (TURNS[type]) one.at[name.replace("[0]", "")] = (value) => gl[`uniformMatrix${TURNS[type]}`](at, false, value);
			else { const how = `uniform${size > 1 && type === gl.FLOAT ? "1fv" : HOW[type] || "1i"}`; one.at[name.replace("[0]", "")] = (value) => gl[how](at, value); } // what isn't in the list is a picture, by its number
		}
	}
	// It is used with these values. What it doesn't need is left out.
	function use(one, values) {
		gl.useProgram(one.made);
		if (!one.at) look(one);
		for (const name in values) one.at[name]?.(values[name]);
	}
	// Until the chip has put them together, the page would have to stop and wait for them. This says when they are there, and the page goes on meanwhile.
	async function ready(some) {
		const asks = gl.getExtension("KHR_parallel_shader_compile");
		while (asks && !gl.isContextLost() && some.some(({ made }) => !gl.getProgramParameter(made, asks.COMPLETION_STATUS_KHR))) await new Promise((done) => setTimeout(done, 16));
	}
	return { program, use, ready };
}
