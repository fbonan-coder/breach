// Particules et débris en lots : 2 nuages de points (feu additif + fumée) et
// 2 lots de débris instanciés (cubes / éclats). 4 appels de dessin au total,
// quel que soit le nombre de particules — important pour le Quest.
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a);

const VERT = `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
attribute float aSeed;
uniform float uScale;
varying float vAlpha;
varying vec3 vColor;
varying float vSeed;
void main() {
  vColor = aColor; vSeed = aSeed;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  // s'efface tout près des yeux (confort en VR) et taille plafonnée (coût de remplissage sur le Quest)
  vAlpha = aAlpha * smoothstep(0.25, 0.8, -mv.z);
  gl_PointSize = vAlpha <= 0.0 ? 0.0 : min(uScale * 0.6, aSize * projectionMatrix[1][1] * uScale / max(0.05, -mv.z));
}`;
// disque doux à deux tons (cœur plus clair), pour rester dans l'esprit cel-shading
const FRAG_FIRE = `
varying float vAlpha; varying vec3 vColor; varying float vSeed;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = smoothstep(1.0, 0.55, d) * vAlpha;
  vec3 c = mix(vColor, vec3(1.0, 0.97, 0.85), smoothstep(0.55, 0.0, d) * 0.8);
  gl_FragColor = vec4(c * a, a);
}`;
const FRAG_SMOKE = `
varying float vAlpha; varying vec3 vColor; varying float vSeed;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = gl_PointCoord - 0.5;
  // rotation propre à chaque bouffée, bords irréguliers en volutes
  float a0 = vSeed * 6.283; p = mat2(cos(a0), -sin(a0), sin(a0), cos(a0)) * p;
  vec2 q = p * 3.2 + vSeed * 17.0;
  float nz = n(q) * 0.65 + n(q * 2.1) * 0.35;
  float d = length(p) * 2.0 + (nz - 0.5) * 0.55;
  if (d > 1.0) discard;
  float a = smoothstep(1.0, 0.35, d) * (0.65 + 0.35 * nz) * vAlpha;
  float shade = 0.78 + 0.3 * clamp(0.5 - (gl_PointCoord.y - 0.5) * 1.2 + (nz - 0.5) * 0.4, 0.0, 1.0);   // éclairée par le haut
  gl_FragColor = vec4(vColor * shade, a);
}`;

function makeCloud(N, additive) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N), seed = new Float32Array(N);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1).setUsage(THREE.DynamicDrawUsage));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 500 } }, vertexShader: VERT,
    fragmentShader: additive ? FRAG_FIRE : FRAG_SMOKE,
    transparent: true, depthWrite: false,
    blending: additive ? THREE.CustomBlending : THREE.NormalBlending,
    ...(additive ? { blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : { premultipliedAlpha: false }),
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = additive ? 6 : 5;
  const s = {
    pts, N, pos, col, size, alpha, seed, next: 0, live: 0,
    vel: new Float32Array(N * 3), life: new Float32Array(N), T: new Float32Array(N),
    s0: new Float32Array(N), s1: new Float32Array(N), a0: new Float32Array(N),
    c0: new Float32Array(N * 3), c1: new Float32Array(N * 3),
    grav: new Float32Array(N), drag: new Float32Array(N),
  };
  return s;
}

function emit(s, p, v, o) {
  const i = s.next; s.next = (s.next + 1) % s.N;
  const j = i * 3;
  s.pos[j] = p.x; s.pos[j + 1] = p.y; s.pos[j + 2] = p.z;
  s.vel[j] = v.x; s.vel[j + 1] = v.y; s.vel[j + 2] = v.z;
  s.life[i] = s.T[i] = o.T;
  s.s0[i] = o.s0; s.s1[i] = o.s1; s.a0[i] = o.a;
  const c0 = o.c0, c1 = o.c1 || o.c0;
  s.c0[j] = c0.r; s.c0[j + 1] = c0.g; s.c0[j + 2] = c0.b;
  s.c1[j] = c1.r; s.c1[j + 1] = c1.g; s.c1[j + 2] = c1.b;
  s.grav[i] = o.grav || 0; s.drag[i] = o.drag || 0;
  s.alpha[i] = o.a; s.size[i] = o.s0;
  s.seed[i] = Math.random(); s.pts.geometry.attributes.aSeed.needsUpdate = true;
}

