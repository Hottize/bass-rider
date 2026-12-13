/* Геометрия вагона скоростного поезда. Общий модуль: игра (main.js) и просмотрщик trainview.html. */
import * as THREE from './lib/three.module.min.js';
import { Builder, M4 } from './art.js?v=20261213113623';
export const CAR_L = 14, CAR_GAP = 0, TRAIN_N = 6, TRAIN_X = 36, TRAIN_S = 1.35;
export const TRN_Y = [0.45, 1.3, 2.2, 2.42, 2.62, 3.22, 3.55, 3.75], TRN_X = [1.4, 1.5, 1.55, 1.56, 1.56, 1.45, 1.1, 0.6]; // сечение вагона (как у ICE: прямые борта, скошенная крыша)
const TRN_WHITE = [1.3, 1.32, 1.4], TRN_GLASS = [0.07, 0.09, 0.16], TRN_SKIRT = [0.15, 0.17, 0.21], TRN_RED = [0.9, 0.1, 0.15], TRN_ROOF = [0.78, 0.8, 0.86];
export const trainCarGeo = (nose) => { // нос: 1 — впереди (-z), -1 — сзади, 0 — без. Вагон — призма по сечению, нос — клин с большим тёмным лобовым стеклом
  const b = new Builder(), L2 = CAR_L / 2, ring = (sx, sy, lift = 0) => { // 15 точек по кругу: правый борт снизу вверх, затем левый сверху вниз
    const r = []; for (let k = 0; k < 8; k++) { const y = (TRN_Y[k] - 0.45) * sy; r.push([TRN_X[k] * sx, 0.45 + y + lift * Math.max(0, 1 - y / 2.2)]); } for (let k = 7; k >= 0; k--) { const y = (TRN_Y[k] - 0.45) * sy; r.push([-TRN_X[k] * sx, 0.45 + y + lift * Math.max(0, 1 - y / 2.2)]); } return r;
  };
  const face = (r0, z0, r1, z1, e, colFn) => { // грань между кольцами r0/r1 на участке e (0..14); номер полосы: e<7 справа, дальше слева зеркально
    const k = e < 7 ? e : 14 - e, a = [r0[e][0], r0[e][1], z0], bb = [r0[e + 1][0], r0[e + 1][1], z0], c = [r1[e + 1][0], r1[e + 1][1], z1], d = [r1[e][0], r1[e][1], z1];
    const mx = (a[0] + bb[0]) / 2, my = (a[1] + bb[1]) / 2 - 2.4;
    b.quad(a, bb, c, d, colFn(k), undefined, [mx, my, 0]);
  };
  const band = (k) => k === 0 ? TRN_SKIRT : k === 2 ? TRN_RED : k === 4 ? TRN_GLASS : k >= 5 ? (k === 5 ? TRN_WHITE : TRN_ROOF) : TRN_WHITE;
  const R0 = ring(1, 1);
  for (let e = 0; e < 15; e++) if (e !== 7) face(R0, -L2, R0, L2, e, band); // e=7 — верхняя грань между точками (0.6,3.75) и (-0.6,3.75)
  b.quad([0.6, 3.75, -L2], [-0.6, 3.75, -L2], [-0.6, 3.75, L2], [0.6, 3.75, L2], TRN_ROOF, undefined, [0, 1, 0]);
  if (nose !== 1) b.geo(new THREE.BoxGeometry(1, 1, 1), M4(0, 2.15, -L2, 3.0, 3.1, 0.3), () => [0.1, 0.11, 0.14], [1, 1, 0, 0]); // гофр между вагонами (у головного спереди его нет)
  b.geo(new THREE.BoxGeometry(1, 1, 1), M4(0, 3.95, 0, 1.0, 0.3, 3), () => [0.35, 0.37, 0.42], [1, 1, 0, 0]); // токоприёмник
  if (nose) { // клин, как раньше (NL=5), кончик — выпуклый тёмный бампер-купол вместо плоской заглушки
    const N = 8, NL = 5; let prev = R0, pz = -nose * L2, sx = 1, sy = 1;
    for (let n = 1; n <= N; n++) {
      const t = n / N; sx = 1 - 0.55 * Math.pow(t, 1.5); sy = 1 - 0.55 * Math.pow(t, 1.25); const cur = ring(sx, sy, 0), z = -nose * (L2 + NL * t);
      for (let e = 0; e < 15; e++) if (e !== 7) face(prev, pz, cur, z, e, (k) => k === 0 ? TRN_SKIRT : k === 2 ? (n < 4 ? TRN_RED : TRN_WHITE) : k === 4 ? TRN_GLASS : k === 5 ? (n >= 3 ? TRN_GLASS : TRN_WHITE) : k >= 6 ? (n >= 4 ? TRN_GLASS : TRN_ROOF) : TRN_WHITE);
      b.quad([prev[7][0], prev[7][1], pz], [prev[8][0], prev[8][1], pz], [cur[8][0], cur[8][1], z], [cur[7][0], cur[7][1], z], n >= 4 ? TRN_GLASS : TRN_ROOF, undefined, [0, 1, 0]);
      prev = cur; pz = z;
    }
    const DL = 0.55, DN = 5; // купол: 4 пояса по четверти окружности, выступает на DL
    for (let d = 1; d <= DN; d++) {
      const ph = d / DN * Math.PI / 2, f = Math.cos(ph), cur = ring(sx * (0.62 + 0.38 * f), sy * (0.62 + 0.38 * f), 0), z = -nose * (L2 + NL + DL * Math.sin(ph));
      for (let e = 0; e < 15; e++) if (e !== 7) face(prev, pz, cur, z, e, () => TRN_SKIRT);
      b.quad([prev[7][0], prev[7][1], pz], [prev[8][0], prev[8][1], pz], [cur[8][0], cur[8][1], z], [cur[7][0], cur[7][1], z], TRN_SKIRT, undefined, [0, 1, 0]);
      prev = cur; pz = z;
    }
    const cy = prev.reduce((a, p) => a + p[1], 0) / prev.length;
    for (let e = 0; e < prev.length; e++) { const p = prev[e], q = prev[(e + 1) % prev.length]; b.quad([0, cy, pz], [p[0], p[1], pz], [q[0], q[1], pz], [0, cy, pz], TRN_SKIRT, undefined, [0, 0, -nose]); }
  }
  return b.build();
};
