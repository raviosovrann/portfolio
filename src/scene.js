import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { randomOrder } from './fix.js';

// Orders travel down the bridge toward -z: Brooklyn is behind the camera,
// the gate is the tower at z = 0, and Manhattan (production) is the skyline.
const LANES = [-3.4, 3.4];
const FAR = -185;
const WATER = -12;
const GAME_SECONDS = 40;

// shift moves the subject sideways (wide screens) so text has room.
const VIEWS = {
  hero: { p: [17, 9, 56], t: [0, 12, 0], shift: 0.2, night: 0 },
  test: { p: [13, 8, 27], t: [0, 5, 2], shift: 0.2, night: 0.08 },
  exp1: { p: [3.4, 5, 17], t: [2.4, 8, -40], shift: 0.2, night: 0.18 },
  exp2: { p: [3.4, 5.5, -14], t: [1, 9, -90], shift: 0.2, night: 0.32 },
  exp3: { p: [3.4, 6, -58], t: [0, 12, -150], shift: 0.2, night: 0.46 },
  skills: { p: [3.4, 8, -122], t: [0, 24, -230], shift: 0.2, night: 0.75 },
  certs: { p: [0, 36, -128], t: [0, 32, -230], shift: 0, night: 0.85 },
  projects: { p: [30, 27, -62], t: [0, 14, -130], shift: 0.2, night: 0.92 },
  contact: { p: [40, 30, 62], t: [0, 7, -50], shift: 0.2, night: 1 },
  game: { p: [15, 13, 45], t: [0, 3, 10], shift: 0, night: 0.1 },
};

const skyGLSL = /* glsl */`
  uniform float uNight;
  uniform vec3 uZenith, uMid, uGlow, uZenithN, uMidN, uGlowN;
  vec3 skyColor(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 zen = mix(uZenith, uZenithN, uNight), mid = mix(uMid, uMidN, uNight), glow = mix(uGlow, uGlowN, uNight);
    vec3 c = mix(glow, mid, smoothstep(0.0, 0.16, h));
    c = mix(c, zen, smoothstep(0.08, 0.42, h));
    float sun = max(dot(normalize(vec3(d.x, h, d.z)), normalize(vec3(-0.28, 0.035, -1.0))), 0.0);
    c += glow * pow(sun, 24.0) * 0.45 * (1.0 - uNight * 0.75);
    c += vec3(1.0, 0.75, 0.45) * smoothstep(0.9993, 0.9997, sun) * (1.0 - smoothstep(0.1, 0.5, uNight));
    return c;
  }`;
