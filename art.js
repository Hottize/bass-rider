// art.js — модели и рисованные текстуры в духе Dreamcast-эпохи:
// низкополигональные формы, вся детализация — в нарисованных текстурах, листва — вырезки по альфе,
// мультяшные пропорции персонажа, яркие насыщенные цвета.
import * as THREE from './lib/three.module.min.js';

/* ───────────── сборщик геометрии ───────────── */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  tri(a, b, c, col, uv, nrm) {
    let n = cross(sub(b, a), sub(c, a));
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    [a, b, c].forEach((pt, j) => {
      this.p.push(pt[0], pt[1], pt[2]);
      if (nrm) this.n.push(nrm[j * 3], nrm[j * 3 + 1], nrm[j * 3 + 2]); else this.n.push(n[0], n[1], n[2]);
      const cc = typeof col === 'function' ? col(pt, n) : col; this.c.push(cc[0], cc[1], cc[2]);
      if (uv) this.u.push(uv[j * 2], uv[j * 2 + 1]); else this.u.push(pt[0] * 0.5 + pt[2] * 0.25, pt[1] * 0.5 + pt[2] * 0.25);
    });
  }
  // четырёхугольник a-b-c-d; hint — направление, куда должна смотреть лицевая сторона
  quad(a, b, c, d, col, uv, hint) {
    const U = uv || [0, 0, 1, 0, 1, 1, 0, 1], n = cross(sub(b, a), sub(c, a));
    if (hint && n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0) {
      this.tri(a, c, b, col, [U[0], U[1], U[4], U[5], U[2], U[3]]); this.tri(a, d, c, col, [U[0], U[1], U[6], U[7], U[4], U[5]]);
    } else {
      this.tri(a, b, c, col, [U[0], U[1], U[2], U[3], U[4], U[5]]); this.tri(a, c, d, col, [U[0], U[1], U[4], U[5], U[6], U[7]]);
    }
  }
  quad2(a, b, c, d, col, uv) { // двусторонний (листва)
    const U = uv || [0, 0, 1, 0, 1, 1, 0, 1];
    this.quad(a, b, c, d, col, U); this.quad(a, d, c, b, col, [U[0], U[1], U[6], U[7], U[4], U[5], U[2], U[3]]);
  }
  geo(g, m, col, uvm = [1, 1, 0, 0], flat = false) {
    g = g.index ? g.toNonIndexed() : g.clone(); g.applyMatrix4(m);
    const P = g.attributes.position, T = g.attributes.uv, N = flat ? null : g.attributes.normal;
    const uvAt = (i) => [T.getX(i) * uvm[0] + uvm[2], T.getY(i) * uvm[1] + uvm[3]];
    const nAt = (i) => { const x = N.getX(i), y = N.getY(i), z = N.getZ(i), l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
    for (let i = 0; i < P.count; i += 3) {
      this.tri([P.getX(i), P.getY(i), P.getZ(i)], [P.getX(i + 1), P.getY(i + 1), P.getZ(i + 1)], [P.getX(i + 2), P.getY(i + 2), P.getZ(i + 2)], col,
        [...uvAt(i), ...uvAt(i + 1), ...uvAt(i + 2)], N ? [...nAt(i), ...nAt(i + 1), ...nAt(i + 2)] : undefined);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    return g;
  }
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function M4(x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz));
}
const W1 = [1, 1, 1], _Y = new THREE.Vector3(0, 1, 0);
// сужающийся цилиндр от точки a (радиус ra) к точке c (радиус rc)
function limb(b, a, c, ra, rc, uvm, seg = 7, col = W1) {
  const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c), d = C.clone().sub(A), L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(_Y, d.normalize());
  const m = new THREE.Matrix4().compose(A.clone().add(C).multiplyScalar(0.5), q, new THREE.Vector3(1, L, 1));
  b.geo(new THREE.CylinderGeometry(rc, ra, 1, seg, 1), m, col, uvm);
}
const hash3 = (x, y, z) => { const n = Math.sin(Math.round(x * 1000) * 0.1271 + Math.round(y * 1000) * 0.3117 + Math.round(z * 1000) * 0.0747) * 43758.5453; return n - Math.floor(n); };
function jitter(g, amt, seed = 0) { // неровные камни: смещение вершин, одинаковое для совпадающих точек
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + (hash3(x + seed, y, z) - 0.5) * amt;
    P.setXYZ(i, x * k, y * (1 + (hash3(z, x + seed, y) - 0.5) * amt * 0.6), z * k);
  }
  return g;
}
function seeded(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

/* ───────────── рисованные текстуры ───────────── */
function paintAtlas(W, H, draw) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), R = {};
  // reg: рисуем внутри прямоугольника, координаты локальные; запоминаем UV-область (с отступом 1px от соседей)
  const reg = (name, x, y, w, h, fn) => {
    R[name] = [(w - 2) / W, (h - 2) / H, (x + 1) / W, 1 - (y + h - 1) / H];
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore();
  };
  draw(g, reg);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return { tex: t, R, canvas: c };
}
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function vgrad(g, h, stops) { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; }
function grain(g, w, h, rnd, a = 0.06, n = 1) {
  for (let i = 0; i < w * h / 10 * n; i++) { g.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(rnd() * w, rnd() * h, 2, 1); }
}

