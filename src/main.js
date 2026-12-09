// BREACH — prototype : libération d'otage en équipe, chaque agent est joué tour à tour
// puis rejoué par son fantôme. three.js + WebXR, un seul fichier HTML. Style hologramme.
import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';

// ---------------------------------------------------------------- constantes
const DT = 1 / 60;                 // pas de simulation fixe (déterminisme des fantômes)
const MAX_TICKS = 60 * 150;
const EXEC_DELAY = 8.0;            // secondes entre l'alerte du garde et l'exécution de l'otage
const REACT = 0.8;                 // temps de réaction d'un ennemi qui vous voit
const ENEMY_COOLDOWN = 0.9;
const VIEW_DIST = 20;
const FOV_COS = Math.cos(THREE.MathUtils.degToRad(60));
const MOVE_SPEED = 2.4;
const DOOR_RADIUS = 0.75;
const MAG = 8, RELOAD_TIME = 1.2, FLASHES = 1;
const FLASH_FUSE = 1.5, FLASH_RADIUS = 7, STUN = 3.5;
const ASSAULT_AGENT = 2;           // Charlie = assaut final, avec imprévus

const AGENTS = [
  { name: 'Alpha', color: 0x3b82f6, css: '#3b82f6', spawn: [-5, -8.5], yaw: Math.PI },
  { name: 'Bravo', color: 0x22c55e, css: '#22c55e', spawn: [0.5, 8.5], yaw: 0 },
  { name: 'Charlie', color: 0xf59e0b, css: '#f59e0b', spawn: [10.5, 0], yaw: Math.PI / 2 },
];

// Bâtiment 16 × 12 m, trois pièces : Ouest (otage) | Centre | Est
const WALL_H = 2.7, WT = 0.2;
const seg = (x1, z1, x2, z2) => [(x1 + x2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1) + WT, Math.abs(z2 - z1) + WT, WALL_H];
const WALLS = [
  seg(-8, -6, -5.5, -6), seg(-4.5, -6, 8, -6),      // nord (porte x=-5)
  seg(-8, 6, 0, 6), seg(1, 6, 8, 6),                // sud (porte x=0.5)
  seg(-8, -6, -8, 6),                               // ouest
  seg(8, -6, 8, -0.5), seg(8, 0.5, 8, 6),           // est (porte z=0)
  seg(-2, -6, -2, 1), seg(-2, 2, -2, 6),            // cloison Ouest/Centre (passage z 1→2)
  seg(3, -6, 3, -3), seg(3, -2, 3, 6),              // cloison Centre/Est (passage z -3→-2)
  [0.2, 1.0, 0.7, 0.7, WALL_H],                     // pilier
  [-4.5, 0.5, 1.4, 0.7, 0.9],                       // table basse (accroupissez-vous)
  [5.8, 1.8, 1.0, 1.0, 1.1],                        // caisses
  [6.2, -3.2, 1.4, 0.6, 1.0],                       // comptoir
];
const DOOR_DEFS = [
  { x: -5, z: -6, along: 'x', swing: -Math.PI / 2, out: [0, -1] },
  { x: 0.5, z: 6, along: 'x', swing: Math.PI / 2, out: [0, 1] },
  { x: 8, z: 0, along: 'z', swing: -Math.PI / 2, out: [1, 0] },
];
const ENEMY_DEFS = [
  { x: -6.2, z: 3.2, face: [-7, 4.6], guard: true },   // le garde surveille l'otage, pas la porte
  { x: -3.5, z: -3.8, face: [-2, 1.5] },
  { x: -3.0, z: 4.6, face: [-2, 1.5] },
  { x: 2.3, z: -4.8, face: [0.5, 6] },
  { path: [[1.2, 4.4], [1.2, -3.8]], speed: 1.1 },
  { x: -1.3, z: -0.8, face: [0.5, 6] },
  { x: 5.0, z: -4.6, face: [8, 0] },
  { x: 7.0, z: 4.6, face: [3, -2.5] },
  { path: [[4.2, -1.4], [6.9, -1.4]], speed: 1.0 },
  { x: 4.2, z: 4.6, face: [8, 0] },
  { reinf: true }, { reinf: true },
];
const HOSTAGE_POS = [-7, 4.6];

// générateur pseudo-aléatoire à graine : l'imprévu est rejouable à l'identique
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- rendu
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x02040a);
scene.fog = new THREE.Fog(0x02040a, 16, 46);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 100);
const rig = new THREE.Group();
scene.add(rig);
rig.add(camera);
camera.position.set(0, 1.65, 0);
camera.rotation.order = 'YXZ';
const V3 = THREE.Vector3;

// ---- style hologramme : remplissage très transparent + arêtes lumineuses
const CYAN = 0x22d3ee, RED = 0xff3355;
function holo(geo, color, fill = 0.07, edgeOpacity = 0.95, additive = false) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: fill, depthWrite: false, side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), new THREE.LineBasicMaterial({ color, transparent: true, opacity: edgeOpacity })));
  return m;
}
function dim(obj, factor) {
  obj.traverse((o) => {
    if (!o.material || o.isSprite) return;
    if (o.userData.baseOpacity === undefined) o.userData.baseOpacity = o.material.opacity;
    o.material.opacity = o.userData.baseOpacity * factor;
  });
}

// sol
const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial({ color: 0x03070f }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
const farGrid = new THREE.GridHelper(90, 90, 0x0e3a52, 0x0e3a52);
farGrid.material.transparent = true; farGrid.material.opacity = 0.35;
scene.add(farGrid);
const inner = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshBasicMaterial({ color: 0x06263a, transparent: true, opacity: 0.6 }));
inner.rotation.x = -Math.PI / 2; inner.position.y = 0.005;
scene.add(inner);
const grid = new THREE.GridHelper(16, 32, CYAN, CYAN);
grid.scale.z = 12 / 16; grid.position.y = 0.01;
grid.material.opacity = 0.18; grid.material.transparent = true;
scene.add(grid);
const scan = new THREE.Mesh(new THREE.PlaneGeometry(16.4, 12.4), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
scan.rotation.x = -Math.PI / 2;
scan.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(16.4, 12.4)), new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.5 })));
scene.add(scan);

// murs
const wallMeshes = [], wallBoxes = [];
for (const [cx, cz, sx, sz, h] of WALLS) {
  const m = holo(new THREE.BoxGeometry(sx, h, sz), h < 2 ? 0x7dd3fc : CYAN, h < 2 ? 0.1 : 0.06);
  m.position.set(cx, h / 2, cz);
  scene.add(m);
  wallMeshes.push(m);
  wallBoxes.push({ minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2 });
}

// portes
const doors = DOOR_DEFS.map((d) => {
  const pivot = new THREE.Group();
  const mesh = holo(new THREE.BoxGeometry(d.along === 'x' ? 1 : 0.08, 2.1, d.along === 'x' ? 0.08 : 1), 0xfb923c, 0.14);
  mesh.position.set(d.along === 'x' ? 0.5 : 0, 1.05, d.along === 'x' ? 0 : 0.5);
  pivot.position.set(d.along === 'x' ? d.x - 0.5 : d.x, 0, d.along === 'x' ? d.z : d.z - 0.5);
  pivot.add(mesh);
  scene.add(pivot);
  const box = d.along === 'x'
    ? { minX: d.x - 0.5, maxX: d.x + 0.5, minZ: d.z - 0.05, maxZ: d.z + 0.05 }
    : { minX: d.x - 0.05, maxX: d.x + 0.05, minZ: d.z - 0.5, maxZ: d.z + 0.5 };
  return { ...d, pivot, mesh, box, open: false };
});

