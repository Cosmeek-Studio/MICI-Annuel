// police des écrans du plateau (latin seulement), chargée avec la scène et non avec la page
import '@fontsource/space-grotesk/latin-500.css';
import '@fontsource/space-grotesk/latin-600.css';
import '@fontsource/space-grotesk/latin-700.css';
import '@fontsource/barlow-condensed/latin-700.css'; // « #MICI CHALLENGE » des télés du décor studio
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EDITIONS, DEFAULT_EDITION } from './stage/editions.js';
import { onFrame } from './ticker.js';
import { loadAssets, loadArt, artImage, makeCanvas, paintWall, paintTeamTV, paintDeskPanel, paintDeskMonitor, paintLectern, paintStudioWall, paintStudioScreen, paintStudioDeskTV } from './stage/textures.js';

/* ---------- Géométries utilitaires ---------- */
function rrPath(p, w, h, r) {
  const x = -w / 2, y = -h / 2;
  p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  p.lineTo(x + w, y + h - r); p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  p.lineTo(x + r, y + h); p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  p.lineTo(x, y + r); p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return p;
}
function octPath(p, w, h, c) {
  const x = w / 2, y = h / 2;
  p.moveTo(-x + c, -y); p.lineTo(x - c, -y); p.lineTo(x, -y + c); p.lineTo(x, y - c);
  p.lineTo(x - c, y); p.lineTo(-x + c, y); p.lineTo(-x, y - c); p.lineTo(-x, -y + c); p.closePath();
  return p;
}
/* Anneau extrudé (coque creuse), centré sur z */
function ringGeo(outer, inner, depth, bevel = 0.012) {
  const s = outer(new THREE.Shape()); s.holes.push(inner(new THREE.Path()));
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 14 });
  g.translate(0, 0, -(depth - bevel * 2) / 2); return g;
}
/* Panneau plat avec UV 0..1 sur sa boîte englobante */
function panelGeo(path, w, h) {
  const g = new THREE.ShapeGeometry(path(new THREE.Shape()), 14), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}

