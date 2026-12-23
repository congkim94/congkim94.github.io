// node make-shape.mjs <drawing | mask.raw> <name> [preview]
// Finds the pane whose light, at its focus, is a drawing: one of drawings.mjs, or a
// picture of 1024 x 512 gray levels, one byte each. Writes <name>.js to
// assets/javascripts/home-glass/shapes.
// Every ray keeps its order (optimal transport), so the bend is the slope of one smooth
// surface: a real pane could be ground to it.
import { readFileSync, writeFileSync } from "node:fs";
import { DRAWINGS, ink } from "./drawings.mjs";
const [from, name, preview] = process.argv.slice(2);
const N = 256, M = 128, h = 1 / M; // cells, over a pane 2 wide and 1 tall
const FLOOR = DRAWINGS[from]?.veil ?? 0.075; // light that does not go into the drawing
const LOOSE = DRAWINGS[from]?.loose ?? 0; // how much more of it there is far from the drawing
const BLUR = 3.6, ITER = 640;
const W = 1024, H = 512, mask = DRAWINGS[from] ? ink(DRAWINGS[from]) : Float64Array.from(readFileSync(from), (v) => v / 255);
function blur(a, s) {
	const r = Math.ceil(s * 3), k = []; let t = 0; for (let i = -r; i <= r; i++) { k.push(Math.exp(-i * i / (2 * s * s))); t += k[i + r]; }
	const pass = (src, dx) => { const o = new Float64Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let i = -r; i <= r; i++) { const X = dx ? Math.min(W - 1, Math.max(0, x + i)) : x, Y = dx ? y : Math.min(H - 1, Math.max(0, y + i)); v += src[Y * W + X] * k[i + r]; } o[y * W + x] = v / t; } return o; };
	return pass(pass(a, 1), 0);
}
// What the leftover light does: thin wandering lines, as on the floor of a pool.
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const waves = Array.from({ length: 26 }, () => { const a = rnd() * 6.283, f = 5 + 11 * rnd(); return [Math.cos(a) * f, Math.sin(a) * f, rnd() * 6.283]; });
const wild = (x, y, s) => { let v = 0; for (let i = s; i < s + 13; i++) { const [a, b, c] = waves[i]; v += Math.cos(a * x + b * y + c); } return v / 3.6; };
const soft = blur(mask, BLUR), wide = blur(mask, 46);
const g = new Float64Array(W * H), drawn = new Float64Array(W * H), veil = new Float64Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
	const i = y * W + x, X = x / H, Y = y / H;
	const vein = Math.exp(-Math.abs(wild(X, Y, 0)) * 7) + Math.exp(-Math.abs(wild(X, Y, 13)) * 9) * 0.7;
	const edge = Math.min(X, 2 - X, Y, 1 - Y), rim = Math.min(1, edge / 0.1);
	drawn[i] = soft[i] * (0.86 + 0.14 * wild(X * 1.7, Y * 1.7, 0));
	veil[i] = (0.55 + 1.5 * vein * (0.35 + 0.65 * rim)) * (1 - 0.45 * Math.min(1, wide[i] * 2)) * (1 + LOOSE * (1 - Math.min(1, wide[i] * 4)));
}
// How bright each spot should be, with this much light left over. The less there is, the
// harder the drawing is to reach, so it is approached from an easy one.
function aim(floor) {
	let mean = 0;
	for (let i = 0; i < g.length; i++) mean += g[i] = drawn[i] + floor * veil[i];
	mean /= g.length;
	for (let i = 0; i < g.length; i++) g[i] /= mean;
}
const at = (X, Y) => { const x = Math.min(W - 1.001, Math.max(0, X * H - 0.5)), y = Math.min(H - 1.001, Math.max(0, Y * H - 0.5)), i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * W + i; return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + W] * (1 - u) + g[k + W + 1] * u) * v; };
// Cosine transforms, by table.
const table = (n) => { const t = new Float64Array(n * n); for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) t[k * n + i] = Math.cos(Math.PI * k * (i + 0.5) / n); return t; };
const CN = table(N), CM = table(M), tmp = new Float64Array(N * M);
const solve = (r, phi) => {
	const f = new Float64Array(N * M);
	for (let y = 0; y < M; y++) for (let k = 0; k < N; k++) { let v = 0; for (let x = 0, a = k * N, b = y * N; x < N; x++) v += CN[a + x] * r[b + x]; tmp[y * N + k] = v; }
	for (let l = 0; l < M; l++) for (let y = 0, a = l * M; y < M; y++) { const c = CM[a + y]; for (let k = 0; k < N; k++) f[l * N + k] += c * tmp[y * N + k]; }
	for (let l = 0; l < M; l++) for (let k = 0; k < N; k++) { const e = (2 * Math.cos(Math.PI * k / N) - 2 + 2 * Math.cos(Math.PI * l / M) - 2) / (h * h); f[l * N + k] = k || l ? f[l * N + k] / e * (k ? 2 : 1) * (l ? 2 : 1) / (N * M) : 0; }
	tmp.fill(0);
	for (let y = 0; y < M; y++) for (let l = 0; l < M; l++) { const c = CM[l * M + y]; for (let k = 0; k < N; k++) tmp[y * N + k] += c * f[l * N + k]; }
	phi.fill(0);
	for (let y = 0; y < M; y++) for (let k = 0; k < N; k++) { const c = tmp[y * N + k]; for (let x = 0, a = k * N, b = y * N; x < N; x++) phi[b + x] += CN[a + x] * c; }
};
const phi = new Float64Array(N * M), rhs = new Float64Array(N * M);
const P = (x, y) => phi[Math.min(M - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))];
const parts = (x, y) => { const c = P(x, y); return { x: (P(x + 1, y) - P(x - 1, y)) / (2 * h), y: (P(x, y + 1) - P(x, y - 1)) / (2 * h), xx: (P(x + 1, y) + P(x - 1, y) - 2 * c) / (h * h), yy: (P(x, y + 1) + P(x, y - 1) - 2 * c) / (h * h), xy: (P(x + 1, y + 1) - P(x - 1, y + 1) - P(x + 1, y - 1) + P(x - 1, y - 1)) / (4 * h * h) }; };
const next = new Float64Array(N * M);
let folds = 0;
for (let it = 0; it <= ITER; it++) {
	const stage = Math.min(1, it / (ITER * 0.7));
	if (it % 16 === 0 || it === ITER) aim(FLOOR * (0.45 / FLOOR) ** (1 - stage));
	let sum = 0, err = 0;
	folds = 0;
	for (let y = 0; y < M; y++) for (let x = 0; x < N; x++) {
		const d = parts(x, y), F = 1 / at((x + 0.5) * h + d.x, (y + 0.5) * h + d.y);
		const det = (1 + d.xx) * (1 + d.yy) - d.xy * d.xy; err += Math.abs(det - F); if (det <= 0) folds++;
		// lap(u) = sqrt(uxx^2 + uyy^2 + 2 uxy^2 + 2F), and u = |x|^2/2 + phi
		const a = 1 + d.xx, b = 1 + d.yy; rhs[y * N + x] = Math.sqrt(a * a + b * b + 2 * d.xy * d.xy + 2 * F) - 2; sum += rhs[y * N + x];
	}
	if (it % 160 === 0) console.log(name, it, "error", (err / (N * M)).toFixed(4), "folds", folds);
	if (it === ITER) break;
	sum /= N * M; for (let i = 0; i < rhs.length; i++) rhs[i] -= sum;
	solve(rhs, next); for (let i = 0; i < phi.length; i++) phi[i] += (next[i] - phi[i]) * 0.7;
}
if (folds) { console.error(`${name}: the light folds over itself. Use a wider pen or more veil.`); process.exit(1); }
const bend = new Float32Array(N * M * 2); let most = 0;
for (let y = 0; y < M; y++) for (let x = 0; x < N; x++) { const d = parts(x, y); bend[(y * N + x) * 2] = d.x; bend[(y * N + x) * 2 + 1] = d.y; most = Math.max(most, Math.abs(d.x), Math.abs(d.y)); }
{ let lo = Infinity, hi = -Infinity; for (const v of phi) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
	const packed = new Uint16Array(N * M); for (let i = 0; i < phi.length; i++) packed[i] = Math.round((phi[i] - lo) / (hi - lo) * 65535);
	const data = Buffer.from(packed.buffer).toString("base64");
	writeFileSync(new URL(`../../assets/javascripts/home-glass/shapes/${name}.js`, import.meta.url), `// The surface of the pane that makes "${name}": its height at ${N} x ${M} points, top row
// first, as 16-bit numbers. Made by scripts/glass-shapes/make-shape.mjs. Light bends down its slopes.
export const SHAPE = { across: ${N}, up: ${M}, range: ${hi - lo}, data: "${data}" };
`); }
if (!preview) process.exit();
// Drop rays through it, to look at what it does at several distances.
const K = 6, Pw = 640, Ph = 320, bx = (X, Y, c) => { const x = Math.min(N - 1.001, Math.max(0, X * M - 0.5)), y = Math.min(M - 1.001, Math.max(0, Y * M - 0.5)), i = x | 0, j = y | 0, u = x - i, v = y - j, k = (j * N + i) * 2 + c; return (bend[k] * (1 - u) + bend[k + 2] * u) * (1 - v) + (bend[k + N * 2] * (1 - u) + bend[k + N * 2 + 2] * u) * v; };
const shots = [1, 1.06, 1.12, 1.18, 1.5, 2.1], img = Buffer.alloc(Pw * Ph * shots.length);
shots.forEach((t, s) => { const acc = new Float64Array(Pw * Ph), n = M * K; for (let y = 0; y < n; y++) for (let x = 0; x < 2 * n; x++) { const X = (x + 0.5) / n, Y = (y + 0.5) / n, a = ((X + t * bx(X, Y, 0)) * Ph) | 0, b = ((Y + t * bx(X, Y, 1)) * Ph) | 0; if (a >= 0 && b >= 0 && a < Pw && b < Ph) acc[b * Pw + a]++; } const unit = n * n / (Ph * Ph); for (let i = 0; i < acc.length; i++) img[s * Pw * Ph + i] = 255 * (1 - Math.exp(-0.45 * acc[i] / unit)); });
writeFileSync(preview, img);
