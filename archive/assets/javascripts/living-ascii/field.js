// The image rebuilt as a field of individual strands. Each strand carries the
// slice of the image it covers at rest and points along the texture's own
// direction. Motion is a single traveling wind wave down the field — no lean,
// sub-schools, or per-strand flutter. Light stays mostly still so the wave
// reads clearly; crest sheen follows the same phase. Every animated term is
// integer-periodic in the loop phase t, so the last frame flows into the first.
import * as THREE from '/assets/javascripts/vendor/three.module.js';

const TAU = Math.PI * 2;
const SEG = 7;                      // segments per strand
const REF_W = 1080, REF_H = 1772;   // the frame the defaults were tuned on
const REF_STRANDS = 160000;

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COMMON = /* glsl */`
  uniform sampler2D tImg, tMap;
  uniform vec2 uRes, uWind;
  uniform vec3 uSheen;
  uniform float uT, uLight, uAmp;
  const float TAU = 6.28318530718;

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  // value noise repeating every per lattice cells (per must be whole numbers),
  // so shifting it by whole periods over one loop brings it back to the start.
  // Only the drift axis needs to wrap; the other gets a huge period.
  float pnoise(vec2 p, vec2 per) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(mod(i, per)), hash(mod(i + vec2(1, 0), per)), u.x),
               mix(hash(mod(i + vec2(0, 1), per)), hash(mod(i + vec2(1, 1), per)), u.x), u.y);
  }
  float pfbm(vec2 p, vec2 per) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { s += a * pnoise(p, per); p *= 2.0; per *= 2.0; a *= 0.5; }
    return s / 0.9375;
  }
  vec3 toLin(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
  vec2 isoOf(vec2 uv) { return vec2(uv.x * uRes.x / uRes.y, uv.y); }
  vec2 windFrame(vec2 q) { return vec2(dot(q, uWind), dot(q, vec2(-uWind.y, uWind.x))); }

  // Fixed sun — motion lives in the wind wave, not in the light.
  vec3 sunDir() {
    float az = uLight;
    float el = 0.85;
    return normalize(vec3(cos(az), sin(az), el));
  }
  // Soft static pools so lighting doesn't compete with the traveling wave.
  float sunPool(vec2 rq) { return smoothstep(0.32, 0.72, pfbm(rq * 1.3 + vec2(0.0, 5.1), vec2(2.0, 1000.0))); }
  // Near neutral: the court has white walls and open sky, which show any cast.
  vec3 poolTint(float sun) { return mix(vec3(0.94, 0.96, 0.98), vec3(1.12, 1.1, 1.04), sun); }
  // relight the hills: normals from the ridge and clump heights, compared
  // with how the image was lit to begin with
  float relight(vec2 uv) {
    vec2 px = 5.0 / uRes;
    vec4 l = texture(tMap, uv - vec2(px.x, 0.0)), r = texture(tMap, uv + vec2(px.x, 0.0));
    vec4 d = texture(tMap, uv - vec2(0.0, px.y)), u = texture(tMap, uv + vec2(0.0, px.y));
    vec3 N = normalize(vec3((l.r - r.r) * 7.0 + (l.g - r.g) * 2.5, (d.r - u.r) * 7.0 + (d.g - u.g) * 2.5, 1.0));
    vec3 L0 = normalize(vec3(cos(uLight), sin(uLight), 0.75));
    return clamp((0.3 + max(dot(N, sunDir()), 0.0)) / (0.3 + max(dot(N, L0), 0.0)), 0.5, 2.0);
  }`;

