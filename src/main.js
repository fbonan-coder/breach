// BREACH — prototype : libération d'otage en équipe. On planifie l'assaut sur une maquette vue de haut,
// puis on joue un agent pendant que les autres exécutent le plan. three.js + WebXR, un seul fichier HTML. Style hologramme.
import * as THREE from 'three';
import { createParticles } from './particles.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// personnages low poly (GLB intégrés dans le fichier HTML)
import herosUrl from '../assets/heros.glb';
import mechantUrl from '../assets/mechant.glb';
import otageUrl from '../assets/otage.glb';
import pistoletUrl from '../assets/pistolet.glb';
import fusilUrl from '../assets/fusil.glb';
// bruitages (fichiers WAV fournis, intégrés au HTML)
import snd_pistolet from '../assets/sounds/pistolet.wav';
import snd_ak47 from '../assets/sounds/ak47.wav';
import snd_explode1 from '../assets/sounds/explode1.wav';
import snd_explode2 from '../assets/sounds/explode2.wav';
import snd_explode3 from '../assets/sounds/explode3.wav';
import snd_hit1 from '../assets/sounds/hit1.wav';
import snd_hit2 from '../assets/sounds/hit2.wav';
import snd_ric1 from '../assets/sounds/ric1.wav';
import snd_ric2 from '../assets/sounds/ric2.wav';
import snd_ric3 from '../assets/sounds/ric3.wav';
import snd_ric4 from '../assets/sounds/ric4.wav';
import snd_ric5 from '../assets/sounds/ric5.wav';
import snd_metal1 from '../assets/sounds/metal1.wav';
import snd_wood1 from '../assets/sounds/wood1.wav';
import snd_wood2 from '../assets/sounds/wood2.wav';
import snd_step_dirt1 from '../assets/sounds/step_dirt1.wav';
import snd_step_dirt2 from '../assets/sounds/step_dirt2.wav';
import snd_w_clipin from '../assets/sounds/w_clipin.wav';
import snd_w_empty from '../assets/sounds/w_empty.wav';
import snd_die1 from '../assets/sounds/die1.wav';

// ---------------------------------------------------------------- constantes
const DT = 1 / 60;                 // pas de simulation fixe (déterminisme des fantômes)
const MAX_TICKS = 60 * 150;
const ENEMY_COOLDOWN = 0.9;
const VIEW_DIST = 20;
const FOV_COS = Math.cos(THREE.MathUtils.degToRad(60));
const MOVE_SPEED = 2.4;
const DOOR_RADIUS = 0.75;
const MAG = 8, RELOAD_TIME = 1.2, FLASHES = 1;
// ---- boutique : armes, équipement, tenues ; l'argent se gagne en cassant les caissettes et en réussissant les missions
const WEAPONS = {
  pistolets: { name: 'Pistolets', desc: '8 balles, tir coup par coup', price: 0, mag: 8, reload: 1.2, speed: 38, pellets: 1 },
  revolvers: { name: 'Revolvers', desc: '6 balles très rapides, rechargement lent', price: 150, mag: 6, reload: 1.6, speed: 70, pellets: 1, color: 0xffd28a },
  rafale: { name: 'Pistolets-mitrailleurs', desc: '16 balles, gâchette maintenue : rafale', price: 250, mag: 16, reload: 1.5, speed: 38, pellets: 1, auto: 8 },
  pompe: { name: 'Fusils à pompe', desc: '4 cartouches, 6 plombs dispersés', price: 350, mag: 4, reload: 1.7, speed: 32, pellets: 6, spread: 0.075 },
  laser: { name: 'Pistolets laser', desc: '12 tirs quasi instantanés', price: 450, mag: 12, reload: 1.2, speed: 120, pellets: 1, color: 0x22d3ee },
  paintball: { name: 'Lanceurs de paintball', desc: '20 billes orange en rafale lente', price: 200, mag: 20, reload: 1.3, speed: 30, pellets: 1, auto: 5, color: 0xff7a1a },
  magnums: { name: 'Magnums', desc: '7 balles lourdes et rapides', price: 300, mag: 7, reload: 1.4, speed: 60, pellets: 1, color: 0xffb020 },
  scies: { name: 'Canons sciés', desc: '2 cartouches, 9 plombs très dispersés', price: 300, mag: 2, reload: 1.3, speed: 30, pellets: 9, spread: 0.11 },
  uzis: { name: 'Micro-Uzis', desc: '24 balles, rafale très rapide, imprécise', price: 400, mag: 24, reload: 1.6, speed: 38, pellets: 1, auto: 12, spread: 0.03 },
  plasma: { name: 'Pistolets à plasma', desc: '10 tirs violets, rafale lente', price: 550, mag: 10, reload: 1.1, speed: 50, pellets: 1, auto: 4, color: 0xd946ef },
  rail: { name: 'Fusils à impulsion', desc: '3 tirs instantanés, rechargement long', price: 700, mag: 3, reload: 2.0, speed: 220, pellets: 1, color: 0xf0f9ff },
};
// peintures des pistolets que vous tenez (visuel seulement)
const PAINTS = {
  holo: { name: 'Hologramme', price: 0, c: 0x67e8f9, op: 0.25 },
  noir: { name: 'Noir mat', price: 60, c: 0x1c1f24, op: 0.95 },
  chrome: { name: 'Chrome', price: 120, c: 0xc8d0da, op: 0.95 },
  or: { name: 'Or', price: 250, c: 0xe0b040, op: 0.95 },
  rose: { name: 'Rose bonbon', price: 100, c: 0xff6fb5, op: 0.9 },
  camo: { name: 'Vert camouflage', price: 100, c: 0x4a6a30, op: 0.95 },
  carmin: { name: 'Rouge carmin', price: 100, c: 0xb3122e, op: 0.95 },
  neon: { name: 'Vert néon', price: 150, c: 0x39ff14, op: 0.6 },
  arctique: { name: 'Blanc arctique', price: 120, c: 0xf2f6fa, op: 0.95 },
  violet: { name: 'Violet galaxie', price: 180, c: 0x7c3aed, op: 0.85 },
};
const GEAR = {
  gilet: { name: 'Gilet pare-balles', desc: 'encaisse une balle de plus (4 vies)', price: 200 },
  chargeurs: { name: 'Chargeurs étendus', desc: '+50 % de munitions par chargeur', price: 150 },
  flash: { name: 'Grenade flash en plus', desc: 'deux flashs par mission', price: 100 },
};
const OUTFITS = {
  standard: { name: 'Tenue d’intervention', price: 0, c: null },
  nuit: { name: 'Commando de nuit', price: 80, c: [0x141519, 0x24272d] },
  camo: { name: 'Camouflage', price: 120, c: [0x3b4a2a, 0x6b6a3a] },
  arctique: { name: 'Arctique', price: 120, c: [0xc8cfd8, 0x8fa8bc] },
  costume: { name: 'Costume trois-pièces', price: 180, c: [0x1c2230, 0xe8e4da] },
  neon: { name: 'Néon', price: 220, c: [0x101018, 0xff2fd0] },
  or: { name: 'Plaqué or', price: 500, c: [0x6a5420, 0xd4a83a] },
  pompier: { name: 'Rouge pompier', price: 100, c: [0x2a2c30, 0xc0281e] },
  marine: { name: 'Bleu marine', price: 90, c: [0x16213a, 0x2f5a9a] },
  desert: { name: 'Désert', price: 110, c: [0x8a7550, 0xc9a77c] },
  violet: { name: 'Violet', price: 130, c: [0x241838, 0x7c3aed] },
  corail: { name: 'Corail', price: 130, c: [0x30343a, 0xff7a5c] },
  blanc: { name: 'Tout blanc', price: 160, c: [0xdfe3e8, 0xf7f8fa] },
  rose: { name: 'Rose', price: 140, c: [0x3a2430, 0xff8fc8] },
  kaki: { name: 'Kaki', price: 90, c: [0x3e4230, 0x737a4a] },
};
const SAVE = (() => {
  const d = { money: 0, owned: ['pistolets', 'standard', 'p:holo'], weapon: 'pistolets', outfit: 'standard', paint: 'holo', custom: [0x0e1014, 0x1a3c3a], gear: {} };
  try { const j = JSON.parse(localStorage.getItem('breach_save') || 'null'); if (j) Object.assign(d, j); } catch (_) { /* stockage indisponible */ }
  return d;
})();
function saveGame() { try { localStorage.setItem('breach_save', JSON.stringify(SAVE)); } catch (_) { /* stockage indisponible */ } }
const gearNow = () => ({ weapon: SAVE.weapon, gilet: !!SAVE.gear.gilet, chargeurs: !!SAVE.gear.chargeurs, flash: !!SAVE.gear.flash });
let runGear = gearNow();
const W_ = () => WEAPONS[runGear.weapon] || WEAPONS.pistolets;
const magSize = () => Math.ceil(W_().mag * (runGear.chargeurs ? 1.5 : 1));
const reloadTime = () => W_().reload;
const maxHpLive = () => (runGear.gilet ? 4 : 3);
const FLASH_FUSE = 1.0, FLASH_RADIUS = 7, STUN = 3.5;
const AI_REACT = 0.35, AI_COOLDOWN = 0.3, AI_SPEED = 2.0, AI_FOV_COS = Math.cos(THREE.MathUtils.degToRad(75));
const PLAN_SCALE = 14;             // en VR, la maquette est vue 14 fois plus petite

const AGENTS = [
  { name: 'Alpha', color: 0x3b82f6, css: '#3b82f6', spawn: [0, 0], yaw: 0 },
  { name: 'Bravo', color: 0x22c55e, css: '#22c55e', spawn: [0, 0], yaw: 0 },
  { name: 'Charlie', color: 0xf59e0b, css: '#f59e0b', spawn: [0, 0], yaw: 0 },
];

// ---------------------------------------------------------------- niveaux
const WALL_H = 2.7, WT = 0.2;
const seg = (x1, z1, x2, z2) => [(x1 + x2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1) + WT, Math.abs(z2 - z1) + WT, WALL_H];
const PI = Math.PI;
// ---- étages : plateformes surélevées (h) et escaliers (rampe de h0 à h1 le long d'un axe)
// Y(x, z) : hauteur du sol à cet endroit (0 partout sans étage)
function Y(x, z) {
  if (!L || (!L.heights && !L.stairs)) return 0;
  for (const s of L.stairs || []) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) {
    const t = s.axis === 'x' ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0);
    return s.h0 + (s.h1 - s.h0) * Math.max(0, Math.min(1, t));
  }
  let h = 0;
  for (const p of L.heights || []) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) h = Math.max(h, p.h);
  return h;
}
// mur posé sur un étage : comme seg(), mais part de la hauteur y0
const segH = (x1, z1, x2, z2, y0) => [...seg(x1, z1, x2, z2).slice(0, 4), WALL_H, y0];
// bord d'étage : la dalle vue d'en bas, plus un garde-corps d'1 m ; épais, donc indestructible
const edge = (x1, z1, x2, z2, h) => [(x1 + x2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1) + 0.45, Math.abs(z2 - z1) + 0.45, h + 1.0];
// fenêtre : allège (0 → 0,95 m), vitre, linteau (2,05 m → plafond) ; on voit et on tire au travers, on ne passe pas
const win = (x1, z1, x2, z2, y0 = 0) => ({ win: true, x1, z1, x2, z2, y0 });
const wp = (x, z, aim = null, hold = false, flash = false) => ({ x, z, aim, hold, flash });
const LEVELS = [
  { // 1 — seul, une pièce
    name: 'Niveau 1 · Seul', short: 'Seul, une pièce',
    agents: 1, react: 1.1, surprise: 1.6, exec: 10,
    bounds: [-4, 4, -3, 3],
    rooms: [{ x0: -4, x1: 4, z0: -3, z1: 3, name: 'la pièce' }],
    walls: [
      seg(-4, -3, 4, -3), seg(-4, 3, -0.5, 3), seg(0.5, 3, 4, 3), seg(-4, -3, -4, 3), seg(4, -3, 4, 3),
    ],
    furniture: [{ type: 'table', x: 1.3, z: 0.3 }, { type: 'chaise', x: 1.3, z: -0.38 }, { type: 'chaise', x: 1.3, z: 1.0, r: 2 }, { type: 'armoire', x: -3.68, z: 0.8, r: 1 }, { type: 'plante', x: -3.6, z: 2.6 }],
    doors: [{ x: 0, z: 3, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud' }],
    enemies: [
      { x: -2.2, z: -1.4, face: [-3, -2.2], guard: true },
      { x: 2.6, z: -1.8, face: [-1, 1] },     // surveille la porte
      { x: 2.9, z: 1.7, face: [3.5, -2] },    // regarde ailleurs
    ],
    hostage: [-3, -2.2],
    spots: [[-3, -2.2, -2.2, -1.4], [-2.8, 2.2, -2.0, 1.4]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    props: [{ type: 'caisse', x: -0.8, z: -2.4 }, { type: 'caisse', x: 3.3, z: 0.5 }, { type: 'baril', x: 3.4, z: -2.6 }],
    spawns: [[0, 5, 0]],
    plans: [[wp(0, 3.6, [0, 0]), wp(0, 2.2, [2.9, 1.2]), wp(-0.3, 1.2, [-2.2, -1.4]), wp(-2.1, -1.6, [-3, -2.2])]],
  },
  { // 2 — seul, une grande pièce avec une alcôve, des piliers et deux entrées
    name: 'Niveau 2 · Seul, la grande salle', short: 'Seul, une grande salle avec alcôve',
    agents: 1, react: 1.0, surprise: 1.5, exec: 10,
    bounds: [-5, 5, -4, 4],
    rooms: [
      { x0: -5, x1: -2, z0: -4, z1: -1.5, name: 'l’alcôve de l’otage' },   // pièce à part : le garde n'entend pas la grande salle
      { x0: -5, x1: 5, z0: -4, z1: 4, name: 'la grande salle' },
    ],
    walls: [
      seg(-5, -4, 5, -4), seg(-5, -4, -5, 4),
      seg(-5, 4, -4, 4), seg(-3, 4, 5, 4),                 // porte sud (x = -3,5)
      seg(5, -4, 5, 0.5), seg(5, 1.5, 5, 4),               // porte est (z = 1)
      seg(-2, -4, -2, -1.5), seg(-5, -1.5, -3.2, -1.5),    // alcôve, entrée en (-2,6 ; -1,5)
      [1, 0, 0.6, 0.6, WALL_H], [-0.6, 2.2, 0.6, 0.6, WALL_H],   // piliers
      [2.6, -2.6, 1.6, 0.5, 1.0],                          // comptoir
    ],
    doors: [
      { x: -3.5, z: 4, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud' },
      { x: 5, z: 1, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
    ],
    enemies: [
      { x: -3.2, z: -2.6, face: [-4.2, -3.2], guard: true },
      { x: -0.6, z: -2.8, face: [-3.5, 4] },
      { x: 3.4, z: -1.4, face: [5, 1] },
      { path: [[-1.4, 0.9], [3.6, 0.9]], speed: 0.9 },
      { x: 2.8, z: 3.0, face: [-3.5, 4] },
    ],
    hostage: [-4.2, -3.2],
    spots: [[-4.2, -3.2, -3.2, -2.6], [-4.4, -0.6, -3.4, -0.4]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    props: [{ type: 'caisse', x: -4.2, z: 2.8 }, { type: 'caisse', x: 3.9, z: 2.7 }, { type: 'baril', x: 3.8, z: -3.3 }, { type: 'caisse', x: 0.4, z: -2.9 }],
    furniture: [{ type: 'canape', x: 0.6, z: 3.4, r: 2 }, { type: 'plante', x: 4.55, z: -1.0 }, { type: 'chaise', x: 2.0, z: -1.95, r: 2 }, { type: 'table', x: -4.2, z: 0.6, r: 1 }, { type: 'chaise', x: -3.55, z: 0.6, r: 3 }],
    spawns: [[-3.5, 6, 0]],
    plans: [[wp(-3.5, 4.8, [-3.5, 0]), wp(-3.5, 3.0, [2.8, 3.0]), wp(-3.0, 1.0, [1.5, 0.9]), wp(-2.6, -0.5, [-0.6, -2.8]), wp(-2.6, -1.9, [-3.2, -2.6]), wp(-3.4, -2.6, [-4.2, -3.2])]],
  },
  { // 3 — seul, un couloir qui dessert quatre pièces
    name: 'Niveau 3 · Seul, le couloir', short: 'Seul, un couloir et quatre pièces',
    agents: 1, react: 0.95, surprise: 1.4, exec: 10,
    bounds: [-6, 6, -5, 5],
    rooms: [
      { x0: 3, x1: 6, z0: -5, z1: -1, name: 'le bureau de l’otage' },
      { x0: -6, x1: 3, z0: -5, z1: -1, name: 'le hall' },
      { x0: -1, x1: 1, z0: -1, z1: 5, name: 'le couloir' },
      { x0: -6, x1: -1, z0: -1, z1: 5, name: 'la salle ouest' },
      { x0: 1, x1: 6, z0: -1, z1: 5, name: 'la salle est' },
    ],
    walls: [
      seg(-6, -5, 6, -5), seg(-6, -5, -6, 5), seg(6, -5, 6, 1.5), seg(6, 2.5, 6, 5),
      seg(-6, 5, -0.5, 5), seg(0.5, 5, 6, 5),                       // porte sud au bout du couloir
      seg(-6, -1, -1, -1), seg(1, -1, 6, -1),                       // le couloir débouche sur le hall
      seg(-1, -1, -1, 1.5), seg(-1, 2.5, -1, 5),                    // passage vers la salle ouest
      seg(1, -1, 1, 3), seg(1, 4, 1, 5),                            // passage vers la salle est
      seg(3, -5, 3, -3.5), seg(3, -2.5, 3, -1),                     // entrée du bureau
      [-2.5, -3, 0.6, 0.6, WALL_H],                                 // pilier du hall
      [3.4, 1.2, 1.4, 0.5, 1.0],                                    // comptoir (salle est)
    ],
    doors: [
      { x: 0, z: 5, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud' },
      { x: 6, z: 2, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
    ],
    enemies: [
      { x: 4.4, z: -3.6, face: [5.2, -4.2], guard: true },
      { x: -0.2, z: -3.2, face: [0, 2] },                           // surveille le couloir de bout en bout
      { path: [[-5, -4.2], [2.2, -4.2]], speed: 1.0 },
      { x: -4.5, z: 3.6, face: [-1, 2] },
      { x: -5, z: 1.2, face: [-1, 2] },
      { x: 4.5, z: 3.8, face: [1, 3.5] },
    ],
    hostage: [5.2, -4.2],
    spots: [[5.2, -4.2, 4.4, -3.6], [-2.0, -0.4, -2.6, 0.3], [2.0, 4.2, 2.8, 3.5]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    props: [
      { type: 'baril', x: 1.5, z: -4.4 }, { type: 'baril', x: 5.3, z: 4.4 },
      { type: 'caisse', x: -2.2, z: 4.2 }, { type: 'caisse', x: 5.2, z: 0.2 }, { type: 'caisse', x: -4.8, z: -2.0 },
    ],
    furniture: [{ type: 'bureau', x: 4.8, z: -2.0 }, { type: 'table', x: -3.5, z: 2.6 }, { type: 'chaise', x: -3.5, z: 2.0 }, { type: 'chaise', x: -3.5, z: 3.25, r: 2 }, { type: 'armoire', x: 5.65, z: 3.3, r: 3 }, { type: 'plante', x: -5.6, z: -4.6 }],
    spawns: [[0, 7.2, 0]],
    plans: [[
      wp(0, 5.8, [0, 0]), wp(0, 3.6, [-0.2, -3.2]), wp(0, 3.5, [4.5, 3.8]), wp(0, 2.0, [-4.5, 3.6]), wp(-1.7, 2.0, [-4.5, 3.2]), wp(-1.7, 1.8, [-5, 1.2]), wp(0, 1.6, [0, -2]),
      wp(0, -0.6, [-2, -4.2]), wp(2.2, -2.6, [4.4, -3.6]), wp(3.6, -3.0, [4.4, -3.6]), wp(4.4, -3.6, [5.2, -4.2]),
    ]],
  },
  { // 4 — deux agents, deux pièces
    name: 'Niveau 4 · Binôme', short: 'Deux agents, deux pièces',
    agents: 2, react: 0.9, surprise: 1.4, exec: 9,
    bounds: [-5, 5, -4, 4],
    rooms: [{ x0: -5, x1: 0, z0: -4, z1: 4, name: 'la pièce de l’otage' }, { x0: 0, x1: 5, z0: -4, z1: 4, name: 'la salle est' }],
    walls: [
      seg(-5, -4, -3, -4), seg(-2, -4, 5, -4), seg(-5, 4, 5, 4), seg(-5, -4, -5, 4),
      seg(5, -4, 5, 1), seg(5, 2, 5, 4), seg(0, -4, 0, -1), seg(0, 0, 0, 4),
      [2.2, 0.6, 0.9, 0.9, 1.1],
    ],
    doors: [
      { x: -2.5, z: -4, along: 'x', swing: -PI / 2, out: [0, -1], name: 'nord' },
      { x: 5, z: 1.5, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
    ],
    enemies: [
      { x: -3.4, z: 1.8, face: [-4, 2.8], guard: true },
      { x: -1.2, z: -2.6, face: [0, -0.5] },
      { x: 2.8, z: -2.6, face: [5, 1.5] },
      { x: 3.4, z: 2.9, face: [0, -0.5] },
      { reinf: true },
    ],
    hostage: [-4, 2.8],
    spots: [[-4, 2.8, -3.4, 1.8], [1.0, -3.2, 1.8, -2.6], [-4.2, -2.8, -3.4, -2.2]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    props: [{ type: 'caisse', x: -1.0, z: 2.9 }, { type: 'baril', x: 4.1, z: -3.3 }, { type: 'baril', x: 1.1, z: 3.2 }],
    furniture: [{ type: 'table', x: -2.5, z: 0.8 }, { type: 'chaise', x: -2.5, z: 0.15 }, { type: 'chaise', x: -2.5, z: 1.45, r: 2 }, { type: 'armoire', x: 4.65, z: -1.0, r: 3 }, { type: 'plante', x: -4.6, z: -3.6 }],
    spawns: [[-2.5, -6.5, PI], [7.5, 1.5, PI / 2]],
    plans: [
      [wp(-2.5, -5.3, [-2.5, 0], true), wp(-2.5, -4.6, [-3, 1.2], false, true), wp(-2.5, -2.6, [-3.4, 1.8]), wp(-1.6, -0.8, [-3.4, 1.8]), wp(-3.6, -0.2, [-3.4, 1.8]), wp(-3.4, 2.0, [-4, 2.8])],
      [wp(6.3, 1.5, [2, 1.5], true), wp(5.6, 1.5, [2.6, 0.4], false, true), wp(3.8, 1.0, [2.8, -2.6]), wp(3.8, 0.2, [3.4, 2.9])],
    ],
  },
  { // 5 — trois agents, trois pièces
    name: 'Niveau 5 · Équipe', short: 'Trois agents, trois pièces',
    agents: 3, react: 0.8, surprise: 1.2, exec: 8,
    bounds: [-8, 8, -6, 6],
    rooms: [
      { x0: -8, x1: -2, z0: -6, z1: 6, name: 'la pièce de l’otage' },
      { x0: -2, x1: 3, z0: -6, z1: 6, name: 'la salle centrale' },
      { x0: 3, x1: 8, z0: -6, z1: 6, name: 'la salle est' },
    ],
    walls: [
      seg(-8, -6, -5.5, -6), seg(-4.5, -6, 8, -6), seg(-8, 6, 0, 6), seg(1, 6, 8, 6), seg(-8, -6, -8, 6),
      seg(8, -6, 8, -0.5), seg(8, 0.5, 8, 6), seg(-2, -6, -2, 1), seg(-2, 2, -2, 6), seg(3, -6, 3, -3), seg(3, -2, 3, 6),
      [0.2, 1.0, 0.7, 0.7, WALL_H], [5.8, 1.8, 1.0, 1.0, 1.1],
    ],
    doors: [
      { x: -5, z: -6, along: 'x', swing: -PI / 2, out: [0, -1], name: 'nord' },
      { x: 0.5, z: 6, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud' },
      { x: 8, z: 0, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
    ],
    enemies: [
      { x: -6.2, z: 3.2, face: [-7, 4.6], guard: true },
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
    ],
    hostage: [-7, 4.6],
    spots: [[-7, 4.6, -6.2, 3.2], [7.2, -5.2, 6.8, -4.1], [-1.5, -4.4, -0.6, -3.8]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    props: [
      { type: 'baril', x: 6.0, z: -5.0 }, { type: 'baril', x: 1.6, z: -5.2 },
      { type: 'caisse', x: -6.9, z: -3.2 }, { type: 'caisse', x: 2.4, z: 2.9 }, { type: 'caisse', x: 5.6, z: 3.7 },
    ],
    furniture: [{ type: 'table', x: -4.5, z: 0.5 }, { type: 'chaise', x: -4.5, z: -0.15 }, { type: 'bureau', x: 6.2, z: -3.2 }, { type: 'armoire', x: -0.5, z: -5.65 }, { type: 'plante', x: -7.5, z: -5.5 }],
    spawns: [[-5, -8.5, PI], [0.5, 8.5, 0], [10.5, 0, PI / 2]],
    plans: [
      [wp(-5, -6.6, [-5.6, 2.2], true, true), wp(-5, -4.6, [-6.2, 3.2]), wp(-4.2, -1.2, [-6.2, 3.6]), wp(-6.4, -0.4, [-6.2, 3.6]), wp(-6.4, 3.8, [-7, 4.6])],
      [wp(0.5, 7.3, [0.5, 0], true), wp(0.5, 6.6, [0.6, 1.0], false, true), wp(0.4, 4.6, [-1.3, -0.8]), wp(1.6, 1.6, [2.3, -4.8])],
      [wp(9.2, 0, [5, 0], true), wp(8.6, 0, [5.2, 0.8], false, true), wp(6.6, 0.2, [5.6, 4.6]), wp(6.6, -0.4, [5, -4.6])],
    ],
  },
  { // 6 — seul, long : accueil, couloir miné, porte verrouillée, entrepôt, bureau
    name: 'Niveau 6 · Seul, l’entrepôt', short: 'Seul : couloir miné, porte verrouillée',
    agents: 1, react: 0.95, surprise: 1.4, exec: 12,
    bounds: [-7, 7, -9, 9],
    rooms: [
      { x0: 3, x1: 7, z0: -9, z1: -1, name: 'le bureau de l’otage' },
      { x0: -7, x1: 3, z0: -9, z1: -1, name: 'l’entrepôt' },
      { x0: -1, x1: 1, z0: -1, z1: 5, name: 'le couloir' },
      { x0: 3, x1: 7, z0: 1, z1: 9, name: 'la salle de repos' },
      { x0: -3, x1: 3, z0: 5, z1: 9, name: 'l’accueil' },
    ],
    walls: [
      seg(-3, 9, -0.5, 9), seg(0.5, 9, 7, 9), seg(-3, 5, -3, 9),            // accueil (porte sud)
      seg(3, 5, 3, 7), seg(3, 8, 3, 9), seg(3, 1, 3, 5), seg(7, 1, 7, 9), seg(3, 1, 7, 1),   // salle de repos (ouverture côté accueil)
      seg(-3, 5, -1, 5), seg(1, 5, 3, 5), seg(-1, -1, -1, 5), seg(1, -1, 1, 5),          // couloir
      seg(-7, -1, -0.5, -1), seg(0.5, -1, 7, -1),                           // porte verrouillée au bout du couloir
      seg(-7, -9, 7, -9), seg(-7, -9, -7, -1), seg(7, -9, 7, -1),
      seg(3, -9, 3, -6.5), seg(3, -5.5, 3, -1),                             // porte du bureau
      [-3.5, -5, 0.6, 0.6, WALL_H],                                         // pilier
      [-1, -7, 3.0, 0.6, 1.1],                                              // étagère basse
    ],
    doors: [
      { x: 0, z: 9, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud' },
      { x: 0, z: -1, along: 'x', swing: -PI / 2, out: [0, 1], name: 'du couloir', locked: true, noReinf: true },
      { x: 3, z: -6, along: 'z', swing: PI / 2, out: [-1, 0], name: 'du bureau', noReinf: true },
    ],
    enemies: [
      { x: 5.2, z: -7.2, face: [5.9, -8.2], guard: true },
      { x: 4.4, z: -3.0, face: [3, -6] },
      { x: -2, z: -3.2, face: [0, -1] },
      { x: -5.8, z: -4.5, face: [0, -1] },
      { path: [[-6, -8.0], [1.6, -8.0]], speed: 1.0 },
      { x: 1.8, z: -5, face: [0, -1] },
      { x: 5, z: 7, face: [3, 7.5] },
      { x: 5.6, z: 2.4, face: [3, 4] },
      { x: -2, z: 6.2, face: [0, 9] },
      { reinf: true },
    ],
    hostage: [5.9, -8.2],
    spots: [[5.9, -8.2, 5.2, -7.2], [6.4, 5.6, 5.6, 6.0]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    mines: [[0.35, 2.6], [-2.6, -4.2], [-1.4, -5.6], [-4.4, -2.2]],
    props: [
      { type: 'caisse', x: -5.5, z: -2.2 }, { type: 'caisse', x: 1.8, z: -3.0 }, { type: 'caisse', x: -4.0, z: -6.0 },
      { type: 'baril', x: -5, z: -7.8 }, { type: 'baril', x: 2.2, z: -8.2 }, { type: 'caisse', x: 6.2, z: 8.2 },
    ],
    furniture: [{ type: 'bureau', x: 5.5, z: -4 }, { type: 'table', x: 5.4, z: 4.5 }, { type: 'chaise', x: 5.4, z: 3.85 }, { type: 'chaise', x: 5.4, z: 5.15, r: 2 }, { type: 'canape', x: 3.55, z: 3.0, r: 1 }, { type: 'plante', x: -2.6, z: 8.6 }, { type: 'chaise', x: -2.65, z: 7.2, r: 1 }, { type: 'armoire', x: -6.65, z: -6, r: 1 }, { type: 'plante', x: 6.6, z: -1.4 }],
    spawns: [[0, 10.6, 0]],
    plans: [[
      wp(0, 9.6, [0, 6]), wp(0, 7.2, [-2, 6.2]), wp(1.5, 7.4, [5, 7]), wp(0, 4.6, [0, 0]), wp(0, 3.6, [0, 1]),
      wp(0, -0.2, [0, -3]), wp(0, -2.0, [-2, -3.2]), wp(-0.2, -4.5, [1.8, -5]), wp(1.2, -5.8, [3, -6]),
      wp(4.2, -6, [4.4, -3]), wp(5.0, -7.5, [5.9, -8.2]),
    ]],
  },
  { // 7 — binôme, long : deux entrées, portes verrouillées, mines, chambre forte
    name: 'Niveau 7 · Binôme, la résidence', short: 'Deux agents, chambre forte, mines',
    agents: 2, react: 0.85, surprise: 1.3, exec: 13,
    bounds: [-9, 9, -8, 8],
    rooms: [
      { x0: -2, x1: 2, z0: -8, z1: -4, name: 'la chambre forte' },
      { x0: -5, x1: -2, z0: -8, z1: -4, name: 'la réserve' },
      { x0: 2, x1: 9, z0: -8, z1: -4, name: 'le bureau' },
      { x0: -9, x1: -5, z0: -8, z1: 8, name: 'l’aile ouest' },
      { x0: 5, x1: 9, z0: -4, z1: 8, name: 'la cuisine' },
      { x0: -5, x1: 5, z0: -4, z1: 8, name: 'le grand salon' },
    ],
    walls: [
      seg(-9, -8, 9, -8), seg(-9, 8, 9, 8),
      seg(-9, -8, -9, -2.5), seg(-9, -1.5, -9, 8),                         // porte ouest (verrouillée)
      seg(9, -8, 9, 4.5), seg(9, 5.5, 9, 8),                               // porte est
      seg(-5, -8, -5, -0.5), seg(-5, 0.5, -5, 8),                          // aile ouest | salon
      seg(-5, -4, -4, -4), seg(-3, -4, -0.5, -4), seg(0.5, -4, 3, -4), seg(4, -4, 9, -4),
      seg(-2, -8, -2, -4), seg(2, -8, 2, -4),
      seg(5, -4, 5, -0.5), seg(5, 0.5, 5, 8),                              // salon | cuisine (verrouillée)
      [0, 1, 0.6, 0.6, WALL_H],
    ],
    doors: [
      { x: -9, z: -2, along: 'z', swing: PI / 2, out: [-1, 0], name: 'ouest', locked: true },
      { x: 9, z: 5, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
      { x: -5, z: 0, along: 'z', swing: PI / 2, out: [-1, 0], name: 'de l’aile ouest', noReinf: true },
      { x: -3.5, z: -4, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la réserve', locked: true, noReinf: true },
      { x: 0, z: -4, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la chambre forte', locked: true, noReinf: true },
      { x: 3.5, z: -4, along: 'x', swing: PI / 2, out: [0, 1], name: 'du bureau', noReinf: true },
      { x: 5, z: 0, along: 'z', swing: -PI / 2, out: [1, 0], name: 'de la cuisine', locked: true, noReinf: true },
    ],
    enemies: [
      { x: 1.2, z: -5.6, face: [0, -6.8], guard: true },
      { x: -3.6, z: -6.5, face: [-3.5, -4] },
      { x: 4.5, z: -6, face: [3.5, -4] },
      { x: 7.5, z: -7, face: [3.5, -4] },
      { x: -1.5, z: -2.3, face: [-5, 0] },
      { x: 2.2, z: -1.5, face: [5, 0] },
      { path: [[-3.8, 6.5], [3.8, 6.5]], speed: 1.0 },
      { x: -3.5, z: 4, face: [-5, 0] },
      { x: -7, z: -6.5, face: [-9, -2] },
      { x: -7.5, z: 5, face: [-9, -2] },
      { x: 7.2, z: -2.5, face: [9, 5] },
      { x: 6.5, z: 6.5, face: [9, 5] },
      { reinf: true }, { reinf: true },
    ],
    hostage: [0, -6.8],
    spots: [[0, -6.8, 1.2, -5.6], [8.3, -4.8, 7.6, -5.4], [8.3, 7.3, 7.5, 6.7]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    mines: [[-7.4, 2.6], [-1.2, -1.2], [2.2, 2.0], [7.2, 2.6], [7.6, -2.0]],
    props: [
      { type: 'caisse', x: -4.2, z: -7.2 }, { type: 'baril', x: -8.2, z: 7.2 }, { type: 'caisse', x: -6.2, z: 2.5 },
      { type: 'baril', x: 4.2, z: 7.2 }, { type: 'caisse', x: 8.2, z: -2.8 }, { type: 'caisse', x: -1.2, z: 5.0 },
    ],
    furniture: [{ type: 'canape', x: -2.5, z: 2 }, { type: 'canape', x: 4.4, z: 4.5, r: 3 }, { type: 'table', x: -2.5, z: 3.1 }, { type: 'table', x: -7, z: -5 }, { type: 'chaise', x: -7, z: -4.35, r: 2 }, { type: 'table', x: 8.1, z: 0.9 }, { type: 'chaise', x: 8.1, z: 0.25 }, { type: 'bureau', x: 6.2, z: -6.5 }, { type: 'armoire', x: -4.65, z: -5.6, r: 1 }, { type: 'plante', x: -4.6, z: 7.5 }, { type: 'plante', x: 4.55, z: -3.5 }],
    spawns: [[-10.6, -2, -PI / 2], [10.6, 5, PI / 2]],
    plans: [
      [wp(-10, -2, [-7, -2], true), wp(-8.2, -2, [-7, -6.5]), wp(-7.4, -2.6, [-7, -6.5]), wp(-6.6, 0, [-7.5, 5]),
        wp(-5.8, 0, [-1.5, -2.3]), wp(-4.2, 0.2, [-3.5, 4]), wp(-3.5, -3.0, [-3.6, -6.5]), wp(-0.6, -3.0, [0, -6]),
        wp(0, -5.0, [1.2, -5.6]), wp(0.3, -5.9, [0, -6.8])],
      [wp(10, 5, [7, 5], true), wp(8.2, 5, [6.5, 6.5]), wp(7, 1.2, [7.2, -2.5]), wp(6.2, 0, [2.2, -1.5]),
        wp(3.6, 0, [2.2, -1.5]), wp(3.5, -3.0, [4.5, -6]), wp(3.5, -4.8, [7.5, -7]), wp(3.5, -3.0, [0, -3]),
        wp(1.4, -3.0, [0, -6]), wp(0.1, -3.2, [0, -6]), wp(0.1, -5.0, [1.2, -5.6]), wp(0.4, -5.9, [0, -6.8])],
    ],
  },
  { // 8 — seul, exfiltration : l'appartement, on ressort par où on est entré
    name: 'Niveau 8 · Exfiltration, l’appartement', short: 'Seul : libérez l’otage puis ramenez-le dehors',
    agents: 1, react: 0.95, surprise: 1.4, exec: 12,
    bounds: [-6, 6, -6, 6],
    exit: { x: 0, z: 7.8, r: 1.3 },
    rooms: [
      { x0: -6, x1: -1, z0: -6, z1: -2, name: 'la chambre' },
      { x0: -1, x1: 6, z0: -6, z1: 1, name: 'le bureau' },
      { x0: -6, x1: -1, z0: -2, z1: 6, name: 'le salon' },
      { x0: 1, x1: 6, z0: 1, z1: 6, name: 'la cuisine' },
      { x0: -1, x1: 1, z0: 1, z1: 6, name: 'l’entrée' },
    ],
    walls: [
      seg(-6, -6, 6, -6), seg(-6, 6, -0.5, 6), seg(0.5, 6, 6, 6), seg(-6, -6, -6, 6), seg(6, -6, 6, 6),
      seg(-1, 1, -1, 3), seg(-1, 4, -1, 6),                 // entrée | salon
      seg(1, 1, 1, 3.5), seg(1, 4.5, 1, 6),                 // entrée | cuisine
      seg(-1, 1, -0.5, 1), seg(0.5, 1, 6, 1),               // entrée | bureau, cuisine | bureau
      seg(-6, -2, -1, -2),                                  // salon | chambre
      seg(-1, -6, -1, -4.5), seg(-1, -3.5, -1, 1),          // bureau | chambre, bureau | salon
    ],
    doors: [
      { x: 0, z: 6, along: 'x', swing: PI / 2, out: [0, 1], name: 'd’entrée' },
      { x: -1, z: 3.5, along: 'z', swing: -PI / 2, out: [1, 0], name: 'du salon', noReinf: true },
      { x: 1, z: 4, along: 'z', swing: PI / 2, out: [-1, 0], name: 'de la cuisine', locked: true, noReinf: true },
      { x: 0, z: 1, along: 'x', swing: PI / 2, out: [0, 1], name: 'du bureau', noReinf: true },
      { x: -1, z: -4, along: 'z', swing: -PI / 2, out: [1, 0], name: 'de la chambre', locked: true, noReinf: true },
    ],
    enemies: [
      { x: -3.6, z: -4.4, face: [-4.6, -5.1], guard: true },
      { x: -2.2, z: -2.8, face: [-1, -4] },
      { x: 2.5, z: -3, face: [0, 1] },
      { path: [[4.9, -5], [4.9, -0.2]], speed: 0.9 },
      { x: -3.5, z: 4.6, face: [-1, 3.5] },
      { x: -4.8, z: 0, face: [-1, 3.5] },
      { x: 4, z: 3.3, face: [1, 4] },
      { reinf: true }, { reinf: true },
      // appelés par l'alarme : ils remontent l'entrée, face à vous
      { wave: true, after: 4.5, door: 0, from: [0, 8.6], route: [[0, 6.6], [-0.3, 4.8]] },
      { wave: true, after: 5.2, door: 0, from: [0, 8.6], route: [[0, 6.6], [0.35, 2.4]] },
    ],
    hostage: [-4.6, -5.1],
    spots: [[-4.6, -5.1, -3.6, -4.4], [5.3, 1.6, 4.5, 2.2], [-2.0, -1.4, -2.8, -0.8]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    mines: [[3.0, -1.6]],
    props: [{ type: 'caisse', x: 2.2, z: 0.3 }, { type: 'baril', x: 5.2, z: 5.2 }],
    furniture: [
      { type: 'canape', x: -5.45, z: 2.5, r: 1 }, { type: 'table', x: -4.2, z: 2.5, r: 1 }, { type: 'plante', x: -5.5, z: 5.5 },
      { type: 'table', x: 3, z: 5.2 }, { type: 'chaise', x: 3, z: 4.55 },
      { type: 'bureau', x: 3.4, z: -5.4 }, { type: 'chaise', x: 3.4, z: -4.75, r: 2 }, { type: 'armoire', x: -0.65, z: -1.2, r: 3 },
      { type: 'lit', x: -4.85, z: -2.75, r: 1 }, { type: 'plante', x: -1.5, z: -5.5 },
    ],
    spawns: [[0, 7.6, 0]],
    plans: [[
      wp(0, 6.6, [0, 4]), wp(0, 5.2, [0, 2]), wp(0, 3.5, [-4, 3.6]), wp(0, 4.0, [4, 3.8]), wp(0, 1.8, [0, -1]),
      wp(0, 0.2, [2.5, -3]), wp(0.8, -1.5, [4.9, -3]), wp(-0.2, -4.0, [-2.2, -2.8]), wp(-1.6, -4.0, [-3.6, -4.4]),
      wp(-3.7, -4.6, [-4.6, -5.1]),
      wp(-1.6, -4.0, [0, -4]), wp(-0.2, -4.0, [0.2, -2]), wp(0.2, -2.0, [0, 1]), wp(0, 0.4, [0, 3]), wp(0, 4, [0, 6]), wp(0, 7.6, [0, 9]),
    ]],
  },
  { // 9 — seul, exfiltration : les bureaux, sortie de secours au nord (verrouillée)
    name: 'Niveau 9 · Exfiltration, la sortie de secours', short: 'Seul : entrée au sud, sortie de secours au nord',
    agents: 1, react: 0.95, surprise: 1.4, exec: 12,
    bounds: [-7, 7, -8, 8],
    exit: { x: -4, z: -9.7, r: 1.3 },
    rooms: [
      { x0: 1, x1: 7, z0: -3, z1: 3, name: 'la salle des serveurs' },
      { x0: -7, x1: -1, z0: -3, z1: 3, name: 'l’open space' },
      { x0: -7, x1: 7, z0: -8, z1: -3, name: 'les archives' },
      { x0: -1, x1: 1, z0: -3, z1: 3, name: 'le couloir' },
      { x0: -7, x1: 7, z0: 3, z1: 8, name: 'le hall' },
    ],
    walls: [
      seg(-7, 8, -0.5, 8), seg(0.5, 8, 7, 8),
      seg(-7, -8, -4.5, -8), seg(-3.5, -8, 7, -8),
      seg(-7, -8, -7, 8), seg(7, -8, 7, 8),
      seg(-7, 3, -1, 3), seg(1, 3, 7, 3),
      seg(-1, -3, -1, -0.5), seg(-1, 0.5, -1, 3), seg(1, -3, 1, -0.5), seg(1, 0.5, 1, 3),
      seg(-7, -3, -0.5, -3), seg(0.5, -3, 7, -3),
      [3.4, 5.4, 2.4, 0.6, 1.1],                                           // comptoir d'accueil
    ],
    doors: [
      { x: 0, z: 8, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud' },
      { x: -4, z: -8, along: 'x', swing: PI / 2, out: [0, -1], name: 'de secours', locked: true, noReinf: true },
      { x: -1, z: 0, along: 'z', swing: -PI / 2, out: [1, 0], name: 'de l’open space', locked: true, noReinf: true },
      { x: 1, z: 0, along: 'z', swing: PI / 2, out: [-1, 0], name: 'des serveurs', locked: true, noReinf: true },
      { x: 0, z: -3, along: 'x', swing: PI / 2, out: [0, 1], name: 'des archives', noReinf: true },
    ],
    enemies: [
      { x: 4.8, z: -1.4, face: [5.8, -2.2], guard: true },
      { x: 3, z: 2, face: [1, 0] },
      { x: 5.6, z: 1.6, face: [1, 0] },
      { x: -4.5, z: 5.5, face: [0, 8] },
      { path: [[-5.5, 4.0], [5.5, 4.0]], speed: 0.9 },
      { x: -4, z: 1.5, face: [-1, 0] },
      { x: -5.5, z: -2, face: [-1, 0] },
      { x: -2, z: -5.5, face: [0, -3] },
      { x: 3, z: -6, face: [0, -3] },
      { x: -5.6, z: -7, face: [-4, -8] },
      { reinf: true }, { reinf: true },
      // appelés par l'alarme : ils entrent par le sud et remontent le couloir dans votre dos
      { wave: true, after: 3.0, door: 0, from: [0, 10], route: [[0, 8.4], [0, 4.6], [0.2, 1.6]] },
      { wave: true, after: 3.6, door: 0, from: [0, 10], route: [[0, 8.4], [-0.4, 3.4]] },
    ],
    hostage: [5.8, -2.2],
    spots: [[5.8, -2.2, 4.8, -1.4], [-2.0, -2.4, -2.8, -1.8]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    mines: [[-3, 5.8], [-2.6, -4.6]],
    props: [{ type: 'baril', x: 6.2, z: 2.4 }, { type: 'caisse', x: -6.1, z: 7.1 }, { type: 'caisse', x: 6, z: -7.1 }, { type: 'baril', x: -6.2, z: -4.2 }],
    furniture: [
      { type: 'canape', x: -4.5, z: 7.45, r: 2 }, { type: 'plante', x: 6.4, z: 7.4 }, { type: 'plante', x: -6.4, z: 3.6 },
      { type: 'bureau', x: -4.5, z: -0.6 }, { type: 'chaise', x: -4.5, z: 0.05, r: 2 }, { type: 'bureau', x: -2.4, z: 2.2 }, { type: 'chaise', x: -2.4, z: 1.55 },
      { type: 'serveur', x: 3.0, z: -2.4 }, { type: 'serveur', x: 3.7, z: -2.4 }, { type: 'serveur', x: 6.4, z: -0.4, r: 1 },
      { type: 'armoire', x: -1.6, z: -7.55 }, { type: 'armoire', x: 1.6, z: -7.55 }, { type: 'armoire', x: 4.2, z: -4.6 }, { type: 'table', x: -5.2, z: -4.8 },
    ],
    spawns: [[0, 9.6, 0]],
    plans: [[
      wp(0, 8.6, [0, 5]), wp(0, 6.5, [-4.5, 5.5]), wp(0, 4.6, [4, 4]), wp(0, 3.4, [0, 0]), wp(0, 0, [-4, 0.6]),
      wp(0, 0.2, [3, 1]), wp(2, 0, [3, 2]), wp(3.8, -0.6, [4.8, -1.4]), wp(4.9, -1.9, [5.8, -2.2]),
      wp(2, 0, [0, 0]), wp(0, 0, [0, -3]), wp(0, -2.2, [0, -5]), wp(0, -4.2, [-2, -5.5]), wp(-3, -4.5, [-5.6, -7]),
      wp(-4, -7.2, [-4, -9]), wp(-4, -9.5, [-4, -11]),
    ]],
  },
  { // 10 — trois agents, exfiltration : l'ambassade
    name: 'Niveau 10 · Exfiltration, l’ambassade', short: 'Trois agents : chambre forte, retour au sud',
    agents: 3, react: 0.85, surprise: 1.3, exec: 13,
    bounds: [-9, 9, -9, 9],
    exit: { x: 0, z: 10.8, r: 1.4 },
    rooms: [
      { x0: -3, x1: 3, z0: -9, z1: -2, name: 'le bureau de l’ambassadeur' },
      { x0: -9, x1: -3, z0: -9, z1: -2, name: 'la salle de réunion' },
      { x0: 3, x1: 9, z0: -9, z1: -2, name: 'le poste de sécurité' },
      { x0: -9, x1: -4, z0: -2, z1: 9, name: 'l’aile ouest' },
      { x0: 4, x1: 9, z0: -2, z1: 9, name: 'l’aile est' },
      { x0: -4, x1: 4, z0: -2, z1: 9, name: 'le grand hall' },
    ],
    walls: [
      seg(-9, -9, 9, -9), seg(-9, 9, -0.5, 9), seg(0.5, 9, 9, 9),
      seg(-9, -9, -9, 5.5), seg(-9, 6.5, -9, 9), seg(9, -9, 9, 5.5), seg(9, 6.5, 9, 9),
      seg(-9, -2, -7, -2), seg(-6, -2, -0.5, -2), seg(0.5, -2, 6, -2), seg(7, -2, 9, -2),
      seg(-4, -2, -4, 3.5), seg(-4, 4.5, -4, 9), seg(4, -2, 4, 3.5), seg(4, 4.5, 4, 9),
      seg(-3, -9, -3, -2), seg(3, -9, 3, -2),
      [-2, 2, 0.6, 0.6, WALL_H], [2, 2, 0.6, 0.6, WALL_H], [-2, 6, 0.6, 0.6, WALL_H], [2, 6, 0.6, 0.6, WALL_H],
    ],
    doors: [
      { x: 0, z: 9, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud' },
      { x: -9, z: 6, along: 'z', swing: PI / 2, out: [-1, 0], name: 'ouest' },
      { x: 9, z: 6, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
      { x: -4, z: 4, along: 'z', swing: PI / 2, out: [-1, 0], name: 'de l’aile ouest', noReinf: true },
      { x: 4, z: 4, along: 'z', swing: -PI / 2, out: [1, 0], name: 'de l’aile est', noReinf: true },
      { x: -6.5, z: -2, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la salle de réunion', locked: true, noReinf: true },
      { x: 0, z: -2, along: 'x', swing: PI / 2, out: [0, 1], name: 'du bureau', locked: true, noReinf: true },
      { x: 6.5, z: -2, along: 'x', swing: PI / 2, out: [0, 1], name: 'du poste de sécurité', locked: true, noReinf: true },
    ],
    enemies: [
      { x: 1.2, z: -6.6, face: [0, -7.6], guard: true },
      { x: -1.8, z: -4, face: [0, -2] },
      { x: -6, z: -6.6, face: [-6.5, -2] },
      { x: -4.4, z: -8, face: [-6.5, -2] },
      { x: 6, z: -6.6, face: [6.5, -2] },
      { x: 4.2, z: -3.4, face: [6.5, -2] },
      { x: -6.5, z: 2, face: [-9, 6] },
      { x: -7.5, z: 7.6, face: [-9, 6] },
      { x: 6.5, z: 2, face: [9, 6] },
      { x: 7.5, z: 7.6, face: [9, 6] },
      { path: [[-3, 0], [3, 0]], speed: 0.9 },
      { x: -2.8, z: 7.6, face: [0, 9] },
      { x: 2.8, z: 7.6, face: [0, 9] },
      { reinf: true }, { reinf: true }, { reinf: true },
      // appelés par l'alarme : un par chaque aile
      { wave: true, after: 3.0, door: 1, from: [-11, 6], route: [[-8.4, 6], [-6.4, 5.2]] },
      { wave: true, after: 3.5, door: 2, from: [11, 6], route: [[8.4, 6], [6.4, 5.2]] },
    ],
    hostage: [0, -7.6],
    spots: [[0, -7.6, 1.2, -6.6], [-8.2, -8.2, -7.4, -7.6], [8.3, -3.4, 7.5, -4.0]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    mines: [[0, 2.4], [-6.8, 1.0], [7.0, 1.2], [5.0, -6.0]],
    props: [{ type: 'baril', x: -3.4, z: 8.4 }, { type: 'baril', x: 8.4, z: -8.4 }, { type: 'caisse', x: -8.3, z: -1.3 }, { type: 'caisse', x: 8.3, z: -1.3 }],
    furniture: [
      { type: 'table', x: -6.2, z: -4.6 }, { type: 'chaise', x: -6.2, z: -3.95, r: 2 }, { type: 'chaise', x: -6.2, z: -5.25 }, { type: 'armoire', x: -8.65, z: -5.5, r: 1 },
      { type: 'bureau', x: -1.4, z: -8.3 }, { type: 'chaise', x: -1.4, z: -7.65, r: 2 }, { type: 'armoire', x: 2.65, z: -4.6, r: 3 }, { type: 'plante', x: -2.5, z: -2.5 },
      { type: 'serveur', x: 8.45, z: -6.0, r: 3 }, { type: 'serveur', x: 8.45, z: -5.2, r: 3 }, { type: 'bureau', x: 6.2, z: -8.3 },
      { type: 'table', x: -7.8, z: 3.4, r: 1 }, { type: 'chaise', x: -7.15, z: 3.4, r: 3 }, { type: 'plante', x: -8.4, z: 8.4 },
      { type: 'canape', x: 8.45, z: 1.6, r: 3 }, { type: 'plante', x: 8.4, z: 8.4 },
      { type: 'canape', x: -3.4, z: 1.6, r: 1 }, { type: 'plante', x: 3.4, z: 8.4 }, { type: 'plante', x: -3.5, z: -1.4 },
    ],
    spawns: [[-10.6, 6, -PI / 2], [0, 10.6, 0], [10.6, 6, PI / 2]],
    plans: [
      [wp(-10, 6, [-7, 6], true), wp(-8.2, 6, [-7.5, 7.6]), wp(-7.6, 5.4, [-6.5, 2]), wp(-6.5, 3.2, [-2, 4]), wp(-6.5, -0.6, [-6.5, -4]),
        wp(-6.5, -3.0, [-6, -6.6]), wp(-5, -3.4, [-4.4, -8])],
      [wp(0, 10, [0, 7], true), wp(0, 8.4, [-2.8, 7.6]), wp(0, 6.8, [2.8, 7.6]), wp(0, 4, [0, 0]), wp(0, 0.6, [0, -2]),
        wp(0, -3, [-1.8, -4]), wp(0.4, -5.5, [1.2, -6.6]), wp(0.3, -6.6, [0, -7.6]),
        wp(0, -3, [0, 0]), wp(0, 0.6, [0, 4]), wp(0, 6, [0, 9]), wp(0, 10.6, [0, 12])],
      [wp(10, 6, [7, 6], true), wp(8.2, 6, [7.5, 7.6]), wp(7.6, 5.4, [6.5, 2]), wp(6.5, 0.4, [6.5, -4]), wp(6.5, -0.6, [6.5, -4]),
        wp(6.5, -3.2, [6, -6.6]), wp(6.8, -4.2, [4.2, -3.4])],
    ],
  },
  { // 11 — seul, contre-attaque : la galerie d'art
    name: 'Niveau 11 · Contre-attaque, la galerie', short: 'Seul : des renforts surgissent après la libération',
    agents: 1, react: 0.95, surprise: 1.4, exec: 12,
    bounds: [-5, 5, -9, 9],
    exit: { x: 0, z: 10.8, r: 1.3 },
    rooms: [
      { x0: -5, x1: 5, z0: -9, z1: -4, name: 'la réserve' },
      { x0: -5, x1: 5, z0: -4, z1: 4, name: 'la galerie' },
      { x0: -5, x1: 5, z0: 4, z1: 9, name: 'le hall' },
    ],
    walls: [
      seg(-5, 9, -0.5, 9), seg(0.5, 9, 5, 9), seg(-5, -9, 5, -9),
      seg(-5, -9, -5, 6), seg(-5, 7, -5, 9),                             // porte de service ouest (hall)
      seg(5, -9, 5, -0.5), seg(5, 0.5, 5, 9),                            // porte de service est (galerie)
      seg(-5, 4, -1.5, 4), seg(1.5, 4, 5, 4),                            // grande ouverture hall | galerie
      seg(-5, -4, -0.5, -4), seg(0.5, -4, 5, -4),                        // porte de la réserve
      [-2.6, 0.4, 0.3, 2.6, WALL_H], [2.6, -0.6, 0.3, 2.6, WALL_H],      // cimaises
    ],
    doors: [
      { x: 0, z: 9, along: 'x', swing: PI / 2, out: [0, 1], name: 'principale' },
      { x: -5, z: 6.5, along: 'z', swing: PI / 2, out: [-1, 0], name: 'de service ouest', noReinf: true },
      { x: 5, z: 0, along: 'z', swing: -PI / 2, out: [1, 0], name: 'de service est', noReinf: true },
      { x: 0, z: -4, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la réserve', locked: true, noReinf: true },
    ],
    enemies: [
      { x: 1.2, z: -7.0, face: [0, -8], guard: true },
      { x: -3, z: -6, face: [0, -4] },
      { x: -3.6, z: 2.4, face: [0, 4] },
      { x: 3.8, z: -2.6, face: [0, 4] },
      { x: 3.5, z: 7.4, face: [0, 9] },
      { reinf: true },
      // contre-attaque : deux par la porte de service est (galerie), un par l'ouest (hall), juste avant la sortie
      { wave: true, after: 2.5, door: 2, from: [7.5, 0], route: [[5.6, 0], [3.6, 1.6]] },
      { wave: true, after: 3.2, door: 2, from: [7.5, 0], route: [[5.6, 0], [3.8, 0.2]] },
      { wave: true, after: 7.5, door: 1, from: [-7.5, 6.5], route: [[-5.6, 6.5], [-3.4, 6.8]] },
    ],
    hostage: [0, -8],
    spots: [[0, -8, 1.2, -7], [4.2, -7.8, 3.4, -7.2]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    mines: [],
    props: [{ type: 'caisse', x: -4.1, z: -8.1 }, { type: 'caisse', x: 4.1, z: -5.0 }, { type: 'baril', x: 4.2, z: 8.2 }],
    furniture: [
      { type: 'canape', x: -3.6, z: -1.6, r: 1 }, { type: 'plante', x: 4.4, z: 3.4 }, { type: 'plante', x: -4.4, z: -3.4 },
      { type: 'armoire', x: 2.0, z: -8.55 }, { type: 'armoire', x: -2.0, z: -8.55 }, { type: 'table', x: -3.2, z: 8.2 }, { type: 'chaise', x: -3.2, z: 7.55 },
    ],
    spawns: [[0, 10.6, 0]],
    plans: [[
      wp(0, 9.6, [0, 7]), wp(0, 8.4, [3.5, 7.4]), wp(0, 5, [-3.6, 2.4]), wp(0.4, 2.4, [3.8, -2.6]), wp(0, -3.2, [0, -6]),
      wp(0, -5, [-3, -6]), wp(0.4, -6.2, [1.2, -7]), wp(0.3, -7.0, [0, -8]),
      wp(0, -3.4, [4, 0]), wp(0, -0.4, [5, 0]), wp(0, 1.8, [4, 1]), wp(0, 5.4, [-5, 6.5]), wp(0, 10.7, [0, 12]),
    ]],
  },
  { // 12 — binôme, contre-attaque : l'hôtel
    name: 'Niveau 12 · Contre-attaque, l’hôtel', short: 'Deux agents : la suite, puis l’embuscade du couloir',
    agents: 2, react: 0.9, surprise: 1.3, exec: 12,
    bounds: [-9, 9, -5, 5],
    exit: { x: -10.9, z: 0, r: 1.3 },
    rooms: [
      { x0: -3, x1: 3, z0: -5, z1: -1, name: 'la suite' },
      { x0: -9, x1: -3, z0: -5, z1: -1, name: 'la chambre 101' },
      { x0: 3, x1: 9, z0: -5, z1: -1, name: 'la chambre 103' },
      { x0: -9, x1: -3, z0: 1, z1: 5, name: 'la chambre 102' },
      { x0: -3, x1: 3, z0: 1, z1: 5, name: 'le local technique' },
      { x0: 3, x1: 9, z0: 1, z1: 5, name: 'la chambre 104' },
      { x0: -9, x1: 9, z0: -1, z1: 1, name: 'le couloir' },
    ],
    walls: [
      seg(-9, -5, 9, -5), seg(-9, 5, -0.5, 5), seg(0.5, 5, 9, 5),
      seg(-9, -5, -9, -0.5), seg(-9, 0.5, -9, 5), seg(9, -5, 9, -0.5), seg(9, 0.5, 9, 5),
      seg(-9, -1, -6.5, -1), seg(-5.5, -1, -0.5, -1), seg(0.5, -1, 5.5, -1), seg(6.5, -1, 9, -1),
      seg(-9, 1, -6.5, 1), seg(-5.5, 1, -0.5, 1), seg(0.5, 1, 5.5, 1), seg(6.5, 1, 9, 1),
      seg(-3, -5, -3, -1), seg(3, -5, 3, -1), seg(-3, 1, -3, 5), seg(3, 1, 3, 5),
    ],
    doors: [
      { x: -9, z: 0, along: 'z', swing: PI / 2, out: [-1, 0], name: 'ouest' },
      { x: 9, z: 0, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
      { x: 0, z: 5, along: 'x', swing: PI / 2, out: [0, 1], name: 'de livraison', noReinf: true },
      { x: -6, z: -1, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la 101', locked: true, noReinf: true },
      { x: 0, z: -1, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la suite', locked: true, noReinf: true },
      { x: 6, z: -1, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la 103', noReinf: true },
      { x: -6, z: 1, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de la 102', noReinf: true },
      { x: 0, z: 1, along: 'x', swing: -PI / 2, out: [0, -1], name: 'du local technique', noReinf: true },
      { x: 6, z: 1, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de la 104', locked: true, noReinf: true },
    ],
    enemies: [
      { x: 1.2, z: -3.6, face: [0, -4.2], guard: true },
      { x: -1.8, z: -2.2, face: [0, -1] },
      { x: -6.5, z: -3.4, face: [-6, -1] },
      { x: 6.6, z: -3.4, face: [6, -1] },
      { x: -6.6, z: 3.4, face: [-6, 1] },
      { x: 6.4, z: 3.4, face: [6, 1] },
      { path: [[-4.5, 0], [4.5, 0]], speed: 0.8 },
      { reinf: true },
      // contre-attaque : par le local technique (porte de livraison) et par la porte est
      { wave: true, after: 2.0, door: 2, from: [0, 7], route: [[0, 5.6], [0, 3.2], [-1.2, 2.2]] },
      { wave: true, after: 2.6, door: 2, from: [0, 7], route: [[0, 5.6], [0, 3.2], [1.4, 2.4]] },
      { wave: true, after: 4.0, door: 1, from: [11, 0], route: [[9.6, 0], [6.5, 0.2]] },
      { wave: true, after: 4.8, door: 1, from: [11, 0], route: [[9.6, 0], [7.6, -0.3]] },
    ],
    hostage: [0, -4.2],
    spots: [[0, -4.2, 1.2, -3.6], [-3.8, -2.0, -4.6, -2.6], [8.2, 1.6, 7.4, 2.2]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    mines: [[-3.0, 0.1]],
    props: [{ type: 'caisse', x: 2.2, z: 4.1 }, { type: 'baril', x: -2.3, z: 4.3 }],
    furniture: [
      { type: 'lit', x: -1.6, z: -3.9, r: 1 }, { type: 'canape', x: 2.45, z: -2.6, r: 3 },
      { type: 'lit', x: -7.9, z: -3.5, r: 1 }, { type: 'lit', x: 7.9, z: -3.5, r: 3 }, { type: 'lit', x: -7.9, z: 3.5, r: 1 }, { type: 'lit', x: 7.9, z: 3.5, r: 3 },
      { type: 'serveur', x: -2.35, z: 3.6, r: 1 }, { type: 'plante', x: -4.2, z: -4.5 }, { type: 'plante', x: 4.2, z: 4.5 },
    ],
    spawns: [[-10.6, 0, -PI / 2], [10.6, 0, PI / 2]],
    plans: [
      [wp(-10, 0, [-7, 0], true), wp(-8.2, 0, [-4, 0]), wp(-6, 0, [-6, -3]), wp(-6, 0.2, [-6, 3]), wp(0, 0.2, [0, -3]),
        wp(0, -1.8, [-1.8, -2.2]), wp(0.2, -2.8, [1.2, -3.6]), wp(-0.2, -3.2, [0, -4.2]),
        wp(0, -0.4, [0, 3]), wp(-4, 0, [-9, 0]), wp(-10.9, 0, [-12, 0])],
      [wp(10, 0, [7, 0], true), wp(8.2, 0, [4, 0]), wp(6, 0, [6, -3]), wp(6, -0.2, [6, 3]), wp(1.4, 0, [0, 3]),
        wp(1.2, 0.2, [9, 0])],
    ],
  },
  { // 13 — trois agents, contre-attaque : l'usine
    name: 'Niveau 13 · Contre-attaque, l’usine', short: 'Trois agents : tenir jusqu’à la sortie sous le feu',
    agents: 3, react: 0.85, surprise: 1.3, exec: 13,
    bounds: [-9, 9, -9, 9],
    exit: { x: 0, z: 10.8, r: 1.4 },
    rooms: [
      { x0: -3, x1: 3, z0: -9, z1: -3, name: 'le bureau du contremaître' },
      { x0: -9, x1: -3, z0: -9, z1: -3, name: 'le vestiaire' },
      { x0: 3, x1: 9, z0: -9, z1: -3, name: 'l’atelier' },
      { x0: -9, x1: 9, z0: -3, z1: 9, name: 'la halle' },
    ],
    walls: [
      seg(-9, -9, 9, -9), seg(-9, 9, -0.5, 9), seg(0.5, 9, 9, 9),
      seg(-9, -9, -9, 2.5), seg(-9, 3.5, -9, 9), seg(9, -9, 9, 2.5), seg(9, 3.5, 9, 9),
      seg(-9, -3, -6.5, -3), seg(-5.5, -3, -0.5, -3), seg(0.5, -3, 5.5, -3), seg(6.5, -3, 9, -3),
      seg(-3, -9, -3, -3), seg(3, -9, 3, -3),
      [-5, 4.5, 2.6, 1.2, 2.6], [5, 4.5, 2.6, 1.2, 2.6], [-5.6, 0.2, 1.2, 2.4, 2.6], [5.6, 0.2, 1.2, 2.4, 2.6],   // conteneurs
      [-2.2, 6.8, 1.0, 1.0, 1.6], [2.2, 6.8, 1.0, 1.0, 1.6],                                                  // palettes
    ],
    doors: [
      { x: 0, z: 9, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud' },
      { x: -9, z: 3, along: 'z', swing: PI / 2, out: [-1, 0], name: 'ouest' },
      { x: 9, z: 3, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
      { x: -6, z: -3, along: 'x', swing: PI / 2, out: [0, 1], name: 'du vestiaire', locked: true, noReinf: true },
      { x: 0, z: -3, along: 'x', swing: PI / 2, out: [0, 1], name: 'du bureau', locked: true, noReinf: true },
      { x: 6, z: -3, along: 'x', swing: PI / 2, out: [0, 1], name: 'de l’atelier', locked: true, noReinf: true },
    ],
    enemies: [
      { x: 1.2, z: -6.6, face: [0, -7.6], guard: true },
      { x: -1.6, z: -4.4, face: [0, -3] },
      { x: -6.2, z: -6.4, face: [-6, -3] },
      { x: 6.2, z: -6.4, face: [6, -3] },
      { x: -7.4, z: 6.6, face: [-9, 3] },
      { x: 7.4, z: 6.6, face: [9, 3] },
      { path: [[-3, -1.4], [3, -1.4]], speed: 0.9 },
      { x: -3.4, z: 2.4, face: [0, 9] },
      { x: 3.4, z: 2.4, face: [0, 9] },
      { reinf: true }, { reinf: true },
      // contre-attaque en trois temps : flancs ouest et est, puis la porte sud (la sortie)
      { wave: true, after: 2.5, door: 1, from: [-11, 3], route: [[-9.6, 3], [-7.4, 2.4]] },
      { wave: true, after: 3.1, door: 1, from: [-11, 3], route: [[-9.6, 3], [-7.6, 5.6]] },
      { wave: true, after: 2.8, door: 2, from: [11, 3], route: [[9.6, 3], [7.4, 2.4]] },
      { wave: true, after: 3.4, door: 2, from: [11, 3], route: [[9.6, 3], [7.6, 5.6]] },
      { wave: true, after: 7.0, door: 0, from: [0, 11], route: [[0, 9.6], [-0.8, 8.0]] },
      { wave: true, after: 7.6, door: 0, from: [0, 11], route: [[0, 9.6], [0.9, 7.9]] },
    ],
    hostage: [0, -7.6],
    spots: [[0, -7.6, 1.2, -6.6], [-3.8, -8.2, -4.4, -7.4], [3.8, -4.0, 4.6, -4.6]],   // cachettes possibles [otage x, z, garde x, z] : tirées au hasard à chaque partie
    mines: [[0, 1.6], [-7.6, -0.4], [7.6, -0.4]],
    props: [{ type: 'baril', x: -3.6, z: 8.2 }, { type: 'baril', x: 3.6, z: 8.2 }, { type: 'baril', x: 8.3, z: -8.3 }, { type: 'caisse', x: -8.2, z: -8.2 }, { type: 'caisse', x: -1.2, z: 4.0 }],
    furniture: [
      { type: 'bureau', x: -1.4, z: -8.3 }, { type: 'chaise', x: -1.4, z: -7.65, r: 2 }, { type: 'armoire', x: 2.65, z: -5.2, r: 3 },
      { type: 'armoire', x: -8.65, z: -5.4, r: 1 }, { type: 'armoire', x: -8.65, z: -6.5, r: 1 }, { type: 'table', x: -5.2, z: -8.2 },
      { type: 'table', x: 5.0, z: -8.2 }, { type: 'serveur', x: 8.45, z: -5.6, r: 3 }, { type: 'plante', x: -8.4, z: 8.4 }, { type: 'plante', x: 8.4, z: 8.4 },
    ],
    spawns: [[-10.6, 3, -PI / 2], [0, 10.6, 0], [10.6, 3, PI / 2]],
    plans: [
      [wp(-10, 3, [-7, 3], true), wp(-8.2, 3, [-7.4, 6.6]), wp(-7.6, 2.4, [-3.4, 2.4]), wp(-7.6, 1.4, [-7.6, -0.4]), wp(-6.6, -1.6, [-3, -1.4]),
        wp(-6, -2.2, [-6.2, -6.4]), wp(-6, -4, [-6.2, -6.4]), wp(-6, -2.2, [-3, 0]), wp(-4.6, -2.0, [-9, 3]), wp(-4.2, 2.4, [-9, 3]), wp(-7.4, 3.2, [-0.8, 8]), wp(-7.2, 7.2, [-0.8, 8])],
      [wp(0, 10, [0, 7], true), wp(0, 8.4, [-3.4, 2.4]), wp(0, 6, [3.4, 2.4]), wp(0, 3, [0, -1.4]), wp(0, -0.6, [0, -3]),
        wp(0, -4.2, [-1.6, -4.4]), wp(0.4, -5.6, [1.2, -6.6]), wp(0.3, -6.6, [0, -7.6]),
        wp(0, -3.6, [0, 0]), wp(0, -0.6, [-6, 3]), wp(0, 3, [6, 3]), wp(0, 6, [0, 9]), wp(0, 10.8, [0, 12])],
      [wp(10, 3, [7, 3], true), wp(8.2, 3, [7.4, 6.6]), wp(7.6, 2.4, [3.4, 2.4]), wp(7.6, 1.4, [7.6, -0.4]), wp(6.6, -1.6, [3, -1.4]),
        wp(6, -2.2, [6.2, -6.4]), wp(6, -4, [6.2, -6.4]), wp(6, -2.2, [3, 0]), wp(4.6, -2.0, [9, 3]), wp(4.2, 2.4, [9, 3]), wp(7.4, 3.2, [0.8, 8]), wp(7.2, 7.2, [0.8, 8])],
    ],
  },
  { // 14 — binôme, deux otages : la clinique (cinq chambres possibles, trois verrouillées)
    name: 'Niveau 14 · Deux otages, la clinique', short: 'Deux agents, deux otages cachés, portes verrouillées',
    agents: 2, react: 0.72, surprise: 1.1, exec: 10,
    nHostages: 2,
    bounds: [-9, 9, -8, 8],
    rooms: [
      { x0: -9, x1: -3, z0: -8, z1: -1, name: 'la chambre 1' },
      { x0: -3, x1: 3, z0: -8, z1: -1, name: 'la salle de soins' },
      { x0: 3, x1: 9, z0: -8, z1: -1, name: 'la chambre 3' },
      { x0: -9, x1: -3, z0: 1, z1: 8, name: 'la pharmacie' },
      { x0: -3, x1: 3, z0: 1, z1: 8, name: 'l’accueil' },
      { x0: 3, x1: 9, z0: 1, z1: 8, name: 'la chambre 4' },
      { x0: -9, x1: 9, z0: -1, z1: 1, name: 'le couloir' },
    ],
    walls: [
      seg(-9, -8, 9, -8), seg(-9, 8, -0.5, 8), seg(0.5, 8, 9, 8),
      seg(-9, -8, -9, -0.5), seg(-9, 0.5, -9, 8), seg(9, -8, 9, -0.5), seg(9, 0.5, 9, 8),
      seg(-9, -1, -6.5, -1), seg(-5.5, -1, -0.5, -1), seg(0.5, -1, 5.5, -1), seg(6.5, -1, 9, -1),
      seg(-9, 1, -6.5, 1), seg(-5.5, 1, -1.5, 1), seg(1.5, 1, 5.5, 1), seg(6.5, 1, 9, 1),     // l'accueil s'ouvre sur le couloir
      seg(-3, -8, -3, -1), seg(3, -8, 3, -1), seg(-3, 1, -3, 8), seg(3, 1, 3, 8),
      [0, 5.4, 2.6, 0.6, 1.1],                                                              // comptoir d'accueil
    ],
    doors: [
      { x: 0, z: 8, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud' },
      { x: -9, z: 0, along: 'z', swing: PI / 2, out: [-1, 0], name: 'ouest' },
      { x: 9, z: 0, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
      { x: -6, z: -1, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la chambre 1', locked: true, noReinf: true },
      { x: 0, z: -1, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la salle de soins', noReinf: true },
      { x: 6, z: -1, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la chambre 3', locked: true, noReinf: true },
      { x: -6, z: 1, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de la pharmacie', noReinf: true },
      { x: 6, z: 1, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de la chambre 4', locked: true, noReinf: true },
    ],
    enemies: [
      { x: -7.2, z: -6.3, face: [-8, -7], guard: true },
      { x: 7.2, z: -6.3, face: [8, -7], guard: true },
      { x: -4.6, z: -3.2, face: [-6, -1] },
      { x: 1.8, z: -3.0, face: [0, -1] },
      { x: -1.8, z: -5.4, face: [0, -1] },
      { x: 4.6, z: -3.0, face: [6, -1] },
      { x: -4.4, z: 3.4, face: [-6, 1] },
      { x: -7.6, z: 6.6, face: [-6, 1] },
      { x: 4.6, z: 3.2, face: [6, 1] },
      { x: 7.6, z: 6.8, face: [6, 1] },
      { x: -2.0, z: 6.8, face: [0, 8] },
      { x: 2.0, z: 6.8, face: [0, 8] },
      { path: [[-7.5, 0], [7.5, 0]], speed: 1.0 },
      { reinf: true }, { reinf: true }, { reinf: true },
    ],
    hostage: [-8, -7],
    spots: [[-8, -7, -7.2, -6.3], [1.8, -7.0, 1.0, -6.3], [8, -7, 7.2, -6.3], [-8.0, 4.6, -7.2, 4.0], [8.0, 4.4, 7.2, 3.8]],
    mines: [[-3.0, 0.2], [3.0, -0.2], [1.0, -4.6], [6.4, 5.4]],
    props: [{ type: 'baril', x: -8.3, z: 2.2 }, { type: 'caisse', x: 8.2, z: -4.2 }, { type: 'caisse', x: -2.3, z: 2.0 }],
    furniture: [
      { type: 'lit', x: -7.9, z: -3.0, r: 1 }, { type: 'lit', x: 7.9, z: -3.0, r: 3 }, { type: 'lit', x: 7.9, z: 2.4, r: 3 },
      { type: 'lit', x: -0.6, z: -6.9, r: 1 }, { type: 'armoire', x: 2.65, z: -4.0, r: 3 }, { type: 'bureau', x: 1.9, z: -2.1, r: 2 },
      { type: 'armoire', x: -8.65, z: 3.2, r: 1 }, { type: 'armoire', x: -8.65, z: 6.6, r: 1 }, { type: 'table', x: -5.2, z: 5.0 },
      { type: 'canape', x: -2.4, z: 3.6, r: 1 }, { type: 'plante', x: 2.5, z: 1.6 }, { type: 'plante', x: -2.5, z: 7.5 },
    ],
    spawns: [[-10.6, 0, -PI / 2], [0, 9.6, 0]],
    plans: [
      [wp(-10, 0, [-7, 0], true), wp(-8.2, 0, [-4, 0]), wp(-6, 0, [-6, -3]), wp(-6, -2.6, [-4.6, -3.2]), wp(-6.6, -5.2, [-8, -7]),
        wp(-6, -2.6, [-6, 0]), wp(-6, 0.1, [-6, 3]), wp(-6, 2.4, [-4.4, 3.4]), wp(-6.4, 4.0, [-8, 4.6])],
      [wp(0, 9, [0, 6], true), wp(0, 7.0, [-2, 6.8]), wp(-1.8, 6.1, [2, 6.8]), wp(-1.6, 2.4, [0, 0]), wp(0, 0.3, [6, 0]), wp(6, 0, [6, -3]), wp(6, -2.6, [4.6, -3]),
        wp(6.6, -5.2, [8, -7]), wp(6, -2.6, [6, 0]), wp(6, 0.1, [6, 3]), wp(6, 2.4, [4.6, 3.2]), wp(6.4, 3.8, [8, 4.4])],
    ],
  },
  { // 15 — trois agents, deux otages, exfiltration sous alarme : le casino
    name: 'Niveau 15 · Deux otages, le casino', short: 'Trois agents : trouver deux otages et les sortir',
    agents: 3, react: 0.7, surprise: 1.0, exec: 10,
    nHostages: 2,
    bounds: [-10, 10, -9, 9],
    exit: { x: 0, z: 10.8, r: 1.4 },
    rooms: [
      { x0: -10, x1: -4, z0: -9, z1: -3, name: 'la salle des coffres ouest' },
      { x0: -4, x1: 4, z0: -9, z1: -3, name: 'le bureau du directeur' },
      { x0: 4, x1: 10, z0: -9, z1: -3, name: 'la salle des coffres est' },
      { x0: -10, x1: -5, z0: -3, z1: 9, name: 'le bar' },
      { x0: 5, x1: 10, z0: -3, z1: 9, name: 'le salon privé' },
      { x0: -5, x1: 5, z0: -3, z1: 9, name: 'la salle de jeu' },
    ],
    walls: [
      seg(-10, -9, 10, -9), seg(-10, 9, -0.5, 9), seg(0.5, 9, 10, 9),
      seg(-10, -9, -10, 5.5), seg(-10, 6.5, -10, 9), seg(10, -9, 10, 5.5), seg(10, 6.5, 10, 9),
      seg(-10, -3, -7.5, -3), seg(-6.5, -3, -0.5, -3), seg(0.5, -3, 6.5, -3), seg(7.5, -3, 10, -3),
      seg(-4, -9, -4, -3), seg(4, -9, 4, -3),
      seg(-5, -3, -5, 2.5), seg(-5, 3.5, -5, 9), seg(5, -3, 5, 2.5), seg(5, 3.5, 5, 9),
      [-8.6, 1.0, 0.6, 5.0, 1.1],                                                            // comptoir du bar
      [-2.4, 3.2, 0.6, 0.6, WALL_H], [2.4, 3.2, 0.6, 0.6, WALL_H],
    ],
    doors: [
      { x: 0, z: 9, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud' },
      { x: -10, z: 6, along: 'z', swing: PI / 2, out: [-1, 0], name: 'ouest' },
      { x: 10, z: 6, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
      { x: -7, z: -3, along: 'x', swing: PI / 2, out: [0, 1], name: 'des coffres ouest', locked: true, noReinf: true },
      { x: 0, z: -3, along: 'x', swing: PI / 2, out: [0, 1], name: 'du directeur', locked: true, noReinf: true },
      { x: 7, z: -3, along: 'x', swing: PI / 2, out: [0, 1], name: 'des coffres est', locked: true, noReinf: true },
      { x: -5, z: 3, along: 'z', swing: PI / 2, out: [-1, 0], name: 'du bar', noReinf: true },
      { x: 5, z: 3, along: 'z', swing: -PI / 2, out: [1, 0], name: 'du salon privé', locked: true, noReinf: true },
    ],
    enemies: [
      { x: -8.2, z: -7.3, face: [-9, -8], guard: true },
      { x: 8.2, z: -7.3, face: [9, -8], guard: true },
      { x: -6, z: -5, face: [-7, -3] },
      { x: 6, z: -5, face: [7, -3] },
      { x: -2.4, z: -5.6, face: [0, -3] },
      { x: 2.4, z: -7.2, face: [0, -3] },
      { x: -7.4, z: 6.6, face: [-10, 6] },
      { x: -6.4, z: -1.6, face: [-5, 3] },
      { x: 7.4, z: 6.6, face: [10, 6] },
      { x: 6.6, z: -1.6, face: [5, 3] },
      { path: [[-3.6, 0], [3.6, 0]], speed: 1.0 },
      { path: [[3.6, 6.4], [-3.6, 6.4]], speed: 0.9 },
      { x: -3.6, z: 8.2, face: [0, 9] },
      { x: 3.6, z: 8.2, face: [0, 9] },
      { reinf: true }, { reinf: true },
      { wave: true, after: 2.5, door: 1, from: [-12, 6], route: [[-10.6, 6], [-7.8, 4.6]] },
      { wave: true, after: 3.0, door: 2, from: [12, 6], route: [[10.6, 6], [7.8, 4.6]] },
      { wave: true, after: 6.5, door: 0, from: [0, 11], route: [[0, 9.6], [-1.0, 7.8]] },
      { wave: true, after: 7.0, door: 0, from: [0, 11], route: [[0, 9.6], [1.0, 7.8]] },
    ],
    hostage: [-9, -8],
    spots: [[-9, -8, -8.2, -7.3], [-2.6, -8.2, -1.8, -7.5], [9, -8, 8.2, -7.3], [-7.0, 1.8, -6.6, 1.0], [9.0, -2.2, 8.2, -1.6], [8.8, 8.0, 8.0, 7.4]],
    mines: [[0, -1.6], [-3.0, 5.0], [3.2, 4.6], [-7.6, -5.6], [7.0, 2.8]],
    props: [{ type: 'baril', x: -9.2, z: -4.0 }, { type: 'baril', x: 9.2, z: -4.0 }, { type: 'caisse', x: -4.6, z: -8.2 }, { type: 'caisse', x: 4.6, z: -8.2 }],
    furniture: [
      { type: 'table', x: -2.2, z: -0.8 }, { type: 'table', x: 2.2, z: 1.2 }, { type: 'chaise', x: -2.2, z: -0.15, r: 2 }, { type: 'chaise', x: 2.2, z: 0.55 },
      { type: 'canape', x: 9.45, z: 2.2, r: 3 }, { type: 'canape', x: 9.45, z: 4.4, r: 3 }, { type: 'plante', x: 5.6, z: 8.4 },
      { type: 'bureau', x: 1.0, z: -8.3 }, { type: 'chaise', x: 1.0, z: -7.65, r: 2 }, { type: 'armoire', x: -3.65, z: -5.4, r: 3 },
      { type: 'serveur', x: -9.45, z: -6.0, r: 1 }, { type: 'serveur', x: 9.45, z: -6.0, r: 3 },
      { type: 'chaise', x: -7.6, z: 3.2, r: 3 }, { type: 'chaise', x: -7.6, z: -0.4, r: 3 }, { type: 'plante', x: -5.6, z: 8.4 },
    ],
    spawns: [[-11.6, 6, -PI / 2], [0, 10.6, 0], [11.6, 6, PI / 2]],
    plans: [
      [wp(-11, 6, [-8, 6], true), wp(-9.2, 6, [-7.4, 6.6]), wp(-7.4, 4.8, [-6.4, -1.6]), wp(-6.6, 0.6, [-6.4, -1.6]), wp(-7, -2.2, [-6, -5]),
        wp(-7, -4.2, [-8.2, -7.3]), wp(-7, -6.4, [-9, -8]), wp(-7, -2.2, [0, 0]), wp(-6, 3, [0, 3]), wp(-3.6, 3.0, [0, 9]), wp(-1.0, 7.6, [0, 9]), wp(-0.2, 8.2, [0, 9]), wp(0, 10.8, [0, 12])],
      [wp(0, 10, [0, 7], true), wp(0, 8.4, [-3.6, 8.2]), wp(0, 7.6, [3.6, 8.2]), wp(0, 3.2, [0, 0]), wp(0, -1.0, [0, -3]),
        wp(0, -4.4, [-2.4, -5.6]), wp(-1.0, -6.6, [-2.6, -8.2]), wp(0, -4.4, [0, 0]), wp(0, 3.2, [0, 9]), wp(0, 10.8, [0, 12])],
      [wp(11, 6, [8, 6], true), wp(9.2, 6, [7.4, 6.6]), wp(7.4, 4.8, [6.6, -1.6]), wp(6.6, 0.6, [6.6, -1.6]), wp(7, -2.2, [6, -5]),
        wp(7, -4.2, [8.2, -7.3]), wp(7, -6.4, [9, -8]), wp(7, -2.2, [0, 0]), wp(6, 3, [0, 3]), wp(3.6, 3.0, [0, 9]), wp(1.0, 7.6, [0, 9]), wp(0.2, 8.2, [0, 9]), wp(0, 10.8, [0, 12])],
    ],
  },
  { // 16 — binôme, deux otages, exfiltration : la banque
    name: 'Niveau 16 · La banque', short: 'Deux agents, deux otages, coffre-fort, sortie sous le feu',
    agents: 2, react: 0.66, surprise: 0.95, exec: 9,
    nHostages: 2,
    bounds: [-10, 10, -10, 10],
    exit: { x: 0, z: 11.8, r: 1.4 },
    rooms: [
      { x0: -4, x1: 4, z0: -10, z1: -4, name: 'le coffre-fort' },
      { x0: -10, x1: -4, z0: -10, z1: -4, name: 'les archives' },
      { x0: 4, x1: 10, z0: -10, z1: -4, name: 'le poste de sécurité' },
      { x0: -10, x1: -1.5, z0: -4, z1: 2, name: 'les bureaux ouest' },
      { x0: 1.5, x1: 10, z0: -4, z1: 2, name: 'les bureaux est' },
      { x0: -1.5, x1: 1.5, z0: -4, z1: 2, name: 'le couloir' },
      { x0: -10, x1: 10, z0: 2, z1: 10, name: 'le hall' },
    ],
    walls: [
      seg(-10, -10, 10, -10), seg(-10, 10, -0.5, 10), seg(0.5, 10, 10, 10),
      seg(-10, -10, -10, 5.5), seg(-10, 6.5, -10, 10), seg(10, -10, 10, 5.5), seg(10, 6.5, 10, 10),
      seg(-10, 2, -1.5, 2), seg(1.5, 2, 10, 2),
      seg(-1.5, -4, -1.5, -1.5), seg(-1.5, -0.5, -1.5, 2), seg(1.5, -4, 1.5, -1.5), seg(1.5, -0.5, 1.5, 2),
      seg(-10, -4, -7.5, -4), seg(-6.5, -4, -0.5, -4), seg(0.5, -4, 6.5, -4), seg(7.5, -4, 10, -4),
      seg(-4, -10, -4, -4), seg(4, -10, 4, -4),
      [-3, 6, 4, 0.6, 1.1], [3, 6, 4, 0.6, 1.1],                                   // guichets (passage au centre)
      [-6.5, 4.2, 0.6, 0.6, WALL_H], [6.5, 4.2, 0.6, 0.6, WALL_H],
    ],
    doors: [
      { x: 0, z: 10, along: 'x', swing: PI / 2, out: [0, 1], name: 'principale' },
      { x: -10, z: 6, along: 'z', swing: PI / 2, out: [-1, 0], name: 'ouest' },
      { x: 10, z: 6, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
      { x: -1.5, z: -1, along: 'z', swing: PI / 2, out: [1, 0], name: 'des bureaux ouest', locked: true, noReinf: true },
      { x: 1.5, z: -1, along: 'z', swing: -PI / 2, out: [-1, 0], name: 'des bureaux est', noReinf: true },
      { x: -7, z: -4, along: 'x', swing: PI / 2, out: [0, 1], name: 'des archives', noReinf: true },
      { x: 0, z: -4, along: 'x', swing: PI / 2, out: [0, 1], name: 'du coffre-fort', locked: true, noReinf: true },
      { x: 7, z: -4, along: 'x', swing: PI / 2, out: [0, 1], name: 'du poste de sécurité', locked: true, noReinf: true },
    ],
    enemies: [
      { x: -2.2, z: -8.3, face: [-3, -9], guard: true },
      { x: 8.2, z: -8.3, face: [9, -9], guard: true },
      { x: -7, z: 8.2, face: [0, 10] },
      { x: 7, z: 8.2, face: [0, 10] },
      { path: [[-8.4, 3.3], [8.4, 3.3]], speed: 1.0 },
      { x: 0.4, z: -2.6, face: [0, 2] },
      { x: -5, z: -1.6, face: [-1.5, -1] },
      { x: -8, z: 0.6, face: [-1.5, -1] },
      { x: 5, z: -2.6, face: [1.5, -1] },
      { x: 8.2, z: -2.8, face: [1.5, -1] },
      { x: -1.6, z: -6.2, face: [0, -4] },
      { x: -6, z: -6.6, face: [-7, -4] },
      { x: 6, z: -6.6, face: [7, -4] },
      { reinf: true }, { reinf: true },
      { wave: true, after: 2.5, door: 1, from: [-12, 6], route: [[-10.6, 6], [-7.6, 6.6]] },
      { wave: true, after: 3.0, door: 2, from: [12, 6], route: [[10.6, 6], [7.6, 6.6]] },
      { wave: true, after: 3.6, door: 1, from: [-12, 6], route: [[-10.6, 6], [-8.4, 4.4]] },
      { wave: true, after: 7.0, door: 0, from: [0, 12], route: [[0, 10.6], [-1.2, 8.6]] },
      { wave: true, after: 7.6, door: 0, from: [0, 12], route: [[0, 10.6], [1.2, 8.6]] },
    ],
    hostage: [-3, -9],
    spots: [[-3, -9, -2.2, -8.3], [3, -9, 2.2, -8.3], [-9, -9, -8.2, -8.3], [9, -9, 8.2, -8.3], [-9, -3, -8.2, -2.3], [9, 1.2, 8.2, 0.6]],
    mines: [[-4, 3.2], [4, 8.2], [-6, -8.6], [5.2, -0.6], [0, -7.4]],
    props: [{ type: 'caisse', x: -3.2, z: -5.0 }, { type: 'caisse', x: 3.2, z: -5.0 }, { type: 'baril', x: -9.4, z: 7.8 }, { type: 'baril', x: 9.4, z: 7.8 }],
    furniture: [
      { type: 'canape', x: -8.0, z: 9.45, r: 2 }, { type: 'canape', x: 8.0, z: 9.45, r: 2 }, { type: 'plante', x: -1.4, z: 9.4 }, { type: 'plante', x: 1.4, z: 9.4 },
      { type: 'bureau', x: -5, z: 1.4, r: 2 }, { type: 'chaise', x: -5, z: 0.75 }, { type: 'bureau', x: 5, z: 1.4, r: 2 }, { type: 'chaise', x: 5, z: 0.75 },
      { type: 'armoire', x: -9.65, z: -1.6, r: 1 }, { type: 'armoire', x: 9.65, z: -2.2, r: 3 },
      { type: 'armoire', x: -9.65, z: -6.0, r: 1 }, { type: 'armoire', x: -4.65, z: -8.0, r: 3 }, { type: 'table', x: -7.4, z: -7.0 },
      { type: 'serveur', x: 9.45, z: -6.4, r: 3 }, { type: 'serveur', x: 9.45, z: -5.6, r: 3 }, { type: 'bureau', x: 6.0, z: -9.3 },
    ],
    spawns: [[0, 11.6, 0], [-11.6, 6, -PI / 2]],
    plans: [
      [wp(0, 11, [0, 8], true), wp(0, 9.2, [-7, 8.2]), wp(0, 7.4, [7, 8.2]), wp(0, 3.2, [0, -2]), wp(0, 1.0, [0, -2.6]),
        wp(0, -3.2, [-1.6, -6.2]), wp(0, -5.6, [-3, -9]), wp(0.6, -7.0, [3, -9]),
        wp(0, -3.2, [0, 2]), wp(0, 3.2, [0, 10]), wp(0, 8.4, [0, 12]), wp(0, 11.8, [0, 13])],
      [wp(-11, 6, [-8, 6], true), wp(-9.2, 6, [-7, 8.2]), wp(-7.4, 5.6, [-8.4, 3.3]), wp(-3.0, 3.0, [0, 0]), wp(-0.6, 2.8, [0, 0]), wp(-0.6, 1.0, [0, -2.6]),
        wp(-0.6, -1.0, [-5, -1.6]), wp(-3.0, -1.0, [-8, 0.6]), wp(-7.6, -2.4, [-9, -3])],
    ],
  },
  { // 17 — trois agents, deux otages, exfiltration : la prison (cellules verrouillées)
    name: 'Niveau 17 · La prison', short: 'Trois agents : huit cellules, deux otages, couloir sous le feu',
    agents: 3, react: 0.6, surprise: 0.9, exec: 8,
    nHostages: 2,
    bounds: [-12, 12, -10, 10],
    exit: { x: 3, z: 11.8, r: 1.4 },
    rooms: [
      { x0: -12, x1: -6, z0: -10, z1: -1.5, name: 'la cellule 1' },
      { x0: -6, x1: 0, z0: -10, z1: -1.5, name: 'la cellule 2' },
      { x0: 0, x1: 6, z0: -10, z1: -1.5, name: 'la cellule 3' },
      { x0: 6, x1: 12, z0: -10, z1: -1.5, name: 'la cellule 4' },
      { x0: -12, x1: -6, z0: 1.5, z1: 10, name: 'le réfectoire' },
      { x0: -6, x1: 0, z0: 1.5, z1: 10, name: 'l’infirmerie' },
      { x0: 0, x1: 6, z0: 1.5, z1: 10, name: 'le parloir' },
      { x0: 6, x1: 12, z0: 1.5, z1: 10, name: 'le poste de garde' },
      { x0: -12, x1: 12, z0: -1.5, z1: 1.5, name: 'la coursive' },
    ],
    walls: [
      seg(-12, -10, 12, -10), seg(-12, 10, 2.5, 10), seg(3.5, 10, 12, 10),
      seg(-12, -10, -12, -0.5), seg(-12, 0.5, -12, 10), seg(12, -10, 12, -0.5), seg(12, 0.5, 12, 10),
      seg(-12, -1.5, -9.5, -1.5), seg(-8.5, -1.5, -3.5, -1.5), seg(-2.5, -1.5, 2.5, -1.5), seg(3.5, -1.5, 8.5, -1.5), seg(9.5, -1.5, 12, -1.5),
      seg(-12, 1.5, -9.5, 1.5), seg(-8.5, 1.5, -3.5, 1.5), seg(-2.5, 1.5, 2.5, 1.5), seg(3.5, 1.5, 8.5, 1.5), seg(9.5, 1.5, 12, 1.5),
      seg(-6, -10, -6, -1.5), seg(0, -10, 0, -1.5), seg(6, -10, 6, -1.5),
      seg(-6, 1.5, -6, 10), seg(0, 1.5, 0, 10), seg(6, 1.5, 6, 10),
      [-9, 6.0, 3.2, 0.8, 0.9], [-9, 8.4, 3.2, 0.8, 0.9],                         // tables du réfectoire
      [3, 5.8, 4.4, 0.4, 1.2],                                                    // vitre du parloir (muret)
    ],
    doors: [
      { x: -12, z: 0, along: 'z', swing: PI / 2, out: [-1, 0], name: 'ouest' },
      { x: 12, z: 0, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
      { x: 3, z: 10, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud' },
      { x: -9, z: -1.5, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la cellule 1', locked: true, noReinf: true },
      { x: -3, z: -1.5, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la cellule 2', locked: true, noReinf: true },
      { x: 3, z: -1.5, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la cellule 3', locked: true, noReinf: true },
      { x: 9, z: -1.5, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la cellule 4', locked: true, noReinf: true },
      { x: -9, z: 1.5, along: 'x', swing: -PI / 2, out: [0, -1], name: 'du réfectoire', noReinf: true },
      { x: -3, z: 1.5, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de l’infirmerie', locked: true, noReinf: true },
      { x: 3, z: 1.5, along: 'x', swing: -PI / 2, out: [0, -1], name: 'du parloir', noReinf: true },
      { x: 9, z: 1.5, along: 'x', swing: -PI / 2, out: [0, -1], name: 'du poste de garde', locked: true, noReinf: true },
    ],
    enemies: [
      { x: -8.2, z: -8.3, face: [-9, -9], guard: true },
      { x: 8.2, z: -8.3, face: [9, -9], guard: true },
      { x: -10.6, z: -4.0, face: [-9, -1.5] },
      { x: -1.4, z: -4.4, face: [-3, -1.5] },
      { x: 1.4, z: -4.4, face: [3, -1.5] },
      { x: 10.6, z: -4.0, face: [9, -1.5] },
      { x: -10.8, z: 3.6, face: [-9, 1.5] },
      { x: -7.2, z: 4.6, face: [-9, 1.5] },
      { x: -4.6, z: 4.4, face: [-3, 1.5] },
      { x: 1.4, z: 3.6, face: [3, 1.5] },
      { x: 4.8, z: 8.6, face: [3, 10] },
      { x: 7.4, z: 4.2, face: [9, 1.5] },
      { x: 10.8, z: 7.4, face: [9, 1.5] },
      { path: [[-10.6, 0], [10.6, 0]], speed: 1.1 },
      { reinf: true }, { reinf: true }, { reinf: true },
      { wave: true, after: 2.2, door: 0, from: [-14, 0], route: [[-12.6, 0], [-10.4, 0.4]] },
      { wave: true, after: 2.6, door: 1, from: [14, 0], route: [[12.6, 0], [10.4, -0.4]] },
      { wave: true, after: 3.2, door: 0, from: [-14, 0], route: [[-12.6, 0], [-9.6, -0.6]] },
      { wave: true, after: 3.6, door: 1, from: [14, 0], route: [[12.6, 0], [9.6, 0.6]] },
      { wave: true, after: 7.0, door: 2, from: [3, 12], route: [[3, 10.6], [1.6, 8.6]] },
      { wave: true, after: 7.5, door: 2, from: [3, 12], route: [[3, 10.6], [4.6, 7.4]] },
    ],
    hostage: [-9, -9],
    spots: [[-9, -9, -8.2, -8.3], [-3, -9, -2.2, -8.3], [3, -9, 3.8, -8.3], [9, -9, 8.2, -8.3], [-3.0, 9.0, -2.2, 8.3], [9.0, 9.0, 8.2, 8.3]],
    mines: [[-6, 0], [0, 0], [6, 0], [-1.6, 6.6], [10.4, 4.6]],
    props: [{ type: 'baril', x: -11.3, z: 9.3 }, { type: 'baril', x: 11.3, z: 2.2 }, { type: 'caisse', x: -11.2, z: -9.2 }, { type: 'caisse', x: 11.2, z: -9.2 }],
    furniture: [
      { type: 'lit', x: -10.9, z: -6.0 }, { type: 'lit', x: -4.9, z: -6.0 }, { type: 'lit', x: 1.1, z: -6.0 }, { type: 'lit', x: 7.1, z: -6.0 },
      { type: 'lit', x: -1.1, z: 4.6 }, { type: 'lit', x: -4.9, z: 7.0 }, { type: 'armoire', x: -0.35, z: 8.4, r: 3 },
      { type: 'chaise', x: 3, z: 4.9 }, { type: 'chaise', x: 3, z: 6.7, r: 2 },
      { type: 'bureau', x: 9, z: 4.0 }, { type: 'chaise', x: 9, z: 4.65, r: 2 }, { type: 'serveur', x: 11.45, z: 5.6, r: 3 }, { type: 'armoire', x: 6.35, z: 8.0, r: 1 },
    ],
    spawns: [[-13.6, 0, -PI / 2], [3, 11.6, 0], [13.6, 0, PI / 2]],
    plans: [
      [wp(-13, 0, [-10, 0], true), wp(-11.2, 0, [-6, 0]), wp(-9, 0.4, [-9, -4]), wp(-9, -2.6, [-10.6, -4]), wp(-9, -6.6, [-9, -9]),
        wp(-9, -1.0, [-3, 0]), wp(-3.6, 0.3, [-3, -4]), wp(-3, -2.6, [-1.4, -4.4]), wp(-3, -6.6, [-3, -9])],
      [wp(3, 11, [3, 8], true), wp(3, 9.2, [4.8, 8.6]), wp(5.6, 7.4, [1.4, 3.6]), wp(5.6, 4.4, [3, 1.5]), wp(3, 2.4, [3, 0]),
        wp(3, 0.2, [-3, 0]), wp(3, -0.2, [9, 0]), wp(3, 0, [3, 8]), wp(3, 2.4, [3, 10]), wp(5.6, 4.4, [3, 10]), wp(5.6, 7.4, [3, 10]), wp(3, 9.2, [3, 12]), wp(3, 11.8, [3, 13])],
      [wp(13, 0, [10, 0], true), wp(11.2, 0, [6, 0]), wp(9, -0.4, [9, -4]), wp(9, -2.6, [10.6, -4]), wp(9, -6.6, [9, -9]),
        wp(9, -1.0, [3, 0]), wp(3.6, -0.3, [3, -4]), wp(3, -2.6, [1.4, -4.4]), wp(3, -6.6, [3, -9])],
    ],
  },
  {
    name: 'Niveau 18 · L’ambassade', short: 'Trois agents : onze pièces, deux otages, alarme et assaut final',
    agents: 3, react: 0.55, surprise: 0.85, exec: 8,
    nHostages: 2, safeHostages: true,           // les ennemis ne peuvent ni exécuter ni abattre les otages
    bounds: [-14, 14, -12, 12],
    exit: { x: 0, z: 13.8, r: 1.4 },
    rooms: [
      { x0: -14, x1: -7, z0: -12, z1: -4, name: 'la bibliothèque' },
      { x0: -7, x1: 0, z0: -12, z1: -4, name: 'le bureau de l’ambassadeur' },
      { x0: 0, x1: 7, z0: -12, z1: -4, name: 'la salle des coffres' },
      { x0: 7, x1: 14, z0: -12, z1: -4, name: 'les archives' },
      { x0: -14, x1: -4, z0: -1.5, z1: 3.5, name: 'la salle de bal' },
      { x0: -4, x1: 4, z0: -1.5, z1: 3.5, name: 'l’atrium' },
      { x0: 4, x1: 14, z0: -1.5, z1: 3.5, name: 'la cuisine' },
      { x0: -14, x1: -5, z0: 6, z1: 12, name: 'le salon' },
      { x0: -5, x1: 5, z0: 6, z1: 12, name: 'le hall' },
      { x0: 5, x1: 14, z0: 6, z1: 12, name: 'la sécurité' },
      { x0: -14, x1: 14, z0: -4, z1: -1.5, name: 'la galerie nord' },
      { x0: -14, x1: 14, z0: 3.5, z1: 6, name: 'la galerie sud' },
    ],
    walls: [
      seg(-14, -12, 14, -12), seg(-14, 12, -0.5, 12), seg(0.5, 12, 14, 12),
      seg(-14, -12, -14, -3.25), seg(-14, -2.25, -14, 12), seg(14, -12, 14, 4.25), seg(14, 5.25, 14, 12),
      seg(-14, -4, -11, -4), seg(-10, -4, -4, -4), seg(-3, -4, 3, -4), seg(4, -4, 10, -4), seg(11, -4, 14, -4),
      seg(-7, -12, -7, -4), seg(0, -12, 0, -4), seg(7, -12, 7, -4),
      seg(-14, -1.5, -9.5, -1.5), seg(-8.5, -1.5, -0.5, -1.5), seg(0.5, -1.5, 8.5, -1.5), seg(9.5, -1.5, 14, -1.5),
      seg(-4, -1.5, -4, 0.5), seg(-4, 1.5, -4, 3.5), seg(4, -1.5, 4, 3.5),
      seg(-14, 3.5, -9.5, 3.5), seg(-8.5, 3.5, -0.5, 3.5), seg(0.5, 3.5, 8.5, 3.5), seg(9.5, 3.5, 14, 3.5),
      seg(-14, 6, -10, 6), seg(-9, 6, -0.5, 6), seg(0.5, 6, 9, 6), seg(10, 6, 14, 6),
      seg(-5, 6, -5, 12), seg(5, 6, 5, 12),
      [0, 1, 1.6, 1.6, 0.9],                                                      // fontaine de l'atrium
      [6.9, 0.8, 2.2, 0.8, 1.0],                                                  // plan de travail de la cuisine
      [3.4, 10.4, 2.4, 0.7, 1.1],                                                 // comptoir d'accueil du hall
    ],
    doors: [
      { x: -14, z: -2.75, along: 'z', swing: PI / 2, out: [-1, 0], name: 'ouest' },
      { x: 14, z: 4.75, along: 'z', swing: -PI / 2, out: [1, 0], name: 'est' },
      { x: 0, z: 12, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud' },
      { x: -10.5, z: -4, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la bibliothèque', locked: true, noReinf: true },
      { x: -3.5, z: -4, along: 'x', swing: PI / 2, out: [0, 1], name: 'du bureau', noReinf: true },
      { x: 3.5, z: -4, along: 'x', swing: PI / 2, out: [0, 1], name: 'des coffres', locked: true, noReinf: true },
      { x: 10.5, z: -4, along: 'x', swing: PI / 2, out: [0, 1], name: 'des archives', noReinf: true },
      { x: -9, z: -1.5, along: 'x', swing: -PI / 2, out: [0, -1], name: 'nord de la salle de bal', noReinf: true },
      { x: 0, z: -1.5, along: 'x', swing: -PI / 2, out: [0, -1], name: 'nord de l’atrium', noReinf: true },
      { x: 9, z: -1.5, along: 'x', swing: -PI / 2, out: [0, -1], name: 'nord de la cuisine', locked: true, noReinf: true },
      { x: -9, z: 3.5, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud de la salle de bal', noReinf: true },
      { x: 0, z: 3.5, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud de l’atrium', noReinf: true },
      { x: 9, z: 3.5, along: 'x', swing: PI / 2, out: [0, 1], name: 'sud de la cuisine', noReinf: true },
      { x: -4, z: 1, along: 'z', swing: -PI / 2, out: [1, 0], name: 'de la salle de bal', locked: true, noReinf: true },
      { x: -9.5, z: 6, along: 'x', swing: -PI / 2, out: [0, -1], name: 'du salon', locked: true, noReinf: true },
      { x: 0, z: 6, along: 'x', swing: -PI / 2, out: [0, -1], name: 'du hall', noReinf: true },
      { x: 9.5, z: 6, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de la sécurité', locked: true, noReinf: true },
    ],
    enemies: [
      { x: -11.7, z: -9.8, face: [-12, -11], guard: true },
      { x: 11.7, z: -9.8, face: [12, -11], guard: true },
      { x: -8.6, z: -7.0, face: [-10.5, -4] },
      { x: -5.2, z: -7.6, face: [-3.5, -4] },
      { x: -1.2, z: -6.2, face: [-3.5, -4] },
      { x: 1.6, z: -7.0, face: [3.5, -4] },
      { x: 8.8, z: -8.0, face: [10.5, -4] },
      { x: 12.8, z: -6.0, face: [10.5, -4] },
      { x: -12.2, z: 0.2, face: [-9, -1.5] },
      { x: -6.0, z: 2.4, face: [-9, 3.5] },
      { x: -2.6, z: -0.4, face: [0, -1.5] },
      { x: 2.6, z: 2.6, face: [0, 3.5] },
      { x: 5.8, z: 2.6, face: [9, 3.5] },
      { x: 11.8, z: -0.4, face: [9, -1.5] },
      { x: -7.0, z: 8.4, face: [-9.5, 6] },
      { x: -3.0, z: 9.4, face: [0, 12] },
      { x: 3.0, z: 8.2, face: [0, 6] },
      { x: 7.0, z: 8.6, face: [9.5, 6] },
      { x: 12.4, z: 7.6, face: [9.5, 6] },
      { path: [[-12, -2.75], [12, -2.75]], speed: 1.0 },
      { path: [[12, 4.75], [-12, 4.75]], speed: 1.0 },
      { reinf: true }, { reinf: true }, { reinf: true },
      { wave: true, after: 2.0, door: 0, from: [-16, -2.75], route: [[-14.6, -2.75], [-12.4, -2.4]] },
      { wave: true, after: 2.4, door: 1, from: [16, 4.75], route: [[14.6, 4.75], [12.4, 4.4]] },
      { wave: true, after: 3.0, door: 0, from: [-16, -2.75], route: [[-14.6, -2.75], [-11.6, -3.2]] },
      { wave: true, after: 3.4, door: 1, from: [16, 4.75], route: [[14.6, 4.75], [11.6, 5.2]] },
      { wave: true, after: 5.5, door: 2, from: [0, 14], route: [[0, 12.6], [-1.6, 10.6]] },
      { wave: true, after: 6.0, door: 2, from: [0, 14], route: [[0, 12.6], [1.4, 8.4]] },
      { wave: true, after: 8.5, door: 0, from: [-16, -2.75], route: [[-14.6, -2.75], [-9, -2.6]] },
      { wave: true, after: 9.0, door: 1, from: [16, 4.75], route: [[14.6, 4.75], [9, 4.9]] },
    ],
    hostage: [-12.5, -10.5],
    spots: [[-12.5, -10.5, -11.7, -9.8], [-2.0, -10.6, -2.8, -9.8], [5.6, -10.6, 4.8, -9.8], [12.5, -10.5, 11.7, -9.8],
      [-12.6, 10.8, -11.8, 10.1], [12.6, 10.8, 11.8, 10.1], [12.8, 2.6, 12.0, 2.0]],
    mines: [[-6.2, -2.75], [6.2, -2.75], [-4.6, 4.75], [4.6, 4.75], [-2.0, 1.8], [10.0, -9.6], [-10.2, 9.2]],
    props: [{ type: 'baril', x: -13.3, z: 11.3 }, { type: 'baril', x: 13.3, z: 11.3 }, { type: 'caisse', x: 6.3, z: -6.6 }, { type: 'caisse', x: 1.0, z: -11.2 }, { type: 'caisse', x: 13.2, z: -0.8 }],
    furniture: [
      { type: 'armoire', x: -13.65, z: -7.0, r: 1 }, { type: 'armoire', x: -13.65, z: -9.0, r: 1 }, { type: 'table', x: -9.6, z: -9.0 }, { type: 'chaise', x: -9.6, z: -8.3, r: 2 },
      { type: 'bureau', x: -4.8, z: -10.4 }, { type: 'chaise', x: -4.8, z: -9.75, r: 2 }, { type: 'canape', x: -5.3, z: -11.45 }, { type: 'plante', x: -0.5, z: -4.6 },
      { type: 'serveur', x: 13.45, z: -9.0, r: 3 }, { type: 'armoire', x: 7.35, z: -9.0, r: 1 }, { type: 'armoire', x: 7.35, z: -7.0, r: 1 },
      { type: 'table', x: -11.0, z: 2.0 }, { type: 'table', x: -7.4, z: 0.4 }, { type: 'chaise', x: -11.0, z: 2.65, r: 2 }, { type: 'chaise', x: -7.4, z: -0.25 },
      { type: 'plante', x: -3.4, z: 3.0 }, { type: 'plante', x: 3.4, z: -1.0 },
      { type: 'canape', x: -9.6, z: 11.45, r: 2 }, { type: 'table', x: -12.4, z: 8.0 }, { type: 'plante', x: -5.5, z: 11.5 },
      { type: 'canape', x: -2.6, z: 11.45, r: 2 },
      { type: 'bureau', x: 8.0, z: 10.6, r: 2 }, { type: 'chaise', x: 8.0, z: 9.95 }, { type: 'serveur', x: 13.45, z: 9.6, r: 3 }, { type: 'armoire', x: 5.35, z: 8.0, r: 1 },
    ],
    spawns: [[-15.6, -2.75, -PI / 2], [0, 13.6, 0], [15.6, 4.75, PI / 2]],
    plans: [
      [wp(-15, -2.75, [-12, -2.75], true), wp(-13, -2.75, [-10.5, -4]), wp(-10.5, -3.0, [-10.5, -8]), wp(-10.5, -5.4, [-8.6, -7]), wp(-10.5, -8.4, [-12.5, -10.5]),
        wp(-10.5, -3.0, [-3.5, -2.75]), wp(-3.5, -2.9, [-3.5, -8]), wp(-3.5, -5.4, [-5.2, -7.6]), wp(-2.0, -7.4, [-2, -10.6])],
      [wp(0, 13, [0, 10], true), wp(0, 11, [-3, 9.4]), wp(0, 7.6, [3, 8.2]), wp(0, 5, [0, 0]), wp(0, 2.6, [-2.6, -0.4]), wp(-1.4, 1.8, [-2.6, -0.4]), wp(-1.4, -0.6, [0, -1.5]), wp(0, -0.8, [0, -4]),
        wp(0, -2.75, [3.5, -4]), wp(3.5, -3.0, [3.5, -8]), wp(3.5, -5.4, [1.6, -7]), wp(4.4, -8.4, [5.6, -10.6]),
        wp(3.5, -3.0, [0, -2.75]), wp(0, -2.75, [0, 0]), wp(0, -0.8, [0, 3.5]), wp(-1.4, -0.6, [0, 3.5]), wp(-1.4, 1.8, [0, 6]), wp(0, 2.6, [0, 6]), wp(0, 5, [0, 10]), wp(0, 7.6, [0, 12]), wp(0, 11, [0, 13]), wp(0, 13.8, [0, 15])],
      [wp(15, 4.75, [12, 4.75], true), wp(13, 4.75, [9.5, 6]), wp(9.5, 5.2, [9.5, 9]), wp(9.5, 7.4, [12.4, 7.6]),
        wp(9.5, 5.0, [9, 3.5]), wp(9, 2.8, [11.8, -0.4]), wp(9, -0.8, [9, -1.5]), wp(9, -2.6, [10.5, -4]), wp(10.5, -2.75, [10.5, -8]), wp(10.5, -5.4, [8.8, -8]), wp(10.5, -8.4, [12.5, -10.5])],
    ],
  },
  { // 19 — la villa (seul)
    name: 'Niveau 19 · La villa', short: 'Seul : une maison, sept pièces ; ramener l’otage dehors',
    agents: 1, react: 0.95, surprise: 1.4, exec: 12,
    bounds: [-8, 8, -6, 6],
    exit: { x: -4.5, z: 7.8, r: 1.3 },
    rooms: [
      { x0: -8, x1: -1, z0: 0, z1: 6, name: 'le salon', floor: 'parquet' },
      { x0: -1, x1: 4, z0: 0, z1: 6, name: 'la cuisine', floor: 'tomettes' },
      { x0: 4, x1: 8, z0: 0, z1: 6, name: 'le garage', floor: 'beton' },
      { x0: -8, x1: -3, z0: -6, z1: 0, name: 'la chambre', floor: 'moquette' },
      { x0: -3, x1: 0, z0: -6, z1: 0, name: 'la salle de bains', floor: 'bleu' },
      { x0: 0, x1: 4, z0: -6, z1: 0, name: 'le bureau', floor: 'marbre' },
      { x0: 4, x1: 8, z0: -6, z1: 0, name: 'la buanderie', floor: 'lino' },
    ],
    walls: [
      seg(-8, -6, 8, -6),
      seg(-8, 6, -7, 6), win(-7, 6, -5, 6), seg(-4, 6, 8, 6),
      seg(-8, -6, -8, -4), win(-8, -4, -8, -2), seg(-8, -2, -8, 1), win(-8, 1, -8, 4), seg(-8, 4, -8, 6),
      seg(8, -6, 8, 2.5), seg(8, 3.5, 8, 6),
      seg(-8, 0, -6, 0), seg(-5, 0, 1.5, 0), seg(2.5, 0, 5.5, 0), seg(6.5, 0, 8, 0),
      seg(-1, 0, -1, 2), seg(-1, 4, -1, 6),
      seg(4, 0, 4, 4), seg(4, 5, 4, 6),
      seg(-3, -6, -3, -5), seg(-3, -4, -3, 0),
      seg(0, -6, 0, 0),
      seg(4, -6, 4, -2.5), seg(4, -1.5, 4, 0),
      [1.6, 3.2, 1.6, 0.8, 0.95],                                               // îlot de la cuisine
    ],
    doors: [
      { x: -4.5, z: 6, along: 'x', swing: PI / 2, out: [0, 1], name: 'd’entrée' },
      { x: 8, z: 3, along: 'z', swing: -PI / 2, out: [1, 0], name: 'du garage' },
      { x: -5.5, z: 0, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la chambre', noReinf: true },
      { x: 2, z: 0, along: 'x', swing: PI / 2, out: [0, 1], name: 'du bureau', locked: true, noReinf: true },
      { x: 6, z: 0, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la buanderie', noReinf: true },
      { x: 4, z: 4.5, along: 'z', swing: PI / 2, out: [-1, 0], name: 'cuisine-garage', locked: true, noReinf: true },
      { x: -3, z: -4.5, along: 'z', swing: PI / 2, out: [-1, 0], name: 'de la salle de bains', noReinf: true },
      { x: 4, z: -2, along: 'z', swing: PI / 2, out: [-1, 0], name: 'bureau-buanderie', noReinf: true },
    ],
    enemies: [
      { x: -6.4, z: -1.6, face: [-7.3, -1.2], guard: true },
      { x: -6.5, z: 4.6, face: [-4.5, 6] },
      { x: -2.2, z: 1.3, face: [-5.5, 0] },
      { x: 2.6, z: 1.4, face: [2, 0] },
      { x: 6.0, z: 4.6, face: [8, 3] },
      { x: -4.0, z: -2.0, face: [-5.5, 0] },
      { x: 1.0, z: -1.3, face: [2, 0] },
      { x: 5.2, z: -3.8, face: [4, -2] },
      { path: [[-6, 2.2], [2.5, 2.2]], speed: 0.8 },
      { reinf: true },
      { wave: true, after: 3.0, door: 1, from: [10, 3], route: [[8.6, 3], [6.4, 2.6]] },
      { wave: true, after: 6.5, door: 0, from: [-4.5, 8.6], route: [[-4.5, 6.6], [-6.2, 4.2]] },
    ],
    hostage: [-7.3, -1.2],
    spots: [[-7.3, -1.2, -6.4, -1.6], [-1.8, -2.6, -1.0, -1.8], [3.3, -4.6, 2.9, -3.4], [7.3, -3.8, 6.6, -3.0]],
    mines: [],
    props: [{ type: 'caisse', x: 4.8, z: 0.8 }, { type: 'baril', x: 4.7, z: 5.4 }],
    furniture: [
      { type: 'canape', x: -5.5, z: 3.4 }, { type: 'tele', x: -5.5, z: 5.6, r: 2 }, { type: 'fauteuil', x: -7.3, z: 2.8, r: 1 },
      { type: 'table', x: -2.6, z: 4.6 }, { type: 'plante', x: -1.6, z: 5.5 }, { type: 'piano', x: -2.4, z: 0.45 },
      { type: 'frigo', x: 3.55, z: 0.5 }, { type: 'cuisiniere', x: 0.0, z: 0.45 }, { type: 'table', x: 1.6, z: 5.0 }, { type: 'chaise', x: 0.7, z: 5.0, r: 1 }, { type: 'chaise', x: 2.5, z: 5.0, r: 3 },
      { type: 'etabli', x: 6.0, z: 5.45, r: 2 }, { type: 'rayonnage', x: 7.55, z: 1.4, r: 3 },
      { type: 'lit', x: -6.0, z: -4.9 }, { type: 'armoire', x: -7.7, z: -3.4, r: 1 }, { type: 'plante', x: -3.5, z: -5.5 },
      { type: 'baignoire', x: -0.55, z: -5.0 }, { type: 'lavabo', x: -2.4, z: -0.42, r: 2 },
      { type: 'bureau', x: 1.6, z: -5.4 }, { type: 'chaise', x: 1.6, z: -4.75, r: 2 }, { type: 'armoire', x: 0.35, z: -3.0, r: 1 },
      { type: 'rayonnage', x: 6.0, z: -5.55 },
    ],
    spawns: [[-4.5, 7.6, 0]],
    plans: [[
      wp(-4.5, 7, [-4.5, 4], true), wp(-4.5, 5.2, [-6.5, 4.6]), wp(-3.6, 2.4, [-2.2, 1.3]), wp(-5.5, 1.2, [-5.5, -2]),
      wp(-5.5, -1.0, [-4, -2]), wp(-4.4, -3.0, [-3, -4.5]), wp(-3.6, -4.5, [-1, -4.5]), wp(-2.4, -4.4, [-1.8, -2.6]),
    ]],
  },
  { // 20 — le club de jazz (binôme)
    name: 'Niveau 20 · Le club de jazz', short: 'Deux agents : scène, bar, billard, cave, loges ; ramener l’otage',
    agents: 2, react: 0.9, surprise: 1.35, exec: 12,
    bounds: [-10, 10, -7, 7],
    exit: { x: -11.8, z: -3, r: 1.3 },
    rooms: [
      { x0: -10, x1: 2, z0: -7, z1: 1, name: 'la salle de concert', floor: 'parquet' },
      { x0: 2, x1: 10, z0: -7, z1: -1, name: 'le bar', floor: 'damier' },
      { x0: 2, x1: 10, z0: -1, z1: 7, name: 'la salle de billard', floor: 'vert' },
      { x0: -10, x1: -4, z0: 1, z1: 7, name: 'la cave à vin', floor: 'tomettes' },
      { x0: -4, x1: 2, z0: 1, z1: 7, name: 'les loges', floor: 'rouge' },
    ],
    walls: [
      seg(-10, -7, 5.5, -7), seg(6.5, -7, 10, -7), seg(-10, 7, 10, 7),
      seg(-10, -7, -10, -3.5), seg(-10, -2.5, -10, 7),
      seg(10, -7, 10, -5), win(10, -5, 10, -2.5), seg(10, -2.5, 10, 2.5), seg(10, 3.5, 10, 7),
      seg(2, -7, 2, -4.5), seg(2, -3.5, 2, 4.5), seg(2, 5.5, 2, 7),
      seg(2, -1, 3.5, -1), seg(4.5, -1, 8, -1), seg(9, -1, 10, -1),
      seg(-10, 1, -7.5, 1), seg(-6.5, 1, -1.5, 1), seg(-0.5, 1, 2, 1),
      seg(-4, 1, -4, 3.5), seg(-4, 4.5, -4, 7),
      [-4, -6.0, 6, 1.6, 0.45],                                                   // la scène
      [6, -3.6, 3.6, 0.7, 1.1],                                                   // le comptoir du bar
    ],
    doors: [
      { x: -10, z: -3, along: 'z', swing: PI / 2, out: [-1, 0], name: 'des artistes' },
      { x: 6, z: -7, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de la rue' },
      { x: 10, z: 3, along: 'z', swing: -PI / 2, out: [1, 0], name: 'de la cour' },
      { x: 2, z: -4, along: 'z', swing: PI / 2, out: [-1, 0], name: 'salle-bar', noReinf: true },
      { x: 4, z: -1, along: 'x', swing: -PI / 2, out: [0, -1], name: 'bar-billard', noReinf: true },
      { x: 8.5, z: -1, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de service', noReinf: true },
      { x: -7, z: 1, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de la cave', locked: true, noReinf: true },
      { x: -1, z: 1, along: 'x', swing: -PI / 2, out: [0, -1], name: 'des loges', noReinf: true },
      { x: -4, z: 4, along: 'z', swing: -PI / 2, out: [1, 0], name: 'cave-loges', noReinf: true },
      { x: 2, z: 5, along: 'z', swing: PI / 2, out: [-1, 0], name: 'loges-billard', locked: true, noReinf: true },
    ],
    enemies: [
      { x: -5.6, z: 5.4, face: [-5, 6.2], guard: true },
      { x: -8.0, z: -1.6, face: [-10, -3] },
      { x: -1.4, z: -4.2, face: [2, -4] },
      { x: 6.0, z: -5.2, face: [6, -7] },
      { x: 3.4, z: -2.2, face: [2, -4] },
      { x: 4.0, z: 1.4, face: [4, -1] },
      { x: 8.5, z: 0.6, face: [10, 3] },
      { x: -8.5, z: 3.0, face: [-7, 1] },
      { x: -2.5, z: 4.6, face: [-1, 1] },
      { path: [[-8, -0.3], [0.5, -0.3]], speed: 0.9 },
      { reinf: true }, { reinf: true },
      { wave: true, after: 2.5, door: 1, from: [6, -9], route: [[6, -7.6], [8.6, -5.2]] },
      { wave: true, after: 3.0, door: 2, from: [12, 3], route: [[10.6, 3], [8.6, 2.0]] },
      { wave: true, after: 7.0, door: 0, from: [-12, -3], route: [[-10.6, -3], [-8.4, -4.6]] },
    ],
    hostage: [-5, 6.2],
    spots: [[-5.0, 6.2, -5.6, 5.4], [0.8, 6.2, 0.2, 5.4], [9.0, 6.2, 8.3, 5.6], [9.0, -6.2, 8.3, -5.6], [-9.0, -6.0, -8.2, -5.4]],
    mines: [],
    props: [{ type: 'caisse', x: 9.4, z: -1.8 }, { type: 'baril', x: -9.4, z: 6.4 }],
    furniture: [
      { type: 'piano', x: 0.6, z: -6.4 }, { type: 'table', x: -6.5, z: -3.4 }, { type: 'chaise', x: -6.5, z: -2.75, r: 2 }, { type: 'table', x: -3.5, z: -3.0 }, { type: 'chaise', x: -3.5, z: -2.35, r: 2 },
      { type: 'tabouret', x: 4.8, z: -2.95 }, { type: 'tabouret', x: 6.0, z: -2.95 }, { type: 'tabouret', x: 7.2, z: -2.95 }, { type: 'frigo', x: 3.0, z: -6.5 },
      { type: 'billard', x: 6.0, z: 4.2 }, { type: 'banc', x: 6.0, z: 6.6, r: 2 }, { type: 'fauteuil', x: 3.0, z: 6.3, r: 2 },
      { type: 'tonneau', x: -9.45, z: 1.9 }, { type: 'tonneau', x: -9.45, z: 2.75 }, { type: 'tonneau', x: -9.45, z: 3.6 }, { type: 'rayonnage', x: -7.0, z: 6.55, r: 2 },
      { type: 'canape', x: -1.5, z: 6.45, r: 2 }, { type: 'armoire', x: -3.65, z: 2.4, r: 1 }, { type: 'lavabo', x: 1.65, z: 2.4, r: 3 },
    ],
    spawns: [[-11.6, -3, -PI / 2], [11.6, 3, PI / 2]],
    plans: [
      [wp(-11, -3, [-8, -3], true), wp(-9, -3, [-8, -1.6]), wp(-7.2, -0.6, [-7, 1]), wp(-7, 2.4, [-8.5, 3]), wp(-6.4, 4.6, [-5, 6.2])],
      [wp(11, 3, [8, 3], true), wp(9, 3, [8.5, 0.6]), wp(7.6, 2.0, [4, 1.4]), wp(8.5, 0, [8.5, -3]), wp(8.6, -2.4, [6, -5.2]), wp(8.6, -4.6, [9, -6.2])],
    ],
  },
  { // 21 — l'usine (trio, exfiltration)
    name: 'Niveau 21 · L’usine', short: 'Trois agents : atelier, entrepôt, quai ; ramener l’otage au camion',
    agents: 3, react: 0.85, surprise: 1.3, exec: 12,
    bounds: [-12, 12, -9, 9],
    exit: { x: 7, z: 10.8, r: 1.4 },
    rooms: [
      { x0: -12, x1: 2, z0: -9, z1: 1, name: 'l’atelier', floor: 'tole' },
      { x0: 2, x1: 12, z0: -9, z1: 3, name: 'l’entrepôt', floor: 'beton' },
      { x0: 2, x1: 12, z0: 3, z1: 9, name: 'le quai de chargement', floor: 'bitume' },
      { x0: -12, x1: -5, z0: 1, z1: 9, name: 'la salle de pause', floor: 'carrelage' },
      { x0: -5, x1: 2, z0: 1, z1: 5, name: 'le bureau du contremaître', floor: 'moquette' },
      { x0: -5, x1: 2, z0: 5, z1: 9, name: 'les vestiaires', floor: 'lino' },
    ],
    walls: [
      seg(-12, -9, 6.5, -9), seg(7.5, -9, 12, -9), seg(-12, 9, 6.5, 9), seg(7.5, 9, 12, 9),
      seg(-12, -9, -12, -4.5), seg(-12, -3.5, -12, 3), win(-12, 3, -12, 5), seg(-12, 5, -12, 9),
      seg(12, -9, 12, -6), win(12, -6, 12, -3), seg(12, -3, 12, 9),
      seg(2, -9, 2, -6.5), seg(2, -5.5, 2, -1.5), seg(2, 0.5, 2, 6.5), seg(2, 7.5, 2, 9),
      seg(-12, 1, -9.5, 1), seg(-8.5, 1, -2, 1), seg(-1, 1, 2, 1),
      seg(-5, 1, -5, 2.5), seg(-5, 3.5, -5, 9),
      seg(-5, 5, -3.5, 5), seg(-2.5, 5, -1, 5), win(-1, 5, 1, 5), seg(1, 5, 2, 5),
      seg(2, 3, 8, 3), seg(10, 3, 12, 3),
      [-7, -4, 0.5, 0.5, WALL_H], [-2, -4, 0.5, 0.5, WALL_H], [7, -3, 0.5, 0.5, WALL_H],   // piliers
    ],
    doors: [
      { x: -12, z: -4, along: 'z', swing: PI / 2, out: [-1, 0], name: 'ouest' },
      { x: 7, z: -9, along: 'x', swing: -PI / 2, out: [0, -1], name: 'nord' },
      { x: 7, z: 9, along: 'x', swing: PI / 2, out: [0, 1], name: 'du quai' },
      { x: 2, z: -6, along: 'z', swing: PI / 2, out: [-1, 0], name: 'atelier-entrepôt', noReinf: true },
      { x: -9, z: 1, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de la salle de pause', noReinf: true },
      { x: -1.5, z: 1, along: 'x', swing: -PI / 2, out: [0, -1], name: 'du bureau', locked: true, noReinf: true },
      { x: -5, z: 3, along: 'z', swing: PI / 2, out: [-1, 0], name: 'pause-bureau', noReinf: true },
      { x: -3, z: 5, along: 'x', swing: -PI / 2, out: [0, -1], name: 'des vestiaires', noReinf: true },
      { x: 2, z: 7, along: 'z', swing: -PI / 2, out: [1, 0], name: 'vestiaires-quai', locked: true, noReinf: true },
    ],
    enemies: [
      { x: -3.4, z: 7.6, face: [-4.2, 8.2], guard: true },
      { x: -8.5, z: -5.5, face: [-12, -4] },
      { x: -4.5, z: -1.5, face: [-1.5, 1] },
      { x: 0.0, z: -7.0, face: [2, -6] },
      { x: 4.0, z: -7.5, face: [7, -9] },
      { x: 9.6, z: -4.8, face: [7, -9] },
      { x: 4.5, z: 0.8, face: [2, -0.5] },
      { x: 10.5, z: 1.5, face: [9, 3] },
      { x: 5.0, z: 6.0, face: [7, 9] },
      { x: 10.5, z: 7.5, face: [9, 3] },
      { x: -10.5, z: 4.0, face: [-9, 1] },
      { x: -6.5, z: 7.5, face: [-5, 3] },
      { x: 0.8, z: 1.8, face: [-1.5, 1] },
      { x: 0.8, z: 6.4, face: [2, 7] },
      { path: [[-10, -2.4], [0, -2.4]], speed: 1.0 },
      { reinf: true }, { reinf: true },
      { wave: true, after: 2.5, door: 0, from: [-14, -4], route: [[-12.6, -4], [-10.4, -3.6]] },
      { wave: true, after: 3.2, door: 1, from: [7, -11], route: [[7, -9.6], [8.2, -7.6]] },
      { wave: true, after: 6.0, door: 2, from: [7, 11], route: [[7, 9.6], [5.6, 7.4]] },
      { wave: true, after: 6.5, door: 2, from: [7, 11], route: [[7, 9.6], [9.0, 6.6]] },
    ],
    hostage: [-4.2, 8.2],
    spots: [[-4.2, 8.2, -3.4, 7.6], [-11.2, 8.2, -10.4, 7.6], [-4.2, 1.8, -3.4, 2.4], [-11.2, -8.2, -10.4, -7.6], [11.2, -8.2, 10.4, -7.6]],
    mines: [[-6.5, -6.5], [10.0, -0.5], [-8.2, 4.4]],
    props: [{ type: 'caisse', x: 3.0, z: 8.2 }, { type: 'caisse', x: 3.9, z: 8.2 }, { type: 'caisse', x: 11.2, z: 4.0 }, { type: 'baril', x: 11.3, z: 8.3 }, { type: 'baril', x: 3.0, z: -1.9 }, { type: 'caisse', x: 11.1, z: -0.8 }],
    furniture: [
      { type: 'machine', x: -6.5, z: -8.0 }, { type: 'machine', x: -2.5, z: -8.0 }, { type: 'etabli', x: -11.45, z: -0.6, r: 1 }, { type: 'etabli', x: -6.0, z: -0.5, r: 2 },
      { type: 'rayonnage', x: 5.0, z: -4.5 }, { type: 'rayonnage', x: 10.0, z: -2.5 }, { type: 'rayonnage', x: 5.0, z: -2.2 },
      { type: 'distributeur', x: -11.45, z: 2.0, r: 1 }, { type: 'table', x: -8.5, z: 5.6 }, { type: 'chaise', x: -8.5, z: 6.25, r: 2 }, { type: 'banc', x: -8.0, z: 8.6, r: 2 }, { type: 'frigo', x: -5.5, z: 6.4, r: 3 },
      { type: 'bureau', x: -0.4, z: 4.4, r: 2 }, { type: 'chaise', x: -0.4, z: 3.75 }, { type: 'armoire', x: 1.65, z: 2.4, r: 3 },
      { type: 'casier', x: -4.6, z: 6.3, r: 1 }, { type: 'casier', x: -1.0, z: 8.6, r: 2 }, { type: 'banc', x: -1.0, z: 6.9 },
    ],
    spawns: [[-13.6, -4, -PI / 2], [7, -10.6, PI], [7, 10.6, 0]],
    plans: [
      [wp(-13, -4, [-10, -4], true), wp(-11, -4, [-8.5, -5.5]), wp(-9.5, -2.6, [-4.5, -1.5]), wp(-9, 0.2, [-9, 3]), wp(-9.6, 2.4, [-10.5, 4]), wp(-10, 6.8, [-11.2, 8.2])],
      [wp(7, -10, [7, -7], true), wp(7, -8, [4, -7.5]), wp(8, -5.8, [9.6, -4.8]), wp(8, 1.2, [10.5, 1.5]), wp(9, 2.4, [9, 5]), wp(9, 4.4, [5, 6]),
        wp(7, 7.8, [7, 9]), wp(7, 10.8, [7, 12])],
      [wp(7, 10, [7, 7], true), wp(7, 8, [5, 6]), wp(3.4, 7, [2, 7]), wp(0.4, 7.4, [-3.4, 7.6]), wp(-2.6, 7.8, [-4.2, 8.2])],
    ],
  },
  { // 22 — le spa (seul, deux otages)
    name: 'Niveau 22 · Le spa', short: 'Seul : piscine, hammam, salle de sport ; ramener les deux otages',
    agents: 1, react: 0.95, surprise: 1.4, exec: 14,
    nHostages: 2,
    bounds: [-8, 8, -7, 7],
    exit: { x: 0, z: 8.8, r: 1.3 },
    rooms: [
      { x0: -8, x1: 1, z0: -7, z1: 2, name: 'la piscine', floor: 'bleu' },
      { x0: 1, x1: 4, z0: -7, z1: -2, name: 'le hammam', floor: 'marbre' },
      { x0: 4, x1: 8, z0: -7, z1: -2, name: 'la salle de massage', floor: 'parquet' },
      { x0: 1, x1: 8, z0: -2, z1: 2, name: 'la salle de sport', floor: 'caoutchouc' },
      { x0: -8, x1: -3, z0: 2, z1: 7, name: 'les vestiaires', floor: 'carrelage' },
      { x0: -3, x1: 3, z0: 2, z1: 7, name: 'l’accueil', floor: 'damier' },
      { x0: 3, x1: 8, z0: 2, z1: 7, name: 'la salle de repos', floor: 'moquette' },
    ],
    floors: [{ x0: -6, x1: -1, z0: -5, z1: -1, floor: 'eau' }],
    walls: [
      seg(-8, -7, 8, -7),
      seg(-8, 7, -6, 7), win(-6, 7, -4, 7), seg(-4, 7, -0.5, 7), seg(0.5, 7, 4, 7), win(4, 7, 6, 7), seg(6, 7, 8, 7),
      seg(-8, -7, -8, -5), win(-8, -5, -8, -1), seg(-8, -1, -8, 7),
      seg(8, -7, 8, -0.5), seg(8, 0.5, 8, 7),
      seg(-8, 2, -6, 2), seg(-5, 2, -1.5, 2), seg(-0.5, 2, 1.5, 2), seg(2.5, 2, 4, 2), seg(5, 2, 8, 2),
      seg(-3, 2, -3, 4), seg(-3, 5, -3, 7),
      seg(3, 2, 3, 4.5), seg(3, 5.5, 3, 7),
      seg(1, -7, 1, -5.5), seg(1, -4.5, 1, -0.5), seg(1, 0.5, 1, 2),
      seg(4, -7, 4, -2),
      seg(1, -2, 2, -2), seg(3, -2, 5.5, -2), seg(6.5, -2, 8, -2),
      [-3.5, -5, 5.2, 0.2, 0.45], [-3.5, -1, 5.2, 0.2, 0.45], [-6, -3, 0.2, 4.2, 0.45], [-1, -3, 0.2, 4.2, 0.45],   // margelle du bassin
    ],
    doors: [
      { x: 0, z: 7, along: 'x', swing: PI / 2, out: [0, 1], name: 'd’entrée' },
      { x: 8, z: 0, along: 'z', swing: -PI / 2, out: [1, 0], name: 'de service' },
      { x: -5.5, z: 2, along: 'x', swing: PI / 2, out: [0, 1], name: 'vestiaires-piscine', noReinf: true },
      { x: -1, z: 2, along: 'x', swing: PI / 2, out: [0, 1], name: 'accueil-piscine', noReinf: true },
      { x: 4.5, z: 2, along: 'x', swing: PI / 2, out: [0, 1], name: 'repos-sport', locked: true, noReinf: true },
      { x: -3, z: 4.5, along: 'z', swing: -PI / 2, out: [1, 0], name: 'des vestiaires', noReinf: true },
      { x: 3, z: 5, along: 'z', swing: PI / 2, out: [-1, 0], name: 'de la salle de repos', noReinf: true },
      { x: 1, z: -5, along: 'z', swing: PI / 2, out: [-1, 0], name: 'du hammam', noReinf: true },
      { x: 1, z: 0, along: 'z', swing: PI / 2, out: [-1, 0], name: 'piscine-sport', noReinf: true },
      { x: 2.5, z: -2, along: 'x', swing: PI / 2, out: [0, 1], name: 'sport-hammam', locked: true, noReinf: true },
      { x: 6, z: -2, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la salle de massage', noReinf: true },
    ],
    enemies: [
      { x: 6.6, z: -5.8, face: [7.4, -6.4], guard: true },
      { x: -6.6, z: 5.8, face: [-7.4, 6.4], guard: true },
      { x: -1.8, z: 4.0, face: [0, 7] },
      { x: -4.2, z: 3.2, face: [-3, 4.5] },
      { x: 4.2, z: 3.2, face: [3, 5] },
      { x: -7.0, z: -0.5, face: [-5.5, 2] },
      { x: 7.2, z: 0.9, face: [8, 0] },
      { x: 2.4, z: 1.2, face: [2, 2] },
      { x: 5.0, z: -3.4, face: [6, -2] },
      { path: [[0.1, -6.2], [0.1, -1.6]], speed: 0.7 },
      { reinf: true },
      { wave: true, after: 3.0, door: 1, from: [10, 0], route: [[8.6, 0], [6.6, 0.8]] },
      { wave: true, after: 7.0, door: 0, from: [0, 9], route: [[0, 7.6], [1.8, 5.8]] },
    ],
    hostage: [7.4, -6.4],
    spots: [[7.4, -6.4, 6.6, -5.8], [-7.4, 6.4, -6.6, 5.8], [3.4, -6.4, 2.6, -5.8], [7.4, 6.4, 6.6, 5.8], [-7.4, -6.4, -6.6, -5.8]],
    mines: [],
    props: [],
    furniture: [
      { type: 'comptoir', x: 0, z: 4.6 }, { type: 'plante', x: -2.6, z: 6.6 }, { type: 'plante', x: 2.6, z: 6.6 },
      { type: 'casier', x: -7.6, z: 4.0, r: 1 }, { type: 'casier', x: -4.5, z: 6.6, r: 2 }, { type: 'banc', x: -5.5, z: 4.5 },
      { type: 'fauteuil', x: 4.5, z: 6.3, r: 2 }, { type: 'fauteuil', x: 5.6, z: 6.3, r: 2 }, { type: 'plante', x: 7.5, z: 2.5 },
      { type: 'tapis', x: 5.5, z: -0.3, r: 1 }, { type: 'banc', x: 6.0, z: 1.4 },
      { type: 'banc', x: 3.6, z: -4.5, r: 3 },
      { type: 'lit', x: 5.0, z: -5.2 },
      { type: 'transat', x: -5.0, z: -6.3, r: 1 }, { type: 'transat', x: -2.5, z: -6.3, r: 1 },
    ],
    spawns: [[0, 8.6, 0]],
    plans: [[
      wp(0, 8, [0, 5], true), wp(0, 6.2, [-1.8, 4]), wp(-2.0, 5.6, [-1.8, 4]), wp(-2.0, 3.0, [-1, 2]), wp(-1, 3.0, [-1, 0]), wp(-1, 1.2, [0, -3]), wp(0.2, 0, [1, 0]),
      wp(1.8, 0, [7.2, 0.9]), wp(2.5, -1.2, [2.5, -4]), wp(2.5, -3.2, [3.4, -6.4]),
    ]],
  },
  { // 23 — l'école (binôme, exfiltration)
    name: 'Niveau 23 · L’école', short: 'Deux agents : classe, gymnase, cantine, bibliothèque ; ramener l’otage',
    agents: 2, react: 0.9, surprise: 1.35, exec: 12,
    bounds: [-10, 10, -7, 7],
    exit: { x: -6.5, z: 8.8, r: 1.3 },
    rooms: [
      { x0: -10, x1: -2, z0: -7, z1: -1, name: 'la salle de classe', floor: 'lino' },
      { x0: -2, x1: 10, z0: -7, z1: -1, name: 'le gymnase', floor: 'caoutchouc' },
      { x0: -10, x1: -3, z0: -1, z1: 7, name: 'la cantine', floor: 'carrelage' },
      { x0: -3, x1: 2, z0: -1, z1: 3, name: 'le préau', floor: 'damier' },
      { x0: -3, x1: 2, z0: 3, z1: 7, name: 'le bureau du directeur', floor: 'parquet' },
      { x0: 2, x1: 6, z0: -1, z1: 7, name: 'la salle des profs', floor: 'moquette' },
      { x0: 6, x1: 10, z0: -1, z1: 7, name: 'la bibliothèque', floor: 'vert' },
    ],
    walls: [
      seg(-10, -7, -7, -7), win(-7, -7, -4, -7), seg(-4, -7, 3.5, -7), seg(4.5, -7, 10, -7),
      seg(-10, 7, -7, 7), seg(-6, 7, -1, 7), win(-1, 7, 1, 7), seg(1, 7, 10, 7),
      seg(-10, -7, -10, -5), win(-10, -5, -10, -2), seg(-10, -2, -10, 2), win(-10, 2, -10, 4), seg(-10, 4, -10, 7),
      seg(10, -7, 10, 2.5), seg(10, 3.5, 10, 5), win(10, 5, 10, 6.5), seg(10, 6.5, 10, 7),
      seg(-2, -7, -2, -4.5), seg(-2, -3.5, -2, -1),
      seg(-10, -1, -6.5, -1), seg(-5.5, -1, -0.5, -1), seg(0.5, -1, 7.5, -1), seg(8.5, -1, 10, -1),
      seg(-3, -1, -3, 0.5), seg(-3, 1.5, -3, 7),
      seg(-3, 3, -1, 3), seg(0, 3, 2, 3),
      seg(2, -1, 2, 0.5), seg(2, 1.5, 2, 7),
      seg(6, -1, 6, 3.5), seg(6, 4.5, 6, 7),
    ],
    doors: [
      { x: -6.5, z: 7, along: 'x', swing: PI / 2, out: [0, 1], name: 'principale' },
      { x: 4, z: -7, along: 'x', swing: -PI / 2, out: [0, -1], name: 'du gymnase' },
      { x: 10, z: 3, along: 'z', swing: -PI / 2, out: [1, 0], name: 'de la cour' },
      { x: -2, z: -4, along: 'z', swing: -PI / 2, out: [1, 0], name: 'classe-gymnase', noReinf: true },
      { x: -6, z: -1, along: 'x', swing: PI / 2, out: [0, 1], name: 'classe-cantine', locked: true, noReinf: true },
      { x: 0, z: -1, along: 'x', swing: PI / 2, out: [0, 1], name: 'préau-gymnase', noReinf: true },
      { x: 8, z: -1, along: 'x', swing: PI / 2, out: [0, 1], name: 'bibliothèque-gymnase', noReinf: true },
      { x: -3, z: 1, along: 'z', swing: PI / 2, out: [-1, 0], name: 'cantine-préau', noReinf: true },
      { x: -0.5, z: 3, along: 'x', swing: -PI / 2, out: [0, -1], name: 'du directeur', locked: true, noReinf: true },
      { x: 2, z: 1, along: 'z', swing: PI / 2, out: [-1, 0], name: 'préau-profs', noReinf: true },
      { x: 6, z: 4, along: 'z', swing: PI / 2, out: [-1, 0], name: 'profs-bibliothèque', noReinf: true },
    ],
    enemies: [
      { x: -1.6, z: 5.4, face: [-2.2, 6.2], guard: true },
      { x: -3.2, z: -5.6, face: [-2, -4] },
      { x: -8.5, z: 2.8, face: [-6.5, 7] },
      { x: -4.2, z: 5.6, face: [-3, 1] },
      { x: 0.5, z: 1.5, face: [0, -1] },
      { x: 3.0, z: 5.0, face: [2, 1] },
      { x: 9.0, z: 4.0, face: [10, 3] },
      { x: 6.0, z: -5.0, face: [4, -7] },
      { x: -0.6, z: -2.6, face: [0, -1] },
      { path: [[-1, -3.6], [9, -3.6]], speed: 1.0 },
      { reinf: true }, { reinf: true },
      { wave: true, after: 2.5, door: 2, from: [12, 3], route: [[10.6, 3], [8.6, 3.4]] },
      { wave: true, after: 3.2, door: 1, from: [4, -9], route: [[4, -7.6], [3.4, -5.4]] },
      { wave: true, after: 6.0, door: 0, from: [-6.5, 9], route: [[-6.5, 7.6], [-5.4, 5.6]] },
    ],
    hostage: [-2.2, 6.2],
    spots: [[-2.2, 6.2, -1.6, 5.4], [-9.2, -6.2, -8.4, -5.6], [5.3, 6.4, 5.2, 5.6], [9.3, 6.3, 8.6, 6.0], [9.2, -6.2, 8.4, -5.6]],
    mines: [[3.0, -5.6]],
    props: [{ type: 'caisse', x: 9.2, z: -2.0 }],
    furniture: [
      { type: 'tableau', x: -6.0, z: -6.6 }, { type: 'table', x: -8.2, z: -4.4 }, { type: 'chaise', x: -8.2, z: -3.8, r: 2 }, { type: 'table', x: -5.8, z: -4.4 }, { type: 'chaise', x: -5.8, z: -3.8, r: 2 },
      { type: 'table', x: -8.2, z: -2.4 }, { type: 'chaise', x: -8.2, z: -1.8, r: 2 },
      { type: 'banc', x: 1.0, z: -6.6 }, { type: 'banc', x: 7.6, z: -6.6 }, { type: 'casier', x: 9.6, z: -4.6, r: 3 },
      { type: 'table', x: -8.0, z: 1.5 }, { type: 'table', x: -8.0, z: 4.6 }, { type: 'distributeur', x: -9.45, z: 6.0, r: 1 }, { type: 'frigo', x: -3.45, z: 3.6, r: 3 },
      { type: 'banc', x: 1.4, z: 0.0, r: 1 }, { type: 'plante', x: -2.6, z: 2.6 },
      { type: 'bureau', x: -0.5, z: 6.0, r: 2 }, { type: 'chaise', x: -0.5, z: 6.6, r: 2 }, { type: 'armoire', x: -2.65, z: 4.6, r: 1 }, { type: 'plante', x: 1.5, z: 6.5 },
      { type: 'table', x: 4.0, z: 2.5 }, { type: 'chaise', x: 4.0, z: 1.85 }, { type: 'chaise', x: 4.0, z: 3.15, r: 2 }, { type: 'canape', x: 3.6, z: 6.45, r: 2 },
      { type: 'armoire', x: 7.5, z: 1.8 }, { type: 'armoire', x: 9.0, z: 1.8 }, { type: 'armoire', x: 7.5, z: 5.2, r: 2 }, { type: 'table', x: 7.8, z: 3.5 },
    ],
    spawns: [[-6.5, 8.6, 0], [4, -8.6, PI]],
    plans: [
      [wp(-6.5, 8, [-6.5, 5], true), wp(-6.5, 6, [-4.2, 5.6]), wp(-5.6, 3.0, [-8.5, 2.8]), wp(-4.2, 1, [-3, 1]), wp(-2.2, 1, [0.5, 1.5]), wp(-0.5, 2.2, [-0.5, 4]), wp(-0.5, 4.2, [-2.2, 6.2])],
      [wp(4, -8, [4, -5], true), wp(4, -6, [6, -5]), wp(-0.6, -4.4, [-2, -4]), wp(-2.6, -4, [-3.2, -5.6]), wp(-7.2, -5.6, [-9.2, -6.2])],
    ],
  },
  { // 24 — le yacht (trio, exfiltration par la plateforme arrière)
    name: 'Niveau 24 · Le yacht', short: 'Trois agents : yacht à quai, salon, cabines, passerelle ; fuir par le ponton',
    agents: 3, react: 0.85, surprise: 1.3, exec: 12,
    bounds: [-14, 13, -5, 5],
    exit: { x: -15.8, z: 0, r: 1.3 },
    rooms: [
      { x0: -14, x1: -8, z0: -5, z1: 5, name: 'le pont arrière', floor: 'teck' },
      { x0: -8, x1: -1, z0: -4, z1: 4, name: 'le salon', floor: 'marbre' },
      { x0: -1, x1: 4, z0: -4, z1: 4, name: 'la salle à manger', floor: 'parquet' },
      { x0: 4, x1: 9, z0: -4, z1: 0, name: 'la cuisine', floor: 'carrelage' },
      { x0: 4, x1: 9, z0: 0, z1: 4, name: 'la cabine du capitaine', floor: 'rouge' },
      { x0: 9, x1: 13, z0: -3, z1: 3, name: 'la passerelle', floor: 'tole' },
    ],
    floors: [                                                                     // le quai, le ponton arrière, et juste un bras d'eau côté bâbord
      { x0: -18, x1: 15, z0: 5.2, z1: 9, floor: 'beton', y: -0.004 },
      { x0: -18, x1: -14.2, z0: -1.6, z1: 5.2, floor: 'teck', y: -0.004 },
      { x0: -18, x1: 15, z0: -7.5, z1: -5.2, floor: 'eau', y: -0.004 },
    ],
    walls: [
      [-12.75, 5, 2.7, 0.2, 1.1], [-9.25, 5, 2.7, 0.2, 1.1], [-11, -5, 6.2, 0.2, 1.1],          // bastingage
      [-14, -2.75, 0.2, 4.7, 1.1], [-14, 2.75, 0.2, 4.7, 1.1], [-8, 4.5, 0.2, 1.2, 1.1], [-8, -4.5, 0.2, 1.2, 1.1],
      seg(-8, -4, -8, -0.5), seg(-8, 0.5, -8, 4),
      seg(-8, -4, -6, -4), win(-6, -4, -3, -4), seg(-3, -4, 0, -4), win(0, -4, 3, -4), seg(3, -4, 5, -4), win(5, -4, 7, -4), seg(7, -4, 9, -4),
      seg(-8, 4, -6, 4), win(-6, 4, -3, 4), seg(-3, 4, 0, 4), win(0, 4, 3, 4), seg(3, 4, 5, 4), win(5, 4, 7, 4), seg(7, 4, 9, 4),
      seg(-1, -4, -1, -1), seg(-1, 1, -1, 4),
      seg(4, -4, 4, -2.5), seg(4, -1.5, 4, 1.5), seg(4, 2.5, 4, 4),
      seg(4, 0, 9, 0),
      seg(9, -4, 9, -2), seg(9, -1, 9, 1), seg(9, 2, 9, 4),
      seg(9, -3, 10.5, -3), seg(11.5, -3, 13, -3), seg(9, 3, 10.5, 3), seg(11.5, 3, 13, 3),
      seg(13, -3, 13, -1), win(13, -1, 13, 1), seg(13, 1, 13, 3),
    ],
    doors: [
      { x: -11, z: 5, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la coupée' },
      { x: -14, z: 0, along: 'z', swing: PI / 2, out: [-1, 0], name: 'de la plateforme' },
      { x: 11, z: -3, along: 'x', swing: -PI / 2, out: [0, -1], name: 'bâbord' },
      { x: 11, z: 3, along: 'x', swing: PI / 2, out: [0, 1], name: 'tribord' },
      { x: -8, z: 0, along: 'z', swing: PI / 2, out: [-1, 0], name: 'du salon', noReinf: true },
      { x: 4, z: -2, along: 'z', swing: PI / 2, out: [-1, 0], name: 'de la cuisine', noReinf: true },
      { x: 4, z: 2, along: 'z', swing: PI / 2, out: [-1, 0], name: 'de la cabine', locked: true, noReinf: true },
      { x: 9, z: -1.5, along: 'z', swing: PI / 2, out: [-1, 0], name: 'cuisine-passerelle', noReinf: true },
      { x: 9, z: 1.5, along: 'z', swing: PI / 2, out: [-1, 0], name: 'cabine-passerelle', locked: true, noReinf: true },
    ],
    enemies: [
      { x: 5.8, z: 1.4, face: [5.0, 0.8], guard: true },
      { x: -12.5, z: 1.5, face: [-11, 5] },
      { x: -9.5, z: -3.0, face: [-14, 0] },
      { x: -6.0, z: 1.2, face: [-8, 0] },
      { x: -2.6, z: 2.6, face: [-1, 0] },
      { x: 3.0, z: -2.8, face: [4, -2] },
      { x: 0.0, z: 2.8, face: [-1, 0] },
      { x: 7.5, z: -1.2, face: [9, -1.5] },
      { x: 10.5, z: -1.5, face: [11, -3] },
      { x: 10.5, z: 1.6, face: [11, 3] },
      { path: [[-13.4, 3.6], [-13.4, -3.6]], speed: 0.8 },
      { reinf: true }, { reinf: true },
      { wave: true, after: 2.2, door: 2, from: [11, -5], route: [[11, -3.6], [10.4, -1.8]] },
      { wave: true, after: 2.8, door: 3, from: [11, 5], route: [[11, 3.6], [10.4, 1.8]] },
      { wave: true, after: 5.0, door: 0, from: [-11, 7], route: [[-11, 5.6], [-11.2, 3.4]] },
      { wave: true, after: 5.6, door: 0, from: [-11, 7], route: [[-11, 5.6], [-9.6, 2.6]] },
    ],
    hostage: [5.0, 0.8],
    spots: [[5.0, 0.8, 5.8, 1.4], [5.0, -1.0, 5.8, -1.5], [-7.3, -3.3, -6.6, -2.6], [12.4, -2.4, 11.8, -1.8]],
    mines: [],
    props: [{ type: 'baril', x: -13.4, z: -4.4 }, { type: 'caisse', x: -8.7, z: 4.3 }],
    furniture: [
      { type: 'transat', x: -12.6, z: -3.0 }, { type: 'transat', x: -11.4, z: -3.0 },
      { type: 'canape', x: -4.5, z: -3.35 }, { type: 'canape', x: -4.5, z: 3.35, r: 2 }, { type: 'piano', x: -7.55, z: 2.2, r: 1 }, { type: 'comptoir', x: -2.2, z: -2.6, r: 3 },
      { type: 'table', x: 0.9, z: 0 }, { type: 'table', x: 2.1, z: 0 }, { type: 'chaise', x: 0.9, z: -0.6 }, { type: 'chaise', x: 2.1, z: -0.6 }, { type: 'chaise', x: 0.9, z: 0.6, r: 2 }, { type: 'chaise', x: 2.1, z: 0.6, r: 2 },
      { type: 'plante', x: -0.5, z: 3.5 }, { type: 'plante', x: 3.5, z: -3.5 },
      { type: 'frigo', x: 8.5, z: -3.4, r: 3 }, { type: 'cuisiniere', x: 6.0, z: -3.55 },
      { type: 'lit', x: 7.0, z: 3.3, r: 1 }, { type: 'armoire', x: 4.35, z: 3.4, r: 1 }, { type: 'lavabo', x: 8.6, z: 0.5, r: 3 },
      { type: 'bureau', x: 12.3, z: 0, r: 3 }, { type: 'chaise', x: 11.65, z: 0, r: 1 },
    ],
    spawns: [[-11, 6.6, 0], [-15.6, 0, -PI / 2], [11, 4.6, 0]],
    plans: [
      [wp(-11, 6, [-11, 3], true), wp(-11, 4, [-12.5, 1.5]), wp(-9.2, 0.3, [-8, 0]), wp(-7.2, 0, [-6, 1.2]), wp(-6.6, -1.6, [-7.3, -3.3])],
      [wp(-15, 0, [-12, 0], true), wp(-12.4, 0, [-9.5, -3]), wp(-9.4, 0, [-8, 0]), wp(-7, 0, [-1, 0]), wp(-1, 0, [3, -2.8]), wp(-0.2, -1.4, [3, -2.8]), wp(3.2, -1.6, [4, -2]), wp(5.0, -2.0, [7.5, -1.2])],
      [wp(11, 4, [11, 1], true), wp(11, 2.2, [10.5, -1.5]), wp(10.2, 1.5, [9, 1.5]), wp(9.6, 1.5, [7, 1.5]), wp(8.2, 1.6, [5, 0.8])],
    ],
  },
  { // 25 — le loft (seul, un étage)
    name: 'Niveau 25 · Le loft', short: 'Seul : un escalier, une mezzanine et un bureau à l’étage',
    agents: 1, react: 0.95, surprise: 1.4, exec: 13,
    bounds: [-8, 8, -6, 6],
    heights: [{ x0: 2, x1: 8, z0: -6, z1: 6, h: 2.8 }],
    stairs: [{ x0: -2, x1: 2, z0: -5.9, z1: -4.62, axis: 'x', h0: 0, h1: 2.8 }],
    rooms: [
      { x0: -8, x1: 2, z0: -6, z1: -2, name: 'l’entrée', floor: 'tomettes' },
      { x0: -8, x1: -2, z0: -2, z1: 6, name: 'l’atelier', floor: 'beton' },
      { x0: -2, x1: 2, z0: -2, z1: 6, name: 'la cuisine', floor: 'carrelage' },
      { x0: 2, x1: 8, z0: -6, z1: 0, name: 'la mezzanine', floor: 'parquet', y: 2.8 },
      { x0: 2, x1: 8, z0: 0, z1: 6, name: 'le bureau de l’étage', floor: 'moquette', y: 2.8 },
    ],
    walls: [
      seg(-8, -6, 2, -6),
      seg(-8, 6, -6, 6), win(-6, 6, -3, 6), seg(-3, 6, -1.5, 6), seg(-0.5, 6, 2, 6),
      seg(-8, -6, -8, -4.5), seg(-8, -3.5, -8, 0), win(-8, 0, -8, 3), seg(-8, 3, -8, 6),
      seg(-8, -2, -6, -2), seg(-5, -2, -0.5, -2), seg(0.5, -2, 2, -2),
      seg(-2, -2, -2, 2), seg(-2, 3.5, -2, 6),
      [0, -4.4, 4.0, 0.45, 3.8],                                                  // mur de l'escalier
      edge(2, -4.4, 2, 6, 2.8),                                                   // bord de l'étage, garde-corps
      segH(2, -6, 4, -6, 2.8), win(4, -6, 6, -6, 2.8), segH(6, -6, 8, -6, 2.8),
      segH(8, -6, 8, -3, 2.8), win(8, -3, 8, -1, 2.8), segH(8, -1, 8, 2, 2.8), win(8, 2, 8, 4, 2.8), segH(8, 4, 8, 6, 2.8),
      segH(2, 6, 8, 6, 2.8),
      segH(2, 0, 2, 1, 2.8), win(2, 1, 2, 3, 2.8), segH(2, 3, 2, 6, 2.8),            // le bureau domine la cuisine par une fenêtre
      segH(2, 0, 4.5, 0, 2.8), segH(5.5, 0, 8, 0, 2.8),
    ],
    doors: [
      { x: -8, z: -4, along: 'z', swing: PI / 2, out: [-1, 0], name: 'd’entrée' },
      { x: -1, z: 6, along: 'x', swing: PI / 2, out: [0, 1], name: 'du jardin' },
      { x: -5.5, z: -2, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de l’atelier', noReinf: true },
      { x: 0, z: -2, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de la cuisine', locked: true, noReinf: true },
      { x: 5, z: 0, along: 'x', swing: -PI / 2, out: [0, -1], name: 'du bureau', noReinf: true },
    ],
    enemies: [
      { x: 6.4, z: 4.6, face: [7.2, 5.2], guard: true },
      { x: -6.0, z: -4.6, face: [-8, -4] },
      { x: -6.5, z: 2.0, face: [-5.5, -2] },
      { x: -3.0, z: 4.6, face: [-1, 6] },
      { x: 0.8, z: 1.2, face: [0, -2] },
      { x: 6.5, z: -2.5, face: [2.4, -5.3] },
      { x: 3.5, z: 4.5, face: [5, 0] },
      { reinf: true },
      { wave: true, after: 3.0, door: 1, from: [-1, 8], route: [[-1, 6.6], [-0.6, 4.6]] },
      { wave: true, after: 6.0, door: 0, from: [-10, -4], route: [[-8.6, -4], [-6.4, -3.4]] },
    ],
    hostage: [7.2, 5.2],
    spots: [[7.2, 5.2, 6.4, 4.6], [7.2, -5.2, 6.4, -4.6], [-7.2, 5.2, -6.4, 4.6], [1.2, 5.2, 0.4, 4.6]],
    mines: [],
    props: [],
    furniture: [
      { type: 'plante', x: -7.5, z: -2.5 },
      { type: 'etabli', x: -7.5, z: -0.8, r: 1 }, { type: 'tableau', x: -5.0, z: 5.6, r: 2 }, { type: 'table', x: -4.5, z: 1.0 },
      { type: 'frigo', x: 1.4, z: -0.6, r: 3 }, { type: 'cuisiniere', x: -1.4, z: -1.5 },
      { type: 'lit', x: 5.0, z: -4.5 }, { type: 'fauteuil', x: 3.0, z: -1.0 },
      { type: 'bureau', x: 5.0, z: 5.4, r: 2 }, { type: 'chaise', x: 5.0, z: 4.75 }, { type: 'armoire', x: 7.6, z: 2.6, r: 3 },
    ],
    spawns: [[-9.6, -4, -PI / 2]],
    plans: [[
      wp(-9, -4, [-7, -4], true), wp(-7, -4, [-6, -4.6]), wp(-2.6, -5.25, [2, -5.25]), wp(2.6, -5.25, [6.5, -2.5]),
      wp(4.6, -1.0, [5, 0]), wp(5, 1.0, [3.5, 4.5]), wp(6, 3.6, [7.2, 5.2]),
    ]],
  },
  { // 26 — l'hôtel (binôme, un étage et un escalier de secours)
    name: 'Niveau 26 · L’hôtel', short: 'Deux agents : réception, galerie à l’étage, escalier de secours',
    agents: 2, react: 0.88, surprise: 1.3, exec: 12,
    bounds: [-10, 10, -7, 7],
    exit: { x: -2, z: 8.8, r: 1.3 },
    heights: [{ x0: 4, x1: 10, z0: -7, z1: 7, h: 2.8 }, { x0: 8.4, x1: 10.2, z0: -8.3, z1: -7, h: 2.8 }],
    stairs: [
      { x0: 0, x1: 4, z0: 5.62, z1: 6.9, axis: 'x', h0: 0, h1: 2.8 },
      { x0: 4.6, x1: 8.4, z0: -8.28, z1: -7.22, axis: 'x', h0: 0, h1: 2.8 },
    ],
    rooms: [
      { x0: -10, x1: -4, z0: -7, z1: 7, name: 'le restaurant', floor: 'parquet' },
      { x0: -4, x1: 4, z0: -7, z1: -1, name: 'la cuisine', floor: 'carrelage' },
      { x0: -4, x1: 4, z0: -1, z1: 7, name: 'la réception', floor: 'marbre' },
      { x0: 4, x1: 10, z0: -7, z1: 0, name: 'la chambre 12', floor: 'moquette', y: 2.8 },
      { x0: 4, x1: 10, z0: 0, z1: 7, name: 'la suite', floor: 'rouge', y: 2.8 },
    ],
    walls: [
      seg(-10, -7, -0.5, -7), seg(0.5, -7, 4, -7),
      seg(-10, 7, -2.5, 7), seg(-1.5, 7, 4, 7),
      seg(-10, -7, -10, -5), win(-10, -5, -10, -2), seg(-10, -2, -10, -0.5), seg(-10, 0.5, -10, 2), win(-10, 2, -10, 5), seg(-10, 5, -10, 7),
      seg(-4, -7, -4, -4.5), seg(-4, -3.5, -4, 2.5), seg(-4, 3.5, -4, 7),
      seg(-4, -1, -2, -1), seg(-1, -1, 4, -1),
      [2, 5.4, 4.0, 0.45, 3.8],                                                   // mur de l'escalier de la réception
      edge(4, -7, 4, 5.4, 2.8),                                                   // galerie : garde-corps au-dessus de la réception
      segH(4, -7, 4, -5, 2.8), win(4, -5, 4, -3, 2.8), segH(4, -3, 4, 0, 2.8),        // la chambre domine la cuisine
      edge(4, -7, 8.3, -7, 2.8), segH(4, -7, 8.3, -7, 2.8), segH(9.3, -7, 10, -7, 2.8),
      segH(10, -7, 10, -4.5, 2.8), win(10, -4.5, 10, -2, 2.8), segH(10, -2, 10, 2, 2.8), win(10, 2, 10, 4.5, 2.8), segH(10, 4.5, 10, 7, 2.8),
      segH(4, 7, 6, 7, 2.8), win(6, 7, 8, 7, 2.8), segH(8, 7, 10, 7, 2.8),
      segH(4, 0, 6.5, 0, 2.8), segH(7.5, 0, 10, 0, 2.8),
      edge(4.6, -8.5, 10.2, -8.5, 2.8), edge(10.2, -8.5, 10.2, -7, 2.8),             // escalier de secours : garde-corps
    ],
    doors: [
      { x: -2, z: 7, along: 'x', swing: PI / 2, out: [0, 1], name: 'principale' },
      { x: 8.8, z: -7, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de l’escalier de secours' },
      { x: -10, z: 0, along: 'z', swing: PI / 2, out: [-1, 0], name: 'du restaurant' },
      { x: 0, z: -7, along: 'x', swing: -PI / 2, out: [0, -1], name: 'de service' },
      { x: -4, z: -4, along: 'z', swing: -PI / 2, out: [1, 0], name: 'restaurant-cuisine', noReinf: true },
      { x: -4, z: 3, along: 'z', swing: -PI / 2, out: [1, 0], name: 'restaurant-réception', noReinf: true },
      { x: -1.5, z: -1, along: 'x', swing: PI / 2, out: [0, 1], name: 'cuisine-réception', noReinf: true },
      { x: 7, z: 0, along: 'x', swing: PI / 2, out: [0, 1], name: 'de la chambre 12', locked: true, noReinf: true },
    ],
    enemies: [
      { x: 5.8, z: -5.6, face: [5.0, -6.2], guard: true },
      { x: -7.0, z: -3.0, face: [-10, 0] },
      { x: -5.0, z: 5.5, face: [-4, 3] },
      { x: 2.8, z: -3.2, face: [0, -7] },
      { x: -2.5, z: -3.0, face: [-1.5, -1] },
      { x: 2.6, z: 2.6, face: [-2, 7] },
      { x: -2.6, z: 4.6, face: [-2, 7] },
      { x: 6.0, z: -3.5, face: [8.8, -7] },
      { x: 6.0, z: 3.0, face: [4, 3] },
      { x: 8.4, z: 2.4, face: [7, 0] },
      { path: [[-6.5, -5.8], [-6.5, 5.8]], speed: 0.9 },
      { reinf: true }, { reinf: true },
      { wave: true, after: 2.5, door: 1, from: [3, -7.8], route: [[5, -7.75], [8.8, -7.75], [8.8, -6.0]] },
      { wave: true, after: 3.5, door: 0, from: [-2, 9], route: [[-2, 7.6], [-2, 5]] },
      { wave: true, after: 6.5, door: 2, from: [-12, 0], route: [[-10.6, 0], [-8, 0.5]] },
    ],
    hostage: [5.0, -6.2],
    spots: [[5.0, -6.2, 5.8, -5.6], [9.2, 6.2, 8.4, 5.6], [-9.2, -6.2, -8.4, -5.6], [3.2, -6.2, 2.4, -5.6]],
    mines: [],
    props: [{ type: 'baril', x: 3.3, z: -1.7 }],
    furniture: [
      { type: 'table', x: -8.6, z: -2.4 }, { type: 'chaise', x: -7.7, z: -2.4, r: 3 }, { type: 'table', x: -8.6, z: 1.2 }, { type: 'chaise', x: -7.7, z: 1.2, r: 3 }, { type: 'table', x: -8.6, z: 4.4 }, { type: 'piano', x: -7.0, z: 6.55, r: 2 },
      { type: 'cuisiniere', x: -2.5, z: -6.5 }, { type: 'frigo', x: -1.5, z: -6.55 }, { type: 'comptoir', x: 1.0, z: -4.5 },
      { type: 'comptoir', x: 1.5, z: 1.0 }, { type: 'canape', x: -3.4, z: 1.0, r: 1 }, { type: 'plante', x: 3.5, z: -0.5 },
      { type: 'lit', x: 8.5, z: -3.5, r: 3 }, { type: 'armoire', x: 4.45, z: -1.5, r: 1 },
      { type: 'canape', x: 7.0, z: 6.45, r: 2 }, { type: 'fauteuil', x: 9.3, z: 1.2, r: 3 }, { type: 'table', x: 6.5, z: 4.0 },
    ],
    spawns: [[-2, 8.6, 0], [3.4, -7.8, -PI / 2]],
    plans: [
      [wp(-2, 8, [-2, 5], true), wp(-2, 6, [-2.6, 4.6]), wp(-0.6, 6.26, [4, 6.26]), wp(4.6, 6.26, [6, 3]), wp(5.0, 4.0, [7, 0]),
        wp(7, 1.2, [7, -2]), wp(7, -1.2, [5, -6.2]), wp(5.2, -5.0, [5, -6.2])],
      [wp(3.8, -7.8, [6, -7.8], true), wp(8.6, -7.75, [8.8, -7]), wp(8.8, -6.2, [6, -3.5])],
    ],
  },
];
// partout : l'otage libéré doit être ramené dehors ; sans zone prévue, on sort par où le premier agent est entré
for (const lv of LEVELS) if (!lv.exit) {
  lv.exit = { x: lv.spawns[0][0], z: lv.spawns[0][1], r: 1.3 };
  const p = lv.plans[0];                // plan d'exemple : retour par le même chemin
  lv.plans[0] = p.concat(p.slice(0, -1).reverse().map((w) => wp(w.x, w.z)), [wp(lv.spawns[0][0], lv.spawns[0][1])]);
}
let levelIdx = 0, L = LEVELS[0];
const team = () => AGENTS.slice(0, L.agents);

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
// éclairage des personnages et du décor (les hologrammes, eux, ne dépendent pas de la lumière)
const PFX = createParticles(scene, renderer);
// rendu des personnages : 'soft' (mat, ombres douces, façon rendu Blender) ou 'toon' (aplats + contour BD)
const QS = new URLSearchParams(location.search);
const CHAR_STYLE = QS.get('style') === 'toon' ? 'toon' : 'soft';
const ENEMY_FACE = QS.get('face') || 'visage';     // 'cagoule' : variante avec cagoule
const LIGHTS = { hemi: null, key: null, others: [] };
if (CHAR_STYLE === 'toon') {
  LIGHTS.hemi = new THREE.HemisphereLight(0xe6eeff, 0x50586a, 2.6);
  const amb = new THREE.AmbientLight(0xffffff, 0.6);
  LIGHTS.key = new THREE.DirectionalLight(0xffffff, 2.2);
  LIGHTS.key.position.set(4, 10, 6);
  LIGHTS.others.push(amb);
  scene.add(LIGHTS.hemi, amb, LIGHTS.key);
} else {
  // ciel gris clair, sol plus chaud et sombre, une lumière principale douce et un léger contre-jour
  LIGHTS.hemi = new THREE.HemisphereLight(0xeef2f8, 0x7a7068, 2.9);
  LIGHTS.key = new THREE.DirectionalLight(0xfff4ea, 1.5);
  LIGHTS.key.position.set(-3, 8, 6);
  const rim = new THREE.DirectionalLight(0xcfe0ff, 0.9);
  rim.position.set(4, 5, -7);
  LIGHTS.others.push(rim);
  scene.add(LIGHTS.hemi, LIGHTS.key, rim);
}
// état normal des lumières, pour revenir après une alarme
for (const l of [LIGHTS.hemi, LIGHTS.key, ...LIGHTS.others]) {
  l.userData.base = { i: l.intensity, c: l.color.getHex(), g: l.groundColor ? l.groundColor.getHex() : null, p: l.position.clone() };
}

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
// Tout ce qui dépend du niveau (sol, murs, portes, ennemis) vit dans levelGroup et est reconstruit à chaque niveau.
const levelGroup = new THREE.Group();
scene.add(levelGroup);
let wallPieces = [], wallsDirty = false, wallMeshes = [], wallBoxes = [], doors = [], enemies = [], props = [], scan = null, floorRefs = null;
// ---- mobilier destructible : chaque meuble = une boîte de collision invisible (balles, vue, déplacements)
// qui porte le modèle low poly ; il casse après quelques balles
const FURN_MAT = {};
const fmat = (c) => FURN_MAT[c] || (FURN_MAT[c] = new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.85 }));
function fbox(g, w, h, d, c, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fmat(c));
  m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
}
const FURNITURE = {
  table: { w: 1.2, d: 0.7, h: 0.76, hp: 3, cols: [0x8a5a36, 0xa06b42, 0x6e4529], dust: 0xc9a77c, build(g) {
    fbox(g, 1.2, 0.06, 0.7, 0x8a5a36, 0, 0.73, 0);
    for (const [x, z] of [[-0.54, -0.29], [0.54, -0.29], [-0.54, 0.29], [0.54, 0.29]]) fbox(g, 0.06, 0.7, 0.06, 0x6e4529, x, 0.35, z);
  } },
  bureau: { w: 1.4, d: 0.6, h: 0.78, hp: 4, cols: [0x5b4636, 0x75604c, 0x3a2e24, 0x9aa3ad], dust: 0xb8a48c, build(g) {
    fbox(g, 1.4, 0.06, 0.6, 0x75604c, 0, 0.75, 0);
    fbox(g, 0.45, 0.72, 0.56, 0x5b4636, 0.45, 0.36, 0);
    for (const y of [0.2, 0.45, 0.62]) fbox(g, 0.4, 0.015, 0.02, 0x3a2e24, 0.45, y, 0.285);
    fbox(g, 0.05, 0.72, 0.56, 0x5b4636, -0.67, 0.36, 0);
    fbox(g, 0.42, 0.28, 0.03, 0x22262c, -0.15, 0.95, -0.12);      // écran
    fbox(g, 0.05, 0.12, 0.05, 0x22262c, -0.15, 0.82, -0.12);
    fbox(g, 0.36, 0.02, 0.13, 0x3a4048, -0.15, 0.79, 0.12);       // clavier
  } },
  chaise: { w: 0.46, d: 0.46, h: 0.9, hp: 2, cols: [0x6b4426, 0x8a5a36], dust: 0xc9a77c, build(g) {
    fbox(g, 0.44, 0.05, 0.44, 0x8a5a36, 0, 0.46, 0);
    fbox(g, 0.44, 0.42, 0.04, 0x6b4426, 0, 0.7, -0.2);
    for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) fbox(g, 0.04, 0.45, 0.04, 0x6b4426, x, 0.225, z);
  } },
  canape: { w: 1.9, d: 0.85, h: 0.85, hp: 4, cols: [0x4f6d8a, 0x3e5872, 0x6d89a6, 0x2e2a26], dust: 0x8ea3b8, build(g) {
    fbox(g, 1.9, 0.3, 0.85, 0x3e5872, 0, 0.25, 0);
    fbox(g, 1.9, 0.5, 0.2, 0x3e5872, 0, 0.6, -0.33);
    for (const x of [-0.88, 0.88]) fbox(g, 0.16, 0.5, 0.85, 0x3e5872, x, 0.4, 0);
    for (const x of [-0.42, 0.42]) fbox(g, 0.8, 0.14, 0.62, 0x4f6d8a, x, 0.47, 0.08);
    for (const x of [-0.42, 0.42]) fbox(g, 0.78, 0.36, 0.14, 0x6d89a6, x, 0.66, -0.2);
    for (const x of [-0.85, 0.85]) fbox(g, 0.06, 0.1, 0.06, 0x2e2a26, x, 0.05, 0.36);
  } },
  armoire: { w: 1.0, d: 0.4, h: 1.95, hp: 4, cols: [0x7a5232, 0x5a3a20, 0xc0392b, 0x2f6fa8, 0xe0b040, 0x3e8a4e], dust: 0xc9a77c, build(g) {
    fbox(g, 1.0, 1.95, 0.04, 0x5a3a20, 0, 0.975, -0.18);
    for (const x of [-0.48, 0.48]) fbox(g, 0.04, 1.95, 0.4, 0x7a5232, x, 0.975, 0);
    const bc = [0xc0392b, 0x2f6fa8, 0xe0b040, 0x3e8a4e, 0x8e5aa8, 0xd9d4c7];
    for (const [k, y] of [0.03, 0.5, 0.98, 1.46, 1.93].entries()) {
      fbox(g, 0.94, 0.035, 0.38, 0x7a5232, 0, y, 0);
      if (k === 4) break;
      let x = -0.44;
      for (let i = 0; x < 0.4; i++) {             // une rangée de livres, tailles variées (déterministe)
        const bw = 0.035 + ((i * 37 + k * 11) % 5) * 0.012, bh = 0.26 + ((i * 13 + k * 7) % 4) * 0.035;
        fbox(g, bw, bh, 0.26, bc[(i + k * 2) % bc.length], x + bw / 2, y + 0.02 + bh / 2, 0.02, ((i * 7) % 5 === 0) ? 0.12 : 0);
        x += bw + 0.008;
      }
    }
  } },
  serveur: { w: 0.6, d: 0.9, h: 2.0, hp: 4, cols: [0x1c2026, 0x2b3038, 0x4ade80, 0x9aa3ad], dust: 0x6b7480, build(g) {
    fbox(g, 0.6, 2.0, 0.9, 0x1c2026, 0, 1.0, 0);
    for (let i = 0; i < 9; i++) {
      const y = 0.18 + i * 0.2;
      fbox(g, 0.56, 0.15, 0.02, 0x2b3038, 0, y, 0.455);
      fbox(g, 0.025, 0.02, 0.012, i % 3 ? 0x4ade80 : 0xf59e0b, -0.2, y + 0.03, 0.465);
      fbox(g, 0.025, 0.02, 0.012, 0x4ade80, -0.16, y + 0.03, 0.465);
      fbox(g, 0.22, 0.012, 0.012, 0x9aa3ad, 0.1, y - 0.03, 0.465);
    }
  } },
  lit: { w: 1.0, d: 2.0, h: 0.95, hp: 3, cols: [0x6e4529, 0xe8e4da, 0x7d93b0, 0xd8d2c4], dust: 0xd8d2c4, build(g) {
    fbox(g, 1.0, 0.25, 2.0, 0x6e4529, 0, 0.2, 0);
    fbox(g, 0.96, 0.18, 1.94, 0xe8e4da, 0, 0.41, 0);
    fbox(g, 0.98, 0.1, 1.3, 0x7d93b0, 0, 0.53, 0.33);              // couverture
    fbox(g, 0.7, 0.1, 0.32, 0xd8d2c4, 0, 0.55, -0.75);              // oreiller
    fbox(g, 1.0, 0.95, 0.06, 0x6e4529, 0, 0.475, -0.98);            // tête de lit
  } },
  plante: { w: 0.45, d: 0.45, h: 1.3, hp: 1, cols: [0xb5653d, 0x8f4a2a, 0x4c8a3c, 0x6aae4f, 0x3a6e2e], dust: 0x9c7b5a, build(g) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.4, 8), fmat(0xb5653d)); pot.position.y = 0.2; g.add(pot);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 8), fmat(0x3a2a1e)); soil.position.y = 0.39; g.add(soil);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, leaf = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.65, 4), fmat(i % 2 ? 0x4c8a3c : 0x6aae4f));
      leaf.position.set(Math.cos(a) * 0.1, 0.72 + (i % 3) * 0.08, Math.sin(a) * 0.1);
      leaf.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(leaf);
    }
  } },
  fauteuil: { w: 0.85, d: 0.85, h: 0.9, hp: 3, cols: [0x8a3b2e, 0x6e2c22, 0xa8513f], dust: 0xb88a7a, build(g) {
    fbox(g, 0.85, 0.32, 0.85, 0x6e2c22, 0, 0.24, 0);
    fbox(g, 0.85, 0.55, 0.18, 0x6e2c22, 0, 0.62, -0.33);
    for (const x of [-0.36, 0.36]) fbox(g, 0.14, 0.32, 0.8, 0x8a3b2e, x, 0.52, 0);
    fbox(g, 0.56, 0.12, 0.6, 0xa8513f, 0, 0.45, 0.07);
  } },
  tele: { w: 1.6, d: 0.45, h: 1.25, hp: 3, cols: [0x2a2420, 0x15171a, 0x3a3f48], dust: 0x8a8070, build(g) {
    fbox(g, 1.6, 0.5, 0.45, 0x4a3a2c, 0, 0.25, 0);
    for (const x of [-0.4, 0.4]) fbox(g, 0.7, 0.36, 0.02, 0x3a2e24, x, 0.25, 0.23);
    fbox(g, 1.25, 0.72, 0.05, 0x15171a, 0, 0.9, -0.05);
    fbox(g, 1.17, 0.64, 0.01, 0x2b3a52, 0, 0.9, -0.02);
    fbox(g, 0.3, 0.05, 0.2, 0x15171a, 0, 0.525, -0.05);
  } },
  frigo: { w: 0.7, d: 0.7, h: 1.85, hp: 4, cols: [0xe8eaec, 0xc9ccd0, 0x9aa3ad], dust: 0xd8dade, build(g) {
    fbox(g, 0.7, 1.85, 0.68, 0xdfe2e5, 0, 0.925, -0.01);
    fbox(g, 0.68, 0.012, 0.02, 0x9aa3ad, 0, 1.2, 0.34);
    for (const y of [0.7, 1.45]) fbox(g, 0.03, 0.3, 0.04, 0x9aa3ad, 0.28, y, 0.36);
  } },
  cuisiniere: { w: 0.7, d: 0.65, h: 0.92, hp: 3, cols: [0xe8eaec, 0x22262c, 0x9aa3ad], dust: 0xc9ccd0, build(g) {
    fbox(g, 0.7, 0.9, 0.65, 0xdfe2e5, 0, 0.45, 0);
    fbox(g, 0.7, 0.03, 0.65, 0x22262c, 0, 0.905, 0);
    for (const [x, z] of [[-0.17, -0.15], [0.17, -0.15], [-0.17, 0.15], [0.17, 0.15]]) fbox(g, 0.18, 0.012, 0.18, 0x3a3f48, x, 0.925, z);
    fbox(g, 0.55, 0.38, 0.01, 0x22262c, 0, 0.42, 0.33);
    fbox(g, 0.4, 0.025, 0.03, 0x9aa3ad, 0, 0.66, 0.34);
  } },
  billard: { w: 2.3, d: 1.3, h: 0.85, hp: 5, cols: [0x1f6b3a, 0x5a3a20, 0x2c8a4c, 0xf4f0e6], dust: 0x6b8a5a, build(g) {
    fbox(g, 2.3, 0.14, 1.3, 0x5a3a20, 0, 0.76, 0);
    fbox(g, 2.06, 0.02, 1.06, 0x1f6b3a, 0, 0.84, 0);
    for (const [x, z] of [[-0.95, -0.45], [0.95, -0.45], [-0.95, 0.45], [0.95, 0.45]]) fbox(g, 0.16, 0.7, 0.16, 0x4a2e18, x, 0.35, z);
    for (const [x, z, c] of [[0.5, 0, 0xf4f0e6], [-0.4, 0.1, 0xe0b040], [-0.48, -0.06, 0xc0392b], [-0.32, -0.12, 0x2f6fa8]]) fbox(g, 0.06, 0.06, 0.06, c, x, 0.88, z);
  } },
  piano: { w: 1.5, d: 0.6, h: 1.3, hp: 5, cols: [0x121316, 0x26282d, 0xf4f0e6], dust: 0x6b6f78, build(g) {
    fbox(g, 1.5, 1.3, 0.35, 0x121316, 0, 0.65, -0.12);
    fbox(g, 1.5, 0.08, 0.32, 0x26282d, 0, 0.74, 0.14);
    fbox(g, 1.4, 0.03, 0.16, 0xf4f0e6, 0, 0.79, 0.2);
    for (let i = 0; i < 14; i++) fbox(g, 0.04, 0.03, 0.09, 0x121316, -0.63 + i * 0.097, 0.815, 0.17);
    for (const x of [-0.7, 0.7]) fbox(g, 0.08, 0.7, 0.3, 0x121316, x, 0.35, 0.14);
  } },
  baignoire: { w: 0.8, d: 1.7, h: 0.6, hp: 4, cols: [0xf2f2f0, 0xd8dcde, 0x7cc4e0], dust: 0xe8eaec, build(g) {
    fbox(g, 0.8, 0.55, 1.7, 0xf2f2f0, 0, 0.275, 0);
    fbox(g, 0.62, 0.02, 1.5, 0x7cc4e0, 0, 0.52, 0);
    fbox(g, 0.04, 0.25, 0.04, 0xb8bec4, 0, 0.66, -0.78);
  } },
  lavabo: { w: 0.6, d: 0.45, h: 0.9, hp: 2, cols: [0xf2f2f0, 0xd8dcde], dust: 0xe8eaec, build(g) {
    fbox(g, 0.18, 0.78, 0.18, 0xf2f2f0, 0, 0.39, -0.08);
    fbox(g, 0.6, 0.14, 0.45, 0xf2f2f0, 0, 0.83, 0);
    fbox(g, 0.42, 0.02, 0.28, 0x9fc4d4, 0, 0.9, 0.03);
    fbox(g, 0.5, 0.6, 0.02, 0xbfd8e4, 0, 1.4, -0.21);
  } },
  etabli: { w: 1.8, d: 0.75, h: 0.92, hp: 4, cols: [0xa0784a, 0x4a5058, 0xd0a030], dust: 0xc9a77c, build(g) {
    fbox(g, 1.8, 0.08, 0.75, 0xa0784a, 0, 0.88, 0);
    for (const [x, z] of [[-0.82, -0.3], [0.82, -0.3], [-0.82, 0.3], [0.82, 0.3]]) fbox(g, 0.06, 0.84, 0.06, 0x4a5058, x, 0.42, z);
    fbox(g, 1.7, 0.04, 0.65, 0x4a5058, 0, 0.2, 0);
    fbox(g, 0.22, 0.14, 0.18, 0x3a5a8a, 0.7, 0.99, 0.25);
    fbox(g, 0.4, 0.06, 0.06, 0xd0a030, -0.3, 0.95, 0.1);
    fbox(g, 1.8, 0.7, 0.03, 0x8a7a5a, 0, 1.3, -0.36);
  } },
  rayonnage: { w: 2.0, d: 0.6, h: 2.2, hp: 5, cols: [0x3a6ea8, 0xe07a20, 0x9a6b3f, 0xc9a77c], dust: 0x9aa3ad, build(g) {
    for (const x of [-0.97, 0.97]) for (const z of [-0.27, 0.27]) fbox(g, 0.06, 2.2, 0.06, 0x3a6ea8, x, 1.1, z);
    for (const [k, y] of [0.15, 0.85, 1.55, 2.15].entries()) {
      fbox(g, 2.0, 0.05, 0.6, 0xe07a20, 0, y, 0);
      if (k === 3) break;
      for (let i = 0; i < 3; i++) { const h = 0.3 + ((i + k) % 3) * 0.12; fbox(g, 0.5, h, 0.45, i % 2 ? 0xc9a77c : 0x9a6b3f, -0.62 + i * 0.62, y + 0.025 + h / 2, 0); }
    }
  } },
  distributeur: { w: 0.9, d: 0.8, h: 1.85, hp: 4, cols: [0xc0392b, 0x22262c, 0xe0b040], dust: 0xb88a7a, build(g) {
    fbox(g, 0.9, 1.85, 0.8, 0xc0392b, 0, 0.925, 0);
    fbox(g, 0.56, 1.2, 0.02, 0x22303a, -0.1, 1.15, 0.41);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) fbox(g, 0.1, 0.16, 0.02, [0xe0b040, 0x3e8a4e, 0x2f6fa8, 0xf4f0e6][(r + c) % 4], -0.31 + c * 0.14, 0.7 + r * 0.28, 0.42);
    fbox(g, 0.16, 0.5, 0.02, 0x22262c, 0.32, 1.2, 0.41);
    fbox(g, 0.5, 0.14, 0.02, 0x15171a, -0.1, 0.3, 0.41);
  } },
  banc: { w: 1.6, d: 0.4, h: 0.45, hp: 2, cols: [0xa0784a, 0x4a5058], dust: 0xc9a77c, build(g) {
    fbox(g, 1.6, 0.05, 0.4, 0xa0784a, 0, 0.43, 0);
    for (const x of [-0.7, 0.7]) fbox(g, 0.06, 0.41, 0.34, 0x4a5058, x, 0.2, 0);
  } },
  tonneau: { w: 0.8, d: 0.8, h: 1.0, hp: 3, cols: [0x7a4a26, 0x5a3a20, 0x3a3f48], dust: 0xa07a5a, build(g) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.0, 12), fmat(0x7a4a26)); b.position.y = 0.5; g.add(b);
    for (const y of [0.12, 0.5, 0.88]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 12), fmat(0x3a3f48)); h.position.y = y; g.add(h); }
  } },
  machine: { w: 1.6, d: 1.1, h: 1.6, hp: 6, cols: [0x5a6470, 0xe0b040, 0x22262c, 0x9aa3ad], dust: 0x8a9098, build(g) {
    fbox(g, 1.6, 0.9, 1.1, 0x5a6470, 0, 0.45, 0);
    fbox(g, 0.9, 0.7, 0.8, 0x6a7480, -0.25, 1.25, -0.1);
    fbox(g, 0.12, 0.5, 0.12, 0x9aa3ad, 0.5, 1.15, 0.2);
    fbox(g, 1.6, 0.06, 0.05, 0xe0b040, 0, 0.88, 0.56);
    fbox(g, 0.3, 0.22, 0.05, 0x22262c, -0.4, 1.3, 0.31);
    fbox(g, 0.05, 0.05, 0.02, 0xef4444, -0.47, 1.33, 0.34); fbox(g, 0.05, 0.05, 0.02, 0x4ade80, -0.33, 1.33, 0.34);
  } },
  comptoir: { w: 2.4, d: 0.7, h: 1.1, hp: 5, cols: [0x3a2a1e, 0x5a3a20, 0xc9a77c], dust: 0xa07a5a, build(g) {
    fbox(g, 2.4, 1.02, 0.6, 0x3a2a1e, 0, 0.51, -0.05);
    fbox(g, 2.5, 0.06, 0.7, 0x8a5a36, 0, 1.06, 0);
    for (let i = 0; i < 5; i++) fbox(g, 0.02, 0.9, 0.01, 0x5a3a20, -1.0 + i * 0.5, 0.5, 0.255);
  } },
  tabouret: { w: 0.4, d: 0.4, h: 0.75, hp: 1, cols: [0x3a3f48, 0x8a3b2e], dust: 0x8a8070, build(g) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 10), fmat(0x8a3b2e)); s.position.y = 0.73; g.add(s);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), fmat(0x3a3f48)); p.position.y = 0.35; g.add(p);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 10), fmat(0x3a3f48)); f.position.y = 0.015; g.add(f);
  } },
  casier: { w: 1.2, d: 0.5, h: 1.9, hp: 4, cols: [0x6a8aa8, 0x4a6a88, 0x22262c], dust: 0x9aa3ad, build(g) {
    fbox(g, 1.2, 1.9, 0.48, 0x4a6a88, 0, 0.95, -0.01);
    for (let i = 0; i < 4; i++) {
      fbox(g, 0.27, 1.8, 0.02, 0x6a8aa8, -0.45 + i * 0.3, 0.95, 0.24);
      for (let k = 0; k < 3; k++) fbox(g, 0.16, 0.012, 0.01, 0x22262c, -0.45 + i * 0.3, 1.6 + k * 0.04, 0.255);
      fbox(g, 0.03, 0.08, 0.02, 0xc9ccd0, -0.36 + i * 0.3, 1.0, 0.26);
    }
  } },
  transat: { w: 0.7, d: 1.9, h: 0.6, hp: 2, cols: [0xf4f0e6, 0x3a8ab8, 0x9aa3ad], dust: 0xd8dcde, build(g) {
    fbox(g, 0.7, 0.08, 1.4, 0x3a8ab8, 0, 0.3, 0.25);
    const back = fbox(g, 0.7, 0.08, 0.6, 0x3a8ab8, 0, 0.48, -0.65); back.rotation.x = -0.6;
    for (const [x, z] of [[-0.3, 0.85], [0.3, 0.85], [-0.3, -0.4], [0.3, -0.4]]) fbox(g, 0.04, 0.28, 0.04, 0x9aa3ad, x, 0.14, z);
  } },
  tapis: { w: 0.8, d: 1.8, h: 1.3, hp: 4, cols: [0x22262c, 0x3a3f48, 0x9aa3ad], dust: 0x6b6f78, build(g) {
    fbox(g, 0.8, 0.2, 1.8, 0x3a3f48, 0, 0.1, 0);
    fbox(g, 0.6, 0.02, 1.6, 0x15171a, 0, 0.21, 0.05);
    for (const x of [-0.37, 0.37]) fbox(g, 0.05, 1.1, 0.05, 0x9aa3ad, x, 0.75, -0.8);
    fbox(g, 0.8, 0.25, 0.2, 0x22262c, 0, 1.25, -0.78);
  } },
  tableau: { w: 1.6, d: 0.5, h: 1.8, hp: 2, cols: [0xf4f4f4, 0x9aa3ad, 0x2f6fa8], dust: 0xd8dcde, build(g) {
    fbox(g, 1.6, 1.0, 0.04, 0xf4f4f4, 0, 1.25, 0);
    fbox(g, 1.64, 0.04, 0.08, 0x9aa3ad, 0, 0.74, 0.02);
    for (const x of [-0.75, 0.75]) { fbox(g, 0.04, 1.75, 0.04, 0x9aa3ad, x, 0.875, -0.03); fbox(g, 0.04, 0.04, 0.5, 0x9aa3ad, x, 0.02, 0); }
    fbox(g, 0.6, 0.02, 0.01, 0x2f6fa8, -0.3, 1.45, 0.025); fbox(g, 0.4, 0.02, 0.01, 0xc0392b, 0.2, 1.2, 0.025);
  } },
};
// ---- sols : un revêtement par pièce (parquet, carrelage, moquette…), dessiné une fois sur un canvas
const FLOOR_TEX = {};
const FLOORS = {
  parquet: { c: '#6e4a2e', m: 1, draw(g, S) { for (let i = 0; i < 8; i++) { g.fillStyle = ['#7a5232', '#6a4428', '#83593a', '#5e3c22'][i % 4]; g.fillRect(0, i * S / 8, S, S / 8 - 2); const o = ((i * 97) % 5) * S / 5; g.fillStyle = '#3a2614'; g.fillRect(o, i * S / 8, 2, S / 8); } } },
  teck: { c: '#8a6a44', m: 1, draw(g, S) { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#9a7850' : '#8a6a44'; g.fillRect(i * S / 12, 0, S / 12 - 3, S); g.fillStyle = '#2a2018'; g.fillRect(i * S / 12 + S / 12 - 3, 0, 3, S); } } },
  carrelage: { c: '#c8ccd0', m: 2, draw(g, S) { g.fillStyle = '#d8dcde'; g.fillRect(0, 0, S, S); g.fillStyle = '#9aa3ad'; for (let i = 0; i <= 4; i++) { g.fillRect(i * S / 4 - 1, 0, 3, S); g.fillRect(0, i * S / 4 - 1, S, 3); } } },
  bleu: { c: '#5a8aa8', m: 2, draw(g, S) { g.fillStyle = '#6a9ab8'; g.fillRect(0, 0, S, S); g.fillStyle = '#e8f0f4'; for (let i = 0; i <= 8; i++) { g.fillRect(i * S / 8 - 1, 0, 2, S); g.fillRect(0, i * S / 8 - 1, S, 2); } } },
  damier: { c: '#808080', m: 2, draw(g, S) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#1c1c1e' : '#e8e4da'; g.fillRect(i * S / 4, j * S / 4, S / 4, S / 4); } } },
  moquette: { c: '#4a3a5a', m: 1, noise: 26, draw(g, S) { g.fillStyle = '#4a3a5a'; g.fillRect(0, 0, S, S); } },
  rouge: { c: '#6e2c2a', m: 1, noise: 22, draw(g, S) { g.fillStyle = '#6e2c2a'; g.fillRect(0, 0, S, S); g.strokeStyle = '#a8843a'; g.lineWidth = 6; g.strokeRect(14, 14, S - 28, S - 28); } },
  vert: { c: '#2e5a3a', m: 1, noise: 22, draw(g, S) { g.fillStyle = '#2e5a3a'; g.fillRect(0, 0, S, S); } },
  beton: { c: '#7a7e84', m: 0.5, noise: 30, draw(g, S) { g.fillStyle = '#74787e'; g.fillRect(0, 0, S, S); g.fillStyle = '#5a5e64'; g.fillRect(0, S / 2 - 1, S, 2); g.fillRect(S / 2 - 1, 0, 2, S); } },
  tole: { c: '#5a6068', m: 2, draw(g, S) { g.fillStyle = '#5a6068'; g.fillRect(0, 0, S, S); g.fillStyle = '#7a828c'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.save(); g.translate((i + 0.5 + (j % 2) * 0.5) * S / 8, (j + 0.5) * S / 8); g.rotate(j % 2 ? 0.7 : -0.7); g.fillRect(-9, -2, 18, 4); g.restore(); } } },
  lino: { c: '#8aa0a0', m: 1, noise: 14, draw(g, S) { g.fillStyle = '#8aa8a4'; g.fillRect(0, 0, S, S); g.fillStyle = '#9ab8b4'; for (let i = 0; i < 30; i++) g.fillRect((i * 83) % S, (i * 151) % S, 6, 6); } },
  tomettes: { c: '#9a5a3a', m: 2, draw(g, S) { g.fillStyle = '#5a3a2a'; g.fillRect(0, 0, S, S); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = ['#a8603e', '#9a5434', '#b06a46'][(i * 3 + j) % 3]; g.fillRect(i * S / 4 + 3, j * S / 4 + 3, S / 4 - 6, S / 4 - 6); } } },
  marbre: { c: '#d8d4cc', m: 1, draw(g, S) { g.fillStyle = '#e2ded6'; g.fillRect(0, 0, S, S); g.strokeStyle = 'rgba(120,110,100,0.35)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, (i * 47) % S); g.bezierCurveTo(S * 0.3, (i * 91) % S, S * 0.6, (i * 37) % S, S, (i * 71) % S); g.stroke(); } g.fillStyle = '#b8b0a4'; g.fillRect(0, 0, S, 2); g.fillRect(0, 0, 2, S); } },
  caoutchouc: { c: '#2a2e34', m: 1, noise: 18, draw(g, S) { g.fillStyle = '#2a2e34'; g.fillRect(0, 0, S, S); g.fillStyle = '#e0b040'; g.fillRect(0, 0, S, 4); } },
  eau: { c: '#2a7ab0', m: 0.5, draw(g, S) { g.fillStyle = '#2a86b8'; g.fillRect(0, 0, S, S); g.strokeStyle = 'rgba(220,245,255,0.35)'; g.lineWidth = 3; for (let i = 0; i < 9; i++) { g.beginPath(); for (let x = 0; x <= S; x += 16) g.lineTo(x, (i + 0.5) * S / 9 + Math.sin(x * 0.05 + i) * 5); g.stroke(); } } },
  bitume: { c: '#3a3c40', m: 0.5, noise: 30, draw(g, S) { g.fillStyle = '#3a3c40'; g.fillRect(0, 0, S, S); g.fillStyle = '#e0b040'; g.fillRect(S / 2 - 6, 0, 12, S / 2); } },
  herbe: { c: '#3a5a2e', m: 0.5, noise: 36, draw(g, S) { g.fillStyle = '#3e6a30'; g.fillRect(0, 0, S, S); } },
  gravier: { c: '#8a8278', m: 1, noise: 50, draw(g, S) { g.fillStyle = '#8a8278'; g.fillRect(0, 0, S, S); } },
};
function floorTexture(kind) {
  if (FLOOR_TEX[kind]) return FLOOR_TEX[kind];
  const F = FLOORS[kind], S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  F.draw(g, S);
  if (F.noise) { const r = mulberry32(kind.length * 7919); for (let i = 0; i < 2600; i++) { const v = (r() - 0.5) * F.noise; g.fillStyle = v > 0 ? `rgba(255,255,255,${v / 255})` : `rgba(0,0,0,${-v / 255})`; g.fillRect(r() * S, r() * S, 2, 2); } }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (FLOOR_TEX[kind] = t);
}
let floorMeshes = [];
function buildFloors() {
  floorMeshes = [];
  const list = (L.rooms || []).filter((r) => r.floor).concat(L.floors || []);
  list.forEach((r, k) => {
    const F = FLOORS[r.floor]; if (!F) return;
    const w = r.x1 - r.x0, d = r.z1 - r.z0, t = floorTexture(r.floor).clone();
    t.needsUpdate = true; t.repeat.set(w * F.m, d * F.m);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: t, transparent: true, opacity: 0.4, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set((r.x0 + r.x1) / 2, (r.y || 0) + 0.007 + k * 0.0004, (r.z0 + r.z1) / 2);
    m.renderOrder = 1;
    levelGroup.add(m); floorMeshes.push(m);
  });
}
function buildLevelGeometry() {
  const [x0, x1, z0, z1] = L.bounds, W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ color: 0x06263a, transparent: true, opacity: 0.6 }));
  inner.rotation.x = -Math.PI / 2; inner.position.set(cx, 0.005, cz);
  const grid = new THREE.GridHelper(W, W * 2, CYAN, CYAN);
  grid.scale.z = D / W; grid.position.set(cx, 0.01, cz);
  grid.material.opacity = 0.18; grid.material.transparent = true;
  scan = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.4, D + 0.4), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  scan.rotation.x = -Math.PI / 2; scan.position.set(cx, 0, cz);
  scan.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(W + 0.4, D + 0.4)), new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.5 })));
  levelGroup.add(inner, grid, scan);
  floorRefs = { inner, grid };
  buildFloors();
  wallPieces = []; wallMeshes = []; wallBoxes = [];
  buildWalls();
  buildGlasses();
  buildStairs();
  doors = L.doors.map((d) => {
    const pivot = new THREE.Group();
    const mesh = holo(new THREE.BoxGeometry(d.along === 'x' ? 1 : 0.08, 2.1, d.along === 'x' ? 0.08 : 1), d.locked ? 0xef4444 : 0xfb923c, d.locked ? 0.2 : 0.14);
    mesh.position.set(d.along === 'x' ? 0.5 : 0, 1.05, d.along === 'x' ? 0 : 0.5);
    pivot.position.set(d.along === 'x' ? d.x - 0.5 : d.x, Y(d.x, d.z), d.along === 'x' ? d.z : d.z - 0.5);
    pivot.add(mesh);
    levelGroup.add(pivot);
    // battant ouvert : un collisionneur invisible fixé en position ouverte (l'animation reste visuelle,
    // la simulation voit tout de suite la porte ouverte, ce qui garde la rediffusion exacte)
    const openPivot = pivot.clone(false);
    openPivot.rotation.y = d.swing;
    const openMesh = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ visible: false }));
    openMesh.position.copy(mesh.position);
    openPivot.add(openMesh);
    levelGroup.add(openPivot);
    openPivot.updateMatrixWorld(true);
    const ob = new THREE.Box3().setFromObject(openMesh);
    const openBox = { minX: ob.min.x, maxX: ob.max.x, minZ: ob.min.z, maxZ: ob.max.z };
    const box = d.along === 'x'
      ? { minX: d.x - 0.5, maxX: d.x + 0.5, minZ: d.z - 0.05, maxZ: d.z + 0.05 }
      : { minX: d.x - 0.05, maxX: d.x + 0.05, minZ: d.z - 0.5, maxZ: d.z + 0.5 };
    const door = { ...d, pivot, mesh, box, openMesh, openBox, open: false, lockedInit: !!d.locked, locked: !!d.locked, blown: false };
    mesh.userData.door = door;
    if (d.locked) {
      // serrure renforcée côté poignée (des deux côtés du battant), avec un voyant rouge
      const lock = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(d.along === 'x' ? 0.12 : 0.2, 0.18, d.along === 'x' ? 0.2 : 0.12), new THREE.MeshStandardMaterial({ color: 0x5b6470, metalness: 0.6, roughness: 0.4, flatShading: true }));
      const led = new THREE.Mesh(new THREE.BoxGeometry(d.along === 'x' ? 0.04 : 0.22, 0.03, d.along === 'x' ? 0.22 : 0.04), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
      led.position.y = 0.06;
      lock.add(body, led);
      lock.position.set(d.along === 'x' ? 0.86 : 0, 1.0, d.along === 'x' ? 0 : 0.86);
      mesh.parent.add(lock);
      door.lockMesh = lock; door.lockLed = led;
      door.lockPos = new V3(d.along === 'x' ? d.x + 0.36 : d.x, 1.0 + Y(d.x, d.z), d.along === 'x' ? d.z : d.z + 0.36);
    }
    return door;
  });
  // zone d'extraction (niveaux d'exfiltration) : anneau et colonne verts
  exitZone = null;
  if (L.exit) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(L.exit.r - 0.08, L.exit.r, 40), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(L.exit.r - 0.08, 40), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.025;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(L.exit.r, L.exit.r, 2.6, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }));
    col.position.y = 1.3;
    const label = makeLabel('EXTRACTION', '#4ade80');
    label.position.y = 2.9; label.scale.multiplyScalar(0.8);
    g.add(ring, disc, col, label);
    g.position.set(L.exit.x, 0, L.exit.z);
    levelGroup.add(g);
    exitZone = { g, ring, col };
  }
  // gyrophares (niveaux d'exfiltration) : un par pièce, en haut d'un mur, éteints tant que l'alarme ne sonne pas
  alarm.beacons = [];
  if (L.exit) {
    const domeMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const baseMat = new THREE.MeshBasicMaterial({ color: 0x1a1d22 });
    for (const r of L.rooms) {
      const g = new THREE.Group();
      g.position.set((r.x0 + r.x1) / 2, 2.72 + (r.y || 0), r.z0 + 0.22);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.06, 10), baseMat);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), domeMat.clone());
      dome.position.y = 0.03;
      const spin = new THREE.Group();
      spin.position.y = 0.06;
      for (const sd of [1, -1]) {
        // deux faisceaux opposés, longs et évasés, qui balaient la pièce
        const beam = new THREE.Mesh(new THREE.ConeGeometry(1.1, 6, 16, 1, true), beamMat);
        beam.geometry.translate(0, -3, 0);
        beam.rotation.z = sd * (Math.PI / 2 + 0.12);
        spin.add(beam);
      }
      g.add(base, dome, spin);
      g.visible = false;
      levelGroup.add(g);
      alarm.beacons.push({ g, spin, dome, phase: alarm.beacons.length * 0.9 });
    }
  }
  // mines : un disque sombre au ras du sol, un voyant rouge qui clignote à peine
  mines = (L.mines || []).map(([x, z], i) => {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.04, 9), new THREE.MeshStandardMaterial({ color: 0x2b3036, metalness: 0.5, roughness: 0.6, flatShading: true }));
    disc.position.y = 0.02;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.025, 6), new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: 0.5, roughness: 0.5, flatShading: true }));
    cap.position.y = 0.05;
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
    led.position.set(0.07, 0.045, 0);
    g.add(disc, cap, led);
    g.position.set(x, Y(x, z), z);
    levelGroup.add(g);
    return { x, z, i, g, led, alive: true, mine: true };
  });
  // décor destructible : caisses (3 balles) et barils explosifs (1 balle)
  props = (L.props || []).concat(L.furniture || [], lootSpots()).map((d) => {
    let mesh;
    const F = FURNITURE[d.type];
    if (F) {
      // r : rotation (en quarts de tour) — la boîte de collision suit
      const q = ((d.r || 0) % 4 + 4) % 4, sw = q % 2 ? F.d : F.w, sd = q % 2 ? F.w : F.d;
      mesh = new THREE.Mesh(new THREE.BoxGeometry(sw, F.h, sd), new THREE.MeshBasicMaterial({ visible: false }));
      mesh.position.set(d.x, F.h / 2 + Y(d.x, d.z), d.z);
      const g = new THREE.Group();
      F.build(g);
      g.rotation.y = q * Math.PI / 2; g.position.y = -F.h / 2;
      mesh.add(g);
      const prop = { ...d, F, mesh, maxHp: F.hp, hp: 0, alive: true, box: { minX: d.x - sw / 2, maxX: d.x + sw / 2, minZ: d.z - sd / 2, maxZ: d.z + sd / 2 } };
      mesh.userData.prop = prop;
      levelGroup.add(mesh);
      return prop;
    }
    if (d.type === 'butin') {
      // caissette à casser : argent, vie, ou temps quand un garde compte avant d'exécuter l'otage
      mesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.34), fmat(0xa8743e));
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: 0x4a2f18 })));
      for (const y of [-0.08, 0.08]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.352, 0.035, 0.352), fmat(0xe0b040)); b.position.y = y; mesh.add(b); }
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.1), fmat(0xffe14d)); lid.position.y = 0.156; mesh.add(lid);
      mesh.position.set(d.x, 0.15 + Y(d.x, d.z), d.z); mesh.rotation.y = d.r || 0;
      const prop = { ...d, mesh, maxHp: 2, hp: 0, alive: true, box: { minX: d.x - 0.17, maxX: d.x + 0.17, minZ: d.z - 0.17, maxZ: d.z + 0.17 } };
      mesh.userData.prop = prop;
      levelGroup.add(mesh);
      return prop;
    }
    if (d.type === 'caisse') {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshStandardMaterial({ color: 0x9a6b3f, flatShading: true, roughness: 0.9 }));
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: 0x4a2f18 })));
      const cross = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([
        new V3(-0.4, -0.4, 0.401), new V3(0.4, 0.4, 0.401), new V3(-0.4, 0.4, 0.401), new V3(0.4, -0.4, 0.401),
        new V3(-0.4, -0.4, -0.401), new V3(0.4, 0.4, -0.401), new V3(0.401, -0.4, -0.4), new V3(0.401, 0.4, 0.4),
      ]), new THREE.LineBasicMaterial({ color: 0x4a2f18 }));
      mesh.add(cross);
      mesh.position.set(d.x, 0.4 + Y(d.x, d.z), d.z);
    } else {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0xc0392b, flatShading: true, roughness: 0.6 }));
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0xf5c518, flatShading: true }));
      mesh.add(band);
      const tag = makeTag('⚠', '#f5c518');
      tag.position.y = 0.75; tag.scale.multiplyScalar(0.6);
      mesh.add(tag);
      mesh.position.set(d.x, 0.45 + Y(d.x, d.z), d.z);
    }
    const h = d.type === 'caisse' ? 0.4 : 0.3;
    const prop = { ...d, mesh, maxHp: d.type === 'caisse' ? 3 : 1, hp: 0, alive: true, box: { minX: d.x - h, maxX: d.x + h, minZ: d.z - h, maxZ: d.z + h } };
    mesh.userData.prop = prop;
    levelGroup.add(mesh);
    return prop;
  });
  team().forEach((a, i) => {
    const [sx, sz, yaw] = L.spawns[i];
    a.spawn = [sx, sz]; a.yaw = yaw;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.45, 32), new THREE.MeshBasicMaterial({ color: a.color, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sx, 0.02, sz);
    levelGroup.add(ring);
  });
}

// ---- murs transparents pendant la préparation, opaques pendant l'enregistrement
let xray = null;
function setSolid(mesh, solid, solidColor) {
  const m = mesh.material;
  if (m.userData.holoColor === undefined) m.userData.holoColor = m.color.getHex();
  m.transparent = !solid; m.depthWrite = solid;
  m.color.setHex(solid ? solidColor : m.userData.holoColor);
  m.needsUpdate = true;
}
// ---- murs destructibles : chaque mur est un ou plusieurs blocs ; à force d'impacts au même endroit
// (grille de 30 cm), le bloc est découpé autour d'un trou : on voit et on tire au travers
const HOLE = 0.15, HOLE_HITS = 1;
function addWallPiece(cx, cz, sx, sz, y0, y1, low) {
  const h = y1 - y0;
  const m = holo(new THREE.BoxGeometry(sx, h, sz), low ? 0x7dd3fc : CYAN, low ? 0.1 : 0.06);
  m.position.set(cx, y0 + h / 2, cz);
  levelGroup.add(m);
  const piece = { cx, cz, sx, sz, y0, y1, low, mesh: m, dmg: new Map(), box: { minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2 } };
  m.userData.wall = piece;
  wallPieces.push(piece); wallMeshes.push(m); wallBoxes.push(piece.box);
  return piece;
}
function buildWalls() {
  for (const p of wallPieces) { levelGroup.remove(p.mesh); p.mesh.geometry.dispose(); }
  wallPieces = []; wallMeshes = []; wallBoxes = [];
  for (const w of L.walls) {
    if (w.win) {
      const [cx, cz, sx, sz] = seg(w.x1, w.z1, w.x2, w.z2), y0 = w.y0 || 0;
      addWallPiece(cx, cz, sx, sz, y0, y0 + SILL, true);
      addWallPiece(cx, cz, sx, sz, y0 + LINTEL, y0 + WALL_H, false);
      continue;
    }
    const [wx, wz, sx, sz, h, y0 = 0] = w;
    addWallPiece(wx, wz, sx, sz, y0, y0 + h, h < 2 && !y0);
  }
  // dalles des étages : on marche dessus (pas de boîte de collision), mais elles arrêtent balles et regards
  for (const p of L.heights || []) {
    const piece = addWallPiece((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, p.x1 - p.x0, p.z1 - p.z0, 0, p.h - 0.02, false);
    wallBoxes.splice(wallBoxes.indexOf(piece.box), 1);
    piece.slab = true;
  }
  wallsDirty = false;
}
// escaliers : des marches (visuelles), la montée elle-même est la rampe de Y()
function buildStairs() {
  for (const st of L.stairs || []) {
    const len = st.axis === 'x' ? st.x1 - st.x0 : st.z1 - st.z0, wid = st.axis === 'x' ? st.z1 - st.z0 : st.x1 - st.x0;
    const n = Math.max(3, Math.round(Math.abs(st.h1 - st.h0) / 0.18));
    for (let i = 0; i < n; i++) {
      const h = st.h0 + (st.h1 - st.h0) * (i + 1) / n, l = len / n, c = (i + 0.5) * l;
      const m = new THREE.Mesh(new THREE.BoxGeometry(st.axis === 'x' ? l : wid, Math.max(0.05, h), st.axis === 'x' ? wid : l), fmat(i % 2 ? 0x6b7078 : 0x787d86));
      m.position.set(st.axis === 'x' ? st.x0 + c : (st.x0 + st.x1) / 2, Math.max(0.05, h) / 2, st.axis === 'x' ? (st.z0 + st.z1) / 2 : st.z0 + c);
      levelGroup.add(m);
    }
  }
}
// vitres : purement visuelles, elles volent en éclats au premier projectile qui les traverse
const SILL = 0.95, LINTEL = 2.05;
let glasses = [];
const glassMat = new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
function buildGlasses() {
  glasses = [];
  for (const w of L.walls) {
    if (!w.win) continue;
    const alongX = Math.abs(w.x2 - w.x1) > Math.abs(w.z2 - w.z1);
    const len = alongX ? Math.abs(w.x2 - w.x1) : Math.abs(w.z2 - w.z1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, LINTEL - SILL), glassMat);
    m.position.set((w.x1 + w.x2) / 2, (w.y0 || 0) + (SILL + LINTEL) / 2, (w.z1 + w.z2) / 2);
    if (!alongX) m.rotation.y = Math.PI / 2;
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.5 }));
    m.add(frame);
    levelGroup.add(m);
    glasses.push({ alongX, c: alongX ? w.z1 : w.x1, a0: Math.min(alongX ? w.x1 : w.z1, alongX ? w.x2 : w.z2), a1: Math.max(alongX ? w.x1 : w.z1, alongX ? w.x2 : w.z2), mesh: m, broken: false, y0: w.y0 || 0 });
  }
}
function glassCheck(p, d, len) {
  for (const gl of glasses) {
    if (gl.broken) continue;
    const dc = gl.alongX ? d.z : d.x;
    if (Math.abs(dc) < 1e-6) continue;
    const t = (gl.c - (gl.alongX ? p.z : p.x)) / dc;
    if (t < 0 || t > len) continue;
    const a = (gl.alongX ? p.x : p.z) + (gl.alongX ? d.x : d.z) * t, y = p.y + d.y * t;
    if (a < gl.a0 || a > gl.a1 || y < gl.y0 + SILL || y > gl.y0 + LINTEL) continue;
    gl.broken = true; gl.mesh.visible = false;
    const at = p.clone().addScaledVector(d, t);
    const n = gl.alongX ? new V3(0, 0, Math.sign(d.z)) : new V3(Math.sign(d.x), 0, 0);
    PFX.rubble(at, n, [0xcfeeff, 0xe8f8ff, 0x9fdcff, 0xffffff]);
    sfx.glass(at);
  }
}
function removeWallPiece(p) {
  levelGroup.remove(p.mesh); p.mesh.geometry.dispose();
  wallPieces.splice(wallPieces.indexOf(p), 1);
  wallMeshes.splice(wallMeshes.indexOf(p.mesh), 1);
  wallBoxes.splice(wallBoxes.indexOf(p.box), 1);
}
function damageWall(p, at, normal) {
  const alongX = p.sx >= p.sz, len = alongX ? p.sx : p.sz, thick = alongX ? p.sz : p.sx;
  if (p.low || thick > 0.4 || len < 0.6 || p.y1 - p.y0 < 0.6) return;       // piliers, comptoirs : indestructibles
  const a = alongX ? at.x - (p.cx - p.sx / 2) : at.z - (p.cz - p.sz / 2);
  const ci = Math.floor(a / HOLE), cj = Math.floor((at.y - p.y0) / HOLE), key = ci * 1000 + cj;
  const n = (p.dmg.get(key) || 0) + 1;
  p.dmg.set(key, n);
  if (n < HOLE_HITS) return;
  // découpe : à gauche et à droite du trou sur toute la hauteur, dessous et dessus du trou
  const a0 = Math.max(0, ci * HOLE), a1 = Math.min(len, a0 + HOLE);
  const b0 = Math.max(p.y0, p.y0 + cj * HOLE), b1 = Math.min(p.y1, b0 + HOLE);
  const start = alongX ? p.cx - p.sx / 2 : p.cz - p.sz / 2;
  const make = (s0, s1, y0, y1) => {
    if (s1 - s0 < 0.03 || y1 - y0 < 0.03) return;
    const c = start + (s0 + s1) / 2;
    const np = alongX ? addWallPiece(c, p.cz, s1 - s0, p.sz, y0, y1, false) : addWallPiece(p.cx, c, p.sx, s1 - s0, y0, y1, false);
    // les impacts déjà reçus restent sur les morceaux qui les contiennent
    for (const [k, v] of p.dmg) {
      const ki = Math.floor(k / 1000), kj = k - ki * 1000, ka = (ki + 0.5) * HOLE, ky = p.y0 + (kj + 0.5) * HOLE;
      if (k === key || ka < s0 || ka > s1 || ky < y0 || ky > y1) continue;
      const nk = Math.floor((ka - s0) / HOLE) * 1000 + Math.floor((ky - y0) / HOLE);
      np.dmg.set(nk, v);
    }
  };
  removeWallPiece(p);
  make(0, a0, p.y0, p.y1); make(a1, len, p.y0, p.y1); make(a0, a1, p.y0, b0); make(a0, a1, b1, p.y1);
  wallsDirty = true;
  applyLook();
  // gravats
  const c = new V3(alongX ? start + (a0 + a1) / 2 : p.cx, (b0 + b1) / 2, alongX ? p.cz : start + (a0 + a1) / 2);
  PFX.rubble(c, normal, [0x0b2433, 0x123a4f, 0x8f949b, 0xcfcbc4, 0x22d3ee]);
  PFX.wallHit(c, normal); PFX.wallHit(c, normal.clone().negate());
  const now = performance.now();               // une rafale ne doit pas empiler les « CRAC ! »
  if (now - lastCrack > 600) { comicPop(c, '#bdf4ff', 'CRAC !'); sfx.crash(c); lastCrack = now; }
}
let lastCrack = -1e9;
// portes : après assez de balles, le battant vole en éclats (même verrouillée)
const DOOR_HITS = 8;
function damageDoor(d, at, dir) {
  if (d.blown) return;
  d.hits = (d.hits || 0) + 1;
  PFX.wood(at, dir.clone().negate(), 5, [0x6b4426, 0x8a5a36, 0x3a2412], 0xc9a77c, 0.1);
  if (d.hits < DOOR_HITS) return;
  d.blown = true; d.open = true; d.locked = false; d.pivot.visible = false;
  if (d.lockMesh) d.lockMesh.visible = false;
  const c = new V3(d.x, 1.0 + Y(d.x, d.z), d.z);
  PFX.wood(c, dir, 55, [0x6b4426, 0x8a5a36, 0x3a2412, 0x2a1406], 0xc9a77c, 0.5);
  comicPop(new V3(d.x, 1.6 + Y(d.x, d.z), d.z), '#ffe14d', 'CRAC !');
  sfx.crash(c);
}
function applyLook() {
  for (const f of floorMeshes) { f.material.opacity = xray ? 0.55 : 1; f.material.transparent = xray; f.material.needsUpdate = true; }
  for (const w of wallMeshes) setSolid(w, !xray, 0x031520);
  for (const d of doors) setSolid(d.mesh, !xray, 0x2a1406);   // ouverte ou fermée, une porte reste opaque pendant l'assaut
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
// chaque arme a sa silhouette (boîtes et cylindres), dans la couleur de la peinture
function gunParts(g, kind, color) {
  const box = (w, h, d, x, y, z, rx = 0) => { const m = holo(new THREE.BoxGeometry(w, h, d), color, 0.25); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
  const cyl = (r, l, x, y, z, seg = 8, axis = 'z') => { const m = holo(new THREE.CylinderGeometry(r, r, l, seg), color, 0.25); if (axis === 'z') m.rotation.x = Math.PI / 2; m.position.set(x, y, z); g.add(m); return m; };
  const ball = (r, x, y, z) => { const m = holo(new THREE.SphereGeometry(r, 10, 8), color, 0.25); m.position.set(x, y, z); g.add(m); return m; };
  switch (kind) {
    case 'revolvers': box(0.04, 0.06, 0.14, 0, 0.01, -0.05); cyl(0.032, 0.06, 0, 0.0, -0.1, 7); cyl(0.012, 0.22, 0, 0.022, -0.27); box(0.035, 0.11, 0.045, 0, -0.07, 0.03, 0.45); break;
    case 'rafale': box(0.05, 0.075, 0.26, 0, 0, -0.08); cyl(0.011, 0.1, 0, 0.015, -0.25); box(0.04, 0.11, 0.05, 0, -0.07, 0, 0.3); box(0.03, 0.16, 0.04, 0, -0.13, -0.1); break;
    case 'pompe': box(0.05, 0.07, 0.34, 0, 0, -0.12); cyl(0.016, 0.3, 0, 0.022, -0.36); cyl(0.022, 0.16, 0, -0.03, -0.3, 8); box(0.045, 0.12, 0.06, 0, -0.07, 0.03, 0.35); break;
    case 'laser': box(0.04, 0.06, 0.26, 0, 0, -0.09); for (const z of [-0.2, -0.25, -0.3]) cyl(0.024, 0.012, 0, 0.01, z, 12); cyl(0.008, 0.16, 0, 0.01, -0.3); box(0.035, 0.1, 0.045, 0, -0.065, 0, 0.3); break;
    case 'paintball': box(0.05, 0.07, 0.26, 0, 0, -0.08); ball(0.055, 0, 0.09, -0.06); cyl(0.016, 0.2, 0, 0.012, -0.28); box(0.04, 0.11, 0.05, 0, -0.07, 0, 0.3); break;
    case 'magnums': box(0.055, 0.085, 0.3, 0, 0.005, -0.1); cyl(0.018, 0.26, 0, 0.025, -0.33); box(0.02, 0.02, 0.06, 0, 0.06, -0.05); box(0.045, 0.12, 0.055, 0, -0.08, 0.02, 0.3); break;
    case 'scies': box(0.06, 0.06, 0.12, 0, 0, -0.02); for (const x of [-0.016, 0.016]) cyl(0.015, 0.22, x, 0.012, -0.19); box(0.045, 0.12, 0.07, 0, -0.07, 0.07, 0.6); break;
    case 'uzis': box(0.05, 0.08, 0.18, 0, 0, -0.06); cyl(0.01, 0.06, 0, 0.012, -0.18); box(0.035, 0.22, 0.04, 0, -0.12, -0.02); box(0.02, 0.02, 0.12, 0, 0.05, 0.0); break;
    case 'plasma': ball(0.06, 0, 0.01, -0.08); box(0.04, 0.06, 0.2, 0, 0, -0.03); cyl(0.022, 0.14, 0, 0.012, -0.22, 10); ball(0.03, 0, 0.012, -0.3); box(0.035, 0.11, 0.045, 0, -0.07, 0.02, 0.3); break;
    case 'rail': for (const x of [-0.02, 0.02]) box(0.012, 0.03, 0.5, x, 0.012, -0.22); for (const z of [-0.1, -0.2, -0.3, -0.4]) cyl(0.03, 0.02, 0, 0.012, z, 10); box(0.05, 0.07, 0.16, 0, -0.01, 0); box(0.04, 0.12, 0.05, 0, -0.08, 0.04, 0.3); break;
    default: box(0.045, 0.07, 0.24, 0, 0, -0.08); cyl(0.012, 0.18, 0, 0.015, -0.27, 6); box(0.04, 0.11, 0.05, 0, -0.07, 0, 0.3);
  }
}
function makeGun(color = 0x67e8f9, kind = 'pistolets') {
  const g = new THREE.Group();
  gunParts(g, kind, color);
  // silencieux (visible quand le mode discret est activé)
  const sil = holo(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 10), 0xa7f3d0, 0.35);
  sil.rotation.x = Math.PI / 2; sil.position.set(0, 0.015, -0.43); sil.visible = false;
  g.add(sil); g.userData.sil = sil;
  g.userData.kind = kind;
  return g;
}
function setGunShape(gm, kind) {
  if (gm.userData.kind === kind) return;
  for (const c of [...gm.children]) if (c !== gm.userData.sil) gm.remove(c);
  gunParts(gm, kind, 0x67e8f9);
  gm.userData.kind = kind;
}
// couleurs « à la carte » : tout le cercle chromatique, en trois intensités, plus les gris
const ALL_COLORS = (() => {
  const out = [], c = new THREE.Color();
  for (const [sat, l] of [[0.9, 0.42], [0.75, 0.6], [0.55, 0.28]]) for (let i = 0; i < 12; i++) out.push(c.setHSL(i / 12, sat, l).getHex());
  for (const v of [0x0b0c0e, 0x2a2d33, 0x55595f, 0x8a8f96, 0xc3c7cc, 0xf4f5f7]) out.push(v);
  return out;
})();
const COLOR_PRICE = 30;
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
function paintOf(id) {
  if (id && id.startsWith('c:')) return { c: parseInt(id.slice(2), 16), op: 0.95 };
  return PAINTS[id] || PAINTS.holo;
}
function applyPaint(gms = [gunModel, gunModelL], id = SAVE.paint) {
  const p = paintOf(id);
  for (const gm of gms) for (const m of gm.children) {
    if (m === gm.userData.sil || !m.material) continue;
    m.material.color.setHex(p.c); m.material.opacity = p.op; m.material.depthWrite = p.op > 0.8;
    for (const e of m.children) if (e.material) e.material.color.setHex(p.op > 0.8 ? 0x0b0d10 : p.c);
  }
}
const playerGun = new THREE.Group();          // pose de visée (enregistrée)
const gunModel = makeGun(0x67e8f9);           // modèle qui encaisse le recul (visuel seulement)
playerGun.add(gunModel);
const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.5 }));
laser.rotation.x = Math.PI / 2; laser.position.z = -3.2;
playerGun.add(laser);
function gunToDesktop() {
  camera.add(playerGun); playerGun.position.set(0.16, -0.16, -0.32); playerGun.rotation.set(0, 0, 0); laser.visible = false;
  if (typeof playerGunL !== 'undefined') { camera.add(playerGunL); playerGunL.position.set(-0.16, -0.16, -0.32); playerGunL.rotation.set(0, 0, 0); }
}
gunToDesktop();
const aimDot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }));
aimDot.renderOrder = 15; aimDot.visible = false;
playerGun.add(aimDot);
// pistolet de la main gauche (même construction)
const playerGunL = new THREE.Group();
const gunModelL = makeGun(0x67e8f9);
playerGunL.add(gunModelL);
const laserL = laser.clone(); laserL.material = laser.material.clone();
const aimDotL = aimDot.clone(); aimDotL.material = aimDot.material.clone();
playerGunL.add(laserL, aimDotL);
camera.add(playerGunL); playerGunL.position.set(-0.16, -0.16, -0.32);
// état des deux armes
const guns = {
  R: { root: playerGun, model: gunModel, laser, dot: aimDot, ammo: MAG, reloadT: 0, recoil: 0, queued: false, hand: 'right', held: false, autoT: 0 },
  L: { root: playerGunL, model: gunModelL, laser: laserL, dot: aimDotL, ammo: MAG, reloadT: 0, recoil: 0, queued: false, hand: 'left', held: false, autoT: 0 },
};
setGunShape(gunModel, SAVE.weapon); setGunShape(gunModelL, SAVE.weapon); applyPaint();
const _lo = new V3(), _ld = new V3(), _lq = new THREE.Quaternion();
// grenade tenue en main gauche (VR)
const heldFlash = holo(new THREE.SphereGeometry(0.045, 8, 6), 0xffffff, 0.4);
heldFlash.visible = false;

// ---------------------------------------------------------------- personnages (GLB)
const CHARS = {};
let charsReady = false;
const animated = new Set();          // personnages dont l'animation tourne
const charsLoading = (async () => {
  const loader = new GLTFLoader();
  const [h, m, o, pi, fu] = await Promise.all([herosUrl, mechantUrl, otageUrl, pistoletUrl, fusilUrl].map((u) => loader.loadAsync(u)));
  CHARS.heros = { gltf: h, weapon: pi.scene };
  CHARS.mechant = { gltf: m, weapon: fu.scene };
  CHARS.otage = { gltf: o, weapon: null };
  for (const g of [h, m, o, pi, fu]) toonify(g.scene);
  for (const g of [h, m, o]) buildGaits(g);
  for (const g of [h, m]) deriveClips(g);
  charsReady = true;
  applyOutfit();
})();
// ---- démarche procédurale : les animations du GLB ne bougeaient que les cuisses (pas de genoux,
// pas de bassin, pas de pieds). On fabrique des cycles complets à partir de la pose de repos :
// bassin qui monte et descend, qui tourne et bascule ; genoux qui plient (amorti puis passage du pied) ;
// pieds qui se déroulent (talon, puis pointe) ; buste en contre-rotation ; bras qui balancent, coudes souples.
const GAIT = {
  Walk:      { period: 1.0, hip: 0.42, knee: 1.05, kneeLoad: 0.18, foot: 0.32, bob: 0.028, roll: 0.05, twist: 0.10, lean: 0.03, arm: 0.42, elbow: 0.3 },
  Run:       { period: 0.68, hip: 0.62, knee: 1.75, kneeLoad: 0.3, foot: 0.45, bob: 0.05, roll: 0.04, twist: 0.16, lean: 0.16, arm: 0.75, elbow: 1.25, push: 0.12 },
  WalkArmed: { period: 1.0, hip: 0.38, knee: 0.95, kneeLoad: 0.22, foot: 0.3, bob: 0.022, roll: 0.035, twist: 0.06, lean: 0.06, arm: 0, elbow: 0, crouch: 0.1, steady: true },
  RunArmed:  { period: 0.72, hip: 0.55, knee: 1.5, kneeLoad: 0.3, foot: 0.4, bob: 0.038, roll: 0.03, twist: 0.08, lean: 0.14, arm: 0, elbow: 0, crouch: 0.12, steady: true },
  Idle:      { idle: true, period: 3.6 },
};
// vitesse « naturelle » de chaque cycle (m/s), pour caler la cadence sur la vitesse réelle : les pieds ne glissent pas
const GAIT_SPEED = { Walk: 1.3, Run: 2.9, WalkArmed: 1.2, RunArmed: 2.6 };
function buildGaits(gltf) {
  const rest = {};
  gltf.scene.traverse((o) => { if (o.isBone) rest[o.name] = { q: o.quaternion.clone(), p: o.position.clone() }; });
  if (!rest.thigh_L || !rest.hips) return;
  const X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
  const rot = (name, out, ...rs) => {             // rotations dans l'espace du parent, appliquées à la pose de repos
    qc.identity();
    for (const [axis, ang] of rs) qc.multiply(qa.setFromAxisAngle(axis, ang));
    out.push(...qb.copy(qc).multiply(rest[name].q).toArray());
  };
  for (const [name, G] of Object.entries(GAIT)) {
    const N = G.idle ? 36 : 32, times = [], T = {};
    const tr = (bone) => (T[bone] || (T[bone] = []));
    const hipsPos = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * G.period, ph = (i / N) * Math.PI * 2;
      times.push(t);
      if (G.idle) {
        // respiration et léger transfert du poids d'une jambe sur l'autre
        const br = Math.sin(ph * 2), sw = Math.sin(ph);
        hipsPos.push(rest.hips.p.x + sw * 0.012, rest.hips.p.y - 0.006 + br * 0.003, rest.hips.p.z);
        rot('hips', tr('hips'), [Z, sw * 0.02], [Y, Math.sin(ph + 1) * 0.02]);
        rot('spine', tr('spine'), [X, br * 0.012], [Z, -sw * 0.012]);
        rot('chest', tr('chest'), [X, br * 0.02], [Y, -Math.sin(ph + 1) * 0.02]);
        for (const [sd, k] of [['L', 1], ['R', -1]]) {
          const load = 0.5 + 0.5 * sw * k;
          rot('thigh_' + sd, tr('thigh_' + sd), [X, -0.04 - 0.05 * (1 - load)], [Z, -sw * 0.02]);
          rot('shin_' + sd, tr('shin_' + sd), [X, 0.08 + 0.1 * (1 - load)]);
          rot('foot_' + sd, tr('foot_' + sd), [X, -0.04 - 0.05 * (1 - load)]);
          rot('upper_arm_' + sd, tr('upper_arm_' + sd), [X, -0.05 - br * 0.02], [Z, k * (0.06 + br * 0.015)]);
          rot('forearm_' + sd, tr('forearm_' + sd), [X, -0.22 - br * 0.03]);
        }
        continue;
      }
      // bassin : bas au contact du talon (deux fois par cycle), haut à mi-appui
      const crouch = G.crouch || 0;
      hipsPos.push(rest.hips.p.x, rest.hips.p.y - crouch * 0.35 - G.bob * Math.cos(ph * 2) - G.bob * 0.6, rest.hips.p.z);
      const hipYaw = G.twist * Math.cos(ph), hipRoll = G.roll * Math.sin(ph);
      rot('hips', tr('hips'), [Y, hipYaw], [Z, hipRoll], [X, G.lean]);
      rot('spine', tr('spine'), [Y, -hipYaw * (G.steady ? 0.6 : 0.5)], [Z, -hipRoll * 0.6], [X, (G.steady ? -G.lean * 0.6 : 0) + 0.01 * Math.cos(ph * 2)]);
      rot('chest', tr('chest'), [Y, -hipYaw * (G.steady ? 0.4 : 0.9)], [Z, -hipRoll * 0.4], [X, G.steady ? -G.lean * 0.4 : -0.02]);
      for (const [sd, off] of [['L', 0], ['R', Math.PI]]) {
        const p = ph + off;
        const s = Math.sin(p), c = Math.cos(p);
        // cuisse : en avant au contact (p = 0), en arrière à la poussée (p = π)
        const hip = G.hip * c + crouch * 0.6 + (G.push || 0) * Math.max(0, -s);
        // genou : petit amorti après le contact, grande flexion pendant le passage de la jambe (p ≈ 3π/2)
        const swing = Math.max(0, -s), load = Math.max(0, Math.sin(p * 2)) * (s > 0 && c > 0 ? 1 : 0);
        const knee = G.knee * Math.pow(swing, 1.3) * (0.55 + 0.45 * Math.max(0, -c + 0.3)) + G.kneeLoad * load + crouch;
        // pied : pointe relevée à l'attaque du talon, pointe tendue à la poussée, à plat pendant l'appui
        const foot = G.foot * (0.8 * Math.max(0, c) * Math.max(0, -s + 0.4) - 1.0 * Math.max(0, -c) * Math.max(0, s + 0.3)) - knee * 0.35 + hip * 0.2;
        rot('thigh_' + sd, tr('thigh_' + sd), [X, -hip], [Z, (sd === 'L' ? -1 : 1) * 0.02]);
        rot('shin_' + sd, tr('shin_' + sd), [X, knee]);
        rot('foot_' + sd, tr('foot_' + sd), [X, -foot]);
        if (G.arm) {
          // bras opposé à la jambe du même côté, coude qui plie davantage vers l'avant
          const fwd = -c;
          rot('upper_arm_' + sd, tr('upper_arm_' + sd), [X, -G.arm * fwd - 0.05], [Z, (sd === 'L' ? 1 : -1) * 0.07]);
          rot('forearm_' + sd, tr('forearm_' + sd), [X, -(G.elbow * (0.6 + 0.4 * Math.max(0, fwd)) + 0.1)]);
        }
      }
    }
    const tracks = [new THREE.VectorKeyframeTrack('hips.position', times, hipsPos)];
    for (const [bone, vals] of Object.entries(T)) tracks.push(new THREE.QuaternionKeyframeTrack(bone + '.quaternion', times, vals));
    // les os non pilotés gardent la pose de l'ancienne animation du même nom (ou la pose de repos)
    const old = gltf.animations.find((a) => a.name === name) || gltf.animations.find((a) => a.name === 'Walk');
    if (old) for (const t of old.tracks) if (!tracks.some((n) => n.name === t.name) && !t.name.startsWith('hips.') && !t.name.endsWith('.scale')) {
      if (t.name.endsWith('.quaternion') && (t.name.startsWith('upper_arm') || t.name.startsWith('forearm'))) continue;
      tracks.push(t.clone());
    }
    const clip = new THREE.AnimationClip(name, G.period, tracks);
    const k = gltf.animations.findIndex((a) => a.name === name);
    if (k >= 0) gltf.animations[k] = clip; else gltf.animations.push(clip);
  }
}
// ---- poses composées à partir des 4 animations du GLB :
//  Ready     : arme tenue à deux mains, canon vers le bas (au repos)
//  ReadyWalk : marche avec l'arme basse
//  AimWalk   : marche (jambes) en gardant la visée (bras) — pour tirer en se déplaçant
const ARM_BONES = ['upper_arm_L', 'forearm_L', 'hand_L', 'upper_arm_R', 'forearm_R', 'hand_R'];
const LOW_READY = 0.75;
function deriveClips(gltf) {
  const by = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
  if (!by.Aim || !by.Walk || !by.Idle) return;
  const isArm = (t) => ARM_BONES.some((b) => t.name.startsWith(b + '.'));
  const arms = (lower) => by.Aim.tracks.filter(isArm).map((t) => {
    const nt = t.clone();
    if (lower && t.name.startsWith('upper_arm') && t.name.endsWith('.quaternion')) {
      const q = new THREE.Quaternion(), r = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), lower);
      for (let i = 0; i < nt.values.length; i += 4) { q.fromArray(nt.values, i).premultiply(r).toArray(nt.values, i); }
    }
    return nt;
  });
  const mix = (name, base, armTracks) => new THREE.AnimationClip(name, base.duration, base.tracks.filter((t) => !isArm(t)).map((t) => t.clone()).concat(armTracks));
  const walkA = by.WalkArmed || by.Walk, runA = by.RunArmed || walkA;
  gltf.animations.push(mix('Ready', by.Idle, arms(LOW_READY)), mix('ReadyWalk', walkA, arms(LOW_READY)), mix('AimWalk', walkA, arms(0)),
    mix('ReadyRun', runA, arms(LOW_READY)), mix('AimRun', runA, arms(0)));
}
// ---- style BD : ombrage en aplats (3 tons) et contour noir
const TOON_RAMP = (() => {
  const t = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
// matière mate des personnages, avec une courbe douce façon rendu Blender (« Filmic ») :
// un peu plus clair, un peu moins saturé, hautes lumières adoucies
// tenue achetée : on recolore les matières partagées du modèle « héros » (tous les agents la portent)
function applyOutfit() {
  if (!CHARS.heros) return;
  applyOutfitColors(SAVE.outfit === 'custom' ? { c: SAVE.custom } : OUTFITS[SAVE.outfit] || OUTFITS.standard);
}
function applyOutfitColors(o) {
  if (!CHARS.heros) return;
  CHARS.heros.gltf.scene.traverse((m) => {
    if (!m.isMesh || !m.material || !/^(charcoal|teal)$/.test(m.material.name)) return;
    const mat = m.material;
    if (!mat.userData.c0) mat.userData.c0 = mat.color.clone();
    if (o.c) mat.color.setHex(o.c[mat.name === 'charcoal' ? 0 : 1]); else mat.color.copy(mat.userData.c0);
  });
}
function softMat(color, map = null, vertexColors = false) {
  const m = new THREE.MeshLambertMaterial({ color, map, vertexColors });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <tonemapping_fragment>', `
      { vec3 c = gl_FragColor.rgb * 1.35;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, 0.9);
        gl_FragColor.rgb = c / (1.0 + c * 0.45) * 1.15; }
      #include <tonemapping_fragment>`);
  };
  return m;
}
function toonify(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const old = o.material;
    o.material = CHAR_STYLE === 'toon'
      ? new THREE.MeshToonMaterial({ color: old.color.clone().multiplyScalar(1.35), map: old.map || null, gradientMap: TOON_RAMP, vertexColors: old.vertexColors })
      : softMat(old.color.clone(), old.map || null, old.vertexColors);
    o.material.name = old.name;
    addONormal(o.geometry);
  });
}
// normales lissées pour le contour (sinon il se fend aux arêtes des modèles à facettes)
function addONormal(g) {
  {
    if (!g.getAttribute('oNormal')) {
      const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
      const acc = new Map(), key = (i) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
      for (let i = 0; i < pos.count; i++) {
        const k = key(i), a = acc.get(k) || [0, 0, 0];
        a[0] += nor.getX(i); a[1] += nor.getY(i); a[2] += nor.getZ(i); acc.set(k, a);
      }
      const on = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1;
        on[i * 3] = a[0] / l; on[i * 3 + 1] = a[1] / l; on[i * 3 + 2] = a[2] / l;
      }
      g.setAttribute('oNormal', new THREE.BufferAttribute(on, 3));
    }
  }
}
function outlineMaterial(th) {
  const m = new THREE.MeshBasicMaterial({ color: 0x0b0b14, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec3 oNormal;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += oNormal * ${th.toFixed(4)};`);
  };
  return m;
}
const OUTLINE = outlineMaterial(0.014), OUTLINE_THIN = outlineMaterial(0.006);
const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
function blobShadow(r = 0.5) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.015;
  return m;
}
function makeCharacter(kind) {
  const src = CHARS[kind];
  const obj = SkeletonUtils.clone(src.gltf.scene);
  obj.rotation.y = Math.PI;          // les GLB regardent vers +Z, le jeu vers -Z
  obj.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  if (src.weapon) {
    const sock = obj.getObjectByName('weapon_socket_R');
    if (sock) {
      const w = src.weapon.clone();
      sock.add(w);
      w.position.set(0.0082, 0.002, -0.05);
      w.quaternion.set(0.020607, -0.082428, 0, 0.996384);
      obj.userData.weapon = w;
      w.userData.q0 = w.quaternion.clone();
    }
  }
  // contour BD : une copie de chaque maillage, gonflée et vue de dos, en noir
  const meshes = [];
  obj.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const m of CHAR_STYLE === 'toon' ? meshes : []) {
    const o = m.clone();
    o.material = m.isSkinnedMesh ? OUTLINE : OUTLINE_THIN;
    o.frustumCulled = false;
    m.parent.add(o);
  }
  const gear = kind === 'mechant' && ENEMY_FACE === 'cagoule' ? balaclava(obj) : null;
  const wrap = new THREE.Group();
  wrap.add(obj, blobShadow(kind === 'otage' ? 0.4 : 0.45));
  const mixer = new THREE.AnimationMixer(obj);
  const actions = Object.fromEntries(src.gltf.animations.map((c) => [c.name, mixer.clipAction(c)]));
  const ch = {
    wrap, obj, mixer, current: null, disposed: false, actions,
    bones: { chest: obj.getObjectByName('chest'), neck: obj.getObjectByName('neck'), head: obj.getObjectByName('head') },
    arm: { uL: obj.getObjectByName('upper_arm_L'), fL: obj.getObjectByName('forearm_L'), hL: obj.getObjectByName('hand_L'), uR: obj.getObjectByName('upper_arm_R'), fR: obj.getObjectByName('forearm_R'), hR: obj.getObjectByName('hand_R') },
    weapon: obj.userData.weapon || null, twoHand: kind === 'mechant', gear, recoil: 0, blinkT: 1 + Math.random() * 3,
    ly: 0, lp: 0, glanceT: Math.random() * 3, glance: 0, vyaw: null, vspeed: 0, lastX: null, lastZ: null,
    play(name, fade = 0.25, speed = 1) {
      const act = actions[name];
      if (act) act.timeScale = speed;
      if (!act || ch.current === act) return;
      if (ch.current) ch.current.fadeOut(fade);
      ch.current = act;
      act.reset().fadeIn(fade).play();
    },
  };
  // pose de repos des os du regard : remise à zéro à chaque image (sinon la rotation s'accumule
  // sur les os que l'animation ne pilote pas)
  ch.rest = Object.values(ch.bones).filter(Boolean).map((b) => [b, b.quaternion.clone()]);
  ch.play(kind === 'otage' ? 'HandsUp' : 'Idle', 0);
  mixer.update(Math.random() * 2);   // désynchronise les respirations
  animated.add(ch);
  return ch;
}
// ---- tête du méchant : cagoule tricotée, fente des yeux, regard noir, sourcils froncés
const gearMat = (c) => CHAR_STYLE === 'toon' ? new THREE.MeshToonMaterial({ color: c, gradientMap: TOON_RAMP }) : softMat(new THREE.Color(c));
const GEAR_MAT = {
  knit: gearMat(0x2c3037),
  rib: gearMat(0x23262c),
  skin: gearMat(0xd9a27a),
  white: new THREE.MeshBasicMaterial({ color: 0xf4f1ea }),
  dark: new THREE.MeshBasicMaterial({ color: 0x14161b }),
  mouth: new THREE.MeshBasicMaterial({ color: 0x5a2a26 }),
};
function balaclava(obj) {
  const head = obj.getObjectByName('head');
  if (!head) return null;
  // le visage d'origine (sourcils, barbe) est sous la cagoule
  obj.traverse((o) => { if (o.isMesh && o.material && /brow|hair/.test(o.material.name)) o.visible = false; });
  const g = new THREE.Group();
  const box = (w, h, d, mat, x, y, z, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.z = rz; g.add(m); return m;
  };
  const hood = new THREE.Mesh(new RoundedBoxGeometry(0.268, 0.305, 0.258, 2, 0.06), GEAR_MAT.knit);
  hood.position.set(0, 0.128, 0.012);
  g.add(hood);
  // bourrelet roulé au cou et côtes du tricot
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.13, 0.045, 10), GEAR_MAT.rib);
  roll.position.set(0, -0.012, 0.0); g.add(roll);
  for (const y of [0.235, 0.255]) box(0.2, 0.006, 0.004, GEAR_MAT.rib, 0, y, 0.139);
  // fente des yeux (peau), yeux blancs, pupilles, sourcils en V
  box(0.2, 0.066, 0.012, GEAR_MAT.skin, 0, 0.176, 0.137);
  const eyes = new THREE.Group(); eyes.position.set(0, 0.176, 0.145); g.add(eyes);
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.028, 0.004), GEAR_MAT.white);
    w.position.set(sx * 0.047, -0.002, 0); eyes.add(w);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.02, 0.004), GEAR_MAT.dark);
    p.position.set(sx * 0.041, -0.003, 0.003); eyes.add(p);
    box(0.066, 0.018, 0.012, GEAR_MAT.dark, sx * 0.05, 0.206, 0.143, sx * 0.32);
  }
  // trou de la bouche, bouche pincée
  box(0.07, 0.03, 0.01, GEAR_MAT.skin, 0, 0.062, 0.137);
  box(0.046, 0.007, 0.004, GEAR_MAT.mouth, 0, 0.06, 0.143, -0.06);
  head.add(g);
  // contour BD autour de la cagoule seulement (les petits détails restent nets)
  if (CHAR_STYLE === 'toon') {
    addONormal(hood.geometry);
    const o = hood.clone(); o.material = OUTLINE; hood.add(o); o.position.set(0, 0, 0);
    addONormal(roll.geometry);
    const o2 = roll.clone(); o2.material = OUTLINE_THIN; roll.add(o2); o2.position.set(0, 0, 0);
  }
  return { g, eyes };
}
// clignement des yeux
function blink(ch, dt) {
  if (!ch.gear) return;
  ch.blinkT -= dt;
  if (ch.blinkT < 0) ch.blinkT = 2 + Math.random() * 4;
  ch.gear.eyes.scale.y = ch.blinkT < 0.12 ? 0.15 : 1;
}
// main gauche posée sur le garde-main du fusil (IK à deux os, après l'animation)
const _ik = { s: new V3(), e: new V3(), h: new V3(), a: new V3(), b: new V3(), n: new V3(), t: new V3() };
function twoBoneIK(upper, fore, hand, target) {
  const { s, e, h, a, b, n } = _ik;
  upper.getWorldPosition(s); fore.getWorldPosition(e); hand.getWorldPosition(h);
  const l1 = s.distanceTo(e), l2 = e.distanceTo(h);
  const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, s.distanceTo(target)));
  a.subVectors(s, e); b.subVectors(h, e);
  const cur = a.angleTo(b), want = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2))));
  n.crossVectors(a, b);
  if (n.lengthSq() > 1e-10) rotateBoneWorld(fore, n.normalize(), want - cur);
  hand.getWorldPosition(h);
  a.subVectors(h, s); b.subVectors(target, s);
  const ang = a.angleTo(b);
  n.crossVectors(a, b);
  if (n.lengthSq() > 1e-10) rotateBoneWorld(upper, n.normalize(), ang);
}
const MUZZLE_LOCAL = new V3(0, 0.075, 0.56), GRIP2_LOCAL = new V3(-0.01, -0.03, 0.31);
const _wp = { q: new THREE.Quaternion(), q2: new THREE.Quaternion(), m: new THREE.Matrix4(), dir: new V3(), up: new V3(), lat: new V3(), sh: new V3(), x: new V3() };
// ch.aiming : crosse à l'épaule, canon dans l'axe du buste (sinon : arme basse de l'animation)
function weaponPose(ch, dt) {
  if (!ch.weapon) return;
  const r = ch.recoil;
  ch.recoil = Math.max(0, r - dt * 9);
  if (ch.twoHand && ch.aiming && ch.arm.uR) {
    const { q, q2, m, dir, up, lat, sh, x } = _wp;
    ch.bones.chest.getWorldQuaternion(q);
    dir.set(0, 0, 1).applyQuaternion(q); up.set(0, 1, 0).applyQuaternion(q); lat.set(1, 0, 0).applyQuaternion(q);
    // recul : le canon remonte et l'arme recule contre l'épaule
    dir.addScaledVector(up, r * 0.22).normalize();
    ch.arm.uR.getWorldPosition(sh);
    sh.addScaledVector(lat, 0.075).addScaledVector(up, -0.035).addScaledVector(dir, 0.03 - r * 0.04);
    _ik.t.copy(sh).addScaledVector(dir, 0.25).addScaledVector(up, -0.08);
    twoBoneIK(ch.arm.uR, ch.arm.fR, ch.arm.hR, _ik.t);
    x.crossVectors(up, dir).normalize(); up.crossVectors(dir, x);
    m.makeBasis(x, up, dir);
    q.setFromRotationMatrix(m);
    ch.weapon.parent.getWorldQuaternion(q2);
    ch.weapon.quaternion.copy(q2.invert().multiply(q));
    ch.weapon.updateMatrixWorld(true);
  } else if (ch.weapon.userData.q0) {
    ch.weapon.quaternion.copy(ch.weapon.userData.q0);
    if (r > 0) { ch.wrap.getWorldQuaternion(_wq); _rax.set(1, 0, 0).applyQuaternion(_wq); rotateBoneWorld(ch.arm.uR, _rax, r * 0.22); }
  }
  if (ch.twoHand && ch.arm.uL && ch.current && ch.current !== ch.actions.HandsUp) {
    ch.weapon.updateWorldMatrix(true, false);
    twoBoneIK(ch.arm.uL, ch.arm.fL, ch.arm.hL, ch.weapon.localToWorld(_ik.t.copy(GRIP2_LOCAL)));
  }
}
function muzzleOf(ch, pos, dir) {
  ch.weapon.updateWorldMatrix(true, false);
  ch.weapon.localToWorld(pos.copy(MUZZLE_LOCAL));
  dir.set(0, 0, 1).transformDirection(ch.weapon.matrixWorld);
}
// ---- regard : après l'animation, le buste, le cou et la tête se tournent vers une cible
const _bq1 = new THREE.Quaternion(), _bq2 = new THREE.Quaternion(), _bq3 = new THREE.Quaternion(), _wq = new THREE.Quaternion();
const _UP = new V3(0, 1, 0), _rax = new V3(), _hp = new V3(), _ldir = new V3();
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
// l'AnimationMixer ne réécrit un os que si la valeur de l'animation change : on remet donc
// nous-mêmes, avant chaque mise à jour, les os qu'on a tournés après coup (regard, IK, recul)
const touchedBones = [];
function restoreTouchedBones() {
  for (const b of touchedBones) { b.quaternion.copy(b.userData.saved); b.userData.saved = null; }
  touchedBones.length = 0;
}
function rotateBoneWorld(bone, axis, angle) {
  if (!bone || Math.abs(angle) < 1e-4) return;
  if (!bone.userData.saved) { bone.userData.saved = bone.quaternion.clone(); touchedBones.push(bone); }
  bone.parent.getWorldQuaternion(_bq1);
  _bq3.copy(_bq1).multiply(bone.quaternion);          // orientation monde de l'os
  _bq2.setFromAxisAngle(axis, angle);
  _bq3.premultiply(_bq2);                              // rotation appliquée en monde
  bone.quaternion.copy(_bq1.invert().multiply(_bq3));  // retour en local
  bone.updateMatrixWorld(true);
}
function lookAtTarget(ch, target, dt, weight = 1) {
  if (!ch.bones.head) return;
  ch.glanceT -= dt;
  if (ch.glanceT <= 0) { ch.glance = Math.random() < 0.45 ? 0 : (Math.random() * 2 - 1) * 0.9; ch.glanceT = 1.5 + Math.random() * 3; }
  ch.obj.updateMatrixWorld(true);
  ch.wrap.getWorldQuaternion(_wq);
  let yaw = ch.glance, pitch = 0;
  if (target) {
    ch.bones.head.getWorldPosition(_hp);
    _ldir.copy(target).sub(_hp).applyQuaternion(_wq.invert());
    yaw = Math.atan2(-_ldir.x, -_ldir.z);
    pitch = Math.atan2(_ldir.y, Math.hypot(_ldir.x, _ldir.z));
    ch.wrap.getWorldQuaternion(_wq);
  }
  // au-delà de ~50°, c'est le corps qui doit tourner, pas le cou
  if (Math.abs(yaw) > 1.6) yaw = 0;
  yaw = Math.max(-0.85, Math.min(0.85, yaw)) * weight;
  pitch = Math.max(-0.45, Math.min(0.35, pitch)) * weight;
  const k = Math.min(1, dt * 7);
  ch.ly += (yaw - ch.ly) * k; ch.lp += (pitch - ch.lp) * k;
  _rax.set(1, 0, 0).applyQuaternion(_wq);              // axe droite du personnage
  rotateBoneWorld(ch.bones.chest, _rax, ch.lp * 0.3);
  rotateBoneWorld(ch.bones.head, _rax, ch.lp * 0.7);
  rotateBoneWorld(ch.bones.chest, _UP, ch.ly * 0.2);
  rotateBoneWorld(ch.bones.neck, _UP, ch.ly * 0.35);
  rotateBoneWorld(ch.bones.head, _UP, ch.ly * 0.45);
}
// déplacement visuel : position et cap lissés, vitesse mesurée (pour caler la marche)
function smoothMove(ch, x, z, yaw, dt) {
  if (ch.vyaw === null) { ch.vyaw = yaw; ch.lastX = x; ch.lastZ = z; ch.vspeed = 0; }
  const dy = angDiff(yaw, ch.vyaw);
  ch.vyaw += dy * Math.min(1, dt * 10);
  ch.turnRate = Math.abs(dy) * 10;
  if (dt > 0) ch.vspeed += (Math.hypot(x - ch.lastX, z - ch.lastZ) / dt - ch.vspeed) * Math.min(1, dt * 8);
  ch.lastX = x; ch.lastZ = z;
}
// marche calée sur la vitesse réelle (pas de patinage), petit piétinement quand il pivote sur place
const RUN_OF = { Walk: 'Run', AimWalk: 'AimRun', ReadyWalk: 'ReadyRun' };
const SPEED_OF = { Walk: GAIT_SPEED.Walk, Run: GAIT_SPEED.Run, AimWalk: GAIT_SPEED.WalkArmed, ReadyWalk: GAIT_SPEED.WalkArmed, AimRun: GAIT_SPEED.RunArmed, ReadyRun: GAIT_SPEED.RunArmed };
function locomotion(ch, walk = 'Walk') {
  if (ch.vspeed > 0.15) {
    // au-delà de ~2,1 m/s on court ; la cadence suit la vitesse réelle
    const name = ch.vspeed > (ch.running ? 1.9 : 2.2) && ch.actions[RUN_OF[walk]] ? RUN_OF[walk] : walk;
    ch.running = name !== walk;
    ch.play(name, 0.22, Math.max(0.55, Math.min(1.6, ch.vspeed / (SPEED_OF[name] || 1.3))));
    return true;
  }
  ch.running = false;
  if (ch.turnRate > 1.4) { ch.play(walk, 0.25, 0.65); return true; }       // petits pas en pivotant
  return false;
}
// un bruit de pas tous les ~0,75 m parcourus
function footstep(ch, x, z, dt, gain) {
  if (!playing()) return;
  ch.stepAcc = (ch.stepAcc || 0) + ch.vspeed * dt;
  if (ch.stepAcc > 0.75) { ch.stepAcc = 0; sfx.step(new V3(x, 0.1, z), gain); }
}
let renderAlpha = 1;
let myStepAcc = 0;
const _myLast = new V3(), _myNow = new V3();
const _tgt = new V3(), _mzP = new V3(), _mzD = new V3();

// couleurs des personnages, pour les morceaux quand ils explosent
const PALETTE = {
  mechant: [0xc9615a, 0xc9615a, 0x3a3f48, 0x5b606a, 0xe8b48e, 0x6a4a35, 0x4a4e55],
  heros: [0x4f5560, 0x7fc4b8, 0x5b606a, 0xe8b48e, 0x5a3a28],
};

// ---------------------------------------------------------------- ennemis & otage
// bulles d'état façon BD au-dessus des ennemis : ? (doute), ! (alerte), étoiles (aveuglé)
const STATUS_TEX = Object.fromEntries([['?', '#ffd84d'], ['!', '#ff3355'], ['*', '#ffffff']].map(([k, col]) => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.beginPath(); g.arc(64, 58, 44, 0, Math.PI * 2); g.moveTo(50, 96); g.lineTo(64, 122); g.lineTo(78, 96);
  g.fillStyle = '#10131a'; g.fill(); g.lineWidth = 7; g.strokeStyle = col; g.stroke();
  g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (k === '*') { g.font = 'bold 40px system-ui'; g.fillText('✶✶', 64, 60); }
  else { g.font = 'bold 70px system-ui'; g.fillText(k, 64, 62); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return [k, t];
}));
function enemyModel() {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const ch = makeCharacter('mechant');
  g.add(ch.wrap);
  // losange au-dessus de la tête : rouge = ennemi, blanc = aveuglé
  const eyes = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color: 0xff8090 }));
  eyes.position.set(0, 2.15, 0);
  const cone = new THREE.Mesh(new THREE.CircleGeometry(4, 20, Math.PI / 2 - Math.PI / 3, (Math.PI * 2) / 3),
    new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  cone.rotation.x = -Math.PI / 2; cone.position.y = 0.03;
  const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: STATUS_TEX['?'], transparent: true, depthWrite: false }));
  icon.position.set(0, 2.2, 0); icon.visible = false; icon.renderOrder = 8;
  g.add(eyes, cone, icon);
  levelGroup.add(g);
  const zone = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 32), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  zone.rotation.x = -Math.PI / 2;
  levelGroup.add(zone);
  return { g, eyes, cone, ch, zone, icon, iconKey: null, iconT: 0 };
}
function buildEnemies() {
  enemies = L.enemies.map((d) => {
    const e = { ...d, reinf: !!(d.reinf || d.wave), door0: d.door, door: null, ...enemyModel(), home: [d.x, d.z], alive: true, active: !(d.reinf || d.wave), target: null, seen: 0, cooldown: 0, stun: 0, react: L.react };
    if (d.path) {
      e.pts = d.path;
      e.len = d.path.reduce((s, p, i) => { const q = d.path[(i + 1) % d.path.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
      e.phase = 0;
    } else if (!d.reinf && !d.wave) {
      e.baseYaw = Math.atan2(-(d.face[0] - d.x), -(d.face[1] - d.z));
    }
    return e;
  });
}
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
// otages : jusqu'à deux par niveau ; leur place peut changer d'une partie à l'autre (tirée avec la graine de la partie)
function makeHostage(idx) {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const label = makeLabel('OTAGE', '#facc15');
  label.position.y = 2.2; label.material.depthTest = true;
  g.add(label);
  scene.add(g);
  return { idx, isHostage: true, g, alive: true, pos: new V3(), head: new V3(), ch: null, freed: false, leader: null, trail: [], moving: false, safe: false, px: 0, pz: 0, yaw: 0, guard: null };
}
const hostages = [makeHostage(0), makeHostage(1)];
const hostage = hostages[0];
let nHost = 1, firstFreeTick = null;
const HS = () => hostages.slice(0, nHost);           // otages du niveau
charsLoading.then(() => { for (const h of hostages) { h.ch = makeCharacter('otage'); h.g.add(h.ch.wrap); } });
// place des otages (et de leurs gardes) : fixe, ou tirée parmi les cachettes du niveau
function placeHostages(seed) {
  let spots;
  if (L.spots) {
    const r = mulberry32((seed >>> 0) * 13 + 7), pool = L.spots.slice();
    spots = [];
    for (let k = 0; k < nHost; k++) spots.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  } else spots = [[L.hostage[0], L.hostage[1], null, null]];
  const guards = enemies.filter((e) => e.guard);
  HS().forEach((h, k) => {
    const [hx, hz, gx, gz] = spots[k];
    h.pos.set(hx, Y(hx, hz), hz); h.g.position.copy(h.pos);
    const g = guards[k] || null;
    h.guard = g;
    if (g) {
      g.guardOf = h;
      if (gx !== null && gx !== undefined) { g.home = [gx, gz]; g.x = gx; g.z = gz; g.baseYaw = Math.atan2(-(hx - gx), -(hz - gz)); }
      h.yaw = Math.atan2(-(g.home[0] - hx), -(g.home[1] - hz)) + Math.PI;   // dos au garde
    } else h.yaw = Math.PI * 0.8;
  });
}
// bouton « libérer » qui apparaît devant l'otage quand on s'approche
const freeBtn = (() => {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.1, 28), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.07, 28), new THREE.MeshBasicMaterial({ color: 0x16a34a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false }));
  const label = makeLabel('LIBÉRER', '#4ade80');
  label.scale.multiplyScalar(0.28); label.position.y = 0.16; label.material.depthTest = false;
  g.add(disc, ring, label);
  g.renderOrder = 12; ring.renderOrder = 12; disc.renderOrder = 12;
  g.visible = false;
  scene.add(g);
  return g;
})();
function updateFreeButton(t) {
  const nh = nearHostage();
  const show = state === 'running' && liveActor && liveActor.alive && nh;
  freeBtn.visible = !!show;
  if (!show) return;
  const h = camera.getWorldPosition(_tmp);
  const dx = h.x - nh.pos.x, dz = h.z - nh.pos.z, d = Math.hypot(dx, dz) || 1;
  freeBtn.position.set(nh.pos.x + (dx / d) * 0.45, 1.15, nh.pos.z + (dz / d) * 0.45);
  freeBtn.lookAt(h.x, 1.15, h.z);
  freeBtn.scale.setScalar(1 + Math.sin(t * 6) * 0.08);
}

// ---------------------------------------------------------------- fantômes
const TRAIL_LEN = 600;
const ghostVisuals = AGENTS.map((a) => {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 24), new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  const label = makeLabel(a.name, a.css);
  const pos = new Float32Array(TRAIL_LEN * 3);
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  tg.setDrawRange(0, 0);
  const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: a.color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }));
  trail.frustumCulled = false;
  const group = new THREE.Group();
  group.add(ring, label, trail);
  group.visible = false;
  scene.add(group);
  return { group, ring, label, trail, pos, n: 0, ch: null, last: new V3(), moveT: 0 };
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
const _ge = new THREE.Euler(0, 0, 0, 'YXZ');
function updateGhostVisual(a, dt) {
  const v = ghostVisuals[a.i];
  v.group.visible = true;
  if (!v.ch && charsReady) { v.ch = makeCharacter('heros'); v.group.add(v.ch.wrap); }
  if (v.ch) {
    _ge.setFromQuaternion(a.hq, 'YXZ');
    const px = a.ppx ?? a.head.x, pz = a.ppz ?? a.head.z;
    const x = px + (a.head.x - px) * renderAlpha, z = pz + (a.head.z - pz) * renderAlpha;
    smoothMove(v.ch, x, z, _ge.y, dt);
    v.ch.wrap.position.set(x, (a.alive ? 0 : 0.15) + Y(x, z), z);
    v.ch.wrap.rotation.set(a.alive ? 0 : -Math.PI / 2, v.ch.vyaw, 0, 'YXZ');
    v.vx = x; v.vz = z;
    if (a.alive) footstep(v.ch, x, z, dt, 0.45);
    if (!a.alive) v.ch.play('Idle');
    else if (!locomotion(v.ch, a.target || a.shotT > 0 ? 'AimWalk' : 'Walk')) v.ch.play(a.target || a.shotT > 0 ? 'Aim' : 'Idle');
  }
  const vx = v.vx ?? a.head.x, vz = v.vz ?? a.head.z;
  v.ring.position.set(vx, 0.03, vz);
  v.ring.visible = a.alive;
  v.label.position.set(vx, 2.3, vz);
  if (a.alive && (state === 'running' || state === 'replay')) pushTrail(v, a.head.x, a.head.z);
  setLabel(v.label, !a.alive ? `✕ ${AGENTS[a.i].name}` : a.waiting ? `⏸ ${AGENTS[a.i].name}` : AGENTS[a.i].name);
}

// ---------------------------------------------------------------- audio (synthétisé)
let actx = null;
function ensureAudio() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  initAudioGraph();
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
// ---- vrais sons : échantillons décodés une fois, joués en 3D (HRTF) avec un peu d'écho de pièce
const SOUND_FILES = {
  pistol: [snd_pistolet], rifle: [snd_ak47], explode: [snd_explode1, snd_explode2, snd_explode3],
  hit: [snd_hit1, snd_hit2], ric: [snd_ric1, snd_ric2, snd_ric3, snd_ric4, snd_ric5], metal: [snd_metal1],
  wood: [snd_wood1, snd_wood2], step: [snd_step_dirt1, snd_step_dirt2], clipin: [snd_w_clipin], empty: [snd_w_empty], die: [snd_die1],
};
const BUF = {};
let master = null, wetBus = null, soundsLoading = null;
function impulse(seconds, decay) {
  const n = Math.floor(actx.sampleRate * seconds), b = actx.createBuffer(2, n, actx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
  return b;
}
function initAudioGraph() {
  if (master) return;
  master = actx.createGain(); master.gain.value = 0.9;
  const comp = actx.createDynamicsCompressor();         // évite la saturation quand tout tire en même temps
  master.connect(comp).connect(actx.destination);
  const conv = actx.createConvolver(); conv.buffer = impulse(0.9, 3.2);
  wetBus = actx.createGain(); wetBus.gain.value = 0.35;
  wetBus.connect(conv).connect(master);
  soundsLoading = Promise.all(Object.entries(SOUND_FILES).map(async ([k, urls]) => {
    BUF[k] = await Promise.all(urls.map((u) => fetch(u).then((r) => r.arrayBuffer()).then((b) => actx.decodeAudioData(b))));
  })).catch((e) => console.warn('sons', e));
}
const _sp = new V3();
// joue un son ; pos = position dans le monde (sinon il est « dans la tête ») ; renvoie false si pas encore chargé
function play(name, { pos = null, gain = 1, rate = 1, vary = 0.07, wet = 0.25, delay = 0 } = {}) {
  if (!actx || !master) return false;
  const list = BUF[name];
  if (!list || !list.length) return false;
  const src = actx.createBufferSource();
  src.buffer = list[(Math.random() * list.length) | 0];
  src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
  const g = actx.createGain(); g.gain.value = gain;
  src.connect(g);
  let out = g;
  if (pos) {
    const p = actx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.2; p.maxDistance = 50; p.rolloffFactor = 1.1;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
    g.connect(p); out = p;
  }
  out.connect(master);
  if (wet > 0) { const w = actx.createGain(); w.gain.value = wet; out.connect(w).connect(wetBus); }
  src.start(actx.currentTime + delay);
  return true;
}
// l'auditeur suit votre tête (casque ou caméra)
const _lf = new V3(), _lu = new V3(), _lq2 = new THREE.Quaternion();
function updateListener() {
  if (!actx || !master) return;
  const Lr = actx.listener;
  camera.getWorldPosition(_sp); camera.getWorldQuaternion(_lq2);
  _lf.set(0, 0, -1).applyQuaternion(_lq2); _lu.set(0, 1, 0).applyQuaternion(_lq2);
  if (Lr.positionX) {
    Lr.positionX.value = _sp.x; Lr.positionY.value = _sp.y; Lr.positionZ.value = _sp.z;
    Lr.forwardX.value = _lf.x; Lr.forwardY.value = _lf.y; Lr.forwardZ.value = _lf.z;
    Lr.upX.value = _lu.x; Lr.upY.value = _lu.y; Lr.upZ.value = _lu.z;
  } else { Lr.setPosition(_sp.x, _sp.y, _sp.z); Lr.setOrientation(_lf.x, _lf.y, _lf.z, _lu.x, _lu.y, _lu.z); }
}
const sfx = {
  shot: (pos, live) => play('pistol', { pos, gain: live ? 0.55 : 0.45, rate: 1.05 }) || noise(2400, 0.6, 0.16),
  silentShot: (pos, live) => { play('pistol', { pos, gain: live ? 0.07 : 0.05, rate: 2.4, wet: 0 }); play('empty', { pos, gain: 0.5, rate: 0.7, wet: 0 }) || noise(3500, 0.25, 0.05, 'highpass'); },
  clip: () => play('clipin', { gain: 0.6, rate: 1.3, wet: 0 }) || beep(1400, 0.04, 0.1),
  enemyShot: (pos) => play('rifle', { pos, gain: 0.55, rate: 1.1 }) || noise(900, 0.7, 0.22),
  door: (pos) => play('wood', { pos, gain: 0.6, rate: 0.6 }) || noise(220, 0.8, 0.35),
  alert: () => { beep(880); setTimeout(() => beep(660), 130); },
  go: () => { beep(1320, 0.08); setTimeout(() => beep(1760, 0.12), 90); },
  hold: () => beep(440, 0.1),
  empty: () => play('empty', { gain: 0.6, wet: 0 }) || beep(2200, 0.03, 0.1),
  reload: () => (play('empty', { gain: 0.35, rate: 0.8, wet: 0 }) && play('clipin', { gain: 0.8, wet: 0, delay: 0.85 })) || (noise(3000, 0.3, 0.05, 'highpass'), setTimeout(() => noise(2500, 0.4, 0.06, 'highpass'), 900)),
  step: (pos, gain = 0.4) => play('step', { pos, gain, vary: 0.12, wet: 0.1 }),
  bodyHit: (pos) => play('hit', { pos, gain: 0.7 }),
  die: (pos) => Math.random() < 0.35 && play('die', { pos, gain: 0.5, rate: 1 + Math.random() * 0.3 }),
  bang: () => { noise(5000, 1.0, 0.5, 'highpass'); beep(3800, 0.9, 0.05, 'sine'); },
  reinf: () => { beep(520, 0.15, 0.2); setTimeout(() => beep(520, 0.15, 0.2), 200); setTimeout(() => beep(520, 0.15, 0.2), 400); },
  fail: () => beep(220, 0.4, 0.2),
  ping: (pos) => { if (play('ric', { pos, gain: 0.45, vary: 0.1 })) return; if (!actx) return; const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(rnd(2200, 3400), actx.currentTime); o.frequency.exponentialRampToValueAtTime(rnd(600, 900), actx.currentTime + 0.18); g.gain.setValueAtTime(0.08, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.2); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.2); },
  boom: (v = 1, pos = null) => play('explode', { pos, gain: 0.8 * v, rate: v < 1 ? 1.25 : 0.95, wet: 0.45 }) || (noise(160, 1.2 * v, 0.7), noise(900, 0.5 * v, 0.25), beep(60, 0.5, 0.3 * v, 'sine')),
  crash: (pos) => play('wood', { pos, gain: 0.9, rate: 0.75 }) || (noise(1400, 0.8, 0.3), noise(300, 0.6, 0.25)),
  thwack: (pos) => play('wood', { pos, gain: 0.7 }) || (noise(700, 0.7, 0.12), beep(140, 0.12, 0.2, 'triangle')),
  metal: (pos) => play('metal', { pos, gain: 0.6 }),
  glass: (pos) => { play('ric', { pos, gain: 0.5, rate: 2.2 }); play('metal', { pos, gain: 0.35, rate: 1.9 }) || noise(6000, 0.4, 0.2, 'highpass'); },
  whoosh: () => noise(1800, 0.25, 0.25, 'bandpass'),
  hurt: () => { if (!play('hit', { gain: 0.9, rate: 0.85, wet: 0 })) noise(400, 0.6, 0.15); beep(160, 0.2, 0.15, 'sawtooth'); },
  win: () => { beep(988, 0.1); setTimeout(() => beep(1319, 0.1), 110); setTimeout(() => beep(1976, 0.25), 220); },
};

// ---------------------------------------------------------------- effets (purement visuels : hasard libre)
const fx = [];
// f.update(f, k, dt) avec k qui va de 1 (début) à 0 (fin)
function addFx(obj, T, update) { scene.add(obj); fx.push({ obj, t: T, T, update }); }
function fadeAll(obj, op) { obj.traverse((o) => { if (o.material) o.material.opacity = op; }); }
function tracer(a, b, color) {
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending }));
  addFx(line, 0.12, (f, k) => fadeAll(f.obj, k));
}
function flashBurst(p) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.position.copy(p);
  addFx(s, 0.5, (f, k) => { f.obj.material.opacity = k * 0.8; f.obj.scale.setScalar(0.2 + (1 - k) * FLASH_RADIUS * 0.6); });
  starBurst(p, 0xffffff, 26, 2.2, 0.45);
  PFX.flashSmoke(p);
}
const rnd = (a, b) => a + Math.random() * (b - a);
function randDir(around = null, spread = 1) {
  const d = new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
  if (around) d.multiplyScalar(spread).add(around).normalize();
  return d;
}
// étoile de traits qui jaillit (étincelles, éclair de bouche)
function starBurst(p, color, n = 10, len = 0.35, T = 0.25, normal = null) {
  const pts = [];
  for (let i = 0; i < n; i++) { const d = randDir(normal, 0.9); pts.push(new V3(), d.multiplyScalar(len * rnd(0.4, 1))); }
  const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending }));
  l.position.copy(p);
  addFx(l, T, (f, k) => { f.obj.scale.setScalar(0.3 + (1 - k) * 1.2); f.obj.material.opacity = k; });
}
// anneau qui s'étend
function ringPop(p, color, r = 0.3, T = 0.3, normal = null) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.copy(p);
  if (normal) m.lookAt(_tmp.copy(p).add(normal)); else m.lookAt(camera.getWorldPosition(new V3()));
  addFx(m, T, (f, k) => { f.obj.scale.setScalar(0.05 + (1 - k) * r); f.obj.material.opacity = k; });
}
// impact resté sur le mur (s'efface doucement)
function wallMark(p, normal) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.025, 0.06, 6), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  m.position.copy(p).addScaledVector(normal, 0.012);
  m.lookAt(_tmp.copy(m.position).add(normal));
  m.rotation.z = rnd(0, 6);
  addFx(m, 5, (f, k) => { f.obj.material.opacity = Math.min(0.9, k * 3); });
}
// éclair de bouche en étoile (sprite additif, une ou deux images)
const STAR_TEX = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,235,1)'); gr.addColorStop(0.25, 'rgba(255,220,120,0.95)'); gr.addColorStop(0.6, 'rgba(255,120,30,0.5)'); gr.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = gr;
  g.beginPath();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = i % 2 ? 18 : (i % 4 ? 46 : 63); g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
  g.closePath(); g.fill();
  return new THREE.CanvasTexture(c);
})();
function muzzleStar(p, size = 0.35, enemy = false) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: STAR_TEX, color: enemy ? 0xffb090 : 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sp.position.copy(p); sp.material.rotation = rnd(0, 6.28);
  sp.scale.setScalar(size * rnd(0.8, 1.25));
  addFx(sp, 0.06, (f, k) => { f.obj.material.opacity = k; });
}
// trace noire au sol après une explosion
function scorch(x, z) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1.1, 10), new THREE.MeshBasicMaterial({ color: 0x14100e, transparent: true, opacity: 0.7, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = rnd(0, 6); m.position.set(x, 0.015, z);
  addFx(m, 20, (f, k) => { f.obj.material.opacity = Math.min(0.7, k * 3); });
}
// éclats vectoriels qui volent et retombent
function shards(p, color, n = 8, speed = 3, T = 0.9) {
  for (let i = 0; i < n; i++) {
    const m = holo(new THREE.TetrahedronGeometry(rnd(0.04, 0.09)), color, 0.4);
    m.position.copy(p);
    const v = randDir().multiplyScalar(speed * rnd(0.5, 1)); v.y = Math.abs(v.y) + 1.2;
    const spin = new V3(rnd(-12, 12), rnd(-12, 12), rnd(-12, 12));
    addFx(m, T, (f, k, dt) => {
      v.y -= 9.8 * dt;
      f.obj.position.addScaledVector(v, dt);
      if (f.obj.position.y < 0.03) { f.obj.position.y = 0.03; v.y = Math.abs(v.y) * 0.35; v.x *= 0.7; v.z *= 0.7; }
      f.obj.rotation.x += spin.x * dt; f.obj.rotation.y += spin.y * dt; f.obj.rotation.z += spin.z * dt;
      fadeAll(f.obj, Math.min(1, k * 2) * 0.9);
    });
  }
}
// un personnage qui explose en morceaux low poly de ses couleurs
function explodeBody(base, colors, dir = null, n = 80) { PFX.body(base, colors, dir, n); }
// boule de feu vectorielle (sphère à facettes qui gonfle et s'éteint)
function fireball(p, r, color = 0xff7a30) {
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, wireframe: true, blending: THREE.AdditiveBlending }));
  const g = new THREE.Group(); g.add(core, shell); g.position.copy(p);
  addFx(g, 0.55, (f, k) => {
    const t = 1 - k;
    core.scale.setScalar(r * (0.3 + t * 0.8)); shell.scale.setScalar(r * (0.4 + t * 1.3));
    shell.rotation.y += 0.08; shell.rotation.x += 0.05;
    core.material.opacity = k * k; shell.material.opacity = k * 0.9;
  });
}
// onomatopée de BD
const POPS = ['PAF !', 'BIM !', 'POW !', 'BAM !', 'ZAP !', 'BOUM !', 'TCHAK !'];
function comicPop(p, color = '#ffe14d', word = null) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.translate(128, 64); g.rotate(rnd(-0.25, 0.25));
  // bulle étoilée
  g.beginPath();
  for (let i = 0; i < 20; i++) { const r = i % 2 ? 44 : 62, a = (i / 20) * Math.PI * 2; g.lineTo(Math.cos(a) * r * 1.8, Math.sin(a) * r * 0.9); }
  g.closePath(); g.fillStyle = 'rgba(255,60,90,0.9)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke();
  g.font = 'bold 50px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = word || POPS[(Math.random() * POPS.length) | 0];
  g.lineWidth = 8; g.strokeStyle = '#1a0610'; g.strokeText(w, 0, 3);
  g.fillStyle = color; g.fillText(w, 0, 3);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
  sp.position.copy(p).add(new V3(0, 0.4, 0));
  sp.renderOrder = 20;
  addFx(sp, 0.7, (f, k) => {
    const t = 1 - k, sc = t < 0.15 ? t / 0.15 * 1.2 : 1.2 - (t - 0.15) * 0.3;
    f.obj.scale.set(0.9 * sc, 0.45 * sc, 1);
    f.obj.position.y += 0.004;
    f.obj.material.opacity = Math.min(1, k * 3);
  });
}
// voile rouge quand vous êtes touché
const hurtVeil = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff1030, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false }));
hurtVeil.renderOrder = 30;
camera.add(hurtVeil);
let hurtT = 0;
let blinkClock = 0;
function updateLevelVisuals(dt) {
  blinkClock += dt;
  const planView = state === 'plan';
  for (const m of mines) { m.g.visible = m.alive && !planView; m.led.visible = ((blinkClock + m.i * 0.37) % 1.6) < 0.08; }
  for (const d of doors) if (d.lockLed) d.lockLed.visible = d.locked && (blinkClock % 1.2) < 0.9;
  updateFreeButton(blinkClock);
  if (exitZone) { const k = 0.5 + 0.5 * Math.sin(blinkClock * 3); exitZone.ring.material.opacity = 0.55 + 0.4 * k; exitZone.col.material.opacity = (firstFreeTick !== null ? 0.12 : 0.05) + 0.05 * k; }
}
function updateFx(dt) {
  updateLevelVisuals(dt);
  updateAlarm(dt);
  if (state === 'running' || state === 'replay') PFX.ambient(dt);
  PFX.update(dt);
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.t -= dt;
    const k = Math.max(0, f.t / f.T);
    f.update(f, k, dt);
    if (f.t <= 0) {
      scene.remove(f.obj);
      f.obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); });
      fx.splice(i, 1);
    }
  }
  hurtT = Math.max(0, hurtT - dt);
  hurtVeil.visible = renderer.xr.isPresenting;
  hurtVeil.material.opacity = hurtT * 0.7;
  document.getElementById('hurt').style.opacity = hurtT * 1.6;
}
function clearFx() { for (const f of fx) scene.remove(f.obj); fx.length = 0; PFX.clear(); }

// ---------------------------------------------------------------- géométrie de jeu
const raycaster = new THREE.Raycaster();
function blockers() { return wallMeshes.concat(props.filter((p) => p.alive).map((p) => p.mesh), doors.filter((d) => !d.blown).map((d) => (d.open ? d.openMesh : d.mesh))); }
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
  const b = Y(e.x, e.z);
  let t = raySphere(o, d, e.x, 1.72 + b, e.z, 0.15);
  for (const y of [0.45, 0.9, 1.3]) t = Math.min(t, raySphere(o, d, e.x, y + b, e.z, 0.25));
  return t;
}
function rayHostage(o, d, h) {
  const p = h.pos, b = Y(p.x, p.z);
  return Math.min(raySphere(o, d, p.x, 1.72 + b, p.z, 0.14), raySphere(o, d, p.x, 1.3 + b, p.z, 0.23), raySphere(o, d, p.x, 0.9 + b, p.z, 0.23), raySphere(o, d, p.x, 0.45 + b, p.z, 0.2));
}
const _tmp = new V3(), _dir = new V3();
function hasLOS(from, to) {
  _dir.subVectors(to, from);
  const dist = _dir.length();
  _dir.divideScalar(dist);
  return wallDist(from, _dir, dist) >= dist - 0.05;
}
function solidBoxes() { return wallBoxes.concat(props.filter((p) => p.alive).map((p) => p.box), doors.filter((d) => !d.blown).map((d) => (d.open ? d.openBox : d.box))); }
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

// ---------------------------------------------------------------- plan (maquette)
// Pour chaque agent : une liste de points de passage { x, z, hold, flash, aim:[x,z]|null }.
// hold = attendre le GO à ce point ; flash = lancer la grenade vers aim à ce point (après le GO).
let plans = [];
let selected = 0;                 // agent en cours d'édition
let planMsg = '', planMsgT = 0;
const clonePlans = () => plans.map((p) => p.map((w) => ({ ...w, aim: w.aim && [...w.aim] })));
const planPoints = (i, pl = plans) => [{ x: AGENTS[i].spawn[0], z: AGENTS[i].spawn[1] }, ...pl[i]];

// visuels du plan
const planGroup = new THREE.Group();
scene.add(planGroup);
function disposeGroup(g) {
  for (const o of [...g.children]) {
    g.remove(o);
    o.traverse((c) => { if (c.geometry) c.geometry.dispose(); if (c.material && c.material.map) c.material.map.dispose(); });
  }
}
function lineMesh(points, color, opacity) {
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  l.frustumCulled = false;
  return l;
}
// petite étiquette carrée (numéro d'étape, icône)
function makeTag(text, color) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(2,8,18,0.85)'; g.beginPath(); g.roundRect(4, 4, 120, 56, 14); g.fill();
  g.strokeStyle = color; g.lineWidth = 4; g.stroke();
  g.fillStyle = '#ffffff'; g.font = 'bold 38px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 64, 34);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  sp.scale.set(0.5, 0.25, 1);
  return sp;
}
let planBuiltXR = false;
function rebuildPlanVisuals() {
  disposeGroup(planGroup);
  const inPlan = state === 'plan';
  const lk = Math.max((L.bounds[1] - L.bounds[0]) / 16, (L.bounds[3] - L.bounds[2]) / 12);
  const TS = renderer.xr.isPresenting ? 0.38 : 2.6 * lk;  // taille des étiquettes (en VR, la maquette est vue de près : petites)
  planBuiltXR = renderer.xr.isPresenting;
  team().forEach((ag, i) => {
    const sel = inPlan && i === selected;
    const op = inPlan ? (sel ? 1 : 0.22) : 0.3;
    const pts = planPoints(i);
    planGroup.add(lineMesh(pts.map((p) => new V3(p.x, 0.07 + Y(p.x, p.z), p.z)), ag.color, op));
    pts.forEach((p, k) => {
      if (k === 0) {
        if (inPlan) {
          const t = makeTag(String(i + 1), ag.css);
          t.position.set(p.x, 0.6 + Y(p.x, p.z), p.z); t.scale.multiplyScalar(TS * (sel ? 1.3 : 0.9));
          t.material.opacity = sel ? 1 : 0.6;
          planGroup.add(t);
        }
        return;
      }
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.26, 20), new THREE.MeshBasicMaterial({ color: ag.color, transparent: true, opacity: op, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.08 + Y(p.x, p.z), p.z);
      planGroup.add(ring);
      if (p.aim && (sel || !inPlan)) {
        const a = new V3(p.aim[0], 0.09, p.aim[1]);
        planGroup.add(lineMesh([new V3(p.x, 0.09 + Y(p.x, p.z), p.z), a], p.flash ? 0xffffff : ag.color, op * 0.7));
        const tip = new THREE.Mesh(new THREE.CircleGeometry(p.flash ? 0.35 : 0.12, 14), new THREE.MeshBasicMaterial({ color: p.flash ? 0xffffff : ag.color, transparent: true, opacity: op * (p.flash ? 0.4 : 0.9), side: THREE.DoubleSide }));
        tip.rotation.x = -Math.PI / 2; tip.position.copy(a);
        planGroup.add(tip);
      }
      if (sel) {   // numéro d'étape (+ icône GO / flash) uniquement pour l'agent en cours d'édition
        const t = makeTag(`${k}${p.hold ? ' GO' : ''}${p.flash ? ' ✸' : ''}`, ag.css);
        t.position.set(p.x, 0.5 + Y(p.x, p.z), p.z); t.scale.multiplyScalar(TS);
        planGroup.add(t);
      }
    });
  });
  planGroup.visible = state !== 'intro';
  panelDirty = true;
}
// réticule de la maquette
const reticle = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.34, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
reticle.rotation.x = -Math.PI / 2;
reticle.visible = false;
scene.add(reticle);
const reticlePos = new V3();
let reticleValid = false;

function planSay(msg) { planMsg = msg; planMsgT = 2.5; }
function segmentClear(a, b) {
  // les murs (et meubles) bloquent le trajet ; les portes, non (elles s'ouvrent au passage)
  _dir.set(b.x - a.x, 0, b.z - a.z);
  const len = _dir.length();
  if (len < 0.05) return true;
  _dir.divideScalar(len);
  // test en plan (2D) contre les mêmes boîtes que les déplacements : marche aussi avec les étages
  const boxes = wallBoxes.concat(props.map((p) => p.box));
  for (const bx of boxes) {
    let t0 = 0, t1 = len;
    for (const [o, dd, lo, hi] of [[a.x, _dir.x, bx.minX, bx.maxX], [a.z, _dir.z, bx.minZ, bx.maxZ]]) {
      if (Math.abs(dd) < 1e-9) { if (o <= lo || o >= hi) { t0 = 1; t1 = 0; } continue; }
      let u0 = (lo - o) / dd, u1 = (hi - o) / dd;
      if (u0 > u1) [u0, u1] = [u1, u0];
      t0 = Math.max(t0, u0); t1 = Math.min(t1, u1);
    }
    if (t0 < t1) return false;
  }
  return true;
}
function planAdd(x, z) {
  if (selected > 2) return planSay('Choisissez un agent (1, 2 ou 3) pour tracer son chemin.');
  const pts = planPoints(selected), last = pts[pts.length - 1];
  if (Math.abs(x) > 12 || Math.abs(z) > 11) return planSay('Hors de la carte.');
  if (!segmentClear(last, { x, z })) return planSay('⚠ Passage bloqué : contournez par une porte.');
  plans[selected].push({ x, z, hold: false, flash: false, aim: null });
  rebuildPlanVisuals();
}
function planLastWp() {
  if (selected > 2) return null;
  const p = plans[selected];
  if (!p.length) { planSay('Ajoutez d’abord un point de passage.'); return null; }
  return p[p.length - 1];
}
function planAim(x, z) { const w = planLastWp(); if (w) { w.aim = [x, z]; rebuildPlanVisuals(); } }
function planToggleHold() { const w = planLastWp(); if (w) { w.hold = !w.hold; rebuildPlanVisuals(); } }
function planToggleFlash() {
  const w = planLastWp();
  if (!w) return;
  if (!w.flash && plans[selected].some((p) => p.flash)) return planSay('Une seule flash par agent.');
  if (!w.flash && !w.aim) return planSay('Visez d’abord l’endroit où lancer la flash.');
  w.flash = !w.flash; rebuildPlanVisuals();
}
function planUndo() { if (selected <= 2 && plans[selected].length) { plans[selected].pop(); rebuildPlanVisuals(); } }
function planClear() { if (selected <= 2) { plans[selected] = []; rebuildPlanVisuals(); planSay(`Plan de ${AGENTS[selected].name} effacé.`); } }
function planSelect(i) { selected = ((i % L.agents) + L.agents) % L.agents; rebuildPlanVisuals(); }

// ---------------------------------------------------------------- tableau de mission
// Trois cartes d'agent (ce que chacun fait, en clair), le choix de l'agent joué, et le bouton de lancement.
// Le même canvas sert dans le casque (panneau pointé au laser) et à l'ordinateur (cliqué à la souris).
let playAs = 0;                    // agent incarné pendant l'assaut (3 = observer)
let panelDirty = true, panelHover = null, panelRegions = [];
let roomNames = ['dehors'];
function placeName(x, z) {
  for (const d of doors) if (Math.hypot(x - d.x, z - d.z) < 2.2) return `la porte ${d.name}`;
  return roomNames[roomOf(x, z) + 1];
}
function aimName(a) {
  // la maquette ne montre ni les ennemis ni les otages : on ne nomme que les lieux
  return `vers ${placeName(a[0], a[1])}`;
}
function nearDoor(x, z) { return doors.find((d) => Math.hypot(x - d.x, z - d.z) < 2.4); }
function describePlan(i) {
  const lines = [], pts = planPoints(i);
  plans[i].forEach((w, k) => {
    const prev = pts[k], r = roomOf(w.x, w.z), pr = roomOf(prev.x, prev.z), d = nearDoor(w.x, w.z);
    let t;
    if (r < 0) t = d ? `Se poste devant la porte ${d.name}` : 'Se déplace dehors';
    else if (r !== pr) t = pr < 0 && d ? `Entre par la porte ${d.name}` : `Passe dans ${roomNames[r + 1]}`;
    else t = `Avance dans ${roomNames[r + 1]}`;
    lines.push(`${k + 1}. ${t}${w.aim && !w.flash ? ` — vise ${aimName(w.aim)}` : ''}`);
    if (w.hold) lines.push('    ⏸ attend votre GO');
    if (w.flash) lines.push(`    ✸ lance la flash dans ${roomNames[roomOf(w.aim[0], w.aim[1]) + 1]}`);
  });
  return lines;
}
const panelCanvas = document.createElement('canvas');
panelCanvas.width = 900; panelCanvas.height = 1330;
panelCanvas.id = 'panel';
document.body.appendChild(panelCanvas);
const panelTex = new THREE.CanvasTexture(panelCanvas);
const panelMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5 * 1330 / 900), new THREE.MeshBasicMaterial({ map: panelTex, transparent: true, depthTest: false }));
panelMesh.renderOrder = 12;
panelMesh.visible = false;
rig.add(panelMesh);
function drawPanel() {
  const g = panelCanvas.getContext('2d'), W = panelCanvas.width;
  panelRegions = [];
  const btn = (x, y, w, h, label, action, { fill = 'rgba(34,211,238,0.12)', stroke = '#22d3ee', color = '#d8f6ff', font = 'bold 28px system-ui', on = false } = {}) => {
    const hov = panelHover === action;
    g.fillStyle = on ? stroke : hov ? 'rgba(255,255,255,0.18)' : fill;
    g.beginPath(); g.roundRect(x, y, w, h, 14); g.fill();
    g.strokeStyle = stroke; g.lineWidth = hov ? 5 : 3; g.stroke();
    g.fillStyle = on ? '#02060e' : color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, x + w / 2, y + h / 2 + 1, w - 16);
    g.textAlign = 'left';
    panelRegions.push({ x, y, w, h, action });
  };
  g.clearRect(0, 0, W, panelCanvas.height);
  g.fillStyle = 'rgba(2,8,18,0.92)'; g.beginPath(); g.roundRect(0, 0, W, panelCanvas.height, 30); g.fill();
  g.strokeStyle = 'rgba(34,211,238,0.6)'; g.lineWidth = 4; g.stroke();
  if (panelPage === 'shop') {
    g.fillStyle = '#ffffff'; g.font = 'bold 44px system-ui'; g.textBaseline = 'alphabetic';
    g.fillText('BOUTIQUE', 36, 70);
    g.fillStyle = '#ffe14d'; g.font = 'bold 40px system-ui'; g.textAlign = 'right'; g.fillText(`${SAVE.money} €`, W - 36, 70); g.textAlign = 'left';
    g.fillStyle = '#8fb3c4'; g.font = '22px system-ui';
    g.fillText('Cassez les caissettes dorées et réussissez les missions pour gagner de l’argent.', 36, 106, W - 72);
    // onglets
    const tabs = [['armes', 'Armes'], ['peintures', 'Peintures'], ['couleurs', 'Couleurs'], ['equip', 'Équipt'], ['tenues', 'Tenues']], tw = (W - 48 - 40) / 5;
    tabs.forEach(([id, lab], i) => btn(24 + i * (tw + 10), 122, tw, 50, lab, `tab:${id}`, { on: shopTab === id, font: 'bold 24px system-ui' }));
    let y = 190;
    const row = (label, desc, state, action, price, swatch) => {
      g.fillStyle = state === 'on' ? 'rgba(74,222,128,0.10)' : 'rgba(255,255,255,0.03)';
      g.beginPath(); g.roundRect(24, y, W - 48, 60, 12); g.fill();
      let tx = 40;
      if (swatch) {
        swatch.forEach((c, k) => { g.fillStyle = '#' + c.toString(16).padStart(6, '0'); g.beginPath(); g.roundRect(40 + k * 22, y + 14, 30, 32, 8); g.fill(); });
        g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 2; g.stroke();
        tx = 40 + swatch.length * 22 + 26;
      }
      g.fillStyle = '#e6f7ff'; g.font = 'bold 25px system-ui'; g.fillText(label, tx, y + 27, 470 - tx + 40);
      g.fillStyle = '#8fb3c4'; g.font = '19px system-ui'; g.fillText(desc, tx, y + 50, 470 - tx + 40);
      const txt = state === 'on' ? '● Équipé' : state === 'own' ? 'Équiper' : `Acheter ${price} €`;
      const can = state !== 'buy' || SAVE.money >= price;
      btn(W - 270, y + 8, 222, 44, txt, action, { stroke: state === 'on' ? '#4ade80' : can ? '#ffe14d' : '#64748b', color: can ? '#fff8d8' : '#64748b', on: state === 'on', font: 'bold 22px system-ui' });
      y += 66;
    };
    const own = (id) => SAVE.owned.includes(id);
    if (shopTab === 'armes') for (const [id, w] of Object.entries(WEAPONS)) row(w.name, w.desc, SAVE.weapon === id ? 'on' : own(id) ? 'own' : 'buy', `buy:w:${id}`, w.price, w.color ? [w.color] : null);
    if (shopTab === 'peintures') for (const [id, p] of Object.entries(PAINTS)) row(p.name, 'couleur des pistolets que vous tenez', SAVE.paint === id ? 'on' : own('p:' + id) || !p.price ? 'own' : 'buy', `buy:p:${id}`, p.price, [p.c]);
    if (shopTab === 'couleurs') {
      g.fillStyle = '#8fb3c4'; g.font = '20px system-ui';
      g.fillText(`Toutes les couleurs, ${COLOR_PRICE} € l’une (une fois achetée, elle est à vous). Survolez pour l’essayer en 3D.`, 36, y + 14, W - 72);
      y += 30;
      const grid = (title, slot) => {
        g.fillStyle = '#67e8f9'; g.font = 'bold 26px system-ui'; g.fillText(title, 36, y + 26); y += 38;
        const cols = 14, sw = (W - 72 - (cols - 1) * 6) / cols;
        ALL_COLORS.forEach((c, i) => {
          const x = 36 + (i % cols) * (sw + 6), yy = y + Math.floor(i / cols) * (sw + 6), key = `${slot}:${c.toString(16)}`;
          const cur = slot === 'c' ? SAVE.paint === 'c:' + c.toString(16) : SAVE.outfit === 'custom' && SAVE.custom[slot === 'h' ? 1 : 0] === c;
          const owned = SAVE.owned.includes(key);
          g.fillStyle = hex(c); g.beginPath(); g.roundRect(x, yy, sw, sw, 8); g.fill();
          g.lineWidth = cur ? 5 : panelHover === `col:${key}` ? 4 : 1.5; g.strokeStyle = cur ? '#4ade80' : panelHover === `col:${key}` ? '#ffffff' : 'rgba(255,255,255,0.25)'; g.stroke();
          if (!owned) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(x + sw - 9, yy + 9, 6, 0, 7); g.fill(); }
          panelRegions.push({ x, y: yy, w: sw, h: sw, action: `col:${key}` });
        });
        y += Math.ceil(ALL_COLORS.length / cols) * (sw + 6) + 10;
      };
      grid('Pistolets', 'c'); grid('Tenue de l’équipe : couleur principale', 'b'); grid('Tenue : liserés et col', 'h');
      g.fillStyle = '#8fb3c4'; g.font = '19px system-ui'; g.fillText('● pastille sombre : pas encore achetée · contour vert : équipée', 36, y + 18);
    }
    if (shopTab === 'equip') for (const [id, it] of Object.entries(GEAR)) row(it.name, it.desc, SAVE.gear[id] ? 'on' : own(id) ? 'own' : 'buy', `buy:g:${id}`, it.price);
    if (shopTab === 'tenues') for (const [id, o] of Object.entries(OUTFITS)) row(o.name, o.c ? 'veste et pantalon de toute l’équipe' : 'la tenue d’origine', SAVE.outfit === id ? 'on' : own(id) ? 'own' : 'buy', `buy:o:${id}`, o.price, o.c || [0x0e1014, 0x1a3c3a]);
    btn(24, panelCanvas.height - 84, W - 48, 64, '← Retour au plan', 'back', { stroke: '#94a3b8', font: 'bold 28px system-ui' });
    panelTex.needsUpdate = true;
    return;
  }
  g.fillStyle = '#ffffff'; g.font = 'bold 44px system-ui'; g.textBaseline = 'alphabetic';
  g.fillText(`PLAN D’ASSAUT — ${L.name}`, 36, 70, W - 72);
  // sélecteur de niveau : deux rangées de boutons
  const perRow = Math.ceil(LEVELS.length / 2), bw = (W - 72 - (perRow - 1) * 10) / perRow;
  LEVELS.forEach((lv, n) => {
    const row = Math.floor(n / perRow), col = n % perRow;
    btn(36 + col * (bw + 10), 88 + row * 50, bw, 42, `${n + 1}`, `level:${n}`, { on: n === levelIdx, font: 'bold 24px system-ui' });
  });
  g.fillStyle = '#8fb3c4'; g.font = '24px system-ui';
  g.fillText(`${L.short} — choisissez un agent, puis tracez son chemin.`, 36, 214, W - 72);
  let y = 232;
  team().forEach((ag, i) => {
    const sel = i === selected, H = 282;
    g.fillStyle = sel ? 'rgba(34,211,238,0.10)' : 'rgba(255,255,255,0.03)';
    g.beginPath(); g.roundRect(24, y, W - 48, H, 20); g.fill();
    g.strokeStyle = sel ? ag.css : 'rgba(255,255,255,0.15)'; g.lineWidth = sel ? 6 : 2; g.stroke();
    panelRegions.push({ x: 24, y, w: W - 48, h: H, action: `edit:${i}` });
    g.fillStyle = ag.css; g.beginPath(); g.arc(70, y + 46, 22, 0, 7); g.fill();
    g.fillStyle = '#02060e'; g.font = 'bold 28px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(i + 1), 70, y + 47); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#ffffff'; g.font = 'bold 34px system-ui';
    g.fillText(`Agent ${i + 1} · ${ag.name}`, 108, y + 58);
    if (sel) { g.fillStyle = ag.css; g.font = 'bold 22px system-ui'; g.fillText('✎ EN ÉDITION', 108, y + 88); }
    const lines = describePlan(i);
    g.font = '24px system-ui';
    if (!lines.length) { g.fillStyle = '#6f8a99'; g.fillText('Aucun ordre : touchez la maquette pour tracer son chemin.', 48, y + 136, W - 100); }
    lines.slice(0, 5).forEach((l, k) => { g.fillStyle = l.includes('⚠') ? '#ff6b6b' : l.startsWith('    ') ? '#bdf4ff' : '#e6f7ff'; g.fillText(l, 48, y + 128 + k * 30, W - 100); });
    if (lines.length > 5) { g.fillStyle = '#6f8a99'; g.fillText(`… et ${lines.length - 5} autre(s)`, 48, y + 128 + 5 * 30, W - 100); }
    btn(W - 330, y + 24, 140, 50, playAs === i ? '● JOUÉ' : 'Jouer', `play:${i}`, { stroke: ag.css, on: playAs === i, font: 'bold 24px system-ui' });
    btn(W - 176, y + 24, 128, 50, 'Effacer', `clear:${i}`, { stroke: '#64748b', font: '24px system-ui' });
    y += H + 16;
  });
  btn(24, y, (W - 48) * 0.56, 64, playAs === 3 ? '● Observer seulement' : 'Observer seulement', 'play:3', { stroke: '#94a3b8', on: playAs === 3, font: '26px system-ui' });
  btn(24 + (W - 48) * 0.58, y, (W - 48) * 0.42, 64, `🛒 Boutique · ${SAVE.money} €`, 'shop', { stroke: '#ffe14d', color: '#fff8d8', font: 'bold 26px system-ui' });
  y += 80;
  btn(24, y, W - 48, 96, playAs === 3 ? '▶ LANCER (en observateur)' : `▶ LANCER — vous jouez ${AGENTS[playAs].name}`, 'launch', { fill: 'rgba(74,222,128,0.18)', stroke: '#4ade80', color: '#eafff0', font: 'bold 36px system-ui' });
  panelTex.needsUpdate = true;
}
let panelPage = 'plan', shopTab = 'armes';
// ---- aperçu 3D de la boutique : l'arme (ou la tenue) survolée tourne à côté du tableau
const shopPrev = new THREE.Group();
shopPrev.visible = false;
const prevGun = makeGun(0x67e8f9);
const prevStand = holo(new THREE.CylinderGeometry(0.5, 0.55, 0.06, 32), 0x22d3ee, 0.12);
const prevSpin = new THREE.Group();
// fond sombre derrière l'aperçu, pour qu'il se détache de la maquette
const prevBack = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0x030912 }));
prevBack.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CircleGeometry(1, 48)), new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.6 })));
shopPrev.add(prevBack, prevStand, prevSpin);
prevSpin.add(prevGun);
let prevHero = null, prevKey = '', prevT = 0;
function shopPreviewTarget() {
  const h = panelHover || '';
  const [k, a, b] = h.split(':');
  if (k === 'buy' && a === 'w') return { gun: b, paint: SAVE.paint };
  if (k === 'buy' && a === 'p') return { gun: SAVE.weapon, paint: b };
  if (k === 'col' && a === 'c') return { gun: SAVE.weapon, paint: 'c:' + b };
  const cur = SAVE.outfit === 'custom' ? SAVE.custom.slice() : ((OUTFITS[SAVE.outfit] || {}).c || null);
  if (k === 'col' && (a === 'h' || a === 'b')) { const c = (cur || [0x0e1014, 0x1a3c3a]).slice(); c[a === 'h' ? 1 : 0] = parseInt(b, 16); return { hero: c }; }
  if (k === 'buy' && a === 'o') return { hero: (OUTFITS[b] || {}).c || null };
  if (shopTab === 'tenues' || shopTab === 'equip') return { hero: cur };
  return { gun: SAVE.weapon, paint: SAVE.paint };
}
function updateShopPreview(dt) {
  const on = state === 'plan' && panelPage === 'shop';
  if (state === 'plan') planGroup.visible = !on;                       // les repères du plan ne passent pas devant l'aperçu
  if (!on) { if (shopPrev.visible) { shopPrev.visible = false; prevKey = ''; applyOutfit(); } return; }
  const vr = renderer.xr.isPresenting, parent = vr ? panelMesh : camera;
  if (shopPrev.parent !== parent) parent.add(shopPrev);
  shopPrev.visible = true;
  const t = shopPreviewTarget(), key = JSON.stringify(t);
  if (key !== prevKey) {
    prevKey = key; prevT = 0;
    if (t.gun) { setGunShape(prevGun, t.gun); applyPaint([prevGun], t.paint); applyOutfit(); }
    else {
      if (!prevHero && charsReady) { prevHero = makeCharacter('heros'); prevSpin.add(prevHero.wrap); }
      applyOutfitColors({ c: t.hero });
    }
  }
  prevGun.visible = !!t.gun;
  if (prevHero) prevHero.wrap.visible = !t.gun;
  prevT += dt;
  prevSpin.rotation.y += dt * 0.9;
  const pop = Math.min(1, prevT * 6), k = 0.7 + 0.3 * pop;
  if (vr) {
    shopPrev.position.set(0.5, -0.12, 0.1); shopPrev.rotation.set(0, -0.5, 0);
    prevStand.scale.setScalar(0.22); prevBack.visible = false;
    prevGun.scale.setScalar(1.3 * k); prevGun.position.set(0, 0.16, 0); prevGun.rotation.set(0.15, 0, 0);
    if (prevHero) prevHero.wrap.scale.setScalar(0.2 * k);
  } else {
    shopPrev.position.set(-0.62, -0.05, -1.7); shopPrev.rotation.set(0.12, 0, 0);
    prevBack.visible = true; prevBack.scale.setScalar(0.62); prevBack.position.set(0, 0.02, -0.5);
    prevStand.scale.setScalar(0.5); prevStand.position.y = -0.45;
    prevGun.scale.setScalar(1.45 * k); prevGun.position.set(0, 0.02, 0); prevGun.rotation.set(0.15, 0, 0);
    if (prevHero) { prevHero.wrap.scale.setScalar(0.48 * k); prevHero.wrap.position.y = -0.43; }
  }
}
function shopColor(slot, h) {
  const key = `${slot}:${h}`, c = parseInt(h, 16);
  if (!SAVE.owned.includes(key)) {
    if (SAVE.money < COLOR_PRICE) { sfx.fail(); return; }
    SAVE.money -= COLOR_PRICE; SAVE.owned.push(key); sfx.win();
  } else sfx.clip();
  if (slot === 'c') { SAVE.paint = 'c:' + h; applyPaint(); }
  else {
    if (SAVE.outfit !== 'custom') { const o = OUTFITS[SAVE.outfit]; SAVE.custom = o && o.c ? o.c.slice() : [0x0e1014, 0x1a3c3a]; }
    SAVE.outfit = 'custom'; SAVE.custom[slot === 'h' ? 1 : 0] = c; applyOutfit();
  }
  saveGame();
}
function shopBuy(kind, id) {
  const item = kind === 'w' ? WEAPONS[id] : kind === 'g' ? GEAR[id] : kind === 'p' ? PAINTS[id] : OUTFITS[id];
  if (!item) return;
  const key = kind === 'p' ? 'p:' + id : id;
  const bought = !SAVE.owned.includes(key);
  if (bought) {
    if (SAVE.money < item.price) { sfx.fail(); return; }
    SAVE.money -= item.price; SAVE.owned.push(key); sfx.win();
  } else sfx.clip();
  if (kind === 'w') { SAVE.weapon = id; setGunShape(gunModel, id); setGunShape(gunModelL, id); applyPaint(); }
  else if (kind === 'g') SAVE.gear[id] = bought ? true : !SAVE.gear[id];
  else if (kind === 'p') { SAVE.paint = id; applyPaint(); }
  else { SAVE.outfit = id; applyOutfit(); }
  saveGame();
}
function panelAction(action) {
  if (!action) return;
  const [k, v] = action.split(':');
  if (k === 'edit') planSelect(+v);
  else if (k === 'play') { playAs = +v; if (playAs < 3) selected = playAs; rebuildPlanVisuals(); }
  else if (k === 'clear') { selected = +v; planClear(); }
  else if (k === 'launch') act('launch');
  else if (k === 'level') loadLevel(+v);
  else if (k === 'shop') panelPage = 'shop';
  else if (k === 'tab') shopTab = v;
  else if (k === 'col') shopColor(v, action.split(':')[2]);
  else if (k === 'back') panelPage = 'plan';
  else if (k === 'buy') shopBuy(v, action.split(':')[2]);
  panelDirty = true;
}
function panelHit(px, py) {
  return (panelRegions.filter((r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h).pop() || {}).action || null;
}
// ordinateur : le tableau est affiché à droite de l'écran
panelCanvas.addEventListener('mousemove', (e) => {
  const r = panelCanvas.getBoundingClientRect();
  const h = panelHit(((e.clientX - r.left) / r.width) * panelCanvas.width, ((e.clientY - r.top) / r.height) * panelCanvas.height);
  if (h !== panelHover) { panelHover = h; panelDirty = true; }
});
panelCanvas.addEventListener('mouseleave', () => { panelHover = null; panelDirty = true; });
panelCanvas.addEventListener('mousedown', (e) => {
  e.stopPropagation(); ensureAudio();
  const r = panelCanvas.getBoundingClientRect();
  panelAction(panelHit(((e.clientX - r.left) / r.width) * panelCanvas.width, ((e.clientY - r.top) / r.height) * panelCanvas.height));
});
// casque : le tableau flotte à gauche de la maquette, tourné vers vous
function placePanelVR() {
  const yaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
  const off = new V3(-0.62, -0.25, -0.42).applyAxisAngle(new V3(0, 1, 0), yaw);
  panelMesh.position.copy(camera.position).add(off);
  panelMesh.rotation.set(0, yaw + 0.85, 0, 'YXZ');
}
const _pRay = new THREE.Raycaster();
function panelRayHit(origin, dir) {
  if (!panelMesh.visible) return null;
  _pRay.set(origin, dir);
  const h = _pRay.intersectObject(panelMesh, false)[0];
  if (!h) return null;
  return { action: panelHit(h.uv.x * panelCanvas.width, (1 - h.uv.y) * panelCanvas.height), dist: h.distance };
}

// ---------------------------------------------------------------- chargement d'un niveau
function loadLevel(n) {
  levelIdx = Math.max(0, Math.min(LEVELS.length - 1, n));
  L = LEVELS[levelIdx];
  alarmStop();
  PFX.setBounds(L.bounds);
  for (const e of enemies) if (e.ch) e.ch.disposed = true;
  disposeGroup(levelGroup);
  buildLevelGeometry();
  buildEnemies();
  nHost = L.nHostages || 1;
  hostages.forEach((h, k) => { h.g.visible = k < nHost; });
  placeHostages(0);
  roomNames = ['dehors', ...L.rooms.map((r) => r.name)];
  plans = L.plans.map((p) => p.map((w) => ({ ...w, aim: w.aim && [...w.aim] })));
  selected = 0; playAs = 0; lastRun = null;
  xray = null;
  if (state !== 'intro') enterPlan();
}

// ---------------------------------------------------------------- état du jeu
let state = 'intro';    // intro | plan | running | ended | replay | replayEnd
let actors = [], liveActor = null, liveRec = null, lastRun = null, curRun = null, runMoney = 0;
let goCount = 0, tick = 0, alertTick = null, endInfo = null, replayGo = [];
let shotQueued = false, throwQueued = null, pendingShots = [];
let mines = [], charges = [], chargeQueued = null, freeQueued = false, exitZone = null;
let silencer = false;                 // mode discret du joueur (tirs étouffés)
let runSeed = 1, reactOverride = null, spectator = false, autoGo = false;
let ammo = MAG, reloadT = 0, flashes = FLASHES, idleTicks = 0;
const grenades = [];

function resetWorld(seed) {
  runSeed = seed;
  const rng = mulberry32(seed);
  for (const d of doors) {
    d.open = false; d.pivot.rotation.y = 0; dim(d.mesh, 1);
    d.locked = d.lockedInit; d.blown = false; d.pivot.visible = true; d.hits = 0;
    if (d.lockMesh) d.lockMesh.visible = true;
  }
  if (wallsDirty) buildWalls();
  for (const gl of glasses) { gl.broken = false; gl.mesh.visible = true; }
  for (const m of mines) { m.alive = true; m.g.visible = true; }
  for (const c of charges) c.mesh.parent && c.mesh.parent.remove(c.mesh);
  charges = []; chargeQueued = null; freeQueued = false;
  placeHostages(seed);
  applyLook();
  for (const e of enemies) {
    e.alive = true; e.target = null; e.seen = 0; e.cooldown = 0; e.stun = 0; e.alertTick = null; e.rushing = false;
    e.susp = 0; e.heard = null; e.lastKnown = null; e.ptime = 0;
    e.crng = mulberry32(seed * 17 + enemies.indexOf(e) * 104729 + 1);
    e.strafeT = 0.8 + e.crng() * 1.2; e.strafeLeft = 0; e.strafeDir = 1;
    if (e.ch) { e.ch.vyaw = null; e.ch.lastX = null; e.ch.vspeed = 0; }
    e.react = (reactOverride ?? L.react) + (rng() - 0.5) * 0.2;
    if (e.wave) {
      // contre-attaque : surgit quelques secondes après la libération de l'otage, par un chemin fixé
      e.active = false;
      e.door = e.door0 !== undefined ? doors[e.door0] : null;
      e.delay = Math.round(e.after * 60);
      e.ri = 0;
      e.x = e.from[0]; e.z = e.from[1];
      e.to = e.route[e.route.length - 1];
      e.yaw = Math.atan2(-(e.route[0][0] - e.x), -(e.route[0][1] - e.z));
      e.g.visible = false;
    } else if (e.reinf) {
      // renforts : porte et délai tirés au sort (graine enregistrée, donc rejouable)
      e.active = false;
      const rd = doors.filter((d) => !d.noReinf), door = rd[Math.floor(rng() * rd.length)];
      e.door = door;
      e.delay = Math.round((5 + rng() * 4) * 60);
      e.from = [door.x + door.out[0] * 3, door.z + door.out[1] * 3];
      e.to = [door.x - door.out[0] * 2.2 + (rng() - 0.5), door.z - door.out[1] * 2.2 + (rng() - 0.5)];
      e.x = e.from[0]; e.z = e.from[1];
      e.yaw = Math.atan2(door.out[0], door.out[1]);
      e.g.visible = false;
    } else if (e.pts) {
      e.phase = 0;
      [e.x, e.z, e.yaw] = patrolPos(e, 0);
    } else {
      e.x = e.home[0]; e.z = e.home[1]; e.yaw = e.baseYaw;
      e.wrng = mulberry32(seed * 31 + enemies.indexOf(e) * 7919);
      e.wR = e.guard ? 0.5 : 1.3;                  // rayon de flânerie autour du poste
      e.wPause = 0.5 + e.wrng() * 2; e.wTarget = null; e.wLook = e.baseYaw; e.walking = false;
    }
    if (!e.reinf) e.g.visible = true;
    e.g.position.set(e.x, 0 + Y(e.x, e.z), e.z); e.g.rotation.set(0, e.yaw, 0);
    e.px = e.x; e.pz = e.z; e.pyaw = e.yaw;
    e.eyes.visible = true; e.eyes.material.color.setHex(0xff8090);
    e.cone.visible = !e.pts && !e.reinf;
  }
  for (const p of props) { p.alive = true; p.hp = p.maxHp; p.mesh.visible = true; if (p.type === 'butin') { p.mesh.rotation.z = 0; p.mesh.scale.set(1, 1, 1); } }
  clearPickups(); timeBank = 0;
  firstFreeTick = null;
  for (const h of hostages) h.g.visible = false;
  for (const h of HS()) {
    h.alive = true; h.g.visible = true; h.g.position.y = Y(h.pos.x, h.pos.z);
    h.px = h.pos.x; h.pz = h.pos.z;
    h.g.rotation.set(0, h.yaw, 0, 'YXZ');
    h.head.set(h.pos.x, 1.6 + Y(h.pos.x, h.pos.z), h.pos.z);
    h.leader = null; h.trail = []; h.moving = false; h.safe = false; h.freed = false;
  }
  alarmStop();
  for (const g of grenades) scene.remove(g.mesh);
  grenades.length = 0;
  clearBullets();
  goCount = 0; tick = 0; idleTicks = 0; alertTick = null; endInfo = null; pendingShots = []; throwQueued = null;
  clearFx();
  ghostVisuals.forEach((v) => { v.group.visible = false; resetTrail(v); });
  scene.updateMatrixWorld(true);
}

// ---- acteurs : 'live' (vous), 'ai' (exécute le plan), 'ghost' (votre passage rejoué)
function baseActor(i, kind) {
  return { i, kind, hp: kind === 'ai' ? 2 : 3, isLive: kind === 'live', alive: true, waiting: false, aimHead: true,
    head: new V3(), hq: new THREE.Quaternion(), gun: new V3(), gq: new THREE.Quaternion(), gun2: new V3(), gq2: new THREE.Quaternion() };
}
const _eul = new THREE.Euler(0, 0, 0, 'YXZ'), _off = new V3();
function aiPose(a) {
  a.head.set(a.x, 1.68 + Y(a.x, a.z), a.z);
  _eul.set(a.pitch, a.yaw, 0); a.hq.setFromEuler(_eul);
  a.gun.copy(a.head).add(_off.set(0.16, -0.22, -0.3).applyQuaternion(a.hq)); a.gq.copy(a.hq);
}
function makeAI(i, plan) {
  const a = baseActor(i, 'ai');
  a.pts = planPoints(i, plan);
  a.k = 1; a.x = a.pts[0].x; a.z = a.pts[0].z;
  const first = a.pts[1] || a.pts[0];
  a.yaw = Math.atan2(-(first.x - a.x), -(first.z - a.z)) || AGENTS[i].yaw; a.pitch = 0;
  a.holdsDone = 0; a.pause = 0; a.thrown = false; a.flashDone = new Set();
  a.target = null; a.seen = 0; a.cooldown = 0;
  aiPose(a);
  return a;
}
function makeGhost(i, rec) {
  const a = baseActor(i, 'ghost');
  a.rec = rec; a.cursor = 0; a.aimHead = rec.aimHead;
  const f = rec.frames[0];
  if (f) applyFrame(a, f); else a.head.set(AGENTS[i].spawn[0], 1.6, AGENTS[i].spawn[1]);
  return a;
}
function applyFrame(a, f) {
  a.head.fromArray(f.h); a.hq.fromArray(f.q); a.gun.fromArray(f.g); a.gq.fromArray(f.gq);
  if (f.g2) { a.gun2.fromArray(f.g2); a.gq2.fromArray(f.gq2); }
}

function placeRig(x, z, yaw, y = 0, pitch = 0, scale = 1) {
  rig.scale.setScalar(scale);
  rig.position.set(x, y, z);
  rig.rotation.set(0, yaw, 0);
  if (!renderer.xr.isPresenting) camera.rotation.x = pitch;
  else {
    rig.updateMatrixWorld(true);
    const h = camera.getWorldPosition(_tmp);
    rig.position.x += x - h.x; rig.position.z += z - h.z;
  }
}
function placePlanView() {
  if (renderer.xr.isPresenting) {
    // maquette posée à hauteur de table, devant votre regard ; tableau de mission à gauche
    const headYaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
    const [x0, x1, , z1] = L.bounds;
    placeRig((x0 + x1) / 2, 0.45 * PLAN_SCALE + z1, -headYaw, -0.85 * PLAN_SCALE, 0, PLAN_SCALE);
    placePanelVR();
  } else {
    // vue de haut, décalée à gauche pour laisser la place au tableau
    const [x0, x1, z0, z1] = L.bounds, k = Math.max((x1 - x0) / 16, (z1 - z0) / 12);
    placeRig((x0 + x1) / 2 + 3.6 * k, (z0 + z1) / 2 + 7.2 * k, 0, 13.2 * k, -1.18);
  }
}
function enterPlan() {
  alarmStop();
  resetWorld(1);
  actors = []; liveActor = null;
  if (document.pointerLockElement) document.exitPointerLock();
  state = 'plan';
  placePlanView();
  rebuildPlanVisuals();
}
function launch() {
  const seed = (Math.random() * 1e9) | 0;
  spectator = playAs > 2;
  lastRun = { plans: clonePlans(), live: spectator ? null : playAs, seed, rec: null, gear: gearNow() };
  startSim(lastRun, false);
  if (!spectator) renderer.domElement.requestPointerLock && !renderer.xr.isPresenting && renderer.domElement.requestPointerLock();
  sfx.go();
}
function startSim(run, isReplay) {
  resetWorld(run.seed);
  actors = [];
  liveActor = null;
  autoGo = run.live === null;            // sans joueur, le GO part quand toute l'équipe est en position
  team().forEach((_, i) => {
    if (i === run.live) {
      if (isReplay) actors.push(makeGhost(i, run.rec));
      else {
        liveRec = { frames: [], goTicks: [], aimHead: !renderer.xr.isPresenting };
        run.rec = liveRec;
        liveActor = baseActor(i, 'live');
        liveActor.aimHead = liveRec.aimHead;   // en VR on tire depuis l'arme, pas depuis le regard
        actors.push(liveActor);
      }
    } else actors.push(makeAI(i, run.plans));
  });
  replayGo = isReplay && run.rec ? run.rec.goTicks : [];
  runGear = run.gear || gearNow();
  setGunShape(gunModel, runGear.weapon); setGunShape(gunModelL, runGear.weapon); applyPaint();
  gunModel.userData.sil.visible = gunModelL.userData.sil.visible = silencer;
  for (const a of actors) if (a.i === run.live) a.hp = runGear.gilet ? 4 : 3;
  for (const g of Object.values(guns)) { g.ammo = magSize(); g.reloadT = 0; g.queued = false; }
  flashes = FLASHES + (runGear.flash ? 1 : 0); heldFlash.visible = false;
  runMoney = 0; curRun = run;
  if (liveActor) { const ag = AGENTS[run.live]; placeRig(ag.spawn[0], ag.spawn[1], ag.yaw); }
  else { const [x0, x1, , z1] = L.bounds, k = Math.max((x1 - x0) / 16, 0.6); placeRig((x0 + x1) / 2, z1 + 8 * k, 0, 8 * k, -0.62); }
  state = isReplay ? 'replay' : 'running';
  rebuildPlanVisuals();
}
function startReplay() { if (lastRun) startSim(lastRun, true); }
function endRun(kind, msg) {
  clearBullets();
  if (state === 'replay') { state = 'replayEnd'; endInfo = { kind, msg }; kind === 'win' ? sfx.win() : sfx.fail(); return; }
  if (state !== 'running') return;
  state = 'ended';
  endInfo = { kind, msg };
  // gains : caissettes cassées + prime de mission (seulement si vous jouiez un agent)
  if (liveActor) {
    const prime = kind === 'win' ? 40 + 10 * levelIdx : 0, gain = runMoney + prime;
    if (gain) {
      SAVE.money += gain; saveGame();
      endInfo.msg = `${msg}  —  +${gain} € (${runMoney ? 'caissettes ' + runMoney + ' €' : ''}${runMoney && prime ? ', ' : ''}${prime ? 'prime ' + prime + ' €' : ''}) · solde ${SAVE.money} €`;
    }
  }
  if (document.pointerLockElement) document.exitPointerLock();
  kind === 'win' ? sfx.win() : sfx.fail();
}

// ---------------------------------------------------------------- simulation
function alertAll() { if (alertTick === null) { alertTick = tick; sfx.alert(); } }
// L'alerte se propage par pièce : un coup de feu à l'est n'alerte pas le garde à l'ouest.
const roomOf = (x, z) => L.rooms.findIndex((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
// sx, sz : d'où vient le bruit (l'ennemi se tourne vers ce point s'il ne voit personne)
function alertEnemy(e, sx, sz) {
  if (e.alertTick === null) e.alertTick = tick;
  if (sx !== undefined) e.lastKnown = [sx, sz];
  alertAll();
}
function alertRoom(x, z, sx = x, sz = z) {
  const r = roomOf(x, z);
  if (r < 0) return;
  for (const e of liveEnemies()) if (roomOf(e.x, e.z) === r) alertEnemy(e, sx, sz);
}
// bruit léger (impact d'une balle au silencieux) : les ennemis proches de la même pièce ont un doute et se retournent
function noiseAt(at, r) {
  const room = roomOf(at.x, at.z);
  for (const e of liveEnemies()) {
    if (e.alertTick !== null || e.stun > 0) continue;
    if (Math.hypot(e.x - at.x, e.z - at.z) > r || roomOf(e.x, e.z) !== room) continue;
    e.susp = Math.max(e.susp || 0, 0.7); e.heard = [at.x, at.z];
  }
}
// un camarade tombe : seuls ceux qui le voient donnent l'alerte
const _wit = new V3(), _wit2 = new V3();
function witnesses(victim) {
  _wit2.set(victim.x, 1.1 + Y(victim.x, victim.z), victim.z);
  for (const e of liveEnemies()) {
    if (e.alertTick !== null || e.stun > 0) continue;
    const dx = victim.x - e.x, dz = victim.z - e.z, d = Math.hypot(dx, dz);
    if (d > VIEW_DIST || d < 0.01) continue;
    if ((dx * -Math.sin(e.yaw) + dz * -Math.cos(e.yaw)) / d < FOV_COS) continue;
    if (!hasLOS(_wit.set(e.x, 1.68 + Y(e.x, e.z), e.z), _wit2)) continue;
    alertEnemy(e, victim.x, victim.z);
  }
}
// ---- portes verrouillées : on fait sauter la serrure d'une balle, ou on pose une charge
const CHARGE_FUSE = 2.2, CHARGE_KILL = 1.7, CHARGE_STUN = 6;
function doorSidePoint(d, side, dist) { return [d.x + d.out[0] * side * dist, d.z + d.out[1] * side * dist]; }
function breachDoor(d, how, by = null, side = 1) {
  if (!d.locked && how === 'shot') return;
  d.locked = false;
  if (d.lockMesh) d.lockMesh.visible = false;
  const c = new V3(d.x, 1.0 + Y(d.x, d.z), d.z);
  // les deux pièces de part et d'autre entendent
  for (const sd of [1, -1]) { const [x, z] = doorSidePoint(d, sd, 0.8); alertRoom(x, z, d.x, d.z); }
  if (how === 'shot') {
    PFX.wallHit(d.lockPos, new V3(d.out[0], 0, d.out[1]));
    PFX.metal(d.lockPos, [0x5b6470, 0x8a929c, 0x2b3036], 14);
    starBurst(d.lockPos, 0xffe08a, 14, 0.4, 0.25);
    comicPop(c, '#ffe14d', 'CLANG !');
    sfx.metal(c); sfx.door(c);
    openDoor(d);
    return;
  }
  // charge : le battant vole en éclats ; souffle dirigé vers la pièce d'en face
  d.blown = true; d.open = true; d.pivot.visible = false;
  PFX.wood(new V3(d.x, 1.0 + Y(d.x, d.z), d.z), new V3(-d.out[0] * side, 0.3, -d.out[1] * side), 70);
  PFX.blast(c, 1.3, 1.2);
  fireball(c, 1.4);
  starBurst(c, 0xffb050, 26, 2.0, 0.4);
  comicPop(new V3(d.x, 1.6 + Y(d.x, d.z), d.z), '#ffe14d', 'BREACH !');
  sfx.boom(1.1, c);
  if (renderer.xr.isPresenting) { haptic('left', 0.8, 200); haptic('right', 0.8, 200); }
  const room = roomOf(...doorSidePoint(d, -side, 0.8));
  const [ix, iz] = doorSidePoint(d, -side, 0.5);
  const inner = new V3(ix, 1.6, iz);       // le souffle part de l'embrasure, côté pièce
  for (const e of liveEnemies()) {
    if (roomOf(e.x, e.z) !== room) continue;
    const dist = Math.hypot(e.x - d.x, e.z - d.z);
    if (dist < CHARGE_KILL) killEnemy(e, null, _tmp.set(e.x - d.x, 0, e.z - d.z).normalize().clone());
    else if (dist < CHARGE_STUN && hasLOS(inner, _tmp.set(e.x, 1.6 + Y(e.x, e.z), e.z))) e.stun = Math.max(e.stun, STUN);
  }
  for (const m of mines) if (m.alive && Math.hypot(m.x - d.x, m.z - d.z) < 1.6 && roomOf(m.x, m.z) === room) detonateMine(m);
}
function placeCharge(d, fromX, fromZ) {
  if (!d.locked || charges.some((c) => c.d === d)) return;
  // côté où se trouve celui qui la pose
  const side = Math.sign((fromX - d.x) * d.out[0] + (fromZ - d.z) * d.out[1]) || 1;
  const mesh = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.06), new THREE.MeshStandardMaterial({ color: 0x4b5320, roughness: 0.8, flatShading: true }));
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
  led.position.set(0.06, 0.03, 0.035);
  mesh.add(box, led);
  mesh.position.set(d.x + d.out[0] * side * 0.08, 1.15, d.z + d.out[1] * side * 0.08);
  mesh.rotation.y = Math.atan2(d.out[0] * side, d.out[1] * side);
  levelGroup.add(mesh);
  charges.push({ d, t: CHARGE_FUSE, side, mesh, led });
  sfx.clip();
}
function updateCharges() {
  for (let i = charges.length - 1; i >= 0; i--) {
    const c = charges[i];
    c.t -= DT;
    const per = c.t > 1 ? 0.5 : 0.18;     // bips qui s'accélèrent
    if (Math.floor((c.t + DT) / per) !== Math.floor(c.t / per)) beep(1500, 0.05, 0.08);
    c.led.visible = (c.t % per) > per * 0.5;
    if (c.t <= 0) { levelGroup.remove(c.mesh); charges.splice(i, 1); breachDoor(c.d, 'charge', null, c.side); }
  }
}
// ---- mines : on marche dessus = mort ; on peut les faire sauter de loin d'une balle
const MINE_TRIGGER = 0.5, MINE_KILL = 1.4;
function detonateMine(m) {
  if (!m.alive) return;
  m.alive = false; m.g.visible = false;
  const c = new V3(m.x, 0.3 + Y(m.x, m.z), m.z);
  PFX.blast(c, 0.9, 1.0);
  PFX.metal(new V3(m.x, 0.05 + Y(m.x, m.z), m.z), [0x2b3036, 0x3a4048, 0x5b6470], 20);
  fireball(c, 1.1);
  scorch(m.x, m.z);
  comicPop(new V3(m.x, 1.0 + Y(m.x, m.z), m.z), '#ffe14d', 'BAM !');
  sfx.boom(0.9, c);
  alertRoom(m.x, m.z);
  for (const a of actors) {
    if (!a.alive || Math.hypot(a.head.x - m.x, a.head.z - m.z) > MINE_KILL) continue;
    if (a.isLive) { hurtT = 0.6; haptic('left', 1, 300); haptic('right', 1, 300); }
    a.hp = 0;
    if (a.isLive || a.kind === 'ghost') { a.alive = false; killLog.push([state, tick, 'agent' + a.i, [+a.head.x.toFixed(1), +a.head.z.toFixed(1)]]); endRun('fail', `${AGENTS[a.i].name} (vous) a été pris dans l’explosion d’une mine.`); }
    else killActor(a);
  }
  for (const e of liveEnemies()) if (Math.hypot(e.x - m.x, e.z - m.z) < MINE_KILL) killEnemy(e);
  for (const h of HS()) if (h.alive && Math.hypot(h.pos.x - m.x, h.pos.z - m.z) < MINE_KILL) killHostage(h, 'Un otage a été tué par une mine.');
}
function checkMines() {
  for (const m of mines) {
    if (!m.alive) continue;
    if (actors.some((a) => a.alive && Math.hypot(a.head.x - m.x, a.head.z - m.z) < MINE_TRIGGER)) detonateMine(m);
  }
}
// ---- alarme (niveaux d'exfiltration) : à la libération, les lumières s'éteignent, les gyrophares tournent,
// la sirène hurle… et c'est elle qui appelle la contre-attaque
const alarm = { on: false, t: 0, beacons: [], siren: null };
function alarmStart() {
  if (alarm.on) return;
  alarm.on = true; alarm.t = 0;
  for (const b of alarm.beacons) b.g.visible = true;
  if (actx && master && !alarm.siren) {
    const o = actx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 880;
    const lfo = actx.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 0.85;
    const lg = actx.createGain(); lg.gain.value = 280;
    lfo.connect(lg).connect(o.frequency);
    const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200;
    const g = actx.createGain(); g.gain.setValueAtTime(0, actx.currentTime); g.gain.linearRampToValueAtTime(0.06, actx.currentTime + 0.4);
    o.connect(f).connect(g).connect(master);
    o.start(); lfo.start();
    alarm.siren = { o, lfo, g };
  }
}
function alarmStop() {
  alarm.on = false;
  for (const b of alarm.beacons) b.g.visible = false;
  if (alarm.siren) {
    const { o, lfo, g } = alarm.siren;
    g.gain.setTargetAtTime(0, actx.currentTime, 0.15);
    o.stop(actx.currentTime + 0.8); lfo.stop(actx.currentTime + 0.8);
    alarm.siren = null;
  }
  for (const l of [LIGHTS.hemi, LIGHTS.key, ...LIGHTS.others]) {
    const b = l.userData.base;
    l.intensity = b.i; l.color.setHex(b.c); if (l.groundColor) l.groundColor.setHex(b.g); l.position.copy(b.p);
  }
  scene.background.setHex(0x02040a); scene.fog.color.setHex(0x02040a);
  if (floorRefs) { floorRefs.grid.material.color.setHex(CYAN); floorRefs.grid.material.opacity = 0.18; floorRefs.inner.material.color.setHex(0x06263a); }
}
function updateAlarm(dt) {
  if (!alarm.on) return;
  alarm.t += dt;
  const t = alarm.t;
  if (alarm.siren && state !== 'running' && state !== 'replay') {        // fin de mission : la sirène s'arrête, les gyrophares continuent
    alarm.siren.g.gain.setTargetAtTime(0, actx.currentTime, 0.3); alarm.siren = null;
  }
  const flash = Math.pow(0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 1.4), 3);   // éclats rouges, 1,4 par seconde
  const off = Math.max(0, 1 - t * 2.5);                                    // les lumières s'éteignent en 0,4 s
  const h = LIGHTS.hemi, hb = h.userData.base;
  h.color.setHex(0xff3020); h.groundColor.setHex(0x1a0404);
  h.intensity = hb.i * off + (0.18 + 1.1 * flash) * (1 - off);
  const k = LIGHTS.key, kb = k.userData.base;
  k.color.setHex(0xff2a18);
  k.intensity = kb.i * off + 1.6 * flash * (1 - off);
  k.position.set(Math.cos(t * 4.4) * 7, 4, Math.sin(t * 4.4) * 7);       // la lumière tourne : les ombres balaient la pièce
  for (const l of LIGHTS.others) l.intensity = l.userData.base.i * off;
  scene.background.setRGB(0.06 * flash + 0.008, 0.004, 0.01);
  scene.fog.color.copy(scene.background);
  if (floorRefs) {
    floorRefs.grid.material.color.setRGB(0.4 + 0.6 * flash, 0.05, 0.04);
    floorRefs.grid.material.opacity = 0.1 + 0.2 * flash;
    floorRefs.inner.material.color.setRGB(0.05 + 0.08 * flash, 0.01, 0.01);
  }
  for (const b of alarm.beacons) {
    b.spin.rotation.y = t * 6.5 + b.phase;
    b.dome.material.color.setRGB(0.6 + 0.4 * flash, 0.08, 0.05);
  }
}
// ---- exfiltration : l'otage marche dans les pas de son guide (fil d'Ariane), à 1 m derrière lui
const HOSTAGE_SPEED = 2.5, FOLLOW_GAP = 1.1;
function updateHostageEscort() {
  if (!L.exit) return;
  for (const h of HS()) escortOne(h);
}
function escortOne(h) {
  if (!h.freed || !h.alive || h.safe) return;
  h.px = h.pos.x; h.pz = h.pos.z;
  let ld = h.leader;
  if (!ld || !ld.alive || ld.safe) {
    // son guide est tombé (ou déjà à l'abri) : il suit l'agent vivant le plus proche
    ld = null; let nd = Infinity;
    for (const a of actors) { if (!a.alive) continue; const d = Math.hypot(a.head.x - h.pos.x, a.head.z - h.pos.z); if (d < nd) { nd = d; ld = a; } }
    h.leader = ld; h.trail = [];
    if (!ld) { h.moving = false; return; }
  }
  const tr = h.trail, last = tr.length ? tr[tr.length - 1] : [h.pos.x, h.pos.z];
  if (Math.hypot(ld.head.x - last[0], ld.head.z - last[1]) > 0.3) tr.push([ld.head.x, ld.head.z]);
  if (tr.length > 400) tr.splice(0, tr.length - 400);
  const dl = Math.hypot(ld.head.x - h.pos.x, ld.head.z - h.pos.z);
  // guide arrivé dans la zone d'extraction : l'otage le rejoint jusqu'au bout
  const gap = Math.hypot(ld.head.x - L.exit.x, ld.head.z - L.exit.z) < L.exit.r ? 0.35 : FOLLOW_GAP;
  h.moving = false;
  if (dl < gap) {
    while (tr.length > 1 && Math.hypot(tr[0][0] - h.pos.x, tr[0][1] - h.pos.z) < 0.6) tr.shift();
  } else {
    let step = HOSTAGE_SPEED * DT;
    while (step > 0 && tr.length) {
      const [tx, tz] = tr[0];
      const dx = tx - h.pos.x, dz = tz - h.pos.z, d = Math.hypot(dx, dz);
      if (d <= step) { h.pos.x = tx; h.pos.z = tz; step -= d; tr.shift(); }
      else { h.pos.x += (dx / d) * step; h.pos.z += (dz / d) * step; h.yaw = Math.atan2(-dx, -dz); step = 0; }
      h.moving = true;
      if (Math.hypot(ld.head.x - h.pos.x, ld.head.z - h.pos.z) < gap) break;
    }
  }
  h.head.set(h.pos.x, 1.6 + Y(h.pos.x, h.pos.z), h.pos.z);
  for (const m of mines) if (m.alive && Math.hypot(m.x - h.pos.x, m.z - h.pos.z) < MINE_TRIGGER) detonateMine(m);
  if (!playing() || !h.alive) return;
  if (Math.hypot(h.pos.x - L.exit.x, h.pos.z - L.exit.z) < L.exit.r) {
    h.safe = true; h.moving = false;
    comicPop(new V3(h.pos.x, 2.0 + Y(h.pos.x, h.pos.z), h.pos.z), '#4ade80', 'SAUVÉ !');
    if (HS().every((o) => o.safe)) endRun('win', `${nHost > 1 ? 'Otages mis' : 'Otage mis'} en sécurité en ${(tick * DT).toFixed(1)} s.`);
  }
}
// ---- libérer l'otage : aller jusqu'à lui et appuyer sur le bouton
const FREE_DIST_LIVE = 1.7, FREE_DIST_AI = 1.3;
function freeNear(a, r) {
  let best = null, bd = r;
  for (const h of HS()) { if (!h.alive || h.freed) continue; const d = Math.hypot(a.head.x - h.pos.x, a.head.z - h.pos.z); if (d < bd) { bd = d; best = h; } }
  if (best) freeHostage(best, a);
}
function freeHostage(h, by) {
  if (!h.alive || h.freed) return;
  h.freed = true; h.freeTick = tick;
  const first = firstFreeTick === null;
  if (first) firstFreeTick = tick;
  comicPop(new V3(h.pos.x, 2.0 + Y(h.pos.x, h.pos.z), h.pos.z), '#4ade80', 'LIBRE !');
  if (L.exit) {
    // niveaux d'exfiltration : l'otage suit celui qui l'a libéré (ou la file d'otages qui le suit déjà)
    let ld = by;
    for (let more = true; more;) { more = false; for (const o of HS()) if (o !== h && o.freed && o.alive && !o.safe && o.leader === ld) { ld = o; more = true; } }
    h.leader = ld; h.trail = [];
    sfx.clip();
    if (first) {
      alarmStart();
      for (const e of liveEnemies()) alertEnemy(e);     // l'alarme met tout le bâtiment en alerte
    }
    return;
  }
  if (HS().every((o) => o.freed)) endRun('win', nHost > 1 ? `Les deux otages sont libérés (${(tick * DT).toFixed(1)} s).` : `${AGENTS[by.i].name} a libéré l’otage en ${(tick * DT).toFixed(1)} s.`);
}
function killActor(a) {
  if (!a.alive) return;
  a.alive = false;
  killLog.push([state, tick, 'agent' + a.i, a.x !== undefined ? [+a.x.toFixed(1), +a.z.toFixed(1)] : null]);
  if (a.isLive) endRun('fail', `${AGENTS[a.i].name} (vous) a été abattu.`);
  else if (actors.every((o) => !o.alive)) endRun('fail', 'Toute l’équipe est tombée.');
}
const killLog = [];
function killEnemy(e, at = null, dir = null, silent = false) {
  killLog.push([state, tick, enemies.indexOf(e)]);
  e.alive = false;
  const p = at || new V3(e.x, 1.2 + Y(e.x, e.z), e.z);
  if (silent) {
    // élimination discrète : le corps se défait en morceaux, sans flammes ni fracas
    explodeBody(new V3(e.x, 0 + Y(e.x, e.z), e.z), PALETTE.mechant, dir, 60);
    comicPop(p, '#a7f3d0', 'PFFT…');
    sfx.bodyHit(p);
    e.g.visible = false; e.cone.visible = false;
    return;
  }
  explodeBody(new V3(e.x, 0 + Y(e.x, e.z), e.z), PALETTE.mechant, dir);
  starBurst(p, 0xffd080, 18, 0.7, 0.3);
  ringPop(p, 0xff8050, 0.9, 0.35);
  fireball(p, 0.55, 0xff7a30);
  comicPop(p);
  sfx.boom(0.6, p);
  sfx.die(p);
  e.g.visible = false;
  e.cone.visible = false;
}
function killHostage(h, msg) {
  if (!h.alive) return;
  h.alive = false;
  h.g.rotation.set(-Math.PI / 2, h.yaw, 0, 'YXZ');
  h.g.position.y = 0.15 + Y(h.pos.x, h.pos.z);
  endRun('fail', msg);
}
const liveEnemies = () => enemies.filter((e) => e.active && e.alive);
const _o = new V3(), _d = new V3();
// ---- balles : de vrais projectiles simulés au pas fixe (donc rejouables à l'identique)
const BULLET_AGENT = 38, BULLET_ENEMY = 11;          // m/s : les balles ennemies sont lentes, on peut les esquiver
const bullets = [];
function bulletMesh(color, len, headR) {
  const g = new THREE.Group();
  const streak = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(0, 0, 0), new V3(0, 0, len)]),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }));
  const head = new THREE.Mesh(new THREE.SphereGeometry(headR, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending }));
  const glow = new THREE.Mesh(new THREE.SphereGeometry(headR * 2.4, 8, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(streak, head, glow);
  return g;
}
function spawnBullet(origin, dir, speed, team, shooter, color) {
  const mesh = bulletMesh(color, team === 'enemy' ? 0.7 : 1.2, team === 'enemy' ? 0.045 : 0.025);
  mesh.position.copy(origin);
  mesh.lookAt(_tmp.copy(origin).sub(dir));          // la traînée part vers l'arrière
  scene.add(mesh);
  // balle ennemie : partie de la poitrine (simulation), montrée seulement une fois sortie du canon
  const hide = team === 'enemy' ? 0.42 : 0;
  mesh.visible = !hide;
  const b = { p: origin.clone(), v: dir.clone().multiplyScalar(speed), team, shooter, life: 45 / speed, mesh, whooshed: false, hide };
  bullets.push(b);
  return b;
}
function clearBullets() { for (const b of bullets) scene.remove(b.mesh); bullets.length = 0; }
const _md = new V3();
function fire(a, side = 'R', silent = false) {
  a.shotT = 0.6;
  const gp = side === 'L' ? a.gun2 : a.gun, gq = side === 'L' ? a.gq2 : a.gq;
  if (a.aimHead) { _o.copy(a.head); _d.set(0, 0, -1).applyQuaternion(a.hq); }
  else { _o.copy(gp); _d.set(0, 0, -1).applyQuaternion(gq); }
  // l'arme achetée ne sert qu'à l'agent que vous incarnez (et à sa rediffusion)
  const W = curRun && a.i === curRun.live ? W_() : WEAPONS.pistolets;
  const r = mulberry32(tick * 131 + a.i * 7 + (side === 'L' ? 3 : 1));
  let bl = null;
  for (let k = 0; k < W.pellets; k++) {
    const dd = _d.clone();
    if (W.spread) { dd.x += (r() - 0.5) * 2 * W.spread; dd.y += (r() - 0.5) * 2 * W.spread; dd.z += (r() - 0.5) * 2 * W.spread; dd.normalize(); }
    bl = spawnBullet(_o.clone().addScaledVector(dd, 0.25), dd, W.speed, 'agent', a, W.color || AGENTS[a.i].color);
    if (silent) bl.silent = true;
  }
  _md.set(0, 0, -1).applyQuaternion(gq);
  if (silent) {
    // tir étouffé : pas d'éclair, un filet de fumée, un « pfft », et personne n'est alerté par le coup de feu
    PFX.muzzleSilent(_tmp.copy(gp).addScaledVector(_md, 0.42), _md);
    sfx.silentShot(gp.clone(), a.isLive);
    return;
  }
  PFX.muzzle(_tmp.copy(gp).addScaledVector(_md, 0.28), _md);
  muzzleStar(_tmp, a.isLive ? 0.32 : 0.42);
  starBurst(_tmp, 0xfff2b0, 7, 0.18, 0.07, _md);
  sfx.shot(gp.clone(), a.isLive);
  alertRoom(_o.x, _o.z, _o.x, _o.z);
}
function nearLockedDoor() {
  if (!liveActor) return null;
  const h = camera.getWorldPosition(_h0);
  return doors.find((d) => d.locked && Math.hypot(h.x - d.x, h.z - d.z) < 1.8 && !charges.some((c) => c.d === d)) || null;
}
function nearHostage() {
  if (!liveActor) return null;
  const h = camera.getWorldPosition(_h0);
  return HS().find((o) => o.alive && !o.freed && Math.hypot(h.x - o.pos.x, h.z - o.pos.z) < FREE_DIST_LIVE) || null;
}
function toggleSilencer() {
  silencer = !silencer;
  gunModel.userData.sil.visible = gunModelL.userData.sil.visible = silencer;
  sfx.clip();
  haptic('right', 0.4, 40);
}
function damageActor(a) {
  if (!a.alive) return;
  a.hp--;
  if (!a.isLive) shards(a.head.clone().setY(a.head.y - 0.3), AGENTS[a.i].color, 6, 2.5, 0.7);
  if (a.isLive || a.kind === 'ghost' && state === 'replay') { if (a.isLive) { hurtT = 0.45; haptic('left', 1, 120); haptic('right', 1, 120); } sfx.hurt(); }
  if (a.hp <= 0) killActor(a);
}
const _bd = new V3(), _bt = new V3();
function updateBullets() {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    if (!b) continue;                     // la mission vient de se terminer (balles effacées)
    const len = b.v.length() * DT;
    _bd.copy(b.v).normalize();
    let best = len, hit = null, normal = null, hitDoor = null;
    const wh = wallHit(b.p, _bd, len);
    if (glasses.length) glassCheck(b.p, _bd, wh ? wh.distance : len);
    let hitWall = null;
    if (wh) { best = wh.distance; hit = wh.object.userData.prop || 'wall'; hitDoor = wh.object.userData.door || null; hitWall = wh.object.userData.wall || null; normal = wh.face.normal.clone().transformDirection(wh.object.matrixWorld); }
    if (b.team === 'agent') {
      for (const m of mines) { if (!m.alive) continue; const t = raySphere(b.p, _bd, m.x, 0.04, m.z, 0.16); if (t < best) { best = t; hit = m; } }
      for (const e of liveEnemies()) { const t = rayEnemy(b.p, _bd, e); if (t < best) { best = t; hit = e; } }
      for (const h of HS()) if (h.alive && !h.safe) { const t = rayHostage(b.p, _bd, h); if (t < best) { best = t; hit = h; } }
    } else {
      if (!L.safeHostages) for (const h of HS()) if (h.alive && h.freed && !h.safe) { const t = rayHostage(b.p, _bd, h); if (t < best) { best = t; hit = h; } }
      for (const a of actors) {
        if (!a.alive) continue;
        const t = Math.min(raySphere(b.p, _bd, a.head.x, a.head.y, a.head.z, 0.16), raySphere(b.p, _bd, a.head.x, a.head.y - 0.45, a.head.z, 0.24));
        if (t < best) { best = t; hit = a; }
        // frôlé : sifflement
        if (a.isLive && !b.whooshed && a.head.distanceTo(b.p) < 0.9) { b.whooshed = true; sfx.whoosh(); }
      }
    }
    if (!hit) {
      _bt.copy(b.p);
      b.p.addScaledVector(_bd, len);
      b.mesh.position.copy(b.p);
      if (b.hide > 0) { b.hide -= len; if (b.hide <= 0) b.mesh.visible = true; }
      else PFX.trail(_bt, b.p, b.team === 'enemy');
      b.life -= DT;
      if (b.life <= 0) { scene.remove(b.mesh); bullets.splice(i, 1); }
      continue;
    }
    const at = b.p.clone().addScaledVector(_bd, best);
    scene.remove(b.mesh); bullets.splice(i, 1);
    if (hit.mine) {
      detonateMine(hit);
    } else if (hit === 'wall' && hitDoor && hitDoor.locked && b.team === 'agent' && at.distanceTo(hitDoor.lockPos) < 0.24) {
      breachDoor(hitDoor, 'shot', b.shooter);
    } else if (hit === 'wall') {
      starBurst(at, b.team === 'enemy' ? 0xff7a4d : 0xffe08a, 9, 0.3, 0.22, normal);
      ringPop(at, 0xffd27a, 0.25, 0.2, normal);
      wallMark(at, normal);
      PFX.wallHit(at, normal, b.team === 'enemy');
      if (Math.random() < 0.6) sfx.ping(at); else sfx.thwack(at);
      if (b.team === 'agent') { if (b.silent) noiseAt(at, 3.5); else alertRoom(at.x, at.z, b.shooter.head.x, b.shooter.head.z); }
      if (hitWall) damageWall(hitWall, at, normal);
      else if (hitDoor) damageDoor(hitDoor, at, _bd);
    } else if (hit.mesh && hit.maxHp) {
      starBurst(at, 0xffe08a, 10, 0.3, 0.2, normal);
      PFX.wallHit(at, normal);
      if (b.team === 'agent') { if (b.silent) noiseAt(at, 3.5); else alertRoom(at.x, at.z, b.shooter.head.x, b.shooter.head.z); }
      damageProp(hit, at, _bd.clone(), b.shooter);
    } else if (hit.isHostage) {
      killHostage(hit, b.team === 'enemy' ? 'Un otage a été abattu pendant l’exfiltration.' : `${AGENTS[b.shooter.i].name} a touché un otage.`);
    } else if (b.team === 'agent') {
      if (b.silent) { killEnemy(hit, at, _bd, true); witnesses(hit); }
      else { alertRoom(at.x, at.z, b.shooter.head.x, b.shooter.head.z); killEnemy(hit, at, _bd); }
    } else {
      starBurst(at, 0xff4060, 10, 0.3, 0.2);
      PFX.puff(at, AGENTS[hit.i].color);
      sfx.bodyHit(at);
      damageActor(hit);
    }
  }
}
// ---- décor destructible
const BARREL_RADIUS = 2.6;
function damageProp(p, at, dir, by = null) {
  if (!p.alive) return;
  p.hp--;
  if (by) p.by = by;
  if (p.type === 'butin') {
    PFX.wood(at, dir, 8, [0xa8743e, 0x8a5a36, 0xe0b040], 0xc9a77c, 0.08);
    sfx.thwack(at);
    if (p.hp > 0) { p.mesh.rotation.z = 0.12; p.mesh.scale.set(1.04, 0.9, 1.04); }   // fendue
  } else if (p.type === 'caisse') {
    PFX.wood(at, dir, 7);
    sfx.thwack(at);
  } else if (p.F) {
    PFX.wood(at, dir, 6, p.F.cols, p.F.dust, 0.1);
    if (p.type === 'canape') PFX.puff(at, p.F.cols[0], 8); else sfx.thwack(at);
  }
  if (p.hp <= 0) destroyProp(p, dir);
}
// ---- caissettes : placées au hasard (mais toujours au même endroit pour un niveau donné)
function lootSpots() {
  const r = mulberry32(levelIdx * 7919 + 17), out = [];
  const furn = (L.furniture || []).concat(L.props || []).map((d) => { const F = FURNITURE[d.type], q = ((d.r || 0) % 4 + 4) % 4, w = F ? (q % 2 ? F.d : F.w) : 0.8, dd = F ? (q % 2 ? F.w : F.d) : 0.8; return [d.x - w / 2, d.x + w / 2, d.z - dd / 2, d.z + dd / 2]; });
  const lowR = (L.walls || []).filter((w) => !w.win && w[4] < 2).map((w) => [w[0] - w[2] / 2, w[0] + w[2] / 2, w[1] - w[3] / 2, w[1] + w[3] / 2]);
  const pts = [].concat((L.doors || []).map((d) => [d.x, d.z, 1.3]), (L.enemies || []).filter((e) => e.x !== undefined).map((e) => [e.x, e.z, 0.9]),
    (L.spots || []).flatMap((s) => [[s[0], s[1], 0.9], [s[2], s[3], 0.9]]), (L.mines || []).map((m) => [m[0], m[1], 1.0]));
  const segs = [];
  for (const pl of L.plans || []) for (let k = 1; k < pl.length; k++) segs.push([pl[k - 1].x, pl[k - 1].z, pl[k].x, pl[k].z]);
  for (const e of L.enemies || []) {
    const path = e.path || e.route;
    if (path) for (let k = 1; k < path.length; k++) segs.push([path[k - 1][0], path[k - 1][1], path[k][0], path[k][1]]);
  }
  const segDist = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)); return Math.hypot(px - ax - t * dx, pz - az - t * dz); };
  const rooms = L.rooms.filter((rm) => (rm.x1 - rm.x0) * (rm.z1 - rm.z0) >= 6);
  for (const rm of rooms) {
    if (out.length >= 8) break;
    for (let t = 0; t < 60; t++) {
      const x = rm.x0 + 0.45 + r() * (rm.x1 - rm.x0 - 0.9), z = rm.z0 + 0.45 + r() * (rm.z1 - rm.z0 - 0.9);
      if (wallBoxes.some((w) => x > w.minX - 0.35 && x < w.maxX + 0.35 && z > w.minZ - 0.35 && z < w.maxZ + 0.35)) continue;
      if (furn.concat(lowR).some(([a, b, c, d]) => x > a - 0.3 && x < b + 0.3 && z > c - 0.3 && z < d + 0.3)) continue;
      if (pts.some(([px, pz, m]) => Math.hypot(px - x, pz - z) < m)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 2)) continue;
      if (!wallBoxes.some((w) => x > w.minX - 0.8 && x < w.maxX + 0.8 && z > w.minZ - 0.8 && z < w.maxZ + 0.8)) continue;   // le long des murs : hors des passages
      if (segs.some(([ax, az, bx, bz]) => segDist(x, z, ax, az, bx, bz) < 0.7)) continue;
      if (roomOf(x, z) !== L.rooms.indexOf(rm)) continue;
      const roll = r(), loot = roll < 0.5 || (roll >= 0.75 && L.safeHostages) ? 'argent' : roll < 0.75 ? 'vie' : 'temps';
      out.push({ type: 'butin', x: +x.toFixed(2), z: +z.toFixed(2), r: r() * 1.5, k: out.length, loot });
      break;
    }
  }
  return out;
}
const LOOT_TIME = 6;
// la caissette cassée laisse tomber son contenu : il faut passer dessus pour le ramasser
let pickups = [], timeBank = 0;
const PICK_LOOK = { argent: [0xffe14d, '€'], vie: [0xff4d7a, '♥'], temps: [0x67e8f9, '⏱'] };
function lootBreak(p, dir) {
  const c = new V3(p.x, 0.25 + Y(p.x, p.z), p.z);
  PFX.wood(c, dir || new V3(0, 1, 0), 22, [0xa8743e, 0x8a5a36, 0xe0b040], 0xc9a77c, 0.15);
  starBurst(c.clone().setY(c.y + 0.15), 0xffe14d, 16, 0.6, 0.3);
  sfx.crash(c);
  const [col, ch] = PICK_LOOK[p.loot] || PICK_LOOK.argent;
  const g = new THREE.Group();
  const core = new THREE.Mesh(p.loot === 'argent' ? new THREE.CylinderGeometry(0.13, 0.13, 0.04, 16) : p.loot === 'vie' ? new THREE.OctahedronGeometry(0.13) : new THREE.TorusGeometry(0.1, 0.03, 6, 16), new THREE.MeshBasicMaterial({ color: col }));
  if (p.loot === 'argent') core.rotation.x = Math.PI / 2;
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
  const tag = makeTag(ch, '#' + col.toString(16).padStart(6, '0'));
  tag.position.y = 0.32; tag.scale.multiplyScalar(0.55);
  g.add(core, halo, tag);
  g.position.set(p.x, 0.35 + Y(p.x, p.z), p.z);
  scene.add(g);
  pickups.push({ x: p.x, z: p.z, kind: p.loot || 'argent', k: p.k, g, core, t: 0 });
}
function clearPickups() { for (const q of pickups) scene.remove(q.g); pickups = []; }
// au pas de simulation : un agent (vous, l'équipe ou votre rediffusion) qui passe dessus ramasse
function updatePickups() {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const q = pickups[i];
    q.t += DT;
    const a = actors.find((o) => o.alive && Math.hypot(o.head.x - q.x, o.head.z - q.z) < 0.6 && Math.abs(o.head.y - 1.6 - Y(q.x, q.z)) < 1.2);
    if (!a) continue;
    const maxHp = curRun && a.i === curRun.live ? maxHpLive() : a.kind === 'ai' ? 2 : 3;
    if (q.kind === 'vie' && a.hp >= maxHp) continue;                  // pas blessé : la vie reste par terre
    const at = new V3(q.x, 0.9 + Y(q.x, q.z), q.z);
    if (q.kind === 'temps') { timeBank += LOOT_TIME; comicPop(at, '#67e8f9', `+${LOOT_TIME} s`); sfx.go(); }
    else if (q.kind === 'vie') { a.hp++; comicPop(at, '#ff7aa8', '+1 ♥'); sfx.go(); }
    else {
      const amt = 10 + Math.floor(mulberry32(runSeed * 977 + q.k * 31 + levelIdx)() * 5) * 5;
      runMoney += amt;
      comicPop(at, '#ffe14d', `+${amt} €`);
      PFX.metal(at, [0xffe14d, 0xf5c518, 0xfff2b0], 14);
      sfx.metal(at);
    }
    if (a.isLive) haptic('right', 0.5, 60);
    scene.remove(q.g); pickups.splice(i, 1);
  }
}
function destroyProp(p, dir = null) {
  if (!p.alive) return;
  p.alive = false;
  p.mesh.visible = false;
  const c = new V3(p.x, 0.5 + Y(p.x, p.z), p.z);
  if (p.F) {
    // meuble : il part en morceaux à ses couleurs (livres, coussins, feuilles…)
    const big = p.F.w * p.F.d * p.F.h;
    const n = Math.round(Math.min(70, 18 + big * 45));
    PFX.wood(new V3(p.x, p.F.h * 0.4 + Y(p.x, p.z), p.z), dir || new V3(0, 1, 0), n, p.F.cols, p.F.dust, Math.min(0.9, Math.max(p.F.w, p.F.d) / 2));
    if (p.type === 'canape') PFX.puff(new V3(p.x, 0.5 + Y(p.x, p.z), p.z), p.F.cols[0], 30);
    starBurst(new V3(p.x, p.F.h * 0.6 + Y(p.x, p.z), p.z), 0xffd28a, 10, 0.5, 0.25);
    comicPop(new V3(p.x, p.F.h + 0.3 + Y(p.x, p.z), p.z), '#ffe14d', p.type === 'plante' ? 'PLOC !' : p.type === 'armoire' ? 'CRAAC !' : 'CRAC !');
    sfx.crash(c);
    return;
  }
  if (p.type === 'butin') { lootBreak(p, dir); return; }
  if (p.type === 'caisse') {
    PFX.wood(new V3(p.x, 0.2 + Y(p.x, p.z), p.z), dir || new V3(0, 1, 0), 45);
    starBurst(c, 0xffd28a, 12, 0.5, 0.25);
    comicPop(c, '#ffe14d', 'CRAC !');
    sfx.crash(c);
    return;
  }
  // baril : explosion qui emporte tout dans un rayon de 2,6 m (si rien ne fait écran)
  fireball(new V3(p.x, 0.8 + Y(p.x, p.z), p.z), BARREL_RADIUS * 0.8);
  PFX.metal(new V3(p.x, 0.2 + Y(p.x, p.z), p.z), [0xc0392b, 0xf5c518, 0x333333, 0xa02a20], 50);
  PFX.blast(new V3(p.x, 0.7 + Y(p.x, p.z), p.z), 1.6, 1.4);
  scorch(p.x, p.z);
  starBurst(c, 0xffb050, 30, 2.4, 0.45);
  ringPop(new V3(p.x, 0.1 + Y(p.x, p.z), p.z), 0xff8040, BARREL_RADIUS, 0.45, new V3(0, 1, 0));
  comicPop(new V3(p.x, 1.2 + Y(p.x, p.z), p.z), '#ffe14d', 'BOUM !');
  sfx.boom(1.2, c);
  if (renderer.xr.isPresenting) { haptic('left', 1, 250); haptic('right', 1, 250); }
  alertRoom(p.x, p.z);
  const reach = (x, y, z) => Math.hypot(x - p.x, z - p.z) < BARREL_RADIUS && hasLOS(c, _tmp.set(x, y, z));
  for (const e of liveEnemies()) if (reach(e.x, 1.2, e.z)) killEnemy(e, null, _tmp.set(e.x - p.x, 0, e.z - p.z).normalize().clone());
  for (const a of actors) if (a.alive && reach(a.head.x, a.head.y - 0.5, a.head.z)) { damageActor(a); damageActor(a); }
  for (const h of HS()) if (h.alive && reach(h.pos.x, 1.2, h.pos.z)) killHostage(h, 'Un otage a été pris dans l’explosion d’un baril.');
  for (const q of props) if (q.alive && q !== p && Math.hypot(q.x - p.x, q.z - p.z) < BARREL_RADIUS) destroyProp(q);
}
// grenades flash : trajectoire simulée au pas fixe, donc identique en rediffusion
function spawnGrenade(arr) {
  const mesh = holo(new THREE.SphereGeometry(0.05, 8, 6), 0xffffff, 0.5);
  scene.add(mesh);
  grenades.push({ p: new V3(arr[0], arr[1], arr[2]), v: new V3(arr[3], arr[4], arr[5]), t: 0, rest: false, mesh });
}
const _step = new V3(), _n = new V3(), _eye = new V3();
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
      const gy = Y(g.p.x, g.p.z) + 0.05;
      if (g.p.y < gy) { g.p.y = gy; g.v.y = Math.abs(g.v.y) * 0.3; g.v.x *= 0.6; g.v.z *= 0.6; if (g.v.lengthSq() < 0.05) g.rest = true; }
    }
    g.mesh.position.copy(g.p);
    if (g.t >= FLASH_FUSE) {
      _tmp.copy(g.p).setY(Math.max(g.p.y, Y(g.p.x, g.p.z) + 0.25));
      for (const e of liveEnemies()) {
        _eye.set(e.x, 1.68 + Y(e.x, e.z), e.z);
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
// trajectoire en cloche vers un point au sol
function lobVelocity(from, tx, tz) {
  const dx = tx - from.x, dz = tz - from.z, d = Math.hypot(dx, dz);
  const T = Math.max(0.45, Math.min(1.1, d / 8));
  return [dx / T, (0.2 - from.y + 0.5 * 9.8 * T * T) / T, dz / T];
}
function advanceGhost(a) {
  if (!a.alive) return;
  const f = a.rec.frames[a.cursor];
  if (!f) return;
  applyFrame(a, f);
  if (f.s) pendingShots.push([a, 'R', f.s === 2]);
  if (f.s2) pendingShots.push([a, 'L', f.s2 === 2]);
  if (f.fb) spawnGrenade(f.fb);
  if (f.cg !== undefined) placeCharge(doors[f.cg], a.head.x, a.head.z);
  if (f.fr) freeNear(a, FREE_DIST_LIVE);
  a.cursor++;
}
function sampleLive(a) {
  camera.getWorldPosition(a.head); camera.getWorldQuaternion(a.hq);
  playerGun.getWorldPosition(a.gun); playerGun.getWorldQuaternion(a.gq);
  playerGunL.getWorldPosition(a.gun2); playerGunL.getWorldQuaternion(a.gq2);
  if (!a.alive) return;
  const sR = guns.R.queued, sL = guns.L.queued, fb = throwQueued;
  guns.R.queued = guns.L.queued = false; throwQueued = null;
  const sv = silencer ? 2 : 1;   // 2 = tir au silencieux
  const f = { h: a.head.toArray(), q: a.hq.toArray(), g: a.gun.toArray(), gq: a.gq.toArray(), g2: a.gun2.toArray(), gq2: a.gq2.toArray(), s: sR ? sv : 0 };
  if (sL) f.s2 = sv;
  if (fb) f.fb = fb;
  if (chargeQueued !== null) { f.cg = chargeQueued; }
  if (freeQueued) f.fr = 1;
  liveRec.frames.push(f);
  if (sR) pendingShots.push([a, 'R', silencer]);
  if (sL) pendingShots.push([a, 'L', silencer]);
  if (fb) spawnGrenade(fb);
  if (chargeQueued !== null) placeCharge(doors[chargeQueued], a.head.x, a.head.z);
  if (freeQueued) freeNear(a, FREE_DIST_LIVE);
  chargeQueued = null; freeQueued = false;
}
// ---- agent autonome : suit le plan, attend le GO, lance sa flash, tire sur ce qu'il voit
function turnToward(a, yaw, pitch, rate) {
  let d = Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw));
  a.yaw += Math.max(-rate * DT, Math.min(rate * DT, d));
  a.pitch += Math.max(-rate * DT, Math.min(rate * DT, pitch - a.pitch));
  return Math.abs(d) + Math.abs(pitch - a.pitch);
}
function updateAI(a) {
  if (!a.alive) return;
  a.cooldown -= DT;
  // 1. ennemi en vue ?
  const fwdX = -Math.sin(a.yaw), fwdZ = -Math.cos(a.yaw);
  let best = null, bestD = Infinity;
  for (const e of liveEnemies()) {
    const dx = e.x - a.x, dz = e.z - a.z, dist = Math.hypot(dx, dz);
    if (dist > VIEW_DIST || dist >= bestD) continue;
    const free = a.k >= a.pts.length;     // plan terminé : l'agent surveille tout autour de lui
    // hors du champ de vision, sauf si cet ennemi est en train de le viser (il l'entend, se retourne)
    if (!free && !(e.target === a && e.seen > 0.25) && (dx * fwdX + dz * fwdZ) / dist < AI_FOV_COS) continue;
    if (!hasLOS(a.head, _eye.set(e.x, 1.3 + Y(e.x, e.z), e.z))) continue;
    best = e; bestD = dist;
  }
  if (best) {
    if (best !== a.target) { a.target = best; a.seen = 0; }
    a.seen += DT;
    const want = Math.atan2(-(best.x - a.x), -(best.z - a.z));
    const pitch = Math.atan2(1.25 - 1.68, bestD);
    const err = turnToward(a, want, pitch, 8);
    if (a.seen >= AI_REACT && a.cooldown <= 0 && err < 0.03) {
      a.cooldown = AI_COOLDOWN;
      aiPose(a);
      pendingShots.push([a, 'R']);
    }
    aiPose(a);
    return;                              // on s'arrête pour tirer
  }
  a.target = null; a.seen = 0;
  // 1 bis. une mine repérée (tout près, ou devant soi) : on la fait sauter de loin
  let mine = null, mineD = Infinity;
  for (const m of mines) {
    if (!m.alive) continue;
    const dx = m.x - a.x, dz = m.z - a.z, dist = Math.hypot(dx, dz);
    if (dist > 4.5 || dist >= mineD) continue;
    if (dist > 3 && (dx * fwdX + dz * fwdZ) / dist < AI_FOV_COS) continue;
    if (!hasLOS(a.head, _eye.set(m.x, 0.12 + Y(m.x, m.z), m.z))) continue;
    mine = m; mineD = dist;
  }
  if (mine) {
    // trop près pour tirer sans être pris dans le souffle : on recule d'abord
    if (mineD < MINE_KILL + 0.5) {
      const s = AI_SPEED * DT;
      a.x -= ((mine.x - a.x) / mineD) * s; a.z -= ((mine.z - a.z) / mineD) * s;
    }
    const want = Math.atan2(-(mine.x - a.x), -(mine.z - a.z));
    const err = turnToward(a, want, Math.atan2(0.04 - 1.68, mineD), 6);
    if (mineD >= MINE_KILL + 0.5 && a.cooldown <= 0 && err < 0.02) { a.cooldown = AI_COOLDOWN * 2; aiPose(a); pendingShots.push([a, 'R']); }
    aiPose(a);
    return;
  }
  // 1 ter. l'otage est à portée : on le libère
  if (HS().some((h) => h.alive && !h.freed && Math.hypot(a.x - h.pos.x, a.z - h.pos.z) < FREE_DIST_AI)) { freeNear(a, FREE_DIST_AI); aiPose(a); return; }
  // 2. suivre le plan
  const wp = a.pts[a.k];
  if (!wp) { if (a.pts.length > 1 && a.pts[a.pts.length - 1].aim) faceAim(a, a.pts[a.pts.length - 1].aim); aiPose(a); return; }
  if (a.pause > 0) { a.pause -= DT; if (wp.aim) faceAim(a, wp.aim); aiPose(a); return; }
  const dx = wp.x - a.x, dz = wp.z - a.z, d = Math.hypot(dx, dz);
  if (d > 0.04) {
    const s = Math.min(d, (alertTick === null ? 1.4 : AI_SPEED) * DT);   // discret tant que personne n'est alerté
    // une porte verrouillée barre le chemin : charge posée, on recule un peu et on attend
    const nx = a.x + (dx / d) * s, nz = a.z + (dz / d) * s;
    const ld = doors.find((o) => o.locked && nx > o.box.minX - 0.45 && nx < o.box.maxX + 0.45 && nz > o.box.minZ - 0.45 && nz < o.box.maxZ + 0.45);
    if (ld) {
      if (!charges.some((c) => c.d === ld)) placeCharge(ld, a.x, a.z);
      turnToward(a, Math.atan2(-(ld.x - a.x), -(ld.z - a.z)), 0, 6);
      aiPose(a);
      return;
    }
    a.x = nx; a.z = nz;
    if (wp.aim) faceAim(a, wp.aim); else turnToward(a, Math.atan2(-dx, -dz), 0, 6);
    aiPose(a);
    return;
  }
  // arrivé au point
  if (wp.aim) faceAim(a, wp.aim);
  if (wp.hold && !wp._done) {
    const need = a.holdsDone + 1;
    if (goCount < need) { a.waiting = true; aiPose(a); return; }
    a.waiting = false; a.holdsDone++;
  }
  if (wp.flash && !a.thrown && wp.aim) {
    a.thrown = true;
    aiPose(a);
    spawnGrenade([a.head.x, 1.5, a.head.z, ...lobVelocity({ x: a.head.x, y: 1.5, z: a.head.z }, wp.aim[0], wp.aim[1])]);
    a.pause = FLASH_FUSE + 0.1;          // on attend la détonation avant d'entrer
    a.k++;
    return;
  }
  a.k++;
  aiPose(a);
}
function faceAim(a, aim) { turnToward(a, Math.atan2(-(aim[0] - a.x), -(aim[1] - a.z)), 0, 6); }
function updateEnemies() {
  for (const e of enemies) {
    if (e.reinf && !e.active && (e.wave ? firstFreeTick !== null && tick >= firstFreeTick + e.delay : alertTick !== null && tick >= alertTick + e.delay)) {
      e.active = true; e.g.visible = true; e.rushing = true; e.alertTick = tick;
      if (alertTick === null) alertTick = tick;
      if (!enemies.some((o) => o.reinf && o !== e && o.active && o.alive)) sfx.reinf();
    }
    if (!e.active || !e.alive) continue;
    if (e.rushing) {
      const tgt = e.route ? e.route[e.ri] : e.to;
      const dx = tgt[0] - e.x, dz = tgt[1] - e.z, d = Math.hypot(dx, dz);
      if (d < 0.05) { if (e.route && e.ri < e.route.length - 1) e.ri++; else e.rushing = false; }
      else { const s = Math.min(d, 3.2 * DT); e.x += (dx / d) * s; e.z += (dz / d) * s; e.yaw = Math.atan2(-dx, -dz); }
      if (e.door && !e.door.open && Math.hypot(e.x - e.door.x, e.z - e.door.z) < 1.2) { e.door.locked = false; if (e.door.lockMesh) e.door.lockMesh.visible = false; openDoor(e.door); }
      e.g.position.set(e.x, 0 + Y(e.x, e.z), e.z);
    } else if (e.pts && e.alertTick === null && !(e.susp > 0)) {
      e.ptime += DT;
      [e.x, e.z, e.yaw] = patrolPos(e, e.ptime);
    } else if (e.wR && e.alertTick === null && e.stun <= 0 && !e.target && !(e.susp > 0)) {
      wander(e);
    } else e.walking = false;
    if (e.stun > 0) {
      e.stun -= DT;
      e.g.rotation.z = Math.sin(tick * 0.5) * 0.12;
      if (e.stun <= 0) { e.g.rotation.z = 0; e.eyes.material.color.setHex(0xff8090); }
      continue;
    }
    // ouïe : un agent qui marche vite à moins de 3,2 m (dans la même pièce) éveille les soupçons
    if (e.alertTick === null) {
      let heard = null;
      for (const a of actors) {
        if (!a.alive || a.ppx === undefined) continue;
        const d = Math.hypot(a.head.x - e.x, a.head.z - e.z);
        if (d > 3.2) continue;
        const sp = Math.hypot(a.head.x - a.ppx, a.head.z - a.ppz) / DT;
        if (sp < 1.6) continue;                                   // en marchant lentement, on passe inaperçu
        if (d > 1.6 && roomOf(a.head.x, a.head.z) !== roomOf(e.x, e.z)) continue;
        heard = a; break;
      }
      if (heard) { e.susp += DT; e.heard = [heard.head.x, heard.head.z]; }
      else e.susp = Math.max(0, e.susp - DT * 0.35);
      if (e.susp > 0 && e.heard) {
        turnEnemyToward(e, e.heard[0], e.heard[1], 2.5);
        e.walking = false; e.wTarget = null; e.wPause = Math.max(e.wPause || 0, 0.8);
      }
      if (e.susp >= 1.1) alertEnemy(e, e.heard[0], e.heard[1]);
    }
    _eye.set(e.x, 1.68 + Y(e.x, e.z), e.z);
    const fwdX = -Math.sin(e.yaw), fwdZ = -Math.cos(e.yaw);
    let best = null, bestD = Infinity;
    const cands = firstFreeTick !== null && !L.safeHostages ? actors.concat(HS().filter((h) => h.freed && h.alive && !h.safe)) : actors;
    for (const a of cands) {
      if (!a.alive) continue;
      const dx = a.head.x - e.x, dz = a.head.z - e.z;
      const dist = Math.hypot(dx, dz) * (a.isHostage ? 1.25 : 1);   // ils visent d'abord les agents
      if (dist > VIEW_DIST || dist >= bestD) continue;
      if (e.alertTick === null && (dx * fwdX + dz * fwdZ) / dist < FOV_COS) continue;
      if (!hasLOS(_eye, a.head)) continue;
      best = a; bestD = dist;
    }
    e.cooldown -= DT;
    if (!best) {
      e.target = null; e.seen = 0; e.strafeLeft = 0;
      // alerté sans rien voir : il se tourne vers l'origine du bruit
      if (e.alertTick !== null && e.lastKnown && !e.rushing) turnEnemyToward(e, e.lastKnown[0], e.lastKnown[1], 3);
      continue;
    }
    if (best !== e.target) { e.target = best; e.seen = 0; e.need = e.alertTick === null ? L.surprise : e.react; }
    e.seen += DT;
    if (e.alertTick === null) alertEnemy(e, best.head.x, best.head.z);   // le guetteur seul est alerté ; la pièce l'est au premier coup de feu
    e.lastKnown = [best.head.x, best.head.z];
    const want = Math.atan2(-(best.head.x - e.x), -(best.head.z - e.z));
    let diff = want - e.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    e.yaw += Math.max(-4 * DT, Math.min(4 * DT, diff));
    // au combat : pas de côté de temps en temps (rythme tiré de la graine)
    if (!e.rushing && e.seen > 0.25) {
      e.strafeT -= DT;
      if (e.strafeLeft > 0) {
        e.strafeLeft -= DT;
        let px = -(best.head.z - e.z), pz = best.head.x - e.x;
        const pl = Math.hypot(px, pz) || 1; px /= pl; pz /= pl;
        if (e.guard && Math.hypot(e.x - e.home[0], e.z - e.home[1]) > 0.7) e.strafeDir = -Math.sign((e.x - e.home[0]) * px + (e.z - e.home[1]) * pz) || 1;
        const [cx, cz] = collide(e.x + px * e.strafeDir * 1.3 * DT, e.z + pz * e.strafeDir * 1.3 * DT, 0.3);
        if (roomOf(cx, cz) === roomOf(e.x, e.z)) { e.x = cx; e.z = cz; } else e.strafeLeft = 0;
      } else if (e.strafeT <= 0) {
        e.strafeDir = e.crng() < 0.5 ? -1 : 1;
        e.strafeLeft = 0.45 + e.crng() * 0.4;
        e.strafeT = 1.3 + e.crng() * 1.2;
      }
    }
    if (e.seen >= e.need && e.cooldown <= 0 && Math.abs(diff) < 0.35) {
      e.cooldown = ENEMY_COOLDOWN;
      const muzzle = new V3(e.x, 1.43 + Y(e.x, e.z), e.z).add(new V3(0.05, 0, -0.45).applyAxisAngle(new V3(0, 1, 0), e.yaw));
      const aimAt = new V3(best.head.x, best.head.y - 0.35, best.head.z);
      spawnBullet(muzzle, aimAt.sub(muzzle).normalize(), BULLET_ENEMY, 'enemy', e, 0xff3355);
      e.shots = (e.shots || 0) + 1;     // l'éclair est dessiné au bout du vrai canon (voir la boucle d'affichage)
      sfx.enemyShot(muzzle);
      alertRoom(e.x, e.z, best.head.x, best.head.z);
    }
  }
}
function turnEnemyToward(e, x, z, rate) {
  const want = Math.atan2(-(x - e.x), -(z - e.z));
  e.yaw += Math.max(-rate * DT, Math.min(rate * DT, Math.atan2(Math.sin(want - e.yaw), Math.cos(want - e.yaw))));
}
// flânerie : quelques pas autour du poste, une pause, un regard alentour (déterministe grâce à la graine)
function wander(e) {
  if (e.wPause > 0) {
    e.wPause -= DT;
    e.walking = false;
    let d = Math.atan2(Math.sin(e.wLook - e.yaw), Math.cos(e.wLook - e.yaw));
    e.yaw += Math.max(-1.5 * DT, Math.min(1.5 * DT, d));
    e.g.rotation.y = e.yaw;
    if (e.wPause <= 0) {
      // nouvelle destination dans le rayon, sans traverser un mur ni un meuble
      for (let k = 0; k < 6; k++) {
        const a = e.wrng() * Math.PI * 2, r = e.wR * (0.3 + 0.7 * e.wrng());
        const tx = e.home[0] + Math.cos(a) * r, tz = e.home[1] + Math.sin(a) * r;
        const [cx, cz] = collide(tx, tz, 0.3);
        if (Math.hypot(cx - tx, cz - tz) > 0.01 || roomOf(tx, tz) !== roomOf(e.home[0], e.home[1])) continue;
        if (!segmentClear({ x: e.x, z: e.z }, { x: tx, z: tz })) continue;
        e.wTarget = [tx, tz];
        break;
      }
      if (!e.wTarget) e.wPause = 1;
    }
    return;
  }
  if (!e.wTarget) return;
  const dx = e.wTarget[0] - e.x, dz = e.wTarget[1] - e.z, d = Math.hypot(dx, dz);
  if (d < 0.03) {
    e.wTarget = null; e.walking = false;
    e.wPause = 1.5 + e.wrng() * 3;
    e.wLook = e.baseYaw + (e.wrng() - 0.5) * 2.2;  // regarde autour de sa direction de garde
    return;
  }
  const st = Math.min(d, 0.65 * DT);
  e.x += (dx / d) * st; e.z += (dz / d) * st;
  const want = Math.atan2(-dx, -dz);
  e.yaw += Math.max(-3 * DT, Math.min(3 * DT, Math.atan2(Math.sin(want - e.yaw), Math.cos(want - e.yaw))));
  e.g.position.set(e.x, 0 + Y(e.x, e.z), e.z); e.g.rotation.y = e.yaw;
  e.walking = true;
}
function openDoor(d) { d.open = true; applyLook(); sfx.door(new V3(d.x, 1 + Y(d.x, d.z), d.z)); }
const playing = () => state === 'running' || state === 'replay';
function simStep() {
  tick++;
  for (const e of enemies) { e.px = e.x; e.pz = e.z; e.pyaw = e.yaw; }
  for (const a of actors) { a.ppx = a.head.x; a.ppz = a.head.z; }
  if (replayGo.length) goCount = replayGo.filter((t) => t <= tick).length;
  pendingShots = [];
  for (const a of actors) if (a.kind === 'ghost') advanceGhost(a);
  if (liveActor) sampleLive(liveActor);
  for (const a of actors) if (a.kind === 'ai') updateAI(a);
  // GO automatique en mode observateur : quand toute l'équipe encore debout est en position
  if (autoGo) {
    const team = actors.filter((a) => a.alive && a.kind === 'ai');
    const waiting = team.filter((a) => a.waiting);
    const stillMoving = team.filter((a) => !a.waiting && a.pts.slice(a.k).some((w) => w.hold));
    if (waiting.length && !stillMoving.length) goCount++;
  }
  for (const d of doors) {
    if (d.open) continue;
    if (!d.locked && actors.some((a) => a.alive && Math.hypot(a.head.x - d.x, a.head.z - d.z) < DOOR_RADIUS)) openDoor(d);
  }
  for (const [a, side, sil] of pendingShots) if (a.alive) fire(a, side, sil);
  updateBullets();
  if (!playing()) return;
  updateGrenades();
  updateCharges();
  checkMines();
  if (!playing()) return;
  updateHostageEscort();
  if (!playing()) return;
  updateEnemies();
  updatePickups();
  if (!playing()) return;
  for (const h of HS()) {
    const guard = h.guard;
    if (!guard || !playing() || L.safeHostages) continue;
    if (guard.alertTick !== null && guard.alive && guard.stun <= 0 && h.alive && !h.freed && (tick - guard.alertTick) * DT >= L.exec + timeBank) {
      tracer(new V3(guard.x, 1.3 + Y(guard.x, guard.z), guard.z), new V3(h.pos.x, 0.9 + Y(h.pos.x, h.pos.z), h.pos.z), 0xff3b3b);
      sfx.enemyShot(new V3(guard.x, 1.4 + Y(guard.x, guard.z), guard.z));
      guard.shots = (guard.shots || 0) + 1;
      killHostage(h, 'Un garde a exécuté son otage : l’assaut a été trop lent.');
    }
  }
  if (!playing()) return;
  const pendingReinf = enemies.some((e) => e.reinf && !e.active) && alertTick !== null;
  if (!liveActor && state === 'running' || state === 'replay' && autoGo) {
    const waitingReinf = enemies.some((e) => e.reinf && !e.active && (e.wave ? firstFreeTick !== null : alertTick !== null));
    const busy = actors.some((a) => a.alive && (a.k < a.pts.length || a.pause > 0 || a.target)) || grenades.length || charges.length || waitingReinf || HS().some((h) => h.moving);
    idleTicks = busy ? 0 : idleTicks + 1;
    if (idleTicks > 240) return endRun('fail', firstFreeTick !== null ? 'Le plan est terminé, mais l’otage n’a pas été ramené à la zone d’extraction.' : 'Le plan est terminé, mais personne n’a libéré l’otage.');
  }
  void pendingReinf;
  if (tick >= MAX_TICKS) endRun('fail', 'Temps écoulé.');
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
let deskSide = 'L';
function tryShoot(side) {
  if (!liveActor || !liveActor.alive) return;
  if (!side) side = deskSide = deskSide === 'R' ? 'L' : 'R';   // à l'écran : les deux pistolets tirent à tour de rôle
  const g = guns[side];
  if (g.reloadT > 0 || g.ammo <= 0) { sfx.empty(); tryReload(side); return; }
  g.ammo--;
  g.queued = true;
  g.recoil = 1;
  haptic(g.hand, 0.8, 60);
  if (g.ammo === 0) setTimeout(() => tryReload(side), 150);   // rechargement automatique à vide
}
function tryReload(side) {
  if (state !== 'running') return;
  for (const k of side ? [side] : ['R', 'L']) {
    const g = guns[k];
    if (g.reloadT > 0 || g.ammo === magSize()) continue;
    g.reloadT = reloadTime();
    sfx.reload();
  }
}
function queueThrow(origin, vel) {
  if (state !== 'running' || flashes <= 0 || !liveActor || !liveActor.alive) return;
  flashes--;
  throwQueued = [origin.x, origin.y, origin.z, vel.x, vel.y, vel.z];
}
function act(action) {
  ensureAudio();
  switch (state) {
    case 'intro':
      if (action === 'primary' && charsReady) { document.getElementById('intro').style.display = 'none'; enterPlan(); }
      break;
    case 'plan':
      if (action === 'launch') launch();
      break;
    case 'running':
      if (action === 'primary') tryShoot(renderer.xr.isPresenting ? 'R' : null);
      else if (action === 'primaryL') tryShoot('L');
      else if (action === 'reload') tryReload();
      else if (action === 'silencer') toggleSilencer();
      else if (action === 'charge') { const d = nearLockedDoor(); if (d) chargeQueued = doors.indexOf(d); }
      else if (action === 'free') { if (nearHostage()) freeQueued = true; }
      else if (action === 'go' && liveActor) { goCount++; liveRec.goTicks.push(tick + 1); sfx.go(); }
      else if (action === 'back') enterPlan();
      break;
    case 'ended':
      if (action === 'back') enterPlan();
      else if (action === 'replay') startReplay();
      else if (action === 'next' && endInfo.kind === 'win' && levelIdx < LEVELS.length - 1) loadLevel(levelIdx + 1);
      break;
    case 'replay':
    case 'replayEnd':
      if (action === 'replay') startReplay();
      else if (action === 'back') enterPlan();
      break;
  }
}

// ---------------------------------------------------------------- entrées bureau
const keys = {};
const mouseNDC = new THREE.Vector2(9, 9);
const _ray = new THREE.Raycaster();
function groundPoint(origin, dir) {
  if (dir.y > -1e-3) return null;
  // étages : on vise d'abord la dalle la plus haute sous le pointeur
  const lv = [...new Set((L.heights || []).map((p) => p.h))].sort((a, b) => b - a);
  for (const h of lv) {
    const p = origin.clone().addScaledVector(dir, (h - origin.y) / dir.y);
    if (Math.abs(Y(p.x, p.z) - h) < 0.05) return p;
  }
  const t = -origin.y / dir.y;
  return origin.clone().addScaledVector(dir, t);
}
function updateDesktopReticle() {
  if (state !== 'plan' || renderer.xr.isPresenting) return;
  _ray.setFromCamera(mouseNDC, camera);
  const p = groundPoint(_ray.ray.origin, _ray.ray.direction);
  reticleValid = !!p;
  if (p) reticlePos.copy(p);
}
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.repeat) return;
  if (state === 'plan') {
    const k = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
    if (k !== undefined) planSelect(k);
    else if (e.code === 'KeyP') panelAction(`play:${selected}`);
    else if (e.code === 'KeyO') panelAction('play:3');
    else if (e.code === 'Tab') { e.preventDefault(); planSelect(selected + 1); }
    else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); act('launch'); }
    else if (e.code === 'KeyG') planToggleHold();
    else if (e.code === 'KeyF') planToggleFlash();
    else if (e.code === 'Backspace') { e.preventDefault(); planUndo(); }
    else if (e.code === 'Delete' || e.code === 'KeyC') planClear();
    return;
  }
  const map = { KeyG: 'go', KeyH: 'go', KeyR: 'back', KeyN: 'replay', KeyE: 'reload', KeyV: 'silencer', KeyB: 'charge', KeyL: 'free', Space: 'primary', Escape: 'back', Enter: 'next' };
  if (map[e.code]) { e.preventDefault(); act(map[e.code]); }
  if (e.code === 'KeyF') {
    const o = camera.getWorldPosition(new V3());
    const d = camera.getWorldDirection(new V3());
    o.addScaledVector(d, 0.3);
    queueThrow(o, d.multiplyScalar(8).add(new V3(0, 2.5, 0)));
  }
});
addEventListener('keyup', (e) => (keys[e.code] = false));
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
renderer.domElement.addEventListener('mousemove', (e) => {
  mouseNDC.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
});
renderer.domElement.addEventListener('mousedown', (e) => {
  if (renderer.xr.isPresenting) return;
  ensureAudio();
  if (state === 'plan') {
    updateDesktopReticle();
    if (!reticleValid) return;
    if (e.button === 0) planAdd(reticlePos.x, reticlePos.z);
    else if (e.button === 2) planAim(reticlePos.x, reticlePos.z);
    return;
  }
  if (state === 'running' && liveActor) {
    if (document.pointerLockElement !== renderer.domElement) { renderer.domElement.requestPointerLock(); return; }
    if (e.button === 0) { deskHeld = true; guns.R.autoT = 1 / (W_().auto || 1); }
    act('primary');
  }
});
let deskHeld = false;
addEventListener('mouseup', (e) => { if (e.button === 0) deskHeld = false; });
document.getElementById('intro').addEventListener('click', () => act('primary'));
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
  return (state === 'running' && liveActor && liveActor.alive) || ((state === 'replay' || state === 'replayEnd' || (state === 'running' && !liveActor)));
}
const _h0 = new V3();
function moveHead(dx, dz) {
  const h = camera.getWorldPosition(_h0);
  const free = !liveActor || state !== 'running';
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
  if (liveActor && state === 'running') camera.position.y += ((keys.KeyC || keys.ControlLeft ? 0.95 : 1.65) - camera.position.y) * Math.min(1, dt * 12);
  if (!f && !s) return;
  const y = rig.rotation.y, sp = MOVE_SPEED * dt * (keys.ShiftLeft ? 0.5 : 1) * (liveActor ? 1 : 3);
  moveHead((-Math.sin(y) * f + Math.cos(y) * s) * sp, (-Math.cos(y) * f - Math.sin(y) * s) * sp);
}

// ---------------------------------------------------------------- aide des manettes (VR)
let helpVisible = true, lastHelpKey = '';
function makeHelpPanel() {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 380;
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.077), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false }));
  m.renderOrder = 11;
  m.position.set(0, 0.075, 0.03);
  m.rotation.x = -0.75;
  m.userData = { c, tex };
  return m;
}
const helpPanels = { left: makeHelpPanel(), right: makeHelpPanel() };
function helpLabels() {
  const L = (rows) => ({ title: 'MAIN GAUCHE', rows }), R = (rows) => ({ title: 'MAIN DROITE', rows });
  if (state === 'plan') return {
    left: L([['X', 'lancer l’assaut'], ['Y', 'annuler le dernier point'], ['Y maintenu', 'effacer cet agent'], ['Gâchette', 'agent suivant'], ['Clic stick', 'masquer l’aide']]),
    right: R([['Gâchette', 'tableau : cliquer · maquette : point'], ['Grip', 'viser ici'], ['A', 'attendre le GO ici'], ['B', 'flash ici (vers la visée)'], ['Stick', 'tourner']]),
  };
  if (state === 'running' && liveActor) return {
    left: L([['Gâchette', `tirer (${guns.L.reloadT > 0 ? '…' : guns.L.ammo + '/' + magSize()})`], ['Grip', `flash : serrer, lancer (${flashes})`], ['X', 'charge sur une porte verrouillée'], ['Stick', 'se déplacer'], ['Y', 'retour au plan'], ['Clic stick', 'masquer l’aide']]),
    right: R([['Gâchette', `tirer (${guns.R.reloadT > 0 ? '…' : guns.R.ammo + '/' + magSize()})`], ['A', 'GO ! (l’équipe part)'], ['B', silencer ? 'silencieux : ôter' : 'silencieux : visser'], ['Grip', 'recharger les deux'], ['Stick', 'tourner']]),
  };
  return {
    left: L([['Stick', 'se déplacer'], ['X', state === 'running' ? '—' : 'revoir l’assaut'], ['Y', 'retour au plan'], ['Clic stick', 'masquer l’aide']]),
    right: R([['Stick', 'tourner']]),
  };
}
function drawControllerIcon(g, hand, x, y) {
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
    } else {
      c.add(heldFlash);
      c.add(playerGunL);
      c.add(wristHud);
      playerGunL.position.set(0, -0.02, 0.05);
      playerGunL.rotation.set(0, 0, 0);
    }
    c.add(helpPanels[e.data.handedness === 'right' ? 'right' : 'left']);
  });
  c.addEventListener('disconnected', () => { c.userData.src = null; });
  return c;
});
renderer.xr.addEventListener('sessionstart', () => {
  ensureAudio();
  document.getElementById('intro').style.display = 'none';
  setTimeout(() => { if (state === 'intro' || state === 'plan') enterPlan(); }, 300);
});
renderer.xr.addEventListener('sessionend', () => {
  gunToDesktop(); camera.position.set(0, 1.65, 0);
  if (state === 'plan') placePlanView();
});
let snapReady = true;
const _fw = new V3(), _cp = new V3(), _cd = new V3(), _cq = new THREE.Quaternion();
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
      if (state === 'plan') {
        // rayon de la manette droite sur la maquette
        c.getWorldPosition(_cp); c.getWorldQuaternion(_cq);
        _cd.set(0, 0, -1).applyQuaternion(_cq);
        const ph = panelRayHit(_cp, _cd);
        const hov = ph ? ph.action : null;
        if (hov !== panelHover) { panelHover = hov; panelDirty = true; if (hov) haptic('right', 0.2, 15); }
        const p = ph ? null : groundPoint(_cp, _cd);
        reticleValid = !!p;
        if (p) reticlePos.copy(p);
        if (edge(0)) { if (ph) panelAction(ph.action); else if (reticleValid) planAdd(reticlePos.x, reticlePos.z); }
        if (edge(1) && reticleValid) planAim(reticlePos.x, reticlePos.z);
        if (edge(4)) planToggleHold();
        if (edge(5)) planToggleFlash();
      } else {
        guns.R.held = pressed(0); if (edge(0)) guns.R.autoT = 1 / (W_().auto || 1);
        if (edge(0)) act('primary');
        if (edge(1)) act('reload');
        if (edge(4)) act(state === 'ended' ? 'next' : 'go');
        if (edge(5) && state === 'running' && liveActor) act('silencer');
      }
      const ax = gp.axes[2] || 0;
      if (Math.abs(ax) > 0.7 && snapReady) {
        snapReady = false;
        const h0 = camera.getWorldPosition(new V3());
        rig.rotation.y -= Math.sign(ax) * Math.PI / 6;
        rig.updateMatrixWorld(true);
        rig.position.add(h0.sub(camera.getWorldPosition(new V3())));
      } else if (Math.abs(ax) < 0.3) snapReady = true;
    } else {
      const p = c.getWorldPosition(new V3());
      c.userData.hist.push({ p, t: now });
      while (c.userData.hist.length > 8) c.userData.hist.shift();
      if (state === 'plan') {
        if (edge(0)) planSelect(selected + 1);
        if (edge(4)) act('launch');
        if (edge(5)) { c.userData.yDown = now; c.userData.yLong = false; }
        if (pressed(5) && !c.userData.yLong && now - c.userData.yDown > 1200) { c.userData.yLong = true; planClear(); haptic('left', 1, 200); }
        if (released(5) && !c.userData.yLong) planUndo();
      } else {
        guns.L.held = pressed(0); if (edge(0)) guns.L.autoT = 1 / (W_().auto || 1);
        if (edge(0)) act('primaryL');
        if (edge(1) && state === 'running' && flashes > 0 && liveActor) heldFlash.visible = true;
        if (released(1) && heldFlash.visible) {
          heldFlash.visible = false;
          const h = c.userData.hist, a = h[0], b = h[h.length - 1];
          const secs = Math.max(0.016, (b.t - a.t) / 1000);
          const vel = b.p.clone().sub(a.p).divideScalar(secs).multiplyScalar(1.4);
          if (vel.length() > 14) vel.setLength(14);
          queueThrow(p, vel);
        }
        if (edge(4)) act(state === 'running' && liveActor ? 'charge' : 'replay');
        if (edge(5)) act('back');
        const x = gp.axes[2] || 0, y = gp.axes[3] || 0;
        if (canMove() && Math.hypot(x, y) > 0.15) {
          camera.getWorldDirection(_fw); _fw.y = 0; _fw.normalize();
          const sp = MOVE_SPEED * dt * (liveActor ? 1 : 3);
          moveHead((_fw.x * -y + -_fw.z * x) * sp, (_fw.z * -y + _fw.x * x) * sp);
        }
      }
      if (edge(3)) helpVisible = !helpVisible;
    }
    // libérer l'otage : toucher le bouton avec l'une ou l'autre main
    if (state === 'running' && liveActor && freeBtn.visible && c.getWorldPosition(_cp).distanceTo(freeBtn.getWorldPosition(_tmp)) < 0.2) { act('free'); haptic(c.userData.hand, 1, 80); }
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
// en VR, pendant l'assaut, plus de panneau devant les yeux : une montre au poignet gauche
// (vie, munitions, temps, alerte) et, pour les messages importants, une courte bulle en bas du champ de vision
const wristCanvas = document.createElement('canvas');
wristCanvas.width = 512; wristCanvas.height = 300;
const wristTex = new THREE.CanvasTexture(wristCanvas);
const wristHud = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.0645), new THREE.MeshBasicMaterial({ map: wristTex, transparent: true, depthTest: false }));
wristHud.renderOrder = 11;
wristHud.position.set(0, 0.03, 0.14);
wristHud.rotation.x = -0.95;
wristHud.visible = false;
const toastCanvas = document.createElement('canvas');
toastCanvas.width = 1024; toastCanvas.height = 120;
const toastTex = new THREE.CanvasTexture(toastCanvas);
const toast = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.049), new THREE.MeshBasicMaterial({ map: toastTex, transparent: true, depthTest: false, opacity: 0 }));
toast.position.set(0, -0.33, -0.9); toast.rotation.x = -0.35; toast.renderOrder = 11;
camera.add(toast);
let toastT = 0, toastMsg = '', lastWrist = '';
function showToast(msg, warn) {
  if (!msg || msg === toastMsg) return;
  toastMsg = msg; toastT = 2.6;
  const g = toastCanvas.getContext('2d');
  g.clearRect(0, 0, 1024, 120);
  g.font = 'bold 46px system-ui, sans-serif';
  const w = Math.min(1000, g.measureText(msg).width + 60);
  g.fillStyle = 'rgba(2,8,18,0.78)';
  g.beginPath(); g.roundRect(512 - w / 2, 10, w, 100, 50); g.fill();
  g.strokeStyle = warn ? '#ff6b6b' : '#4ade80'; g.lineWidth = 4; g.stroke();
  g.fillStyle = warn ? '#ffb4b4' : '#d8ffe6'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(msg, 512, 62, 960);
  toastTex.needsUpdate = true;
}
// le garde le plus pressé (otage pas encore libéré) : [garde, secondes restantes]
function hostageDanger() {
  let best = null, left = Infinity;
  for (const h of HS()) {
    const g = h.guard;
    if (L.safeHostages || !g || g.alertTick === null || !g.alive || !h.alive || h.freed) continue;
    const l = L.exec + timeBank - (tick - g.alertTick) * DT;
    if (l < left) { left = l; best = g; }
  }
  return best ? [best, Math.max(0, left)] : null;
}
function escortInfo() {
  const fol = HS().filter((h) => h.freed && h.alive && !h.safe);
  if (!L.exit || !fol.length) return null;
  const d = Math.max(...fol.map((h) => Math.hypot(h.pos.x - L.exit.x, h.pos.z - L.exit.z)));
  return { d, n: fol.length, h: fol[0] };
}
function updateWrist(dt, force = false) {
  const on = (renderer.xr.isPresenting || force) && state === 'running' && liveActor;
  wristHud.visible = !!on;
  toastT = on ? Math.max(0, toastT - dt) : 0;
  toast.material.opacity = Math.min(1, toastT * 2);
  toast.visible = toastT > 0;
  if (!on) { toastMsg = ''; return; }
  const danger = hostageDanger();
  const alertTxt = danger ? `OTAGE EN DANGER ${danger[1].toFixed(0)} s` : enemies.some((e) => e.wave && e.active && e.alive) ? 'CONTRE-ATTAQUE' : alarm.on ? 'ALARME' : alertTick !== null ? 'ALERTE' : 'discrétion';
  const ei = escortInfo();
  const esc = ei ? `extraction : ${ei.d.toFixed(0)} m` : nHost > 1 ? `otages libérés ${HS().filter((h) => h.freed).length}/${nHost}` : '';
  const key = [liveActor.hp, guns.L.ammo, guns.R.ammo, guns.L.reloadT > 0, guns.R.reloadT > 0, flashes, silencer, alertTxt, esc, Math.floor(tick * DT), liveEnemies().length, runMoney].join('|');
  if (key !== lastWrist) {
    lastWrist = key;
    const g = wristCanvas.getContext('2d');
    g.clearRect(0, 0, 512, 300);
    g.fillStyle = 'rgba(2,8,18,0.85)';
    g.beginPath(); g.roundRect(0, 0, 512, 300, 34); g.fill();
    g.strokeStyle = 'rgba(34,211,238,0.6)'; g.lineWidth = 4; g.stroke();
    g.textBaseline = 'middle';
    g.font = 'bold 64px system-ui'; g.fillStyle = '#ff5a6e';
    g.fillText('♥'.repeat(Math.max(0, liveActor.hp)) + '♡'.repeat(Math.max(0, maxHpLive() - liveActor.hp)) + `   ${runMoney ? '+' + runMoney + ' €' : ''}`, 28, 62);
    g.font = 'bold 44px system-ui'; g.fillStyle = '#ffffff'; g.textAlign = 'right';
    g.fillText(`${(tick * DT).toFixed(0)} s`, 484, 62);
    g.textAlign = 'left'; g.fillStyle = '#bdf4ff'; g.font = 'bold 46px system-ui';
    const am = (s) => guns[s].reloadT > 0 ? '…' : guns[s].ammo;
    g.fillText(`G ${am('L')} · D ${am('R')} · ✶${flashes}${silencer ? ' · SIL' : ''}`, 28, 140);
    g.font = 'bold 40px system-ui'; g.fillStyle = danger || alertTick !== null ? '#ff6b6b' : '#7dd3a8';
    g.fillText(alertTxt, 28, 208, 460);
    g.font = '34px system-ui'; g.fillStyle = '#a7f3d0';
    g.fillText(esc || `ennemis ${liveEnemies().length}`, 28, 262, 460);
    wristTex.needsUpdate = true;
  }
}
let lastHud = '', lastWarn = '', lastHint = '';
function hudLines() {
  const vr = renderer.xr.isPresenting;
  const act_ = enemies.filter((e) => e.active);
  const alive = act_.filter((e) => e.alive).length;
  const reinfIn = enemies.some((e) => e.reinf && e.active && e.alive);
  const waveIn = enemies.some((e) => e.wave && e.active && e.alive);
  const dg = hostageDanger();
  const alert = dg
    ? `⚠ OTAGE EN DANGER : ${dg[1].toFixed(1)} s${dg[0].stun > 0 ? ' (garde aveuglé)' : ''}`
    : waveIn ? '⚠ CONTRE-ATTAQUE' : alarm.on && playing() ? '⚠ ALARME — des renforts arrivent' : reinfIn ? '⚠ RENFORTS EN APPROCHE' : alertTick !== null ? '⚠ ALERTE' : 'Discrétion';
  // indication contextuelle pour le joueur
  let hint = '';
  if (liveActor && state === 'running') {
    const ei = escortInfo(), left = HS().filter((h) => h.alive && !h.freed).length;
    if (nearHostage()) hint = vr ? '➜ Touchez le bouton vert pour libérer l’otage' : '➜ L : libérer l’otage';
    else if (ei && left) hint = `➜ ${ei.n > 1 ? 'Deux otages vous suivent' : 'Un otage suit'} · il en reste ${left} à trouver`;
    else if (ei) {
      const ld = ei.h.leader;
      hint = `➜ Ramenez ${ei.n > 1 ? 'les otages' : 'l’otage'} à l’EXTRACTION (verte) · ${ei.d.toFixed(0)} m · ${ld === liveActor || (ld && ld.isHostage) ? 'il vous suit' : ld ? 'il suit ' + AGENTS[ld.i].name : 'il attend'}`;
    } else if (nHost > 1 && HS().some((h) => h.freed) && left) hint = `➜ Un otage libéré · il en reste ${left} à trouver`;
    else if (false) hint = vr ? '➜ Touchez le bouton vert pour libérer l’otage' : '➜ L : libérer l’otage';
    else if (nearLockedDoor()) hint = vr ? '➜ Porte verrouillée : tirez dans la serrure ou X : poser une charge' : '➜ Porte verrouillée : tirez dans la serrure ou B : poser une charge';
    else if (liveEnemies().length === 0 && HS().some((h) => h.alive && !h.freed)) hint = '➜ Plus d’ennemis : trouvez et libérez l’otage';
  }
  const team = actors.filter((a) => a.kind === 'ai').map((a) => `${AGENTS[a.i].name}${!a.alive ? ' ✕' : a.waiting ? ' ⏸' : ''}`).join(' · ');

  switch (state) {
    case 'intro': return ['BREACH', 'Cliquez pour commencer'];
    case 'plan': return [
      `ÉDITION : Agent ${selected + 1} · ${AGENTS[selected].name}`,
      planMsgT > 0 ? planMsg : 'Clic : ajouter un point · clic droit : viser ce point',
      'G : attendre le GO ici · F : flash ici · ⌫ : annuler le dernier point',
    ];
    case 'running':
      if (!liveActor) return [`▶ SIMULATION ${(tick * DT).toFixed(1)} s · Ennemis ${alive}/${act_.length}`, alert, team, vr ? 'Y : retour au plan' : 'R : retour au plan'];
      return [
        `● ASSAUT ${(tick * DT).toFixed(1)} s · vous : ${AGENTS[liveActor.i].name} · Ennemis ${alive}/${act_.length} · GO ${goCount}`,
        alert,
        hint || `Équipe : ${team || '—'}`,
        `Vie ${'♥'.repeat(Math.max(0, liveActor.hp))}${'♡'.repeat(Math.max(0, maxHpLive() - liveActor.hp))} · Munitions G ${guns.L.reloadT > 0 ? '…' : guns.L.ammo} · D ${guns.R.reloadT > 0 ? '…' : guns.R.ammo} · Flash ${flashes}${silencer ? ' · SILENCIEUX' : ''}${runMoney ? ' · +' + runMoney + ' €' : ''}`,
        vr ? 'Gâchettes : tirer · A GO · B silencieux · X charge · Grip G : flash · Y plan' : `Clic tirer · G GO · V silencieux · B charge · L libérer · F flash · C accroupi · R plan`,
      ];
    case 'ended': return [
      endInfo.kind === 'win' ? '✔ MISSION RÉUSSIE' : '✕ ÉCHEC',
      endInfo.msg,
      vr ? 'X : revoir l’assaut · Y : retour au plan' : 'N : revoir l’assaut · R : retour au plan',
      endInfo.kind === 'win' && levelIdx < LEVELS.length - 1 ? (vr ? 'A : NIVEAU SUIVANT' : 'Entrée : NIVEAU SUIVANT') : endInfo.kind === 'win' ? 'Dernier niveau terminé, bravo !' : '',
    ];
    case 'replay': return [`▶ REDIFFUSION ${(tick * DT).toFixed(1)} s`, alert, vr ? 'X : relancer · Y : retour au plan' : 'N : relancer · R : retour au plan'];
    case 'replayEnd': return [endInfo.kind === 'win' ? '✔ ' + endInfo.msg : endInfo.msg, vr ? 'X : revoir · Y : retour au plan' : 'N : revoir · R : retour au plan'];
  }
  return [];
}
function updateHud() {
  const lines = hudLines();
  if (renderer.xr.isPresenting && state === 'running' && liveActor) {
    // messages importants en bulle : alerte, otage en danger, porte, libération, extraction
    const warn = lines[1] && lines[1].startsWith('⚠') ? lines[1].replace(/ : [0-9.]+ s.*$/, '').replace('⚠ ', '') : '';
    const hint = lines[2] && lines[2].startsWith('➜') ? lines[2].replace(/ · [0-9]+ m.*$/, '').replace('➜ ', '') : '';
    if (warn && warn !== lastWarn) showToast(warn, true);
    else if (hint && hint !== lastHint) showToast(hint, false);
    lastWarn = warn; lastHint = hint;
  }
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
  mapEl.style.display = state === 'plan' || state === 'intro' ? 'none' : 'block';
  const g = mapEl.getContext('2d');
  const W = mapEl.width, s = W / 26, tx = (x) => W / 2 + x * s, tz = (z) => W / 2 + z * s;
  g.clearRect(0, 0, W, W);
  g.fillStyle = 'rgba(2,6,14,0.8)'; g.fillRect(0, 0, W, W);
  g.fillStyle = '#06263a'; g.fillRect(tx(L.bounds[0]), tz(L.bounds[2]), (L.bounds[1] - L.bounds[0]) * s, (L.bounds[3] - L.bounds[2]) * s);
  g.fillStyle = '#22d3ee';
  for (const b of wallBoxes) g.fillRect(tx(b.minX), tz(b.minZ), (b.maxX - b.minX) * s, (b.maxZ - b.minZ) * s);
  for (const d of doors) { if (d.blown) continue; g.fillStyle = d.open ? '#4ade80' : d.locked ? '#ef4444' : '#fb923c'; g.fillRect(tx(d.box.minX), tz(d.box.minZ), (d.box.maxX - d.box.minX) * s + 1, (d.box.maxZ - d.box.minZ) * s + 1); }
  // tracé du plan
  if (lastRun) lastRun.plans.forEach((p, i) => {
    g.strokeStyle = AGENTS[i].css + '88'; g.lineWidth = 1.5;
    g.beginPath(); planPoints(i, lastRun.plans).forEach((q, k) => (k ? g.lineTo(tx(q.x), tz(q.z)) : g.moveTo(tx(q.x), tz(q.z)))); g.stroke();
  });
  if (state !== 'running' || !liveActor) {
    if (L.exit) { g.strokeStyle = '#4ade80'; g.lineWidth = 2; g.beginPath(); g.arc(tx(L.exit.x), tz(L.exit.z), L.exit.r * s, 0, 7); g.stroke(); }
    for (const h of HS()) { g.fillStyle = h.alive ? '#facc15' : '#555'; g.beginPath(); g.arc(tx(h.pos.x), tz(h.pos.z), 4, 0, 7); g.fill(); }
    for (const e of enemies) {
      if (!e.active) continue;
      g.fillStyle = e.alive ? '#ef4444' : '#555';
      g.beginPath(); g.arc(tx(e.x), tz(e.z), 4, 0, 7); g.fill();
    }
  }
  for (const a of actors) {
    g.fillStyle = a.alive ? AGENTS[a.i].css : '#555';
    g.beginPath(); g.arc(tx(a.head.x), tz(a.head.z), 4, 0, 7); g.fill();
    g.font = 'bold 10px system-ui'; g.fillText(AGENTS[a.i].name[0], tx(a.head.x) + 5, tz(a.head.z) - 5);
  }
}

// ---------------------------------------------------------------- boucle
const clock = new THREE.Clock();
let acc = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  pollXR(dt);
  desktopMove(dt);
  updateDesktopReticle();
  if (planMsgT > 0) planMsgT -= dt;
  for (const g of Object.values(guns)) {
    if (g.reloadT > 0) { g.reloadT -= dt; if (g.reloadT <= 0) { g.reloadT = 0; g.ammo = magSize(); } }
    // arme automatique : gâchette maintenue
    if (W_().auto && state === 'running' && liveActor) {
      const held = renderer.xr.isPresenting ? g.held : deskHeld;
      g.autoT -= dt;
      if (held && g.autoT <= 0 && (renderer.xr.isPresenting || g === guns.R)) { g.autoT = 1 / W_().auto; tryShoot(renderer.xr.isPresenting ? (g === guns.R ? 'R' : 'L') : null); }
    }
    g.recoil = Math.max(0, g.recoil - dt * 8);
    g.model.position.z = g.recoil * 0.05;
    g.model.rotation.x = g.recoil * 0.25;
    g.model.rotation.z = g.reloadT > 0 ? Math.sin((g.reloadT / reloadTime()) * Math.PI) * (g.hand === 'left' ? -0.9 : 0.9) : 0;
  }
  updateShopPreview(dt);
  for (const q of pickups) { q.g.rotation.y += dt * 2.2; q.core.position.y = Math.sin(q.t * 3 + q.k) * 0.04; q.t += playing() ? 0 : dt; }
  if ((state === 'running' || state === 'ended') && liveActor && (L.heights || L.stairs)) {
    // étages : le joueur monte et descend avec le sol (dalle, escalier)
    const hh = camera.getWorldPosition(_h0), ty = Y(hh.x, hh.z);
    rig.position.y += (ty - rig.position.y) * Math.min(1, dt * 12);
  }
  if (playing()) {
    acc += dt;
    let n = 0;
    while (acc >= DT && n++ < 8 && playing() && !window.__pauseSim) { simStep(); acc -= DT; }
  } else acc = 0;
  renderAlpha = playing() ? Math.min(1, acc / DT) : 1;
  // vos propres pas (plus discrets, dans la tête)
  camera.getWorldPosition(_myNow);
  if (state === 'running' && liveActor && liveActor.alive) {
    myStepAcc += Math.hypot(_myNow.x - _myLast.x, _myNow.z - _myLast.z);
    if (myStepAcc > 0.8) { myStepAcc = 0; sfx.step(null, 0.22); }
  } else myStepAcc = 0;
  _myLast.copy(_myNow);
  updateListener();
  for (const a of actors) { if (a.shotT > 0) a.shotT -= dt; if (!a.isLive) updateGhostVisual(a, dt); }
  // ennemis : position et cap lissés, animation selon le mouvement réel
  for (const e of enemies) {
    if (!e.alive || !e.ch || !e.g.visible) continue;
    const px = e.px ?? e.x, pz = e.pz ?? e.z, pyaw = e.pyaw ?? e.yaw;
    const x = px + (e.x - px) * renderAlpha, z = pz + (e.z - pz) * renderAlpha;
    smoothMove(e.ch, x, z, pyaw + angDiff(e.yaw, pyaw) * renderAlpha, dt);
    e.g.position.x = x; e.g.position.z = z; e.g.rotation.y = e.ch.vyaw;
    footstep(e.ch, x, z, dt, 0.5);
    if (e.stun > 0) e.ch.play('HandsUp', 0.15);
    else if (window.__forceAnim) { e.ch.play(window.__forceAnim, 0); e.ch.aiming = /Aim/.test(window.__forceAnim); if (window.__forceTime !== undefined) { e.ch.current.time = window.__forceTime * e.ch.current.getClip().duration; e.ch.current.timeScale = 0; } }
    else {
      const armed = e.target || e.alertTick !== null;
      e.ch.aiming = !!armed;
      if (!locomotion(e.ch, armed ? 'AimWalk' : 'ReadyWalk')) e.ch.play(armed ? 'Aim' : 'Ready');
    }
    // losange : rose au calme, jaune s'il a un doute, rouge s'il est alerté, blanc s'il est aveuglé
    // en préparation : petit losange de repère ; pendant l'assaut : bulle d'état seulement s'il se passe quelque chose
    e.eyes.visible = state === 'plan';
    e.eyes.rotation.y += dt * 2;
    const key = state === 'plan' ? null : e.stun > 0 ? '*' : e.alertTick !== null ? '!' : e.susp > 0 ? '?' : null;
    if (key !== e.iconKey) { e.iconKey = key; e.iconT = 0; if (key) e.icon.material.map = STATUS_TEX[key]; }
    e.icon.visible = !!key;
    if (key) {
      e.iconT += dt;
      const t = e.iconT, pop = t < 0.18 ? 0.4 + (t / 0.18) * 0.9 : 1.3 - Math.min(0.3, (t - 0.18) * 2);
      e.icon.scale.setScalar(0.3 * pop);
      e.icon.position.y = 2.2 + Math.sin(t * 5) * 0.015;
    }
  }
  // otage : il garde les mains levées jusqu'à la libération, puis les baisse
  for (const hostage of HS()) if (hostage.ch && hostage.alive) {
    if (hostage.freed && L.exit) {
      // exfiltration : position interpolée, il se tourne et marche
      { const hx = hostage.px + (hostage.pos.x - hostage.px) * renderAlpha, hz = hostage.pz + (hostage.pos.z - hostage.pz) * renderAlpha; hostage.g.position.set(hx, Y(hx, hz), hz); }
      let dy = hostage.yaw - hostage.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      hostage.g.rotation.y += dy * Math.min(1, dt * 10);
      const hv = Math.hypot(hostage.pos.x - hostage.px, hostage.pos.z - hostage.pz) / DT;
      hostage.ch.vspeed = hostage.moving && playing() ? hv : 0; hostage.ch.turnRate = 0;
      if (!locomotion(hostage.ch, 'Walk')) hostage.ch.play('Idle', 0.3);
    } else hostage.ch.play(hostage.freed || state === 'ended' && endInfo && endInfo.kind === 'win' || state === 'replayEnd' && endInfo && endInfo.kind === 'win' ? 'Idle' : 'HandsUp', 0.5);
  }
  restoreTouchedBones();
  for (const ch of animated) {
    if (ch.disposed) { animated.delete(ch); continue; }
    for (const [b, q] of ch.rest) b.quaternion.copy(q);
    ch.mixer.update(dt);
  }
  // regards (après l'animation)
  for (const e of enemies) {
    if (!e.alive || !e.ch || !e.g.visible) continue;
    let t = null;
    if (e.target) t = _tgt.copy(e.target.head);
    else if (e.susp > 0 && e.heard && e.alertTick === null) t = _tgt.set(e.heard[0], 1.5, e.heard[1]);
    else if (e.alertTick !== null && e.lastKnown) t = _tgt.set(e.lastKnown[0], 1.5, e.lastKnown[1]);
    lookAtTarget(e.ch, t, dt, e.stun > 0 ? 0.2 : 1);
    blink(e.ch, dt);
    const newShot = (e.shots || 0) !== (e.shotsSeen || 0);
    e.shotsSeen = e.shots || 0;
    if (newShot) e.ch.recoil = 1;
    weaponPose(e.ch, dt);
    if (newShot && e.ch.weapon) {
      muzzleOf(e.ch, _mzP, _mzD);
      PFX.muzzle(_mzP, _mzD, true, 0.45);
      muzzleStar(_mzP, 0.55, true);
      starBurst(_mzP, 0xff9a6a, 7, 0.2, 0.08, _mzD);
    }
  }
  for (const a of actors) {
    const v = ghostVisuals[a.i];
    if (a.isLive || !v.ch || !a.alive) continue;
    lookAtTarget(v.ch, a.target && a.target.alive ? _tgt.set(a.target.x, 1.4, a.target.z) : null, dt);
  }
  for (const hostage of HS()) if (hostage.ch && hostage.alive) {
    let near = null, nd = 7;
    for (const a of actors) { if (!a.alive) continue; const d = Math.hypot(a.head.x - hostage.pos.x, a.head.z - hostage.pos.z); if (d < nd) { nd = d; near = a; } }
    lookAtTarget(hostage.ch, near ? _tgt.copy(near.head) : null, dt, 0.9);
  }
  for (const d of doors) d.pivot.rotation.y += ((d.open ? d.swing : 0) - d.pivot.rotation.y) * Math.min(1, dt * 10);
  updateFx(dt);
  if (scan) scan.position.y = (clock.elapsedTime * 0.5) % WALL_H;
  setXray(!(state === 'running' && liveActor));
  // maquette : ni ennemis ni otages — on prépare l'assaut sans savoir exactement où ils sont
  for (const e of enemies) {
    e.cone.visible = false; e.zone.visible = false;
    if (state === 'plan' || state === 'intro') e.g.visible = false;
  }
  if (state === 'plan' || state === 'intro') for (const h of hostages) h.g.visible = false;
  if (state === 'plan' && planBuiltXR !== renderer.xr.isPresenting) rebuildPlanVisuals();   // tailles VR / écran
  reticle.visible = state === 'plan' && reticleValid;
  if (reticle.visible) {
    reticle.position.set(reticlePos.x, 0.1, reticlePos.z);
    reticle.material.color.setHex(AGENTS[selected].color);
  }
  vrHud.visible = renderer.xr.isPresenting && state !== 'intro' && (state !== 'plan' || planMsgT > 0) && !(state === 'running' && liveActor);
  panelMesh.visible = renderer.xr.isPresenting && state === 'plan';
  panelCanvas.style.display = !renderer.xr.isPresenting && state === 'plan' ? 'block' : 'none';
  if (panelDirty && state === 'plan') { panelDirty = false; drawPanel(); }
  const fps = state === 'running' && liveActor;
  playerGun.visible = fps || (state === 'plan' && renderer.xr.isPresenting);
  playerGunL.visible = !!fps;
  gunModel.visible = gunModelL.visible = !!fps;
  laser.visible = renderer.xr.isPresenting && (fps || state === 'plan');
  laserL.visible = renderer.xr.isPresenting && !!fps;
  // en VR, chaque laser s'arrête sur ce qu'il touche, avec un point de visée (rouge sur un ennemi)
  for (const g of Object.values(guns)) {
    if (g.laser.visible && fps) {
      g.root.getWorldPosition(_lo); g.root.getWorldQuaternion(_lq);
      _ld.set(0, 0, -1).applyQuaternion(_lq);
      let dist = wallDist(_lo, _ld, 30), onEnemy = false;
      for (const e of liveEnemies()) { const t = rayEnemy(_lo, _ld, e); if (t < dist) { dist = t; onEnemy = true; } }
      g.laser.scale.y = dist / 6; g.laser.position.z = -dist / 2;
      g.dot.visible = true; g.dot.position.set(0, 0, -dist + 0.02);
      g.dot.material.color.setHex(onEnemy ? 0xff3355 : 0xffffff);
    } else { g.laser.scale.y = 1; g.laser.position.z = -3.2; g.dot.visible = false; }
  }
  updateHud();
  updateWrist(dt);
  updateHelp();
  drawMap();
  renderer.render(scene, window.__dbgCam || camera);
});
// démarrage une fois les personnages chargés
charsLoading.then(() => {
  loadLevel(0);
  rebuildPlanVisuals();
  const go = document.querySelector('#intro .go');
  if (go) go.textContent = go.dataset.ready || go.textContent;
}).catch((err) => { console.error(err); const go = document.querySelector('#intro .go'); if (go) go.textContent = 'Erreur de chargement des personnages.'; });

// accès debug / tests
window.__breach = {
  SAVE, shopBuy, get runMoney() { return runMoney; },
  checkLevel() {
    const out = [];
    team().forEach((_, i) => { const pts = planPoints(i); for (let k = 1; k < pts.length; k++) if (!segmentClear(pts[k - 1], pts[k])) out.push(['plan', i, k, pts[k - 1].x, pts[k - 1].z, pts[k].x, pts[k].z]); });
    const inBox = (x, z, m = 0.3) => props.filter((p) => x > p.box.minX - m && x < p.box.maxX + m && z > p.box.minZ - m && z < p.box.maxZ + m).map((p) => p.type);
    for (const e of enemies) if (!e.reinf) { const x = e.home ? e.home[0] : e.x, z = e.home ? e.home[1] : e.z; const b = inBox(x, z); if (b.length) out.push(['ennemi', x, z, b]); }
    for (const e of enemies) if (e.pts) for (const [x, z] of e.pts) { const b = inBox(x, z); if (b.length) out.push(['patrouille', x, z, b]); }
    for (const sp of L.spots || [[hostage.pos.x, hostage.pos.z]]) { const hb = inBox(sp[0], sp[1]); if (hb.length) out.push(['otage', sp, hb]); if (sp[2] !== undefined) { const gb = inBox(sp[2], sp[3]); if (gb.length) out.push(['garde', sp, gb]); }
      for (const [x, z, w] of [[sp[0], sp[1], 'otage'], [sp[2], sp[3], 'garde']]) {
        if (x === undefined) continue;
        for (const e of enemies) if (!e.guard && !e.reinf && !e.pts && Math.hypot(e.home[0] - x, e.home[1] - z) < 0.9) out.push([w + ' trop près d’un ennemi', sp, e.home]);
        for (const e of enemies) if (e.pts) for (const q of e.pts) if (Math.hypot(q[0] - x, q[1] - z) < 0.9) out.push([w + ' sur une patrouille', sp]);
        for (const d of doors) if (Math.hypot(d.x - x, d.z - z) < 1.3) out.push([w + ' trop près d’une porte', sp, d.name]);
        for (const m of mines) if (Math.hypot(m.x - x, m.z - z) < 1.2) out.push([w + ' sur une mine', sp]);
        if (L.rooms.findIndex((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) < 0) out.push([w + ' hors des pièces', sp]);
      }
      if (sp[2] !== undefined && roomOf(sp[0], sp[1]) !== roomOf(sp[2], sp[3])) out.push(['otage et garde pas dans la même pièce', sp]);
    }
    for (const m of mines) { const b = inBox(m.x, m.z, 0.1); if (b.length) out.push(['mine', m.x, m.z, b]); }
    for (let i = 0; i < props.length; i++) for (let j = i + 1; j < props.length; j++) { const a = props[i].box, b = props[j].box; if (a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ) out.push(['chevauchement', props[i].type, props[j].type]); }
    const inWall = (x, z, m = 0) => wallBoxes.some((w) => x > w.minX - m && x < w.maxX + m && z > w.minZ - m && z < w.maxZ + m);
    for (const d of doors) {
      if (inWall(d.x, d.z)) out.push(['porte murée', d.name]);
      const nx = d.along === 'x' ? 0 : 1, nz = d.along === 'x' ? 1 : 0;
      const ra = roomOf(d.x + nx * 0.6, d.z + nz * 0.6), rb = roomOf(d.x - nx * 0.6, d.z - nz * 0.6);
      if (ra === rb) out.push(['porte dans une seule pièce', d.name]);
      for (const sgn of [1, -1]) { const b = inBox(d.x + nx * 0.7 * sgn, d.z + nz * 0.7 * sgn, 0.15); if (b.length) out.push(['porte bloquée', d.name, b]); }
      const ex = d.along === 'x' ? 0.75 : 0, ez = d.along === 'x' ? 0 : 0.75;
      if (!inWall(d.x + ex, d.z + ez, 0.05) || !inWall(d.x - ex, d.z - ez, 0.05)) out.push(['porte sans mur autour', d.name]);
    }
    for (const e of enemies) if (!e.reinf && !e.pts) { const x = e.home ? e.home[0] : e.x, z = e.home ? e.home[1] : e.z; if (inWall(x, z, 0.3)) out.push(['ennemi dans un mur', x, z]); if (roomOf(x, z) < 0) out.push(['ennemi dehors', x, z]); }
    for (const sp of L.spots || []) for (const [x, z] of [[sp[0], sp[1]], [sp[2], sp[3]]]) if (inWall(x, z, 0.3)) out.push(['cachette dans un mur', sp]);
    for (const p of props) for (const w of wallBoxes) if (p.box.minX < w.maxX && w.minX < p.box.maxX && p.box.minZ < w.maxZ && w.minZ < p.box.maxZ) out.push(['mur', p.type, p.x, p.z]);
    return out;
  },
  wristTest() { lastWrist = ''; updateWrist(0.016, true); showToast('Ramenez l’otage à l’EXTRACTION (verte)', false); return [wristCanvas.toDataURL(), toastCanvas.toDataURL()]; },
  act, hostage, hostages, rig, camera, killLog, get enemies() { return enemies; }, get doors() { return doors; }, get mines() { return mines; }, get walls() { return wallPieces; }, get props() { return props; },
  get state() { return state; }, get tick() { return tick; }, get actors() { return actors; },
  get ammo() { return guns.R.ammo + guns.L.ammo; }, get endInfo() { return endInfo; }, get plans() { return plans; },
  setReact(v) { reactOverride = v; }, wallHitTest(o, d, f) { const h = wallHit(o, d, f); return h ? h.distance : null; }, loadLevel, get level() { return levelIdx; }, get L() { return L; }, panelAction, ff(n) { for (let i = 0; i < n && playing(); i++) simStep(); }, setPlans(p) { plans = p; rebuildPlanVisuals(); }, get lastRun() { return lastRun; }, planSelect, planAdd, planAim, planToggleHold, planToggleFlash, planUndo, planClear,
  help: helpPanels, pfx: PFX, THREE: { Vector3: V3, PerspectiveCamera: THREE.PerspectiveCamera }, get liveActorRef() { return liveActor; }, get sounds() { return Object.fromEntries(Object.entries(BUF).map(([k, v]) => [k, v.map((b) => +b.duration.toFixed(2))])); }, playTest: (n) => play(n, { pos: new V3(1, 1.5, 0) }), drawNow() { const d = helpLabels(); drawHelp('left', d.left); drawHelp('right', d.right); },
  throwAt(o, v) { queueThrow(new V3(...o), new V3(...v)); },
};