/* ───────────── персонаж: свой сноубордист, мультяшные пропорции ───────────── */
const C = { RED: '#e8141e', DRED: '#94101a', WHITE: '#f4f6fb', NAVY: '#1e2a6e', NAVY2: '#141b48', YEL: '#ffcf1a', BLK: '#17171f', GREY: '#454856', CYAN: '#19b8ff', SKIN: '#f2b48c' };
const PUFF = 0.13; // высота секции пуховика
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join(''); };
/* линзы маски: цвета градиента сверху вниз */
export const LENSES = {
  fire: { name: 'Fire', c: ['#f0b050', '#c2503c', '#2a2a52'] }, ice: { name: 'Ice', c: ['#c8ecff', '#3a8ad8', '#16264e'] },
  emerald: { name: 'Emerald', c: ['#d2f2a8', '#2f9a5a', '#10342a'] }, silver: { name: 'Silver', c: ['#f4f4f8', '#9aa0ac', '#383b46'] },
  gold: { name: 'Gold', c: ['#fff2a8', '#d8a020', '#4e3210'] }, violet: { name: 'Violet', c: ['#f2b8ff', '#9a3ad8', '#261248'] },
  rose: { name: 'Rose', c: ['#ffd6de', '#e05a7a', '#46182a'] }, smoke: { name: 'Smoke', c: ['#7a7a82', '#3a3a42', '#141418'] },
};
/* рисунки на доске (цвета — board1 фон, board2 рисунок) */
export const BOARD_ARTS = { ridge: 'Ridge', stripes: 'Stripes', chevron: 'Chevrons', flames: 'Flames', camo: 'Camo', stars: 'Stars', wave: 'Waves', split: 'Split', checker: 'Checker' };
function paintBoardArt(g, w, h, L, rnd) { // u — вдоль доски, v — поперёк; края (нос/хвост) остаются под цвет board2
  const c2 = L.board2, path = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
  g.save(); g.beginPath(); g.rect(w * 0.07, 0, w * 0.86, h); g.clip();
  switch (L.boardArt) {
    case 'stripes': g.fillStyle = c2; for (let x = -h; x < w; x += 46) { path([[x, h], [x + 22, h], [x + 22 + h * 0.6, 0], [x + h * 0.6, 0]]); g.fill(); } break;
    case 'chevron': g.strokeStyle = c2; g.lineWidth = 12; g.lineJoin = 'miter'; for (let x = w * 0.14; x < w * 0.9; x += 52) { path([[x + 30, h * 0.1], [x, h * 0.5], [x + 30, h * 0.9]]); g.stroke(); /* остриём к носу доски */ } break;
    case 'flames': g.fillStyle = c2; for (let k = 0; k < 2; k++) { const y0 = k ? h : 0, d = k ? -1 : 1; g.beginPath(); g.moveTo(w * 0.07, y0);
      for (let x = w * 0.07; x <= w * 0.93; x += 18) { const t = (x - w * 0.07) / (w * 0.86), a = h * (0.12 + 0.3 * Math.sin(t * Math.PI)) * (0.6 + rnd() * 0.6); g.quadraticCurveTo(x + 9, y0 + d * a * 1.4, x + 18, y0 + d * a * 0.4); }
      g.lineTo(w * 0.93, y0); g.closePath(); g.fill(); } break;
    case 'camo': for (let i = 0; i < 70; i++) { g.fillStyle = i % 3 ? c2 : shade(L.board1, 0.6); g.globalAlpha = 0.85; g.beginPath(); g.ellipse(w * 0.07 + rnd() * w * 0.86, rnd() * h, 14 + rnd() * 26, 8 + rnd() * 14, rnd() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; break;
    case 'stars': g.fillStyle = c2; for (let i = 0; i < 26; i++) { const cx = w * 0.09 + rnd() * w * 0.82, cy = rnd() * h, r = 5 + rnd() * 9; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.fill(); } break;
    case 'wave': g.strokeStyle = c2; g.lineWidth = 5; for (let k = 0; k < 5; k++) { g.beginPath(); for (let x = w * 0.07; x <= w * 0.93; x += 6) g.lineTo(x, h * (0.18 + k * 0.16) + Math.sin(x * 0.045 + k) * 8); g.stroke(); } break;
    case 'split': g.fillStyle = c2; path([[w * 0.45, 0], [w, 0], [w, h], [w * 0.55, h]]); g.fill(); break;
    case 'checker': g.fillStyle = c2; for (let x = 0; x < w; x += 24) for (let y = 0; y < h; y += 24) if (((x + y) / 24) % 2 === 0) g.fillRect(x, y, 24, 24); break;
    default: { // хребет
      g.strokeStyle = c2; g.lineWidth = 3; g.globalAlpha = 0.85; const ridgeY = (i, k) => h * (0.72 + k * 0.06 - 0.35 * Math.abs(Math.sin(i * 0.55)) * (1 - Math.abs(i - 20) / 26) * (1 - k * 0.2));
      for (let k = 0; k < 4; k++) { g.globalAlpha = k ? 0.5 : 0.85; g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(w * (0.12 + i * 0.019), ridgeY(i, k)); g.stroke(); }
      g.globalAlpha = 1;
    }
  }
  g.restore();
}
export function makeRider(L0 = LOOKS.red) {
  const L = { lens: 'fire', boardArt: 'ridge', accent: '#d8d0bc', ...L0 }; L.pantsDark = L0.pantsDark || shade(L.pants, 0.72);
  const rnd = seeded(11), FEM = L.body === 'f', K = FEM ? 0.9 : 1; // FEM: женская фигура — уже плечи, талия, тоньше руки и ноги
  // мягкая складка ткани: тёмная полоса с размытием и блик рядом
  const crease = (g, pts, w = 5, a = 0.16) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [k, o, col] of [[1, 0, `rgba(0,0,0,${a * 0.5})`], [0.55, 0, `rgba(0,0,0,${a})`], [0.5, 2.5, `rgba(255,255,255,${a * 0.45})`]]) {
      g.strokeStyle = col; g.lineWidth = w * k; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + o, y - o * 0.5) : g.moveTo(x + o, y - o * 0.5))); g.stroke();
    }
  };
  const wave = (x0, x1, y, amp, n) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y + Math.sin(i * 1.7 + y) * amp]);
  const fabric = (g, w, h, col) => { // база ткани: цвет, мягкий объём сверху вниз, зерно
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    g.fillStyle = vgrad(g, h, [[0, 'rgba(255,255,255,0.10)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.22)']]); g.fillRect(0, 0, w, h);
    grain(g, w, h, rnd, 0.045, 1.5);
  };
  const TXT = String(L.boardText ?? 'BASS RIDER').toUpperCase().slice(0, 16);
  const boardText = (g, x, y, maxW, size, mirror) => { // свой текст на доске, цвет — boardTextColor
    if (!TXT.trim()) return;
    g.save(); g.translate(x, y); if (mirror) g.scale(-1, 1);
    g.font = `italic 900 ${size}px Arial Black, Arial`; const tw = g.measureText(TXT).width; if (tw > maxW) g.scale(maxW / tw, 1);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.strokeText(TXT, 0, 0);
    g.fillStyle = L.boardTextColor || '#ffffff'; g.fillText(TXT, 0, 0); g.restore();
  };
  const A = paintAtlas(512, 512, (g, reg) => {
    const baffles = (w, h, n) => { for (let i = 0; i < n; i++) { const y1 = h * i / n, y0 = h * (i + 1) / n, gr = g.createLinearGradient(0, y1, 0, y0);
      gr.addColorStop(0, 'rgba(0,0,0,0.3)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.13)'); gr.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = gr; g.fillRect(0, y1, w, y0 - y1); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, y1, w, 1.5); } };
    reg('jacket', 0, 0, 256, 128, (w, h) => { // развёртка куртки: u=0.25 грудь (+x), u=0.75 спина; v=0 низ
      const Y = (v) => (1 - v) * h, X = (u) => u * w;
      fabric(g, w, h, L.jacket);
      const edge = (u) => 0.74 - 0.06 * (Math.cos(4 * Math.PI * (u - 0.25)) + 1) / 2; // верхняя вставка (плечи) другим цветом
      g.fillStyle = L.jacket2; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); for (let i = 0; i <= 64; i++) { const u = 1 - i / 64; g.lineTo(X(u), Y(edge(u))); } g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, Y(0.07), w, h); // кулиса по низу
      for (const u of [0.18, 0.32]) { g.fillStyle = '#1a1a1a'; g.fillRect(X(u) - 1, Y(0.05), 3, 6); }
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(X(0.25) - 6, 0, 12, h); // ветрозащитная планка и молния
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(X(0.25) - 6, 0, 3, h);
      g.fillStyle = '#18181c'; g.fillRect(X(0.25) + 2, 0, 2, h);
      g.strokeStyle = '#18181c'; g.lineWidth = 2; // карманы на молнии
      for (const [a, b] of [[0.15, 0.18], [0.35, 0.32]]) { g.beginPath(); g.moveTo(X(a), Y(0.42)); g.lineTo(X(b), Y(0.2)); g.stroke(); }
      g.beginPath(); g.moveTo(X(0.29), Y(0.66)); g.lineTo(X(0.33), Y(0.58)); g.stroke();
      // складки: от пояса вверх по бокам, собранная ткань на талии
      for (let i = 0; i < 18; i++) { const u = rnd(), v0 = 0.08 + rnd() * 0.15; crease(g, [[X(u), Y(v0)], [X(u + (rnd() - 0.5) * 0.04), Y(v0 + 0.2 + rnd() * 0.25)], [X(u + (rnd() - 0.5) * 0.06), Y(v0 + 0.45 + rnd() * 0.2)]], 4 + rnd() * 4, 0.13); }
      for (let i = 0; i < 4; i++) crease(g, wave(0, w, Y(0.12 + i * 0.05), 1.5, 24), 3, 0.1);
      for (let v0 = 0; v0 < 1; v0 += PUFF / 0.92) { // объём секций пуховика: светлая середина валика, тёмная стёжка
        const y0 = Y(v0), y1 = Y(Math.min(1, v0 + PUFF / 0.92)), gr = g.createLinearGradient(0, y1, 0, y0);
        gr.addColorStop(0, 'rgba(0,0,0,0.28)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.28)');
        g.fillStyle = gr; g.fillRect(0, y1, w, y0 - y1); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, y0 - 1, w, 1.5);
      }
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(X(0.75) - 9, Y(0.82), 18, 8); // маленькая нашивка на спине
      g.fillStyle = L.accent; g.font = 'bold 7px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('JR', X(0.75), Y(0.82) + 4);
    });
    reg('sleeve', 0, 128, 128, 64, (w, h) => { // предплечье: v=0 у кисти, ткань собирается гармошкой
      fabric(g, w, h, L.jacket);
      baffles(w, h, 4);
      for (let i = 0; i < 6; i++) crease(g, wave(0, w, h * (0.42 + i * 0.075), 2, 10), 4, 0.12);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, h * 0.85, w, h);
    });
    reg('upperarm', 128, 128, 128, 64, (w, h) => { // плечо: v=1 у плеча — та же вставка, что на груди
      fabric(g, w, h, L.jacket);
      baffles(w, h, 3);
      for (let i = 0; i < 5; i++) crease(g, [[rnd() * w, h], [rnd() * w, h * 0.5], [rnd() * w, h * 0.2]], 4, 0.1);
      g.fillStyle = L.jacket2; g.fillRect(0, 0, w, h * 0.42);
    });
    const pants = (w, h) => { fabric(g, w, h, L.pants); g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1; for (const u of [0.02, 0.5, 0.98]) { g.beginPath(); g.moveTo(u * w, 0); g.lineTo(u * w, h); g.stroke(); } };
    reg('shin', 256, 128, 128, 64, (w, h) => { // голень: v=0 у ботинка — штанина гармошкой и снег
      pants(w, h);
      for (let i = 0; i < 6; i++) crease(g, wave(0, w, h * (0.6 + i * 0.065), 2.5, 10), 5, 0.2);
      g.fillStyle = L.pantsDark; g.fillRect(0, h * 0.9, w, h);
      for (let i = 0; i < 260; i++) { const y = h - Math.pow(rnd(), 2) * h * 0.4; g.fillStyle = `rgba(240,246,255,${0.15 + rnd() * 0.5})`; g.fillRect(rnd() * w, y, 2, 1); }
    });
    reg('thigh', 384, 128, 128, 64, (w, h) => { // бедро: v=0 у колена
      pants(w, h);
      for (let i = 0; i < 4; i++) crease(g, wave(0, w, h * (0.68 + i * 0.07), 2, 10), 4, 0.17);
      for (const u of [0.2, 0.7]) { g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5; g.strokeRect(u * w, h * 0.22, w * 0.15, h * 0.36); g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(u * w, h * 0.22, w * 0.15, 5); }
    });
    reg('face', 256, 0, 128, 128, (w, h) => { // голова: лицо смотрит в u=0.5
      const Y = (v) => (1 - v) * h, X = (u) => u * w;
      g.fillStyle = L.skin; g.fillRect(0, 0, w, h);
      const gr = g.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, 'rgba(90,40,20,0.45)'); gr.addColorStop(0.36, 'rgba(90,40,20,0.08)'); gr.addColorStop(0.5, 'rgba(255,230,210,0.12)'); gr.addColorStop(0.64, 'rgba(90,40,20,0.08)'); gr.addColorStop(1, 'rgba(90,40,20,0.45)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = vgrad(g, h, [[0, 'rgba(0,0,0,0)'], [0.7, 'rgba(0,0,0,0)'], [0.8, 'rgba(70,30,15,0.35)'], [1, 'rgba(70,30,15,0.5)']]); g.fillRect(0, 0, w, h); // тень под подбородком
      g.fillStyle = L.hair; // волосы на затылке и висках из-под шапки
      g.beginPath(); g.moveTo(0, 0); g.lineTo(X(0.3), 0); g.lineTo(X(0.3), Y(0.52)); for (let i = 0; i <= 10; i++) g.lineTo(X(0.3 - i * 0.03), Y(0.44 - (i % 2) * 0.05)); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(w, 0); g.lineTo(X(0.7), 0); g.lineTo(X(0.7), Y(0.52)); for (let i = 0; i <= 10; i++) g.lineTo(X(0.7 + i * 0.03), Y(0.44 - (i % 2) * 0.05)); g.closePath(); g.fill();
      g.fillStyle = 'rgba(150,80,50,0.5)'; for (const u of [0.27, 0.73]) { g.beginPath(); g.ellipse(X(u), Y(0.52), 4, 8, 0, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(255,240,225,0.35)'; g.fillRect(X(0.5) - 1.5, Y(0.56), 3, 10);          // спинка носа
      g.fillStyle = 'rgba(110,50,30,0.45)'; g.beginPath(); g.ellipse(X(0.5), Y(0.45), 6, 3, 0, 0, 7); g.fill(); // тень под носом
      g.fillStyle = 'rgba(200,90,80,0.18)'; for (const u of [0.41, 0.59]) { g.beginPath(); g.arc(X(u), Y(0.45), 7, 0, 7); g.fill(); }
      g.fillStyle = FEM ? '#c25a5e' : '#a8645a'; g.beginPath(); g.ellipse(X(0.5), Y(0.36), FEM ? 6.5 : 7, FEM ? 3 : 2.2, 0, 0, 7); g.fill();   // губы
      g.fillStyle = 'rgba(60,20,15,0.5)'; g.fillRect(X(0.5) - 6, Y(0.36) - 0.5, 12, 1);
      if (!FEM) g.fillStyle = 'rgba(60,30,20,0.12)'; else g.fillStyle = 'rgba(0,0,0,0)'; for (let i = 0; i < 160; i++) g.fillRect(X(0.38 + rnd() * 0.24), Y(0.24 + rnd() * 0.1), 1, 1); // лёгкая щетина
    });
    reg('helmet', 384, 0, 128, 128, (w, h) => { // вязаная шапка: рубчик, отворот с ярлычком
      g.fillStyle = L.beanie; g.fillRect(0, 0, w, h);
      g.fillStyle = vgrad(g, h, [[0, 'rgba(255,255,255,0.15)'], [1, 'rgba(0,0,0,0.2)']]); g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 4) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x, 0, 1.5, h); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 2, 0, 1, h); }
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, h * 0.68, w, 3);
      for (let y = h * 0.7; y < h; y += 4) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, y, w, 1.5); }
      g.fillStyle = L.accent; g.fillRect(w * 0.5 - 6, h * 0.8, 12, 7); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(w * 0.5 - 4, h * 0.83, 8, 1);
    });
    reg('goggle', 0, 192, 256, 32, (w, h) => { // ремешок и большая зеркальная линза (центр u=0.25 — вперёд)
      g.fillStyle = '#1c1c22'; g.fillRect(0, 0, w, h);
      g.fillStyle = L.accent; g.globalAlpha = 0.6; for (let x = 0; x < w; x += 18) g.fillRect(x, h * 0.42, 9, 4); g.globalAlpha = 1;
      const lx = 0.05 * w, lw = 0.4 * w;
      g.fillStyle = '#0c0c10'; rrect(g, lx - 2, 0, lw + 4, h, 9); g.fill();
      const LC = (LENSES[L.lens] || LENSES.fire).c, gr = g.createLinearGradient(0, 2, 0, h - 2); gr.addColorStop(0, LC[0]); gr.addColorStop(0.45, LC[1]); gr.addColorStop(1, LC[2]);
      g.fillStyle = gr; rrect(g, lx + 2, 3, lw - 4, h - 6, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(lx + 10, h - 4); g.lineTo(lx + 30, 4); g.lineTo(lx + 40, 4); g.lineTo(lx + 20, h - 4); g.fill();
      g.fillStyle = '#0c0c10'; g.fillRect(lx + lw / 2 - 3, h - 7, 6, 7); // переносица
    });
    reg('glove', 256, 192, 64, 64, (w, h) => {
      fabric(g, w, h, L.gloves);
      g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(0, h * 0.5, w, h * 0.3);
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, h * 0.5); g.lineTo(w, h * 0.5); g.stroke();
      g.fillStyle = L.jacket2; g.fillRect(0, h * 0.84, w, h);
    });
    reg('boot', 320, 192, 64, 64, (w, h) => {
      fabric(g, w, h, '#3a3940');
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h * 0.75, w, h);
      g.strokeStyle = '#8a8a90'; g.lineWidth = 1.5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(w * 0.35, 6 + i * 6); g.lineTo(w * 0.65, 9 + i * 6); g.stroke(); }
      g.fillStyle = L.accent; g.fillRect(w * 0.1, h * 0.3, 6, 6);
    });
    reg('pack', 384, 192, 64, 64, (w, h) => { fabric(g, w, h, L.jacket2); });
    reg('bind', 448, 192, 64, 64, (w, h) => { fabric(g, w, h, '#1d1e22'); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, 0, w, 3); });
    reg('strap', 384, 448, 64, 32, (w, h) => { g.fillStyle = '#26272c'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.12)'; for (let x = 2; x < w; x += 6) g.fillRect(x, 0, 2, h); g.fillStyle = '#b8b8c0'; g.fillRect(w * 0.15, 0, 7, h); });
    reg('sole', 448, 448, 64, 32, (w, h) => { g.fillStyle = '#131315'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a3a40'; g.fillRect(0, 0, w, 3); });
    reg('boardTop', 0, 256, 512, 128, (w, h) => { // доска: матовый топшит, сдержанная графика
      fabric(g, w, h, L.board1);
      paintBoardArt(g, w, h, L, rnd);
      g.globalAlpha = 1; g.fillStyle = L.board2; g.fillRect(0, 0, w * 0.07, h); g.fillRect(w * 0.93, 0, w * 0.07, h);
      boardText(g, w * 0.5, h * 0.5, w * 0.3, 30, true); // между креплениями; зеркально — так надпись читается на доске
      g.fillStyle = '#121214'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4);
    });
    reg('boardBase', 0, 384, 512, 64, (w, h) => {
      fabric(g, w, h, L.board2);
      boardText(g, w * 0.5, h * 0.5 + 1, w * 0.7, 26, false);
    });
    reg('rail', 0, 448, 64, 16, (w, h) => { g.fillStyle = '#2a2b33'; g.fillRect(0, 0, w, h); g.fillStyle = '#9aa0b0'; g.fillRect(0, h - 4, w, 4); });
    reg('yoke', 64, 448, 64, 64, (w, h) => { fabric(g, w, h, L.jacket2); });
    reg('collar', 128, 448, 64, 64, (w, h) => { fabric(g, w, h, L.jacket2); g.fillStyle = '#d6d2c8'; g.fillRect(0, 0, w, h * 0.2); for (let i = 0; i < 80; i++) { g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(rnd() * w, rnd() * h * 0.2, 2, 2); } });
    reg('skin', 192, 448, 32, 32, (w, h) => { g.fillStyle = L.skin; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(80,35,20,0.25)'; g.fillRect(0, 0, w, h); });
    reg('redp', 224, 448, 32, 32, (w, h) => { fabric(g, w, h, L.jacket2); });
    reg('hairT', 384, 480, 128, 32, (w, h) => { g.fillStyle = L.hair; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,220,180,0.18)' : 'rgba(0,0,0,0.25)'; g.fillRect(rnd() * w, rnd() * h, 1, 4 + rnd() * 8); } });
    reg('fur', 256, 448, 128, 64, (w, h) => { // искусственный мех опушки капюшона
      g.fillStyle = L.fur; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { const x = rnd() * w, y = rnd() * h, l = 3 + rnd() * 6, a = (rnd() - 0.5) * 1.2;
        g.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(40,30,20,0.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); g.stroke(); }
    });
  });
  const R = A.R;

  // доска: настоящий контур с талией и загнутыми носом/хвостом
  const board = new Builder(), BL = 1.7, W0 = 0.47, T = 0.08, Y0 = 0.1, N = 30, rows = [];
  for (let i = 0; i <= N; i++) {
    const z = -BL + 2 * BL * i / N, az = Math.abs(z), core = 1.2;
    let w = W0 - 0.04 * Math.cos(z / core * Math.PI / 2), y = Y0;
    if (az > core) { const k = (az - core) / (BL - core); w = W0 * Math.sqrt(Math.max(0.03, 1 - k * k)); y += 0.32 * k * k; }
    rows.push({ z, w, y, u: i / N });
  }
  const ru = (r, rg, v) => [rg[2] + rg[0] * r.u, rg[3] + rg[1] * v];
  for (let i = 0; i < N; i++) {
    const a = rows[i], c = rows[i + 1], bt = R.boardTop, bb = R.boardBase, rl = R.rail;
    board.quad([-a.w, a.y + T, a.z], [a.w, a.y + T, a.z], [c.w, c.y + T, c.z], [-c.w, c.y + T, c.z], W1, [...ru(a, bt, 0), ...ru(a, bt, 1), ...ru(c, bt, 1), ...ru(c, bt, 0)], [0, 1, 0]);
    board.quad([-a.w, a.y, a.z], [a.w, a.y, a.z], [c.w, c.y, c.z], [-c.w, c.y, c.z], W1, [...ru(a, bb, 0), ...ru(a, bb, 1), ...ru(c, bb, 1), ...ru(c, bb, 0)], [0, -1, 0]);
    for (const s of [-1, 1]) board.quad([s * a.w, a.y, a.z], [s * c.w, c.y, c.z], [s * c.w, c.y + T, c.z], [s * a.w, a.y + T, a.z], W1, [...ru(a, rl, 0), ...ru(c, rl, 0), ...ru(c, rl, 1), ...ru(a, rl, 1)], [s, 0, 0]);
  }
  for (const r of [rows[0], rows[N]]) board.quad([-r.w, r.y, r.z], [r.w, r.y, r.z], [r.w, r.y + T, r.z], [-r.w, r.y + T, r.z], W1, null, [0, 0, Math.sign(r.z)]);

  // ботинки и крепления (на доске, двигаются вместе с ней): носок смотрит в +x
  const TOP = Y0 + T;
  for (const z0 of [-0.5, 0.55]) {
    board.geo(new THREE.BoxGeometry(0.5, 0.025, 0.28), M4(0.04, TOP + 0.012, z0), W1, R.bind);                                   // пластина
    board.geo(new THREE.CylinderGeometry(0.155, 0.155, 0.12, 10, 1, true, Math.PI, Math.PI), M4(-0.06, TOP + 0.09, z0, 1, 1, 1.05), W1, R.bind); // пятка
    board.geo(new THREE.CylinderGeometry(0.142, 0.15, 0.17, 10, 1, true, Math.PI * 1.2, Math.PI * 0.6), M4(-0.035, TOP + 0.2, z0, 1, 1, 1.02, 0, 0, 0.08), [1.4, 1.4, 1.45], R.bind); // хайбэк: низкий, прилегает к пятке
    board.geo(new THREE.BoxGeometry(0.46, 0.05, 0.25), M4(0.06, TOP + 0.05, z0), W1, R.sole);                                    // подошва
    board.geo(new THREE.SphereGeometry(0.2, 10, 6), M4(0.12, TOP + 0.12, z0, 1.2, 0.5, 0.62), W1, R.boot);                       // стопа
    board.geo(new THREE.CylinderGeometry(0.115, 0.13, 0.3, 10), M4(-0.03, TOP + 0.25, z0), W1, R.boot);                         // голенище
    for (const [x, y, r] of [[0.0, 0.26, 0.135], [0.2, 0.17, 0.115]]) // ремни: голеностопный и носочный
      board.geo(new THREE.TorusGeometry(r, 0.022, 4, 10, Math.PI), M4(x, TOP + y - r * 0.55, z0, 1, 1, 1.05, 0, Math.PI / 2, 0), W1, R.strap);
  }
  // сегменты единичной длины вдоль +y (от начала y=0 до конца y=1): скелет растягивает их между суставами
  const puffy = (rA, rB, uvm, n, seg = 10) => { const b = new Builder(), pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector2(rA + (rB - rA) * t + 0.016 * Math.abs(Math.sin(Math.PI * t * n)), t)); } b.geo(new THREE.LatheGeometry(pts, seg), new THREE.Matrix4(), W1, uvm); return b.build(); };
  const unit = (rA, rB, uvm, seg = 9) => { const b = new Builder(), g = new THREE.CylinderGeometry(rB, rA, 1, seg, 1); g.translate(0, 0.5, 0); b.geo(g, new THREE.Matrix4(), W1, uvm); return b.build(); };
  const one = (geo, m, uvm) => { const b = new Builder(); b.geo(geo, m, W1, uvm); return b.build(); };
  const tb = new Builder(); // корпус: начало в тазу, грудь смотрит в +x; куртка длинная и свободная, закрывает таз
  // пуховик: силуэт по профилю + «валики» секций (впадины на швах совпадают со стёжкой на текстуре)
  const base = FEM ? [[-0.2, 0.272], [-0.08, 0.27], [0.1, 0.238], [0.28, 0.212], [0.48, 0.238], [0.62, 0.25], [0.72, 0.232]]
    : [[-0.2, 0.285], [-0.08, 0.288], [0.1, 0.268], [0.3, 0.255], [0.5, 0.27], [0.63, 0.282], [0.72, 0.262]];
  const baseR = (y) => { for (let i = 1; i < base.length; i++) if (y <= base[i][0]) { const [y0, r0] = base[i - 1], [y1, r1] = base[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return base[base.length - 1][1]; };
  const prof = [];
  for (let y = -0.2; y <= 0.72 + 1e-6; y += 0.0115) prof.push(new THREE.Vector2(baseR(y) + (FEM ? 0.017 : 0.022) * Math.abs(Math.sin(Math.PI * (y + 0.2) / PUFF)), y));
  prof.push(new THREE.Vector2(0.2 * K, 0.8), new THREE.Vector2(0.12 * K, 0.845));
  const jl = new THREE.LatheGeometry(prof, 16), JP = jl.attributes.position;
  for (let i = 0; i < JP.count; i++) { // подол: сзади длиннее, спереди приподнят — ноги поднимают куртку
    const x = JP.getX(i), y = JP.getY(i), z = JP.getZ(i), r = Math.hypot(x, z) || 1, w = Math.max(0, Math.min(1, (0.15 - y) / 0.35));
    JP.setY(i, y + w * (0.09 * x / r - 0.02));
  }
  tb.geo(jl, M4(0, 0, 0, 0.8, 1, 1), W1, R.jacket);
  tb.geo(new THREE.CylinderGeometry(0.13, 0.16, 0.14, 12), M4(0, 0.83, 0, 1, 1, 0.95), W1, R.collar);                 // воротник-стойка
  // капюшон-«аляска»: объёмный, лежит за спиной, по краю пушистая меховая опушка
  tb.geo(new THREE.SphereGeometry(0.22, 12, 8), M4(-0.21, 0.7, 0, 0.62, 0.85, 1.3), W1, R.redp);
  { // меховая опушка: полукольцо только сзади — от плеча через затылок к другому плечу, спереди лицо открыто
    const m = new THREE.Matrix4().makeTranslation(-0.05, 0.8, 0)
      .multiply(new THREE.Matrix4().makeRotationZ(-0.45)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2))
      .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(1.0, 1.0, 1.0));
    const fur = jitter(new THREE.TorusGeometry(0.21, 0.07, 7, 14, Math.PI), 0.3, 4); fur.scale(1, 1.2, 1);
    tb.geo(fur, m, W1, R.fur);
  }
  for (const k of [-1, 1]) tb.geo(new THREE.SphereGeometry(0.14 * K, 10, 7), M4(0, 0.665, (FEM ? 0.228 : 0.255) * k, 1.15, 1, 1.05), W1, R.yoke); // плечо-«шапка» закрывает стык рукава
  const hb = new Builder(); // голова: начало в основании шеи, лицо в +x
  hb.geo(new THREE.CylinderGeometry(0.068, 0.08, 0.1, 8), M4(0, 0.05, 0), W1, R.skin);
  hb.geo(new THREE.SphereGeometry(0.165 * (FEM ? 0.95 : 1), 14, 11), M4(0.01, 0.26, 0, FEM ? 1.04 : 1.08, 1.2, FEM ? 0.86 : 0.88), W1, R.face);
  if (FEM) { // длинные волосы из-под шапки: объём на затылке, пряди у лица и коса за спину
    // волосы как в первой версии, но аккуратно: объём на затылке под шапкой, сзади волосы ложатся на воротник,
    // по бокам у лица две пряди из-под маски — они снаружи воротника и ниже ремешка, на очки не залезают
    // каре: сплошная прядь от лица через уши к затылку, ниже ремешка маски — пышнее, кончики на уровне подбородка
    const bob = [[0.165, 0.31], [0.17, 0.25], [0.178, 0.2], [0.195, 0.15], [0.207, 0.1], [0.203, 0.068], [0.188, 0.056]].map(([r, y]) => new THREE.Vector2(r, y));
    const bobIn = bob.map((v) => new THREE.Vector2(v.x - 0.014, v.y));
    hb.geo(new THREE.LatheGeometry(bob, 20, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9), M4(0, 0, 0, 1.06, 1, 0.95), W1, R.hairT);
    hb.geo(new THREE.LatheGeometry(bobIn, 20, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9), M4(0, 0, 0, 1.06, 1, -0.95), [0.75, 0.72, 0.7], R.hairT); // изнанка: видна у лица
  }
  hb.geo(new THREE.SphereGeometry(0.182, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.5), M4(-0.012, 0.31, 0, 1.08, 1.15, 0.95), W1, R.helmet);  // шапка
  hb.geo(new THREE.CylinderGeometry(0.184, 0.186, 0.07, 14, 1, true), M4(-0.012, 0.32, 0, 1.08, 1, 0.95), W1, R.helmet);              // отворот
  hb.geo(new THREE.CylinderGeometry(0.188, 0.178, 0.15, 18, 1, true), M4(0.02, 0.272, 0, 1.12, 1, 0.96), W1, R.goggle);                  // крупная маска
  return { tex: A.tex, board: board.build(), torso: tb.build(), head: hb.build(),
    pelvis: one(new THREE.SphereGeometry(0.17, 10, 7), M4(0, 0.02, 0, 0.9, 0.8, 1.2), R.thigh),       // таз меньше: прячется под курткой
    thigh: unit(0.13 * K, 0.145 * K, R.thigh), shin: unit(0.14 * K, 0.13 * K, R.shin),          // бедро: колено→таз; голень: щиколотка→колено (манжета у ботинка)
    upperArm: puffy(0.09 * K, 0.105 * K, R.upperarm, 3), foreArm: puffy(0.1 * K, 0.088 * K, R.sleeve, 4), // плечо: локоть→плечо; предплечье: кисть→локоть
    knee: one(new THREE.SphereGeometry(0.125, 8, 6), new THREE.Matrix4(), R.thigh), elbow: one(new THREE.SphereGeometry(0.075, 7, 5), new THREE.Matrix4(), R.upperarm),
    glove: one(new THREE.SphereGeometry(0.075 * K, 8, 6), M4(0, 0.07, 0, 0.9, 1.25, 1.1), R.glove),
    dims: FEM ? { sh: 0.235, leg: [0.57, 0.57], arm: [0.38, 0.35], hipY: 1.34, scale: 1 } : { sh: 0.265, leg: [0.6, 0.6], arm: [0.4, 0.37], hipY: 1.4, scale: 1 } };
}
/* расцветки персонажей (выбор персонажа — позже) */
export const LOOKS = {
  red: { boardArt: 'flames', lens: 'fire', fur: '#cfc6b4', name: 'Blaze', jacket: '#a3272c', jacket2: '#2e3138', accent: '#d8d0bc', pants: '#3d4149', pantsDark: '#2a2d33', beanie: '#2f3a4c', gloves: '#28292e', skin: '#e3a986', hair: '#3a2616', board1: '#202227', board2: '#b8383c' },
  teal: { boardArt: 'wave', lens: 'emerald', fur: '#8a7458', name: 'Frost', jacket: '#3d777c', jacket2: '#c7c1b0', accent: '#e0ac3a', pants: '#6e6956', pantsDark: '#55513f', beanie: '#8e3a30', gloves: '#3a342c', skin: '#b67b57', hair: '#1a120c', board1: '#d6cfbe', board2: '#2d5a7a' },
  orange: { boardArt: 'chevron', lens: 'gold', fur: '#e8e2d6', name: 'Ember', jacket: '#bb6629', jacket2: '#2d394b', accent: '#e4ddcc', pants: '#2e3547', pantsDark: '#1f2533', beanie: '#d4cdbd', gloves: '#232328', skin: '#eebd9a', hair: '#a8582a', board1: '#2a2a2c', board2: '#bb6629' },
  mira: { boardArt: 'stars', lens: 'violet', body: 'f', fur: '#ddd2bf', name: 'Mira', jacket: '#e4ddd0', jacket2: '#5a4868', accent: '#c9a24a', pants: '#3d3946', pantsDark: '#2b2833', beanie: '#b8566f', gloves: '#2f2a33', skin: '#f0c4a4', hair: '#7a4a2c', board1: '#e6e0d6', board2: '#7a4a86' },
  nova: { boardArt: 'stripes', lens: 'ice', body: 'f', fur: '#f0ebe0', name: 'Nova', jacket: '#7aa3c8', jacket2: '#e6e2da', accent: '#d0694a', pants: '#bcb9b1', pantsDark: '#9a978f', beanie: '#2f3546', gloves: '#2a2a30', skin: '#f3cdb2', hair: '#d9b877', board1: '#7aa3c8', board2: '#e6e2da' },
  kira: { boardArt: 'camo', lens: 'smoke', body: 'f', fur: '#3d3128', name: 'Kira', jacket: '#5d683b', jacket2: '#2a2b2e', accent: '#e0b84a', pants: '#25252a', pantsDark: '#18181c', beanie: '#d8d1c2', gloves: '#1e1e22', skin: '#d8a07a', hair: '#151315', board1: '#2a2b2e', board2: '#e0b84a' },
};