/* Texture de bruit raccordable (grain de matière : rugosité, marbrure, traces) */
function noiseTex(size, lo, hi, freq, seed, streaks = 0) {
  const c = makeCanvas(size, size), x = c.getContext('2d'), img = x.createImageData(size, size);
  const h = (i, j, p) => { let n = ((i % p + p) % p) * 374761393 + ((j % p + p) % p) * 668265263 + seed * 1442695; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const vn = (u, v, p) => { const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, sa = a * a * (3 - 2 * a), sb = b * b * (3 - 2 * b); return (h(i, j, p) * (1 - sa) + h(i + 1, j, p) * sa) * (1 - sb) + (h(i, j + 1, p) * (1 - sa) + h(i + 1, j + 1, p) * sa) * sb; };
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / size;
    let n = vn(u * freq, v * freq, freq) * 0.5 + vn(u * freq * 2, v * freq * 2, freq * 2) * 0.27 + vn(u * freq * 4, v * freq * 4, freq * 4) * 0.15 + vn(u * freq * 16, v * freq * 16, freq * 16) * 0.08;
    const g = Math.round((lo + (hi - lo) * n) * 255), k = (j * size + i) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = g; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  if (streaks) { // traces de roulettes / frottements
    x.lineCap = 'round';
    for (let i = 0; i < streaks; i++) {
      const r = (k) => h(i, k, 9999);
      x.strokeStyle = `rgba(${r(1) > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + r(2) * 0.05})`; x.lineWidth = 1 + r(3) * 3;
      x.beginPath(); const sx = r(4) * size, sy = r(5) * size; x.moveTo(sx, sy);
      x.quadraticCurveTo(sx + (r(6) - 0.5) * size * 0.5, sy + (r(7) - 0.5) * size * 0.5, sx + (r(8) - 0.5) * size * 0.7, sy + (r(9) - 0.5) * size * 0.7); x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/* Poutre de truss carrée (4 membrures + diagonales), le long de l'axe y, base en 0 */
function trussGeo(len, s = 0.29, r = 0.02) {
  const parts = [], up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4();
  const tube = (a, b, rr) => {
    const d = new THREE.Vector3().subVectors(b, a), l = d.length(), g = new THREE.CylinderGeometry(rr, rr, l, 6, 1, true);
    q.setFromUnitVectors(up, d.normalize()); m.compose(a.clone().lerp(b, 0.5), q, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m); parts.push(g);
  };
  const h = s / 2, C = [[-h, -h], [h, -h], [h, h], [-h, h]], n = Math.max(1, Math.round(len / s)), st = len / n;
  for (const [x, z] of C) tube(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, len, z), r);
  for (let i = 0; i < n; i++) for (let f = 0; f < 4; f++) {
    const [ax, az] = C[f], [bx, bz] = C[(f + 1) % 4], flip = (i + f) % 2;
    tube(new THREE.Vector3(flip ? bx : ax, i * st, flip ? bz : az), new THREE.Vector3(flip ? ax : bx, (i + 1) * st, flip ? az : bz), r * 0.6);
  }
  for (const y of [0, len]) for (let f = 0; f < 4; f++) { const [ax, az] = C[f], [bx, bz] = C[(f + 1) % 4]; tube(new THREE.Vector3(ax, y, az), new THREE.Vector3(bx, y, bz), r * 0.6); }
  return mergeGeometries(parts);
}
/* Rideau de scène : plan plissé */
function curtainGeo(w, h) {
  const g = new THREE.PlaneGeometry(w, h, Math.round(w * 22), 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 7.3) * 0.07 + Math.sin(x * 17.1 + 1.3) * 0.03 + Math.sin(x * 2.1) * 0.05); }
  g.computeVertexNormals(); return g;
}

export function createStage(canvas, { edition: startEdition, onReady, onHotspots, onHover } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // plateau statique : les ombres ne sont recalculées qu'au changement de décor
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  RectAreaLightUniformsLib.init();
  // version allégée (sans reflets plans ni occlusion ambiante) sur mobile / tactile
  const lite = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  // petits détails (roulettes, câbles, gril, accessoires…) : vus par la caméra mais exclus du reflet du sol,
  // qui est trop flou pour les montrer (la caméra du reflet ne voit que le calque 0)
  const DETAIL = 2;
  const detail = (o) => { o.traverse((m) => m.layers.set(DETAIL)); return o; };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#030304');
  const pmrem = new THREE.PMREMGenerator(renderer);
  // l'environnement de départ sert à capturer le plateau, qui devient ensuite sa propre source de reflets
  const baseEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = baseEnv; scene.environmentIntensity = 0.3;
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  const cubeCam = new THREE.CubeCamera(0.1, 60, cubeRT); cubeCam.position.set(0, 1.3, 1.2); cubeCam.layers.enable(1); cubeCam.layers.enable(DETAIL);
  // boîte à lumière du gril, visible uniquement dans les reflets (calque 1)
  const softbox = new THREE.Mesh(new THREE.PlaneGeometry(13, 11), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 0.8, 0.85) }));
  softbox.rotation.x = Math.PI / 2; softbox.position.set(0, 6.5, 1.5); softbox.layers.set(1); scene.add(softbox);
  let bakedEnv = null, mirror = null;
  function bakeEnv() {
    scene.environment = baseEnv; scene.environmentIntensity = 0.3; if (mirror) mirror.visible = false;
    cubeCam.update(renderer, scene); if (mirror) mirror.visible = true;
    const rtEnv = pmrem.fromCubemap(cubeRT.texture); bakedEnv?.dispose(); bakedEnv = rtEnv;
    scene.environment = rtEnv.texture; scene.environmentIntensity = 1;
  }

  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 80); camera.layers.enable(DETAIL);
  const HOME = { pos: new THREE.Vector3(0, 2.2, 8.3), target: new THREE.Vector3(0, 1.2, -2.4) };
  const cam = { pos: HOME.pos.clone(), target: HOME.target.clone() };

  /* ---------- Matériaux ---------- */
  const M = {
    shell: new THREE.MeshPhysicalMaterial({ color: '#efeeeb', roughness: 1, clearcoat: 0.35, clearcoatRoughness: 0.22 }),
    floor: new THREE.MeshStandardMaterial({ color: '#cbc6bd', roughness: 1, metalness: 0.0, envMapIntensity: lite ? 0.9 : 0.35 }),
    curtain: new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.95, envMapIntensity: 0.05, side: THREE.DoubleSide }),
    rubber: new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 0.7 }),
    seam: new THREE.MeshStandardMaterial({ color: '#8f8f8c', roughness: 0.8 }),
    black: new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.45, metalness: 0.2 }),
    bezel: new THREE.MeshStandardMaterial({ color: '#070708', roughness: 0.3, metalness: 0.5 }),
    grey: new THREE.MeshStandardMaterial({ color: '#8d9198', roughness: 0.7 }),
    greyDark: new THREE.MeshStandardMaterial({ color: '#3a3c42', roughness: 0.8 }),
    metal: new THREE.MeshStandardMaterial({ color: '#9a9da3', roughness: 0.35, metalness: 0.9 }),
    ptz: new THREE.MeshPhysicalMaterial({ color: '#e9e9e6', roughness: 0.3, clearcoat: 0.4 }),
    paper: new THREE.MeshStandardMaterial({ color: '#f4f4f1', roughness: 0.9 }),
    ledWhite: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.75, 1.8) }),
    frameFill: new THREE.MeshStandardMaterial({ color: '#2b2c31', roughness: 0.5, transparent: true, opacity: 0.82 }),
  };
  // LEDs teintées par l'édition : A = côté gauche, B = accent côté droit
  // profilé acrylique rétro-éclairé : [face diffusante, chant plus saturé]
  const acrylic = () => new THREE.MeshPhysicalMaterial({ color: '#cfd6de', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15, emissive: '#ffffff' });
  const led = { L: [acrylic(), acrylic()], R: [acrylic(), acrylic()], RT: [acrylic(), acrylic()], coolL: [acrylic(), acrylic()], coolR: [acrylic(), acrylic()] };
  // grain de matière
  const grain = { shell: noiseTex(256, 0.26, 0.4, 6, 3), floorR: noiseTex(512, 0.2, 0.46, 5, 11, 40), floorC: noiseTex(512, 0.9, 1, 4, 17, 26) };
  grain.shell.repeat.set(3, 3); M.shell.roughnessMap = grain.shell;
  for (const t of [grain.floorR, grain.floorC]) { t.repeat.set(7, 6); t.anisotropy = maxAniso; }
  grain.floorC.colorSpace = THREE.SRGBColorSpace; M.floor.roughnessMap = grain.floorR; M.floor.map = grain.floorC;

  const world = new THREE.Group(); scene.add(world);
  const shadow = (m, cast = true, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; return m; };
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };

  /* ---------- Lumières ---------- */
  const hemi = new THREE.HemisphereLight('#ffffff', '#6f6c74', 0.16); scene.add(hemi);
  const rectLights = [];
  const key = new THREE.DirectionalLight('#fff4e8', 0.95);
  key.position.set(1.5, 9, 6); key.target.position.set(0, 0, -1); scene.add(key, key.target);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -6, near: 1, far: 24 });
  const glow = {
    A1: new THREE.PointLight('#4fb9ea', 16, 10, 2), A2: new THREE.PointLight('#4fb9ea', 12, 9, 2),
    B1: new THREE.PointLight('#f4573b', 10, 8, 2), wall: new THREE.PointLight('#ffffff', 4, 9, 2),
  };
  glow.A1.position.set(-5.4, 1.1, 0.6); glow.A2.position.set(5.4, 1.1, 0.8); glow.B1.position.set(4.2, 1.5, -1.9); glow.wall.position.set(0, 2.2, -3.2);
  scene.add(...Object.values(glow));

  /* ---------- Sol, rideaux ---------- */
  const floor = shadow(mesh(new THREE.PlaneGeometry(26, 22), M.floor, 0, 0, 1), false); floor.rotation.x = -Math.PI / 2; world.add(detail(floor));
  world.add(mesh(curtainGeo(26, 9), M.curtain, 0, 4.5, -5.75));
  for (const sd of [-1, 1]) { const w = mesh(curtainGeo(22, 9), M.curtain, sd * 8.2, 4.5, 1); w.rotation.y = -sd * Math.PI / 2; world.add(w); }
  // reflet plan flouté du plateau dans le sol : discret, surtout visible en vue rasante
  if (!lite) {
    mirror = new Reflector(new THREE.PlaneGeometry(26, 22), {
      // lu flouté (niveaux de mipmap 2 à 4) : une définition plus haute ne se voit pas
      textureWidth: 512, textureHeight: 256, multisample: 0, clipBias: 0.003,
      shader: {
        uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tNoise: { value: grain.floorR } },
        vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
          void main() { vUv = textureMatrix * vec4(position, 1.0); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D tNoise; varying vec4 vUv; varying vec3 vW;
          void main() {
            vec3 V = normalize(cameraPosition - vW);
            float n = texture2D(tNoise, vW.xz * 0.27).r;
            float fres = 0.02 + 0.98 * pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
            vec4 uv = vUv; uv.xy += (n - 0.33) * 0.02 * uv.w;
            vec3 r = textureProj(tDiffuse, uv, 3.0 + n * 2.0).rgb * 0.5 + textureProj(tDiffuse, uv, 4.5).rgb * 0.5;
            gl_FragColor = vec4(r, clamp(fres * (1.1 - n * 0.9), 0.0, 0.26));
          }`,
      },
    });
    const mrt = mirror.getRenderTarget(); mrt.texture.generateMipmaps = true; mrt.texture.minFilter = THREE.LinearMipmapLinearFilter;
    mirror.material.transparent = true; mirror.material.depthWrite = false;
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, 0.002, 1); mirror.renderOrder = 1; world.add(mirror);
  }
  // ombres de contact (occlusion douce sous les éléments posés au sol)
  const blobTex = (() => {
    const c = makeCanvas(256, 256), x = c.getContext('2d');
    x.filter = 'blur(26px)'; x.fillStyle = '#000'; x.beginPath(); x.roundRect(62, 62, 132, 132, 30); x.fill();
    return new THREE.CanvasTexture(c);
  })();
  const contact = (w, d, x, z, ry = 0, o = 0.6) => {
    const m = mesh(new THREE.PlaneGeometry(w * 1.94 + 0.25, d * 1.94 + 0.7), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: o, depthWrite: false, color: '#000' }), x, 0.004, z);
    m.rotation.set(-Math.PI / 2, 0, ry); m.renderOrder = 2; world.add(detail(m)); return m;
  };
  // câbles au sol
  const cable = (pts, r = 0.011) => world.add(detail(shadow(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, r, z))), 48, r, 6), M.rubber))));
  cable([[-2.3, 0.2], [-3.4, -0.4], [-4.6, 0.1], [-5.6, -0.6], [-7.6, -0.9]]);
  cable([[3.0, 1.2], [3.6, 0.2], [4.9, 0.3], [5.7, -0.7], [7.6, -1.1]]);
  cable([[3.2, 1.25], [3.9, 0.5], [4.7, 0.9], [6.2, 0.2], [7.6, 0.3]], 0.008);
  cable([[0.3, -2.5], [0.9, -3.1], [0.5, -3.6], [1.2, -3.95]], 0.009);
  // gril technique : tubes et projecteurs éteints
  const pipes = [];
  for (const z of [-2.6, 0.6, 3.6]) { const p = mesh(new THREE.CylinderGeometry(0.025, 0.025, 16, 8), M.black, 0, 4.75, z); p.rotation.z = Math.PI / 2; world.add(detail(p)); pipes.push(p); }
  for (const x of [-5, -1.7, 1.7, 5]) { const p = mesh(new THREE.CylinderGeometry(0.025, 0.025, 10, 8), M.black, x, 4.8, 0.5); p.rotation.x = Math.PI / 2; world.add(detail(p)); pipes.push(p); }
  const spotLens = []; // optiques des projecteurs : allumées dans le décor « studio »
  for (const [x, z, ry] of [[-4.2, -2.6, 0.5], [-1.2, -2.6, 0.1], [1.4, -2.6, -0.1], [4.3, -2.6, -0.5], [-2.8, 0.6, 0.3], [2.6, 0.6, -0.3]]) {
    const g = new THREE.Group(); g.position.set(x, 4.5, z); g.rotation.set(0.9, ry, 0);
    g.add(mesh(new THREE.BoxGeometry(0.22, 0.26, 0.3), M.black), mesh(new THREE.BoxGeometry(0.3, 0.02, 0.02), M.black, 0, 0.16, 0));
    const lens = mesh(new THREE.CircleGeometry(0.08, 20), new THREE.MeshStandardMaterial({ color: '#20232a', roughness: 0.1, metalness: 0.8, emissive: '#000' }), 0, 0, 0.151); g.add(lens); spotLens.push(lens.material);
    world.add(detail(g));
  }

  /* ---------- Textures d'écran ---------- */
  const mkTex = (w, h) => { const c = makeCanvas(w, h), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return { c, t }; };
  const T = {
    wall: mkTex(2048, 1152), tvA: mkTex(1024, 576), tvB: mkTex(1024, 576),
    deskA: mkTex(2048, 600), deskB: mkTex(2048, 600), monitor: mkTex(1024, 576), lectern: mkTex(1536, 1024),
  };
  const glass = (tex, rough = 0.18) => new THREE.MeshPhysicalMaterial({ color: '#000', roughness: rough, metalness: 0, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.05 });

  /* ---------- Éléments interactifs ---------- */
  const pickables = [], actionMats = {}; // action -> matériaux à éclaircir au survol
  // grp : écran piloté par la transition d'édition (allumage / extinction) ; base : intensité nominale
  const register = (action, m, mat, grp = null, base = 1) => { m.userData.action = action; pickables.push(m); if (mat) (actionMats[action] ||= []).push({ mat, grp, base }); };
  // décors propres à une édition : 'classic' (pupitres à moniteur, 2026), 'printed' (façades imprimées, 2025)
  // ou 'studio' (2022 à 2024 : pupitres ouverts à télé en façade, grands écrans derrière les équipes, truss)
  // only('a b', …objets) : objets affichés uniquement dans ces décors ; le reste est commun à tous
  const setObjs = [], NEW = 'classic printed';
  const only = (names, ...objs) => { for (const o of objs) { o.userData.sets = names.split(' '); setObjs.push(o); } return objs[0]; };

  /* ---------- Mur LED + estrade ---------- */
  const WALL = { w: 5.9, h: 3.32, y: 2.0, z: -4.75 };
  {
    const mat = new THREE.MeshBasicMaterial({ map: T.wall.t });
    const face = mesh(new THREE.PlaneGeometry(WALL.w, WALL.h), mat, 0, WALL.y, WALL.z); world.add(face); register('teaser', face, mat, 'wall');
    world.add(mesh(new THREE.BoxGeometry(WALL.w + 0.12, WALL.h + 0.12, 0.2), M.black, 0, WALL.y, WALL.z - 0.11));
    const wl = new THREE.RectAreaLight('#b9c6ff', 1.6, WALL.w, WALL.h); wl.position.set(0, WALL.y, WALL.z + 0.05); wl.rotation.y = Math.PI; world.add(wl); rectLights.push(wl);
    world.add(only(NEW, shadow(mesh(new THREE.BoxGeometry(7.4, 0.32, 1.3), M.shell, 0, 0.16, WALL.z - 0.1))));
    world.add(only(NEW, shadow(mesh(new THREE.BoxGeometry(7.9, 0.16, 1.7), M.shell, 0, 0.08, WALL.z))));
    // studio : mur posé sur un socle noir
    world.add(only('studio', shadow(mesh(new THREE.BoxGeometry(WALL.w + 0.3, 0.34, 0.9), M.black, 0, 0.17, WALL.z - 0.05))));
  }

  /* ---------- Rampes LED au plafond ---------- */
  const bar = (len, x, y, z, ry = 0, rz = 0) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(0, ry, rz);
    g.add(mesh(new THREE.BoxGeometry(len, 0.07, 0.16), M.ledWhite), mesh(new THREE.BoxGeometry(len + 0.04, 0.1, 0.2), M.black, 0, 0.085, 0));
    const l = new THREE.RectAreaLight('#f4f7ff', 11, len, 0.3); l.rotation.x = -Math.PI / 2; l.position.y = -0.04; g.add(l); rectLights.push(l);
    for (const dx of [-len * 0.35, len * 0.35]) g.add(detail(mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.2, 4), M.black, dx, 0.7, 0)));
    world.add(only(NEW, g));
  };
  bar(6.0, 0, 4.0, -4.1);
  for (const s of [-1, 1]) bar(5.2, s * 3.25, 4.0, -0.9, s * (Math.PI / 2 - 0.1), 0);

  /* ---------- Doubles cadres lumineux suspendus ---------- */
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 4.0, 2.7, -3.7); g.rotation.y = -s * 0.12;
    const W = 1.12, H = 0.66, R = 0.17, t = 0.075;
    const geo = ringGeo((p) => rrPath(p, W, H, R), (p) => rrPath(p, W - 2 * t, H - 2 * t, R - t * 0.7), 0.09, 0.008);
    const fill = panelGeo((p) => rrPath(p, W - 2 * t, H - 2 * t, R - t * 0.7), W, H);
    [[-s * 0.2, -0.2, 0.06], [s * 0.2, 0.2, -0.06]].forEach(([x, y, z]) => {
      g.add(mesh(geo, M.ledWhite, x, y, z), mesh(fill, M.frameFill, x, y, z));
      for (const dx of [-0.35, 0.35]) g.add(detail(mesh(new THREE.CylinderGeometry(0.004, 0.004, 3, 4), M.black, x + dx, y + H / 2 + 1.5, z)));
    });
    world.add(only(NEW, g));
  }

  /* ---------- Portiques LED latéraux ---------- */
  function portal(w, h, mat, { r = 0.24, t = 0.1, d = 0.24, fill = M.grey } = {}) {
    const g = new THREE.Group();
    const inner = (p) => rrPath(p, w - 2 * t, h - 2 * t, Math.max(0.04, r - t * 0.7));
    const ring = mesh(ringGeo((p) => rrPath(p, w, h, r), inner, d, 0.02), mat, 0, h / 2, 0);
    const pan = shadow(mesh(panelGeo(inner, w, h), fill, 0, h / 2, -0.02)); pan.material.side = THREE.DoubleSide;
    g.add(ring, pan); return g;
  }
  const place = (o, x, z, ry, y = 0) => { o.position.set(x, y, z); o.rotation.y = ry; world.add(o); return o; };
  // gauche
  only(NEW, place(portal(3.3, 1.55, led.L), -5.75, 1.9, 1.15));
  only(NEW, place(portal(0.95, 2.5, led.L, { r: 0.2 }), -4.55, -1.35, 0.55));
  only(NEW, place(portal(2.25, 1.45, led.coolL, { r: 0.22 }), -3.45, -2.85, 0.2));
  // droite (le portique vertical prend la couleur de l'équipe B)
  only(NEW, place(portal(3.3, 1.55, led.R), 5.75, 1.9, -1.15));
  only(NEW, place(portal(0.95, 2.5, led.RT, { r: 0.2 }), 4.55, -1.35, -0.55));
  only(NEW, place(portal(2.25, 1.45, led.coolR, { r: 0.22 }), 3.45, -2.85, -0.2));

  /* ---------- Caméras PTZ sur colonne ---------- */
  function ptz() {
    const g = new THREE.Group();
    g.add(shadow(mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.07, 24), M.ptz, 0, 0.035, 0)));
    g.add(shadow(mesh(new THREE.BoxGeometry(0.05, 0.16, 0.14), M.ptz, 0.09, 0.14, 0)), shadow(mesh(new THREE.BoxGeometry(0.05, 0.16, 0.14), M.ptz, -0.09, 0.14, 0)));
    const head = shadow(mesh(new THREE.SphereGeometry(0.085, 24, 16), M.ptz, 0, 0.17, 0)); head.scale.set(0.85, 1, 1.15); g.add(head);
    const lens = mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.06, 20), M.bezel, 0, 0.17, 0.09); lens.rotation.x = Math.PI / 2; g.add(lens);
    return g;
  }
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 3.05, 0, -3.55); g.rotation.y = -s * 0.25;
    g.add(shadow(mesh(new THREE.BoxGeometry(0.85, 1.62, 0.5), M.grey, 0, 0.81, 0)));
    for (const dx of [-0.2, 0.2]) { const c = ptz(); c.position.set(dx, 1.62, 0.02); c.rotation.y = -s * 0.2; g.add(detail(c)); }
    world.add(only(NEW, g));
  }

  /* ---------- Pupitres d'équipe ---------- */
  function teamDesk(side) {
    const g = new THREE.Group(), L = 3.5, H = 1.02, D = 0.74, R = 0.3, t = 0.075, cy = 0.1 + H / 2;
    const inner = (p) => rrPath(p, L - 2 * t, H - 2 * t, R - t * 0.6);
    g.add(shadow(mesh(ringGeo((p) => rrPath(p, L, H, R), inner, D), M.shell, 0, cy, 0)));
    const panelMat = new THREE.MeshStandardMaterial({ map: T['desk' + side].t, roughness: 0.55, envMapIntensity: 0.5 });
    const panel = mesh(panelGeo(inner, L - 2 * t, H - 2 * t), panelMat, 0, cy, D / 2 - 0.11); g.add(panel);
    const backP = mesh(panelGeo(inner, L - 2 * t, H - 2 * t), M.greyDark, 0, cy, -D / 2 + 0.06); backP.rotation.y = Math.PI; g.add(backP);
    // moniteur encastré
    const mw = 1.42, mh = 0.8, mz = D / 2 - 0.11;
    g.add(mesh(new THREE.BoxGeometry(mw + 0.05, mh + 0.05, 0.05), M.bezel, 0, cy, mz + 0.026));
    const monMat = glass(T.monitor.t), mon = mesh(new THREE.PlaneGeometry(mw, mh), monMat, 0, cy, mz + 0.053); g.add(mon);
    // roulettes
    for (const x of [-1.35, -0.45, 0.45, 1.35]) for (const z of [-0.22, 0.22]) {
      const w = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 14), M.black, x, 0.045, z); w.rotation.x = Math.PI / 2; g.add(detail(w));
      g.add(detail(mesh(new THREE.BoxGeometry(0.05, 0.03, 0.05), M.metal, x, 0.1, z)));
    }
    // joints d'assemblage de la coque
    for (const x of [0, -L / 2 + R, L / 2 - R]) {
      g.add(...[mesh(new THREE.BoxGeometry(0.005, 0.003, D - 0.02), M.seam, x, 0.1 + H + 0.0005, 0), mesh(new THREE.BoxGeometry(0.005, t, 0.003), M.seam, x, 0.1 + H - t / 2, D / 2), mesh(new THREE.BoxGeometry(0.005, t, 0.003), M.seam, x, 0.1 + t / 2, D / 2)].map(detail));
    }
    // sur le plateau : feuille, stylo, télécommande
    const top = 0.1 + H;
    g.add(detail(mesh(new THREE.BoxGeometry(0.3, 0.004, 0.21), M.paper, 0.15, top + 0.003, 0.02)));
    g.add(detail(mesh(new THREE.BoxGeometry(0.16, 0.022, 0.045), M.black, -0.12, top + 0.012, 0.05)));
    register('team' + side, panel, panelMat); register('team' + side, mon, monMat, 'desk' + side);
    g.traverse((o) => { if (o.isMesh && !o.userData.action) register('team' + side, o); });
    return g;
  }
  const deskA = place(teamDesk('A'), -2.85, 0.9, 1.05), deskB = place(teamDesk('B'), 2.85, 0.9, -1.05);
  only('classic', deskA, deskB, contact(3.5, 0.74, -2.85, 0.9, 1.05, 0.75), contact(3.5, 0.74, 2.85, 0.9, -1.05, 0.75), contact(1.86, 0.56, 0, -2.35, 0, 0.7));
  only(NEW, contact(7.9, 1.7, 0, -4.75, 0, 0.5)); only('studio', contact(WALL.w + 0.3, 0.9, 0, WALL.z - 0.05, 0, 0.55));
  for (const sd of [-1, 1]) {
    only(NEW, contact(0.95, 0.62, sd * 4.15, 0.5, sd * -0.8, 0.55), contact(0.85, 0.5, sd * 3.05, -3.55, 0, 0.6));
    only(NEW, contact(3.3, 0.24, sd * 5.75, 1.9, sd * -1.15, 0.6), contact(0.95, 0.24, sd * 4.55, -1.35, sd * -0.55, 0.6), contact(2.25, 0.24, sd * 3.45, -2.85, sd * -0.2, 0.6));
  }

  /* ---------- Écrans d'équipe sur pied ---------- */
  function teamTV(side) {
    const g = new THREE.Group(), w = 1.75, h = w * 9 / 16, y = 2.0;
    g.add(shadow(mesh(new THREE.BoxGeometry(0.95, 0.04, 0.62), M.black, 0, 0.02, -0.1)));
    g.add(shadow(mesh(new THREE.BoxGeometry(0.16, y, 0.09), M.grey, 0, y / 2, -0.12)));
    g.add(shadow(mesh(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.06), M.bezel, 0, y, 0)));
    const mat = glass(T['tv' + side].t, 0.32), face = mesh(new THREE.PlaneGeometry(w, h), mat, 0, y, 0.031); g.add(face);
    register('team' + side, face, mat, 'tv' + side);
    return g;
  }
  const tvA = only(NEW, place(teamTV('A'), -4.15, 0.55, 0.8)), tvB = only(NEW, place(teamTV('B'), 4.15, 0.55, -0.8));

  /* ---------- Pupitre central ---------- */
  const lectern = new THREE.Group();
  {
    const W = 1.86, H = 1.26, C = 0.3, t = 0.07, D = 0.56, cy = 0.16 + H / 2;
    const inner = (p) => octPath(p, W - 2 * t, H - 2 * t, C - t * 0.42);
    lectern.add(shadow(mesh(ringGeo((p) => octPath(p, W, H, C), inner, D), M.shell, 0, cy, 0)));
    const mat = glass(T.lectern.t, 0.3), face = mesh(panelGeo(inner, W - 2 * t, H - 2 * t), mat, 0, cy, D / 2 - 0.05); lectern.add(face);
    const bk = mesh(panelGeo(inner, W - 2 * t, H - 2 * t), M.greyDark, 0, cy, -D / 2 + 0.05); bk.rotation.y = Math.PI; lectern.add(bk);
    for (const x of [-0.5, 0.5]) lectern.add(shadow(mesh(new THREE.BoxGeometry(0.07, 0.18, D * 0.9), M.shell, x, 0.09, 0)));
    lectern.add(detail(mesh(new THREE.BoxGeometry(0.16, 0.022, 0.045), M.black, 0.05, 0.16 + H + 0.012, 0.05)));
    // deskC : action du pupitre central, résolue par centre (résumé, ou équipe centrale)
    register('deskC', face, mat, 'lectern');
    lectern.traverse((o) => { if (o.isMesh && !o.userData.action) register('deskC', o); });
    only('classic', place(lectern, 0, -2.35, 0));
  }

  /* ---------- Décor « façades imprimées » (édition 2025) ---------- */
  const artTex = {};
  const art = (k) => artTex[k] ||= Object.assign(new THREE.Texture(), { colorSpace: THREE.SRGBColorSpace, anisotropy: maxAniso });
  function printedDesk(key, action, L, H, plinthW, withMonitor = false) {
    const g = new THREE.Group(), D = 0.7, R = 0.15, t = 0.036, base = 0.12, cy = base + H / 2;
    const inner = (p) => rrPath(p, L - 2 * t, H - 2 * t, R - t * 0.7);
    g.add(shadow(mesh(ringGeo((p) => rrPath(p, L, H, R), inner, D), M.shell, 0, cy, 0)));
    const mat = new THREE.MeshStandardMaterial({ map: art(key), emissive: '#ffffff', emissiveMap: art(key), emissiveIntensity: 0.45, roughness: 0.42, envMapIntensity: 0.7 });
    const face = mesh(panelGeo(inner, L - 2 * t, H - 2 * t), mat, 0, cy, D / 2 - 0.022); g.add(face);
    const bk = mesh(panelGeo(inner, L - 2 * t, H - 2 * t), M.greyDark, 0, cy, -D / 2 + 0.05); bk.rotation.y = Math.PI; g.add(bk);
    g.add(shadow(mesh(new THREE.BoxGeometry(plinthW, base, D * 0.8), M.shell, 0, base / 2, 0)));
    g.add(detail(mesh(new THREE.BoxGeometry(0.005, 0.003, D - 0.02), M.seam, 0, base + H + 0.0005, 0)));
    g.add(detail(mesh(new THREE.BoxGeometry(0.3, 0.004, 0.21), M.paper, 0.15, base + H + 0.003, 0.02)), detail(mesh(new THREE.BoxGeometry(0.16, 0.022, 0.045), M.black, -0.12, base + H + 0.012, 0.05)));
    register(action, face, mat, key, 0.45);
    if (withMonitor) { // télé encastrée au centre de la façade
      const mw = 1.42, mh = 0.8, mz = D / 2 - 0.022;
      g.add(mesh(new THREE.BoxGeometry(mw + 0.05, mh + 0.05, 0.05), M.bezel, 0, cy, mz + 0.026));
      const monMat = glass(T.monitor.t), mon = mesh(new THREE.PlaneGeometry(mw, mh), monMat, 0, cy, mz + 0.053); g.add(mon);
      register(action, mon, monMat, key);
    }
    g.traverse((o) => { if (o.isMesh && !o.userData.action) register(action, o); });
    return g;
  }
  only('printed',
    place(printedDesk('deskA', 'teamA', 2.8, 1.01, 2.6, true), -2.85, 0.9, 1.05), place(printedDesk('deskB', 'teamB', 2.8, 1.01, 2.6, true), 2.85, 0.9, -1.05),
    place(printedDesk('lectern', 'deskC', 1.44, 1.01, 1.1), 0, -2.35, 0),
    contact(2.8, 0.7, -2.85, 0.9, 1.05, 0.75), contact(2.8, 0.7, 2.85, 0.9, -1.05, 0.75), contact(1.44, 0.7, 0, -2.35, 0, 0.7),
  );

  /* ---------- Décor « studio » (éditions 2022 à 2024) ---------- */
  // pupitres gris ouverts (pieds latéraux, télé en façade, liserés LED), grands écrans derrière chaque équipe,
  // tours de truss à lampe cuivrée, tubes LED sur pied, gril en truss aux projecteurs allumés, sol noir
  only(NEW, ...pipes);
  // une télé par pupitre : visuel propre (art.deskTVA/B/C), sinon visuel commun (art.deskTV), sinon dessiné
  for (const s of 'ABC') T['deskTV' + s] = mkTex(1024, 576);
  Object.assign(M, {
    desk: new THREE.MeshPhysicalMaterial({ color: '#b3b5bb', roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
    truss: new THREE.MeshStandardMaterial({ color: '#d2d4da', roughness: 0.3, metalness: 0.85 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#c8cacf', roughness: 0.18, metalness: 1 }),
    seat: new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.6 }),
  });
  Object.assign(led, { SA: [acrylic(), acrylic()], SB: [acrylic(), acrylic()], SC: [acrylic(), acrylic()] });
  const stool = (x, z) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    g.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.02, 24), M.chrome, 0, 0.01, 0), mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.74, 10), M.chrome, 0, 0.38, 0));
    const ring = mesh(new THREE.TorusGeometry(0.17, 0.01, 6, 28), M.chrome, 0, 0.3, 0); ring.rotation.x = Math.PI / 2; g.add(ring);
    g.add(shadow(mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.07, 24), M.seat, 0, 0.78, 0)));
    return detail(g);
  };
  /* Pupitre ouvert : socle lumineux, deux pieds pleins, plateau à chant LED, télé en façade */
  function studioDesk(L, ledPair, action, grp, side, { hex = false } = {}) {
    const g = new THREE.Group(), H = 1.06, D = 0.62, legT = 0.09, topT = 0.06, plH = 0.05, tvW = 1.22, tvH = tvW * 9 / 16;
    // socle au sol, liseré LED sur son pourtour
    const PW = L + 0.3, PD = D + (hex ? 0.75 : 0.32), pz = hex ? 0.2 : 0.04;
    const outline = hex ? (p) => octPath(p, PW, PD, 0.34) : (p) => rrPath(p, PW, PD, 0.05);
    const plinth = new THREE.ExtrudeGeometry(outline(new THREE.Shape()), { depth: plH, bevelEnabled: false }); plinth.rotateX(-Math.PI / 2);
    g.add(shadow(mesh(plinth, M.black, 0, 0, pz)));
    const edge = mesh(ringGeo(outline, hex ? (p) => octPath(p, PW - 0.05, PD - 0.05, 0.32) : (p) => rrPath(p, PW - 0.05, PD - 0.05, 0.03), 0.022, 0.004), ledPair, 0, plH + 0.006, pz);
    edge.rotation.x = -Math.PI / 2; g.add(edge);
    // pieds, traverses, plateau
    for (const sx of [-1, 1]) g.add(shadow(mesh(new THREE.BoxGeometry(legT, H - plH - topT, D * 0.86), M.desk, sx * (L / 2 - legT / 2), plH + (H - plH - topT) / 2, -0.01)));
    g.add(shadow(mesh(new THREE.BoxGeometry(L - 2 * legT, 0.09, 0.05), M.desk, 0, H - topT - 0.045, D / 2 - 0.06)));
    g.add(shadow(mesh(new THREE.BoxGeometry(L - 2 * legT, 0.06, 0.05), M.desk, 0, plH + 0.12, D / 2 - 0.06)));
    g.add(shadow(mesh(new THREE.BoxGeometry(L, topT, D), M.desk, 0, H - topT / 2, 0)));
    // chant lumineux : un pavé a six faces (+x, -x, +y, -y, +z, -z) ; la façade (+z) prend le matériau de face, le reste celui des côtés
    const [ledFace, ledSide] = ledPair;
    g.add(mesh(new THREE.BoxGeometry(L - 0.02, topT * 0.8, 0.012), [ledSide, ledSide, ledSide, ledSide, ledFace, ledSide], 0, H - topT / 2, D / 2 + 0.006));
    // télé en façade, sans visuel autour : on voit le dessous du pupitre
    const ty = plH + 0.2 + tvH / 2, tz = D / 2 - 0.08;
    g.add(mesh(new THREE.BoxGeometry(tvW + 0.035, tvH + 0.035, 0.05), M.bezel, 0, ty, tz));
    g.add(mesh(new THREE.BoxGeometry(0.06, ty - plH, 0.04), M.black, 0, plH + (ty - plH) / 2, tz - 0.05));
    const monMat = glass(T['deskTV' + side].t), mon = mesh(new THREE.PlaneGeometry(tvW, tvH), monMat, 0, ty, tz + 0.026); g.add(mon);
    // sur le plateau : feuilles, tablette
    g.add(detail(mesh(new THREE.BoxGeometry(0.3, 0.004, 0.21), M.paper, L * 0.18, H + 0.003, 0.05)), detail(mesh(new THREE.BoxGeometry(0.24, 0.008, 0.17), M.bezel, -L * 0.2, H + 0.005, 0.04)));
    // tabourets hauts derrière le pupitre
    for (const k of [-1, 0, 1]) g.add(stool(k * L * 0.3, -D / 2 - 0.28));
    register(action, mon, monMat, grp);
    g.traverse((o) => { if (o.isMesh && !o.userData.action) register(action, o); });
    return g;
  }
  /* Grand écran sur pied, derrière l'équipe */
  function studioScreen(side) {
    const g = new THREE.Group(), w = 2.4, h = w * 9 / 16, y = 2.05;
    for (const sx of [-1, 1]) {
      g.add(shadow(mesh(new THREE.BoxGeometry(0.06, y + h / 2 - 0.1, 0.06), M.black, sx * 0.8, (y + h / 2 - 0.1) / 2, -0.09)));
      g.add(shadow(mesh(new THREE.BoxGeometry(0.1, 0.04, 0.7), M.black, sx * 0.8, 0.02, -0.09)));
    }
    g.add(shadow(mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.07), M.bezel, 0, y, 0)));
    const mat = glass(T['tv' + side].t, 0.32), face = mesh(new THREE.PlaneGeometry(w, h), mat, 0, y, 0.036); g.add(face);
    register('team' + side, face, mat, 'tv' + side);
    return g;
  }
  /* Lampe cuivrée : coupelle feuille d'or, œil noir, croisillon */
  const copperTex = (() => {
    const c = makeCanvas(512, 256), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#ffe7a0'); g.addColorStop(0.3, '#ffb347'); g.addColorStop(0.75, '#e07a22'); g.addColorStop(1, '#7a3410');
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 900; i++) { // feuille d'or martelée
      const r = (k) => { const n = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return n - Math.floor(n); };
      x.fillStyle = `rgba(${r(1) > 0.5 ? '255,240,190' : '120,50,10'},${0.05 + r(2) * 0.12})`; x.fillRect(r(3) * 512, r(4) * 256, 3 + r(5) * 14, 2 + r(6) * 6);
    }
    x.fillStyle = 'rgba(70,25,5,.45)'; for (const u of [0, 128, 256, 384]) x.fillRect(u - 1, 0, 2, 256); // croisillon
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const lampMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: copperTex, emissiveIntensity: 0.85, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide });
  const lampGlows = [];
  function trussTower(sd) {
    const g = new THREE.Group(), Ht = 2.75, R = 0.43;
    g.add(shadow(mesh(trussGeo(Ht), M.truss)), shadow(mesh(new THREE.BoxGeometry(0.5, 0.02, 0.5), M.black, 0, 0.01, 0)));
    g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, Ht - 0.1, 8), M.ledWhite, 0, Ht / 2, 0)); // tube LED dans le truss
    // la lampe est posée devant la face avant du truss (membrures en z = ±0.145, r = 0.02) : coque arrière en z = -0.082 locale
    const LZ = 0.3, lamp = new THREE.Group(); lamp.position.set(0, 2.38, LZ);
    const prof = []; for (let i = 0; i <= 16; i++) { const t = i / 16; prof.push(new THREE.Vector2(0.15 + t * (R - 0.15), t * t * 0.07)); }
    const dish = mesh(new THREE.LatheGeometry(prof, 48), lampMat); dish.rotation.x = Math.PI / 2; dish.position.z = -0.07; lamp.add(dish);
    const back = mesh(new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p.x + 0.004, p.y - 0.012)), 48), M.black); back.rotation.x = Math.PI / 2; back.position.z = -0.07; lamp.add(back);
    const eye = mesh(new THREE.SphereGeometry(0.155, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.black); eye.rotation.x = Math.PI / 2; eye.scale.set(1, 0.5, 1); eye.position.z = -0.07; lamp.add(eye);
    const rim = mesh(new THREE.TorusGeometry(R + 0.006, 0.012, 8, 48), M.black, 0, 0, 0); lamp.add(rim);
    lamp.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.06), M.black, 0, 0, -0.11)); // bras jusqu'au collier
    g.add(lamp);
    g.add(mesh(new THREE.BoxGeometry(0.4, 0.05, 0.04), M.black, 0, 2.38, 0.187)); // collier serré sur les deux membrures avant
    const pl = new THREE.PointLight('#ff9a3c', 2.2, 3.2, 2); pl.position.set(0, 2.38, LZ + 0.4); g.add(pl); lampGlows.push(pl);
    return g;
  }
  const ledTube = (h) => {
    const g = new THREE.Group();
    g.add(shadow(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.03, 16), M.black, 0, 0.015, 0)), mesh(new THREE.CylinderGeometry(0.028, 0.028, h, 10), M.ledWhite, 0, 0.03 + h / 2, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 10), M.black, 0, 0.03 + h, 0));
    return g;
  };
  // gril en truss au-dessus du plateau (porte les projecteurs)
  const rig = new THREE.Group();
  for (const z of [-2.6, 0.6]) { const b = mesh(trussGeo(12.5, 0.29, 0.018), M.truss, -6.25, 4.92, z); b.rotation.z = -Math.PI / 2; rig.add(b); }
  for (const x of [-4.6, 4.6]) { const b = mesh(trussGeo(6.5, 0.29, 0.018), M.truss, x, 4.92, -3.6); b.rotation.x = Math.PI / 2; rig.add(b); }
  // lumière violette du gril (hors calque DETAIL : même nombre de lumières pour la caméra et le reflet du sol)
  const purple = new THREE.PointLight('#8f5cff', 7, 7, 2); purple.position.set(0, 4.3, -0.9); world.add(only('studio', purple));
  const studioDeskA = place(studioDesk(2.7, led.SA, 'teamA', 'deskA', 'A'), -3.15, 0.65, 0.95);
  const studioDeskB = place(studioDesk(2.7, led.SB, 'teamB', 'deskB', 'B'), 3.15, 0.65, -0.95);
  // pupitre central : résumé de l'édition, ou équipe centrale quand l'édition en a une (voir centre)
  const studioDeskC = place(studioDesk(2.4, led.SC, 'deskC', 'lectern', 'C', { hex: true }), 0, -2.45, 0);
  const scrA = place(studioScreen('A'), -4.75, -0.5, 0.92), scrB = place(studioScreen('B'), 4.75, -0.5, -0.92);
  only('studio',
    studioDeskA, studioDeskB, studioDeskC, scrA, scrB, detail(rig),
    place(trussTower(-1), -3.65, -3.45, 0.15), place(trussTower(1), 3.65, -3.45, -0.15),
    place(ledTube(1.5), -2.75, -3.75, 0), place(ledTube(1.5), 2.75, -3.75, 0), place(ledTube(1.9), -4.55, -2.2, 0), place(ledTube(1.9), 4.55, -2.2, 0),
    contact(2.7, 0.62, -3.15, 0.65, 0.95, 0.7), contact(2.7, 0.62, 3.15, 0.65, -0.95, 0.7), contact(2.4, 1.0, 0, -2.3, 0, 0.65),
    contact(1.6, 0.6, -4.75, -0.6, 0.92, 0.5), contact(1.6, 0.6, 4.75, -0.6, -0.92, 0.5), contact(0.5, 0.5, -3.65, -3.45, 0.3, 0.6), contact(0.5, 0.5, 3.65, -3.45, -0.3, 0.6),
  );

  /* ---------- Alimentation du plateau : lumières (room) et écrans (pw), animées pendant les transitions ---------- */
  let room = 1;
  const pw = { wall: 1, lectern: 1, tvA: 1, tvB: 1, deskA: 1, deskB: 1 }, hl = {}; // hl : intensité de survol lissée par action
  const dimmable = [hemi, key, ...Object.values(glow), ...rectLights, ...lampGlows, purple].map((l) => ({ l, base: l.intensity }));
  const ledMats = Object.values(led).flat(), ledWhiteBase = M.ledWhite.color.clone();
  function applyPower() {
    for (const d of dimmable) d.l.intensity = d.base * room;
    for (const m of ledMats) m.emissiveIntensity = room;
    lampMat.emissiveIntensity = 0.85 * room;
    M.ledWhite.color.copy(ledWhiteBase).multiplyScalar(0.03 + 0.97 * room);
    if (bakedEnv) scene.environmentIntensity = 0.1 + 0.9 * room;
    for (const k in actionMats) for (const { mat, grp, base } of actionMats[k]) {
      const v = (grp ? pw[grp] : 1) * (1 + (hl[k] || 0) * 0.45);
      if (mat.emissiveMap) mat.emissiveIntensity = base * v; else mat.color.setScalar(v);
    }
  }
  /* Transition d'édition : extinction, changement de décor dans le noir, rallumage échelonné des écrans puis des lumières */
  let trans = null;
  const ON_DELAY = { wall: 0.05, lectern: 0.22, tvA: 0.34, tvB: 0.44, deskA: 0.54, deskB: 0.62 };
  const clamp01 = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => x * x * (3 - 2 * x);
  const flicker = (x) => (x <= 0 ? 0 : x < 0.4 ? (Math.random() > 0.45 ? 0.25 + Math.random() * 0.6 : 0.04) : smooth(clamp01((x - 0.4) / 0.6)) * 0.3 + 0.7);
  function stepTransition(now) {
    if (!trans) return 0;
    if (!trans.swapped) {
      const k = clamp01((now - trans.t0) / 380);
      room = 1 - smooth(k); for (const g in pw) pw[g] = k > 0.55 ? 0 : flicker(1 - k * 1.2);
      if (k >= 1 && trans.loaded) { room = 0; for (const g in pw) pw[g] = 0; edition = trans.to; applyEdition(); trans.swapped = true; trans.t1 = performance.now(); }
      return k * 0.5; // reste dans le noir tant que les visuels de l'édition ne sont pas chargés
    }
    const u = (now - trans.t1) / 1000;
    for (const g in pw) pw[g] = flicker((u - ON_DELAY[g]) / 0.42);
    room = smooth(clamp01((u - 0.3) / 0.95));
    if (u > 1.3) { room = 1; for (const g in pw) pw[g] = 1; trans = null; return 0; }
    return 0.5 + (u / 1.3) * 0.5;
  }

  /* ---------- Édition : repeint les écrans et reteinte les LEDs ---------- */
  let edition = EDITIONS[startEdition] ? +startEdition : DEFAULT_EDITION, dirty = true; // dirty : impose un rendu complet à la prochaine image
  let centre = 'summary'; // action du pupitre central (tous décors) : 'summary', ou 'teamC' quand l'édition a une équipe centrale
  const artOf = (y) => Object.values(EDITIONS[y].art || {});
  const col = new THREE.Color();
  function applyEdition() {
    const ed = EDITIONS[edition];
    const setName = ed.set || 'classic';
    // seuls les écrans du décor affiché sont repeints et renvoyés au GPU
    const painted = ['wall', 'tvA', 'tvB'], studio = setName === 'studio';
    if (studio) { paintStudioWall(T.wall.c, ed); paintStudioScreen(T.tvA.c, ed, 'A'); paintStudioScreen(T.tvB.c, ed, 'B'); for (const s of 'ABC') { paintStudioDeskTV(T['deskTV' + s].c, ed, s); painted.push('deskTV' + s); } }
    else { paintWall(T.wall.c, ed); paintTeamTV(T.tvA.c, ed, 'A'); paintTeamTV(T.tvB.c, ed, 'B'); paintDeskMonitor(T.monitor.c, ed); painted.push('monitor'); }
    if (setName === 'classic') { paintDeskPanel(T.deskA.c, ed, 'A'); paintDeskPanel(T.deskB.c, ed, 'B'); paintLectern(T.lectern.c, ed); painted.push('deskA', 'deskB', 'lectern'); }
    for (const k of painted) T[k].t.needsUpdate = true;
    for (const o of setObjs) o.visible = o.userData.sets.includes(setName);
    // studio : sol noir brillant, projecteurs du gril allumés
    M.floor.color.set(studio ? '#2a292e' : '#cbc6bd');
    for (const m of spotLens) m.emissive.setScalar(studio ? 2.2 : 0);
    const three = !!ed.teamC; centre = three ? 'teamC' : 'summary';
    HS = studio ? (three ? HS_STUDIO3 : HS_STUDIO) : three ? (setName === 'printed' ? HS_PRINTED3 : HS_CLASSIC3) : HS_NEW;
    VIEWS = { ...VIEWS_NEW, ...(studio ? VIEWS_STUDIO : {}), ...(three ? VIEWS_THREE : {}) };
    if (ed.art) for (const k of ['deskA', 'deskB', 'lectern']) { const im = artImage(ed.art[k]); if (im) { art(k).image = im; art(k).needsUpdate = true; } }
    const tint = (pair, hex, wFace, wSide, k) => {
      pair[0].emissive.set(hex).lerp(col.set('#ffffff'), wFace).multiplyScalar(k);
      pair[1].emissive.set(hex).lerp(col.set('#ffffff'), wSide).multiplyScalar(k * 1.3);
    };
    // par défaut les portiques des deux côtés prennent la couleur A, sauf le portique vertical droit (B)
    const right = ed.leds?.right === 'B' ? ed.teamB.color : ed.teamA.color;
    tint(led.L, ed.teamA.color, 0.42, 0.06, 0.9); tint(led.R, right, 0.42, 0.06, 0.9); tint(led.RT, ed.teamB.color, 0.32, 0.03, 0.95);
    tint(led.coolL, ed.teamA.color, 0.78, 0.45, 0.85); tint(led.coolR, right, 0.78, 0.45, 0.85);
    // liserés des pupitres studio : presque blancs, à peine teintés
    tint(led.SA, ed.teamA.color, 0.8, 0.6, 1.05); tint(led.SB, ed.teamB.color, 0.8, 0.6, 1.05); tint(led.SC, ed.teamC?.color || ed.accent || '#a78bfa', 0.75, 0.5, 1.05);
    glow.A1.color.set(ed.teamA.color); glow.A2.color.set(right); glow.B1.color.set(ed.teamB.color);
    if (studio) for (const l of [glow.A1, glow.A2, glow.B1]) l.color.set(ed.accent || '#a78bfa').lerp(col.set('#ffffff'), 0.35); // studio : ambiance violette
    // l'environnement de reflets se capture plateau allumé
    renderer.shadowMap.needsUpdate = true;
    const keep = [room, { ...pw }]; room = 1; for (const k in pw) pw[k] = 1; applyPower(); bakeEnv();
    room = keep[0]; Object.assign(pw, keep[1]); applyPower(); dirty = true;
  }

  /* ---------- Rendu : bloom sur les LEDs ---------- */
  // plateau -> sceneRT (seul tampon multi-échantillonné) -> bloom -> tone mapping dans outRT -> passe « objectif » à l'écran
  // même définition et même anti-crénelage que la caméra bouge ou non : pas de saut de netteté à l'arrêt
  const sceneRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lite ? 2 : 4 }); sceneRT.resolveDepthBuffer = false;
  const outRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.55, 1.12);
  const output = new OutputPass();
  // objectif : légère aberration chromatique, vignettage
  const lens = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: outRT.texture } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
      void main() {
        vec2 d = vUv - 0.5; float r2 = dot(d, d); vec2 o = d * r2 * 0.006;
        vec3 c = vec3(texture2D(tDiffuse, vUv - o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + o).b);
        c *= 1.0 - r2 * 0.5;
        // tramage fixe d'un demi-niveau : invisible, évite les bandes dans les dégradés sombres
        c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const lensQuad = new FullScreenQuad(lens);
  function renderScene(dt) {
    renderer.setRenderTarget(sceneRT); renderer.render(scene, camera);
    bloom.render(renderer, null, sceneRT, dt, false);
    output.render(renderer, outRT, sceneRT);
    renderer.setRenderTarget(null); lensQuad.render(renderer);
  }

  // état de la boucle, déclaré tôt : resize() et les écouteurs peuvent la réveiller dès la création
  let running = true, visible = true, ready = false, last = performance.now(), intro = 1, awake = false, idle = 0;
  /* ---------- Cadrage ---------- */
  const BASE_FOV = 44, REF_ASPECT = 1.75, MAX_PIXELS = lite ? 2.5e6 : 4.5e6, bufSize = new THREE.Vector2();
  // bloom calculé à demi-définition : il ne produit que des halos flous
  const BLOOM_RES = (n) => Math.max(1, Math.round(n / 2));
  let pullBack = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    // densité plafonnée à 2 et à MAX_PIXELS pixels rendus (grands écrans haute densité)
    const pr = Math.max(Math.min(window.devicePixelRatio, 1), Math.min(window.devicePixelRatio, 2, Math.sqrt(MAX_PIXELS / (w * h))));
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    const { x: bw, y: bh } = renderer.getDrawingBufferSize(bufSize);
    sceneRT.setSize(bw, bh); outRT.setSize(bw, bh); dirty = true; wake();
    bloom.setSize(BLOOM_RES(bw), BLOOM_RES(bh));
    const a = w / h; camera.aspect = a;
    // garder le champ horizontal sur les écrans étroits, puis reculer
    const hHalf = Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * REF_ASPECT;
    const want = THREE.MathUtils.radToDeg(2 * Math.atan(hHalf / Math.min(a, REF_ASPECT)));
    camera.fov = Math.min(want, 66); pullBack = Math.max(0, (want - 66) * 0.035);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas); resize();

  /* ---------- Vues (focus sur un élément) ---------- */
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const VIEWS_NEW = {
    home: HOME,
    teaser: { pos: V(0, 1.85, 3.4), target: V(0, 1.95, WALL.z) },
    teamA: { pos: V(-0.2, 1.55, 5.0), target: V(-3.4, 1.15, 0.7) },
    teamB: { pos: V(0.2, 1.55, 5.0), target: V(3.4, 1.15, 0.7) },
    summary: { pos: V(0, 1.25, 1.9), target: V(0, 0.85, -2.35) },
  };
  // studio : les vues d'équipe englobent le pupitre et le grand écran derrière lui
  const VIEWS_STUDIO = {
    teamA: { pos: V(0.3, 1.75, 5.0), target: V(-3.7, 1.35, -0.1) },
    teamB: { pos: V(-0.3, 1.75, 5.0), target: V(3.7, 1.35, -0.1) },
  };
  // équipe centrale (trois équipes, ou modération) : elle occupe le pupitre central, le résumé montre le plateau entier
  const VIEWS_THREE = {
    teamC: VIEWS_NEW.summary,
    summary: { pos: V(1.9, 4.3, 7.4), target: V(1.9, 0.5, -1.3) }, // plateau entier, décalé à gauche du panneau
  };
  let VIEWS = VIEWS_NEW;
  let fly = null, focus = 'home';
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function view(name, ms = 1300) {
    const v = VIEWS[name] || HOME; focus = VIEWS[name] ? name : 'home';
    fly = { t0: performance.now(), ms, p0: cam.pos.clone(), q0: cam.target.clone(), p1: v.pos, q1: v.target }; wake();
  }

  /* ---------- Pointeur : suivi caméra, survol, clic ---------- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(-9, -9); ray.layers.enable(DETAIL);
  let mx = 0, my = 0, fx = 0, fy = 0, hovered = null, needPick = false, downAt = null, clickFn = null, interactFn = null;
  const setPtr = (e) => {
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); needPick = true; wake();
  };
  // le suivi écoute la fenêtre : la caméra continue de bouger au-dessus des boutons du hero
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = canvas.getBoundingClientRect(); if (e.clientY > r.bottom || e.clientY < r.top) return;
    mx = THREE.MathUtils.clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); my = THREE.MathUtils.clamp(-((e.clientY - r.top) / r.height) * 2 + 1, -1, 1);
    wake();
  }, { passive: true });
  canvas.addEventListener('pointermove', setPtr);
  canvas.addEventListener('pointerleave', () => { ptr.set(-9, -9); needPick = true; wake(); });
  canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; setPtr(e); interactFn?.(); });
  canvas.addEventListener('pointerup', (e) => {
    if (!downAt) return; const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]); downAt = null;
    if (moved > 8) return; setPtr(e); pick(); if (hovered) clickFn?.(hovered);
    if (e.pointerType === 'touch') { ptr.set(-9, -9); needPick = true; wake(); }
  });
  function pick() {
    needPick = false; ray.setFromCamera(ptr, camera);
    const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    const hit = ray.intersectObjects(pickables, false).find((h) => shown(h.object));
    let name = hit ? hit.object.userData.action : null; if (name === 'deskC') name = centre;
    if (name === hovered) return;
    hovered = name; canvas.style.cursor = name ? 'pointer' : ''; onHover?.(name);
  }
  let extHover = null;

  /* ---------- Hotspots HTML projetés ---------- */
  for (const o of [tvA, tvB, scrA, scrB]) o.updateMatrixWorld();
  const HS_NEW = {
    teaser: V(0, WALL.y + 0.98, WALL.z + 0.05),
    teamA: tvA.localToWorld(V(0, 1.55, 0.05)), teamB: tvB.localToWorld(V(0, 1.55, 0.05)),
    summary: V(0, 0.06, -1.75),
  };
  const HS_STUDIO = { ...HS_NEW, teamA: scrA.localToWorld(V(0, 1.2, 0.05)), teamB: scrB.localToWorld(V(0, 1.2, 0.05)), summary: V(0, 0.06, -1.6) };
  // équipe centrale : son bouton au-dessus du pupitre central, celui du résumé reste au sol devant
  const HS_STUDIO3 = { ...HS_STUDIO, teamC: V(0, 1.45, -2.45) };
  const HS_CLASSIC3 = { ...HS_NEW, teamC: V(0, 1.62, -2.35) }, HS_PRINTED3 = { ...HS_NEW, teamC: V(0, 1.33, -2.35) };
  let HS = HS_NEW;
  const v3 = new THREE.Vector3();
  function projectHotspots() {
    const w = canvas.clientWidth, h = canvas.clientHeight, out = {};
    for (const k in HS) { v3.copy(HS[k]).project(camera); out[k] = { x: (v3.x * 0.5 + 0.5) * w, y: (-v3.y * 0.5 + 0.5) * h, visible: v3.z < 1 && Math.abs(v3.x) < 1.05 }; }
    onHotspots?.(out);
  }

  /* ---------- Boucle ---------- */
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }, { threshold: 0 }).observe(canvas);
  // La boucle partagée (src/ticker.js) n'appelle frame() que tant qu'il reste quelque chose à animer :
  // tout ce qui change l'état (pointeur, vue, édition, redimensionnement) la réveille.
  function wake() {
    if (awake || !running || !ready || !visible) return;
    awake = true; idle = 0; last = performance.now();
    onFrame((now) => { try { return frame(now); } catch (err) { awake = false; throw err; } }); // une erreur n'empêche pas le prochain réveil
  }
  const look = new THREE.Vector3();

  // Le plateau est statique : il n'est rendu que lorsque quelque chose change (caméra, survol, transition).
  // Le reste du temps, rien n'est redessiné.
  const want = new THREE.Vector3(), lastLook = new THREE.Vector3();
  function frame(now) {
    if (!running || !visible || !ready) { awake = false; return false; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let busy = dirty || !!fly || !!trans || intro > 1e-3;
    if (fly) {
      const k = Math.min(1, (now - fly.t0) / fly.ms), e = ease(k);
      cam.pos.lerpVectors(fly.p0, fly.p1, e); cam.target.lerpVectors(fly.q0, fly.q1, e); if (k >= 1) fly = null;
    }
    // la caméra suit légèrement le curseur
    const tp = stepTransition(now), kick = Math.sin(tp * Math.PI) * 0.35; // léger recul de caméra pendant la transition
    const f = 1 - Math.exp(-dt * 3.2), amp = focus === 'home' ? 1 : 0.35;
    fx += (mx * amp - fx) * f; fy += (my * amp - fy) * f;
    intro += (0 - intro) * (1 - Math.exp(-dt * 1.6));
    const back = focus === 'home' ? pullBack : pullBack * 0.4;
    want.set(cam.pos.x + fx * 0.62, cam.pos.y + fy * 0.2 + intro * 0.35, cam.pos.z + back + intro * 1.6 + kick);
    look.set(cam.target.x + fx * 0.12, cam.target.y + fy * 0.05, cam.target.z);
    const moving = !!fly || want.distanceToSquared(camera.position) > 9e-8 || look.distanceToSquared(lastLook) > 9e-8;
    if (moving) busy = true;

    if (needPick) pick();
    const active = hovered || extHover;
    for (const k in actionMats) {
      const on = active === k || (k === 'deskC' && active === centre);
      const d = ((on ? 1 : 0) - (hl[k] || 0)) * (1 - Math.exp(-dt * 10));
      hl[k] = (hl[k] || 0) + d; if (Math.abs(d) > 1e-3) busy = true;
    }
    if (busy) {
      dirty = false;
      camera.position.copy(want); camera.lookAt(look); lastLook.copy(look);
      applyPower();
      projectHotspots();
      renderScene(dt);
    }
    // quelques images de marge avant la veille : les fondus finissent sous le seuil de rendu
    idle = busy ? 0 : idle + 1;
    if (idle < 3) return true;
    awake = false; return false;
  }

  (async () => {
    // seuls les visuels de l'édition affichée sont attendus ; les autres se chargent à la demande
    let e; do { e = edition; await loadAssets(artOf(e)); } while (e !== edition);
    applyEdition(); trans = { swapped: true, t1: performance.now() + 250 }; room = 0; for (const g in pw) pw[g] = 0; // allumage du plateau à l'arrivée
    ready = true; wake();
    requestAnimationFrame(() => onReady?.());
  })();

  return {
    setEdition(y) {
      if (!EDITIONS[y]) return;
      if (!ready) { edition = +y; return; }
      if (+y === (trans && !trans.swapped ? trans.to : edition)) return;
      const t = trans = { t0: performance.now(), to: +y, swapped: false, loaded: false };
      loadArt(artOf(y)).then(() => { t.loaded = true; wake(); }); wake();
    },
    /* Précharge les visuels d'une édition (au survol de son onglet, par exemple) */
    preload(y) { if (EDITIONS[y]) loadArt(artOf(y)); },
    view,
    hover(name) { extHover = name; wake(); },
    onClick(fn) { clickFn = fn; },
    onInteract(fn) { interactFn = fn; },
    dispose() { running = false; pmrem.dispose(); sceneRT.dispose(); outRT.dispose(); bloom.dispose(); output.dispose(); lensQuad.dispose(); lens.dispose(); renderer.dispose(); },
    get edition() { return edition; },
  };
}