AGENTS.forEach((a) => {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.45, 32), new THREE.MeshBasicMaterial({ color: a.color, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(a.spawn[0], 0.02, a.spawn[1]);
  scene.add(ring);
});

// ---- murs transparents pendant la préparation, opaques pendant l'enregistrement
let xray = null;
function setSolid(mesh, solid, solidColor) {
  const m = mesh.material;
  if (m.userData.holoColor === undefined) m.userData.holoColor = m.color.getHex();
  m.transparent = !solid; m.depthWrite = solid;
  m.color.setHex(solid ? solidColor : m.userData.holoColor);
  m.needsUpdate = true;
}
function applyLook() {
  for (const w of wallMeshes) setSolid(w, !xray, 0x031520);
  for (const d of doors) setSolid(d.mesh, !xray && !d.open, 0x2a1406);
}
function setXray(on) { if (xray !== on) { xray = on; applyLook(); } }

// ---------------------------------------------------------------- étiquettes
function makeLabel(text, color) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(0.6, 0.15, 1);
  sp.userData = { c, tex, text: null, color };
  setLabel(sp, text);
  return sp;
}
function setLabel(sp, text) {
  if (sp.userData.text === text) return;
  sp.userData.text = text;
  const { c, tex, color } = sp.userData;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 64);
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 8, 256, 48);
  g.fillStyle = color; g.font = 'bold 34px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 33);
  tex.needsUpdate = true;
}

// ---------------------------------------------------------------- arme du joueur
function makeGun(color = 0x67e8f9) {
  const g = new THREE.Group();
  const body = holo(new THREE.BoxGeometry(0.045, 0.07, 0.24), color, 0.25);
  body.position.z = -0.08;
  const barrel = holo(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), color, 0.25);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.015, -0.27);
  const grip = holo(new THREE.BoxGeometry(0.04, 0.11, 0.05), color, 0.25);
  grip.position.set(0, -0.07, 0); grip.rotation.x = 0.3;
  g.add(body, barrel, grip);
  return g;
}
const playerGun = new THREE.Group();          // pose de visée (enregistrée)
const gunModel = makeGun(0x67e8f9);           // modèle qui encaisse le recul (visuel seulement)
playerGun.add(gunModel);
const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.5 }));
laser.rotation.x = Math.PI / 2; laser.position.z = -3.2;
playerGun.add(laser);
function gunToDesktop() { camera.add(playerGun); playerGun.position.set(0.16, -0.16, -0.32); playerGun.rotation.set(0, 0, 0); laser.visible = false; }
gunToDesktop();
// grenade tenue en main gauche (VR)
const heldFlash = holo(new THREE.SphereGeometry(0.045, 8, 6), 0xffffff, 0.4);
heldFlash.visible = false;

// ---------------------------------------------------------------- ennemis & otage
function enemyModel() {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const body = holo(new THREE.CylinderGeometry(0.22, 0.2, 1.3, 8), RED, 0.14);
  body.position.y = 0.65;
  const head = holo(new THREE.SphereGeometry(0.14, 8, 6), RED, 0.14);
  head.position.y = 1.55;
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.02), new THREE.MeshBasicMaterial({ color: 0xff8090 }));
  eyes.position.set(0, 1.57, -0.135);
  const gun = makeGun(RED);
  gun.position.set(0.18, 1.25, -0.25);
  g.add(body, head, eyes, gun);
  scene.add(g);
  return { g, eyes };
}
const enemies = ENEMY_DEFS.map((d) => {
  const e = { ...d, ...enemyModel(), alive: true, active: !d.reinf, target: null, seen: 0, cooldown: 0, stun: 0, react: REACT };
  if (d.path) {
    e.pts = d.path;
    e.len = d.path.reduce((s, p, i) => { const q = d.path[(i + 1) % d.path.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
    e.phase = 0;
  } else if (!d.reinf) {
    e.baseYaw = Math.atan2(-(d.face[0] - d.x), -(d.face[1] - d.z));
  }
  return e;
});
function patrolPos(e, t) {
  let d = (((t * e.speed + e.phase) % e.len) + e.len) % e.len;
  for (let i = 0; i < e.pts.length; i++) {
    const a = e.pts[i], b = e.pts[(i + 1) % e.pts.length];
    const sl = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= sl) { const k = d / sl; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]))]; }
    d -= sl;
  }
  return [e.pts[0][0], e.pts[0][1], 0];
}
const hostage = (() => {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const Y = 0xfde047;
  const torso = holo(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 8), Y, 0.15);
  torso.position.y = 0.6;
  const head = holo(new THREE.SphereGeometry(0.13, 8, 6), Y, 0.15);
  head.position.y = 1.0;
  const legs = holo(new THREE.BoxGeometry(0.35, 0.25, 0.5), Y, 0.1);
  legs.position.set(0, 0.13, 0.15);
  const label = makeLabel('OTAGE', '#facc15');
  label.position.y = 1.45; label.material.depthTest = true;
  g.add(torso, head, legs, label);
  g.position.set(HOSTAGE_POS[0], 0, HOSTAGE_POS[1]);
  scene.add(g);
  return { g, alive: true, pos: new V3(HOSTAGE_POS[0], 0, HOSTAGE_POS[1]) };
})();

// ---------------------------------------------------------------- fantômes
const TRAIL_LEN = 600;
const ghostVisuals = AGENTS.map((a) => {
  const head = holo(new THREE.SphereGeometry(0.13, 10, 8), a.color, 0.35, 1, true);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  visor.position.set(0, 0.02, -0.11);
  head.add(visor);
  const body = holo(new THREE.CylinderGeometry(0.2, 0.16, 1, 10), a.color, 0.22, 0.9, true);
  const gun = makeGun(a.color);
  const label = makeLabel(a.name, a.css);
  const pos = new Float32Array(TRAIL_LEN * 3);
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  tg.setDrawRange(0, 0);
  const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: a.color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }));
  trail.frustumCulled = false;
  const group = new THREE.Group();
  group.add(head, body, gun, label, trail);
  group.visible = false;
  scene.add(group);
  return { group, head, body, gun, label, trail, pos, n: 0 };
});
function resetTrail(v) { v.n = 0; v.trail.geometry.setDrawRange(0, 0); }
function pushTrail(v, x, z) {
  if (v.n > 0) { const i = (v.n - 1) * 3; if (Math.hypot(v.pos[i] - x, v.pos[i + 2] - z) < 0.05) return; }
  if (v.n >= TRAIL_LEN) { v.pos.copyWithin(0, 3); v.n = TRAIL_LEN - 1; }
  v.pos.set([x, 0.03, z], v.n * 3);
  v.n++;
  v.trail.geometry.attributes.position.needsUpdate = true;
  v.trail.geometry.setDrawRange(0, v.n);
}
function updateGhostVisual(a) {
  const v = ghostVisuals[a.i];
  v.group.visible = true;
  v.head.position.copy(a.head); v.head.quaternion.copy(a.hq);
  const h = Math.max(0.3, a.head.y - 0.22);
  v.body.scale.y = a.alive ? h : 0.25;
  v.body.position.set(a.head.x, a.alive ? h / 2 : 0.15, a.head.z);
  v.gun.position.copy(a.gun); v.gun.quaternion.copy(a.gq);
  v.gun.visible = a.alive; v.head.visible = a.alive;
  v.label.position.set(a.head.x, a.head.y + 0.35, a.head.z);
  if (a.alive && (state === 'running' || state === 'replay')) pushTrail(v, a.head.x, a.head.z);
  dim(v.body, a.alive ? 1 : 0.3);
  setLabel(v.label, !a.alive ? `✕ ${AGENTS[a.i].name}` : a.waiting ? `⏸ ${AGENTS[a.i].name}` : AGENTS[a.i].name);
}

