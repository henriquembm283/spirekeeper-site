/* Spirekeeper site: the 3D tower viewer.
   Source file. The site loads the bundled copy, assets/forge/forge3d.min.js (see src/README.md for the one build command).
   It is only ever loaded by assets/forge.js, when the Towers section comes near the screen and the device can run it.
   Nothing else on the page depends on it: if it fails, the painted tower stays. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Group, Mesh, Points, LineSegments, Sprite,
  PlaneGeometry, CylinderGeometry, BufferGeometry, BufferAttribute, Float32BufferAttribute,
  MeshStandardMaterial, ShaderMaterial, LineBasicMaterial, SpriteMaterial,
  HemisphereLight, DirectionalLight, PointLight, Color, Vector2, Vector3, Box3, Fog,
  TextureLoader, CanvasTexture, SRGBColorSpace, EquirectangularReflectionMapping, RepeatWrapping,
  ACESFilmicToneMapping, PCFShadowMap, AdditiveBlending, PMREMGenerator, WebGLRenderTarget, HalfFloatType, MathUtils,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const TAU = Math.PI * 2;
const easeOut = (k) => 1 - Math.pow(1 - k, 4);          // things arriving: fast start, soft landing
const easeIn = (k) => k * k * k;                          // things leaving: quick and out of the way

// How each kind of tower breathes: what its little particles do.
// mode: rise (embers, steam), fall (snow), orbit (wind), float (dust, fireflies), sink (dark motes). arcs: lightning jumps from the top.
const FX = {
  fire:        { mode: "rise",  c: ["#ffb347", "#ff5a1f"], n: 110, speed: 0.55, size: 15 },
  water:       { mode: "fall",  c: ["#dff3ff", "#7cc4ff"], n: 120, speed: 0.22, size: 10 },
  earth:       { mode: "float", c: ["#e0b27a", "#8a6a45"], n: 70,  speed: 0.12, size: 12 },
  air:         { mode: "orbit", c: ["#ffffff", "#bfeaff"], n: 140, speed: 1.1,  size: 8 },
  lightning:   { mode: "float", c: ["#fff7a8", "#ffd21a"], n: 90,  speed: 0.5,  size: 9, arcs: "#fff3a0" },
  nature:      { mode: "float", c: ["#c8ff7a", "#5fcf5a"], n: 80,  speed: 0.16, size: 11 },
  dark:        { mode: "sink",  c: ["#c9a8ff", "#6b3df0"], n: 100, speed: 0.25, size: 13 },
  magma:       { mode: "rise",  c: ["#ffa23a", "#ff3311"], n: 120, speed: 0.4,  size: 15 },
  storm:       { mode: "orbit", c: ["#c8c0ff", "#5aa8ff"], n: 120, speed: 1.3,  size: 8, arcs: "#cfc6ff" },
  steam:       { mode: "rise",  c: ["#ffffff", "#ffd0b8"], n: 90,  speed: 0.3,  size: 22, soft: true },
  plasma:      { mode: "float", c: ["#ffb0ec", "#ffe14d"], n: 100, speed: 0.5,  size: 10, arcs: "#ffc4f0" },
  golem:       { mode: "sink",  c: ["#b89cff", "#c08f52"], n: 80,  speed: 0.18, size: 12 },
  mire:        { mode: "float", c: ["#9fffc8", "#3aa6ff"], n: 80,  speed: 0.14, size: 11 },
  spore:       { mode: "float", c: ["#e9ff8a", "#b6e05a"], n: 120, speed: 0.2,  size: 10 },
  soulfire:    { mode: "rise",  c: ["#b49cff", "#ff6b3d"], n: 110, speed: 0.45, size: 14 },
  blight:      { mode: "sink",  c: ["#c4e06a", "#8c5cff"], n: 90,  speed: 0.2,  size: 12 },
  tempest:     { mode: "orbit", c: ["#e0f6ff", "#9c8cff"], n: 150, speed: 1.4,  size: 9, arcs: "#d8f2ff" },
  geyser:      { mode: "rise",  c: ["#fff3ea", "#ff9d6a"], n: 120, speed: 0.6,  size: 20, soft: true },
  cataclysm:   { mode: "rise",  c: ["#ff8a5c", "#c07bff"], n: 130, speed: 0.55, size: 14, arcs: "#ffb3c8" },
  sunfire:     { mode: "rise",  c: ["#fff2a0", "#ff7a1a"], n: 140, speed: 0.5,  size: 15 },
  thunderhead: { mode: "float", c: ["#fffbd0", "#b0a2ff"], n: 110, speed: 0.6,  size: 9, arcs: "#fff7b8" },
  aurora:      { mode: "orbit", c: ["#b8ffe0", "#ffa8e6"], n: 140, speed: 0.7,  size: 11 },
};

// the painted backdrop: two paintings mixed by one number, cover-fitted, softly blurred and darkened toward the edges
const BG_SHADER = {
  uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, fitA: { value: new Vector2(1, 1) }, fitB: { value: new Vector2(1, 1) }, shift: { value: new Vector2() } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  fragmentShader: `
    uniform sampler2D a, b; uniform float k; uniform vec2 fitA, fitB, shift; varying vec2 vUv;
    vec2 cover(vec2 uv, vec2 f){ return (uv - 0.5) * f * 0.94 + 0.5 + shift; }
    void main(){
      vec3 c = mix(texture2D(a, cover(vUv, fitA)).rgb, texture2D(b, cover(vUv, fitB)).rgb, k);
      float v = smoothstep(1.15, 0.35, length((vUv - vec2(0.62, 0.5)) * vec2(1.25, 1.0)));
      gl_FragColor = vec4(c * mix(0.32, 0.72, v), 1.0);
      #include <colorspace_fragment>
    }`,
  depthTest: false, depthWrite: false,
};

// particles move on the graphics card: each one only knows its seed, the shader works out where it is now
const PT_SHADER = {
  vertexShader: `
    uniform float t, speed, size, mode, px, h; attribute vec4 seed; varying float vA; varying float vMix;
    void main(){
      float a = seed.x * 6.2831, r = 0.25 + seed.y * 1.25, ph = seed.z, s = 0.6 + seed.w * 0.8;
      vec3 p; float life;
      if (mode < 0.5) {               // rise
        life = fract(ph + t * speed * s * 0.35); p = vec3(cos(a + life * 2.0) * r * (0.5 + life * 0.6), life * h * 1.15, sin(a + life * 2.0) * r * (0.5 + life * 0.6));
      } else if (mode < 1.5) {        // fall
        life = fract(ph + t * speed * s * 0.3); p = vec3(cos(a) * r * 1.4 + sin(t * 0.7 + ph * 9.0) * 0.12, (1.0 - life) * h * 1.35 - 0.1, sin(a) * r * 1.4);
      } else if (mode < 2.5) {        // orbit
        life = fract(ph + t * 0.12 * s); float ang = a + t * speed * s * (0.6 + 0.6 / r);
        p = vec3(cos(ang) * (r * 0.9 + 0.35), 0.15 + seed.z * h * 1.1 + sin(t * 0.9 + a) * 0.12, sin(ang) * (r * 0.9 + 0.35));
      } else if (mode < 3.5) {        // float
        life = fract(ph + t * 0.08 * s); p = vec3(cos(a + t * speed * 0.4) * r * 1.3, 0.1 + seed.z * h * 1.05 + sin(t * speed * 3.0 + a * 3.0) * 0.18, sin(a + t * speed * 0.4) * r * 1.3);
      } else {                        // sink
        life = fract(ph + t * speed * s * 0.3); p = vec3(cos(a - life) * r * 1.2, (1.0 - life) * h * 1.2, sin(a - life) * r * 1.2);
      }
      vA = sin(life * 3.14159) * (0.55 + 0.45 * sin(t * (3.0 + seed.w * 6.0) + ph * 40.0));
      vMix = seed.y;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = size * px * (0.5 + seed.w) / -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform vec3 c1, c2; uniform float soft, glow; varying float vA; varying float vMix;
    void main(){
      float d = length(gl_PointCoord - 0.5) * 2.0; float m = soft > 0.5 ? (1.0 - d) * 0.35 : pow(max(0.0, 1.0 - d), 2.2);
      gl_FragColor = vec4(mix(c1, c2, vMix) * glow, m * vA);
    }`,
};

export function start(host, hooks = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = matchMedia("(max-width: 899px)").matches || matchMedia("(pointer: coarse)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "forge-gl"; canvas.setAttribute("aria-hidden", "true");
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", alpha: false }); }
  catch (e) { hooks.fail && hooks.fail("webgl"); return null; }
  host.prepend(canvas);
  // quality ladder: 0 full, 1 lower resolution, 2 no glow, 3 no shadows and fewer particles. Slow machines walk down it on their own.
  let level = phone ? 1 : 0;
  const dprFor = () => Math.min(devicePixelRatio || 1, level === 0 ? 2 : level === 1 ? 1.5 : 1);
  renderer.setPixelRatio(dprFor());
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.fog = new Fog(0x1a1424, 9, 22);
  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  const look = new Vector3(0, 1.05, 0);

  // backdrop scene: the land painting behind everything
  const bgScene = new Scene(), bgCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bgMat = new ShaderMaterial(BG_SHADER);
  bgScene.add(new Mesh(new PlaneGeometry(2, 2), bgMat));

  // lights: a warm key light that casts the shadows, a cool sky, a rim of the tower's own colour from behind, and the glow at its heart
  const hemi = new HemisphereLight(0xcfd8ff, 0x24170f, 0.7); scene.add(hemi);
  const key = new DirectionalLight(0xffeedd, 2.6); key.position.set(3.2, 5.5, 4.2); key.castShadow = true;
  key.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025; key.shadow.radius = 4;
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3.2, bottom: -1.2, near: 0.5, far: 14 }); key.shadow.camera.updateProjectionMatrix();
  scene.add(key);
  const rim = new DirectionalLight(0xffffff, 3.2); rim.position.set(-3.5, 2.8, -4.5); scene.add(rim);
  const core = new PointLight(0xffffff, 6, 5, 1.6); scene.add(core);
  const low = new PointLight(0xffffff, 1.4, 3.5, 2); low.position.set(0, -0.6, 1.2); scene.add(low);

  // the turntable: a floating island of the tower's land, the tower on top, both turn together when dragged
  const table = new Group(); scene.add(table);
  const islandGeo = (() => {
    const g = new CylinderGeometry(1.32, 0.22, 1.25, 72, 8, false);
    const p = g.attributes.position, v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const ang = Math.atan2(v.z, v.x), y = v.y; const top = y > 0.62;
      if (top) { v.y = 0; } else {
        // rough rock underneath: bumps that grow toward the bottom point
        const depth = (0.625 - y) / 1.25, n = Math.sin(ang * 5 + y * 7) * 0.5 + Math.sin(ang * 13 - y * 11) * 0.3 + Math.sin(ang * 3 + 1.7) * 0.4;
        const k = 1 + n * 0.09 * (0.3 + depth); v.x *= k; v.z *= k; v.y = y - 0.625 + Math.sin(ang * 7) * 0.04 * depth;
      }
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return g;
  })();
  const loader = new TextureLoader();
  const sideMat = new MeshStandardMaterial({ color: 0x5b5148, roughness: 1, metalness: 0 });
  const topMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  // cylinder material groups: 0 side, 1 top cap, 2 bottom cap
  const island = new Mesh(islandGeo, [sideMat, topMat, sideMat]); island.receiveShadow = true; island.castShadow = false;
  table.add(island);
  const lip = new Mesh(new CylinderGeometry(1.335, 1.335, 0.035, 72, 1, true), new MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: 0.0, roughness: 1, side: 2 }));
  lip.position.y = -0.03; table.add(lip);
  const holder = new Group(); table.add(holder);

  // the glow at the tower's heart (a soft sprite, the glow pass blooms it)
  const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; })();
  const heart = new Sprite(new SpriteMaterial({ map: glowTex, color: 0xffffff, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55, fog: false }));
  heart.scale.setScalar(0.9); scene.add(heart);

  // particles
  const PMAX = 160, seeds = new Float32Array(PMAX * 4); for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  const ptGeo = new BufferGeometry(); ptGeo.setAttribute("position", new Float32BufferAttribute(new Float32Array(PMAX * 3), 3)); ptGeo.setAttribute("seed", new BufferAttribute(seeds, 4));
  const ptMat = new ShaderMaterial({ ...PT_SHADER, transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { t: { value: 0 }, speed: { value: 1 }, size: { value: 10 }, mode: { value: 0 }, px: { value: 1 }, h: { value: 2 }, c1: { value: new Color() }, c2: { value: new Color() }, soft: { value: 0 }, glow: { value: 1.6 } } });
  const pts = new Points(ptGeo, ptMat); pts.frustumCulled = false; scene.add(pts);

  // a burst of sparks when a new tower arrives
  const BMAX = 70, bPos = new Float32Array(BMAX * 3), bVel = new Float32Array(BMAX * 3);
  const bGeo = new BufferGeometry(); bGeo.setAttribute("position", new BufferAttribute(bPos, 3));
  const bMat = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { c: { value: new Color() }, a: { value: 0 }, px: { value: 1 } },
    vertexShader: "uniform float px; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = 9.0 * px / -mv.z; gl_Position = projectionMatrix * mv; }",
    fragmentShader: "uniform vec3 c; uniform float a; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(c * 2.0, pow(max(0.0, 1.0 - d), 2.0) * a); }" });
  const burst = new Points(bGeo, bMat); burst.frustumCulled = false; burst.visible = false; scene.add(burst);
  let burstT = -1;
  const fireBurst = (col, y) => {
    for (let i = 0; i < BMAX; i++) { const a = Math.random() * TAU, u = Math.random() * 2 - 1, s = 1.2 + Math.random() * 2.2, q = Math.sqrt(1 - u * u);
      bPos.set([0, y * (0.3 + Math.random() * 0.6), 0], i * 3); bVel.set([Math.cos(a) * q * s, Math.abs(u) * s * 0.8 + 0.4, Math.sin(a) * q * s], i * 3); }
    bGeo.attributes.position.needsUpdate = true; bMat.uniforms.c.value.set(col); burstT = 0; burst.visible = !reduce;
  };

  // lightning that jumps from the top of the tower to the island's edge
  const ARC_SEG = 10, aPos = new Float32Array(ARC_SEG * 2 * 3 * 2);
  const aGeo = new BufferGeometry(); aGeo.setAttribute("position", new BufferAttribute(aPos, 3));
  const aMat = new LineBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, fog: false });
  const arcs = new LineSegments(aGeo, aMat); arcs.frustumCulled = false; table.add(arcs);
  let arcNext = 0, arcLife = 0;
  const zap = (top) => {
    let o = 0;
    for (let b = 0; b < 2; b++) {
      const a = Math.random() * TAU, end = new Vector3(Math.cos(a) * 1.25, 0.02, Math.sin(a) * 1.25), start = new Vector3((Math.random() - 0.5) * 0.2, top, (Math.random() - 0.5) * 0.2);
      let prev = start.clone();
      for (let i = 1; i <= ARC_SEG; i++) {
        const k = i / ARC_SEG, p = start.clone().lerp(end, k); if (i < ARC_SEG) p.add(new Vector3((Math.random() - 0.5) * 0.28, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.28));
        p.y += Math.sin(k * Math.PI) * 0.35; aPos.set([prev.x, prev.y, prev.z, p.x, p.y, p.z], o); o += 6; prev = p;
      }
    }
    aGeo.attributes.position.needsUpdate = true; arcLife = 0.22;
  };

  // glow pass on top of the normal picture; the backdrop is drawn first, then the scene over it
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: phone ? 0 : 4 });
  const composer = new EffectComposer(renderer, target);
  const bgPass = new RenderPass(bgScene, bgCam); composer.addPass(bgPass);
  const mainPass = new RenderPass(scene, camera); mainPass.clear = false; mainPass.clearDepth = true; composer.addPass(mainPass);
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.6, 0.55, 0.78); composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const pmrem = new PMREMGenerator(renderer);
  const gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder);

  // ---- loading: towers, land paintings and land grounds, each fetched once
  const cache = new Map(), order = [];
  const loadTower = (url) => {
    if (!cache.has(url)) cache.set(url, new Promise((ok, no) => gltf.load(url, (g) => {
      const m = g.scene; m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; const mt = o.material; if (mt) { mt.envMapIntensity = 0.9; if (mt.map) mt.map.anisotropy = 4; } } });
      // stand it on the island: feet at 0, centred, scaled to one height
      const box = new Box3().setFromObject(m), size = box.getSize(new Vector3()), c = box.getCenter(new Vector3());
      const wrap = new Group(); m.position.set(-c.x, -box.min.y, -c.z); wrap.add(m); wrap.userData.h = size.y; wrap.userData.w = Math.max(size.x, size.z);
      ok(wrap);
    }, undefined, no)));
    order.splice(order.indexOf(url) >>> 0, order.includes(url) ? 1 : 0); order.push(url);
    // keep the graphics memory small on phones: forget the oldest towers
    while (order.length > (phone ? 6 : 12)) { const old = order.shift(); const p = cache.get(old); cache.delete(old);
      p.then((w) => { if (w.parent) return; w.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); const mt = o.material; ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"].forEach((k) => mt[k] && mt[k].dispose()); mt.dispose(); } }); }, () => {}); }
    return cache.get(url);
  };
  const lands = new Map();
  const loadLand = (slug, paths) => {
    if (!lands.has(slug)) lands.set(slug, Promise.all([
      new Promise((ok, no) => { const im = new Image(); im.decoding = "async"; im.onload = () => ok(im); im.onerror = no; im.src = paths.bg; }),
      new Promise((ok, no) => loader.load(paths.ground, ok, undefined, no)),
    ]).then(([im, ground]) => {
      // the backdrop: a smaller, softly blurred copy of the painting (depth of field); its lower half gives the fog colour
      const c = document.createElement("canvas"), w = 960, h = Math.round(w * im.naturalHeight / im.naturalWidth); c.width = w; c.height = h;
      const g = c.getContext("2d"); g.filter = "blur(3px) saturate(1.08)"; g.drawImage(im, -8, -8, w + 16, h + 16); g.filter = "none";
      const px = g.getImageData(0, Math.floor(h * 0.55), w, Math.floor(h * 0.4)).data; let r = 0, gg = 0, b = 0, n = 0;
      for (let i = 0; i < px.length; i += 64) { r += px[i]; gg += px[i + 1]; b += px[i + 2]; n++; }
      const bg = new CanvasTexture(c); bg.colorSpace = SRGBColorSpace;
      // reflections and soft light from the same painting, wrapped around the scene
      const eq = new CanvasTexture(im); eq.mapping = EquirectangularReflectionMapping; eq.colorSpace = SRGBColorSpace;
      const env = pmrem.fromEquirectangular(eq).texture; eq.dispose();
      ground.colorSpace = SRGBColorSpace; ground.wrapS = ground.wrapT = RepeatWrapping; ground.anisotropy = 4;
      return { bg, env, ground, aspect: w / h, fog: new Color(r / n / 255, gg / n / 255, b / n / 255).multiplyScalar(0.45) };
    }));
    return lands.get(slug);
  };

  // ---- state
  let W = 1, H = 1, spot = { x: 0.6, y: 0.5, h: 0.7 };
  let yaw = -0.5, vel = 0, tilt = 0.2, tiltT = 0.2, idle = 0, dragging = false, lastX = 0, lastY = 0, hoverX = 0, hoverY = 0;
  let cur = null, curLand = null, curFx = FX.fire, towerH = 2, swap = null, bgK = 1, bgFrom = null, bgTo = null, alive = true, visible = false, raf = 0;
  const elemCol = new Color(), elemCol2 = new Color();

  const fitBg = (land, out) => { const ca = W / H; if (ca > land.aspect) out.set(1, land.aspect / ca); else out.set(ca / land.aspect, 1); };
  const frame = () => {
    // aim the camera so the tower stands in the empty part of the section (spot), whatever the screen size
    // frame from the island's tip (-1.3) to just above the tower
    // ...and the island's whole width fits the spot too (narrow phone screens)
    const d = 7.4, hUnits = Math.max((towerH + 1.75) / Math.max(0.3, spot.h), 3.4 / Math.max(0.3, spot.w || 1) * H / W); look.y = (towerH - 1.15) / 2;
    camera.fov = MathUtils.clamp(MathUtils.radToDeg(2 * Math.atan(hUnits / 2 / d)), 14, 62);
    camera.aspect = W / H; camera.position.set(0, look.y + Math.sin(tilt) * d, Math.cos(tilt) * d);
    camera.lookAt(look);
    camera.setViewOffset(W, H, W / 2 - spot.x * W, H / 2 - spot.y * H, W, H);
    camera.updateProjectionMatrix();
    if (bgTo) fitBg(bgTo, bgMat.uniforms.fitB.value); if (bgFrom) fitBg(bgFrom, bgMat.uniforms.fitA.value);
  };
  const resize = () => {
    const r = host.getBoundingClientRect(); W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    const s = hooks.spot && hooks.spot(); if (s) spot = s;
    renderer.setPixelRatio(dprFor()); renderer.setSize(W, H, false); composer.setPixelRatio(dprFor()); composer.setSize(W, H);
    bloom.setSize(Math.round(W * dprFor() / 2), Math.round(H * dprFor() / 2));
    frame(); ptMat.uniforms.px.value = bMat.uniforms.px.value = H * dprFor() / 2 / Math.tan(MathUtils.degToRad(camera.fov / 2)) * 0.012;
    if (!raf) render(0);
  };

  // ---- dragging: turn the island left and right; with a mouse, also look a little higher or lower
  canvas.addEventListener("pointerdown", (e) => { if (e.button > 0) return; dragging = true; lastX = e.clientX; lastY = e.clientY; vel = 0; canvas.setPointerCapture(e.pointerId); host.classList.add("held"); hooks.touched && hooks.touched(); });
  canvas.addEventListener("pointermove", (e) => {
    const r = host.getBoundingClientRect(); hoverX = (e.clientX - r.left) / r.width - 0.5; hoverY = (e.clientY - r.top) / r.height - 0.5;
    if (!dragging) return; const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
    const turn = dx / Math.max(260, W * 0.35) * Math.PI; yaw += turn; vel = turn * 60; idle = 0;
    if (e.pointerType === "mouse") tiltT = MathUtils.clamp(tiltT + dy * 0.004, -0.05, 0.62);
    if (!raf) render(0);
  });
  const up = (e) => { if (!dragging) return; dragging = false; host.classList.remove("held"); try { canvas.releasePointerCapture(e.pointerId); } catch (_) {} };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointerleave", () => { hoverX = hoverY = 0; });
  const nudge = (d) => { vel += d * 3.2; idle = 0; if (reduce) { yaw += d * 0.35; vel = 0; render(0); } };

  // ---- swapping towers: the old one sinks into the island, the new one grows out of it with a burst of sparks
  const show = async (item) => {
    const my = item; cur = item; hooks.busy && hooks.busy(true);
    let tower, land;
    try { [tower, land] = await Promise.all([loadTower(item.model), loadLand(item.land, item)]); }
    catch (e) { if (cur === my) { hooks.busy && hooks.busy(false); hooks.fail && hooks.fail("load"); } return; }
    if (cur !== my || !alive) return;
    hooks.busy && hooks.busy(false);
    const fx = FX[item.fx] || FX.fire; curFx = fx;
    elemCol.set(item.color); elemCol2.set(item.color2 || item.color);
    // the new land
    if (land !== curLand) {
      topMat.map = land.ground; topMat.needsUpdate = true; sideMat.map = land.ground; sideMat.needsUpdate = true;
      scene.environment = land.env; scene.fog.color.copy(land.fog);
      bgFrom = curLand || land; bgTo = land; bgMat.uniforms.a.value = bgFrom.bg; bgMat.uniforms.b.value = bgTo.bg; bgK = curLand && !reduce ? 0 : 1; curLand = land; frame();
    }
    // the tower's colours: rim, heart, particles, the island's lit edge
    rim.color.copy(elemCol2).lerp(new Color(0xffffff), 0.25); core.color.copy(elemCol); low.color.copy(elemCol2); heart.material.color.copy(elemCol);
    hemi.color.copy(elemCol).lerp(new Color(0xdde4ff), 0.7);
    lip.material.emissive.copy(elemCol); lip.material.emissiveIntensity = 0.22;
    ptMat.uniforms.c1.value.set(fx.c[0]); ptMat.uniforms.c2.value.set(fx.c[1]); ptMat.uniforms.speed.value = fx.speed; ptMat.uniforms.size.value = fx.size;
    ptMat.uniforms.mode.value = ["rise", "fall", "orbit", "float", "sink"].indexOf(fx.mode); ptMat.uniforms.soft.value = fx.soft ? 1 : 0;
    ptGeo.setDrawRange(0, Math.round(Math.min(PMAX, fx.n) * (level >= 3 ? 0.5 : 1)));
    aMat.color.set(fx.arcs || "#ffffff").multiplyScalar(4); aMat.opacity = 0;
    // scale by rank: level 1 smallest, Paragons and super towers tallest
    const want = item.size || 2;
    tower.scale.setScalar(Math.min(want / tower.userData.h, 2.4 / tower.userData.w));
    const old = holder.children.find((c) => c !== tower);
    swap = { from: old || null, to: tower, t: 0, h: want };
    if (!tower.parent) holder.add(tower); tower.userData.s = tower.scale.x;
    if (reduce || !old) { if (old) holder.remove(old); swap.t = 1; tower.scale.setScalar(tower.userData.s); tower.position.y = 0; }
    towerH = want; ptMat.uniforms.h.value = want; frame();
    if (!reduce) fireBurst(elemCol, want);
    hooks.ready && hooks.ready();
    if (!raf) render(0);
    // fetch the neighbours quietly so the next pick is instant
    (item.next || []).forEach((u) => setTimeout(() => loadTower(u).catch(() => {}), 900));
  };

  // ---- the loop
  let then = 0, slowT = 0, frames = 0, sum = 0, t = 0;
  const step = (now) => {
    raf = requestAnimationFrame(step);
    const dt = Math.min(0.05, then ? (now - then) / 1000 : 0.016); then = now; render(dt);
    // watch the frame time for a few seconds at a time; walk down the quality ladder if this machine struggles
    if (dt < 0.049 && document.visibilityState === "visible") { frames++; sum += dt; }
    if (frames >= 90) { const avg = sum / frames; frames = 0; sum = 0;
      if (avg > 1 / 38) { slowT++; if (level < 3) { level++; applyLevel(); } else if (slowT > 5 && avg > 1 / 18) { hooks.fail && hooks.fail("slow"); stop(); } } }
  };
  const applyLevel = () => {
    bloom.enabled = level < 2;
    if (level >= 3) { renderer.shadowMap.enabled = false; key.castShadow = false; ptGeo.setDrawRange(0, Math.round(Math.min(PMAX, curFx.n) * 0.5)); scene.traverse((o) => { if (o.material && o.material.needsUpdate !== undefined) o.material.needsUpdate = true; }); }
    resize();
  };
  const render = (dt) => {
    t += reduce ? 0 : dt;
    // turning: momentum after a flick, a slow turn on its own after a few seconds of rest
    if (!dragging) { idle += dt; const auto = reduce ? 0 : idle > 2.5 ? 0.22 : 0; vel += (auto - vel) * Math.min(1, dt * (idle > 2.5 ? 0.6 : 3.2)); yaw += vel * dt; }
    tilt += (tiltT - tilt) * Math.min(1, dt * 6);
    table.rotation.y = yaw;
    // the island floats: a slow rise and fall, and it leans a touch toward the mouse
    const bob = reduce ? 0 : Math.sin(t * 0.9) * 0.035;
    table.position.y = bob; table.rotation.x = reduce ? 0 : hoverY * 0.05; table.rotation.z = reduce ? 0 : -hoverX * 0.04;
    pts.position.y = bob; pts.rotation.y = yaw * 0.3;
    key.position.set(3.2 + hoverX * 2, 5.5, 4.2);
    // the heart pulses
    const pulse = 0.8 + Math.sin(t * 2.1) * 0.12 + Math.sin(t * 5.3) * 0.05;
    const hy = towerH * 0.78 + bob; core.position.set(0, hy, 0.35); heart.position.set(0, hy, 0.25);
    core.intensity = 5.5 * pulse; heart.material.opacity = 0.35 * pulse; heart.scale.setScalar(0.55 + towerH * 0.22);
    ptMat.uniforms.t.value = t;
    // swapping
    if (swap && swap.t < 1) {
      swap.t = Math.min(1, swap.t + dt / 0.9);
      const kOut = Math.min(1, swap.t / 0.3), kIn = Math.max(0, (swap.t - 0.18) / 0.82);
      if (swap.from) { const s = swap.from.userData.s * (1 - easeIn(kOut) * 0.98); swap.from.scale.setScalar(Math.max(0.0001, s)); swap.from.position.y = -easeIn(kOut) * 0.4; if (kOut >= 1 && swap.from.parent) holder.remove(swap.from); }
      const e = easeOut(kIn); swap.to.scale.setScalar(Math.max(0.0001, swap.to.userData.s * (0.6 + 0.4 * e)) * (kIn > 0 ? 1 : 0.0001)); swap.to.position.y = (1 - e) * -0.5;
      core.intensity *= 1 + (1 - e) * 2.5;
    }
    if (bgK < 1) { bgK = Math.min(1, bgK + dt / 0.8); }
    bgMat.uniforms.k.value = easeOut(bgK);
    bgMat.uniforms.shift.value.set(Math.sin(yaw) * 0.012 + hoverX * 0.01, hoverY * 0.008);
    // sparks of the burst fly out and fade
    if (burstT >= 0) { burstT += dt; const k = burstT / 0.9; if (k >= 1) { burstT = -1; burst.visible = false; } else {
      for (let i = 0; i < BMAX; i++) { bVel[i * 3 + 1] -= 3.2 * dt; for (let j = 0; j < 3; j++) bPos[i * 3 + j] += bVel[i * 3 + j] * dt * (1 - k * 0.6); }
      bGeo.attributes.position.needsUpdate = true; bMat.uniforms.a.value = 1 - k; burst.position.y = bob; burst.rotation.y = yaw; } }
    // lightning towers throw a bolt now and then
    if (curFx.arcs && !reduce) { arcNext -= dt; if (arcNext <= 0) { zap(towerH * 0.85); arcNext = 0.35 + Math.random() * 1.1; } }
    if (arcLife > 0) { arcLife -= dt; aMat.opacity = Math.max(0, arcLife / 0.22) * (0.7 + Math.random() * 0.3); } else aMat.opacity = 0;
    frame();
    composer.render(dt);
  };
  const run = () => { const on = alive && visible && document.visibilityState === "visible"; if (on && !raf) { then = 0; raf = requestAnimationFrame(step); } if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } };
  const stop = () => { alive = false; cancelAnimationFrame(raf); raf = 0; };

  const ro = new ResizeObserver(resize); ro.observe(host);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }, { threshold: 0.05 }); io.observe(host);
  document.addEventListener("visibilitychange", run);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); stop(); hooks.fail && hooks.fail("lost"); });
  resize();

  return {
    show, nudge, resize,
    dispose() { stop(); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", run); renderer.dispose(); canvas.remove(); },
  };
}