function stepCloud(s, dt, fadeIn) {
  const { pos, vel, life, T, col, c0, c1, size, alpha } = s;
  let any = false;
  for (let i = 0; i < s.N; i++) {
    if (life[i] <= 0) { if (alpha[i] !== 0) { alpha[i] = 0; any = true; } continue; }
    any = true;
    life[i] -= dt;
    const k = Math.max(0, life[i] / T[i]), t = 1 - k, j = i * 3;
    const dr = Math.max(0, 1 - s.drag[i] * dt);
    vel[j] *= dr; vel[j + 1] = vel[j + 1] * dr - s.grav[i] * dt; vel[j + 2] *= dr;
    pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
    if (pos[j + 1] < 0.02) { pos[j + 1] = 0.02; vel[j + 1] = Math.abs(vel[j + 1]) * 0.3; vel[j] *= 0.6; vel[j + 2] *= 0.6; }
    col[j] = c0[j] + (c1[j] - c0[j]) * t; col[j + 1] = c0[j + 1] + (c1[j + 1] - c0[j + 1]) * t; col[j + 2] = c0[j + 2] + (c1[j + 2] - c0[j + 2]) * t;
    size[i] = s.s0[i] + (s.s1[i] - s.s0[i]) * Math.sqrt(t);
    alpha[i] = life[i] <= 0 ? 0 : s.a0[i] * Math.min(1, k * 2.5) * (fadeIn ? Math.min(1, t * 8) : 1);
  }
  if (any) {
    const a = s.pts.geometry.attributes;
    a.position.needsUpdate = a.aColor.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = true;
  }
}

function makeDebris(N, geo) {
  const mat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.75, metalness: 0.05 });
  const m = new THREE.InstancedMesh(geo, mat, N);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.setColorAt(0, new THREE.Color());
  m.frustumCulled = false;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < N; i++) m.setMatrixAt(i, zero);
  return {
    m, N, next: 0,
    p: new Float32Array(N * 3), v: new Float32Array(N * 3), q: Array.from({ length: N }, () => new THREE.Quaternion()),
    spin: new Float32Array(N * 3), sc: new Float32Array(N * 3), life: new Float32Array(N), T: new Float32Array(N),
    rest: new Uint8Array(N), active: new Uint8Array(N), inB: new Uint8Array(N),
  };
}

