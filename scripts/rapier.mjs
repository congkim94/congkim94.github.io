// Puts the physics engine of the home page together: assets/javascripts/vendor/rapier3d.js and rapier3d.bin.
// It is Rapier (https://rapier.rs, Apache License 2.0), with only what solid/engine.js uses of its JavaScript, and the rest of it packed.
// Node 22: node scripts/rapier.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const VERSION = "0.19.3"; // the last one before it got twice as large
const to = new URL("../assets/javascripts/vendor/", import.meta.url).pathname, here = mkdtempSync(join(tmpdir(), "rapier-")), engine = join(here, "node_modules/@dimforge/rapier3d");
execFileSync("npm", ["install", "--prefix", here, "--no-save", `@dimforge/rapier3d@${VERSION}`, "esbuild@0.25"], { stdio: "inherit" });

writeFileSync(join(engine, "used.js"), `
import * as glue from "./rapier_wasm3d_bg.js";
export async function start(file) {
	const { instance } = await WebAssembly.instantiateStreaming(file, { "./rapier_wasm3d_bg.js": glue });
	glue.__wbg_set_wasm(instance.exports);
}
export { World } from "./pipeline/world.js";
export { RigidBodyDesc } from "./dynamics/rigid_body.js";
export { CoefficientCombineRule } from "./dynamics/coefficient_combine_rule.js";
export { ColliderDesc } from "./geometry/collider.js";
export { Ray } from "./geometry/ray.js";
`);
writeFileSync(join(engine, "rapier_wasm3d.js"), `export * from "./rapier_wasm3d_bg.js";`); // start() loads the rest
const { build } = await import(join(here, "node_modules/esbuild/lib/main.js"));
await build({
	entryPoints: [join(engine, "used.js")], outfile: join(to, "rapier3d.js"), bundle: true, minify: true, format: "esm", target: "es2022",
	banner: { js: `// Rapier ${VERSION}, https://rapier.rs, Copyright Dimforge EURL, Apache License 2.0 (http://www.apache.org/licenses/LICENSE-2.0).\n// Put together by scripts/rapier.mjs, with only the parts that are used.` },
});
writeFileSync(join(to, "rapier3d.bin"), gzipSync(readFileSync(join(engine, "rapier_wasm3d_bg.wasm")), { level: 9 }));
console.log("DONE", to);