// ---------------------------------------------------------------- audio (synthétisé)
let actx = null;
function ensureAudio() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
}
function noise(freq, vol, dur, type = 'lowpass') {
  if (!actx) return;
  const n = Math.floor(actx.sampleRate * dur);
  const buf = actx.createBuffer(1, n, actx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const src = actx.createBufferSource(); src.buffer = buf;
  const f = actx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = actx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(actx.destination);
  src.start();
}
function beep(freq, dur = 0.12, vol = 0.15, type = 'square') {
  if (!actx) return;
  const o = actx.createOscillator(); o.frequency.value = freq; o.type = type;
  const g = actx.createGain(); g.gain.setValueAtTime(vol, actx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
  o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
}
const sfx = {
  shot: () => noise(2400, 0.6, 0.16),
  enemyShot: () => noise(900, 0.7, 0.22),
  door: () => noise(220, 0.8, 0.35),
  alert: () => { beep(880); setTimeout(() => beep(660), 130); },
  go: () => { beep(1320, 0.08); setTimeout(() => beep(1760, 0.12), 90); },
  hold: () => beep(440, 0.1),
  empty: () => beep(2200, 0.03, 0.1),
  reload: () => { noise(3000, 0.3, 0.05, 'highpass'); setTimeout(() => noise(2500, 0.4, 0.06, 'highpass'), 900); },
  bang: () => { noise(5000, 1.0, 0.5, 'highpass'); beep(3800, 0.9, 0.05, 'sine'); },
  reinf: () => { beep(520, 0.15, 0.2); setTimeout(() => beep(520, 0.15, 0.2), 200); setTimeout(() => beep(520, 0.15, 0.2), 400); },
  fail: () => beep(220, 0.4, 0.2),
  win: () => { beep(988, 0.1); setTimeout(() => beep(1319, 0.1), 110); setTimeout(() => beep(1976, 0.25), 220); },
};

// ---------------------------------------------------------------- effets
const fx = [];
function tracer(a, b, color) {
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending }));
  scene.add(line);
  fx.push({ obj: line, t: 0.12, T: 0.12 });
}
function flashBurst(p) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.position.copy(p);
  scene.add(s);
  fx.push({ obj: s, t: 0.5, T: 0.5, grow: FLASH_RADIUS * 0.6 });
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.t -= dt;
    const k = Math.max(0, f.t / f.T);
    f.obj.material.opacity = k * (f.grow ? 0.8 : 1);
    if (f.grow) f.obj.scale.setScalar(0.2 + (1 - k) * f.grow);
    if (f.t <= 0) { scene.remove(f.obj); f.obj.geometry.dispose(); fx.splice(i, 1); }
  }
}
function clearFx() { for (const f of fx) scene.remove(f.obj); fx.length = 0; }

// ---------------------------------------------------------------- géométrie de jeu
const raycaster = new THREE.Raycaster();
function blockers() { return wallMeshes.concat(doors.filter((d) => !d.open).map((d) => d.mesh)); }
function wallHit(o, d, far) {
  raycaster.set(o, d); raycaster.far = far;
  return raycaster.intersectObjects(blockers(), false)[0] || null;
}
function wallDist(o, d, far) { const h = wallHit(o, d, far); return h ? h.distance : far; }
function raySphere(o, d, cx, cy, cz, r) {
  const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const c = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : Infinity;
}
function rayEnemy(o, d, e) {
  let t = raySphere(o, d, e.x, 1.55, e.z, 0.15);
  for (const y of [0.35, 0.75, 1.1]) t = Math.min(t, raySphere(o, d, e.x, y, e.z, 0.24));
  return t;
}
function rayHostage(o, d) {
  const p = hostage.pos;
  return Math.min(raySphere(o, d, p.x, 1.0, p.z, 0.14), raySphere(o, d, p.x, 0.65, p.z, 0.23), raySphere(o, d, p.x, 0.3, p.z, 0.25));
}
const _tmp = new V3(), _dir = new V3();
function hasLOS(from, to) {
  _dir.subVectors(to, from);
  const dist = _dir.length();
  _dir.divideScalar(dist);
  return wallDist(from, _dir, dist) >= dist - 0.05;
}
function solidBoxes() { return wallBoxes.concat(doors.filter((d) => !d.open).map((d) => d.box)); }
function collide(x, z, r = 0.25) {
  for (const b of solidBoxes()) {
    const cx = Math.max(b.minX, Math.min(x, b.maxX));
    const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
    const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-9) { const d = Math.sqrt(d2); x = cx + (dx / d) * r; z = cz + (dz / d) * r; }
      else {
        const pushes = [[b.minX - r - x, 0], [b.maxX + r - x, 0], [0, b.minZ - r - z], [0, b.maxZ + r - z]];
        pushes.sort((p, q) => Math.abs(p[0] + p[1]) - Math.abs(q[0] + q[1]));
        x += pushes[0][0]; z += pushes[0][1];
      }
    }
  }
  return [x, z];
}

// ---------------------------------------------------------------- état du jeu
let state = 'intro';    // intro | ready | running | ended | replay | replayEnd
let current = 0;
const recordings = [null, null, null];
let actors = [], liveActor = null, liveRec = null, liveHolding = false;
let goCount = 0, tick = 0, alertTick = null, endInfo = null, replayGo = [];
let shotQueued = false, throwQueued = null, pendingShots = [];
let runSeed = 1, assault = false, reactBase = REACT;
let ammo = MAG, reloadT = 0, flashes = FLASHES;
const grenades = [];