export function createParticles(scene, renderer) {
  const fire = makeCloud(4500, true);
  const smoke = makeCloud(8000, false);
  const cubes = makeDebris(1100, new THREE.BoxGeometry(1, 1, 1));
  const chips = makeDebris(1100, new THREE.TetrahedronGeometry(0.75));
  scene.add(fire.pts, smoke.pts, cubes.m, chips.m);

  // un seul éclairage d'éclair de bouche, partagé (toujours présent : pas de recompilation des shaders)
  const flashLight = new THREE.PointLight(0xffb060, 0, 6, 2);
  scene.add(flashLight);
  let flashT = 0;

  let bounds = [-50, 50, -50, 50], ambAcc = 0;
  const C = (h) => new THREE.Color(h);
  const _v = new THREE.Vector3(), _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();

  function rdir(out, around = null, spread = 1) {
    out.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
    if (around) out.multiplyScalar(spread).add(around).normalize();
    return out;
  }

  function debris(pool, p, color, size, vel, T) {
    const i = pool.next; pool.next = (pool.next + 1) % pool.N;
    const j = i * 3;
    pool.p[j] = p.x; pool.p[j + 1] = p.y; pool.p[j + 2] = p.z;
    pool.v[j] = vel.x; pool.v[j + 1] = vel.y; pool.v[j + 2] = vel.z;
    pool.sc[j] = size[0]; pool.sc[j + 1] = size[1]; pool.sc[j + 2] = size[2];
    pool.spin[j] = rnd(-16, 16); pool.spin[j + 1] = rnd(-16, 16); pool.spin[j + 2] = rnd(-16, 16);
    pool.q[i].setFromEuler(_e.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)));
    pool.life[i] = pool.T[i] = T; pool.rest[i] = 0; pool.active[i] = 1;
    pool.inB[i] = p.x > bounds[0] && p.x < bounds[1] && p.z > bounds[2] && p.z < bounds[3] ? 1 : 0;
    pool.m.setColorAt(i, _c.set(color));
    pool.m.instanceColor.needsUpdate = true;
  }

  function stepDebris(pool, dt) {
    let any = false;
    for (let i = 0; i < pool.N; i++) {
      if (!pool.active[i]) continue;
      any = true;
      const j = i * 3;
      pool.life[i] -= dt;
      if (pool.life[i] <= 0) { pool.active[i] = 0; _m.makeScale(0, 0, 0); pool.m.setMatrixAt(i, _m); continue; }
      const half = pool.sc[j + 1] * 0.5;
      if (!pool.rest[i]) {
        pool.v[j + 1] -= 9.8 * dt;
        pool.p[j] += pool.v[j] * dt; pool.p[j + 1] += pool.v[j + 1] * dt; pool.p[j + 2] += pool.v[j + 2] * dt;
        // murs extérieurs du niveau (seulement pour ce qui est né dedans)
        if (pool.inB[i]) {
        if (pool.p[j] < bounds[0] + 0.05) { pool.p[j] = bounds[0] + 0.05; pool.v[j] = Math.abs(pool.v[j]) * 0.4; }
        if (pool.p[j] > bounds[1] - 0.05) { pool.p[j] = bounds[1] - 0.05; pool.v[j] = -Math.abs(pool.v[j]) * 0.4; }
        if (pool.p[j + 2] < bounds[2] + 0.05) { pool.p[j + 2] = bounds[2] + 0.05; pool.v[j + 2] = Math.abs(pool.v[j + 2]) * 0.4; }
        if (pool.p[j + 2] > bounds[3] - 0.05) { pool.p[j + 2] = bounds[3] - 0.05; pool.v[j + 2] = -Math.abs(pool.v[j + 2]) * 0.4; }
        }
        if (pool.inB[i] && pool.p[j + 1] > 2.9) { pool.p[j + 1] = 2.9; pool.v[j + 1] = -Math.abs(pool.v[j + 1]) * 0.3; }
        if (pool.p[j + 1] < half) {
          pool.p[j + 1] = half;
          pool.v[j + 1] = Math.abs(pool.v[j + 1]) * 0.3; pool.v[j] *= 0.55; pool.v[j + 2] *= 0.55;
          pool.spin[j] *= 0.5; pool.spin[j + 1] *= 0.5; pool.spin[j + 2] *= 0.5;
          if (Math.abs(pool.v[j + 1]) < 0.4 && Math.hypot(pool.v[j], pool.v[j + 2]) < 0.3) pool.rest[i] = 1;
        }
        _q.setFromEuler(_e.set(pool.spin[j] * dt, pool.spin[j + 1] * dt, pool.spin[j + 2] * dt));
        pool.q[i].multiply(_q);
      }
      // rétrécit pendant la dernière demi-seconde
      const shrink = Math.min(1, pool.life[i] / 0.5);
      _s.set(pool.sc[j] * shrink, pool.sc[j + 1] * shrink, pool.sc[j + 2] * shrink);
      _m.compose(_p.set(pool.p[j], pool.p[j + 1], pool.p[j + 2]), pool.q[i], _s);
      pool.m.setMatrixAt(i, _m);
    }
    if (any) pool.m.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- recettes
  const P = {
    setBounds(b) { bounds = b; },

    // éclair de bouche : flamme en étoile, étincelles, fumée qui traîne, douille éjectée
    muzzle(p, dir, enemy = false, casingBack = 0.15) {
      const hot = C(enemy ? 0xff7040 : 0xffc040), core = C(0xfff4c0);
      for (let i = 0; i < 16; i++) {
        rdir(_v, dir, 0.35).multiplyScalar(rnd(1.5, 5));
        emit(fire, _p.copy(p).addScaledVector(dir, rnd(0, 0.08)), _v, { T: rnd(0.05, 0.11), s0: rnd(0.07, 0.13), s1: 0.02, a: 1, c0: core, c1: hot, drag: 8 });
      }
      for (let i = 0; i < 9; i++) {
        rdir(_v, dir, 1.2).multiplyScalar(rnd(3, 7));
        emit(fire, p, _v, { T: rnd(0.15, 0.3), s0: 0.025, s1: 0.01, a: 1, c0: hot, c1: C(0xff5020), grav: 6 });
      }
      // jet de fumée devant le canon, puis volutes qui traînent et montent lentement
      for (let i = 0; i < 15; i++) {
        _v.copy(dir).multiplyScalar(rnd(1, 4)); _v.x += rnd(-0.3, 0.3); _v.y += rnd(-0.1, 0.3); _v.z += rnd(-0.3, 0.3);
        emit(smoke, _p.copy(p).addScaledVector(dir, rnd(0.02, 0.1)), _v, { T: rnd(1, 2), s0: rnd(0.05, 0.09), s1: rnd(0.35, 0.6), a: 0.5, c0: C(0xeeeef0), c1: C(0xaeb2ba), drag: 4.5, grav: -0.15 });
      }
      for (let i = 0; i < 11; i++) {
        _v.set(rnd(-0.12, 0.12), rnd(0.08, 0.3), rnd(-0.12, 0.12));
        emit(smoke, _p.copy(p).addScaledVector(dir, rnd(-0.1, 0.05)), _v, { T: rnd(5, 9), s0: rnd(0.04, 0.06), s1: rnd(0.45, 0.8), a: 0.3, c0: C(0xdde1e6), c1: C(0xa4aab2), drag: 0.8, grav: -0.07 });
      }
      // évents latéraux
      _v.set(dir.z, 0, -dir.x).normalize();
      for (let i = 0; i < 4; i++) {
        const sd = i % 2 ? 1 : -1;
        emit(fire, p, _p.copy(_v).multiplyScalar(sd * rnd(1.5, 3)).addScaledVector(dir, rnd(0.5, 1.5)), { T: rnd(0.04, 0.08), s0: rnd(0.05, 0.08), s1: 0.02, a: 0.9, c0: core, c1: hot, drag: 10 });
      }
      // douille
      _v.set(dir.z, 0, -dir.x).normalize().multiplyScalar(rnd(1.2, 2)); _v.y = rnd(1.5, 2.5);
      debris(cubes, _p.copy(p).addScaledVector(dir, -casingBack), 0xd4a838, [0.012, 0.025, 0.012], _v, rnd(1.5, 2.5));
      flashLight.position.copy(p).addScaledVector(dir, 0.1);
      flashLight.color.set(enemy ? 0xff8050 : 0xffc070);
      flashT = 0.06;
    },

    // tir au silencieux : juste un filet de fumée au bout du silencieux, et la douille
    muzzleSilent(p, dir) {
      for (let i = 0; i < 4; i++) {
        _v.copy(dir).multiplyScalar(rnd(0.3, 0.9)); _v.y += rnd(0.05, 0.2);
        emit(smoke, p, _v, { T: rnd(1, 2), s0: 0.02, s1: rnd(0.12, 0.2), a: 0.25, c0: C(0xdde1e6), c1: C(0xa4aab2), drag: 3, grav: -0.1 });
      }
      _v.set(dir.z, 0, -dir.x).normalize().multiplyScalar(rnd(1.2, 2)); _v.y = rnd(1.5, 2.5);
      debris(cubes, _p.copy(p).addScaledVector(dir, -0.3), 0xd4a838, [0.012, 0.025, 0.012], _v, rnd(1.5, 2.5));
    },

    // impact sur un mur : étincelles qui retombent, poussière, petits éclats
    wallHit(p, n, enemy = false) {
      for (let i = 0; i < 20; i++) {
        rdir(_v, n, 0.9).multiplyScalar(rnd(2, 6));
        emit(fire, p, _v, { T: rnd(0.2, 0.45), s0: rnd(0.02, 0.035), s1: 0.008, a: 1, c0: C(enemy ? 0xffa070 : 0xfff0a0), c1: C(0xff6020), grav: 9, drag: 1 });
      }
      // jet de poussière qui gicle du mur…
      for (let i = 0; i < 18; i++) {
        rdir(_v, n, 0.35).multiplyScalar(rnd(1.5, 4.5));
        emit(smoke, p, _v, { T: rnd(0.6, 1.2), s0: 0.04, s1: rnd(0.2, 0.35), a: 0.75, c0: C(0xf0ece4), c1: C(0xb8b4ac), drag: 6, grav: 0.4 });
      }
      // …puis un nuage qui gonfle, retombe un peu et reste en suspension
      for (let i = 0; i < 22; i++) {
        rdir(_v, n, 0.8).multiplyScalar(rnd(0.2, 0.9));
        emit(smoke, _p.copy(p).addScaledVector(n, rnd(0.02, 0.15)), _v, { T: rnd(4, 8), s0: rnd(0.07, 0.12), s1: rnd(0.7, 1.2), a: 0.45, c0: C(0xe2ded8), c1: C(0xa2a7ae), drag: 2.2, grav: 0.04 });
      }
      for (let i = 0; i < 18; i++) {
        rdir(_v, n, 0.8).multiplyScalar(rnd(1.5, 4.5));
        const s = rnd(0.012, 0.04);
        debris(i % 3 ? chips : cubes, p, i % 2 ? 0xd6d2ca : 0x8f949b, [s, s * rnd(0.5, 1), s], _v, rnd(2, 4));
      }
    },

    // personnage qui éclate : beaucoup de morceaux de toutes tailles + nuage de ses couleurs
    body(base, colors, dir = null, n = 110) {
      for (let i = 0; i < n; i++) {
        const big = i < n * 0.35;
        const pool = i % 3 === 0 ? chips : cubes;
        const s = big ? [rnd(0.08, 0.2), rnd(0.08, 0.24), rnd(0.07, 0.17)] : [rnd(0.025, 0.07), rnd(0.025, 0.07), rnd(0.025, 0.07)];
        _p.set(base.x + rnd(-0.22, 0.22), base.y + rnd(0.15, 1.85), base.z + rnd(-0.22, 0.22));
        rdir(_v).multiplyScalar(rnd(1.5, big ? 4 : 6)); _v.y = Math.abs(_v.y) * 0.8 + rnd(0.8, 3);
        if (dir) _v.addScaledVector(dir, rnd(1.5, 4));
        debris(pool, _p, colors[i % colors.length], s, _v, rnd(2.5, 4));
      }
      for (let i = 0; i < 70; i++) {
        _p.set(base.x + rnd(-0.25, 0.25), base.y + rnd(0.3, 1.8), base.z + rnd(-0.25, 0.25));
        rdir(_v).multiplyScalar(rnd(0.5, 2.5)); if (dir) _v.addScaledVector(dir, 1.2);
        const c = C(colors[i % colors.length]);
        emit(smoke, _p, _v, { T: rnd(1, 2.5), s0: rnd(0.06, 0.12), s1: rnd(0.35, 0.6), a: 0.65, c0: c, c1: c.clone().lerp(C(0xb0b4bc), 0.7), drag: 3.5, grav: -0.15 });
      }
      this.blast(_p.set(base.x, base.y + 1.15, base.z), 0.6);
    },

    // flammes, braises et fumée — r ≈ rayon visuel
    blast(c0, r = 1, smokeAmt = 1) {
      const c = c0.clone();
      const n = Math.round(50 + r * 70);
      for (let i = 0; i < n; i++) {
        rdir(_v).multiplyScalar(rnd(0.5, 3.2) * r); _v.y = Math.abs(_v.y) * 0.8 + rnd(0, 1.5) * r;
        emit(fire, _p.copy(c).addScaledVector(rdir(_v.clone(), null), rnd(0, 0.3) * r), _v,
          { T: rnd(0.3, 0.75), s0: rnd(0.12, 0.3) * r, s1: rnd(0.35, 0.7) * r, a: 1, c0: C(0xfff0a0), c1: C(i % 3 ? 0xff5a18 : 0xc02010), drag: 3, grav: -1.5 });
      }
      for (let i = 0; i < Math.round(40 + r * 50); i++) {
        rdir(_v).multiplyScalar(rnd(3, 8) * Math.sqrt(r)); _v.y = Math.abs(_v.y) + rnd(1, 3);
        emit(fire, c, _v, { T: rnd(0.6, 1.6), s0: rnd(0.025, 0.045), s1: 0.01, a: 1, c0: C(0xffe080), c1: C(0xff4010), grav: 7, drag: 0.6 });
      }
      for (let i = 0; i < Math.round((35 + r * 70) * smokeAmt); i++) {
        rdir(_v).multiplyScalar(rnd(0.3, 1.5) * r); _v.y = Math.abs(_v.y) * 0.5 + rnd(0.3, 1.2);
        emit(smoke, _p.copy(c).add(_v.clone().multiplyScalar(0.3)), _v,
          { T: rnd(3.5, 8), s0: rnd(0.15, 0.3) * r, s1: rnd(0.9, 1.7) * r, a: 0.55, c0: C(0x4a4440), c1: C(0xb0b6be), drag: 1.6, grav: -0.3 });
      }
      flashLight.position.copy(c); flashLight.color.set(0xff8030); flashT = 0.18 * Math.min(2, r);
    },

    // gravats d'un mur percé : beaucoup de petits morceaux, projetés des deux côtés, et de la poussière
    rubble(p, n, cols) {
      for (let i = 0; i < 34; i++) {
        const side = i % 3 === 0 ? 1 : -1;            // surtout vers l'arrière du mur (sens de la balle)
        rdir(_v, n, 0.9).multiplyScalar(side * rnd(1.2, 4.5)); _v.y += rnd(0, 1.8);
        const sz = rnd(0.015, 0.06);
        debris(i % 2 ? chips : cubes, _p.set(p.x + rnd(-0.12, 0.12), p.y + rnd(-0.12, 0.12), p.z + rnd(-0.12, 0.12)), cols[i % cols.length], [sz, sz * rnd(0.5, 1.2), sz * rnd(0.6, 1.1)], _v, rnd(2.5, 4.5));
      }
      for (let i = 0; i < 16; i++) {
        rdir(_v, n, 1.2).multiplyScalar(rnd(0.3, 1.4) * (i % 2 ? 1 : -1));
        emit(smoke, _p.copy(p), _v, { T: rnd(2.5, 5), s0: 0.06, s1: rnd(0.45, 0.8), a: 0.45, c0: C(0xd8d4cc), c1: C(0x9aa0a8), drag: 2.4, grav: 0.05 });
      }
    },

    // éclats de bois / caisse
    wood(p, dir, n = 18, colors = null, dust = 0xc9a77c, spread = 0.3) {
      const cols = colors || [0x9a6b3f, 0xb07a48, 0x7a5230, 0x5a3a20, 0xc89660];
      for (let i = 0; i < n; i++) {
        rdir(_v, dir, 1.2).multiplyScalar(rnd(1.5, 5)); _v.y = Math.abs(_v.y) + rnd(0.8, 3);
        const long = rnd(0.08, 0.3);
        debris(i % 2 ? cubes : chips, _p.set(p.x + rnd(-spread, spread), p.y + rnd(0, 0.5), p.z + rnd(-spread, spread)), cols[i % cols.length], [rnd(0.02, 0.06), long, rnd(0.02, 0.06)], _v, rnd(2.5, 4));
      }
      for (let i = 0; i < Math.round(n * 1.6); i++) {
        rdir(_v).multiplyScalar(rnd(0.3, 1.4));
        emit(smoke, _p.set(p.x + rnd(-spread, spread), p.y + rnd(0, 0.6), p.z + rnd(-spread, spread)), _v, { T: rnd(0.7, 1.4), s0: 0.08, s1: rnd(0.35, 0.6), a: 0.45, c0: C(dust), c1: C(0x8a7a66), drag: 3, grav: -0.15 });
      }
    },

    // bout de métal (baril)
    metal(p, cols, n = 40) {
      for (let i = 0; i < n; i++) {
        rdir(_v).multiplyScalar(rnd(3, 9)); _v.y = Math.abs(_v.y) * 1.3 + rnd(2, 5);
        debris(i % 2 ? chips : cubes, _p.set(p.x + rnd(-0.3, 0.3), p.y + rnd(0, 0.8), p.z + rnd(-0.3, 0.3)), cols[i % cols.length], [rnd(0.03, 0.14), rnd(0.01, 0.04), rnd(0.03, 0.14)], _v, rnd(3, 4.5));
      }
    },

    // sillage de fumée d'une balle (façon « bullet time »)
    trail(a, b, enemy = false) {
      const len = a.distanceTo(b), step = enemy ? 0.09 : 0.14;
      for (let d = Math.random() * step; d < len; d += step) {
        _p.copy(a).lerp(b, d / len);
        _v.set(rnd(-0.03, 0.03), rnd(0, 0.05), rnd(-0.03, 0.03));
        emit(smoke, _p, _v, { T: enemy ? rnd(1.6, 2.6) : rnd(1.1, 1.8), s0: 0.03, s1: rnd(0.12, 0.22), a: enemy ? 0.45 : 0.35, c0: C(enemy ? 0xf2d6cc : 0xeef2f6), c1: C(0xaab0b8), drag: 1, grav: -0.05 });
      }
    },

    // poussière en suspension dans la pièce (grains qui flottent dans la lumière)
    ambient(dt) {
      ambAcc += dt * 32;
      while (ambAcc > 1) {
        ambAcc -= 1;
        _p.set(rnd(bounds[0], bounds[1]), rnd(0.2, 2.6), rnd(bounds[2], bounds[3]));
        _v.set(rnd(-0.04, 0.04), rnd(-0.02, 0.03), rnd(-0.04, 0.04));
        emit(fire, _p, _v, { T: rnd(5, 9), s0: rnd(0.008, 0.014), s1: 0.01, a: rnd(0.12, 0.25), c0: C(0x9a9078), c1: C(0x6a6250) });
      }
    },

    // petit nuage de couleur (agent touché)
    puff(p, color, n = 14) {
      const c = C(color);
      for (let i = 0; i < n; i++) {
        rdir(_v).multiplyScalar(rnd(0.6, 2.2));
        emit(smoke, p, _v, { T: rnd(0.4, 0.8), s0: 0.05, s1: rnd(0.18, 0.3), a: 0.75, c0: c, c1: c.clone().lerp(C(0x80848c), 0.5), drag: 4 });
      }
      for (let i = 0; i < 6; i++) {
        rdir(_v).multiplyScalar(rnd(2, 4));
        const s = rnd(0.02, 0.05);
        debris(cubes, p, color, [s, s, s], _v, rnd(1.5, 2.5));
      }
    },

    // fumée blanche de grenade
    flashSmoke(p) {
      for (let i = 0; i < 50; i++) {
        rdir(_v).multiplyScalar(rnd(0.5, 2.5)); _v.y = Math.abs(_v.y) * 0.4 + 0.2;
        emit(smoke, p, _v, { T: rnd(2, 4), s0: 0.2, s1: rnd(0.9, 1.6), a: 0.45, c0: C(0xf0f2f5), c1: C(0xb8bec8), drag: 1.5, grav: -0.12 });
      }
    },

    update(dt) {
      const xr = renderer.xr.isPresenting && renderer.xr.getSession();
      const h = (xr && xr.renderState.baseLayer && xr.renderState.baseLayer.framebufferHeight) || renderer.getDrawingBufferSize(_v2).y;
      fire.pts.material.uniforms.uScale.value = smoke.pts.material.uniforms.uScale.value = h * 0.5;
      stepCloud(fire, dt, false);
      stepCloud(smoke, dt, true);
      stepDebris(cubes, dt);
      stepDebris(chips, dt);
      flashT = Math.max(0, flashT - dt);
      flashLight.intensity = flashT > 0 ? 25 * Math.min(1, flashT / 0.06) : 0;
    },

    clear() {
      for (const s of [fire, smoke]) { s.life.fill(0); s.alpha.fill(0); s.pts.geometry.attributes.aAlpha.needsUpdate = true; }
      for (const d of [cubes, chips]) {
        _m.makeScale(0, 0, 0);
        for (let i = 0; i < d.N; i++) { d.active[i] = 0; d.m.setMatrixAt(i, _m); }
        d.m.instanceMatrix.needsUpdate = true;
      }
      flashT = 0; flashLight.intensity = 0;
    },
  };
  const _v2 = new THREE.Vector2();
  return P;
}
