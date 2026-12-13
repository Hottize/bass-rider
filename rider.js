// rider.js — сноубордист со скелетом: сегменты тела растягиваются между суставами,
// ноги стоят на доске (2-звенная IK), корпус подаётся в повороты, колени пружинят,
// руки балансируют, в воздухе при вращении/сальто персонаж берётся за доску.
// Используется игрой (main.js) и стендом персонажа (character.html).
import * as THREE from './lib/three.module.min.js';
import { makeRider, LOOKS } from './art.js?v=20261213114820';

const V3 = THREE.Vector3, _Y = new V3(0, 1, 0), _d = new V3(), _p = new V3();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ANKLE_Y = 0.5;
export { LOOKS };

// 2-звенная IK: от корня a к цели c, сустав сгибается в сторону pole; возвращает сустав и достижимую цель
function ik(a, c, L1, L2, pole) {
  _d.subVectors(c, a); const raw = _d.length(); _d.multiplyScalar(1 / (raw || 1));
  const L = clamp(raw, Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.002);
  const x = (L1 * L1 - L2 * L2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  const joint = new V3().copy(a).addScaledVector(_d, x).addScaledVector(_p, h);
  const end = new V3().copy(a).addScaledVector(_d, L);
  return [joint, end];
}
function seg(m, a, b) { // единичный сегмент от a до b
  _d.subVectors(b, a); const L = _d.length() || 1e-4;
  m.position.copy(a); m.quaternion.setFromUnitVectors(_Y, _d.multiplyScalar(1 / L)); m.scale.set(1, L, 1);
}

export function createRider(mkMat, look = LOOKS.red) {
  const G = makeRider(look), mat = mkMat(G.tex), D = G.dims, LEG = D.leg, ARM = D.arm;
  const group = new THREE.Group(), body = new THREE.Group();
  const M = (g, parent = body) => { const m = new THREE.Mesh(g, mat); parent.add(m); return m; };
  const board = new THREE.Mesh(G.board, mat);
  const pelvis = M(G.pelvis); pelvis.rotation.order = 'YZX'; const torso = new THREE.Group(); torso.rotation.order = 'YZX'; body.add(torso);
  M(G.torso, torso);
  const head = M(G.head, torso); head.position.y = 0.76; // голова сидит низко, шея почти скрыта воротником head.rotation.order = 'YZX';
  const legs = [-0.5, 0.55].map((z) => ({ z, thigh: M(G.thigh), shin: M(G.shin), knee: M(G.knee) }));
  const arms = [-1, 1].map((k) => ({ k, up: M(G.upperArm), fore: M(G.foreArm), elbow: M(G.elbow), glove: M(G.glove) }));
  group.add(board, body); body.scale.setScalar(D.scale);

  // состояние анимации (сглаженное)
  const A = { c: 0, cv: 0, crouch: 0.2, crouchV: 0, land: 0, grab: 0, air: 0, t: Math.random() * 10 };
  /* s: { carve: -1..1 (вправо = на носок), air: bool, grab: 0..1, spinV, flipV } */
  function update(dt, s) {
    dt = Math.min(dt, 0.05); A.t += dt;
    // пружина с лёгким перехлёстом: тело «догоняет» поворот, руки дёргаются для баланса
    A.cv += ((clamp(s.carve, -1, 1) - A.c) * 90 - A.cv * 11) * dt; A.c += A.cv * dt;
    A.air += ((s.air ? 1 : 0) - A.air) * Math.min(1, dt * 6);
    const spinning = s.air ? clamp(Math.max(Math.abs(s.spinV || 0), Math.abs(s.flipV || 0)) / 4, 0, 1) : 0;
    A.grab += ((s.air ? Math.max(s.grab || 0, spinning) : 0) - A.grab) * Math.min(1, dt * 9);
    A.land = Math.max(0, A.land - dt * 1.6);
    const c = A.c, g = A.grab, m = s.sw ? -1 : 1; // m=-1 — свитч: вся поза зеркалится по оси доски, ведущей становится другая сторона
    // присед: глубже в повороте, в воздухе, на граб и в момент приземления (пружинит коленями)
    const crT = 0.16 + 0.2 * Math.abs(c) + 0.18 * A.air + 0.1 * g + 0.75 * A.land + Math.sin(A.t * 2.1) * 0.015;
    A.crouchV += ((crT - A.crouch) * 150 - A.crouchV * 14) * dt; A.crouch = Math.min(0.95, A.crouch + A.crouchV * dt); // недодемпфированная пружина: присел и чуть отпружинил

    // доска: на грабе подтягивается к корпусу и чуть наклоняется
    board.position.set(0, g * 0.36, 0); board.rotation.set(g * 0.15 * m, 0, 0); board.updateMatrix();

    // таз: на носок — вперёд (+x), на пятку — назад, «садимся»
    const H = new V3(0.03 + c * 0.28 - 0.08 * Math.max(-c, 0), D.hipY - A.crouch * 0.5 - 0.1 * Math.max(-c, 0) + g * 0.08, 0.03 * m); // на грабе таз не проваливается ниже колен
    const pYaw = 0.12 + c * 0.12;
    pelvis.position.copy(H); pelvis.rotation.set(0, pYaw * m, 0);
    // корпус: довёрнут по ходу (к носу доски), наклон вперёд/назад и вбок по повороту
    const tYaw = 0.6 + c * 0.22 - g * 0.15 + A.cv * 0.02;
    torso.position.copy(H);
    torso.rotation.set((c * 0.12 - A.cv * 0.015) * m, tYaw * m, -(0.14 + 0.3 * Math.max(c, 0) - 0.12 * Math.max(-c, 0) + 0.62 * g + 0.2 * A.crouch + 0.25 * A.land));
    torso.updateMatrix();
    head.rotation.set(-c * 0.08 * m, (1.45 - tYaw) * m, 0.12 + 0.3 * g); // голова смотрит вниз по склону

    // ноги: щиколотки закреплены на доске, колени сгибаются вперёд
    for (const L of legs) {
      const ankle = new V3(0.02, ANKLE_Y, L.z * m).applyMatrix4(board.matrix);
      const hip = new V3(-0.02, -0.02, L.z * 0.23 * m).applyAxisAngle(_Y, pYaw * m).add(H);
      const [knee, end] = ik(hip, ankle, LEG[0], LEG[1], new V3(1, 0.1, L.z * 0.25 * m));
      seg(L.thigh, knee, hip); seg(L.shin, end, knee); L.knee.position.copy(knee);
    }
    // руки: баланс, в повороте ведущая рука тянется по ходу, на грабе передняя рука держит носочный кант
    const toW = (x, y, z) => new V3(x, y, z * m).applyMatrix4(torso.matrix);
    for (const R of arms) {
      const k = R.k, sh = toW(0, 0.655, D.sh * k), sway = Math.sin(A.t * 1.9 + k) * 0.03;
      const lead = k < 0; // передняя рука (со стороны носа доски)
      let hand = lead
        ? toW(0.26 + 0.18 * c + sway + 0.1 * A.land, 0.2 - 0.08 * c + 0.2 * A.air - A.cv * 0.02 + 0.15 * A.land, -0.55 - 0.08 * Math.abs(c) - 0.12 * A.land)
        : toW(0.02 - 0.2 * c - sway, 0.16 + 0.12 * c + 0.25 * A.air + A.cv * 0.02 + 0.15 * A.land, 0.55 + 0.12 * A.land); // на приземлении руки разводятся для баланса
      const grabHand = lead ? toW(0.4, 0.26, -0.34) : toW(-0.12, 0.42, 0.78); // передняя рука: вперёд и согнута в локте, задняя — в сторону // задняя рука — в сторону для баланса
      hand.lerp(grabHand, g);
      const pole = new V3(-0.6, -1, 0.5 * k * m).transformDirection(torso.matrix); // локоть всегда смотрит назад-вниз: рука не выгибается
      const [elbow, wrist] = ik(sh, hand, ARM[0], ARM[1], pole);
      seg(R.up, elbow, sh); seg(R.fore, wrist, elbow); R.elbow.position.copy(elbow);
      seg(R.glove, wrist, wrist.clone().add(_d.subVectors(wrist, elbow).normalize())); R.glove.scale.set(1, 1, 1);
    }
  }
  function landed(force = 1) { A.land = Math.min(1, A.land + force); A.crouchV += 4.5 * force; } // удар: резко вниз, потом пружина
  update(0.016, { carve: 0, air: false });
  return { group, board, body, update, landed, look };
}