function resetWorld(seed, isAssault) {
  runSeed = seed; assault = isAssault;
  const rng = mulberry32(seed);
  for (const d of doors) { d.open = false; d.pivot.rotation.y = 0; dim(d.mesh, 1); }
  applyLook();
  for (const e of enemies) {
    e.alive = true; e.target = null; e.seen = 0; e.cooldown = 0; e.stun = 0; e.alertTick = null;
    // imprévu de l'assaut final : réflexes variables, patrouilles décalées
    e.react = reactBase + (assault ? (rng() - 0.5) * 0.3 : 0);
    if (e.reinf) {
      e.active = false;
      const door = doors[Math.floor(rng() * doors.length)];
      e.door = door;
      e.delay = Math.round((4 + rng() * 3) * 60);
      e.from = [door.x + door.out[0] * 3, door.z + door.out[1] * 3];
      e.to = [door.x - door.out[0] * 2.2 + (rng() - 0.5), door.z - door.out[1] * 2.2 + (rng() - 0.5)];
      e.x = e.from[0]; e.z = e.from[1];
      e.yaw = Math.atan2(door.out[0], door.out[1]);
      e.g.visible = false;
    } else if (e.pts) {
      e.phase = assault ? rng() * e.len : 0;
      [e.x, e.z, e.yaw] = patrolPos(e, 0);
    } else {
      e.x = ENEMY_DEFS[enemies.indexOf(e)].x; e.z = ENEMY_DEFS[enemies.indexOf(e)].z; e.yaw = e.baseYaw;
    }
    if (!e.reinf) e.g.visible = true;
    e.g.position.set(e.x, 0, e.z); e.g.rotation.set(0, e.yaw, 0);
    e.eyes.visible = true; e.eyes.material.color.setHex(0xff8090);
    dim(e.g, 1);
  }
  hostage.alive = true; hostage.g.rotation.set(0, Math.PI * 0.8, 0); hostage.g.position.y = 0; dim(hostage.g, 1);
  for (const g of grenades) scene.remove(g.mesh);
  grenades.length = 0;
  goCount = 0; tick = 0; alertTick = null; endInfo = null; pendingShots = []; shotQueued = false; throwQueued = null;
  clearFx();
  ghostVisuals.forEach((v) => { v.group.visible = false; resetTrail(v); });
  scene.updateMatrixWorld(true);
}
function makeActor(i, rec, isLive) {
  return { i, rec, isLive, cursor: 0, alive: true, waiting: false, aimHead: rec.aimHead,
    head: new V3(), hq: new THREE.Quaternion(), gun: new V3(), gq: new THREE.Quaternion() };
}
function applyFrame(a, f) { a.head.fromArray(f.h); a.hq.fromArray(f.q); a.gun.fromArray(f.g); a.gq.fromArray(f.gq); }
function makeGhost(i) {
  const a = makeActor(i, recordings[i], false);
  const first = a.rec.frames.find((f) => f.h);
  if (first) applyFrame(a, first);
  return a;
}
function placeRig(x, z, yaw, y = 0, pitch = 0) {
  rig.position.set(x, y, z);
  rig.rotation.set(0, yaw, 0);
  if (!renderer.xr.isPresenting) camera.rotation.x = pitch;
  else {
    rig.updateMatrixWorld(true);
    const h = camera.getWorldPosition(_tmp);
    rig.position.x += x - h.x; rig.position.z += z - h.z;
  }
}
function prepareRun() {
  const isAssault = current === ASSAULT_AGENT;
  resetWorld(isAssault ? (Math.random() * 1e9) | 0 : 12345, isAssault);
  actors = [];
  for (let i = 0; i < current; i++) if (recordings[i]) actors.push(makeGhost(i));
  liveActor = null; liveRec = null; liveHolding = false;
  ammo = MAG; reloadT = 0; flashes = FLASHES; heldFlash.visible = false;
  const a = AGENTS[current];
  placeRig(a.spawn[0], a.spawn[1], a.yaw);
  state = 'ready';
}
function startRun() {
  liveRec = { frames: [], goTicks: [], aimHead: !renderer.xr.isPresenting, seed: runSeed, assault };
  liveActor = makeActor(current, liveRec, true);
  actors.push(liveActor);
  state = 'running';
  sfx.go();
}
function endRun(kind, msg) {
  if (state === 'replay') { state = 'replayEnd'; endInfo = { kind, msg }; kind === 'win' ? sfx.win() : sfx.fail(); return; }
  if (state !== 'running') return;
  state = 'ended';
  endInfo = { kind, msg };
  if (kind === 'win') { recordings[current] = liveRec; sfx.win(); } else sfx.fail();
}
function validateAgent() {
  recordings[current] = liveRec;
  if (current < AGENTS.length - 1) { current++; prepareRun(); }
  else { state = 'ended'; endInfo = { kind: 'incomplete', msg: 'Les trois agents sont enregistrés, mais la mission n’est pas accomplie.' }; sfx.fail(); }
}
function startReplay() {
  const rec = recordings[current];
  resetWorld(rec.seed, rec.assault);
  actors = [];
  for (let i = 0; i <= current; i++) if (recordings[i]) actors.push(makeGhost(i));
  replayGo = rec.goTicks || [];
  liveActor = null;
  placeRig(0, 14, 0, 8, -0.6);
  state = 'replay';
}
function resetAll() { recordings.fill(null); current = 0; prepareRun(); }