const STRAND_VS = /* glsl */`
  ${COMMON}
  attribute vec2 aStrand;  // x: side (-1 | 1), y: segment index 0..SEG
  attribute vec2 aRoot;    // root, in uv
  attribute vec4 aParam;   // length px, width px, own phase, rest curl
  attribute float aDepth;
  uniform sampler2D tScene;  // r: how far the wind bends the strand rooted here
  varying vec2 vRestUv;
  varying vec2 vDir;
  varying float vS, vSide, vGust;
  const int SEG = ${SEG};

  void main() {
    vec4 m = texture(tMap, aRoot);
    vec2 q = isoOf(aRoot), rq = windFrame(q);

    // texture direction, signed downwind; where the image has no clear
    // direction, strands follow the wind with a little scatter
    vec2 sv = m.ba * 2.0 - 1.0;
    float th = 0.5 * atan(sv.y, sv.x);
    vec2 d = vec2(cos(th), sin(th));
    if (dot(d, uWind) < 0.0) d = -d;
    float windAng = atan(uWind.y, uWind.x);
    float combed = length(sv) > 1e-4 ? atan(d.y, d.x) : windAng;   // atan(0, 0) is undefined
    float base = mix(windAng + (fract(aParam.z * 0.731) - 0.5) * 0.9, combed, smoothstep(0.04, 0.3, length(sv)));

    // One traveling wind wave along the downwind axis. Tip lags the root so
    // the crest reads as a whip; no lean, sub-schools, or per-strand flutter.
    float L = aParam.x * (0.8 + 0.5 * m.g), W = aParam.y;
    float wind = texture(tScene, aRoot).r;
    float amp = 1.15 * uAmp * wind;

    int seg = int(aStrand.y + 0.5);
    float sHere = aStrand.y / float(SEG);
    vec2 pos = aRoot * uRes, rest = pos;
    float angHere = base, restHere = base;
    float gust = 0.0;
    for (int i = 0; i <= SEG; i++) {
      float s = i == seg ? sHere : (float(i) + 0.5) / float(SEG);
      // Phase travels downwind; slight cross-wind tilt keeps fronts diagonal.
      float phase = TAU * (1.1 * rq.x + 0.22 * rq.y) - TAU * 2.0 * (uT - 0.04 * s);
      float wave = sin(phase);
      // Crest strength for sheen — same wave, not a second gust field. Only a
      // faint light passes over what the wind does not move.
      if (i == seg) gust = smoothstep(0.15, 0.95, 0.5 + 0.5 * wave) * mix(0.3, 1.0, min(wind * 3.0, 1.0));
      // capped so a strand never folds back over its own root
      float bend = clamp(wave * amp, -1.35, 1.35) * pow(s, 1.15);
      float ra = base + aParam.w * s;
      if (i == seg) { angHere = ra + bend; restHere = ra; break; }
      pos += vec2(cos(ra + bend), sin(ra + bend)) * L / float(SEG);
      rest += vec2(cos(ra), sin(ra)) * L / float(SEG);
    }
    vec2 dir = vec2(cos(angHere), sin(angHere)), rdir = vec2(cos(restHere), sin(restHere));
    float side = 0.5 * W * (1.0 - 0.85 * sHere) * aStrand.x;
    pos += vec2(-dir.y, dir.x) * side;
    rest += vec2(-rdir.y, rdir.x) * side;

    vRestUv = rest / uRes;
    vDir = dir; vS = sHere; vSide = aStrand.x; vGust = gust;
    // taller clumps draw over the hollows
    float z = 0.9 - 0.85 * (0.65 * m.g + 0.35 * aDepth);
    gl_Position = vec4(pos / uRes * 2.0 - 1.0, z, 1.0);
  }`;

// tImg alpha runs from 0.5 for sky to 1 for land, see grade.js
const LAND = 'float landOf(float a) { return clamp(a * 2.0 - 1.0, 0.0, 1.0); }';

const STRAND_FS = /* glsl */`
  ${COMMON}
  ${LAND}
  varying vec2 vRestUv;
  varying vec2 vDir;
  varying float vS, vSide, vGust;
  void main() {
    // MSAA samples can extrapolate varyings past the strand; pow() of a
    // negative s would be NaN
    float s = clamp(vS, 0.0, 1.0);
    // the strand carries the image it covered at rest
    vec4 img = texture(tImg, vRestUv);
    vec3 c = toLin(img.rgb);
    c *= mix(0.72, 1.06, pow(s, 0.6)) * (1.0 - 0.22 * vSide * vSide);  // darker roots, rounded edges
    vec2 uv = gl_FragCoord.xy / uRes;
    float sun = sunPool(windFrame(isoOf(uv)));
    c *= mix(1.0, relight(vRestUv), 0.7) * poolTint(sun);

    // anisotropic glint: a strand lights up when it turns across the sun,
    // so turning regions flash together like a school of fish
    vec3 T = normalize(vec3(vDir, 0.55));
    vec3 H = normalize(sunDir() + vec3(0.0, 0.0, 1.0));
    float th = dot(T, H);
    float glint = pow(sqrt(max(0.0, 1.0 - th * th)), 70.0) * smoothstep(0.2, 1.0, s);
    vec3 lightCol = vec3(1.0, 0.94, 0.7) * (0.35 + 0.65 * sun);
    // Keep wave glints readable without clipping to hot white.
    c += lightCol * glint * (0.12 + 0.28 * vGust) * (0.18 + 0.55 * dot(c, vec3(0.333)));
    // sheen where gusts flatten the strands, tinted by the image's own colour
    c += uSheen * vGust * sun * s * 0.32;
    gl_FragColor = vec4(c, landOf(img.a));
  }`;

// Direction pass for the ASCII layer: each strand writes its current heading
// as a doubled-angle vector (so opposite headings agree), weighted toward
// the tip where the sway is largest.
const DIR_FS = /* glsl */`
  varying vec2 vDir;
  varying float vS;
  void main() {
    float w = 0.4 + clamp(vS, 0.0, 1.0);
    gl_FragColor = vec4(vec2(vDir.x * vDir.x - vDir.y * vDir.y, 2.0 * vDir.x * vDir.y) * w, w, 1.0);
  }`;

// the darker undergrowth that shows through the gaps between strands
const GROUND_FS = /* glsl */`
  ${COMMON}
  ${LAND}
  varying vec2 vUv;
  void main() {
    vec4 img = textureLod(tImg, vUv, 1.5);
    vec3 c = toLin(img.rgb) * 0.62;
    c *= poolTint(sunPool(windFrame(isoOf(vUv))));
    gl_FragColor = vec4(c, landOf(img.a));
  }`;