/* ───────────── растительность и камни по зонам ───────────── */
export function makeFoliage() {
  const rnd = seeded(5);
  const A = paintAtlas(512, 512, (g, reg) => {
    reg('pine', 0, 0, 256, 128, (w, h) => { // ярус ели: рваный нижний край вырезан альфой, снег сверху
      const n = 9, tw = w / n;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.7);
      for (let i = n - 1; i >= 0; i--) { const x = i * tw; g.lineTo(x + tw * 0.5 + (rnd() - 0.5) * tw * 0.25, h * (0.92 + rnd() * 0.07)); g.lineTo(x, h * (0.66 + rnd() * 0.08)); }
      g.closePath(); g.clip();
      g.fillStyle = vgrad(g, h, [[0, '#103a26'], [1, '#1d5a34']]); g.fillRect(0, 0, w, h);
      const greens = ['#1b5232', '#246a3a', '#2f8044', '#3f9a4c', '#5bb35a'];
      for (let i = 0; i < 900; i++) {
        const x = rnd() * w, y = rnd() * h, l = 5 + rnd() * 12, k = Math.min(4, Math.floor(rnd() * 3 + (y / h) * 2.5));
        g.strokeStyle = greens[k]; g.lineWidth = 2;
        for (const o of [-w, 0, w]) { g.beginPath(); g.moveTo(x + o, y); g.lineTo(x + o + (rnd() - 0.5) * l * 0.8, y + l); g.stroke(); }
      }
      for (let i = 0; i < 70; i++) { // снежные шапки
        const x = rnd() * w, y = rnd() * h * 0.75, rw = 5 + rnd() * 10;
        for (const o of [-w, 0, w]) {
          g.fillStyle = '#9fb6dc'; g.beginPath(); g.ellipse(x + o, y + 2, rw, 3.5, 0, 0, 7); g.fill();
          g.fillStyle = '#f4f8ff'; g.beginPath(); g.ellipse(x + o, y, rw, 3, 0, 0, 7); g.fill();
        }
      }
    });
    reg('bark', 256, 0, 64, 128, (w, h) => {
      g.fillStyle = '#5c3a24'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { g.fillStyle = rnd() < 0.5 ? '#3d2516' : '#7a5236'; g.fillRect(rnd() * w, 0, 1 + rnd() * 3, h); }
      grain(g, w, h, rnd, 0.1);
    });
    reg('palmLeaf', 320, 0, 64, 256, (w, h) => { // перистый лист пальмы: v=0 у основания (низ), к вершине — кончик
      const cx = w / 2;
      for (let y = h - 8; y > 4; y -= 3) {
        const t = 1 - y / h, len = w * 0.48 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.08));
        g.strokeStyle = ['#2b8a2c', '#3aa538', '#4fbd44', '#237a26'][Math.floor(rnd() * 4)]; g.lineWidth = 3; g.lineCap = 'round';
        for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + s * len * 0.6, y - len * 0.2, cx + s * len, y - len * 0.55); g.stroke(); }
      }
      g.strokeStyle = '#7d8a2e'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, h); g.lineTo(cx, 2); g.stroke();
    });
    reg('broad', 384, 0, 128, 256, (w, h) => { // широкий лист джунглей с прожилками и прорезями
      const cx = w / 2;
      g.beginPath(); g.moveTo(cx, h - 2); g.bezierCurveTo(cx + w * 0.62, h * 0.78, cx + w * 0.5, h * 0.2, cx, 2); g.bezierCurveTo(cx - w * 0.5, h * 0.2, cx - w * 0.62, h * 0.78, cx, h - 2); g.closePath();
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#3faa3c'); gr.addColorStop(0.5, '#17702c'); gr.addColorStop(1, '#3faa3c');
      g.fillStyle = gr; g.fill(); g.save(); g.clip();
      g.strokeStyle = 'rgba(190,240,120,0.55)'; g.lineWidth = 2;
      for (let y = h * 0.9; y > h * 0.08; y -= 16) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + s * w * 0.25, y - 6, cx + s * w * 0.5, y - 26); g.stroke(); }
      g.restore();
      g.globalCompositeOperation = 'destination-out'; g.lineWidth = 5;
      for (let y = h * 0.75; y > h * 0.25; y -= 34) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * w * 0.5, y - 24); g.lineTo(cx + s * w * 0.18, y - 4); g.stroke(); }
      g.globalCompositeOperation = 'source-over';
      g.strokeStyle = '#b8e06a'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, h); g.lineTo(cx, 6); g.stroke();
    });
    reg('fern', 0, 128, 256, 128, (w, h) => { // куст папоротника для крестовых плоскостей
      for (let f = 0; f < 22; f++) {
        const a = (rnd() - 0.5) * 2.6, L = h * (0.55 + rnd() * 0.42), col = ['#1f7a2a', '#2f9a35', '#45b443', '#2a8a30'][f % 4];
        const P = (t) => [w / 2 + Math.sin(a) * L * t * 1.3, h - Math.cos(a) * L * t + Math.abs(Math.sin(a)) * L * 0.5 * t * t];
        g.strokeStyle = col; g.lineCap = 'round';
        for (let t = 0.08; t < 1; t += 0.05) {
          const [x, y] = P(t), [x2, y2] = P(t + 0.05), dx = x2 - x, dy = y2 - y, l = Math.hypot(dx, dy) || 1, sz = (1 - t) * 12 + 3;
          g.lineWidth = 2.5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - dy / l * sz * s + dx / l * 4, y + dx / l * sz * s + dy / l * 4); g.stroke(); }
        }
        g.strokeStyle = '#1a5a22'; g.lineWidth = 2; g.beginPath(); for (let t = 0; t <= 1; t += 0.05) g.lineTo(...P(t)); g.stroke();
      }
    });
    reg('palmTrunk', 256, 128, 64, 128, (w, h) => {
      g.fillStyle = '#a8814f'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 10) { g.fillStyle = '#7a5833'; g.fillRect(0, y, w, 3); g.fillStyle = '#c9a374'; g.fillRect(0, y + 3, w, 2); }
      grain(g, w, h, rnd, 0.1);
    });
    reg('jtrunk', 320, 256, 64, 128, (w, h) => {
      g.fillStyle = '#5a3d28'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 18; i++) { g.fillStyle = '#3a2618'; g.fillRect(rnd() * w, 0, 2 + rnd() * 3, h); }
      for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${60 + rnd() * 40},${140 + rnd() * 60},60,0.75)`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 3 + rnd() * 8, 4 + rnd() * 12, 0, 0, 7); g.fill(); }
    });
    reg('vine', 0, 256, 32, 256, (w, h) => {
      g.strokeStyle = '#4a6a24'; g.lineWidth = 3; g.beginPath(); for (let y = 0; y <= h; y += 8) g.lineTo(w / 2 + Math.sin(y * 0.08) * 4, y); g.stroke();
      for (let y = 6; y < h; y += 14) { g.fillStyle = y % 28 ? '#3a9a36' : '#2a7a2a'; g.beginPath(); g.ellipse(w / 2 + (y % 28 ? 7 : -7), y, 6, 4, y % 28 ? 0.6 : -0.6, 0, 7); g.fill(); }
    });
    reg('flower', 32, 256, 128, 128, (w, h) => { // куст с яркими тропическими цветами
      for (let i = 0; i < 9; i++) {
        const x = w / 2 + (rnd() - 0.5) * w * 0.6, a = (x - w / 2) / w * 1.6;
        g.save(); g.translate(x, h); g.rotate(a); g.fillStyle = ['#1f8a2e', '#2fa23a', '#187026'][i % 3];
        g.beginPath(); g.ellipse(0, -h * 0.4, 10, h * 0.4, 0, 0, 7); g.fill(); g.restore();
      }
      for (let i = 0; i < 4; i++) {
        const x = w * (0.22 + i * 0.19), y = h * (0.15 + rnd() * 0.25);
        g.strokeStyle = '#1a6a22'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, h); g.lineTo(x, y); g.stroke();
        for (let k = 0; k < 4; k++) {
          const s = k % 2 ? 1 : -1, yy = y + k * 11;
          g.fillStyle = i % 2 ? '#ff2a3a' : '#ff8a12'; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + s * 18, yy - 4); g.lineTo(x, yy + 9); g.closePath(); g.fill();
          g.fillStyle = '#ffe23a'; g.fillRect(x + s * 13 - 2, yy - 4, 4, 3);
        }
      }
    });
    reg('lavaRock', 160, 256, 128, 128, (w, h) => {
      g.fillStyle = '#231818'; g.fillRect(0, 0, w, h); grain(g, w, h, rnd, 0.12, 2);
      g.shadowColor = '#ff3a00'; g.shadowBlur = 8;
      for (let c = 0; c < 9; c++) {
        let x = rnd() * w, y = rnd() * h; g.strokeStyle = '#ff6a10'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y);
        for (let i = 0; i < 9; i++) { x += (rnd() - 0.5) * 30; y += rnd() * 16; g.lineTo(x, y); } g.stroke();
      }
      g.shadowBlur = 0;
    });
    reg('rock', 384, 256, 128, 128, (w, h) => {
      g.fillStyle = '#8a8f9c'; g.fillRect(0, 0, w, h); grain(g, w, h, rnd, 0.15, 2);
      for (let i = 0; i < 14; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(40,45,60,0.35)' : 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(rnd() * w, rnd() * h); for (let k = 0; k < 3; k++) g.lineTo(rnd() * w, rnd() * h); g.fill(); }
    });
  });
  const R = A.R;

  const pine = (tiers, slim) => {
    const b = new Builder();
    limb(b, [0, 0, 0], [0, 2, 0], 0.42, 0.3, R.bark, 6);
    for (let i = 0; i < tiers; i++) {
      const r = (2.9 - i * (2.2 / tiers)) * slim, h = 2.9 - i * 0.15, y0 = 1.2 + i * (6.4 / tiers), sh = 0.92 + rnd() * 0.2;
      b.geo(new THREE.ConeGeometry(r, h, 9, 1, true), M4(0, y0 + h / 2, 0, 1, 1, 1, 0, rnd() * 6, 0), [sh, sh, sh], R.pine);
    }
    return b.build();
  };
  const frond = (b, base, ang, len, wid, rise, droop, uvm, col, seg = 4, fold = 0.25) => { // изогнутый двусторонний лист
    const dx = Math.cos(ang), dz = Math.sin(ang), px = -dz, pz = dx;
    const P = (t, s) => { const al = len * t, y = rise * t - droop * t * t + fold * wid * 0.5 * (1 - Math.abs(s)), ww = wid * 0.5 * s * Math.min(1, 0.35 + t * 3);
      return [base[0] + dx * al + px * ww, base[1] + y, base[2] + dz * al + pz * ww]; };
    const UV = (t, s) => [uvm[2] + uvm[0] * (s * 0.5 + 0.5), uvm[3] + uvm[1] * t];
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg, t1 = (i + 1) / seg;
      for (const [s0, s1] of [[-1, 0], [0, 1]]) b.quad2(P(t0, s0), P(t0, s1), P(t1, s1), P(t1, s0), col, [...UV(t0, s0), ...UV(t0, s1), ...UV(t1, s1), ...UV(t1, s0)]);
    }
  };
  const crossQ = (b, c, w, h, n, uvm, col) => { // крестовые плоскости
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI / n + rnd() * 0.3, dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2;
      b.quad2([c[0] - dx, c[1], c[2] - dz], [c[0] + dx, c[1], c[2] + dz], [c[0] + dx, c[1] + h, c[2] + dz], [c[0] - dx, c[1] + h, c[2] - dz], col,
        [uvm[2], uvm[3], uvm[2] + uvm[0], uvm[3], uvm[2] + uvm[0], uvm[3] + uvm[1], uvm[2], uvm[3] + uvm[1]]);
    }
  };
  const tint = (a) => () => a.map((v) => v * (0.9 + rnd() * 0.2));
  const jungleA = () => {
    const b = new Builder(), pts = [[0, 0, 0], [0.3, 3.5, 0.1], [0.9, 6.8, -0.2], [1.4, 9.8, 0]], rs = [0.8, 0.55, 0.42, 0.32];
    for (let i = 0; i < 3; i++) limb(b, pts[i], pts[i + 1], rs[i], rs[i + 1], R.jtrunk, 7);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; limb(b, [Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3], [0.1, 1.6, 0], 0.18, 0.4, R.jtrunk, 5); } // корни
    const top = pts[3];
    for (let i = 0; i < 10; i++) frond(b, top, i * 0.63 + rnd() * 0.3, 4.2 + rnd() * 1.2, 1.8, 1.2, 3.8, R.broad, tint([0.95, 1.05, 0.95])());
    for (let i = 0; i < 5; i++) frond(b, [top[0], top[1] + 0.3, top[2]], i * 1.25, 2.6, 1.4, 2.6, 1.6, R.broad, tint([1.1, 1.15, 1])());
    for (let i = 0; i < 4; i++) { const a = rnd() * 6.3, x = top[0] + Math.cos(a) * 2.4, z = top[2] + Math.sin(a) * 2.4, l = 4 + rnd() * 3;
      b.quad2([x - 0.35, top[1] - l, z], [x + 0.35, top[1] - l, z], [x + 0.35, top[1] + 0.4, z], [x - 0.35, top[1] + 0.4, z], W1,
        [R.vine[2], R.vine[3], R.vine[2] + R.vine[0], R.vine[3], R.vine[2] + R.vine[0], R.vine[3] + R.vine[1], R.vine[2], R.vine[3] + R.vine[1]]); }
    return b.build();
  };
  const jungleB = () => { // высокое дерево с ветвями и розетками листьев
    const b = new Builder();
    limb(b, [0, 0, 0], [0, 7, 0], 0.9, 0.55, R.jtrunk, 7); limb(b, [0, 7, 0], [0.2, 12, 0], 0.55, 0.35, R.jtrunk, 7);
    for (let i = 0; i < 3; i++) { const a = i * 2.2 + 1, ex = [Math.cos(a) * 3.2, 9 + i * 1.3, Math.sin(a) * 3.2];
      limb(b, [0.1, 7.5 + i, 0], ex, 0.32, 0.18, R.jtrunk, 5);
      for (let k = 0; k < 7; k++) frond(b, ex, k * 0.9 + rnd(), 2.8 + rnd(), 1.4, 0.8, 2.6, R.broad, tint([1, 1.05, 0.95])(), 3); }
    for (let k = 0; k < 8; k++) frond(b, [0.2, 12, 0], k * 0.8, 3.4, 1.6, 1.4, 3, R.broad, tint([1, 1.1, 1])(), 3);
    for (let i = 0; i < 4; i++) crossQ(b, [Math.cos(i * 1.6) * 2.2, 0, Math.sin(i * 1.6) * 2.2], 3.5, 2.4, 2, R.fern, tint([1, 1, 1])());
    return b.build();
  };
  const bigLeaf = () => { const b = new Builder(); for (let i = 0; i < 8; i++) frond(b, [0, 0, 0], i * 0.8 + rnd() * 0.4, 3.2 + rnd(), 1.6, 2.8, 2.6, R.broad, tint([1, 1.1, 1])()); return b.build(); };
  const fern = (col) => { const b = new Builder(); crossQ(b, [0, -0.1, 0], 5, 3.2, 3, R.fern, tint(col)); return b.build(); };
  const flower = () => { const b = new Builder(); crossQ(b, [0, -0.1, 0], 3.4, 3.4, 2, R.flower, tint([1, 1, 1])); crossQ(b, [0, -0.1, 0], 4.5, 2.2, 2, R.fern, tint([1, 1, 1])); return b.build(); };
  const palm = (lean) => {
    const b = new Builder(), P = (t) => [lean * t * t * 3.5, 9 * t, lean * t * 0.6];
    for (let i = 0; i < 7; i++) limb(b, P(i / 7), P((i + 1) / 7), 0.42 - i * 0.022, 0.4 - (i + 1) * 0.022, R.palmTrunk, 7);
    const top = P(1);
    for (let i = 0; i < 11; i++) frond(b, top, i * 0.57 + rnd() * 0.2, 4.6 + rnd(), 1.5, 1.0, 4.2, R.palmLeaf, tint([1, 1.05, 0.95])(), 5, 0.3);
    for (let i = 0; i < 3; i++) frond(b, [top[0], top[1] - 0.2, top[2]], i * 2.1, 3, 1.2, 0, 5, R.palmLeaf, [1.1, 0.75, 0.35], 4); // сухие листья
    for (let i = 0; i < 3; i++) b.geo(new THREE.SphereGeometry(0.27, 7, 5), M4(top[0] + Math.cos(i * 2.1) * 0.4, top[1] - 0.45, top[2] + Math.sin(i * 2.1) * 0.4), [0.5, 0.36, 0.22], R.palmTrunk);
    return b.build();
  };
  const spire = (n) => {
    const b = new Builder();
    for (let i = 0; i < n; i++) {
      const r = 4.5 - i * 1.2, h = 14 - i * 3.5, x = i ? (rnd() - 0.5) * 7 : 0, z = i ? (rnd() - 0.5) * 5 : 0;
      b.geo(jitter(new THREE.ConeGeometry(r, h, 7, 3), 0.35, i * 3 + n), M4(x, h / 2, z), (p) => p[1] > h * 0.7 ? [2.6, 1.3, 0.5] : [1, 0.85, 0.85], R.lavaRock, true);
    }
    return b.build();
  };
  const boulder = (uvm, top, side, sy = 0.7) => {
    const b = new Builder();
    b.geo(jitter(new THREE.DodecahedronGeometry(2, 1), 0.45, rnd() * 9), M4(0, 0.6, 0, 1, sy, 1), (p, n) => n[1] > 0.55 ? top : side, uvm, true);
    return b.build();
  };
  const G = {
    pineA: pine(4, 1), pineB: pine(5, 0.8), rock: boulder(R.rock, [1.9, 1.95, 2.1], [1, 1.02, 1.1]),
    jungleA: jungleA(), jungleB: jungleB(), bigLeaf: bigLeaf(), fern: fern([1, 1, 1]), flower: flower(),
    palmA: palm(1), palmB: palm(-0.6), grass: fern([1.25, 1.2, 0.6]), sandRock: boulder(R.rock, [1.5, 1.35, 1.1], [1.3, 1.15, 0.95], 0.5),
    spire: spire(3), spire2: spire(2), lavaRock: boulder(R.lavaRock, [1.2, 1, 1], [1, 0.9, 0.9]),
  };
  return { tex: A.tex, G };
}

/* ───────────── вертолёт ───────────── */
export function makeHeli() {
  const A = paintAtlas(256, 256, (g, reg) => {
    reg('body', 0, 0, 256, 128, (w, h) => { // фюзеляж: u — по кругу (0 брюхо, .5 верх), v — от носа (низ) к хвосту
      const Y = (v) => (1 - v) * h, X = (u) => u * w;
      g.fillStyle = C.WHITE; g.fillRect(0, 0, w, h);
      g.fillStyle = '#353a4a'; g.fillRect(0, 0, X(0.13), h); g.fillRect(X(0.87), 0, w, h);
      g.fillStyle = C.RED; g.fillRect(X(0.38), 0, X(0.24), h);
      for (const u of [0.2, 0.8]) { g.fillStyle = C.RED; g.fillRect(X(u) - 9, 0, 18, h); g.fillStyle = C.YEL; g.fillRect(X(u) - 2, 0, 4, h); }
      const glass = (x, y, ww, hh, r) => { const gr = g.createLinearGradient(x, y, x + ww, y + hh); gr.addColorStop(0, '#5fb4ff'); gr.addColorStop(0.5, '#123a6e'); gr.addColorStop(1, '#0a1a34');
        g.fillStyle = C.BLK; rrect(g, x - 2, y - 2, ww + 4, hh + 4, r + 2); g.fill(); g.fillStyle = gr; rrect(g, x, y, ww, hh, r); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + ww * 0.2, y + hh); g.lineTo(x + ww * 0.45, y); g.stroke(); };
      glass(X(0.27), Y(0.36), X(0.46), Y(0.03) - Y(0.36), 8);
      g.fillStyle = C.BLK; g.fillRect(X(0.5) - 2, Y(0.36), 4, Y(0.03) - Y(0.36));
      for (const u of [0.25, 0.75]) glass(X(u) - 13, Y(0.56), 26, Y(0.42) - Y(0.56), 4);
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.5;
      for (const u of [0.25, 0.75]) g.strokeRect(X(u) - 18, Y(0.7), 36, Y(0.38) - Y(0.7));
      for (const v of [0.38, 0.74]) { g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(w, Y(v)); g.stroke(); }
      for (const u of [0.25, 0.75]) { // эмблема-молния
        const cx = X(u), cy = Y(0.84); g.fillStyle = C.BLK; g.beginPath(); g.arc(cx, cy, 11, 0, 7); g.fill(); g.fillStyle = C.YEL; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill();
        g.fillStyle = C.RED; g.beginPath(); g.moveTo(cx - 2, cy - 7); g.lineTo(cx + 4, cy - 1); g.lineTo(cx, cy); g.lineTo(cx + 2, cy + 7); g.lineTo(cx - 4, cy + 1); g.lineTo(cx, cy); g.closePath(); g.fill();
      }
    });
    reg('tail', 0, 128, 128, 32, (w, h) => { g.fillStyle = C.WHITE; g.fillRect(0, 0, w, h); g.fillStyle = C.RED; g.fillRect(w * 0.35, 0, w * 0.3, h); g.fillStyle = C.YEL; g.fillRect(0, 0, w, 4); });
    reg('metal', 128, 128, 64, 64, (w, h) => { g.fillStyle = '#30333e'; g.fillRect(0, 0, w, h); g.fillStyle = '#4a4e5c'; for (let y = 4; y < h; y += 12) g.fillRect(0, y, w, 2); });
    reg('engine', 192, 128, 64, 64, (w, h) => { g.fillStyle = '#d8dce6'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2d38'; for (let x = 8; x < w - 8; x += 7) g.fillRect(x, h * 0.3, 3, h * 0.4); });
    reg('disc', 0, 160, 96, 96, (w, h) => { // размытый диск несущего винта: полупрозрачный, рисуется точечным дизерингом
      for (let r = 8; r < w / 2; r += 3) { g.strokeStyle = `rgba(40,42,52,${0.03 + 0.12 * (r % 9 === 2)})`; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.stroke(); }
    });
    reg('skid', 96, 160, 32, 32, (w, h) => { g.fillStyle = '#26272e'; g.fillRect(0, 0, w, h); });
    reg('fin', 128, 192, 128, 64, (w, h) => { g.fillStyle = C.RED; g.fillRect(0, 0, w, h); g.fillStyle = C.WHITE; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.5, 0); g.lineTo(w * 0.7, 0); g.lineTo(w * 0.2, h); g.fill(); });
  });
  const R = A.R, b = new Builder();
  const prof = [[0.02, -2.7], [0.6, -2.55], [1.0, -2.1], [1.22, -1.3], [1.28, -0.2], [1.2, 0.8], [0.95, 1.6], [0.6, 2.1], [0.42, 2.35]].map(([r, y]) => new THREE.Vector2(r, y));
  b.geo(new THREE.LatheGeometry(prof, 12), M4(0, 0, 0, 0.86, 1, 1, Math.PI / 2, 0, 0), W1, R.body);
  limb(b, [0, 0.2, 2.0], [0, 0.6, 6.8], 0.5, 0.2, R.tail, 7);
  b.geo(new THREE.BoxGeometry(0.12, 1.8, 1.0), M4(0, 1.3, 6.7, 1, 1, 1, -0.4, 0, 0), W1, R.fin);
  b.geo(new THREE.BoxGeometry(0.1, 0.7, 0.6), M4(0, 0.0, 6.6, 1, 1, 1, 0.4, 0, 0), W1, R.fin);
  b.geo(new THREE.BoxGeometry(2.2, 0.08, 0.55), M4(0, 0.5, 5.7), W1, R.fin);
  b.geo(new THREE.BoxGeometry(1.1, 0.6, 2.1), M4(0, 1.18, 0.4), W1, R.engine);
  for (const k of [-1, 1]) {
    limb(b, [k * 0.3, 1.15, 1.4], [k * 0.38, 1.25, 1.95], 0.16, 0.14, R.metal, 6);
    limb(b, [k * 1.0, -1.45, -1.8], [k * 1.0, -1.45, 1.8], 0.08, 0.08, R.skid, 6);
    limb(b, [k * 1.0, -1.45, -1.8], [k * 1.0, -1.2, -2.3], 0.08, 0.08, R.skid, 6);
    for (const z of [-0.9, 0.9]) limb(b, [k * 1.0, -1.45, z], [k * 0.62, -0.75, z * 0.9], 0.07, 0.07, R.skid, 5);
  }
  b.geo(new THREE.CylinderGeometry(0.1, 0.13, 0.55, 6), M4(0, 1.7, 0.1), W1, R.metal);
  b.geo(new THREE.BoxGeometry(0.06, 1.4, 0.14), M4(0.2, 1.3, 6.85), W1, R.metal);
  const r = new Builder();
  r.geo(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 8), M4(0, 1.98, 0.1), W1, R.metal);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; r.geo(new THREE.BoxGeometry(5.2, 0.05, 0.34), M4(Math.cos(a) * 2.7, 2.0, 0.1 + Math.sin(a) * 2.7, 1, 1, 1, 0, -a, 0), W1, R.metal); }
  for (const s of [-1, 1]) r.geo(new THREE.CircleGeometry(5.5, 20), M4(0, 2.02, 0.1, 1, 1, 1, s * Math.PI / 2, 0, 0), W1, R.disc);
  return { tex: A.tex, body: b.build(), rotor: r.build() };
}

/* ───────────── зима: домики, подъёмник, лёд, снеговик ───────────── */
export function makeWinter() {
  const rnd = seeded(23);
  const A = paintAtlas(512, 512, (g, reg) => {
    reg('logs', 0, 0, 128, 128, (w, h) => { // бревенчатая стена
      for (let y = 0; y < h; y += 16) {
        const gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#9a6236'); gr.addColorStop(0.45, '#7a4826'); gr.addColorStop(1, '#4a2a14');
        g.fillStyle = gr; g.fillRect(0, y, w, 16); g.fillStyle = '#2a170a'; g.fillRect(0, y + 14, w, 2);
        g.fillStyle = 'rgba(255,220,170,0.18)'; for (let i = 0; i < 6; i++) g.fillRect(rnd() * w, y + 3 + rnd() * 8, 6 + rnd() * 20, 1);
      }
      grain(g, w, h, rnd, 0.06);
    });
    reg('snow', 128, 0, 128, 128, (w, h) => { // снег на крышах и сугробах
      g.fillStyle = vgrad(g, h, [[0, '#ffffff'], [1, '#c8d8f2']]); g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(150,180,230,0.25)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 8 + rnd() * 14, 2 + rnd() * 3, 0, 0, 7); g.fill(); }
      g.fillStyle = '#ffffff'; for (let i = 0; i < 40; i++) g.fillRect(rnd() * w, rnd() * h, 1, 1);
    });
    reg('plank', 256, 0, 128, 128, (w, h) => {
      g.fillStyle = '#5a3420'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) { g.fillStyle = x % 32 ? '#6b4028' : '#5e3822'; g.fillRect(x, 0, 15, h); g.fillStyle = '#2a160a'; g.fillRect(x + 15, 0, 1, h); }
      grain(g, w, h, rnd, 0.08);
    });
    reg('window', 384, 0, 64, 64, (w, h) => { // тёплое окно
      g.fillStyle = '#3a2214'; g.fillRect(0, 0, w, h);
      const gr = g.createLinearGradient(0, 6, 0, h - 6); gr.addColorStop(0, '#ffe9a0'); gr.addColorStop(1, '#ff9a2a');
      g.fillStyle = gr; g.fillRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#3a2214'; g.fillRect(w / 2 - 2, 6, 4, h - 12); g.fillRect(6, h / 2 - 2, w - 12, 4);
      g.fillStyle = '#ffffff'; g.fillRect(6, 6, w - 12, 5);
    });
    reg('door', 448, 0, 64, 128, (w, h) => {
      g.fillStyle = '#3a2214'; g.fillRect(0, 0, w, h);
      for (let x = 6; x < w - 6; x += 13) { g.fillStyle = '#7a4a2a'; g.fillRect(x, 6, 12, h - 6); }
      g.fillStyle = '#2a160a'; g.fillRect(6, h * 0.25, w - 12, 5); g.fillRect(6, h * 0.7, w - 12, 5);
      g.fillStyle = '#ffcf1a'; g.beginPath(); g.arc(w * 0.75, h * 0.52, 4, 0, 7); g.fill();
    });
    reg('stone', 384, 64, 64, 64, (w, h) => {
      g.fillStyle = '#54586a'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 12) for (let x = (y / 12) % 2 * 10; x < w; x += 20) { g.fillStyle = ['#7d8294', '#6a6f80', '#8d92a4'][Math.floor(rnd() * 3)]; rrect(g, x + 1, y + 1, 18, 10, 3); g.fill(); }
    });
    reg('ice', 0, 128, 256, 256, (w, h) => { // лёд: голубые потёки, трещины, блики
      g.fillStyle = vgrad(g, h, [[0, '#e8fbff'], [0.5, '#8fdcff'], [1, '#3a9ee0']]); g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { const x = rnd() * w; g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(30,110,200,0.25)'; g.fillRect(x, rnd() * h * 0.5, 2 + rnd() * 6, h * (0.3 + rnd() * 0.7)); }
      g.strokeStyle = 'rgba(20,80,170,0.45)'; g.lineWidth = 1.5;
      for (let c = 0; c < 12; c++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 5; i++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
      g.fillStyle = '#ffffff'; for (let i = 0; i < 80; i++) { const x = rnd() * w, y = rnd() * h; g.fillRect(x - 2, y, 5, 1); g.fillRect(x, y - 2, 1, 5); }
    });
    reg('steel', 256, 128, 64, 64, (w, h) => { g.fillStyle = '#ffb20a'; g.fillRect(0, 0, w, h); g.fillStyle = '#c47a00'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 3); g.fillStyle = '#2a2a33'; for (let y = 8; y < h; y += 16) g.fillRect(w / 2 - 2, y, 4, 4); });
    reg('grey', 320, 128, 64, 64, (w, h) => { g.fillStyle = '#5c6070'; g.fillRect(0, 0, w, h); g.fillStyle = '#7a7f90'; g.fillRect(0, 0, w, 6); });
    reg('chair', 384, 128, 64, 64, (w, h) => { g.fillStyle = '#1e5fe0'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(0, h * 0.4, w, 8); g.fillStyle = '#123a90'; g.fillRect(0, h - 6, w, 6); });
    reg('dark', 448, 128, 32, 32, (w, h) => { g.fillStyle = '#1a1a22'; g.fillRect(0, 0, w, h); });
    reg('carrot', 480, 128, 32, 32, (w, h) => { g.fillStyle = '#ff7a10'; g.fillRect(0, 0, w, h); g.fillStyle = '#c85000'; for (let y = 4; y < h; y += 8) g.fillRect(0, y, w, 2); });
    reg('siding', 256, 192, 128, 128, (w, h) => { // крашеная обшивка (цвет задаётся вершинами)
      for (let y = 0; y < h; y += 12) { g.fillStyle = vgrad(g, 12, [[0, '#ffffff'], [1, '#c9c9c9']]); g.save(); g.translate(0, y); g.fillRect(0, 0, w, 12); g.restore(); g.fillStyle = '#8a8a8a'; g.fillRect(0, y + 11, w, 1); }
      grain(g, w, h, rnd, 0.05);
    });
    reg('trim', 384, 192, 64, 64, (w, h) => { g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8c8c0'; g.fillRect(0, h - 6, w, 6); });
    reg('shutter', 448, 192, 64, 64, (w, h) => { g.fillStyle = '#2f5a2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1e3c1a'; for (let y = 4; y < h; y += 8) g.fillRect(4, y, w - 8, 3); });
    reg('wreath', 384, 256, 64, 64, (w, h) => { g.fillStyle = '#1f6a2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8141e'; for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(rnd() * w, rnd() * h, 3, 0, 7); g.fill(); } });
    reg('bell', 448, 256, 64, 64, (w, h) => { g.fillStyle = '#2a1a10'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffcf1a'; g.beginPath(); g.moveTo(w / 2, h * 0.2); g.lineTo(w * 0.75, h * 0.75); g.lineTo(w * 0.25, h * 0.75); g.fill(); });
    reg('scarf', 448, 160, 64, 32, (w, h) => { g.fillStyle = '#e8141e'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 6, h); });
  });
  const R = A.R, SNOWC = [1.15, 1.15, 1.2], GLOW = [1.8, 1.6, 1.25];
  const pad = (rg) => (u0, v0, u1, v1) => [rg[2] + rg[0] * u0, rg[3] + rg[1] * v0, rg[2] + rg[0] * u1, rg[3] + rg[1] * v0, rg[2] + rg[0] * u1, rg[3] + rg[1] * v1, rg[2] + rg[0] * u0, rg[3] + rg[1] * v1];
  const sph = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);

  const cabin = () => { // бревенчатый домик: фасад с дверью смотрит в +x
    const b = new Builder(), Wx = 3, Wz = 4, Hw = 4, Hr = 6.8;
    b.geo(new THREE.BoxGeometry(Wx * 2 + 0.3, 2.4, Wz * 2 + 0.3), M4(0, -0.8, 0), W1, R.stone);
    b.geo(new THREE.BoxGeometry(Wx * 2, Hw, Wz * 2), M4(0, Hw / 2, 0), W1, R.logs);
    for (const s of [-1, 1]) { // фронтоны (порядок вершин — чтобы нормаль смотрела наружу)
      const lg = R.logs, p0 = [s * Wx, Hw, -Wz], p1 = [s * Wx, Hw, Wz], p2 = [s * Wx, Hr, 0], t0 = [lg[2], lg[3]], t1 = [lg[2] + lg[0], lg[3]], t2 = [lg[2] + lg[0] / 2, lg[3] + lg[1] * 0.6];
      if (s > 0) b.tri(p0, p2, p1, W1, [...t0, ...t2, ...t1]); else b.tri(p0, p1, p2, W1, [...t0, ...t1, ...t2]);
    }
    // крыша: снег сверху, доски снизу, свес
    for (const s of [-1, 1]) {
      const r0 = [-Wx - 0.6, Hr + 0.15, 0], r1 = [Wx + 0.6, Hr + 0.15, 0], e0 = [-Wx - 0.6, Hw - 0.5, s * (Wz + 1)], e1 = [Wx + 0.6, Hw - 0.5, s * (Wz + 1)];
      b.quad(r0, r1, e1, e0, SNOWC, pad(R.snow)(0, 0, 1, 1), [0, 1, s * 0.5]);
      b.quad([r0[0], r0[1] - 0.35, 0], [r1[0], r1[1] - 0.35, 0], [e1[0], e1[1] - 0.35, e1[2]], [e0[0], e0[1] - 0.35, e0[2]], W1, pad(R.plank)(0, 0, 1, 1), [0, -1, 0]);
      for (const x of [-Wx - 0.6, Wx + 0.6]) b.quad([x, r0[1], 0], [x, e0[1], e0[2]], [x, e0[1] - 0.35, e0[2]], [x, r0[1] - 0.35, 0], SNOWC, pad(R.snow)(0, 0, 1, 0.1), [Math.sign(x), 0, 0]);
    }
    b.geo(new THREE.BoxGeometry(1, 2.6, 1), M4(-1.2, Hr - 0.2, 2), W1, R.stone);
    b.geo(new THREE.BoxGeometry(1.2, 0.35, 1.2), M4(-1.2, Hr + 1.2, 2), SNOWC, R.snow);
    b.geo(new THREE.BoxGeometry(0.1, 2.5, 1.4), M4(Wx + 0.05, 1.25, 0), W1, R.door);
    for (const z of [-2.4, 2.4]) b.geo(new THREE.BoxGeometry(0.1, 1.3, 1.3), M4(Wx + 0.05, 2.3, z), GLOW, R.window);
    for (const s of [-1, 1]) for (const x of [-1.4, 1.4]) b.geo(new THREE.BoxGeometry(1.2, 1.2, 0.1), M4(x, 2.3, s * (Wz + 0.05)), GLOW, R.window);
    b.geo(new THREE.BoxGeometry(1.6, 0.4, 2), M4(Wx + 0.8, 0.2, 0), W1, R.plank);                              // крыльцо
    for (const [x, z, r] of [[Wx + 0.3, -3.4, 1.1], [-Wx, 3, 1.4], [-Wx - 0.3, -2, 1.2], [Wx + 0.4, 3.2, 0.9]]) b.geo(sph(r, 8, 4), M4(x, 0, z, 1.3, 0.5, 1.3), SNOWC, R.snow); // сугробы
    const g = b.build(); g.userData.face = true; return g;
  };
  const chalet = () => { // А-образное шале: крыша до земли, большой застеклённый фасад
    const b = new Builder(), L = 4.5, Hr = 9, Wz = 5;
    for (const s of [-1, 1]) {
      b.quad([-L, Hr, 0], [L, Hr, 0], [L, 0, s * Wz], [-L, 0, s * Wz], SNOWC, pad(R.snow)(0, 0, 1, 1), [0, 1, s]);
      b.quad([-L, Hr - 0.4, 0], [L, Hr - 0.4, 0], [L, 0, s * (Wz - 0.45)], [-L, 0, s * (Wz - 0.45)], W1, pad(R.plank)(0, 0, 1, 1), [0, -1, 0]);
    }
    for (const s of [-1, 1]) { // фасады
      const x = s * (L - 0.6), lg = R.plank, f = [[x, 0, -Wz + 0.5], [x, 0, Wz - 0.5], [x, Hr - 0.7, 0]];
      if (s < 0) b.tri(f[0], f[1], f[2], W1, [lg[2], lg[3], lg[2] + lg[0], lg[3], lg[2] + lg[0] / 2, lg[3] + lg[1]]); else b.tri(f[0], f[2], f[1], W1, [lg[2], lg[3], lg[2] + lg[0] / 2, lg[3] + lg[1], lg[2] + lg[0], lg[3]]);
    }
    for (const [y, zs] of [[1.4, [-2.4, 0, 2.4]], [3.6, [-1.2, 1.2]], [5.6, [0]]]) for (const z of zs) b.geo(new THREE.BoxGeometry(0.1, 1.6, 1.6), M4(L - 0.55, y, z), GLOW, R.window);
    b.geo(new THREE.BoxGeometry(2.2, 0.25, 6), M4(L, 2.6, 0), W1, R.plank);                                   // балкон
    b.geo(new THREE.BoxGeometry(2.2, 0.2, 6.2), M4(L, 2.8, 0), SNOWC, R.snow);
    const g = b.build(); g.userData.face = true; return g;
  };
  // общие части домов: фундамент (прячет перепад рельефа), фронтоны, крыша со снегом, окна со ставнями
  const base = (b, Wx, Wz) => b.geo(new THREE.BoxGeometry(Wx * 2 + 0.3, 2.4, Wz * 2 + 0.3), M4(0, -0.8, 0), W1, R.stone);
  const gables = (b, Wx, Wz, Hw, Hr, rg, col) => {
    for (const s of [-1, 1]) { const p0 = [s * Wx, Hw, -Wz], p1 = [s * Wx, Hw, Wz], p2 = [s * Wx, Hr, 0], t0 = [rg[2], rg[3]], t1 = [rg[2] + rg[0], rg[3]], t2 = [rg[2] + rg[0] / 2, rg[3] + rg[1] * 0.6];
      if (s > 0) b.tri(p0, p2, p1, col, [...t0, ...t2, ...t1]); else b.tri(p0, p1, p2, col, [...t0, ...t1, ...t2]); }
  };
  const roof = (b, Wx, Wz, Hw, Hr, ov = 0.6) => {
    for (const s of [-1, 1]) {
      const r0 = [-Wx - ov, Hr + 0.15, 0], r1 = [Wx + ov, Hr + 0.15, 0], e0 = [-Wx - ov, Hw - 0.5, s * (Wz + 1)], e1 = [Wx + ov, Hw - 0.5, s * (Wz + 1)];
      b.quad(r0, r1, e1, e0, SNOWC, pad(R.snow)(0, 0, 1, 1), [0, 1, s * 0.5]);
      b.quad([r0[0], r0[1] - 0.35, 0], [r1[0], r1[1] - 0.35, 0], [e1[0], e1[1] - 0.35, e1[2]], [e0[0], e0[1] - 0.35, e0[2]], W1, pad(R.plank)(0, 0, 1, 1), [0, -1, 0]);
      for (const x of [-Wx - ov, Wx + ov]) b.quad([x, r0[1], 0], [x, e0[1], e0[2]], [x, e0[1] - 0.35, e0[2]], [x, r0[1] - 0.35, 0], SNOWC, pad(R.snow)(0, 0, 1, 0.1), [Math.sign(x), 0, 0]);
      for (let i = 0; i < 7; i++) { const x = -Wx + (i + 0.5) * (2 * Wx / 7), l = 0.4 + rnd() * 0.7; const c = new THREE.ConeGeometry(0.1, l, 4); c.rotateX(Math.PI); b.geo(c, M4(x, e0[1] - 0.35 - l / 2, s * (Wz + 0.95)), [1.3, 1.5, 1.7], R.ice, true); } // сосульки
    }
  };
  const win = (b, x, y, z, nx, shut) => { // окно на стене с нормалью по x (nx=±1) или по z (nx=0 → стена по z, знак в z)
    if (nx) { b.geo(new THREE.BoxGeometry(0.1, 1.3, 1.1), M4(x, y, z), GLOW, R.window); b.geo(new THREE.BoxGeometry(0.14, 0.12, 1.4), M4(x, y - 0.72, z), SNOWC, R.snow);
      if (shut) for (const s of [-1, 1]) b.geo(new THREE.BoxGeometry(0.12, 1.35, 0.45), M4(x + nx * 0.03, y, z + s * 0.8), shut, R.shutter); }
    else { b.geo(new THREE.BoxGeometry(1.1, 1.3, 0.1), M4(x, y, z), GLOW, R.window); b.geo(new THREE.BoxGeometry(1.4, 0.12, 0.14), M4(x, y - 0.72, z), SNOWC, R.snow); }
  };
  const house = (col, shut) => { // двухэтажный дом с крашеной обшивкой, фасад в +x
    const b = new Builder(), Wx = 3.4, Wz = 4.4, Hw = 6.2, Hr = 9.2;
    base(b, Wx, Wz);
    b.geo(new THREE.BoxGeometry(Wx * 2, Hw, Wz * 2), M4(0, Hw / 2, 0), col, R.siding);
    gables(b, Wx, Wz, Hw, Hr, R.siding, col); roof(b, Wx, Wz, Hw, Hr);
    for (const s of [-1, 1]) b.geo(new THREE.BoxGeometry(Wx * 2 + 0.1, 0.25, 0.25), M4(0, Hw, s * (Wz + 0.05)), W1, R.trim); // карниз
    b.geo(new THREE.BoxGeometry(0.12, 2.5, 1.3), M4(Wx + 0.06, 1.25, 0), W1, R.door);
    b.geo(new THREE.TorusGeometry(0.32, 0.1, 5, 10), M4(Wx + 0.16, 1.95, 0, 1, 1, 1, 0, Math.PI / 2, 0), W1, R.wreath);
    b.geo(new THREE.BoxGeometry(1.4, 0.15, 2.2), M4(Wx + 0.65, 2.75, 0, 1, 1, 1, 0, 0, -0.25), SNOWC, R.snow);          // козырёк над дверью
    for (const z of [-2.5, 2.5]) win(b, Wx + 0.05, 1.9, z, 1, shut);
    for (const z of [-2.5, 0, 2.5]) win(b, Wx + 0.05, 4.4, z, 1, shut);
    for (const s of [-1, 1]) for (const x of [-1.5, 1.5]) for (const y of [1.9, 4.4]) win(b, x, y, s * (Wz + 0.05), 0);
    b.geo(new THREE.BoxGeometry(0.9, 3, 0.9), M4(-1.3, Hr - 0.3, -2), W1, R.stone); b.geo(new THREE.BoxGeometry(1.1, 0.35, 1.1), M4(-1.3, Hr + 1.3, -2), SNOWC, R.snow);
    for (const [x, z, r] of [[Wx + 0.5, -3.6, 1.1], [Wx + 0.5, 3.4, 1.0], [-Wx - 0.2, 0, 1.4]]) b.geo(sph(r, 8, 4), M4(x, 0.1, z, 1.3, 0.5, 1.3), SNOWC, R.snow);
    const g = b.build(); g.userData.face = true; return g;
  };
  const chapel = () => { // часовня с колокольней — ориентир деревни
    const b = new Builder(), Wx = 3, Wz = 5.5, Hw = 5.5, Hr = 9;
    base(b, Wx, Wz);
    b.geo(new THREE.BoxGeometry(Wx * 2, Hw, Wz * 2), M4(0, Hw / 2, 0), [1.05, 1.02, 0.95], R.siding);
    gables(b, Wx, Wz, Hw, Hr, R.siding, [1.05, 1.02, 0.95]); roof(b, Wx, Wz, Hw, Hr, 0.3);
    for (const z of [-3.5, -1.2, 1.2, 3.5]) for (const s of [-1, 1]) { b.geo(new THREE.BoxGeometry(0.9, 2.4, 0.1), M4(0, 2.8, s * (Wz + 0.05)), [1.9, 1.4, 1.6], R.window); }
    const tx = Wx + 1.4; // башня у фасада
    b.geo(new THREE.BoxGeometry(2.8, 2.4, 2.8), M4(tx, -0.2, 0), W1, R.stone);
    b.geo(new THREE.BoxGeometry(2.6, 10, 2.6), M4(tx, 5, 0), [1.05, 1.02, 0.95], R.siding);
    b.geo(new THREE.BoxGeometry(0.12, 2.6, 1.5), M4(tx + 1.32, 1.3, 0), W1, R.door);
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.geo(new THREE.BoxGeometry(nx ? 0.1 : 1.3, 1.6, nz ? 0.1 : 1.3), M4(tx + nx * 1.32, 8.4, nz * 1.32), [1.6, 1.4, 1.1], R.bell);
    b.geo(new THREE.ConeGeometry(2.1, 5.5, 4), M4(tx, 12.75, 0, 1, 1, 1, 0, Math.PI / 4, 0), SNOWC, R.snow, true);
    b.geo(new THREE.BoxGeometry(0.15, 1.2, 0.15), M4(tx, 16, 0), [1.6, 1.3, 0.4], R.trim); b.geo(new THREE.BoxGeometry(0.15, 0.15, 0.7), M4(tx, 16.2, 0), [1.6, 1.3, 0.4], R.trim);
    const g = b.build(); g.userData.face = true; return g;
  };
  const tower = () => { // опора подъёмника
    const b = new Builder();
    b.geo(new THREE.BoxGeometry(1.4, 0.8, 1.4), M4(0, 0.2, 0), W1, R.grey);
    limb(b, [0, 0, 0], [0, LIFT.top, 0], 0.4, 0.28, R.steel, 8);
    b.geo(new THREE.BoxGeometry(LIFT.arm * 2 + 0.8, 0.35, 0.4), M4(0, LIFT.top + 0.1, 0), W1, R.steel);
    for (const s of [-1, 1]) b.geo(new THREE.CylinderGeometry(0.35, 0.35, 0.2, 10), M4(s * LIFT.arm, LIFT.top - 0.2, 0, 1, 1, 1, Math.PI / 2, 0, 0), W1, R.dark);
    b.geo(new THREE.BoxGeometry(0.9, 0.12, 0.9), M4(0, LIFT.top + 0.33, 0), SNOWC, R.snow);
    return b.build();
  };
  const chair = () => { // кресло: висит ниже точки крепления
    const b = new Builder();
    limb(b, [0, -2.5, 0.2], [0, 0, 0], 0.05, 0.05, R.dark, 5);
    b.geo(new THREE.BoxGeometry(1.7, 0.15, 0.7), M4(0, -2.6, 0), W1, R.chair);
    b.geo(new THREE.BoxGeometry(1.7, 0.8, 0.12), M4(0, -2.15, 0.36, 1, 1, 1, -0.15, 0, 0), W1, R.chair);
    b.geo(new THREE.BoxGeometry(1.8, 0.08, 0.08), M4(0, -1.8, -0.45), W1, R.dark);
    b.geo(new THREE.BoxGeometry(1.5, 0.1, 0.5), M4(0, -2.5, 0.05), SNOWC, R.snow);
    return b.build();
  };
  const cable = () => { const b = new Builder(); b.geo(new THREE.BoxGeometry(0.09, 0.09, 1), M4(0, 0, 0.5), W1, R.dark); return b.build(); };
  const iceCliff = () => { // ледяная стена: высокие неровные призмы, снег на гранях сверху
    const b = new Builder();
    for (let i = 0; i < 6; i++) {
      const r = 2.2 + rnd() * 2, h = 9 + rnd() * 14, x = (rnd() - 0.5) * 4, z = (i - 2.5) * 3.2;
      b.geo(jitter(new THREE.CylinderGeometry(r * 0.55, r, h, 6, 3), 0.3, i * 7 + rnd()), M4(x, h / 2 - 1, z, 1, 1, 1, 0, rnd() * 3, (rnd() - 0.5) * 0.15),
        (p, n) => n[1] > 0.55 ? [1.5, 1.55, 1.65] : [1, 1.05, 1.1], R.ice, true);
    }
    return b.build();
  };
  const crystal = () => { // кристаллы льда, светятся
    const b = new Builder();
    for (let i = 0; i < 6; i++) {
      const h = 2 + rnd() * 3.5, r = 0.35 + rnd() * 0.35, ax = (rnd() - 0.5) * 1.1, az = (rnd() - 0.5) * 1.1, m = M4(0, 0, 0, 1, 1, 1, ax, 0, az);
      const body = new THREE.CylinderGeometry(r, r, h, 6); body.translate(0, h / 2, 0);
      const tip = new THREE.ConeGeometry(r, r * 2, 6); tip.translate(0, h + r, 0);
      b.geo(body, m, [1.25, 1.5, 1.8], R.ice, true); b.geo(tip, m, [1.5, 1.8, 2.1], R.ice, true);
    }
    b.geo(sph(1.6, 8, 4), M4(0, 0, 0, 1.2, 0.35, 1.2), SNOWC, R.snow);
    return b.build();
  };
  const snowman = () => {
    const b = new Builder();
    b.geo(sph(1.3, 10, 8), M4(0, 1.1, 0), SNOWC, R.snow); b.geo(sph(0.95, 10, 8), M4(0, 2.9, 0), SNOWC, R.snow); b.geo(sph(0.68, 10, 8), M4(0, 4.3, 0), SNOWC, R.snow);
    b.geo(new THREE.ConeGeometry(0.14, 0.8, 6), M4(0.95, 4.3, 0, 1, 1, 1, 0, 0, -Math.PI / 2), W1, R.carrot);
    for (const z of [-0.22, 0.22]) b.geo(sph(0.08, 5, 4), M4(0.6, 4.5, z), W1, R.dark);
    for (const y of [2.7, 3.1, 3.5]) b.geo(sph(0.09, 5, 4), M4(0.92, y, 0), W1, R.dark);
    b.geo(new THREE.TorusGeometry(0.6, 0.16, 5, 12), M4(0, 3.75, 0, 1, 1, 1, Math.PI / 2, 0, 0), W1, R.scarf);
    b.geo(new THREE.CylinderGeometry(0.5, 0.5, 0.7, 10), M4(0, 5.15, 0), W1, R.dark); b.geo(new THREE.CylinderGeometry(0.8, 0.8, 0.08, 12), M4(0, 4.82, 0), W1, R.dark);
    for (const s of [-1, 1]) limb(b, [0, 3.0, s * 0.8], [0.2, 3.9, s * 2.0], 0.06, 0.04, R.plank, 4);
    const g = b.build(); g.userData.face = true; return g;
  };
  const iceRing = (glow) => { // арка ледяной пещеры
    const b = new Builder();
    b.geo(jitter(new THREE.TorusGeometry(13.5, 2.2, 6, 14, Math.PI), 0.12, glow ? 3 : 1), M4(0, 0, 0), glow ? [1.4, 1.9, 2.3] : [0.85, 1.0, 1.15], R.ice, true);
    for (let i = 0; i < 9; i++) { const a = 0.25 + i / 8 * (Math.PI - 0.5), l = 1.5 + rnd() * 2.5; // сосульки
      const c = new THREE.ConeGeometry(0.35, l, 5); c.rotateX(Math.PI); b.geo(c, M4(Math.cos(a) * 11.6, Math.sin(a) * 11.6 - l / 2, 0), [1.3, 1.6, 1.9], R.ice, true); }
    return b.build();
  };
  return { tex: A.tex, G: { cabin: cabin(), chalet: chalet(), tower: tower(), chair: chair(), cable: cable(), iceCliff: iceCliff(), crystal: crystal(), snowman: snowman(), chapel: chapel(), houseRed: house([1.0, 0.36, 0.3], [0.9, 0.9, 0.9]), houseBlue: house([0.5, 0.7, 1.05], [1.0, 0.95, 0.9]), houseYellow: house([1.05, 0.88, 0.5], null), houseGreen: house([0.6, 0.9, 0.65], [0.9, 0.5, 0.45]), ring: iceRing(false), ringGlow: iceRing(true) } };
}
export const LIFT = { top: 11, arm: 2.3 };