// ---------------------------------------------------------------- simulation
function alertAll() { if (alertTick === null) { alertTick = tick; sfx.alert(); } }
// L'alerte se propage par pièce : un coup de feu à l'est n'alerte pas le garde à l'ouest.
const roomOf = (x, z) => (Math.abs(z) > 6 || Math.abs(x) > 8 ? -1 : x < -2 ? 0 : x < 3 ? 1 : 2);
function alertEnemy(e) { if (e.alertTick === null) e.alertTick = tick; alertAll(); }
function alertRoom(x, z) {
  const r = roomOf(x, z);
  if (r < 0) return;
  for (const e of liveEnemies()) if (roomOf(e.x, e.z) === r) alertEnemy(e);
}
function killActor(a) {
  if (!a.alive) return;
  a.alive = false;
  if (a.isLive) endRun('fail', `${AGENTS[a.i].name} a été abattu.`);
}
const killLog = [];
function killEnemy(e) {
  killLog.push([state, tick, enemies.indexOf(e)]);
  e.alive = false;
  e.g.rotation.set(0, e.yaw, Math.PI / 2);
  e.g.position.y = 0.2;
  e.eyes.visible = false;
  dim(e.g, 0.3);
}
function killHostage(msg) {
  if (!hostage.alive) return;
  hostage.alive = false;
  hostage.g.rotation.set(0, Math.PI * 0.8, Math.PI / 2);
  hostage.g.position.y = 0.2;
  dim(hostage.g, 0.4);
  endRun('fail', msg);
}
const liveEnemies = () => enemies.filter((e) => e.active && e.alive);
const _o = new V3(), _d = new V3();
function fire(a) {
  if (a.aimHead) { _o.copy(a.head); _d.set(0, 0, -1).applyQuaternion(a.hq); }
  else { _o.copy(a.gun); _d.set(0, 0, -1).applyQuaternion(a.gq); }
  let best = wallDist(_o, _d, 40), hit = null;
  for (const e of liveEnemies()) { const t = rayEnemy(_o, _d, e); if (t < best) { best = t; hit = e; } }
  if (hostage.alive) { const t = rayHostage(_o, _d); if (t < best) { best = t; hit = 'hostage'; } }
  tracer(a.gun, _tmp.copy(_o).addScaledVector(_d, best), AGENTS[a.i].color);
  sfx.shot();
  alertRoom(_o.x, _o.z);
  alertRoom(_tmp.x, _tmp.z);
  if (hit === 'hostage') killHostage(`${AGENTS[a.i].name} a touché l’otage.`);
  else if (hit) killEnemy(hit);
}
// grenades flash : trajectoire simulée au pas fixe, donc identique pour les fantômes
function spawnGrenade(arr) {
  const mesh = holo(new THREE.SphereGeometry(0.05, 8, 6), 0xffffff, 0.5);
  scene.add(mesh);
  grenades.push({ p: new V3(arr[0], arr[1], arr[2]), v: new V3(arr[3], arr[4], arr[5]), t: 0, rest: false, mesh });
}
const _step = new V3(), _n = new V3();
function updateGrenades() {
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.t += DT;
    if (!g.rest) {
      g.v.y -= 9.8 * DT;
      _step.copy(g.v).multiplyScalar(DT);
      const len = _step.length();
      if (len > 1e-6) {
        _step.divideScalar(len);
        const h = wallHit(g.p, _step, len + 0.06);
        if (h) {
          g.p.addScaledVector(_step, Math.max(0, h.distance - 0.06));
          _n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
          g.v.reflect(_n).multiplyScalar(0.4);
        } else g.p.addScaledVector(_step, len);
      }
      if (g.p.y < 0.05) { g.p.y = 0.05; g.v.y = Math.abs(g.v.y) * 0.3; g.v.x *= 0.6; g.v.z *= 0.6; if (g.v.lengthSq() < 0.05) g.rest = true; }
    }
    g.mesh.position.copy(g.p);
    if (g.t >= FLASH_FUSE) {
      _tmp.copy(g.p).setY(Math.max(g.p.y, 0.25));
      for (const e of liveEnemies()) {
        _eye.set(e.x, 1.5, e.z);
        if (_eye.distanceTo(_tmp) < FLASH_RADIUS && hasLOS(_tmp, _eye)) {
          e.stun = STUN; e.target = null; e.seen = 0; e.eyes.material.color.setHex(0xffffff);
        }
      }
      flashBurst(g.p);
      sfx.bang();
      alertRoom(g.p.x, g.p.z);
      scene.remove(g.mesh);
      grenades.splice(i, 1);
    }
  }
}
function advanceGhost(a) {
  if (!a.alive) return;
  const fr = a.rec.frames;
  while (a.cursor < fr.length) {
    const f = fr[a.cursor];
    if (f.hold !== undefined) {
      if (goCount >= f.hold) { a.cursor++; a.waiting = false; continue; }
      a.waiting = true;
      return;
    }
    applyFrame(a, f);
    if (f.s) pendingShots.push(a);
    if (f.fb) spawnGrenade(f.fb);
    a.cursor++;
    return;
  }
}
function sampleLive(a) {
  camera.getWorldPosition(a.head); camera.getWorldQuaternion(a.hq);
  playerGun.getWorldPosition(a.gun); playerGun.getWorldQuaternion(a.gq);
  if (!a.alive) return;
  const shoot = shotQueued && !liveHolding;
  const fb = liveHolding ? null : throwQueued;
  shotQueued = false; throwQueued = null;
  if (!liveHolding) {
    const f = { h: a.head.toArray(), q: a.hq.toArray(), g: a.gun.toArray(), gq: a.gq.toArray(), s: shoot ? 1 : 0 };
    if (fb) f.fb = fb;
    liveRec.frames.push(f);
  }
  if (shoot) pendingShots.push(a);
  if (fb) spawnGrenade(fb);
}
const _eye = new V3();
function updateEnemies() {
  for (const e of enemies) {
    // renforts : arrivent par une porte au hasard, quelques secondes après l'alerte
    if (e.reinf && !e.active && assault && alertTick !== null && tick >= alertTick + e.delay) {
      e.active = true; e.g.visible = true; e.rushing = true; e.alertTick = tick;
      if (!enemies.some((o) => o.reinf && o !== e && o.active)) sfx.reinf();
    }
    if (!e.active || !e.alive) continue;
    if (e.rushing) {
      const dx = e.to[0] - e.x, dz = e.to[1] - e.z, d = Math.hypot(dx, dz);
      if (d < 0.05) e.rushing = false;
      else { const s = Math.min(d, 3.2 * DT); e.x += (dx / d) * s; e.z += (dz / d) * s; }
      if (!e.door.open && Math.hypot(e.x - e.door.x, e.z - e.door.z) < 1.2) openDoor(e.door);
      e.g.position.set(e.x, 0, e.z);
    } else if (e.pts && e.alertTick === null) {
      [e.x, e.z, e.yaw] = patrolPos(e, tick * DT);
      e.g.position.set(e.x, 0, e.z); e.g.rotation.y = e.yaw;
    }
    if (e.stun > 0) {
      e.stun -= DT;
      e.g.rotation.z = Math.sin(tick * 0.5) * 0.12;
      if (e.stun <= 0) { e.g.rotation.z = 0; e.eyes.material.color.setHex(0xff8090); }
      continue;
    }
    _eye.set(e.x, 1.5, e.z);
    const fwdX = -Math.sin(e.yaw), fwdZ = -Math.cos(e.yaw);
    let best = null, bestD = Infinity;
    for (const a of actors) {
      if (!a.alive) continue;
      const dx = a.head.x - e.x, dz = a.head.z - e.z;
      const dist = Math.hypot(dx, dz);
      if (dist > VIEW_DIST || dist >= bestD) continue;
      if (e.alertTick === null && (dx * fwdX + dz * fwdZ) / dist < FOV_COS) continue;
      if (!hasLOS(_eye, a.head)) continue;
      best = a; bestD = dist;
    }
    e.cooldown -= DT;
    if (!best) { e.target = null; e.seen = 0; continue; }
    if (best !== e.target) { e.target = best; e.seen = 0; }
    e.seen += DT;
    if (e.alertTick === null) alertRoom(e.x, e.z);
    const want = Math.atan2(-(best.head.x - e.x), -(best.head.z - e.z));
    let diff = want - e.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    e.yaw += Math.max(-4 * DT, Math.min(4 * DT, diff));
    e.g.rotation.y = e.yaw;
    if (e.seen >= e.react && e.cooldown <= 0 && Math.abs(diff) < 0.35) {
      e.cooldown = ENEMY_COOLDOWN;
      tracer(_eye, best.head, 0xff3b3b);
      sfx.enemyShot();
      alertRoom(e.x, e.z);
      killActor(best);
    }
  }
}
function openDoor(d) { d.open = true; dim(d.mesh, 0.3); applyLook(); sfx.door(); }
const playing = () => state === 'running' || state === 'replay';
function simStep() {
  tick++;
  if (state === 'replay') goCount = replayGo.filter((t) => t <= tick).length;
  pendingShots = [];
  for (const a of actors) if (!a.isLive) advanceGhost(a);
  if (liveActor) sampleLive(liveActor);
  for (const d of doors) {
    if (d.open) continue;
    if (actors.some((a) => a.alive && Math.hypot(a.head.x - d.x, a.head.z - d.z) < DOOR_RADIUS)) openDoor(d);
  }
  for (const a of pendingShots) if (a.alive) fire(a);
  if (!playing()) return;
  updateGrenades();
  updateEnemies();
  if (!playing()) return;
  const guard = enemies.find((e) => e.guard);
  if (guard.alertTick !== null && guard.alive && guard.stun <= 0 && hostage.alive && (tick - guard.alertTick) * DT >= EXEC_DELAY) {
    tracer(new V3(guard.x, 1.3, guard.z), new V3(hostage.pos.x, 0.9, hostage.pos.z), 0xff3b3b);
    sfx.enemyShot();
    killHostage('Le garde a exécuté l’otage : l’assaut a été trop lent.');
  }
  if (!playing()) return;
  const pendingReinf = assault && enemies.some((e) => e.reinf && !e.active) && alertTick !== null;
  if (liveEnemies().length === 0 && !pendingReinf && hostage.alive) endRun('win', `Otage libéré en ${(tick * DT).toFixed(1)} s.`);
  else if (liveEnemies().length === 0 && hostage.alive && alertTick === null) endRun('win', `Otage libéré en ${(tick * DT).toFixed(1)} s.`);
  else if (tick >= MAX_TICKS) endRun('fail', 'Temps écoulé.');
  else if (state === 'replay' && actors.every((a) => !a.alive || a.cursor >= a.rec.frames.length) && tick > 60 && grenades.length === 0) {
    endRun('fail', 'Fin de la rediffusion.');
  }
}