export const QUAD_VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.999, 1.0); }';

// isSky(u, v): no strand is grown there
function strandGeometry(rand, W, H, density, isSky) {
  const count = Math.round(REF_STRANDS * density * (W * H) / (REF_W * REF_H));
  const scale = Math.sqrt((W * H) / (REF_W * REF_H)); // strand size follows the frame
  const base = [];
  for (let i = 0; i <= SEG; i++) base.push(-1, i, 1, i);
  const index = [];
  for (let i = 0; i < SEG; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('aStrand', new THREE.Float32BufferAttribute(base, 2));
  // a dummy position so three can count vertices; the shader builds the strand
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((SEG + 1) * 2 * 3), 3));
  const root = new Float32Array(count * 2), param = new Float32Array(count * 4), depth = new Float32Array(count);
  // stratified jitter so coverage is even, overshooting the frame a little
  const cols = Math.ceil(Math.sqrt(count * (W / H))), rows = Math.ceil(count / cols);
  let grown = 0;
  for (let i = 0; i < count; i++) {
    const cx = i % cols, cy = Math.floor(i / cols) % rows;
    const u = -0.04 + ((cx + rand()) / cols) * 1.06, v = -0.03 + ((cy + rand()) / rows) * 1.05;
    if (isSky(u, v)) continue;
    root[grown * 2] = u;
    root[grown * 2 + 1] = v;
    param.set([(48 + 62 * rand()) * scale, (3.0 + 2.4 * rand()) * scale / Math.sqrt(density), rand() * TAU, (rand() - 0.5) * 0.6], grown * 4);
    depth[grown++] = rand();
  }
  geo.setAttribute('aRoot', new THREE.InstancedBufferAttribute(root.subarray(0, grown * 2), 2));
  geo.setAttribute('aParam', new THREE.InstancedBufferAttribute(param.subarray(0, grown * 4), 4));
  geo.setAttribute('aDepth', new THREE.InstancedBufferAttribute(depth.subarray(0, grown), 1));
  geo.instanceCount = grown;
  return { geo, count: grown };
}

function skyTest(map) {
  const { width, height } = map;
  const px = map.getContext('2d').getImageData(0, 0, width, height).data;
  const at = (t, size) => Math.min(size - 1, Math.max(0, Math.floor(t * size)));
  return (u, v) => px[(at(1 - v, height) * width + at(u, width)) * 4 + 2] > 127;
}

// opts: { image, maps, sceneMap, width, height, wind (rad), light (rad), amp, density }
export function buildField(renderer, opts) {
  const { width: W, height: H } = opts;
  const photo = new THREE.Texture(opts.image);
  photo.minFilter = THREE.LinearMipmapLinearFilter;
  photo.generateMipmaps = true;
  photo.needsUpdate = true;
  const uniforms = {
    tImg: { value: photo }, tMap: { value: opts.maps.tex },
    tScene: { value: new THREE.CanvasTexture(opts.sceneMap) },
    uRes: { value: new THREE.Vector2(W, H) }, uT: { value: 0 },
    uWind: { value: new THREE.Vector2(Math.cos(opts.wind), Math.sin(opts.wind)) },
    uLight: { value: opts.light }, uAmp: { value: opts.amp },
    uSheen: { value: new THREE.Vector3(...opts.maps.tint).multiplyScalar(0.36) },
  };
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, vertexShader: QUAD_VS, fragmentShader: GROUND_FS, depthWrite: false,
  }));
  ground.renderOrder = -1;
  const colorMat = new THREE.ShaderMaterial({ uniforms, vertexShader: STRAND_VS, fragmentShader: STRAND_FS, side: THREE.DoubleSide });
  const dirMat = new THREE.ShaderMaterial({ uniforms, vertexShader: STRAND_VS, fragmentShader: DIR_FS, side: THREE.DoubleSide });
  const { geo, count } = strandGeometry(mulberry32(640), W, H, opts.density, skyTest(opts.sceneMap));
  const strands = new THREE.Mesh(geo, colorMat);
  for (const m of [ground, strands]) { m.frustumCulled = false; scene.add(m); }

  // the same strands in the same pose, writing headings instead of colour
  function renderDirection(target) {
    strands.material = dirMat;
    ground.visible = false;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    strands.material = colorMat;
    ground.visible = true;
  }
  return {
    scene,
    camera,
    count,
    uniforms,
    update: (t) => { uniforms.uT.value = t; },
    setMaps(image, maps) {
      const prev = uniforms.tMap.value;
      photo.image = image;
      photo.needsUpdate = true;
      uniforms.tMap.value = maps.tex;
      uniforms.uSheen.value.set(...maps.tint).multiplyScalar(0.36);
      if (prev && prev !== maps.tex) prev.dispose();
    },
    setLight(rad) {
      uniforms.uLight.value = rad;
    },
    renderDirection,
  };
}