// #include must sit on its own line.
const outGLSL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function createScene(canvas, { small, reduced, skillCount, onInspect, onGame }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 900);

  const color = (v) => ({ value: new THREE.Color(v) });
  const sky = {
    uNight: { value: 0 },
    uZenith: color('#1a5a6b'), uMid: color('#c4a48c'), uGlow: color('#ffa95e'),
    uZenithN: color('#06161d'), uMidN: color('#123845'), uGlowN: color('#80503f'),
  };
  const clock = { value: 0 };
  const fogDay = new THREE.Color('#b98563'), fogNight = new THREE.Color('#2a3c42');
  scene.fog = new THREE.Fog(fogDay.clone(), 70, 330);

  const hemi = new THREE.HemisphereLight('#c9dbe0', '#4a3a30', 1.5);
  const front = new THREE.DirectionalLight('#ffe0bd', 1.5);
  front.position.set(30, 30, 50);
  const sun = new THREE.DirectionalLight('#ff9a52', 2.6);
  sun.position.set(-40, 14, -70);
  scene.add(hemi, front, sun);

  /* Sky and water */
  const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: sky,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${skyGLSL} varying vec3 vD; void main(){ gl_FragColor = vec4(skyColor(normalize(vD)), 1.0); ${outGLSL} }`,
  }));
  dome.renderOrder = -1;
  scene.add(dome);

  const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.ShaderMaterial({
    uniforms: { ...sky, uTime: clock },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${skyGLSL} uniform float uTime; varying vec3 vW;
      vec2 wave(vec2 p) {
        vec2 n = vec2(0.0);
        n += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.35 + uTime * 0.8);
        n += vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 0.62 + uTime * 1.1);
        n += vec2(0.98, -0.2) * cos(dot(p, vec2(0.98, -0.2)) * 1.27 - uTime * 1.5) * 0.7;
        n += vec2(0.3, 0.95) * cos(dot(p, vec2(0.3, 0.95)) * 2.3 + uTime * 2.0) * 0.5;
        return n;
      }
      void main() {
        vec3 v = normalize(vW - cameraPosition);
        float dist = length(vW - cameraPosition);
        vec2 n = wave(vW.xz) * 0.07 / (1.0 + dist * 0.02);
        vec3 r = reflect(v, normalize(vec3(n.x, 1.0, n.y)));
        r.y = abs(r.y);
        float f = 0.18 + 0.82 * pow(1.0 - max(-v.y, 0.0), 3.0);
        vec3 deep = mix(vec3(0.012, 0.06, 0.08), vec3(0.003, 0.018, 0.026), uNight);
        gl_FragColor = vec4(mix(deep, skyColor(r), f * 0.85), 1.0);
        ${outGLSL}
      }`,
  }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER;
  scene.add(water);

  /* Bridge */
  const stone = new THREE.MeshStandardMaterial({ color: '#a08a76', roughness: 0.95 });
  // Stone courses, drawn from object position so no texture is needed.
  stone.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float row = floor(vP.y / 0.9);
        float along = (vP.x + vP.z) / 1.9 + mod(row, 2.0) * 0.5;
        float rnd = fract(sin(dot(vec2(row, floor(along)), vec2(12.9, 78.2))) * 43758.5);
        float joint = min(smoothstep(0.0, 0.07, fract(vP.y / 0.9)), smoothstep(0.0, 0.04, fract(along)));
        diffuseColor.rgb *= (0.8 + rnd * 0.3) * mix(0.62, 1.0, joint);`);
  };
  const arch = (cx, Path) => {
    const s = new Path();
    s.moveTo(cx - 2, 0); s.lineTo(cx - 2, 9);
    s.quadraticCurveTo(cx - 1.8, 12, cx, 14);
    s.quadraticCurveTo(cx + 1.8, 12, cx + 2, 9);
    s.lineTo(cx + 2, 0); s.closePath();
    return s;
  };
  const towerShape = new THREE.Shape([[-8.6, WATER - 1], [8.6, WATER - 1], [7.9, 27], [-7.9, 27]].map(([x, y]) => new THREE.Vector2(x, y)));
  towerShape.holes = LANES.map((x) => arch(x, THREE.Path));
  const towerGeo = new THREE.ExtrudeGeometry(towerShape, { depth: 5, bevelEnabled: false, curveSegments: 16 });
  towerGeo.translate(0, 0, -2.5);
  const corniceGeo = new THREE.BoxGeometry(17.4, 1.1, 6.4), bandGeo = new THREE.BoxGeometry(17, 0.6, 5.7);
  const towers = [0, -110];
  for (const z of towers) {
    const add = (g, y) => { const m = new THREE.Mesh(g, stone); m.position.set(0, y, z); scene.add(m); };
    add(towerGeo, 0); add(corniceGeo, 27.4); add(corniceGeo, 24.2); add(bandGeo, 16.6);
  }

  const deck = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.7, 300), new THREE.MeshStandardMaterial({ color: '#4b3d35', roughness: 0.9 }));
  deck.position.set(0, -0.36, -60);
  scene.add(deck);
  const steel = new THREE.MeshStandardMaterial({ color: '#5d4a40', roughness: 0.7 });
  for (const x of [-7.1, 7.1]) for (const [y, h] of [[1.1, 0.14], [0.55, 0.1], [-1.2, 1.1]]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 300), steel);
    rail.position.set(x, y, -60);
    scene.add(rail);
  }

  const cableY = (z) => {
    const span = (a, b, ya, yb, sag) => { const u = (z - a) / (b - a); return ya + (yb - ya) * u - sag * 4 * u * (1 - u); };
    if (z > 0) return span(0, 90, 27, 1, 6);
    if (z > -110) return span(0, -110, 27, 27, 23);
    return span(-110, -200, 27, 1, 6);
  };
  const lines = [];
  const cableMat = new THREE.MeshStandardMaterial({ color: '#8a7262', roughness: 0.6 });
  for (const x of [-7.1, 7.1]) {
    const pts = [];
    for (let z = 90; z >= -200; z -= 2) {
      pts.push(new THREE.Vector3(x, cableY(z), z));
      if (cableY(z) > 1.6) lines.push(x, cableY(z), z, x, 0, z);
    }
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.17, 6), cableMat));
    for (const tz of towers) for (let i = 1; i <= 11; i++) for (const s of [-1, 1]) lines.push(x, 26.5, tz, x, 0, tz + s * i * 4);
  }
  const wires = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  scene.add(new THREE.LineSegments(wires, new THREE.LineBasicMaterial({ color: '#7a6354', transparent: true, opacity: 0.55 })));

  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd49a').multiplyScalar(1.6) }), 50);
  const M = new THREE.Matrix4();
  for (let i = 0; i < 50; i++) lamps.setMatrixAt(i, M.makeTranslation(i % 2 ? 7.1 : -7.1, 2.6, 84 - Math.floor(i / 2) * 11));
  scene.add(lamps);

  /* Gate: a scanning sheet of light in each arch */
  const gates = LANES.map((x) => {
    const u = { uTime: clock, uPulse: { value: 0 }, uColor: color('#ffdca8') };
    const m = new THREE.Mesh(new THREE.ShapeGeometry(arch(x, THREE.Shape), 16), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime, uPulse; uniform vec3 uColor; varying vec3 vP;
        void main(){
          float scan = exp(-abs(vP.y - (sin(uTime * 1.3) * 0.5 + 0.5) * 12.0) * 2.2);
          float rows = 0.5 + 0.5 * sin(vP.y * 9.0);
          gl_FragColor = vec4(uColor * (0.1 + rows * 0.05 + scan * 0.55 + uPulse * 0.8), 1.0);
          ${outGLSL}
        }`,
    }));
    scene.add(m);
    return u;
  });
  const PASS = new THREE.Color('#8fe3cf'), STOP = new THREE.Color('#ff5a45');
  const pulse = (lane, c) => { gates[lane].uPulse.value = 1; gates[lane].uColor.value.copy(c); };

  /* Skyline: the first skillCount buildings belong to skills */
  let s = 7;
  const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const COUNT = skillCount + 90;
  const buildings = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), null, COUNT);
  const aDim = new Float32Array(COUNT * 3), aSeed = new Float32Array(COUNT), aLit = new Float32Array(COUNT);
  const litGoal = new Float32Array(COUNT);
  const order = [...Array(skillCount).keys()].sort(() => rand() - 0.5);
  for (let i = 0; i < COUNT; i++) {
    const skill = i < skillCount;
    const slot = skill ? order[i] : 0;
    const w = skill ? 4.4 + rand() * 1.4 : 6 + rand() * 7;
    const x = skill ? (slot - (skillCount - 1) / 2) * 6.1 : (rand() - 0.5) * 340;
    const mid = Math.exp(-((x / 85) ** 2));
    const h = skill ? 14 + rand() * 13 + mid * 14 : 12 + rand() * 16 + mid * (12 + rand() * 30);
    const z = skill ? -204 - rand() * 4 : -222 - rand() * 50;
    const d = 6 + rand() * 4;
    M.makeScale(w, h, d).setPosition(x, WATER + h / 2 + 3, z);
    buildings.setMatrixAt(i, M);
    aDim.set([w, h, d], i * 3);
    aSeed[i] = rand() * 100;
  }
  buildings.geometry.setAttribute('aDim', new THREE.InstancedBufferAttribute(aDim, 3));
  buildings.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
  const litAttr = new THREE.InstancedBufferAttribute(aLit, 1);
  buildings.geometry.setAttribute('aLit', litAttr);
  buildings.material = new THREE.ShaderMaterial({
    uniforms: sky,
    vertexShader: `attribute vec3 aDim; attribute float aSeed, aLit; varying vec3 vP, vN, vW; varying float vS, vL;
      void main(){ vP = (position + 0.5) * aDim; vN = normal; vS = aSeed; vL = aLit;
        vec4 w = instanceMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${skyGLSL} varying vec3 vP, vN, vW; varying float vS, vL;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)) + vS) * 43758.5); }
      void main(){
        vec3 v = vW - cameraPosition; float dist = length(v);
        vec3 body = mix(vec3(0.035, 0.085, 0.1), vec3(0.008, 0.03, 0.04), uNight);
        if (abs(vN.y) < 0.5) {
          vec2 g = vec2(abs(vN.x) > 0.5 ? vP.z : vP.x, vP.y) / vec2(0.8, 1.25);
          vec2 f = fract(g);
          float pane = step(0.2, f.x) * step(f.x, 0.8) * step(0.25, f.y) * step(f.y, 0.75);
          float r = hash(floor(g));
          float on = step(r, mix(0.05, 0.14, uNight) + vL * 0.82);
          vec3 warm = mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.85, 0.6), fract(r * 7.0));
          body += warm * pane * on * mix(0.55, 1.15, vL);
          body += vec3(1.0, 0.55, 0.2) * vL * 0.06;
        }
        float haze = smoothstep(90.0, 420.0, dist) * 0.75;
        vec3 air = skyColor(normalize(vec3(v.x, 0.0, v.z)));
        gl_FragColor = vec4(mix(body, air, haze * (1.0 - vL * 0.7)), 1.0);
        ${outGLSL}
      }`,
  });
  buildings.frustumCulled = false;
  scene.add(buildings);
  const landmark = new THREE.MeshBasicMaterial({ color: '#2b535c' });
  const tall = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 7, 78, 8), landmark);
  tall.position.set(-34, WATER + 42, -232);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.6, 20, 6), landmark);
  spire.position.set(-34, WATER + 91, -232);
  const land = new THREE.Mesh(new THREE.BoxGeometry(420, 3.2, 90), new THREE.MeshBasicMaterial({ color: '#17333b' }));
  land.position.set(0, WATER + 1.5, -243);
  scene.add(tall, spire, land);

  /* Orders */
  const N = small ? 34 : 52;
  const mesh = new THREE.InstancedMesh(new RoundedBoxGeometry(1.5, 0.3, 2, 2, 0.1), new THREE.MeshBasicMaterial(), N);
  const trail = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.05, 1).translate(0, 0, 0.5),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }), N);
  mesh.frustumCulled = trail.frustumCulled = false;
  scene.add(mesh, trail);
  const COLORS = { fresh: new THREE.Color('#ffd9a0').multiplyScalar(1.25), good: new THREE.Color('#7fe0ca').multiplyScalar(1.1), bad: new THREE.Color('#ff4330').multiplyScalar(1.35) };
  const orders = Array.from({ length: N }, () => ({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Euler() }));

  const marker = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.3, 1.2, 2.9)), new THREE.LineBasicMaterial({ color: '#ffffff' }));
  marker.visible = false;
  scene.add(marker);

  const state = { mode: 'auto', paused: reduced, time: 0, speed: 10, left: 0, caught: 0, escaped: 0, wrong: 0 };

  function reset(m, z, probe) {
    m.lane = Math.random() < 0.5 ? 0 : 1;
    m.bad = probe ? !probe.verdict.ok : Math.random() < (state.mode === 'game' ? 0.38 : 0.16);
    Object.assign(m, probe || randomOrder(m.bad));
    m.onGate = probe?.onGate;
    m.flying = true; m.passed = z < 0;
    m.spin = Math.random() * 6;
    m.pos.set(LANES[m.lane] + (Math.random() - 0.5) * 1.1, 1.5 + Math.random() * 0.8, z);
    m.rot.set(0, 0, 0);
  }
  const gap = () => (state.mode === 'game' ? 7 + Math.random() * 3 : 3.5 + Math.random() * 3);
  function tail() { return orders.reduce((z, m) => (m.flying ? Math.max(z, m.pos.z) : z), 62); }
  let z0 = 62;
  for (const m of orders) { reset(m, z0); if (m.bad && m.passed) { m.bad = false; Object.assign(m, randomOrder(false)); } z0 -= (62 - FAR) / N; }

  function knock(m) {
    m.flying = false;
    m.vel.set((m.lane ? 1 : -1) * (9 + Math.random() * 5), 10 + Math.random() * 4, 3 + Math.random() * 5);
  }
  function reject(m) {
    if (!m?.flying || m.passed) return;
    if (state.mode === 'game') { if (m.bad) state.caught++; else state.wrong++; report(m.bad ? 'caught' : 'wrong'); }
    knock(m);
    pulse(m.lane, STOP);
  }
  const report = (event) => onGame({ event, left: Math.ceil(state.left), caught: state.caught, escaped: state.escaped, wrong: state.wrong });
  const nextOrder = () => orders.reduce((best, m) => (m.flying && !m.passed && m.pos.z < 42 && (!best || m.pos.z < best.pos.z) ? m : best), null);

  function step(dt) {
    state.time += dt;
    clock.value = state.time;
    if (state.mode === 'game') {
      const before = Math.ceil(state.left);
      state.left -= dt;
      state.speed = 11 + (1 - state.left / GAME_SECONDS) * 7;
      if (state.left <= 0) { stopGame(); return report('over'); }
      if (Math.ceil(state.left) !== before) report('tick');
    }
    for (const m of orders) {
      if (m.flying) {
        m.pos.z -= state.speed * dt;
        if (m.bad) m.rot.set(state.time * 3 + m.spin, 0, Math.sin(state.time * 4 + m.spin) * 0.7);
        if (!m.passed && m.pos.z <= 0) {
          m.passed = true;
          if (m.bad && state.mode === 'auto') { knock(m); pulse(m.lane, STOP); }
          else if (m.bad) { state.escaped++; report('escaped'); }
          else pulse(m.lane, PASS);
          m.onGate?.(); m.onGate = null;
        }
        if (m.pos.z < FAR) reset(m, tail() + gap());
      } else {
        m.vel.y -= 22 * dt;
        m.pos.addScaledVector(m.vel, dt);
        m.rot.x += dt * 7; m.rot.z += dt * 5;
        if (m.pos.y < WATER - 1) reset(m, tail() + gap());
      }
    }
    for (const g of gates) g.uPulse.value *= Math.exp(-dt * 4);
  }

  const Q = new THREE.Quaternion(), V = new THREE.Vector3(1, 1, 1), T = new THREE.Vector3(), still = new THREE.Quaternion();
  function drawOrders() {
    orders.forEach((m, i) => {
      mesh.setMatrixAt(i, M.compose(m.pos, Q.setFromEuler(m.rot), V));
      const c = m.bad ? COLORS.bad : m.passed ? COLORS.good : COLORS.fresh;
      mesh.setColorAt(i, c);
      T.set(1, 1, m.flying && !m.bad ? 6 : 0.001);
      trail.setMatrixAt(i, M.compose(m.pos, still, T));
      trail.setColorAt(i, c);
    });
    for (const o of [mesh, trail]) { o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; }
    const target = state.mode === 'game' ? nextOrder() : hovered;
    marker.visible = !!target;
    if (target) marker.position.copy(target.pos);
  }

  /* Pointer: nearest order on screen, with a forgiving radius for touch */
  let hovered = null, drag = null, yaw = 0, pitch = 0, yawGoal = 0, pitchGoal = 0;
  const P = new THREE.Vector3();
  function pick(e) {
    const radius = e.pointerType === 'touch' ? 44 : 30;
    let best = null, bd = radius;
    for (const m of orders) {
      if (!m.flying || (state.mode === 'game' && m.passed)) continue;
      P.copy(m.pos).project(camera);
      if (P.z > 1 || P.z < -1) continue;
      const d = Math.hypot((P.x + 1) / 2 * innerWidth - e.clientX, (1 - P.y) / 2 * innerHeight - e.clientY);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (state.mode === 'game') { reject(pick(e)); return; }
    drag = { x: e.clientX, y: e.clientY, yaw: yawGoal, pitch: pitchGoal, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 6) { drag.moved = true; canvas.classList.add('dragging'); }
      if (drag.moved) {
        yawGoal = THREE.MathUtils.clamp(drag.yaw + dx * 0.0025, -0.9, 0.9);
        pitchGoal = THREE.MathUtils.clamp(drag.pitch + dy * 0.0015, -0.2, 0.35);
        dirty = true;
      }
    } else if (state.mode === 'auto' && e.pointerType !== 'touch') {
      const h = pick(e);
      if (h !== hovered) { hovered = h; dirty = true; canvas.classList.toggle('hot', !!h); }
    }
  });
  const drop = (e) => {
    if (drag && !drag.moved && e.type === 'pointerup') {
      const m = pick(e);
      if (m) { hovered = m; onInspect(m); dirty = true; }
    }
    drag = null;
    canvas.classList.remove('dragging');
  };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('pointerleave', () => { if (!drag && hovered) { hovered = null; dirty = true; } });

  /* Camera */
  const view = (k) => ({ p: new THREE.Vector3(...VIEWS[k].p), t: new THREE.Vector3(...VIEWS[k].t), shift: VIEWS[k].shift, night: VIEWS[k].night });
  const goal = view('hero'), now = view('hero');
  const mix = (a, b, t) => a + (b - a) * t;
  function setView(a, b, t) {
    yawGoal *= 0.9; pitchGoal *= 0.9;
    const A = view(a), B = view(b);
    goal.p.lerpVectors(A.p, B.p, t); goal.t.lerpVectors(A.t, B.t, t);
    goal.shift = mix(A.shift, B.shift, t); goal.night = mix(A.night, B.night, t);
    if (reduced) snap();
    dirty = true;
  }
  function snap() { now.p.copy(goal.p); now.t.copy(goal.t); now.shift = goal.shift; now.night = goal.night; }

  let W = 1, H = 1, quality = 1, slow = 0;
  // Phones skip bloom but keep the same color pipeline, so blending matches.
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  if (!small) composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.6, 1));
  composer.addPass(new OutputPass());
  function resize() {
    W = innerWidth; H = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2) * quality);
    renderer.setSize(W, H, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(W, H);
    camera.aspect = W / H;
    camera.fov = camera.aspect < 0.8 ? 62 : 45;
    dirty = true;
  }

  const L = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3();
  function placeCamera(dt) {
    const k = 1 - Math.exp(-dt * 3.2);
    now.p.lerp(goal.p, k); now.t.lerp(goal.t, k);
    now.shift = mix(now.shift, goal.shift, k); now.night = mix(now.night, goal.night, k);
    yaw = mix(yaw, yawGoal, 1 - Math.exp(-dt * 9)); pitch = mix(pitch, pitchGoal, 1 - Math.exp(-dt * 9));
    L.subVectors(now.t, now.p).applyAxisAngle(UP, yaw);
    side.crossVectors(L, UP).normalize();
    L.applyAxisAngle(side, pitch);
    camera.position.copy(now.p);
    camera.lookAt(L.add(now.p));
    // On phones the subject moves up instead of sideways, since text sits below.
    if (W < 701) camera.setViewOffset(W, H, 0, H * now.shift * 0.9, W, H);
    else camera.setViewOffset(W, H, -W * now.shift * (W / H < 1.45 ? 1.4 : 1), 0, W, H);
    camera.updateMatrixWorld();
    sky.uNight.value = now.night;
    scene.fog.color.lerpColors(fogDay, fogNight, now.night);
    hemi.intensity = mix(1.5, 0.65, now.night);
    front.intensity = mix(1.5, 0.7, now.night);
    sun.intensity = mix(2.6, 0.3, now.night);
    landmark.color.set('#35565b').lerp(new THREE.Color('#12303a'), now.night);
    return now.p.distanceToSquared(goal.p) > 1e-4 || Math.abs(yaw - yawGoal) > 1e-4 || Math.abs(now.night - goal.night) > 1e-3;
  }

  let dirty = true, last = performance.now();
  function frame(t) {
    const dt = Math.min(Math.max((t - last) / 1000, 0), 0.05);
    last = t;
    // Trade resolution for smoothness on slower GPUs.
    slow = dt > 0.022 ? slow + 1 : Math.max(slow - 2, 0);
    if (slow > 50 && quality > 0.5) { quality -= 0.2; slow = 0; resize(); }
    const running = !state.paused || state.mode === 'game';
    if (!running && !dirty) return;
    if (running) step(dt);
    let fading = false;
    for (let i = 0; i < skillCount; i++) {
      const d = litGoal[i] - aLit[i];
      if (d) { aLit[i] = reduced || Math.abs(d) < 0.01 ? litGoal[i] : aLit[i] + d * Math.min(dt * 5, 1); fading = true; }
    }
    if (fading) litAttr.needsUpdate = true;
    const moving = placeCamera(dt);
    drawOrders();
    composer.render();
    dirty = moving || fading;
  }

  function startGame() {
    Object.assign(state, { mode: 'game', left: GAME_SECONDS, caught: 0, escaped: 0, wrong: 0, speed: 11 });
    hovered = null; yawGoal = pitchGoal = 0;
    let z = 46;
    for (const m of orders) { reset(m, z); z += gap(); }
    setView('game', 'game', 0);
    report('start');
  }
  function stopGame() {
    if (state.mode !== 'game') return;
    state.mode = 'auto'; state.speed = 10;
    dirty = true;
  }

  resize();
  snap();
  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', () => { renderer.setAnimationLoop(null); document.documentElement.classList.add('no-3d'); });
  renderer.setAnimationLoop(frame);

  return {
    setView, startGame, stopGame,
    rejectNext: () => reject(nextOrder()),
    setPaused(v) { state.paused = v; dirty = true; },
    isPaused: () => state.paused,
    clearSelection() { hovered = null; dirty = true; },
    light(i, on) { litGoal[i] = on ? 1 : 0; dirty = true; },
    // Reuse the order farthest from view so the stream keeps its size.
    send(probe) {
      const m = orders.reduce((a, b) => (b.flying && b.pos.z < a.pos.z ? b : a), orders[0]);
      reset(m, 20, probe);
      m.pos.x = LANES[m.lane];
      hovered = m;
    },
    debug: { state, orders, camera, renderer, nextOrder },
  };
}