// ---------------------------------------------------------------- actions joueur
let recoil = 0;
function haptic(hand, strength, ms) {
  for (const c of controllers) {
    const src = c.userData.src;
    if (src && c.userData.hand === hand && src.gamepad && src.gamepad.hapticActuators && src.gamepad.hapticActuators[0]) {
      try { src.gamepad.hapticActuators[0].pulse(strength, ms); } catch (_) { /* pas de vibration */ }
    }
  }
}
function tryShoot() {
  if (liveHolding || !liveActor || !liveActor.alive) return;
  if (reloadT > 0 || ammo <= 0) { sfx.empty(); tryReload(); return; }
  ammo--;
  shotQueued = true;
  if (ammo === 0) setTimeout(tryReload, 150);   // rechargement automatique à vide
  recoil = 1;
  haptic('right', 0.8, 60);
}
function tryReload() {
  if (state !== 'running' || reloadT > 0 || ammo === MAG) return;
  reloadT = RELOAD_TIME;
  sfx.reload();
}
function queueThrow(origin, vel) {
  if (state !== 'running' || flashes <= 0 || liveHolding || !liveActor || !liveActor.alive) return;
  flashes--;
  throwQueued = [origin.x, origin.y, origin.z, vel.x, vel.y, vel.z];
}
function act(action) {
  ensureAudio();
  if (action === 'resetAll') { resetAll(); return; }
  switch (state) {
    case 'intro':
      if (action === 'primary') { document.getElementById('intro').style.display = 'none'; prepareRun(); }
      break;
    case 'ready':
      if (action === 'primary') startRun();
      break;
    case 'running':
      if (action === 'primary') tryShoot();
      else if (action === 'reload') tryReload();
      else if (action === 'goHold') act(liveHolding ? 'go' : 'hold');
      else if (action === 'hold' && !liveHolding) { liveHolding = true; liveRec.frames.push({ hold: goCount + 1 }); sfx.hold(); }
      else if (action === 'go') { goCount++; liveRec.goTicks.push(tick + 1); liveHolding = false; sfx.go(); }
      else if (action === 'validate') validateAgent();
      else if (action === 'redo') prepareRun();
      break;
    case 'ended':
      if (action === 'redo') prepareRun();
      else if (action === 'validate' && endInfo.kind === 'win') startReplay();
      break;
    case 'replay':
    case 'replayEnd':
      if (action === 'validate') startReplay();
      else if (action === 'redo') prepareRun();
      break;
  }
}

// ---------------------------------------------------------------- entrées bureau
const keys = {};
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.repeat) return;
  const map = { KeyG: 'goHold', KeyH: 'goHold', KeyN: 'validate', KeyR: 'redo', Space: 'primary', Backspace: 'resetAll', KeyE: 'reload' };
  if (map[e.code]) { e.preventDefault(); act(map[e.code]); }
  if (e.code === 'KeyF') {
    const o = camera.getWorldPosition(new V3());
    const d = camera.getWorldDirection(new V3());
    o.addScaledVector(d, 0.3);
    queueThrow(o, d.multiplyScalar(8).add(new V3(0, 2.5, 0)));
  }
});
addEventListener('keyup', (e) => (keys[e.code] = false));
renderer.domElement.addEventListener('mousedown', () => {
  if (renderer.xr.isPresenting) return;
  if (document.pointerLockElement !== renderer.domElement) { renderer.domElement.requestPointerLock(); if (state !== 'intro') return; }
  act('primary');
});
document.getElementById('intro').addEventListener('click', () => { renderer.domElement.requestPointerLock(); act('primary'); });
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  rig.rotation.y -= e.movementX * 0.0022;
  camera.rotation.x = Math.max(-1.4, Math.min(1.4, camera.rotation.x - e.movementY * 0.0022));
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
function canMove() {
  return (state === 'ready' || state === 'running' || state === 'replay' || state === 'replayEnd')
    && !(state === 'running' && liveHolding) && !(liveActor && !liveActor.alive);
}
const _h0 = new V3();
function moveHead(dx, dz) {
  const h = camera.getWorldPosition(_h0);
  const free = state === 'replay' || state === 'replayEnd' || rig.position.y > 1;
  const [nx, nz] = free ? [h.x + dx, h.z + dz] : collide(h.x + dx, h.z + dz);
  rig.position.x += nx - h.x; rig.position.z += nz - h.z;
}
function desktopMove(dt) {
  if (renderer.xr.isPresenting || !canMove()) return;
  let f = 0, s = 0;
  if (keys.KeyW || keys.KeyZ || keys.ArrowUp) f += 1;
  if (keys.KeyS || keys.ArrowDown) f -= 1;
  if (keys.KeyD || keys.ArrowRight) s += 1;
  if (keys.KeyA || keys.KeyQ || keys.ArrowLeft) s -= 1;
  // C : s'accroupir (passer sous la ligne de vue derrière un meuble bas)
  if (!renderer.xr.isPresenting) camera.position.y += ((keys.KeyC || keys.ControlLeft ? 0.95 : 1.65) - camera.position.y) * Math.min(1, dt * 12);
  if (!f && !s) return;
  const y = rig.rotation.y, sp = MOVE_SPEED * dt * (keys.ShiftLeft ? 0.5 : 1);
  moveHead((-Math.sin(y) * f + Math.cos(y) * s) * sp, (-Math.cos(y) * f - Math.sin(y) * s) * sp);
}

// ---------------------------------------------------------------- aide des manettes (VR)
// Un petit schéma flotte au-dessus de chaque manette et rappelle l'action de chaque bouton.
let helpVisible = true, lastHelpKey = '';
function makeHelpPanel() {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 380;
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.077), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false }));
  m.renderOrder = 11;
  m.position.set(0, 0.075, 0.03);   // juste au-dessus de la main
  m.rotation.x = -0.75;             // incliné vers les yeux
  m.userData = { c, tex };
  return m;
}
const helpPanels = { left: makeHelpPanel(), right: makeHelpPanel() };
function helpLabels() {
  const run = state === 'running';
  const trig = state === 'ready' ? 'démarrer' : run ? 'tirer' : '—';
  const xLbl = run ? (current < 2 ? 'agent suivant' : 'terminer')  : state === 'ended' && endInfo && endInfo.kind === 'win' ? 'rediffusion' : state.startsWith('replay') ? 'relancer' : '—';
  const yLbl = state === 'replay' || state === 'replayEnd' ? 'retour au jeu' : state === 'intro' ? '—' : 'recommencer';
  return {
    left: {
      title: 'MAIN GAUCHE',
      rows: [
        ['Stick', 'se déplacer'],
        ['Gâchette', run ? `flash : serrer, lancer (${flashes})` : '—'],
        ['X', xLbl],
        ['Y', yLbl],
        ['Y maintenu', 'tout effacer'],
        ['Clic stick', 'masquer l’aide'],
      ],
    },
    right: {
      title: 'MAIN DROITE',
      rows: [
        ['Gâchette', trig],
        ['A', run ? (liveHolding ? 'GO ! (tout le monde part)' : 'en position (attendre)') : '—'],
        ['Munitions', run ? (reloadT > 0 ? 'rechargement…' : `${ammo}/${MAG} (auto à vide)`) : '—'],
        ['Stick', 'tourner'],
      ],
    },
  };
}
function drawControllerIcon(g, hand, x, y) {
  // schéma de manette Quest : anneau, face, stick et deux boutons
  g.strokeStyle = '#22d3ee'; g.lineWidth = 4;
  g.beginPath(); g.ellipse(x, y, 62, 70, 0, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(34,211,238,0.12)'; g.fill();
  const left = hand === 'left';
  const stick = [x + (left ? -20 : 20), y - 18];
  const b1 = [x + (left ? 22 : -22), y + 22], b2 = [x + (left ? 30 : -30), y - 8];
  g.beginPath(); g.arc(stick[0], stick[1], 18, 0, 7); g.stroke();
  g.fillStyle = '#22d3ee';
  g.font = 'bold 22px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [p, l] of [[b1, left ? 'X' : 'A'], [b2, left ? 'Y' : 'B']]) {
    g.beginPath(); g.arc(p[0], p[1], 14, 0, 7); g.stroke();
    g.fillText(l, p[0], p[1] + 1);
  }
  g.font = '16px system-ui'; g.fillText('gâchette ▲', x, y - 88);
  g.textAlign = 'left';
}
function drawHelp(hand, data) {
  const { c, tex } = helpPanels[hand].userData;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(2,8,18,0.82)';
  g.beginPath(); g.roundRect(0, 0, c.width, c.height, 26); g.fill();
  g.strokeStyle = 'rgba(34,211,238,0.5)'; g.lineWidth = 3; g.stroke();
  drawControllerIcon(g, hand, 100, 210);
  g.fillStyle = '#ffffff'; g.font = 'bold 26px system-ui'; g.textBaseline = 'alphabetic';
  g.fillText(data.title, 190, 46);
  data.rows.forEach(([k, v], i) => {
    const y = 96 + i * 48;
    g.fillStyle = '#22d3ee'; g.font = 'bold 25px system-ui';
    g.fillText(k, 190, y, 140);
    g.fillStyle = v === '—' ? '#4b6475' : '#d8f6ff'; g.font = '25px system-ui';
    g.fillText(v, 335, y, 290);
  });
  tex.needsUpdate = true;
}
function updateHelp() {
  helpPanels.left.visible = helpPanels.right.visible = helpVisible && renderer.xr.isPresenting;
  if (!helpPanels.left.visible) return;
  const d = helpLabels();
  const key = JSON.stringify(d);
  if (key === lastHelpKey) return;
  lastHelpKey = key;
  drawHelp('left', d.left);
  drawHelp('right', d.right);
}

// ---------------------------------------------------------------- entrées VR
const controllers = [0, 1].map((i) => {
  const c = renderer.xr.getController(i);
  rig.add(c);
  c.userData.prev = [];
  c.userData.hist = [];
  c.addEventListener('connected', (e) => {
    c.userData.src = e.data;
    c.userData.hand = e.data.handedness;
    if (e.data.handedness === 'right') {
      c.add(playerGun);
      playerGun.position.set(0, -0.02, 0.05);
      playerGun.rotation.set(0, 0, 0);
      laser.visible = true;
    } else c.add(heldFlash);
    c.add(helpPanels[e.data.handedness === 'right' ? 'right' : 'left']);
  });
  c.addEventListener('disconnected', () => { c.userData.src = null; });
  return c;
});
renderer.xr.addEventListener('sessionstart', () => {
  ensureAudio();
  document.getElementById('intro').style.display = 'none';
  if (state === 'intro') prepareRun(); else placeRig(...AGENTS[current].spawn, AGENTS[current].yaw);
});
renderer.xr.addEventListener('sessionend', () => { gunToDesktop(); camera.position.set(0, 1.65, 0); });
let snapReady = true;
const _fw = new V3();
function pollXR(dt) {
  if (!renderer.xr.isPresenting) return;
  const now = performance.now();
  for (const c of controllers) {
    const src = c.userData.src;
    if (!src || !src.gamepad) continue;
    const gp = src.gamepad, prev = c.userData.prev;
    const pressed = (i) => gp.buttons[i] && gp.buttons[i].pressed;
    const edge = (i) => pressed(i) && !prev[i];
    const released = (i) => !pressed(i) && prev[i];
    if (c.userData.hand === 'right') {
      if (edge(0)) act('primary');
      if (edge(1)) act('reload');
      if (edge(4)) act('goHold');
      const ax = gp.axes[2] || 0;
      if (Math.abs(ax) > 0.7 && snapReady) {
        snapReady = false;
        const h0 = camera.getWorldPosition(new V3());
        rig.rotation.y -= Math.sign(ax) * Math.PI / 6;
        rig.updateMatrixWorld(true);
        rig.position.add(h0.sub(camera.getWorldPosition(new V3())));
      } else if (Math.abs(ax) < 0.3) snapReady = true;
    } else {
      // historique de position de la main gauche pour la vitesse du lancer
      const p = c.getWorldPosition(new V3());
      c.userData.hist.push({ p, t: now });
      while (c.userData.hist.length > 8) c.userData.hist.shift();
      if (edge(0) && state === 'running' && flashes > 0) heldFlash.visible = true;
      if (released(0) && heldFlash.visible) {
        heldFlash.visible = false;
        const h = c.userData.hist, a = h[0], b = h[h.length - 1];
        const secs = Math.max(0.016, (b.t - a.t) / 1000);
        const vel = b.p.clone().sub(a.p).divideScalar(secs).multiplyScalar(1.4);
        if (vel.length() > 14) vel.setLength(14);
        queueThrow(p, vel);
      }
      if (edge(4)) act('validate');
      if (edge(5)) { c.userData.yDown = now; c.userData.yLong = false; }
      if (pressed(5) && !c.userData.yLong && now - c.userData.yDown > 1500) { c.userData.yLong = true; act('resetAll'); haptic('left', 1, 200); }
      if (released(5) && !c.userData.yLong) act('redo');
      if (edge(3)) helpVisible = !helpVisible;
      const x = gp.axes[2] || 0, y = gp.axes[3] || 0;
      if (canMove() && Math.hypot(x, y) > 0.15) {
        camera.getWorldDirection(_fw); _fw.y = 0; _fw.normalize();
        const sp = MOVE_SPEED * dt;
        moveHead((_fw.x * -y + -_fw.z * x) * sp, (_fw.z * -y + _fw.x * x) * sp);
      }
    }
    c.userData.prev = gp.buttons.map((bt) => bt.pressed);
  }
}

// ---------------------------------------------------------------- HUD
const hudEl = document.getElementById('hud');
const mapEl = document.getElementById('map');
const vrCanvas = document.createElement('canvas');
vrCanvas.width = 1024; vrCanvas.height = 470;
const vrTex = new THREE.CanvasTexture(vrCanvas);
const vrHud = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.23), new THREE.MeshBasicMaterial({ map: vrTex, transparent: true, depthTest: false }));
vrHud.position.set(0, -0.26, -0.75);
vrHud.rotation.x = -0.3;
vrHud.renderOrder = 10;
camera.add(vrHud);
let lastHud = '';
function hudLines() {
  const vr = renderer.xr.isPresenting;
  const ag = AGENTS[current];
  const k = vr
    ? { shoot: 'Gâchette D', fl: 'Gâchette G', go: 'A', val: 'X', redo: 'Y', all: 'Y maintenu', start: 'Gâchette D' }
    : { shoot: 'Clic', fl: 'F', go: 'G', val: 'N', redo: 'R', all: 'Retour arrière', start: 'Clic / Espace' };
  const ghosts = AGENTS.slice(0, current).filter((_, i) => recordings[i]).map((a) => a.name).join(', ') || 'aucun';
  const act = enemies.filter((e) => e.active);
  const alive = act.filter((e) => e.alive).length;
  const reinfIn = enemies.some((e) => e.reinf && e.active && e.alive);
  const guard = enemies.find((e) => e.guard);
  const alert = guard.alertTick !== null && hostage.alive && guard.alive
    ? `⚠ OTAGE EN DANGER : ${Math.max(0, EXEC_DELAY - (tick - guard.alertTick) * DT).toFixed(1)} s${guard.stun > 0 ? ' (garde aveuglé)' : ''}`
    : reinfIn ? '⚠ RENFORTS EN APPROCHE' : alertTick !== null ? '⚠ ALERTE' : 'Discrétion';
  switch (state) {
    case 'intro': return ['BREACH', `${k.start} pour commencer`];
    case 'ready': return [
      `AGENT ${ag.name.toUpperCase()} (${current + 1}/3) — en position`,
      `Fantômes : ${ghosts} · vue plan : murs transparents`,
      current === ASSAULT_AGENT ? '⚠ ASSAUT FINAL : patrouilles décalées, renforts possibles' : 'Ennemis prévisibles : préparez le terrain',
      `${k.start} : lancer l’enregistrement`,
      `${k.redo} : recommencer · ${k.all} : tout effacer`,
    ];
    case 'running': return [
      `● REC ${ag.name} ${(tick * DT).toFixed(1)} s · Ennemis ${alive}/${act.length} · Go ${goCount}`,
      liveHolding ? `⏸ EN POSITION — ${k.go} : GO !` : alert,
      `Munitions ${reloadT > 0 ? 'rechargement…' : `${ammo}/${MAG}`}${ammo === 0 && reloadT <= 0 ? ' — VIDE !' : ''} · Flash ${flashes}`,
      `${k.shoot} tirer · ${k.fl} flash · ${k.go} ${liveHolding ? 'GO !' : 'en position'}`,
      `${k.val} : ${current < 2 ? 'agent suivant' : 'terminer'} · ${k.redo} : recommencer${vr ? '' : ' · C : s’accroupir'}`,
    ];
    case 'ended': return [
      endInfo.kind === 'win' ? '✔ MISSION RÉUSSIE' : '✕ ÉCHEC',
      endInfo.msg,
      endInfo.kind === 'win' ? `${k.val} : revoir l’assaut · ${k.redo} : refaire ${ag.name}` : `${k.redo} : refaire ${ag.name}`,
      `${k.all} : tout recommencer`,
    ];
    case 'replay': return [`▶ REDIFFUSION ${(tick * DT).toFixed(1)} s`, alert, `${k.val} : relancer · ${k.redo} : retour au jeu`];
    case 'replayEnd': return [endInfo.kind === 'win' ? '✔ ' + endInfo.msg : endInfo.msg, `${k.val} : revoir · ${k.redo} : retour au jeu`];
  }
  return [];
}
function updateHud() {
  const lines = hudLines();
  const txt = lines.join('\n');
  if (txt === lastHud) return;
  lastHud = txt;
  hudEl.innerHTML = lines.map((l, i) => `<div class="${i === 0 ? 'h' : ''}${l.startsWith('⚠') ? ' w' : ''}">${l}</div>`).join('');
  const g = vrCanvas.getContext('2d');
  g.clearRect(0, 0, 1024, 470);
  g.fillStyle = 'rgba(2,8,18,0.8)';
  g.beginPath(); g.roundRect(0, 0, 1024, 470, 28); g.fill();
  lines.forEach((l, i) => {
    g.fillStyle = i === 0 ? '#ffffff' : l.startsWith('⚠') ? '#ff6b6b' : '#bdf4ff';
    g.font = `${i === 0 ? 'bold 44' : '34'}px system-ui, sans-serif`;
    g.fillText(l, 32, 64 + i * 86, 960);
  });
  vrTex.needsUpdate = true;
}
function drawMap() {
  if (renderer.xr.isPresenting) return;
  const g = mapEl.getContext('2d');
  const W = mapEl.width, s = W / 26, tx = (x) => W / 2 + x * s, tz = (z) => W / 2 + z * s;
  g.clearRect(0, 0, W, W);
  g.fillStyle = 'rgba(2,6,14,0.8)'; g.fillRect(0, 0, W, W);
  g.fillStyle = '#06263a'; g.fillRect(tx(-8), tz(-6), 16 * s, 12 * s);
  g.fillStyle = '#22d3ee';
  for (const b of wallBoxes) g.fillRect(tx(b.minX), tz(b.minZ), (b.maxX - b.minX) * s, (b.maxZ - b.minZ) * s);
  for (const d of doors) { g.fillStyle = d.open ? '#4ade80' : '#fb923c'; g.fillRect(tx(d.box.minX), tz(d.box.minZ), (d.box.maxX - d.box.minX) * s + 1, (d.box.maxZ - d.box.minZ) * s + 1); }
  if (state !== 'running') {   // pendant l'enregistrement, la carte ne montre plus les ennemis
    g.fillStyle = hostage.alive ? '#facc15' : '#555';
    g.beginPath(); g.arc(tx(hostage.pos.x), tz(hostage.pos.z), 4, 0, 7); g.fill();
    for (const e of enemies) {
      if (!e.active) continue;
      g.strokeStyle = g.fillStyle = e.alive ? '#ef4444' : '#555';
      g.beginPath(); g.arc(tx(e.x), tz(e.z), 4, 0, 7); g.fill();
      if (e.alive) { g.beginPath(); g.moveTo(tx(e.x), tz(e.z)); g.lineTo(tx(e.x - Math.sin(e.yaw)), tz(e.z - Math.cos(e.yaw))); g.stroke(); }
      if (e.pts) {
        g.setLineDash([3, 3]); g.strokeStyle = '#ef444488';
        g.beginPath(); e.pts.forEach((p, i) => (i ? g.lineTo(tx(p[0]), tz(p[1])) : g.moveTo(tx(p[0]), tz(p[1])))); g.closePath(); g.stroke();
        g.setLineDash([]);
      }
    }
  }
  for (const a of actors) {
    g.fillStyle = a.alive ? AGENTS[a.i].css : '#555';
    g.beginPath(); g.arc(tx(a.head.x), tz(a.head.z), 4, 0, 7); g.fill();
    g.font = 'bold 10px system-ui'; g.fillText(AGENTS[a.i].name[0], tx(a.head.x) + 5, tz(a.head.z) - 5);
  }
  if (!liveActor || state === 'ready') {
    const h = camera.getWorldPosition(_tmp);
    g.strokeStyle = '#fff'; g.beginPath(); g.arc(tx(h.x), tz(h.z), 4, 0, 7); g.stroke();
  }
}

// ---------------------------------------------------------------- boucle
const clock = new THREE.Clock();
let acc = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  pollXR(dt);
  desktopMove(dt);
  if (reloadT > 0) { reloadT -= dt; if (reloadT <= 0) { reloadT = 0; ammo = MAG; } }
  recoil = Math.max(0, recoil - dt * 8);
  gunModel.position.z = recoil * 0.05;
  gunModel.rotation.x = recoil * 0.25;
  gunModel.rotation.z = reloadT > 0 ? Math.sin((reloadT / RELOAD_TIME) * Math.PI) * 0.9 : 0;
  if (playing()) {
    acc += dt;
    let n = 0;
    while (acc >= DT && n++ < 8 && playing()) { simStep(); acc -= DT; }
  } else acc = 0;
  for (const a of actors) if (!a.isLive) updateGhostVisual(a);
  for (const d of doors) d.pivot.rotation.y += ((d.open ? d.swing : 0) - d.pivot.rotation.y) * Math.min(1, dt * 10);
  updateFx(dt);
  scan.position.y = (clock.elapsedTime * 0.5) % WALL_H;
  setXray(state !== 'running');
  vrHud.visible = renderer.xr.isPresenting && state !== 'intro';
  playerGun.visible = state !== 'replay' && state !== 'replayEnd';
  updateHud();
  updateHelp();
  drawMap();
  renderer.render(scene, camera);
});

// accès debug / tests
window.__breach = {
  act, recordings, enemies, killLog, hostage, rig, camera, doors,
  get state() { return state; }, get tick() { return tick; }, get actors() { return actors; },
  get ammo() { return ammo; }, get endInfo() { return endInfo; }, setCurrent(i) { current = i; }, setReact(v) { reactBase = v; },
  help: helpPanels, drawNow() { const d = helpLabels(); drawHelp('left', d.left); drawHelp('right', d.right); },
  throwAt(o, v) { queueThrow(new V3(...o), new V3(...v)); },
};
