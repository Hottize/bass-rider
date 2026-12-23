// JUNGLE DESCENT — трасса по мотивам Audiosurf: форма холмов строится по громкости трека,
// шарики лежат на ударах барабана, игра в стиле PS1 (текстуры 32x32, афинное наложение, дизеринг).
import * as THREE from './lib/three.module.min.js';
import { Builder, M4, makeFoliage, makeHeli, makeWinter, LIFT } from './art.js?v=20261223195325';
import { CAR_L, CAR_GAP, TRAIN_N, TRAIN_X, TRAIN_S, trainCarGeo } from './train.js?v=20261223195325';
import { createRider, LOOKS } from './rider.js?v=20261223195325';

THREE.ColorManagement.enabled = false; // сырые sRGB-цвета, как на PS1

/* ───────────── рендер ───────────── */
/* ───────────── стили: ?style=ps1 | dc | vapor ───────────── */
const STYLES = {
  ps1: {
    res: 240, ps1: true, fog: [0.72, 0.78, 0.9], fogNear: 25, fogFar: 125,
    hor: [0.72, 0.78, 0.9], mid: [0.56, 0.62, 0.82], zen: [0.36, 0.44, 0.7], sunOn: 0, stars: 0, sunLo: [1, 0.7, 0.5], sunHi: [1, 0.9, 0.7],
    cloudA: [0.85, 0.9, 0.92], cloudB: [0.7, 0.82, 0.78], postA: [1, 1, 1], postB: [1.0, 0.45, 0.15], flag: [1.0, 0.2, 0.2],
    mtn: (t) => t > 0.62 ? [0.92, 0.94, 1.0] : [0.3 + t * 0.25, 0.36 + t * 0.2, 0.5 + t * 0.1],
    rider: { board: [0.85, 0.85, 0.9], tip: [0.9, 0.3, 0.2], pants: [0.16, 0.2, 0.55], jacket: [0.62, 0.36, 0.36], jacketTop: [0.72, 0.46, 0.44], glove: [0.15, 0.15, 0.2], skin: [0.9, 0.7, 0.58], hat: [0.8, 0.15, 0.15], goggles: [0.1, 0.1, 0.18], pom: [1, 1, 1] },
  },
  dc: {
    res: 480, ps1: false, fog: [0.68, 0.86, 1.0], fogNear: 90, fogFar: 420,
    hor: [0.68, 0.86, 1.0], mid: [0.35, 0.62, 0.97], zen: [0.1, 0.36, 0.92], sunOn: 1, stars: 0, sunLo: [1, 0.9, 0.6], sunHi: [1, 1, 0.85],
    cloudA: [1, 1, 1], cloudB: [0.85, 0.93, 1], postA: [1, 1, 1], postB: [1.0, 0.45, 0.1], flag: [1.0, 0.25, 0.2],
    mtn: (t) => t > 0.6 ? [1.05, 1.05, 1.1] : [0.42 + t * 0.2, 0.55 + t * 0.15, 0.82],
    rider: { board: [0.12, 0.45, 1.0], tip: [0.7, 0.88, 1.0], pants: [0.85, 0.08, 0.08], jacket: [0.9, 0.1, 0.1], jacketTop: [1.0, 0.22, 0.18], stripe: [0.9, 0.1, 0.1], cuff: [0.12, 0.12, 0.16], pack: [0.6, 0.05, 0.05], glove: [0.1, 0.1, 0.14], skin: [1.0, 0.78, 0.65], hat: [0.95, 0.95, 1.0], goggles: [0.1, 0.25, 0.6], pom: [0.95, 0.95, 1.0] },
  },
  vapor: {
    res: 540, ps1: false, fog: [1.0, 0.62, 0.85], fogNear: 90, fogFar: 420,
    hor: [1.0, 0.62, 0.85], mid: [0.78, 0.3, 0.8], zen: [0.1, 0.05, 0.42], sunOn: 1, stars: 1, sunLo: [1.0, 0.2, 0.65], sunHi: [1.0, 0.95, 0.35],
    cloudA: [1.0, 0.7, 0.92], cloudB: [0.65, 0.95, 1.0], postA: [0.3, 1.1, 1.1], postB: [1.1, 0.3, 0.85], flag: [1.1, 0.95, 0.35],
    mtn: (t) => t > 0.72 ? [1.2, 0.7, 1.1] : [0.3 + t * 0.55, 0.12 + t * 0.2, 0.55 + t * 0.25],
    rider: { board: [0.3, 0.95, 1.0], tip: [1.0, 0.4, 0.85], pants: [0.95, 0.5, 0.9], jacket: [0.35, 0.95, 1.0], jacketTop: [0.8, 1.1, 1.1], glove: [1, 1, 1], skin: [1.0, 0.8, 0.7], hat: [1.0, 0.4, 0.85], goggles: [0.1, 0.05, 0.3], pom: [1, 1, 1] },
  },
};
if (new URLSearchParams(location.search).get('manual')) window.requestAnimationFrame = () => 0; // ?manual=1: без собственного цикла, кадры шагает внешний скрипт (G.step) — запись рилсов
const SEED = parseInt(new URLSearchParams(location.search).get('seed'), 10); // ?seed=N: детерминированный Math.random (для точного повтора заезда при записи рилсов)
const seedRandom = (s) => { let a = s >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const qStyle = new URLSearchParams(location.search).get('style');
const STYLE = STYLES[qStyle] ? qStyle : 'dc', ST = STYLES[STYLE], SMOOTH = !ST.ps1;
const VIEW = new URLSearchParams(location.search).get('view'); // ?view=char — крупный план персонажа
const PIPE_R = [[0.765, 0.835]], PIPE_FLAT = 3.5, PIPE_RAD = 7, PIPE_TOP = 8.2, PIPE_LIP = 10.25; // хафпайп в деревне: дно, переход-четверть круга, вертикаль до PIPE_TOP
const BRIDGE_M = []; // места мостов: {D} — ущелье под эстакадой и горы с порталами по краям
const CAVE_M = []; // горы по бокам входа в пещеру: {D} — место входа
const TUN_M = [], TUN_X = 36; // горы с железнодорожными тоннелями: {sd, D, dir} (dir: куда уходит гора от портала по D)
const V = 165, DROP = 80; // V — базовая скорость (масштаб «расстояние ↔ время трека»), реальная скорость — spd
const SPD_MIN = 85, SPD_START = 125, SPD_CRUISE = 185, SPD_MAX = 280, SPD_ACC = 1.5; // разгон: чистая езда → круиз, бонусы и трюки → выше // скорость по трассе и постоянный уклон вниз (ед. высоты в секунду)
const RL = 8, RH = 3.4, KICK = 36, FORK_T = 0.29, JUMP_FORKS = [0.09, 0.6, 0.85]; // доли трека с развилками «большой трамплин» // трамплин: полудлина, высота, вертикальный импульс; доля трека с развилкой

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const RES_H = ST.res;
const scene = new THREE.Scene();
const world = new THREE.Group(); scene.add(world); // весь мир поворачивается вокруг райдера: камера всегда строго за спиной
const camera = new THREE.PerspectiveCamera(80, 4 / 3, 0.1, 580); // длинный горизонт, как на Dreamcast

const FOG = ST.fog;
const U = {
  uRes: { value: new THREE.Vector2(256, 192) },
  uFogColor: { value: new THREE.Color(FOG[0], FOG[1], FOG[2]) },
  uFogNear: { value: ST.fogNear }, uFogFar: { value: ST.fogFar }, uPS1: { value: ST.ps1 ? 1 : 0 }, uTint: { value: new THREE.Color(1, 1, 1) },
  uPulse: { value: 0 }, uPulseColor: { value: new THREE.Color(1.0, 0.55, 0.8) },
  uLight: { value: new THREE.Vector3(-0.35, 0.85, 0.4).normalize() }, uAmbient: { value: 0.62 },
};
const vertexShader = /* glsl */`
  uniform vec2 uRes; uniform vec3 uLight; uniform float uAmbient; uniform float uFogNear; uniform float uFogFar; uniform float uPS1;
  varying vec3 vColor; varying float vFog; varying vec3 vA;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vColor = color * (uAmbient + (1.0 - uAmbient) * max(dot(n, uLight), 0.0));
    vFog = clamp((length(mv.xyz) - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
    vec4 p = projectionMatrix * mv;
    if (uPS1 > 0.5) { // PS1: афинные текстуры и вершины на пиксельной сетке
      vA = vec3(uv * p.w, p.w);
      vec2 g = uRes * 0.5; p.xy = floor(p.xy / p.w * g + 0.5) / g * p.w;
    } else vA = vec3(uv, 1.0);
    gl_Position = p;
  }`;
const fragmentShader = /* glsl */`
  uniform vec3 uFogColor; uniform vec3 uPulseColor; uniform float uPulse; uniform sampler2D uTex; uniform float uPS1; uniform vec3 uTint;
  varying vec3 vColor; varying float vFog; varying vec3 vA;
  float b2(vec2 v){ return 2.0*v.x + 3.0*v.y - 4.0*v.x*v.y; }
  float bayer4(vec2 p){ vec2 q = mod(floor(p), 4.0); return (4.0*b2(mod(q,2.0)) + b2(floor(q/2.0))) / 16.0; }
  void main(){
    vec3 t = texture2D(uTex, vA.xy / vA.z).rgb;
    if (texture2D(uTex, vA.xy / vA.z).a < bayer4(gl_FragCoord.xy) * 0.94 + 0.04) discard; // листва — вырезка, полупрозрачное — точечный дизеринг
    vec3 c = vColor * t * uTint;
    if (uPS1 > 0.5) {
      c = mix(c, uFogColor, floor(vFog * 8.0) / 8.0);
      c = floor(c * 31.0 + bayer4(gl_FragCoord.xy)) / 31.0; // 15 бит и дизеринг
    } else {
      c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.2); // насыщенность в духе Dreamcast
      c = mix(c, uFogColor, vFog * vFog);
      c = floor(c * vec3(31.0, 63.0, 31.0) + bayer4(gl_FragCoord.xy)) / vec3(31.0, 63.0, 31.0); // 16-битный цвет с дизерингом, как на Dreamcast
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

/* небо: дневной градиент и пиксельные облака */
const SKY_U = { uPulse: U.uPulse, uTime: { value: 0 }, uHor: { value: new THREE.Vector3(...ST.hor) }, uMid: { value: new THREE.Vector3(...ST.mid) }, uZen: { value: new THREE.Vector3(...ST.zen) }, uAur: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 12, 8), new THREE.ShaderMaterial({
  uniforms: SKY_U, side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    varying vec3 vDir; uniform float uPulse; uniform float uTime; uniform float uAur; uniform vec3 uHor, uMid, uZen;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
    void main(){
      vec3 d = normalize(vDir); float y = clamp(d.y, 0.0, 1.0);
      vec3 hor = uHor, mid = uMid, zen = uZen;
      vec3 col = mix(hor, mid, smoothstep(0.0, 0.3, y));
      col = mix(col, zen, smoothstep(0.22, 0.85, y));
      if (d.y > 0.02) {
        vec2 uv = d.xz / (d.y + 0.25) * 3.0 + vec2(uTime * 0.03, 0.0);
        float c = vn(uv) * 0.6 + vn(uv * 2.3 + 7.0) * 0.4;
        c = smoothstep(0.48, 0.72, c);
        vec3 cc = mix(vec3(${ST.cloudA}), vec3(${ST.cloudB}), vn(uv * 3.1));
        col = mix(col, cc, c * 0.8 * smoothstep(0.02, 0.28, d.y));
      }
      if (uAur > 0.002 && d.y > 0.06) { // северное сияние: колышущиеся световые занавеси впереди над горизонтом
        col = mix(col, col * vec3(0.3, 0.34, 0.55), uAur * 0.85); // небо темнеет, сияние читается
        float az = atan(d.x, -d.z), tt = uTime * 0.12;
        float wob = sin(az * 2.6 + tt * 1.7) * 0.07 + sin(az * 5.3 - tt * 2.3) * 0.03 + (vn(vec2(az * 1.5, tt)) - 0.5) * 0.1;
        float yy = d.y - (0.42 + wob * 2.6);
        float curtain = exp(-pow(yy * (yy > 0.0 ? 2.4 : 4.0), 2.0)) + 0.25 * smoothstep(0.05, 0.4, d.y);
        float rays = 0.45 + 0.55 * smoothstep(0.25, 0.85, vn(vec2(az * 22.0 + tt * 3.0, d.y * 3.0)));
        float fade = smoothstep(2.4, 1.2, abs(az));
        vec3 ac = mix(vec3(0.15, 1.0, 0.45), vec3(0.65, 0.3, 1.0), smoothstep(-0.02, 0.3, yy));
        col += ac * curtain * rays * fade * uAur * 0.85;
      }
      vec3 sd = normalize(vec3(0.0, 0.16, -1.0)); float s = dot(d, sd);
      float disc = step(0.982, s) * ${ST.sunOn.toFixed(1)};
      float bars = step(0.5, fract((d.y - 0.16) * 55.0));
      disc *= mix(1.0, bars, step(d.y, 0.16) * smoothstep(0.0, 0.1, 0.16 - d.y));
      col = mix(col, mix(vec3(${ST.sunLo}), vec3(${ST.sunHi}), clamp((d.y - 0.04) / 0.2, 0.0, 1.0)), disc);
      col += vec3(${ST.sunHi}) * pow(max(s, 0.0), 40.0) * 0.4 * ${ST.sunOn.toFixed(1)};
      float st = step(0.997, h2(floor(d.xz / (d.y + 0.3) * 90.0)));
      col += vec3(st) * smoothstep(0.35, 0.7, d.y) * ${ST.stars.toFixed(1)};
      vec2 q = mod(floor(gl_FragCoord.xy), 2.0); float bd = (q.x * 2.0 + q.y * 3.0 - q.x * q.y * 4.0) / 4.0;
      gl_FragColor = vec4(${ST.ps1 ? 'floor(col * 31.0 + 0.5) / 31.0' : 'floor(col * vec3(31.0, 63.0, 31.0) + bd) / vec3(31.0, 63.0, 31.0)'}, 1.0);
    }`,
}));
sky.renderOrder = -10; sky.frustumCulled = false; world.add(sky);

function resize() {
  const vw = document.documentElement.clientWidth || innerWidth, vh = document.documentElement.clientHeight || innerHeight, a = vw / vh, w = Math.max(160, Math.round(RES_H * a));
  renderer.setSize(w, RES_H, false); camera.aspect = a; camera.updateProjectionMatrix(); U.uRes.value.set(w, RES_H);
}
addEventListener('resize', resize); resize();

/* ───────────── геометрия и текстуры ───────────── */
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

function pxTex(fn, S = ST.ps1 ? 32 : 64) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), im = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const [r, gg, b] = fn(x, y), i = (y * S + x) * 4; im.data[i] = r; im.data[i + 1] = gg; im.data[i + 2] = b; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  if (ST.ps1) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  else { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; }
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace; return t;
}
// снег: ухоженная трасса с продольными полосами, как в Cool Boarders
const groundFns = {
  ps1: (x, y) => { const r = hash(x * 1.3, y * 1.7), band = (x % 8) < 3, v = (band ? 198 : 232) + r * 22; return [v - 10, v - 4, Math.min(255, v + 10)]; },
  dc: (x, y) => { const r = hash(x * 1.3, y * 1.7), band = (x % 16) < 5, v = (band ? 216 : 240) + r * 8; return [v - 6, v, Math.min(255, v + 14)]; },
  vapor: (x, y) => { // пастельная шашечка с мягким градиентом
    const k = ((x >> 4) + (y >> 4)) & 1, g = 0.9 + 0.1 * ((y & 15) / 15);
    return k ? [255 * g, 150 * g, 225 * g] : [130 * g, 235 * g, 255 * g];
  },
};
const texSnow = pxTex(groundFns[STYLE]);
const texTree = pxTex((x, y) => { // верх — хвоя, низ — кора
  if (y >= (ST.ps1 ? 16 : 32)) return x % 4 === 0 ? [58, 34, 36] : hash(x, y) > 0.7 ? [120, 76, 62] : [92, 58, 50];
  const r = hash(x * 2.1, y * 3.3);
  if (r > 0.9) return [226, 236, 242];
  return r > 0.5 ? [38, 104, 66] : r > 0.2 ? [26, 80, 52] : [16, 56, 40];
});
const texGen = pxTex((x, y) => { const v = Math.floor(215 + hash(x * 3.1, y * 2.3) * 40); return [v, v, v]; });
function mkMat(tex, over = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uTex: { value: tex }, ...over }, vertexColors: true, vertexShader, fragmentShader });
}
const MAT = mkMat(texGen), matSnow = mkMat(texSnow), matTree = mkMat(texTree);
/* земля Dreamcast-режима: реальные CC0-текстуры (ambientCG), смешиваются по зонам: снег / трава / песок / лава */
const loadTex = (n) => {
  const t = new THREE.TextureLoader().load('textures/' + n + '.png');
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
  return t;
};
const matGround = STYLE !== 'dc' ? matSnow : new THREE.ShaderMaterial({
  uniforms: { ...U, uTex: { value: loadTex('snow') }, uTexB: { value: loadTex('grass') }, uTexC: { value: loadTex('sand') }, uTexD: { value: loadTex('lava') } },
  vertexColors: true,
  vertexShader: vertexShader.replace('varying vec3 vColor;', 'attribute vec4 zw; varying vec4 vZ; varying vec3 vColor;').replace('void main(){', 'void main(){ vZ = zw;'),
  fragmentShader: fragmentShader.replace('uniform sampler2D uTex;', 'uniform sampler2D uTex, uTexB, uTexC, uTexD; varying vec4 vZ;')
    .replace('vec3 t = texture2D(uTex, vA.xy / vA.z).rgb;', 'vec2 tuv = vA.xy / vA.z; vec3 t = texture2D(uTex, tuv).rgb * vZ.x + texture2D(uTexB, tuv).rgb * vZ.y + texture2D(uTexC, tuv).rgb * vZ.z + texture2D(uTexD, tuv).rgb * vZ.w;'),
});
/* атлас для деревьев и скал: снег / трава / кора / скала (каждая полоса 128x128), собирается после загрузки картинок */
const atlasC = document.createElement('canvas'); atlasC.width = 128; atlasC.height = 512;
const atlasT = new THREE.CanvasTexture(atlasC);
atlasT.wrapS = atlasT.wrapT = THREE.RepeatWrapping; atlasT.magFilter = THREE.LinearFilter; atlasT.minFilter = THREE.LinearMipmapLinearFilter; atlasT.anisotropy = 8;
['snow', 'grass', 'bark', 'rock'].forEach((n, i) => {
  const im = new Image(); im.onload = () => { atlasC.getContext('2d').drawImage(im, 0, i * 128); atlasT.needsUpdate = true; }; im.src = 'textures/' + n + '.png';
});
const matProp = mkMat(atlasT);
const bandUV = (i, su = 1) => [su, 0.25, 0, [0.75, 0.5, 0.25, 0][i]]; // 0 снег, 1 трава, 2 кора, 3 скала
const mtnTint = new THREE.Color(1, 1, 1);
const MAT_FAR = mkMat(STYLE === 'dc' ? loadTex('rock') : texGen, { uFogNear: { value: 1e5 }, uFogFar: { value: 2e5 }, uTint: { value: mtnTint } });
/* горы: снег и скала смешиваются по весам вершин (zw.x — снег, zw.y — скала), вне тумана */
const matMtn = STYLE !== 'dc' ? MAT_FAR : new THREE.ShaderMaterial({
  uniforms: { ...U, uTex: { value: loadTex('snow') }, uTexB: { value: loadTex('rock') }, uTexC: { value: loadTex('rock') }, uTexD: { value: loadTex('rock') }, uFogNear: { value: 1e5 }, uFogFar: { value: 2e5 }, uTint: { value: mtnTint } },
  vertexColors: true,
  vertexShader: vertexShader.replace('varying vec3 vColor;', 'attribute vec4 zw; varying vec4 vZ; varying vec3 vColor;').replace('void main(){', 'void main(){ vZ = zw;'),
  fragmentShader: fragmentShader.replace('uniform sampler2D uTex;', 'uniform sampler2D uTex, uTexB, uTexC, uTexD; varying vec4 vZ;')
    .replace('vec3 t = texture2D(uTex, vA.xy / vA.z).rgb;', 'vec2 tuv = vA.xy / vA.z; vec3 t = texture2D(uTex, tuv).rgb * vZ.x + texture2D(uTexB, tuv).rgb * vZ.y;'),
});

const pineGeo = () => { // ёлка
  const b = new Builder(), seg = ST.ps1 ? 6 : 12;
  b.geo(new THREE.CylinderGeometry(0.3, 0.4, 1.4, 6), M4(0, 0.7, 0), () => [1, 1, 1], [2, 0.5, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const r = 2.3 - i * 0.5, h = 2.4;
    b.geo(new THREE.ConeGeometry(r, h, seg), M4(0, 1.2 + i * 1.3 + h / 2, 0, 1, 1, 1, 0, i * 0.5, 0),
      (p, n) => n[1] > 0.55 ? [1.2, 1.25, 1.3] : [0.85 + i * 0.05, 0.9 + i * 0.04, 0.95], [3, 0.5, 0, 0.5]);
  }
  const g = b.build(); g.userData.mat = matTree; return g;
};
const palmGeo = () => { // пальма
  const b = new Builder();
  b.geo(new THREE.CylinderGeometry(0.22, 0.38, 6, 8), M4(0.4, 3, 0, 1, 1, 1, 0, 0, -0.09), (p) => Math.floor(p[1] * 1.6) % 2 ? [1.0, 0.85, 0.75] : [0.95, 0.6, 0.7]);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2;
    b.geo(new THREE.BoxGeometry(3.6, 0.1, 0.9), M4(0.8 + Math.cos(a) * 1.7, 5.7 - 0.5, Math.sin(a) * 1.7, 1, 1, 1, 0, -a, 0.45),
      (p, n) => i % 2 ? [0.2, 1.1, 0.85] : [0.3, 0.9, 1.1]);
  }
  b.geo(new THREE.IcosahedronGeometry(0.35, 1), M4(0.7, 5.6, 0), () => [1.2, 0.5, 0.9]);
  const g = b.build(); g.userData.mat = MAT; return g;
};
/* деревья Dreamcast-режима: фактуры хвои, коры и скалы из атласа */
const pineGeoDC = () => {
  const b = new Builder();
  b.geo(new THREE.CylinderGeometry(0.3, 0.4, 1.4, 8), M4(0, 0.7, 0), () => [1, 1, 1], bandUV(2, 2));
  for (let i = 0; i < 4; i++) {
    const r = 2.3 - i * 0.5, h = 2.4, y0 = 1.2 + i * 1.3;
    b.geo(new THREE.ConeGeometry(r, h, 12), M4(0, y0 + h / 2, 0, 1, 1, 1, 0, i * 0.5, 0), () => [0.5 + i * 0.04, 0.68, 0.55], bandUV(1, 3));
    b.geo(new THREE.ConeGeometry(r * 0.62, h * 0.55, 12), M4(0, y0 + h * 0.72, 0, 1.02, 1, 1.02, 0, i * 0.5, 0), () => [1.15, 1.2, 1.3], bandUV(0, 3)); // снежная шапка
  }
  const g = b.build(); g.userData.mat = matProp; return g;
};
const jungleGeoDC = () => {
  const b = new Builder();
  b.geo(new THREE.CylinderGeometry(0.45, 0.7, 6, 10), M4(0, 3, 0), () => [1, 0.95, 0.9], bandUV(2, 2));
  [[0, 7.2, 0, 3.2], [-1.8, 6.1, 1, 2.3], [1.9, 6.3, -0.8, 2.4]].forEach(([x, y, z, r], i) =>
    b.geo(new THREE.IcosahedronGeometry(r, 2), M4(x, y, z, 1, 0.65, 1), (p, n) => n[1] > 0.3 ? [0.8 + 0.1 * i, 1.1, 0.7] : [0.5, 0.75, 0.5], bandUV(1, 2)));
  const g = b.build(); g.userData.mat = matProp; return g;
};
const beachPalmGeoDC = () => {
  const b = new Builder();
  b.geo(new THREE.CylinderGeometry(0.22, 0.38, 6, 8), M4(0.4, 3, 0, 1, 1, 1, 0, 0, -0.09), (p) => Math.floor(p[1] * 1.6) % 2 ? [1.1, 1.0, 0.85] : [0.85, 0.75, 0.65], bandUV(2, 1));
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    b.geo(new THREE.BoxGeometry(3.8, 0.1, 1.0), M4(0.8 + Math.cos(a) * 1.8, 5.2, Math.sin(a) * 1.8, 1, 1, 1, 0, -a, 0.45), () => i % 2 ? [0.75, 1.15, 0.65] : [0.9, 1.25, 0.75], bandUV(1, 1));
  }
  b.geo(new THREE.IcosahedronGeometry(0.3, 1), M4(0.7, 5.3, 0.2), () => [0.6, 0.5, 0.4], bandUV(2, 1));
  const g = b.build(); g.userData.mat = matProp; return g;
};
const lavaSpireGeoDC = () => {
  const b = new Builder();
  [[0, 0, 5, 14], [3, 1.5, 3, 8], [-2.8, -1, 2.4, 6]].forEach(([x, z, r, h]) =>
    b.geo(new THREE.ConeGeometry(r, h, 9), M4(x, h / 2, z), (p) => p[1] > h * 0.72 ? [2.4, 1.0, 0.25] : [0.5, 0.4, 0.4], bandUV(3, 3)));
  const g = b.build(); g.userData.mat = matProp; return g;
};
const treeGeo = STYLE === 'vapor' ? palmGeo() : STYLE === 'dc' ? pineGeoDC() : pineGeo();
const jungleGeo = () => { // широкое джунглевое дерево с густой кроной
  const b = new Builder();
  b.geo(new THREE.CylinderGeometry(0.45, 0.7, 6, 10), M4(0, 3, 0), () => [0.45, 0.3, 0.2]);
  [[0, 7.2, 0, 3.2], [-1.8, 6.1, 1, 2.3], [1.9, 6.3, -0.8, 2.4]].forEach(([x, y, z, r], i) =>
    b.geo(new THREE.IcosahedronGeometry(r, 2), M4(x, y, z, 1, 0.65, 1), (p, n) => n[1] > 0.3 ? [0.25, 0.8 - i * 0.05, 0.25] : [0.08, 0.45, 0.2]));
  const g = b.build(); g.userData.mat = MAT; return g;
};
const beachPalmGeo = () => { // пляжная пальма
  const b = new Builder();
  b.geo(new THREE.CylinderGeometry(0.22, 0.38, 6, 8), M4(0.4, 3, 0, 1, 1, 1, 0, 0, -0.09), (p) => Math.floor(p[1] * 1.6) % 2 ? [0.82, 0.66, 0.42] : [0.65, 0.5, 0.32]);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    b.geo(new THREE.BoxGeometry(3.8, 0.1, 1.0), M4(0.8 + Math.cos(a) * 1.8, 5.2, Math.sin(a) * 1.8, 1, 1, 1, 0, -a, 0.45), () => i % 2 ? [0.12, 0.6, 0.2] : [0.2, 0.72, 0.25]);
  }
  b.geo(new THREE.IcosahedronGeometry(0.3, 1), M4(0.7, 5.3, 0.2), () => [0.4, 0.25, 0.15]);
  const g = b.build(); g.userData.mat = MAT; return g;
};
const lavaSpireGeo = () => { // чёрная скала с раскалённой вершиной
  const b = new Builder();
  [[0, 0, 5, 14], [3, 1.5, 3, 8], [-2.8, -1, 2.4, 6]].forEach(([x, z, r, h]) =>
    b.geo(new THREE.ConeGeometry(r, h, 7), M4(x, h / 2, z), (p) => p[1] > h * 0.72 ? [1.8, 0.7, 0.1] : [0.2, 0.12, 0.12]));
  const g = b.build(); g.userData.mat = MAT; return g;
};
/* трамплин: низкий край у игрока (+z), высокий лип уходит от камеры */
const rampGeo = (() => {
  const b = new Builder(), W = 4.5, L = RL, H = RH;
  const stripe = (p) => Math.floor((p[2] + L) / 2) % 2 ? [1.15, 1.15, 1.2] : ST.postB;
  b.tri([-W, 0, L], [W, 0, L], [W, H, -L], stripe); b.tri([-W, 0, L], [W, H, -L], [-W, H, -L], stripe);
  b.tri([-W, 0, -L], [-W, H, -L], [W, H, -L], [0.45, 0.45, 0.55]); b.tri([-W, 0, -L], [W, H, -L], [W, 0, -L], [0.45, 0.45, 0.55]);
  b.tri([-W, 0, L], [-W, H, -L], [-W, 0, -L], [0.5, 0.5, 0.6]); b.tri([W, 0, L], [W, 0, -L], [W, H, -L], [0.5, 0.5, 0.6]);
  b.geo(new THREE.BoxGeometry(W * 2, 0.3, 0.6), M4(0, H + 0.12, -L), () => [2.4, 1.2, 0.3]); // светящийся край
  return b.build();
})();
const caveRing = (glow) => { // арка пещерного туннеля
  const b = new Builder();
  b.geo(new THREE.TorusGeometry(13.5, 1.8, 7, 16, Math.PI), M4(0, 0, 0), () => glow ? [2.4, 1.0, 0.25] : [0.5, 0.4, 0.4], bandUV(3, 2));
  const g = b.build(); g.userData.mat = matProp; return g;
};
const WIN = makeWinter(), matWin = mkMat(WIN.tex), WG = WIN.G;
for (const k in WG) WG[k].userData.mat = matWin;
const ringGeo = WG.ring, ringGlowGeo = WG.ringGlow; // ледяная пещера
/* растительность по зонам: крупное (деревья) дальше от трассы, подлесок — у края */
const FOL = makeFoliage(), matFol = mkMat(FOL.tex), F = FOL.G;
for (const k in F) F[k].userData.mat = matFol;
/* зимний трек: у каждого участка свои объекты (джунгли/пляж/лава отложены, модели лежат в art.js) */
const DECO = [
  { big: [F.rock, F.pineB, F.rock, WG.crystal], small: [F.rock, WG.crystal], smallP: 0.35, sc: [0.9, 1.6] },            // вершина
  { big: [F.pineA, F.pineB], small: [F.pineB, F.rock, F.pineA], smallP: 0.7, extra: 2, sc: [0.9, 1.5] },                 // еловый лес
  { big: [WG.iceCliff], small: [WG.crystal, WG.crystal, F.rock], smallP: 0.6, extra: 1, sc: [1.0, 1.4], bx: [22, 28] },   // ледяной каньон
  { big: [F.pineA, F.pineB, WG.chalet, F.pineA], small: [WG.snowman, F.rock, F.pineB], smallP: 0.3, extra: 1, bx: [38, 52] },             // деревня на закате (дома — отдельной улицей)
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
/* сегмент хафпайпа: оранжевые переходы и вертикаль, белый край-коупинг, настил сверху; ставится вдоль трассы как трамплин */
const PIPE_SEG = 9; // полудлина сегмента
/* ледяная пещера: круглый тоннель по форме трассы — свод, светящиеся прожилки, сосульки */
const CAVE_LEN = 2400, CAVE_R = 10, CAVE_CY = 10; // пещера — круглая труба: дно на уровне трассы, ездить можно по стенам и потолку
const CAVE_RX = 12.8, CAVE_RY = 10, CAVE_OY = 1.5; // грот: низкий широкий свод (эллипс с буграми), пол — снег трассы
const caveProf = (a, dd) => { const k = 1 + 0.16 * (vnoise(a * 2.3 + 1, dd * 0.035) - 0.5) + 0.08 * (vnoise(a * 6, dd * 0.11) - 0.5); return [Math.cos(a) * CAVE_RX * k, Math.sin(a) * CAVE_RY * k + CAVE_OY]; };
function caveSegGeo(D) {
  const b = new Builder(), L = PIPE_SEG, NZ = 6, NA = 20, a0 = -0.16, a1 = Math.PI + 0.16;
  const at = (z) => { const dd = D - z; return { dd, y: trackY(dd) - trackY(D), x: cxAt(dd) + branchOff(dd) - cxAt(D) - branchOff(D) }; };
  const tube0 = D - ((((D % FORK_SPAN()) + FORK_SPAN()) % FORK_SPAN()) - FORK_T * FORK_SPAN()) + TUBE_A * CAVE_LEN;
  const P = (a, c) => { const [x, y] = caveProf(a, c.dd); return [x + c.x, y + c.y]; };
  for (let k = 0; k < NZ; k++) {
    const z0 = L - 2 * L * k / NZ, z1 = L - 2 * L * (k + 1) / NZ, A = at(z0), B = at(z1);
    for (let i = 0; i < NA; i++) {
      const t0 = a0 + (a1 - a0) * i / NA, t1 = a0 + (a1 - a0) * (i + 1) / NA, tm = (t0 + t1) / 2, h = hash(i * 3.1 + Math.floor(A.dd / 18), Math.floor(A.dd / 6));
      const dk = 0.35 + 0.55 * clamp((A.dd - tube0) / 200, 0, 1), nn = vnoise(tm * 1.8 + 7, A.dd * 0.045), mixC = (p, q, t) => p.map((v, j) => v + (q[j] - v) * t);
      const c0 = h > 0.95 ? [1.2, 1.7, 2.1] : mixC([0.45, 0.68, 0.92], [0.85, 1.0, 1.18], nn * nn), c = c0.map((v) => v * dk); // свод — голубой лёд
      const [ax0, ay0] = P(t0, A), [ax1, ay1] = P(t1, A), [bx0, by0] = P(t0, B), [bx1, by1] = P(t1, B);
      b.quad([ax0, ay0, z0], [ax1, ay1, z0], [bx1, by1, z1], [bx0, by0, z1], c, null, [-Math.cos(tm), -Math.sin(tm), 0]);
      const o = 2, Q = (x, y, cc) => [cc.x + (x - cc.x) * 1.15, cc.y + (y - cc.y) * 1.15 + o]; // снаружи — снежный холм
      b.quad([...Q(ax0, ay0, A), z0], [...Q(ax1, ay1, A), z0], [...Q(bx1, by1, B), z1], [...Q(bx0, by0, B), z1], [1.15, 1.18, 1.26], null, [Math.cos(tm), Math.sin(tm), 0]);
    }
    for (let j = 0; j < 4; j++) { // сосульки со свода
      const a = Math.PI / 2 + (hash(k + j * 7, Math.floor(D / 18)) - 0.5) * 2.2, l = 0.8 + 2.4 * hash(j, k + D * 0.01), z = (z0 + z1) / 2, c = at(z), [x, y] = P(a, c);
      const g = new THREE.ConeGeometry(0.3 + l * 0.07, l, 5); g.rotateX(Math.PI); b.geo(g, M4(x * 0.96, y - l / 2 - 0.2, z), () => [0.9, 1.25, 1.6], undefined, true);
    }
  }
  return b.build();
}
const mammothGeo = (() => { // мамонт (низкополигональный), тело вдоль z, смотрит в −z
  const b = new Builder(), FUR = (p) => [0.42 + 0.06 * hash(Math.round(p[0] * 3), Math.round(p[2] * 3)), 0.27, 0.17], TUSK = () => [1.45, 1.38, 1.15];
  const limb = (a, c, r1, r2, col) => { const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c), d = C.clone().sub(A), L = d.length();
    const m = new THREE.Matrix4().compose(A.clone().add(C).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, L, 1));
    b.geo(new THREE.CylinderGeometry(r2, r1, 1, 7), m, col, undefined, true); };
  b.geo(new THREE.SphereGeometry(1, 10, 8), M4(0, 3.1, 0.3, 1.7, 1.6, 2.6), FUR, undefined, true);          // тело
  b.geo(new THREE.SphereGeometry(1, 8, 6), M4(0, 4.3, -1.2, 1.3, 1.1, 1.3), FUR, undefined, true);         // горб
  b.geo(new THREE.SphereGeometry(1, 8, 6), M4(0, 4.0, -2.9, 1.1, 1.2, 1.1), FUR, undefined, true);         // голова
  for (const s of [-1, 1]) b.geo(new THREE.SphereGeometry(1, 6, 5), M4(s * 1.0, 4.0, -2.6, 0.25, 0.8, 0.6), FUR, undefined, true); // уши
  limb([0, 3.6, -3.7], [0, 2.4, -4.3], 0.45, 0.35, FUR); limb([0, 2.4, -4.3], [0, 1.2, -4.1], 0.35, 0.25, FUR); limb([0, 1.2, -4.1], [0, 0.7, -3.6], 0.25, 0.18, FUR); // хобот
  for (const s of [-1, 1]) { limb([s * 0.5, 3.3, -3.4], [s * 0.7, 2.2, -4.4], 0.22, 0.2, TUSK); limb([s * 0.7, 2.2, -4.4], [s * 0.6, 2.5, -5.4], 0.2, 0.12, TUSK); } // бивни
  for (const [x, z] of [[-0.8, -1.4], [0.8, -1.4], [-0.8, 1.9], [0.8, 1.9]]) limb([x, 2.4, z], [x, 0, z], 0.55, 0.5, FUR);       // ноги
  limb([0, 3.4, 2.8], [0, 2.2, 3.3], 0.15, 0.08, FUR);                                                                            // хвост
  b.geo(new THREE.SphereGeometry(0.12, 5, 4), M4(0.75, 4.3, -3.6), () => [0.05, 0.05, 0.05]); b.geo(new THREE.SphereGeometry(0.12, 5, 4), M4(-0.75, 4.3, -3.6), () => [0.05, 0.05, 0.05]);
  return b.build();
})();
const iceBlockGeo = (() => { // полупрозрачная глыба льда (точечный дизеринг по альфе текстуры)
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = 'rgba(175,230,255,0.42)'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(Math.random() * 64, Math.random() * 64, 2 + Math.random() * 10, 1.5); }
  g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3; g.strokeRect(1, 1, 62, 62);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  const b = new Builder(); b.geo(new THREE.BoxGeometry(5.5, 6.6, 9.5), M4(0, 3.1, 0), [1.1, 1.3, 1.5], undefined, true);
  const geo = b.build(); geo.userData.mat = mkMat(t); return geo;
})();
function caveMoundGeo(De) { // вход: небольшая снежная гора, в склоне — неровный тёмный проём, камни и сосульки над входом
  const b = new Builder(), at = (z) => trackY(De - z) - trackY(De);
  // гора — настоящий рельеф (CAVE_M в tunH), здесь только вход: навес, камни, сосульки
  { // тёмный проём: чёрная арка перед стеной горы (за ней — вход в тоннель)
    const rx = CAVE_RX + 0.8, ry = CAVE_RY + CAVE_OY + 1.2, zz = -5.2, yy = at(zz), P = (t) => [rx * Math.cos(t), yy + ry * Math.sin(t), zz];
    for (let i = 0; i < 16; i++) b.tri([0, yy, zz], P(Math.PI * i / 16), P(Math.PI * (i + 1) / 16), [0.015, 0.025, 0.05]);
  }
  { // каменный навес над широким тёмным проёмом, камни в снегу
    const rock = (x, y, z, r, sx, sy, sz, seed) => { const g = new THREE.DodecahedronGeometry(r, 1); const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const k = 1 + (hash(Math.round(P.getX(i) * 9) + seed, Math.round(P.getY(i) * 9) + Math.round(P.getZ(i) * 7)) - 0.5) * 0.35; P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k); }
      b.geo(g, M4(x, y + at(z), z, sx, sy, sz, 0, hash(seed, 3) * 3, 0), (p, n) => (n[1] > 0.45 ? [1.32, 1.35, 1.44] : n[1] > 0.1 ? [0.78, 0.84, 0.98] : [0.36, 0.39, 0.48]), undefined, true); };
    const R = [[-11, 14.5, 1, 6, 1.3, 0.75, 1], [-1, 15.5, 0, 6.5, 1.4, 0.7, 1.1], [9.5, 14.8, 1.5, 6, 1.35, 0.72, 1], [-19, 10, 0, 6.5, 1, 1, 1], [18.5, 9, 0.5, 6.5, 1, 1, 1],
      [-22, 2.5, 2, 6, 1.1, 0.8, 1], [22, 2, 2, 6, 1.1, 0.8, 1], [-5, 21, -4, 6, 1.4, 0.8, 1.2], [6, 21.5, -5, 6, 1.4, 0.8, 1.2], [-16, 19, -3, 5.5, 1.2, 0.8, 1], [17, 18, -3, 5.5, 1.2, 0.8, 1]];
    R.forEach(([x, y, z, r, sx, sy, sz], i) => rock(x, y, z, r, sx, sy, sz, i * 17));
    for (let i = 0; i < 26; i++) { // ледяная наледь под навесом
      const x = -13 + i, y = 10.6 + 0.8 * vnoise(x * 0.5, 1); b.geo(new THREE.SphereGeometry(1.1, 6, 4), M4(x, y + at(2), 2.2, 1, 0.7, 0.8), () => [0.95, 1.3, 1.65], undefined, true);
    }
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) // снежные сугробы у входа
      b.geo(new THREE.SphereGeometry(1, 9, 6), M4(sx * (11 + i * 4.5 + hash(i, sx) * 2), at(4 + i) - 0.6, 4 + i * 1.5, 4 + 2 * hash(i, 5), 2.6 + 1.6 * hash(i, 8), 4), () => [1.25, 1.28, 1.36], undefined, true);
  }
  for (let i = 0; i < 40; i++) { // плотная завеса сосулек по краю навеса
    const x = -13 + i * 0.66 + (hash(i, 7) - 0.5) * 0.4, l = 1.5 + 6 * Math.pow(hash(i, 3), 1.6), y = at(2) + 10.4, r = 0.18 + l * 0.05;
    const g = new THREE.ConeGeometry(r, l, 5); g.rotateX(Math.PI); b.geo(g, M4(x, y - l / 2, 2.4 + (hash(i, 9) - 0.5)), () => [1.15, 1.5, 1.85], undefined, true);
  }

  for (const [x, y, z, r] of [[-13, 2, 1, 3.2], [13.5, 3, 0, 3.6], [-6, 21, 0, 2.6], [7, 21.5, -1, 2.2], [-17, 7, -3, 2.6]]) // камни у входа
    b.geo(new THREE.DodecahedronGeometry(r, 0), M4(x, y + at(z), z, 1, 0.75, 1, hash(x, y) * 3, hash(y, x) * 3, 0), (p, n) => (n[1] > 0.6 ? [1.25, 1.28, 1.36] : [0.55, 0.58, 0.68]), undefined, true);
  return b.build();
}
const signGeo = (() => { // указатель «ICE CAVE →»: столб и доска с надписью (текстура — canvas)
  const c = document.createElement('canvas'); c.width = 256; c.height = 80; const g = c.getContext('2d');
  g.fillStyle = '#5a3420'; g.fillRect(0, 0, 256, 80); g.fillStyle = '#7a4a2c'; g.fillRect(4, 4, 248, 56);
  g.fillStyle = '#e8f6ff'; g.font = 'bold 30px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ICE CAVE \u2192', 128, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  const b = new Builder();
  b.geo(new THREE.CylinderGeometry(0.25, 0.3, 5, 6), M4(0, 2.5, 0), [1, 1, 1], [0.05, 0.05, 0.01, 0.01]);
  b.geo(new THREE.BoxGeometry(6, 1.9, 0.25), M4(0, 5, 0), [1.3, 1.3, 1.3], [1, 0.75, 0, 0.25]);
  const geo = b.build(); geo.userData.mat = mkMat(t); return geo;
})();
const FORK_SPAN = () => TDUR * V; // длина круга трассы
const BR_MAX = 62, TUBE_A = 0.2, TUBE_B = 0.8; // ветка уходит вправо на BR_MAX, тоннель — середина ветки
function forkU(s) { const L = FORK_SPAN(), m = ((s % L) + L) % L; return (m - FORK_T * L) / CAVE_LEN; } // 0..1 — внутри ветки
function branchOff(s) { const u = forkU(s); if (u <= 0 || u >= 1) return 0; const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; return BR_MAX * sm(0, 0.3, u) * (1 - sm(0.7, 1, u)); }
const laneCx = (s) => cxAt(s) + (P.inCave ? branchOff(s) : 0); // центр трассы, по которой едет игрок
function nearFork(D) { const L = FORK_SPAN(), m = ((D % L) + L) % L, f0 = FORK_T * L; return m > f0 - 260 && m < f0 + CAVE_LEN + 60; } // тут не ставим деревья у трассы и трамплины
function pipeSegGeo(D) { // сегмент строится по форме трассы (склон и изгиб), соседние сегменты стыкуются без швов
  const b = new Builder(), L = PIPE_SEG, NZ = 6, prof = [];
  for (let i = 0; i <= 18; i++) { const d = PIPE_RAD * Math.sin(Math.PI / 2 * i / 18); prof.push([PIPE_FLAT + d, PIPE_RAD - Math.sqrt(PIPE_RAD * PIPE_RAD - d * d)]); }
  const xt = PIPE_FLAT + PIPE_RAD, xo = xt + 2.6;
  prof.push([xt, PIPE_TOP], [xt + 0.35, PIPE_TOP + 0.3], [xt + 0.6, PIPE_TOP + 0.3], [xt + 0.6, PIPE_TOP], [xo, PIPE_TOP], [xo, -3]); // вертикаль, коупинг, настил, наружная стенка
  const NC = 19, col = (j, dd) => j <= NC ? (Math.floor(dd / 3) % 2 ? [1.25, 0.5, 0.12] : [1.12, 0.42, 0.1]) // j — номер точки, к которой идёт грань
    : j <= NC + 3 ? [1.75, 1.75, 1.8] : j === NC + 4 ? [1.4, 1.42, 1.5] : [0.8, 0.32, 0.08];
  const at = (z) => { const dd = D - z; return { dd, y: trackY(dd) - trackY(D), x: cxAt(dd) - cxAt(D) }; };
  for (let k = 0; k < NZ; k++) {
    const z0 = L - 2 * L * k / NZ, z1 = L - 2 * L * (k + 1) / NZ, A = at(z0), B = at(z1);
    for (const sd of [-1, 1]) for (let i = 0; i < prof.length - 1; i++) {
      const [x0, y0] = prof[i], [x1, y1] = prof[i + 1], c = col(i + 1, A.dd);
      b.quad([sd * x0 + A.x, y0 + A.y, z0], [sd * x1 + A.x, y1 + A.y, z0], [sd * x1 + B.x, y1 + B.y, z1], [sd * x0 + B.x, y0 + B.y, z1], c, null,
        i + 1 === prof.length - 1 ? [sd, 0, 0] : [-sd * (y1 - y0) / (Math.hypot(x1 - x0, y1 - y0) || 1), (x1 - x0) / (Math.hypot(x1 - x0, y1 - y0) || 1) * Math.sign(x1 - x0 || 1) + 0.01, 0]);
    }
  }
  return b.build();
}
/* бонус-ускоритель: салатовые двойные шевроны «>>», остриём по ходу движения (−z) */
/* праздничное оформление улиц: флажки на столбах вдоль трассы и арки-растяжки с баннером */
const flagGeos = [[1.6, 0.25, 0.2], [1.7, 1.45, 0.2], [0.25, 0.75, 1.8], [0.35, 1.5, 0.45]].map((fc) => {
  const b = new Builder();
  b.geo(new THREE.CylinderGeometry(0.09, 0.12, 6.5, 6), M4(0, 3.25, 0), (p) => (Math.floor(p[1] * 1.2) % 2 ? [1.6, 1.6, 1.65] : [0.3, 0.32, 0.38]));
  b.geo(new THREE.SphereGeometry(0.16, 6, 4), M4(0, 6.55, 0), () => [1.8, 1.6, 0.5]);
  for (const s of [1, -1]) { // вымпел: двусторонний, слегка изогнут «по ветру»
    const pts = [[0, 6.3, 0], [0, 4.6, 0], [0.1, 5.45, s * 0.02 + 2.2]];
    s > 0 ? b.tri(pts[0], pts[1], pts[2], fc) : b.tri(pts[0], pts[2], pts[1], fc);
  }
  return b.build();
});
const archTex = (text) => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#1a1446'; g.fillRect(0, 0, 512, 48);
  for (let x = 0; x < 512; x += 8) for (let y = 0; y < 8; y += 4) { g.fillStyle = ((x + y) / 4) % 2 ? '#ffffff' : '#111111'; g.fillRect(x, y, 4, 4); g.fillRect(x, 40 + y, 4, 4); } // шашечки по краям
  g.fillStyle = '#ffd24a'; g.font = 'italic 900 26px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 25);
  g.fillStyle = '#f2f2f6'; g.fillRect(0, 48, 512, 16);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
};
const mkArch = (txt) => {
  const b = new Builder(), W = 14;
  for (const sx of [-1, 1]) {
    b.geo(new THREE.CylinderGeometry(0.42, 0.5, 12, 8), M4(sx * W, 6, 0), (p) => (Math.floor(p[1] / 1.5) % 2 ? [1.6, 0.35, 0.25] : [1.5, 1.5, 1.55]), [0.05, 0.2, 0.01, 0.01]);
    b.geo(new THREE.BoxGeometry(1.4, 0.8, 1.4), M4(sx * W, 0.2, 0), () => [0.55, 0.55, 0.62], [0.05, 0.2, 0.01, 0.01]);
    b.geo(new THREE.SphereGeometry(0.6, 8, 6), M4(sx * W, 12.3, 0), () => [1.9, 1.6, 0.4], [0.05, 0.2, 0.01, 0.01]);
  }
  b.geo(new THREE.BoxGeometry(W * 2 - 0.6, 2.6, 0.3), M4(0, 10.6, 0), () => [1.25, 1.25, 1.25], [1, 0.74, 0, 0.25]);
  for (const sx of [-1, 1]) b.geo(new THREE.BoxGeometry(0.08, 1.8, 0.08), M4(sx * (W - 3), 8.4, 0, 1, 1, 1, 0, 0, sx * 0.4), () => [0.3, 0.3, 0.35], [0.05, 0.2, 0.01, 0.01]); // растяжки
  const geo = b.build(); geo.userData.mat = mkMat(archTex(txt)); return geo;
};
const archGeos = ['BASS RIDER', 'SNOW VILLAGE'].map(mkArch), finishGeo = mkArch('FINISH');
const tokenGeo = (() => { // жетон «x2»: объёмные ярко-жёлтые блоки-буквы (не монета)
  const b = new Builder(), D = 0.7, col = (p, n) => (Math.abs(n[2]) > 0.7 ? [2.3, 2.0, 0.35] : [1.5, 1.0, 0.12]);
  const box = (x0, y0, x1, y1, rz = 0) => b.geo(new THREE.BoxGeometry(x1 - x0, y1 - y0, D), M4((x0 + x1) / 2, (y0 + y1) / 2, 0, 1, 1, 1, 0, 0, rz), col, undefined, true);
  for (const r of [0.75, -0.75]) box(-2.55, 0.85 - 0.22, -0.65, 0.85 + 0.22, r);   // «x»: два бруска крест-накрест
  box(0.1, 3.0, 2.4, 3.6); box(1.8, 1.7, 2.4, 3.6); box(0.1, 1.45, 2.4, 2.05);    // «2»: верх, правый край, середина
  box(0.1, 0, 0.7, 2.05); box(0.1, 0, 2.4, 0.6);                                   // левый край, низ
  const g = b.build(); g.translate(0, -1.8, 0); return g;
})();
const boostGeo = (() => {
  const b = new Builder(), LIME = () => [1.5, 2.6, 0.45], DARK = () => [0.5, 1.0, 0.15];
  for (const z0 of [1.0, -0.9]) for (const s of [-1, 1]) {
    b.geo(new THREE.BoxGeometry(0.36, 0.3, 1.45), M4(s * 0.48, 0, z0, 1, 1, 1, 0, s * 0.85, 0), (p, n) => (n[1] > 0.5 ? LIME() : DARK()));
  }
  return b.build();
})();
const decoGeos = [F.pineA, F.pineA, WG.crystal, F.pineA]; // разделители на развилках
const HOUSES = [WG.houseRed, WG.houseBlue, WG.houseYellow, WG.houseGreen, WG.cabin, WG.houseRed, WG.houseBlue, WG.cabin];
const orbGeo = (() => {
  const b = new Builder();
  b.geo(new THREE.IcosahedronGeometry(1.0, 1), M4(0, 0, 0), (p, n) => n[1] > 0 ? [1.4, 0.55, 1.1] : [0.5, 1.3, 1.4]);
  return b.build();
})();
const postGeo = (() => {
  const b = new Builder();
  b.geo(new THREE.BoxGeometry(0.2, 3.2, 0.2), M4(0, 1.6, 0), (p) => Math.floor(p[1] * 2.5) % 2 ? ST.postA : ST.postB);
  b.tri([0, 3.2, 0], [-1.2, 2.8, 0], [0, 2.4, 0], ST.flag); b.tri([0, 3.2, 0], [0, 2.4, 0], [-1.2, 2.8, 0], ST.flag);
  return b.build();
})();
const archGeo = (() => { // арка над трассой: сильнее всего передаёт скорость, когда пролетаешь под ней
  const b = new Builder();
  for (const sx of [-14, 14]) b.geo(new THREE.BoxGeometry(1.4, 13, 1.4), M4(sx, 6.5, 0), (p) => Math.floor(p[1] * 0.7) % 2 ? ST.postA : ST.postB);
  b.geo(new THREE.BoxGeometry(29.4, 1.4, 1.4), M4(0, 13, 0), () => ST.postB);
  b.geo(new THREE.BoxGeometry(29.4, 0.5, 1.5), M4(0, 11.9, 0), () => ST.postA);
  return b.build();
})();
const mountains = new THREE.Group();
for (let i = 0; i < 0; i++) { // старые конусы-«треугольники» отключены: вместо них хребты ниже
  const r = rnd(40, 70), h = rnd(50, 105), b = new Builder();
  b.geo(new THREE.ConeGeometry(r, h, 12), M4(0, h / 2, 0, 1, 1, 1, 0, rnd(0, 3), 0),
    (p) => { const c = ST.mtn(p[1] / h); return STYLE === 'dc' ? c.map((v) => v * 1.7) : c; }, [4, 3, 0, 0]);
  const m = new THREE.Mesh(b.build(), MAT_FAR);
  m.position.set(-300 + i * 40 + rnd(-12, 12), -10, -rnd(255, 285)); m.frustumCulled = false; mountains.add(m);
}
/* горные хребты: рельеф из «гребневого» шума (ridged fBm), два слоя вдали, снежные вершины */
function ridge(x, z) {
  let a = 0, f = 0.007, amp = 1, norm = 0;
  for (let o = 0; o < 5; o++) { const n = 1 - Math.abs(2 * vnoise(x * f + o * 17.3, z * f + o * 5.1) - 1); a += n * n * amp; norm += amp; f *= 2.05; amp *= 0.5; }
  return a / norm;
}
/* дальние горы: отдельные массивные вершины (а не сплошная «пила»), скальные крутые склоны, снег на пологих местах,
   у подножия тёмный лес, дальний слой светлее и голубее — воздушная дымка */
const smooth01 = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
[{ z: -430, h: 270, hz: 170, haze: 0.4, seed: 3 }, { z: -340, h: 180, hz: 140, haze: 0.12, seed: 11 }].forEach((L) => {
  const peaks = []; for (let x = -800; x < 800;) { const r = hash(x * 0.013 + L.seed, L.seed); peaks.push({ x, h: (0.55 + 0.45 * r) * L.h, w: 260 + 180 * hash(L.seed, x * 0.017) }); x += 140 + 120 * hash(x * 0.021, L.seed + 1); }
  const crest = (x) => { let mx = 0, sum = 0; for (const p of peaks) { const q = Math.abs(x - p.x) / p.w; if (q < 1) { const b = p.h * (0.5 + 0.5 * Math.cos(Math.PI * q)); mx = Math.max(mx, b); sum += b; } } return mx * 0.75 + Math.min(sum, mx * 1.6) * 0.25; }; // округлые массивы, а не пики-иглы
  const g = new THREE.PlaneGeometry(1600, L.hz, 260, 34); g.rotateX(-Math.PI / 2);
  const P = g.attributes.position, uvA = g.attributes.uv, C = new Float32Array(P.count * 3), Z = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), lz = P.getZ(i), t = clamp((lz + L.hz / 2) / L.hz, 0, 1); // 0 дальний край, 1 ближний
    const env = Math.pow(clamp((1 - t) / 0.75, 0, 1), 1.6), detail = 0.88 + 0.18 * ridge(x * 1.2, lz * 1.2 + L.seed * 50);
    P.setY(i, crest(x + (vnoise(lz * 0.02, L.seed) - 0.5) * 40) * env * detail);
    uvA.setXY(i, x / 70, lz / 70);
  }
  g.computeVertexNormals();
  const N = g.attributes.normal, haze = [0.78, 0.87, 1.0];
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i), hy = y / L.h, ny = N.getY(i), n = vnoise(P.getX(i) * 0.04, P.getZ(i) * 0.04);
    const snow = clamp(Math.max(smooth01(0.3, 0.55, ny + 0.15 * n) * smooth01(0.08, 0.22, hy) + smooth01(0.45, 0.7, hy) * 0.7, 1 - smooth01(0.12, 0.3, hy)), 0, 1); // нижняя треть — сплошной снег: без тёмной полосы вдоль подножия // снег везде, где не слишком круто; выше — почти сплошной
    const forest = (1 - smooth01(0.02, 0.09, hy)) * 0.35; // лёгкая дымка у подножия, без тёмной полосы
    let c = [0, 1, 2].map((j) => [0.62, 0.66, 0.76][j] * (0.85 + 0.3 * n) * (1 - snow) + [1.08, 1.1, 1.16][j] * snow);
    c = c.map((v, j) => v * (1 - forest) + [0.6, 0.68, 0.72][j] * forest);
    c = c.map((v, j) => v * (1 - L.haze) + haze[j] * L.haze * 1.05);
    C[i * 3] = c[0]; C[i * 3 + 1] = c[1]; C[i * 3 + 2] = c[2]; Z[i * 4] = snow; Z[i * 4 + 1] = 1 - snow;
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('zw', new THREE.Float32BufferAttribute(Z, 4));
  const m = new THREE.Mesh(g, matMtn); m.position.set(0, -30, L.z); m.frustumCulled = false; mountains.add(m);
});
world.add(mountains);

/* ───────────── трек: данные анализа → профиль холмов ───────────── */
const G = 36, PROF_H = 110, LAT_A = 120; // скорость, гравитация, размах высот и виражей
let STEP = 0.1, DUR = 120, PROF = [], LAT = [], ENV = [], ONS = [], ORB = [], dataReady = false;
const TDUR = 250, NT = 2500, TSTEP = TDUR / NT; // рельеф — кольцо фиксированной длины для любого трека: смена трека без шва
let XB = null; // плавный переход рельефа к профилю следующего трека: {B, LB, t0, T}
function buildTerrain(env, shiftSamples) { // громкость трека → профиль холмов и виражей (кольцо NT отсчётов), сдвинутый на shiftSamples
  const N0 = env.length, ET = new Float32Array(NT);
  for (let i = 0; i < NT; i++) { const f = i * N0 / NT, k = Math.floor(f), u = f - k; ET[i] = env[k % N0] * (1 - u) + env[(k + 1) % N0] * u; }
  const N = NT, sm = (a, w) => { const o = new Float32Array(N); for (let i = 0; i < N; i++) { let s = 0; for (let k = -w; k <= w; k++) s += a[(i + k + N) % N]; o[i] = s / (2 * w + 1); } return o; };
  const e = sm(sm(ET, 7), 7);
  let mn = Infinity, mx = -Infinity; for (const v of e) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
  const prof = Array.from(e, (v) => -((v - mn) / (mx - mn) - 0.5) * PROF_H); // громко = вниз по склону, тихо = в гору
  const e1 = sm(sm(ET, 20), 20), e2 = sm(sm(ET, 60), 60), raw = Array.from(e1, (v, i) => v - e2[i]);
  let lm = 0; for (const v of raw) lm = Math.max(lm, Math.abs(v)); lm = lm || 1;
  const lat = raw.map((v, i) => LAT_A * (0.7 * Math.sin(2 * Math.PI * 11 * i / N) + 0.35 * Math.sin(2 * Math.PI * 27 * i / N + 1) + 0.9 * v / lm));
  const rot = (a) => a.map((_, i) => a[((i - shiftSamples) % N + N) % N]);
  return { prof: shiftSamples ? rot(prof) : prof, lat: shiftSamples ? rot(lat) : lat };
}
function useData(d, blendAtS) { // blendAtS: переход рельефа к новому треку начинается на этой дистанции (иначе рельеф меняется сразу)
  STEP = d.step; DUR = d.dur; ENV = d.env; ONS = d.onsets;
  const sh = blendAtS === undefined ? 0 : Math.round((dist / V) / TSTEP), t = buildTerrain(d.env, sh);
  if (blendAtS === undefined) { PROF = t.prof; LAT = t.lat; XB = null; } else XB = { B: t.prof, LB: t.lat, t0: blendAtS / V, T: 8 };
  const st = ONS.map(o => o[1]).sort((a, b) => a - b), thr = st[Math.floor(st.length * 0.35)] || 0;
  let x = 0, lastT = -9; ORB = [];
  for (const [t, s] of ONS) {
    if (s < thr || t - lastT < 0.24) continue;
    const reach = Math.min(6, 13 * (t - lastT) * 0.8);
    x = clamp(x * 0.96 + (hash(t * 7.7, 3.3) * 2 - 1) * reach, -9, 9); ORB.push({ t, x }); lastT = t;
  }
  dataReady = true;
}
function cat(A, t, step = STEP) { // кубическая интерполяция Catmull-Rom по кольцу
  const N = A.length, f = ((t / step) % N + N) % N, i = Math.floor(f), u = f - i;
  const p0 = A[(i - 1 + N) % N], p1 = A[i], p2 = A[(i + 1) % N], p3 = A[(i + 2) % N];
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
}
function terr(A, B, t) { // рельеф в момент t: прежний профиль, а за точкой перехода плавно новый
  if (!XB) return cat(A, t, TSTEP);
  const w = Math.min(1, Math.max(0, (t - XB.t0) / XB.T));
  if (w <= 0) return cat(A, t, TSTEP);
  const b = cat(B, t, TSTEP); if (w >= 1) return b;
  const k = w * w * (3 - 2 * w); return cat(A, t, TSTEP) * (1 - k) + b * k;
}
const trackY = (s) => { const t = s / V, u = Math.min(1, Math.max(0, t / 8)); return terr(PROF, XB && XB.B, t) * u * u * (3 - 2 * u) - DROP * t; }, // первые 8 с — спокойный старт
 cxAt = (s) => terr(LAT, XB && XB.LB, s / V); // высота и боковой сдвиг трассы
const slopeAt = (s) => (trackY(s + 0.6) - trackY(s - 0.6)) / 1.2;
const envAt = (t) => { const N = ENV.length, f = ((t / STEP) % N + N) % N, i = Math.floor(f); return ENV[i] + (ENV[(i + 1) % N] - ENV[i]) * (f - i); };
const HOUSE_R = [[0.36, 0.42], [0.74, 0.99]]; // доли трека: хутор в лесу и улица в деревне
function houseK(s) { // 0..1: насколько здесь «деревня» (ровная полка под дома вдоль трассы)
  const f = ((((s / V) % TDUR) + TDUR) % TDUR) / TDUR; let k = 0;
  for (const [a, b] of HOUSE_R) k = Math.max(k, clamp((f - a) / 0.01, 0, 1) * clamp((b - f) / 0.01, 0, 1));
  return k;
}
const gK = () => Math.max(1, spd / SPD_START); // на большой скорости «тяжелее»: подскоки на буграх не превращаются в бесконечный полёт
function pipeK(s) { const f = ((((s / V) % TDUR) + TDUR) % TDUR) / TDUR; let k = 0; for (const [a, b] of PIPE_R) k = Math.max(k, clamp((f - a) / 0.012, 0, 1) * clamp((b - f) / 0.012, 0, 1)); return k; }
function pipeH(ax) { if (ax <= PIPE_FLAT) return 0; const d = Math.min(ax - PIPE_FLAT, PIPE_RAD); return PIPE_RAD - Math.sqrt(Math.max(0, PIPE_RAD * PIPE_RAD - d * d)); } // четверть круга: дно → вертикальная стенка
function pipeSlope(ax) { if (ax <= PIPE_FLAT) return 0; const d = Math.min(ax - PIPE_FLAT, PIPE_RAD - 0.05); return Math.min(8, d / Math.sqrt(PIPE_RAD * PIPE_RAD - d * d)); }
function nearJump(D, m) { const f = ((((D / V) % TDUR) + TDUR) % TDUR) / TDUR; return JUMP_FORKS.some((ft) => { const d = Math.abs(f - ft); return Math.min(d, 1 - d) * TDUR * V < m; }); }
function tunH(x, d) { // большая гора вокруг тоннеля: крутая стена на портале и пологий спад к обычному склону
  let h = 0, ax = Math.abs(x);
  for (const m of TUN_M) {
    if (x * m.sd <= 0) continue;
    const w = (d - m.D) * m.dir; if (w <= 0 || w > 340) continue;
    const q = Math.min(w / 60, 1), face = 1 - (1 - q) * (1 - q), fall = 1 - clamp((w - 150) / 190, 0, 1), s2 = fall * fall * (3 - 2 * fall);
    const u = clamp((ax - (TUN_X - 28)) / 22, 0, 1), lat = u * u * (3 - 2 * u);
    h += (44 + (vnoise(x * 0.07, d * 0.07) - 0.5) * 8) * face * s2 * lat;
  }
  for (const m of CAVE_M) { // вход в пещеру: такая же гора, как у тоннеля поезда, но по всей ширине ветки; в ней вход-проём
    const w = d - m.D; if (w <= 0 || w > 420) continue;
    const q = Math.min(Math.max(w - 6, 0) / 14, 1), face = 1 - (1 - q) * (1 - q), fall = 1 - clamp((w - 190) / 230, 0, 1), s2 = fall * fall * (3 - 2 * fall); // крутая стена горы начинается в 6 м за входом: проём-арка стоит у её подножия
    const nr = clamp((x - 14) / 10, 0, 1), near = nr * nr * (3 - 2 * nr); // не лезет на основную трассу
    h += (50 + (vnoise(x * 0.07, d * 0.07) - 0.5) * 8) * face * s2 * near;
  }
  return h;
}
const BR_H = 13, BR_HALF = 50, BR_CARS = 4; // высота полотна над трассой, полудлина эстакады (террейн кончается на ±65)
function bridgeH(x, d) { // у моста: по бокам от трассы ущелье (опорам есть куда уходить), за краями эстакады — горы с порталами
  let h = 0; const ax = Math.abs(x);
  for (const m of BRIDGE_M) {
    const dd = Math.abs(d - m.D); if (dd > 80) continue;
    const sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
    const gul = (1 - sm((dd - 12) / 20)) * sm((ax - 14) / 10) * (1 - sm((ax - (BR_HALF - 6)) / 6)); // ущелье между трассой и порталами
    const mt = (1 - sm((dd - 20) / 40)) * sm((ax - (BR_HALF + 3)) / 3); // гора за порталом
    h += -9 * gul + (BR_H + 24) * mt;
  }
  return h;
}
function sideH(x, d) { return sideH0(x, d) + tunH(x, d) + bridgeH(x, d); }
function sideH0(x, d) {
  const sh = 16 * houseK(d), ax = Math.abs(x), side = clamp((ax - 12 - sh) / 8, 0, 1);
  let h = Math.max(0, ax - 12 - sh) * 0.5 + (vnoise(x * 0.12, d * 0.12) - 0.5) * 6 * side + (vnoise(x * 0.5, d * 0.5) - 0.5) * 0.6 * side;
  const bo = branchOff(d); if (bo > 0.3) { const c = 1 - clamp((Math.abs(x - bo) - 11) / 7, 0, 1); h *= 1 - c * c * (3 - 2 * c); } // по ветке склон прорезан до уровня трассы
  return h;
}

/* ───────────── земля: чанки ───────────── */
/* зоны спуска: горы → джунгли → пляж → лава, с плавными переходами по ходу трека */
const ZONES = [
  { name: 'SUMMIT', hor: [0.8, 0.91, 1.0], mid: [0.42, 0.66, 0.98], zen: [0.12, 0.32, 0.85], tint: [1.02, 1.02, 1.06], side: [0.95, 0.97, 1.05], mtn: [0.95, 1.0, 1.12], lava: 0 },
  { name: 'PINE FOREST', hor: [0.68, 0.86, 1.0], mid: [0.35, 0.62, 0.97], zen: [0.1, 0.36, 0.92], tint: [1.0, 1.0, 1.03], side: [0.88, 0.92, 1.0], mtn: [0.85, 0.92, 1.1], lava: 0 },
  { name: 'ICE CANYON', hor: [0.74, 0.94, 1.0], mid: [0.4, 0.76, 0.96], zen: [0.14, 0.44, 0.86], tint: [0.9, 0.98, 1.08], side: [0.75, 0.9, 1.12], mtn: [0.75, 0.92, 1.15], lava: 0 },
  { name: 'SNOW VILLAGE', hor: [1.0, 0.72, 0.5], mid: [0.85, 0.5, 0.62], zen: [0.25, 0.2, 0.55], tint: [1.05, 0.96, 0.96], side: [1.0, 0.86, 0.92], mtn: [1.05, 0.8, 0.86], lava: 0 },
];
const ZB = [0, 0.18, 0.45, 0.72, 1], ZW = 0.04;
const zmix = (a, b, k) => { const m = (p, q) => p.map((v, i) => v + (q[i] - v) * k); return { hor: m(a.hor, b.hor), mid: m(a.mid, b.mid), zen: m(a.zen, b.zen), tint: m(a.tint, b.tint), side: m(a.side, b.side), mtn: m(a.mtn, b.mtn), lava: a.lava + (b.lava - a.lava) * k }; };
function zoneAt(s) {
  if (STYLE !== 'dc') return { ...ZONES[0], idx: 0, w: [1, 0, 0, 0] };
  const f = ((((s / V) % TDUR) + TDUR) % TDUR) / TDUR;
  let i = 0; while (i < 3 && f >= ZB[i + 1]) i++;
  const dn = ZB[i + 1] - f, dp = f - ZB[i];
  if (dn < ZW) { const k = 0.5 * (1 - dn / ZW), o = zmix(ZONES[i], ZONES[(i + 1) % 4], k); o.w = [0, 0, 0, 0]; o.w[i] = 1 - k; o.w[(i + 1) % 4] = k; o.idx = dn < ZW * 0.5 ? (i + 1) % 4 : i; return o; }
  if (dp < ZW && !(i === 0 && s / V < TDUR)) { const k = 0.5 * (1 - dp / ZW), o = zmix(ZONES[i], ZONES[(i + 3) % 4], k); o.w = [0, 0, 0, 0]; o.w[i] = 1 - k; o.w[(i + 3) % 4] = k; o.idx = dp < ZW * 0.5 ? (i + 3) % 4 : i; return o; }
  const w = [0, 0, 0, 0]; w[i] = 1;
  return { ...ZONES[i], idx: i, w };
}
function terrainColor(x, d, h) {
  const z = zoneAt(d), n = vnoise(x * 0.25, d * 0.25), n2 = vnoise(x * 0.12 + 9, d * 0.07), side = clamp((Math.abs(x) - 12) / 10, 0, 1);
  const k = 0.92 + n * 0.14;
  let c = [0, 1, 2].map((j) => (z.tint[j] * (1 - side) + z.side[j] * side) * k);
  return c;
}
function terrainColorOld(x, d, h) {
  const n = vnoise(x * 0.25, d * 0.25), ax = Math.abs(x), side = clamp((ax - 12) / 10, 0, 1);
  const k = 0.93 + n * 0.1 - side * 0.08;
  return [k * (1 - side * 0.08), k, Math.min(1.1, k + 0.06 + side * 0.04)];
}
const CH_W = 130, CH_L = 24, CH_N = 17, chunks = [];
for (let i = 0; i < CH_N; i++) {
  const g = new THREE.PlaneGeometry(CH_W, CH_L, ST.ps1 ? 20 : 64, ST.ps1 ? 8 : 16); g.rotateX(-Math.PI / 2);
  { const pa = g.attributes.position; for (let j = 0; j < pa.count; j++) { const u = pa.getX(j) / (CH_W / 2); pa.setX(j, Math.sign(u) * Math.pow(Math.abs(u), 1.8) * CH_W / 2); } } // вершины гуще у трассы
  const ng = ST.ps1 ? g.toNonIndexed() : g; // PS1: крупные плоские полигоны; иначе гладкая индексная сетка
  ng.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ng.attributes.position.count * 3), 3));
  ng.setAttribute('zw', new THREE.BufferAttribute(new Float32Array(ng.attributes.position.count * 4), 4)); // веса текстур зон
  const mesh = new THREE.Mesh(ng, matGround); mesh.frustumCulled = false;
  chunks.push({ mesh, D: 0, base: ng.attributes.position.array.slice() }); world.add(mesh);
}
function fillChunk(ch, D) {
  ch.D = D;
  const pos = ch.mesh.geometry.attributes.position, col = ch.mesh.geometry.attributes.color, uvA = ch.mesh.geometry.attributes.uv, zwA = ch.mesh.geometry.attributes.zw;
  for (let i = 0; i < pos.count; i++) {
    const x = ch.base[i * 3], lz = ch.base[i * 3 + 2], dd = D - lz;
    const h = trackY(dd) + sideH(x, dd);
    pos.setXYZ(i, x + cxAt(dd), h, lz); uvA.setXY(i, x / (ST.ps1 ? 4 : 7), dd / (ST.ps1 ? 4 : 7)); zwA.setXYZW(i, 1, 0, 0, 0); // зимний трек: везде снег
    const c = terrainColor(x, dd, h); col.setXYZ(i, c[0], c[1], c[2]);
  }
  ch.mesh.geometry.computeVertexNormals();
  pos.needsUpdate = true; col.needsUpdate = true; uvA.needsUpdate = true; zwA.needsUpdate = true;
}

/* ───────────── игрок ───────────── */
/* линии скорости вокруг камеры */
const NS = 140, sbase = Array.from({ length: NS }, () => [rnd(-26, 26), rnd(-3.5, 11), rnd(-150, 12)]);
const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 6), 3));
const streaks = new THREE.LineSegments(sgeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }));
streaks.frustumCulled = false; scene.add(streaks);
/* снегопад: хлопья летят навстречу, медленно падают и покачиваются */
const NF = 600, fbase = Array.from({ length: NF }, () => [rnd(-45, 45), rnd(-6, 32), rnd(-170, 12), rnd(0, 6)]);
const fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NF * 3), 3));
const flakes = new THREE.Points(fgeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.13, sizeAttenuation: true }));
flakes.frustumCulled = false; scene.add(flakes);
const rider = new THREE.Group();
const scarf = (() => {
  const b = new Builder(); b.geo(new THREE.BoxGeometry(0.16, 0.12, 1.1), M4(0, 0, 0.55), () => [0.95, 0.95, 1.0]);
  const m = new THREE.Mesh(b.build(), MAT); m.position.set(0, 2.0, 0.3); return m;
})();
/* райдер: нормальные пропорции, сглаженные формы (в PS1-режиме — угловатые) */
const rc = ST.rider, sd = ST.ps1 ? 0 : 2, capSeg = ST.ps1 ? 5 : 10;
/* тело сноубордиста: боком к борту, корпус довёрнут по ходу, колени согнуты, руки для баланса */
/* персонаж: скелет и анимация — rider.js, модель и текстуры — art.js; расцветка: ?rider=red|teal|orange */
/* выбор персонажа: готовые из LOOKS + свой (конструктор на стенде character.html); выбор запоминается в браузере */
const CUSTOM_KEY = 'jungleRacer.customRider', PICK_KEY = 'jungleRacer.rider';
const loadCustom = () => { try { return JSON.parse(localStorage.getItem(CUSTOM_KEY)); } catch (e) { return null; } };
const riderKeys = () => [...Object.keys(LOOKS), ...(loadCustom() ? ['custom'] : [])];
const lookFor = (k) => (k === 'custom' ? loadCustom() : LOOKS[k]) || LOOKS.red;
let riderKey = (() => { const q = new URLSearchParams(location.search).get('rider'); let k = q; if (!k) { try { k = localStorage.getItem(PICK_KEY); } catch (e) { /* нет хранилища */ } }
  return riderKeys().includes(k) ? k : 'red'; })();
let RIDER = createRider(mkMat, lookFor(riderKey));
function setRider(k) {
  riderKey = k; try { localStorage.setItem(PICK_KEY, k); } catch (e) { /* нет хранилища */ }
  rider.remove(RIDER.group); RIDER.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { o.material.uniforms?.uTex?.value?.dispose(); o.material.dispose(); } });
  RIDER = createRider(mkMat, lookFor(k)); rider.add(RIDER.group);
}
rider.add(RIDER.group, scarf); scarf.visible = false;
/* круглая тень под персонажем (как в играх 90-х): в воздухе меньше и бледнее — видно высоту прыжка */
const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0x0a1030, transparent: true, opacity: 0.4, depthWrite: false }));
shadow.renderOrder = 1; shadow.rotation.order = 'YXZ'; scene.add(shadow);
rider.scale.setScalar(1.3); rider.rotation.order = 'YXZ'; scene.add(rider);
/* вертолёт на старте: из него выпрыгивает персонаж, потом он улетает */
let heliT = 99, heliY0 = 0;
const heli = new THREE.Group(), rotor = new THREE.Group();
{
  const H = makeHeli(), mh = mkMat(H.tex);
  heli.add(new THREE.Mesh(H.body, mh)); rotor.add(new THREE.Mesh(H.rotor, mh)); heli.add(rotor);
}
heli.rotation.order = 'YXZ';
heli.scale.setScalar(1.2); heli.visible = false; scene.add(heli);
/* вертолёт «сопровождает»: время от времени пролетает впереди поперёк трассы, пару секунд виден и уходит */
let aurLap = -1, aurOn = true, aurForce = false;
let flyT = -1, flyNext = 22, flyDir = 1, flyZ = -150;
function updateHeli(dt) {
  heliT += dt; rotor.rotation.y = clock * 23;
  if (heliT < 5) { // старт: персонаж выпрыгивает, вертолёт уходит
    heli.visible = true; heli.scale.setScalar(1.2);
    heli.position.set(-2.5 - 3 * heliT, heliY0 - DROP * heliT + 5 + 5 * heliT, -2 + 3.5 * heliT * heliT);
    heli.rotation.set(-Math.min(0.3, heliT * 0.15), 2.62, Math.min(0.3, heliT * 0.12)); return;
  }
  if (state === 'play' && caveK < 0.1) { flyNext -= dt; if (flyNext <= 0 && flyT < 0) { flyT = 0; flyDir = Math.random() < 0.5 ? 1 : -1; flyZ = rnd(-140, -95); flyNext = rnd(18, 32); } }
  if (flyT < 0) { heli.visible = false; return; }
  flyT += dt; const k = flyT / 6;
  if (k >= 1) { flyT = -1; heli.visible = false; return; }
  heli.visible = true; heli.scale.setScalar(1.8); // по дуге: вылетает сбоку, проходит над трассой впереди, уходит в другую сторону
  heli.position.set(flyDir * (-110 + 220 * k), camY + 20 + Math.sin(k * Math.PI) * 5, flyZ + Math.sin(k * Math.PI) * 25);
  heli.rotation.set(-0.25, -flyDir * Math.PI / 2 + Math.cos(k * Math.PI) * 0.35 * flyDir, -flyDir * 0.2);
}
scarf.position.set(0.05, 2.85, 0.15); scarf.rotation.x = 0.32; // шарф падает назад по ветру

const NP = 90, ppos = new Float32Array(NP * 3), pvel = new Float32Array(NP * 3), plife = new Float32Array(NP);
for (let i = 0; i < NP; i++) ppos[i * 3 + 1] = -1e4;
const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
const points = new THREE.Points(pgeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.5, sizeAttenuation: false }));
points.frustumCulled = false; scene.add(points);
let pIdx = 0;
function emit(x, y, vx, vy, vz, life) {
  const i = pIdx++ % NP; ppos[i * 3] = x; ppos[i * 3 + 1] = y; ppos[i * 3 + 2] = 0.8;
  pvel[i * 3] = vx; pvel[i * 3 + 1] = vy; pvel[i * 3 + 2] = vz; plife[i] = life;
}

/* ───────────── состояние ───────────── */
const TRACKS = [{ name: 'Euphoria', mp3: 'audio/euphoria.mp3', json: 'audio/euphoria.json' }, { name: 'Parallax', mp3: 'audio/parallax.mp3', json: 'audio/parallax.json' }]; // два трека на выбор
const TRACK_KEY = 'jungleRacer.track';
let trackI = (() => { let k = 0; try { k = parseInt(localStorage.getItem(TRACK_KEY), 10); } catch (e) { /* нет хранилища */ } const q = parseInt(new URLSearchParams(location.search).get('track'), 10); return clamp(isFinite(q) ? q : isFinite(k) ? k : 0, 0, TRACKS.length - 1); })();
let audio = new Audio(TRACKS[trackI].mp3); audio.loop = false; audio.preload = 'auto';
let muted = false;
const input = { up: false, down: false, left: false, right: false, grab: false, touchSteer: 0, touchGrab: false, tUp: false, tDown: false };
const P = { x: 0, y: 0, vx: 0, vy: 0, vyG: 0, air: false, spin: 0, spinV: 0, spinVis: 0, flip: 0, flipV: 0, flipVis: 0, grab: 0, grabT: 0 };
const Mu = { beat: 0, norm: 0 };
const MULT_STEP = 5000, MULT_MAX = 10; let meter = 0, meterIdle = 0, mult = 1, nextToken = 900; // множитель: шкала растёт от трюков, x2 на 5000, x3 на 10000…
let spd = SPD_START, boostK = 0, nextBoost = 600, nextPipe = 0, nextFlag = 0, nextGate = 0, flagI = 0, state = 'menu', tAbs = 0, dist = 0, score = 0, orbs = 0, shake = 0, clock = 0, grabHeld = false;
let fin = { D: null, obj: null, crossed: false, t: 0 }, MODE = (() => { try { return localStorage.getItem('bassRider.mode') === 'track' ? 'track' : 'free'; } catch (e) { return 'free'; } })();
let beatIdx = 0, beatLoop = 0, orbPtr = 0, orbLoop = 0, nextDeco = 5, nextPost = Infinity, nextArch = Infinity, nextRamp = 700, forkLoop = 0, caveK = 0, camY = 4, lookY = 0;
const forks = [], jumpLoop = [0, 0, 0];
const LIFT_X = -30; let nextLift = 40, lastLift = null, nextHouse = 20, lastChapel = -1e9;
const RZ = []; // зоны трамплинов: там не ставим деревья и дома
const inRamp = (x, D, r) => RZ.some((z) => Math.abs(D - z.D) < z.hl + r && Math.abs(x - z.x) < z.hw + r);
const liftZone = (D) => zoneAt(D).idx === 3;
const obs = [];
const hud = { score: document.getElementById('score'), speed: document.getElementById('speed'), trick: document.getElementById('trick') };
function addTrick(pts) { // очки трюка: в счёт с множителем, в шкалу — без; шкала поднимает множитель
  score += pts * mult; meter = Math.min(MULT_STEP * MULT_MAX, meter + pts); meterIdle = 0; refreshMult(); return pts * mult;
}
function refreshMult() { const m = Math.min(MULT_MAX, 1 + Math.floor(meter / MULT_STEP)); if (m > mult && state === 'play') popText('x' + m + ' MULTIPLIER!'); mult = m; }
function updateMeter(dt) { // без трюков шкала через 2.5 с начинает убывать — множитель падает по ступеням
  meterIdle += dt; if (meterIdle > 2.5) meter = Math.max(0, meter - 1400 * dt);
  mult = Math.min(mult, 1 + Math.floor(meter / MULT_STEP)); if (mult < 1) mult = 1;
  hudMx.textContent = 'x' + mult; hudMx.className = 'm' + Math.min(5, mult);
  hudFill.style.width = (mult >= MULT_MAX ? 100 : ((meter % MULT_STEP) / MULT_STEP) * 100) + '%';
}
const hudMx = document.getElementById('mx'), hudFill = document.getElementById('mfill');
function popText(txt) { hud.trick.textContent = txt; hud.trick.classList.remove('pop'); void hud.trick.offsetWidth; hud.trick.classList.add('pop'); }

function addObj(type, geo, x, D, y, sc = 1, ry = 0) {
  const m = new THREE.Mesh(geo, geo.userData.mat || MAT); m.position.set(x, y, 0); m.scale.setScalar(sc); m.rotation.y = ry; world.add(m);
  obs.push({ type, mesh: m, D, x, y, got: false, sc });
}
function spawnFork(D0) { // развилка: справа — вход в ледяную пещеру, слева — обычная трасса
  forks.push({ D0, D1: D0 + CAVE_LEN, decided: false, cave: false, hinted: false, segNext: D0 + TUBE_A * CAVE_LEN });
  const De = D0 + TUBE_A * CAVE_LEN, face = (De2) => -Math.atan((cxAt(De2 + 8) + branchOff(De2 + 8) - cxAt(De2 - 8) - branchOff(De2 - 8)) / 16);
  addObj('deco', caveMoundGeo(De), branchOff(De), De, trackY(De), 1, face(De));
  CAVE_M.push({ D: De });
  RZ.push({ D: De + 200, x: branchOff(De) + 40, hw: 110, hl: 215 }); // на горе деревья не ставим
  for (let i = obs.length - 1; i >= 0; i--) { const o = obs[i]; if (o.type === 'deco' && o.x > 10 && o.D > De + 1 && o.D < De + 430) { world.remove(o.mesh); obs.splice(i, 1); } } // деревья, уже стоящие на месте горы
  for (const ch of chunks) fillChunk(ch, ch.D);
  for (let d = De - 170; d < De - 12; d += 19) for (const sd of [-1, 1]) // ущелье, которое ведёт к пещере
    addObj('deco', WG.iceCliff, branchOff(d) + sd * rnd(17.5, 20), d, trackY(d) - 1, rnd(1.0, 1.3), face(d) + rnd(-0.2, 0.2));
  { const Dm = D0 + 0.55 * CAVE_LEN, a = 0.3, bo = branchOff(Dm), [mx, my] = caveProf(a, Dm); // единственный мамонт — пасхалка
    for (const g of [mammothGeo, iceBlockGeo]) { addObj('deco', g, bo + mx * 0.9, Dm, trackY(Dm) + Math.max(0, my * 0.9 - 1), 1.15, 0); obs[obs.length - 1].mesh.rotation.z = 0.25; } }
  addObj('deco', signGeo, 10.5, D0 - 330, trackY(D0 - 330) + sideH(10.5, D0 - 330), 1.7, -0.25);
  for (let d = D0 - 170; d <= D0 - 20; d += 22) addObj('deco', F.rock, rnd(-0.6, 0.6), d, trackY(d) - 0.3, rnd(0.85, 1.05), rnd(0, 6)); // линия камней делит трассу
}
function updateForks(dt) {
  let target = 0;
  for (let i = forks.length - 1; i >= 0; i--) {
    const f = forks[i];
    if (!f.hinted && dist > f.D0 - 520) { f.hinted = true; if (state === 'play') popText('ICE CAVE \u2192'); }
    if (!f.decided && dist > f.D0) { // выбор в точке развилки: правая половина трассы — ветка в пещеру
      f.decided = true; f.cave = P.x > 0 && state === 'play'; P.inCave = f.cave; if (f.cave) popText('ICE CAVE');
    }
    if (f.cave && dist > f.D1) { P.inCave = false; f.cave = false; } // ветка снова слилась с основной трассой
    if (f.cave && dist > f.D0 + TUBE_A * CAVE_LEN - 15 && dist < f.D0 + TUBE_B * CAVE_LEN + 25) target = 1;
    if (dist > f.D1 + 600) forks.splice(i, 1);
    for (let j = CAVE_M.length - 1; j >= 0; j--) if (dist > CAVE_M[j].D + 800) CAVE_M.splice(j, 1);
  }
  caveK += (target - caveK) * Math.min(1, dt * 2);
}
function orientRamp(m, D) { // трамплин лежит вдоль направления трассы в этой точке и наклонён по склону
  m.rotation.order = 'YXZ'; m.rotation.y = -Math.atan((cxAt(D + 8) - cxAt(D - 8)) / 16); m.rotation.x = Math.atan(slopeAt(D));
}
function spawnJumpFork(D0) { // развилка: слева обычная трасса, справа огромный трамплин → полёт и приземление на трассу
  addObj('ramp', rampGeo, 7, D0, trackY(D0), 2.2);
  const o = obs[obs.length - 1]; orientRamp(o.mesh, D0); o.kick = 36; o.wsc = 1.3; o.mesh.scale.set(1.3, 2.2, 2.2); // уже, но такой же высокий и длинный
  RZ.push({ D: D0, x: 7, hw: 4.5 * 1.3, hl: RL * 2.2 });
  addObj('deco', decoGeos[zoneAt(D0).idx], -3.6, D0 + 4, trackY(D0) - 0.2, 1.0, rnd(0, 6)); // разделитель слева от трамплина
}
/* ───────────── поезд вдали: скоростной состав по склону сбоку и тоннель ───────────── */
const MAT_TRN = mkMat(texGen); MAT_TRN.side = THREE.DoubleSide; // двусторонний: иначе грани с обратной намоткой дают дыры
const trainGeos = { head: trainCarGeo(1), mid: trainCarGeo(0), tail: trainCarGeo(-1) };
const portalGeo = (() => { // портал тоннеля в склоне: бетонная рама, чёрный проём, снежный холм над ним
  const b = new Builder(), cc = () => [0.62, 0.62, 0.66], bx = (x, y, z, w, h, l, c) => b.geo(new THREE.BoxGeometry(1, 1, 1), M4(x, y, z, w, h, l), c, bandUV(3, 1));
  bx(-3.2, 2.8, 0, 1.4, 5.6, 2.2, cc); bx(3.2, 2.8, 0, 1.4, 5.6, 2.2, cc); bx(0, 5.9, 0, 8.2, 1.4, 2.2, cc);
  bx(0, 2.7, -3, 5, 5.4, 6, () => [0.02, 0.02, 0.03]);
  const g = b.build(); g.userData.mat = matProp; return g;
})();
let train = null, nextTrainD = 1400;
const zKey = s => Math.floor(s / V / TDUR) * 10 + zoneAt(s).idx; // номер «локации» (круг × зона)
let zPlan = { key: -1, train: false, bridge: false }, lastTrainSide = 1, bridgeAt = null; // план появлений в локации: сначала боковой поезд, потом (не всегда) мост
function planZone(s) { const k = zKey(s); if (zPlan.key !== k) { const r = Math.random(); zPlan = { key: k, train: r > 0.08, bridge: r > 0.45 }; } return zPlan; }
const trainSide = (D, sd) => sd * TRAIN_X;
const railY0 = (D) => trackY(D) + Math.max(sideH0(TRAIN_X - 3, D), sideH0(TRAIN_X, D), sideH0(TRAIN_X + 3, D)) + 0.4;
let railTab = null; // таблица высоты полотна, заранее сглаженная по ±70: поезд едет плавно, без тряски
function buildRailTab(Ds, Dt) {
  const D0 = Ds - 100, st = 6, n = Math.ceil((Dt + 100 - D0) / st) + 1, a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = railY0(D0 + i * st);
  for (let pass = 0; pass < 3; pass++) { const b = a.slice(); for (let i = 0; i < n; i++) { let t = 0, c = 0; for (let k = -6; k <= 6; k++) { const j = i + k; if (j >= 0 && j < n) { t += b[j]; c++; } } a[i] = t / c; } }
  return { D0, st, n, a };
}
function railY(D, sd) {
  if (!railTab) { let a = 0; for (let k = -2; k <= 2; k++) a += railY0(D + k * 14); return a / 5; }
  const f = clamp((D - railTab.D0) / railTab.st, 0, railTab.n - 1.001), i = Math.floor(f), u = f - i;
  return railTab.a[i] * (1 - u) + railTab.a[i + 1] * u;
} // полотно чуть выше самой высокой точки склона под ним
function trainFree(D0, D1) { // только вершина и ельник (в каньоне ледяные стены закрывают вид); не рядом с хутором, развилками, трамплинами
  for (let d = D0; d <= D1; d += 90) {
    const z = zoneAt(d).idx;
    if (z >= 2 || houseK(d) > 0 || nearFork(d) || nearJump(d, 500) || pipeK(d) > 0) return false;
  }
  return true;
}
function trainReset() { bridgeReset(); railTab = null; if (train) { for (const m of train.meshes) world.remove(m); train = null; } TUN_M.length = 0; CAVE_M.length = 0; nextTrainD = 1400; }
const TRAIN_T = 6.5, trainVrel = (t) => Math.min(-55 + 28 * t, 70); // поезд выезжает медленнее игрока, идёт рядом, потом разгоняется и уходит вперёд
function spawnTrain() {
  let adv = 0; for (let t = 0; t < TRAIN_T; t += 0.05) adv += (spd + trainVrel(t)) * 0.05; // сколько пройдёт поезд до второго тоннеля
  const sd = -lastTrainSide, Ds = dist + 420, Dt = Ds - 20 + adv, STEP = 12;
  railTab = buildRailTab(Ds, Dt);
  const bd = new Builder(), strips = [[0, 3.4, [0.5, 0.46, 0.46], 0], [-0.95, 0.13, [0.12, 0.12, 0.14], 0.07], [0.95, 0.13, [0.12, 0.12, 0.14], 0.07]], up = [0, 1, 0];
  const px = (d) => sd * TRAIN_X + cxAt(d) - cxAt(Ds);
  for (let d = Ds; d < Dt + 6; d += STEP) {
    const d2 = Math.min(d + STEP, Dt + 6), y1 = railY(d, sd), y2 = railY(d2, sd);
    for (const [xo, hw, c, yo] of strips) {
      const a = [px(d) + xo - hw, y1 + yo, -(d - Ds)], bb = [px(d) + xo + hw, y1 + yo, -(d - Ds)], cc = [px(d2) + xo + hw, y2 + yo, -(d2 - Ds)], dd = [px(d2) + xo - hw, y2 + yo, -(d2 - Ds)];
      bd.quad(a, bb, cc, dd, c, [0, 0, 1, 0, 1, 1, 0, 1], up);
    }
  }
  const rail = new THREE.Mesh(bd.build(), MAT); rail.frustumCulled = false; world.add(rail);
  TUN_M.push({ sd, D: Ds, dir: -1 }, { sd, D: Dt, dir: 1 }); // гора за каждым порталом
  for (let i = obs.length - 1; i >= 0; i--) { const o = obs[i]; if (o.type === 'deco' && o.x * sd > 18 && ((o.D > Ds - 340 && o.D < Ds + 10))) { world.remove(o.mesh); obs.splice(i, 1); } } // деревья, уже стоящие на месте горы
  for (const ch of chunks) fillChunk(ch, ch.D);
  const mkPortal = () => { const p = new THREE.Mesh(portalGeo, portalGeo.userData.mat); p.frustumCulled = false; p.rotation.order = 'YXZ'; world.add(p); return p; };
  const portalA = mkPortal(), portalB = mkPortal(); // A — откуда выезжает, B — куда уходит
  const cars = [];
  for (let i = 0; i < TRAIN_N; i++) { const g = i === 0 ? trainGeos.head : i === TRAIN_N - 1 ? trainGeos.tail : trainGeos.mid, m = new THREE.Mesh(g, MAT_TRN); m.frustumCulled = false; m.rotation.order = 'YXZ'; m.scale.set(TRAIN_S, TRAIN_S * 0.68, TRAIN_S); m.visible = false; world.add(m); cars.push(m); } // вагоны приземистые: сплющены по высоте
  train = { sd, head: Ds - 4, t: -1, Dt, Ds, rail, portalA, portalB, cars, meshes: [rail, portalA, portalB, ...cars] };
}
/* ───────────── мост: железная дорога на эстакаде над трассой, под ним проезжаем, по нему проносится поезд ───────────── */
let bridge = null, bridgeGeoCache = null;
function bridgeGeo(Db) { // красная эстакада поперёк трассы: бетонное полотно, фермы, красные опоры в ущелье, порталы-тоннели на концах
  const b = new Builder(), cc = () => [0.46, 0.47, 0.5], dk = () => [0.2, 0.2, 0.23], rd = () => [0.34, 0.36, 0.4], dr = () => [0.22, 0.23, 0.27], bk = () => [0.02, 0.02, 0.03];
  const bx = (x, y, z, w, h, l, c) => b.geo(new THREE.BoxGeometry(1, 1, 1), M4(x, y, z, w, h, l), c, [1, 1, 0, 0]), W = BR_HALF * 2;
  bx(0, BR_H - 0.7, 0, W, 1.4, 10, cc); bx(0, BR_H + 0.3, 0, W, 0.6, 7.6, () => [0.5, 0.46, 0.44]);
  for (const z of [-1.1, 1.1]) bx(0, BR_H + 0.75, z, W, 0.25, 0.22, dk);
  bx(0, BR_H - 2.1, 0, W, 1.6, 6.4, dr); // красная балка под полотном
  for (const sx of [-1, 1]) for (const ax of [24, 40]) { // опоры: две колонны, раскос и ригель, вниз до земли ущелья
    const px = sx * ax, ty = sideH(px, Db) - 2, top = BR_H - 2.9, h = top - ty; if (h < 1) continue;
    for (const z of [-3.2, 3.2]) bx(px, ty + h / 2, z, 2, h, 2, rd);
    bx(px, ty + h * 0.45, 0, 1.2, 1.2, 8, dr); bx(px, top + 0.5, 0, 4, 1.1, 9.4, dr);
  }
  for (const sx of [-1, 1]) { // портал: бетонная рама и чёрный проём, поезд уходит в гору
    const px = sx * BR_HALF, y0 = BR_H + 0.6;
    for (const z of [-3.8, 3.8]) bx(px, y0 + 3.4, z, 3.2, 6.8, 1.8, cc); bx(px, y0 + 7.1, 0, 3.2, 1.4, 9.6, cc);
    bx(px + sx * 4.5, (BR_H - 10) / 2, 0, 9, BR_H + 10, 7.6, cc); // каменный устой под входом в тоннель
    const tx = px + sx * 6.5, wl = () => [0.07, 0.08, 0.1]; // внутри тоннеля: пол с балластом и рельсами, стены, потолок и глухой торец
    bx(tx, BR_H + 0.3, 0, 13, 0.6, 6.4, () => [0.4, 0.37, 0.36]); for (const z of [-1.1, 1.1]) bx(tx, BR_H + 0.75, z, 13, 0.25, 0.22, () => [0.6, 0.6, 0.66]);
    bx(tx, y0 + 5.9, 0, 13, 0.3, 6.8, bk); for (const z of [-3.2, 3.2]) bx(tx, y0 + 2.9, z, 13, 5.8, 0.3, wl); bx(px + sx * 13, y0 + 2.9, 0, 0.3, 5.8, 6.6, bk);
  }
  const g = b.build(); g.userData.mat = MAT_TRN; return g;
}
function spawnBridge(Db, dirX = 1) {
  const ry = 0; // эстакада строго поперёк экрана: без поворота по изгибу трассы она выглядит кривой
  BRIDGE_M.push({ D: Db }); // ущелье и горы вокруг — до построения эстакады (опоры считаются по рельефу)
  for (let i = obs.length - 1; i >= 0; i--) { const o = obs[i]; if (o.type === 'deco' && Math.abs(o.D - Db) < 45 && Math.abs(o.x) > 12) { world.remove(o.mesh); obs.splice(i, 1); } }
  for (const ch of chunks) fillChunk(ch, ch.D);
  addObj('deco', bridgeGeo(Db), 0, Db, trackY(Db), 1, ry);
  for (let i = obs.length - 2; i >= 0; i--) { const o = obs[i]; if (o.type === 'deco' && Math.abs(o.D - Db) < 9 && Math.abs(o.x) < 22) { world.remove(o.mesh); obs.splice(i, 1); } } // ничего не торчит под пролётом
  const cars = [];
  for (let i = 0; i < BR_CARS; i++) { const g = i === 0 ? trainGeos.head : i === BR_CARS - 1 ? trainGeos.tail : trainGeos.mid, m = new THREE.Mesh(g, MAT_TRN); m.frustumCulled = false; m.rotation.y = -dirX * Math.PI / 2 + ry; m.scale.set(TRAIN_S, TRAIN_S * 0.68, TRAIN_S); world.add(m); cars.push(m); }
  for (let i = obs.length - 1; i >= 0; i--) { const o = obs[i]; if (o.type === 'ramp' && o.D > Db - 750 && o.D < Db + 150) { world.remove(o.mesh); obs.splice(i, 1); } } // других трамплинов перед мостом нет
  for (let i = RZ.length - 1; i >= 0; i--) if (RZ[i].D > Db - 750 && RZ[i].D < Db + 150) RZ.splice(i, 1);
  const Dr = Db - 120; // трамплин в центре за ~175 до моста: можно проскочить под мостом по бокам, а можно перелететь над ним
  addObj('ramp', rampGeo, 0, Dr, trackY(Dr), 2.2); const ro = obs[obs.length - 1]; orientRamp(ro.mesh, Dr); ro.kick = 62; ro.wsc = 1.3; ro.mesh.scale.set(1.3, 2.2, 2.2);
  RZ.push({ D: Dr, x: 0, hw: 4.5 * 1.3, hl: RL * 2.2 });
  for (let i = obs.length - 2; i >= 0; i--) { const o = obs[i]; if ((o.type === 'deco' || o.type === 'orb') && Math.abs(o.D - Dr) < RL * 2.2 + 6 && Math.abs(o.x) < 9) { world.remove(o.mesh); obs.splice(i, 1); } }
  bridge = { Db, Dr, cars, bonus: false, dirX, t: -1, tHit: 0, vT: 0 };
}
function bridgeReset() { if (bridge) { for (const m of bridge.cars) world.remove(m); bridge = null; } BRIDGE_M.length = 0; bridgeAt = null; zPlan = { key: -1, train: false, bridge: false }; lastTrainSide = 1; }
function updateBridge(dt) {
  for (let i = BRIDGE_M.length - 1; i >= 0; i--) if (dist > BRIDGE_M[i].D + 800) BRIDGE_M.splice(i, 1);
  if (!bridge) {
    if (bridgeAt !== null && !fin.D && state === 'play' && P.intro <= 0 && !train && dist > bridgeAt - 700) { if (zKey(bridgeAt) === zPlan.key && trainFree(bridgeAt - 420, bridgeAt + 80)) { spawnBridge(bridgeAt, -lastTrainSide); bridgeAt = null; } else if (zKey(bridgeAt) !== zPlan.key) bridgeAt = null; else if (dist > bridgeAt - 500) bridgeAt += 150; }
    return;
  }
  const B = bridge, cxP = laneCx(dist), L = CAR_L * TRAIN_S;
  if (B.t < 0 && state === 'play' && ((P.air && dist > B.Dr) || dist > B.Db - 45)) { // игрок взлетел с трамплина: поезд вылетает так, чтобы быть над пролётом, когда игрок пролетает над ним
    B.tHit = Math.max(0.3, (B.Db - dist) / Math.max(60, spd)); B.vT = Math.max(110, (BR_CARS * L / 2 + BR_HALF + 14) / B.tHit); B.t = 0;
  }
  if (B.t >= 0) B.t += dt;
  const head = B.t < 0 ? -1e4 : BR_CARS * L / 2 + B.vT * (B.t - B.tHit); // в момент проезда под мостом центр состава над пролётом; выезжает из тоннеля слева, уходит в тоннель справа // поезд привязан к игроку: над пролётом оказывается ровно в момент проезда
  B.cars.forEach((m, i) => { const cx = B.dirX * (head - (i + 0.5) * L); m.position.set(cx + cxAt(B.Db) - cxP, trackY(B.Db) + BR_H + 0.45, dist - B.Db); m.visible = Math.abs(cx) - L / 2 < BR_HALF + 12; });
  if (!B.bonus && dist > B.Db) { B.bonus = true; if (P.air && P.y > trackY(B.Db) + BR_H + 1 && state === 'play') { const p = addTrick(1500); popText('OVER THE BRIDGE +' + Math.round(p)); Mu.beat = 1; spd = Math.min(SPD_MAX, spd + 8); } else if (head > 0 && head - BR_CARS * L < 0 && state === 'play') { const p = addTrick(500); popText('UNDER THE TRAIN +' + Math.round(p)); Mu.beat = 1; } }
  if (dist > B.Db + 30) { const D = B.Db; for (const m of B.cars) world.remove(m); bridge = null; }
}
function updateTrain(dt) {
  for (let i = TUN_M.length - 1; i >= 0; i--) if (dist > TUN_M[i].D + 800) TUN_M.splice(i, 1); // горы убираем, когда они далеко позади
  if (!train) {
    if (state === 'play' && dist > nextTrainD && P.intro <= 0) { if (!fin.D && planZone(dist + 420).train && trainFree(dist, dist + 2300)) { zPlan.train = false; spawnTrain(); } else nextTrainD = dist + 300; }
    return;
  }
  const T = train, cxP = laneCx(dist);
  if (T.t < 0 && dist > T.Ds - 70) T.t = 0; // игрок подъезжает к первому тоннелю: поезд выезжает
  if (T.t >= 0) { T.head += (spd + trainVrel(T.t)) * dt; T.t += dt; }
  T.rail.position.set(cxAt(T.Ds) - cxP, 0, dist - T.Ds);
  const place = (p, D, yaw) => { p.position.set(T.sd * TRAIN_X + cxAt(D) - cxP, railY(D, T.sd) - 0.2, dist - D); p.rotation.set(Math.atan(slopeAt(D)), -Math.atan((cxAt(D + 8) - cxAt(D - 8)) / 16) + yaw, 0); p.scale.setScalar(1.7); };
  place(T.portalB, T.Dt, 0); // проём смотрит назад, на подходящий поезд
  place(T.portalA, T.Ds, Math.PI); // проём смотрит вперёд, гора позади него
  T.cars.forEach((m, i) => {
    const D = T.head - i * (CAR_L + CAR_GAP) * TRAIN_S;
    if (T.t < 0 || D > T.Dt - 3 || D < T.Ds - 22) { m.visible = false; return; } // ещё в первом тоннеле / уже во втором
    m.visible = true;
    m.position.set(T.sd * TRAIN_X + cxAt(D) - cxP, railY(D, T.sd) - 0.25, dist - D);
    const hh = CAR_L * TRAIN_S * 0.5; const pit = Math.atan((railY(D + hh, T.sd) - railY(D - hh, T.sd)) / (2 * hh)); m.rotation.set(pit, -Math.atan((cxAt(D + hh) - cxAt(D - hh)) / (2 * hh)), 0);
    m.scale.z = TRAIN_S / Math.max(0.5, Math.cos(pit)); // на склоне вагон растягивается вдоль уклона, чтобы стыки по горизонтали сходились без щелей
  });
  // убираем, только когда второй тоннель остался далеко позади
  if (dist > T.Dt + 40) { railTab = null; for (const m of T.meshes) world.remove(m); nextTrainD = T.Dt + rnd(2500, 5500); lastTrainSide = T.sd; if (zPlan.bridge && zKey(T.Dt) === zPlan.key) { bridgeAt = T.Dt + rnd(900, 1800); zPlan.bridge = false; } train = null; }
}

function fillWorld() {
  const horizon = dist + 380;
  while (RZ.length && RZ[0].D < dist - 60) RZ.shift();
  while (true) { const D0 = (FORK_T * TDUR + forkLoop * TDUR) * V; if (D0 - 420 > horizon) break; spawnFork(D0); /* развилку готовим заранее: указатель виден издалека */ forkLoop++; } // развилка в джунглях
  JUMP_FORKS.forEach((ft, ji) => { while (true) { const D0 = (ft * TDUR + jumpLoop[ji] * TDUR) * V; if (D0 > horizon) break; spawnJumpFork(D0); jumpLoop[ji]++; } });
  while (nextRamp < horizon) { // одиночные узкие трамплины слева или справа; не рядом с большим трамплином
    const D = nextRamp; nextRamp += rnd(1200, 2800);
    if (BRIDGE_M.some((m) => D > m.D - 750 && D < m.D + 150) || (bridgeAt !== null && Math.abs(D - bridgeAt) < 800) || nearJump(D, 300) || pipeK(D) > 0 || pipeK(D + 200) > 0 || nearFork(D)) continue;
    const rx = (Math.random() < 0.5 ? -1 : 1) * rnd(3.5, 7);
    addObj('ramp', rampGeo, rx, D, trackY(D)); orientRamp(obs[obs.length - 1].mesh, D); RZ.push({ D, x: rx, hw: 4.5, hl: RL });
  }
  RZ.sort((p, q) => p.D - q.D);
  while (nextPipe < horizon) { // хафпайп в деревне: сегменты встык по ходу трассы
    const D = nextPipe;
    if (pipeK(D) > 0.5) { addObj('pipe', pipeSegGeo(D), 0, D, trackY(D), 1); nextPipe += PIPE_SEG * 2; } else nextPipe += 6;
  }
  const street = (D) => houseK(D) > 0.6 && pipeK(D) === 0 && pipeK(D + 60) === 0 && pipeK(D - 30) === 0 && !nearJump(D, 180);
  while (nextFlag < horizon) { // флажки только на улицах деревень, не у трамплинов и трубы
    const D = nextFlag; nextFlag += 15;
    if (!street(D)) continue;
    for (const sd of [-1, 1]) { const x = sd * 12.8; if (!inRamp(x, D, 4)) addObj('deco', flagGeos[(flagI++) % flagGeos.length], x, D, trackY(D) + sideH(x, D) - 0.2, 1, 0); }
  }
  while (nextGate < horizon) { // арки-растяжки поперёк трассы: редко, как ориентиры
    const D = nextGate; nextGate += 40;
    if (!street(D) || !street(D + 80) || inRamp(0, D, 10)) continue;
    addObj('deco', archGeos[Math.floor(D / 700) % archGeos.length], 0, D, trackY(D), 1); orientRamp(obs[obs.length - 1].mesh, D); obs[obs.length - 1].mesh.rotation.x = 0;
    nextGate += 560;
  }
  while (nextToken < horizon) { // жетоны x2 — реже бонусов
    const D = nextToken; nextToken += rnd(1100, 2000);
    if (nearJump(D, 160) || nearFork(D)) continue;
    const pk = pipeK(D), x = rnd(-1, 1) * (pk > 0.5 ? 3 : 7);
    if (inRamp(x, D, 3)) continue;
    addObj('token', tokenGeo, x, D, trackY(D) + pk * pipeH(Math.abs(x)) + 3.6, 1.45);
  }
  while (nextBoost < horizon) { // бонусы-ускорители на трассе, иногда парой
    const D = nextBoost; nextBoost += rnd(500, 900);
    if (nearJump(D, 160)) continue;
    const pk = pipeK(D), x = rnd(-1, 1) * (pk > 0.5 ? 3.5 : 8);
    if (inRamp(x, D, 3)) continue;
    addObj('boost', boostGeo, x, D, trackY(D) + pk * pipeH(Math.abs(x)) + 2.2, 1.6);
  }
  while (nextHouse < horizon) { // дома вдоль трассы: первый ряд фасадом к трассе, второй — подальше
    const D = nextHouse;
    if (houseK(D) > 0.6) {
      for (const sd of [-1, 1]) {
        const x = sd * rnd(19, 20.5), Dh = D + rnd(-1.5, 1.5);
        if (Math.random() < 0.88 && !inRamp(x, Dh, 6)) {
          const ch = sd > 0 && D - lastChapel > 1800 && Math.random() < 0.12; if (ch) lastChapel = D;
          addObj('deco', ch ? WG.chapel : pick(HOUSES), x, Dh, trackY(Dh) + sideH(x, Dh) - 0.1, 1, (sd < 0 ? 0 : Math.PI) + rnd(-0.08, 0.08));
        }
        if (Math.random() < 0.55 && !(sd < 0 && liftZone(D))) { const x2 = sd * rnd(30, 33), D2 = D + rnd(-4, 4); addObj('deco', pick(HOUSES), x2, D2, trackY(D2) + sideH(x2, D2) - 1.0, 1, (sd < 0 ? 0 : Math.PI) + rnd(-0.3, 0.3)); }
      }
      nextHouse += rnd(14, 17);
    } else nextHouse += 15;
  }
  while (nextDeco < horizon) {
    const dz = DECO[zoneAt(nextDeco).idx];
    for (const sd of [-1, 1]) {
      const sc = dz.sc || [0.9, 1.4];
      const bx = dz.bx || [18, 40], face = (g) => g.userData.face ? (sd < 0 ? 0 : Math.PI) + rnd(-0.25, 0.25) : rnd(0, 6);
      for (let k = 0; k <= (dz.extra || 0); k++) if (Math.random() < 0.85) { const x = sd * rnd(bx[0] + k * 9, bx[1] + k * 12), D = nextDeco + rnd(-4, 4), g = pick(dz.big); if ((nearFork(D) && (Math.abs(x) < 16 || Math.abs(x - branchOff(D)) < 24)) || inRamp(x, D, 4) || (houseK(D) > 0.3 && Math.abs(x) < 38) || (pipeK(D) > 0 && Math.abs(x) < 30)) continue; if (g.userData.face && Math.abs(x) < 26 && sd < 0 && liftZone(D)) continue; addObj('deco', g, x, D, trackY(D) + sideH(x, D) - 0.3, g.userData.face ? 1 : rnd(sc[0], sc[1]), face(g)); }
      if (Math.random() < dz.smallP) { const hk = houseK(nextDeco), x = sd * (hk > 0.3 ? rnd(13.2, 14) : rnd(13.5, 19)), D = nextDeco + rnd(-3, 3), g = pick(dz.small); if (inRamp(x, D, 3) || nearFork(D) || (hk > 0.3 && g !== WG.snowman)) continue; addObj('deco', g, x, D, trackY(D) + sideH(x, D) - 0.2, g.userData.face ? 0.9 : rnd(0.7, 1.1), face(g)); }
    }
    nextDeco += rnd(7, 11);
  }
  while (nextLift < horizon) { // канатная дорога вдоль левого края в деревне: опоры, тросы, кресла
    const D = nextLift, x = LIFT_X;
    if (liftZone(D)) {
      const y = trackY(D) + sideH(x, D) - 0.3;
      addObj('deco', WG.tower, x, D, y, 1, 0);
      if (lastLift) {
        const D1 = lastLift.D, y1 = lastLift.y + LIFT.top, y2 = y + LIFT.top, len = D - D1;
        for (const s of [-1, 1]) {
          addObj('deco', WG.cable, x + s * LIFT.arm, D, y2, 1, 0); // трос привязан к дальней опоре и тянется назад: не пропадает на глазах
          const m = obs[obs.length - 1].mesh, dx = cxAt(D1) - cxAt(D), dy = y1 - y2;
          m.rotation.order = 'YXZ'; m.rotation.y = Math.atan(dx / len); m.rotation.x = -Math.atan(dy / len); m.scale.set(1, 1, Math.hypot(len, dx, dy));
          for (const t of [0.2, 0.5, 0.8]) { const Dc = D1 + len * (t + s * 0.08); addObj('deco', WG.chair, x + s * LIFT.arm, Dc, y1 + (y2 - y1) * (Dc - D1) / len - 0.2, 1, 0); }
        }
      }
      lastLift = { D, y };
    } else lastLift = null;
    nextLift += 62;
  }
  while (nextPost < horizon) { for (const sd of [-1, 1]) addObj('deco', postGeo, sd * 12.4, nextPost, trackY(nextPost) + sideH(sd * 12.4, nextPost), 1, sd > 0 ? Math.PI : 0); nextPost += 14; }
  for (const f of forks) while (f.segNext < Math.min(f.D0 + TUBE_B * CAVE_LEN, horizon)) { // тоннель на ветке: сегменты встык + кристаллы
    const D = f.segNext + PIPE_SEG, bo = branchOff(D); addObj('pipe', caveSegGeo(D), bo, D, trackY(D), 1);
    for (const sd of [-1, 1]) { // стены грота — высокие ледяные скалы, как в ледяном каньоне (верх уходит в свод)
      addObj('deco', WG.iceCliff, bo + sd * rnd(12.2, 13.4), D + rnd(-3, 3), trackY(D) - 0.8, rnd(0.55, 0.7), -Math.atan((cxAt(D + 8) + branchOff(D + 8) - cxAt(D - 8) - branchOff(D - 8)) / 16) + rnd(-0.12, 0.12));
    }
    f.segNext += PIPE_SEG * 2;
  }
  while (ORB.length) {
    const o = ORB[orbPtr], s = (o.t + orbLoop * DUR) * V;
    if (s > horizon) break;
    if (++orbPtr >= ORB.length) { orbPtr = 0; orbLoop++; }
  }
}
function resetGame() {
  for (const o of obs) world.remove(o.mesh); obs.length = 0;
  fin = { D: null, obj: null, crossed: false, t: 0 }; trainReset(); tAbs = 0; dist = 0; spd = SPD_START; boostK = 0; nextFlag = 0; nextGate = 0; meter = 0; meterIdle = 0; mult = 1; nextToken = 900; nextBoost = 700; nextPipe = 0; score = 0; orbs = 0; beatIdx = 0; beatLoop = 0; orbPtr = 0; orbLoop = 0; nextDeco = 5; nextPost = Infinity; nextArch = Infinity; nextRamp = 700; forks.length = 0; forkLoop = 0; caveK = 0; jumpLoop.fill(0); nextLift = 40; lastLift = null; nextHouse = 20; lastChapel = -1e9; RZ.length = 0;
  Object.assign(P, { inCave: false, trick: true, airT: 0, x: 0, y: trackY(0) + 150, vx: 0, vy: -10, vyG: slopeAt(0) * V, air: true, intro: 1.1, crash: 0, flip: 0, flipV: 0, flipVis: 0, spin: 0, spinV: 0, spinVis: 0, grab: 0, grabT: 0, stance: 0, wasPipe: false });
  camY = P.y + 3.7; lookY = P.y; heliT = 0; heliY0 = P.y; flyT = -1; flyNext = 22;
  chunks.forEach((ch, i) => fillChunk(ch, i * CH_L - CH_L * 1.5)); fillWorld();
  try { audio.currentTime = 0; } catch (e) { /* ещё не загружено */ }
}

function land(playing) { // приземление: считаем вращения (по 180°) и сальто (по 360°)
  if (P.roll && playing) { if (Math.abs(P.roll) > 2 * Math.PI - 0.5) popText('TRANSFER FLIP +' + addTrick(4000)); }
  P.roll = 0; P.rollV = 0;
  P.slPrev = null; if (P.pipeAir) { P.vx *= 0.6; P.pipeTx = null; } // сели на борт по ходу: катим вверх по нему и обратно
  RIDER.landed(clamp(-P.vy / 30, 0.3, 1)); P.air = false; P.pipeAir = false; P.holdLock = false; P.vy = 0; P.airT = 0;
  const turns = Math.abs(P.spin) / Math.PI, k = Math.round(turns), err = Math.abs(turns - k) * Math.PI;
  const fl = Math.abs(P.flip) / (2 * Math.PI), f = Math.round(fl), ferr = Math.abs(fl - f) * 2 * Math.PI, grabbed = P.grabT > 0.35;
  const ks = Math.round(P.spin / Math.PI), fs = Math.round(P.flip / (2 * Math.PI)); // со знаком: куда докручивать визуально
  if (ks % 2) P.stance = ((P.stance || 0) + Math.PI) % (2 * Math.PI); // нечётные полуобороты: едем другим боком (свитч)
  if (playing) {
    const spinOk = k === 0 ? Math.abs(P.spin) < 1 : err < 1, flipOk = f === 0 ? Math.abs(P.flip) < 1.1 : ferr < 1.1;
    if (spinOk && flipOk && (k >= 1 || f >= 1)) {
      const pts = Math.round((k * 180 + f * 360) * 10 * (grabbed ? 1.5 : 1) * (k >= 1 && f >= 1 ? 1.5 : 1)), got = addTrick(pts);
      shake = 0.2; Mu.beat = 1; spd = Math.min(SPD_MAX, spd + 5 + Math.min(14, pts / 70)); boostK = 1; // чистый трюк — рывок
      popText(`${k ? k * 180 + '° ' : ''}${f ? (P.flip < 0 ? 'FRONT' : 'BACK') + 'FLIP ' : ''}${grabbed ? 'grab ' : ''}+${got}`);
    } else if (spinOk && flipOk) { if (grabbed) { popText('grab +' + addTrick(1200)); spd = Math.min(SPD_MAX, spd + 3); } }
    else if (Math.abs(fs * 2 * Math.PI - P.flip) > 1.5 || Math.abs(ks * Math.PI - P.spin) > 1.25) { // на голову / боком — падение
      P.crash = 1.3; spd = Math.max(SPD_MIN, spd * 0.45); popText('WIPEOUT!'); meter = 0; mult = 1; // падение сбрасывает множитель
      for (let i = 0; i < 30; i++) emit(P.x + rnd(-1, 1), P.y + 0.5, rnd(-8, 8), rnd(3, 10), spd * rnd(0.3, 0.8), rnd(0.4, 0.9));
    } else { spd = Math.max(SPD_MIN, spd * 0.7); popText('sketchy…'); }
  }
  P.spinVis = P.spin - ks * Math.PI; P.flipVis = P.flip - fs * 2 * Math.PI;
  P.spin = 0; P.spinV = 0; P.flip = 0; P.flipV = 0; P.grab = 0; P.grabT = 0;
}
function landOld(playing) {
  P.air = false; P.vy = 0; P.airT = 0; P.slPrev = null;
  const turns = Math.abs(P.spin) / Math.PI, k = Math.round(turns), err = Math.abs(turns - k) * Math.PI, grabbed = P.grabT > 0.35;
  if (playing) {
    if (k >= 1 && err < 0.8) { const pts = Math.round(k * 180 * (grabbed ? 1.5 : 1)); score += pts; shake = 0.2; Mu.beat = 1; popText(`${k * 180}° ${grabbed ? 'grab ' : ''}+${pts}`); }
    else if (k === 0 && Math.abs(P.spin) < 0.8) { if (grabbed) { score += 120; popText('grab +120'); } }
    else popText('sketchy…');
  }
  P.spinVis = P.spin - k * Math.PI; P.spin = 0; P.spinV = 0; P.grab = 0; P.grabT = 0;
}

/* езда в трубе-пещере: позиция — угол по окружности; стрелки разгоняют вверх по стене, гравитация тянет на дно,
   на скорости «липнешь» к стене и можешь пройти по потолку; заезды на стену, потолок и полный круг — трюки */
const wrapA = (a) => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
let camAng = 0;
function tubeTick(dt, inp, playing) {
  if (!P.tubeWas) { P.tubeWas = true; P.ang = Math.asin(clamp(P.x / CAVE_R, -0.9, 0.9)); P.angV = P.vx / CAVE_R; camAng = P.ang; P.air = false; P.spin = P.flip = P.spinV = P.flipV = 0; P.tubeMax = 0; P.loopAcc = 0; if (playing) popText('ICE TUBE'); }
  const endK = clamp((forkU(dist) - (TUBE_B - 0.07)) / 0.04, 0, 1), stick = clamp((spd - 115) / 110, 0, 0.88); // перед выездом сводит на дно
  P.angV += ((playing ? inp * 5.5 : 0) * (1 - endK) - Math.sin(P.ang) * (G / CAVE_R) * (1 - stick)) * dt;
  P.angV = clamp(P.angV * (1 - Math.min(1, (0.3 + endK * 3) * dt)), -3.2, 3.2); // не крутит быстрее ~полуоборота в секунду
  if (endK > 0) { P.ang = wrapA(P.ang); P.angV *= 1 - endK; P.ang += -P.ang * Math.min(1, endK * endK * 8 * dt); if (endK >= 1) P.ang *= 0.85; } // к выезду — плавно на дно
  const da = P.angV * dt; P.ang += da; P.loopAcc += da;
  if (Math.abs(P.loopAcc) >= 2 * Math.PI) { P.loopAcc -= Math.sign(P.loopAcc) * 2 * Math.PI; if (playing) popText('LOOP! +' + addTrick(3000)); }
  const a = Math.abs(wrapA(P.ang)); P.tubeMax = Math.max(P.tubeMax, a);
  if (a < 0.35 && P.tubeMax > 1.25) { if (playing) { const c = P.tubeMax > 2.4; popText((c ? 'CEILING! +' : 'WALL RIDE +') + addTrick(c ? 1500 : 700)); } P.tubeMax = 0; }
  P.x = Math.sin(P.ang) * CAVE_R; P.y = trackY(dist) + CAVE_CY - Math.cos(P.ang) * CAVE_R; P.vx = P.angV * CAVE_R * Math.cos(P.ang); P.vy = P.vyG = slopeAt(dist) * spd;
  const sc = Math.cos(P.stance || 0);
  rider.position.set(P.x, P.y, 0); rider.rotation.set(Math.atan(slopeAt(dist)) * 0.9 * sc, (P.stance || 0) - P.angV * 0.06, P.ang * sc); // ногами к стене
  RIDER.update(dt, { sw: sc < 0, carve: clamp(P.angV * 0.5, -1, 1) * sc, air: false });
  shadow.visible = false;
}
function updateCarve(dt, playing, real) { // слалом-скольжение: рулишь влево-вправо без отрыва — копятся очки и скорость, смена стороны даёт цепочку SLIDE xN
  const g = playing && !P.air && P.crash <= 0 && real && Math.abs(P.vx) > 6 && pipeK(dist) < 0.5 && !P.tubeWas, dir = Math.sign(P.vx);
  if (g) {
    if (P.cDir && dir !== P.cDir && P.carveK > 0.5) { P.chain = Math.min(8, (P.chain || 0) + 1); const p = addTrick(150 * P.chain); spd = Math.min(SPD_MAX, spd + 2); popText('SLIDE x' + P.chain + '  +' + Math.round(p)); Mu.beat = Math.max(Mu.beat, 0.5); }
    P.cDir = dir; P.carveK = Math.min(1, (P.carveK || 0) + dt / 0.5); P.cIdle = 0;
    if (P.carveK > 0.3) {
      addTrick(140 * P.carveK * (1 + 0.25 * (P.chain || 0)) * dt);
      if (spd < SPD_CRUISE + 35) spd += 6 * P.carveK * dt; // скольжение подгоняет выше круиза, но не бесконечно
      for (let k = 0; k < 2; k++) emit(P.x - dir * 0.5, P.y + 0.15, -dir * rnd(4, 9), rnd(2, 5), spd * rnd(0.4, 0.8), rnd(0.3, 0.6)); // веер снега с кромки
    }
  } else { P.carveK = Math.max(0, (P.carveK || 0) - dt * 3); P.cIdle = (P.cIdle || 0) + dt; if (P.cIdle > 1) { P.chain = 0; P.cDir = 0; } }
}
const sm01 = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
function updatePlayer(dt, playing) {
  let inp = clamp((input.left ? -1 : 0) + (input.right ? 1 : 0) + input.touchSteer, -1, 1);
  const grabKey = input.grab || input.touchGrab;
  if (P.intro > 0) { // старт: стоит в двери вертолёта, потом прыгает вниз
    P.intro -= dt; P.air = true; P.x = heli.position.x + 1.7; P.y = heli.position.y - 1.5; P.vy = 0;
    rider.position.set(P.x, P.y, 0); rider.rotation.set(0, 0, 0); RIDER.update(dt, { carve: 0, air: false });
    if (P.intro <= 0) { P.vy = -DROP * spd / V + 3; P.vx = 4; P.airT = 0; P.trick = true; P.spin = 0; P.flip = 0; if (playing) popText('GO!'); }
    return;
  }
  if (P.crash > 0) { P.crash -= dt; inp = 0; }
  if (playing && !P.air && P.crash <= 0) spd += (spd < SPD_CRUISE ? SPD_ACC : -(spd - SPD_CRUISE) * 0.12) * dt; // чистая езда разгоняет; выше круиза — медленно гаснет
  boostK = Math.max(0, boostK - dt * 0.8);
  const uF = forkU(dist);
  if (P.tubeWas) { P.tubeWas = false; P.x = clamp(Math.sin(wrapA(P.ang)) * CAVE_R, -9, 9); P.y = trackY(dist); P.vx = 0; P.air = false; rider.rotation.z = 0; }
  if (playing && inp === 0 && !P.air) { // автопомощь: без нажатий трасса сама подводит к ближайшему шарику
    let best = null, bz = -1e9;
    for (const o of obs) if (o.type === 'orb' && !o.got) { const z = dist - o.D; if (z < -4 && z > bz && z > -300) { bz = z; best = o; } }
    if (best) inp = clamp((best.x - P.x) * 0.35, -0.7, 0.7);
  }
  updateCarve(dt, playing, !!(input.left || input.right || input.touchSteer));
  const pk = pipeK(dist), inPipe = pk > 0.5;
  if (inPipe && !P.wasPipe && playing) popText('HALFPIPE'); P.wasPipe = inPipe;
  if (!P.air && inPipe) { // хафпайп: разгоняешься к стенке, она тянет обратно вниз; на краю — вылет вверх
    P.vx += ((playing ? inp * 19 : 0) - P.vx) * Math.min(1, 1.4 * dt);
    const ax = Math.abs(P.x), sl = pipeSlope(ax); if (ax > PIPE_FLAT) P.vx -= Math.sign(P.x) * 34 * sl / Math.sqrt(1 + sl * sl) * dt;
  } else if (!P.air) {
    P.vx += ((playing ? inp * 14 : 0) - P.vx) * Math.min(1, 7 * dt);
  } else {
    // подскок на ухабе: стрелки продолжают рулить; если полёт затянулся (большой холм) и стрелки отпущены — дальше уже трюки
    if (!P.trick && P.airT > 0.2 && inp === 0 && !input.up && !input.down && !input.tUp && !input.tDown) P.trick = true;
    if (P.holdLock) { if (inp === 0) P.holdLock = false; else inp = 0; }
    if (P.rollV) { P.roll += P.rollV * dt; if (Math.abs(P.roll) >= 2 * Math.PI) { P.roll = Math.sign(P.roll) * 2 * Math.PI; P.rollV = 0; } } // сальто через бок само
    if (!P.trick) { P.vx += (inp * 12 - P.vx) * Math.min(1, 4 * dt); inp = 0; }
    else if (P.pipeAir && P.pipeTx != null) { // перелёт: каждый кадр пересчитываем скорость так, чтобы сесть в точку на другом борту
      const hh = P.y - (trackY(dist) + pipeK(dist) * pipeH(Math.abs(P.pipeTx))), rv = P.vy - slopeAt(dist) * spd, g = G * gK(), tt = Math.max(0.12, (rv + Math.sqrt(Math.max(0, rv * rv + 2 * g * Math.max(0, hh)))) / g);
      P.vx = clamp((P.pipeTx - P.x) / tt, -26, 26);
    }
    else if (!P.pipeAir) P.vx += (inp * 5 - P.vx) * Math.min(1, 2 * dt); // вылет из трубы: боковая скорость задана при отрыве (вертикально или перелёт)
    P.spinV -= inp * 100 * dt; P.spinV *= 1 - Math.min(1, (inp ? 0.7 : 9) * dt); P.spinV = clamp(P.spinV, -15, 15); P.spin += P.spinV * dt;
    const pin = P.trick ? (input.up || input.tUp ? 1 : 0) - (input.down || input.tDown ? 1 : 0) : 0; // ↑ сальто вперёд, ↓ назад (только в трюковом прыжке)
    P.flipV -= pin * 90 * dt; P.flipV *= 1 - Math.min(1, (pin ? 0.7 : 9) * dt); P.flipV = clamp(P.flipV, -13, 13); P.flip += P.flipV * dt;
    if (grabKey) { P.grab = Math.min(1, P.grab + dt * 6); P.grabT += dt; } else P.grab = Math.max(0, P.grab - dt * 6);
  }
  const uX = forkU(dist), xLim = inPipe ? PIPE_LIP + 0.1 : P.inCave && uX > TUBE_A && uX < TUBE_B ? 8 : 11.5; // в гроте — между ледяными стенами
  P.x += P.vx * dt; if (Math.abs(P.x) > xLim) { P.x = Math.sign(P.x) * xLim; if (!(inPipe && !P.air)) P.vx = 0; } // у края трубы скорость не гасим: сейчас будет вылет
  if (inPipe && !P.air && Math.abs(P.x) > PIPE_LIP && P.vx * Math.sign(P.x) > 3) { // вылет с края стенки: вверх и обратно в трубу
    const fast = Math.abs(P.vx) > 6.5, vrel = fast ? 17 : 10 + Math.abs(P.vx) * 1.4 + Math.max(0, spd - SPD_START) * 0.07, T = 2 * vrel / (G * gK()), side = Math.sign(P.x); // резкий заезд на борт — перелёт с сальто через бок // по вертикали вверх; на скорости — перелёт на другой борт
    P.air = true; P.trick = true; P.pipeAir = true; P.holdLock = true; // стрелку, которой заезжал на борт, надо отпустить — иначе закрутит случайно
    P.y = trackY(dist) + pipeH(PIPE_LIP); P.vy = slopeAt(dist) * spd + vrel; P.slPrev = P.vy - vrel;
    const xL = 7.5, dH = pipeH(PIPE_LIP) - pipeH(xL), g = G * gK(), tL = (vrel + Math.sqrt(vrel * vrel + 2 * g * dH)) / g; // летим так, чтобы сесть на переходе у другого борта и съехать по нему
    P.pipeTx = fast ? -side * xL : null; // точка посадки на другом борту
    P.vx = fast ? -side * (PIPE_LIP + xL) / tL : -side * 0.6; if (fast) { P.roll = 0; P.rollV = side * 2 * Math.PI / (tL * 0.85); if (playing) popText('TRANSFER!'); }
    P.spin = 0; P.spinV = 0; P.flip = 0; P.flipV = 0; P.grabT = 0; if (playing && !fast) popText('AIR!');
  }
  const dhdx = pk * Math.sign(P.x) * pipeSlope(Math.abs(P.x)), wallTilt = Math.atan(Math.min(6, Math.abs(dhdx))) * Math.sign(dhdx) * 0.85;

  // вертикаль: едем по профилю, но на гребне холма отрываемся и летим по параболе
  let rampY = 0, rampVy = 0, onRamp = null;
  for (const o of obs) { // трамплины: заезжаешь по склону, на краю улетаешь вверх
    if (o.type !== 'ramp') continue;
    const lz = -(dist - o.D), sc = o.sc || 1, rl = RL * sc, rh = RH * sc;
    if (lz > -rl && lz < rl && Math.abs(P.x - o.x) < 4.2 * (o.wsc || sc)) { rampY = rh * (rl - lz) / (2 * rl); rampVy = rh / (2 * rl) * spd; onRamp = o; }
    else if (lz <= -rl && lz > -rl - 8 && P.prevRamp === o && P.air) P.trick = true; // уже подлетел на самом трамплине — всё равно трюковой прыжок
    else if (lz <= -rl && lz > -rl - 8 && P.prevRamp === o && !P.air) {
      P.air = true; P.trick = true; P.y = trackY(dist) + rh; P.vy = slopeAt(dist) * spd + (o.kick || KICK); P.spin = 0; P.spinV = 0; P.grabT = 0; if (playing) popText(o.kick ? 'BIG AIR!' : 'AIR!');
    }
  }
  P.prevRamp = onRamp;
  const gy = trackY(dist) + rampY + pk * pipeH(Math.abs(P.x)), vyG = slopeAt(dist) * spd + rampVy + dhdx * P.vx; // по стенке: вертикаль от бокового движения
  if (!P.air) {
    if (playing && grabKey && !grabHeld) { P.air = true; P.trick = true; P.vy = vyG + 24; P.y = gy + 0.02; P.spin = 0; P.spinV = 0; P.grabT = 0; }
    else {
      const yb = P.y + P.vyG * dt - 0.5 * G * gK() * dt * dt;
      if (yb > gy + 0.05) { P.air = true; P.trick = !!onRamp; P.trickArm = false; P.vy = P.vyG - G * dt; /* сам оторвался на ухабе: пока это подскок, а не трюк */ P.y = yb; P.spin = 0; P.spinV = 0; P.grabT = 0; }
      else P.y = gy;
    }
  } else {
    P.airT += dt; // после ~3 с полёта гравитация нарастает: не зависаем в воздухе надолго
    P.vy -= G * gK() * (1 + Math.min(3, Math.max(0, P.airT - 3) * 1.2)) * dt; P.y += P.vy * dt;
    { const sl = slopeAt(dist) * spd; if (P.slPrev != null) P.vy += sl - P.slPrev; P.slPrev = sl; } // в перелёте скорость относительно склона не теряется на его перепадах
    { const uC = forkU(dist); if (P.inCave && uC > TUBE_A - 0.035 && uC < TUBE_B + 0.01 && P.y > gy + 3.2) { P.y = gy + 3.2; P.vy = Math.min(P.vy, vyG); } } // в гроте и у входа не подлетаем выше свода
    if (P.y <= gy && P.vy < vyG) { P.y = gy; land(playing); } // приземление — когда падаем быстрее, чем уходит склон под ногами
  }
  P.vyG = vyG; grabHeld = grabKey;
  { const h = Math.max(0, P.y - gy), k = 1 / (1 + h * 0.06); // тень: на земле под ногами, лежит по склону и по стенке трубы
    shadow.visible = P.intro <= 0 && P.air; shadow.position.set(P.x, gy + 0.06, 0); shadow.scale.set(0.45 * k + 0.12, 1.25 * k + 0.25, 1); /* тень только в прыжке, вытянута как доска */
    shadow.rotation.set(-Math.PI / 2 + Math.atan(slopeAt(dist)), 0, -wallTilt); shadow.material.opacity = 0.12 + 0.22 * k; }
  P.spinVis -= P.spinVis * Math.min(1, 12 * dt); P.flipVis -= P.flipVis * Math.min(1, 12 * dt);

  // жетоны x2: множитель +1 ступень
  if (playing) for (const o of obs) {
    if (o.type !== 'token' || o.got) continue;
    if (Math.abs(dist - o.D) < 3 + spd * dt && Math.abs(P.x - o.x) < 2.6 && Math.abs(P.y + 1.2 - o.mesh.position.y) < 3.4) {
      o.got = true; o.mesh.visible = false; meter = Math.min(MULT_STEP * MULT_MAX, (Math.floor(meter / MULT_STEP) + 1) * MULT_STEP + 1); meterIdle = 0; refreshMult();
    }
  }
  // бонусы-ускорители
  if (playing) for (const o of obs) {
    if (o.type !== 'boost' || o.got) continue;
    const z = dist - o.D;
    if (Math.abs(z) < 3 + spd * dt && Math.abs(P.x - o.x) < 2.6 && Math.abs(P.y + 1.2 - o.mesh.position.y) < 3.2) {
      o.got = true; o.mesh.visible = false; spd = Math.min(SPD_MAX, spd + 13); boostK = 1; score += 500 * mult; popText('BOOST!');
    }
  }
  // сбор шариков
  if (playing) for (const o of obs) {
    if (o.type !== 'orb' || o.got) continue;
    const z = dist - o.D;
    if (Math.abs(z) < 3.2 + V * dt && Math.abs(P.x - o.x) < 2.2 && Math.abs(P.y + 1.1 - o.mesh.position.y) < 2.8) {
      o.got = true; o.mesh.visible = false; orbs++; score += 50; Mu.beat = Math.max(Mu.beat, 0.6);
    }
  }

  rider.position.set(P.x, P.y, 0); rider.rotation.set(0, 0, 0);
  const heading = (cxAt(dist + 20) - cxAt(dist)) / 20, curv = (cxAt(dist + 30) - 2 * cxAt(dist) + cxAt(dist - 30)) / 900;
  const sc = Math.cos(P.stance || 0); // 1 — обычная стойка, -1 — свитч: наклоны в локальных осях меняют знак
  rider.rotation.y = (P.stance || 0) + (P.air ? P.spin : P.spinVis) - P.vx * 0.03;
  const ct = 1.3 - P.crash, fall = P.crash > 0 ? Math.sin(Math.min(1, ct / 0.7) * Math.PI) : 0; // падение: валится набок и поднимается
  rider.rotation.z = (-P.vx * 0.035 + clamp(curv * 400, -0.3, 0.3) + (P.air ? 0 : wallTilt)) * sc; // наклон в вираж и по стенке хафпайпа
  rider.rotation.x = (Math.atan((P.air ? P.vy : vyG) / spd) * 0.9 + (P.air ? P.flip : P.flipVis)) * sc; // сальто всегда в сторону по ходу, в любой стойке
  if (fall) { rider.rotation.z += 1.25 * fall * sc; rider.rotation.x += 0.4 * fall; }
  if (P.air && P.roll) rider.rotation.z += P.roll * sc;
  RIDER.update(dt, { sw: sc < 0, carve: P.vx / 14 * sc, air: P.air, grab: P.grab, spinV: P.spinV, flipV: P.flipV }); // корпус, колени, руки, граб
  scarf.rotation.y = Math.sin(clock * 12) * 0.25;
}

function updateMusic(dt, playing) {
  tAbs += dt;
  if (playing && !audio.paused && audio.readyState > 1) { // подтягиваем время игры к реальному времени трека
    let d = audio.currentTime - (tAbs % DUR); if (d > DUR / 2) d -= DUR; if (d < -DUR / 2) d += DUR;
    tAbs += d * Math.min(1, dt * 3);
  }
  dist += spd * dt; // позиция теперь от скорости: быстрее едешь — быстрее летишь по трассе
  while (ONS.length) {
    if (ONS[beatIdx][0] + beatLoop * DUR > tAbs) break;
    Mu.beat = 1; if (++beatIdx >= ONS.length) { beatIdx = 0; beatLoop++; }
  }
  Mu.beat = Math.max(0, Mu.beat - dt * 4.5); Mu.norm = envAt(tAbs);
}

function updateWorld(dt, playing) {
  const cxP = laneCx(dist);
  updateForks(dt); updateTrain(dt); updateBridge(dt);
  if (STYLE === 'dc') { // палитра неба, тумана и гор по текущей зоне спуска
    const z = zoneAt(dist);
    const ck = caveK, mc = (a, b) => a.map((v, i) => v + (b[i] - v) * ck); // пещера: тёмное красное небо, плотный туман
    const hor = mc(z.hor, [0.3, 0.62, 0.85]), mid = mc(z.mid, [0.12, 0.32, 0.6]), zen = mc(z.zen, [0.03, 0.08, 0.22]); // ледяная пещера: голубой полумрак
    { const lap = Math.floor(dist / V / TDUR), f = ((dist / V) % TDUR) / TDUR; if (lap !== aurLap) { aurLap = lap; aurOn = lap === 0 || Math.random() < 0.5; } // сияние: не в каждой деревне, в первой — всегда
      const aT = (aurForce || (aurOn && z.idx === 3 && f > 0.745)) && ck < 0.5 ? 1 : 0; SKY_U.uAur.value += (aT - SKY_U.uAur.value) * Math.min(1, dt * 0.5); }
    SKY_U.uHor.value.set(...hor); SKY_U.uMid.value.set(...mid); SKY_U.uZen.value.set(...zen);
    U.uFogColor.value.setRGB(hor[0], hor[1], hor[2]); mtnTint.setRGB(...mc(z.mtn, [0.3, 0.45, 0.6]));
    U.uTint.value.setRGB(1 - 0.45 * ck, 1 - 0.25 * ck, 1 - 0.05 * ck); U.uFogNear.value = 90 - 55 * ck; U.uFogFar.value = 420 - 270 * ck;
    if (z.idx !== lastZone) { lastZone = z.idx; if (playing) popText(ZONES[z.idx].name); }
  }
  world.rotation.y = Math.atan((laneCx(dist + 30) - laneCx(dist - 10)) / 40); // разворот мира по направлению трассы
  for (const ch of chunks) {
    while (dist - ch.D > CH_L * 1.5 + 12) fillChunk(ch, ch.D + CH_N * CH_L); // while: переживает прыжки по времени
    ch.mesh.position.set(-cxP, 0, dist - ch.D);
  }
  fillWorld();
  for (let i = obs.length - 1; i >= 0; i--) {
    const o = obs[i], z = dist - o.D; o.mesh.position.z = z; o.mesh.position.x = o.x + cxAt(o.D) - cxP;
    if (o.type === 'token') { o.mesh.rotation.y = Math.sin(clock * 2.4 + o.D) * 1.05; /* качается, а не крутится целиком — надпись всегда читается */ o.mesh.position.y = o.y + Math.sin(clock * 2.5 + o.D) * 0.3; }
    if (o.type === 'boost') { o.mesh.rotation.y = 0; o.mesh.position.y = o.y + Math.sin(clock * 3 + o.D) * 0.3; }
    if (o.type === 'orb') { o.mesh.rotation.y = clock * 3 + o.D; o.mesh.position.y = o.y + Math.sin(clock * 4 + o.D) * 0.25; }
    if (z > (o.type === 'pipe' ? 32 : 16)) { world.remove(o.mesh); if (o.type === 'pipe') o.mesh.geometry.dispose(); obs.splice(i, 1); } // длинные сегменты трубы убираем позже, чтобы стенки рядом не пропадали
  }
  if (!P.air) for (let k = 0; k < 2; k++) emit(P.x + rnd(-0.4, 0.4), P.y + 0.2, rnd(-3, 3) - P.vx * 0.3, rnd(2, 5), spd * rnd(0.5, 0.9), rnd(0.3, 0.6));
  for (let i = 0; i < NP; i++) {
    if (plife[i] <= 0) { ppos[i * 3 + 1] = -1e4; continue; }
    plife[i] -= dt;
    ppos[i * 3] += pvel[i * 3] * dt; ppos[i * 3 + 1] += pvel[i * 3 + 1] * dt; ppos[i * 3 + 2] += pvel[i * 3 + 2] * dt; pvel[i * 3 + 1] -= 12 * dt;
  }
  pgeo.attributes.position.needsUpdate = true;
  const spK = clamp((spd - SPD_START) / (SPD_MAX - SPD_START), 0, 1), sp = sgeo.attributes.position.array, len = spd * (0.04 + 0.06 * spK);
  streaks.material.opacity = 0.3 + 0.45 * spK + 0.25 * boostK; // линии скорости длиннее и ярче на разгоне
  for (let i = 0; i < NS; i++) {
    const s = sbase[i]; s[2] += spd * dt; if (s[2] > 12) { s[2] = -150; s[0] = rnd(-26, 26); s[1] = rnd(-3.5, 11); }
    sp[i * 6] = s[0]; sp[i * 6 + 1] = s[1]; sp[i * 6 + 2] = s[2]; sp[i * 6 + 3] = s[0]; sp[i * 6 + 4] = s[1]; sp[i * 6 + 5] = s[2] - len;
  }
  sgeo.attributes.position.needsUpdate = true;
  const fp = fgeo.attributes.position.array;
  for (let i = 0; i < NF; i++) {
    const f = fbase[i]; f[2] += spd * 0.9 * dt; f[1] -= 3.5 * dt; f[0] += Math.sin(clock * 1.3 + f[3]) * 1.5 * dt;
    if (f[2] > 4) { f[2] -= 174; f[0] = rnd(-45, 45); } if (f[1] < -6) f[1] += 38;
    fp[i * 3] = f[0]; fp[i * 3 + 1] = f[1]; fp[i * 3 + 2] = f[2];
  }
  fgeo.attributes.position.needsUpdate = true;
}

let fovCur = 80, lastZone = -1;
function updateCamera(dt) {
  const k = Math.min(1, 5 * dt);
  if (P.tubeWas) { // в трубе камера внутри, за спиной, и поворачивается вместе с райдером по окружности
    camAng += wrapA(P.ang - camAng) * Math.min(1, 6 * dt);
    const rc = CAVE_R - 4.4, cy = trackY(dist) + CAVE_CY, sa = Math.sin(camAng), ca = Math.cos(camAng);
    camera.position.set(sa * rc, cy - ca * rc, 9.5); camera.up.set(-sa, ca, 0);
    camera.lookAt(sa * (CAVE_R - 2.5), trackY(dist + 26) + CAVE_CY - ca * (CAVE_R - 2.5), -26);
    camY = camera.position.y; lookY = trackY(dist + 26);
    fovCur += (84 - fovCur) * Math.min(1, 2 * dt); camera.fov = fovCur; camera.updateProjectionMatrix();
    streaks.position.set(camera.position.x, camY, 0); flakes.position.set(camera.position.x, camY - 4, 0);
    sky.position.copy(camera.position); mountains.position.set(0, camY - 24, 0);
    return;
  }
  camera.up.set(0, 1, 0);
  const gBack = trackY(dist - 11.5) + 3.0; // земля позади райдера: камера не должна уходить под неё на спусках
  const hAir = P.air ? clamp(P.y - trackY(dist), 0, 20) : 0; // камера поднимается за прыжком лишь частично: видно, как взлетаешь над склоном
  const uE = forkU(dist), camE = P.inCave && uE > TUBE_A - 0.07 && uE < TUBE_B + 0.01 ? sm01((uE - (TUBE_A - 0.07)) / 0.06) : 0, ck = Math.max(caveK, camE); // камера опускается плавно по расстоянию до входа, а не рывком
  camY += (Math.max(P.y + 3.6 - 1.3 * ck - 0.5 * hAir, gBack - 0.8 * ck) - camY) * k; camY = Math.max(camY, gBack - 0.8 * ck);
  { const uC = forkU(dist); if (P.inCave && uC > TUBE_A - 0.05 && uC < TUBE_B + 0.01) camY += (Math.min(camY, trackY(dist) + 5.2) - camY) * camE; } // у пещеры и внутри камера не выше свода // в пещере камера ниже — ощущение свода
  camera.position.set(P.x * 0.6, camY, 11.5 - 2 * caveK);
  lookY += (trackY(dist + 26) + 1.0 - lookY) * Math.min(1, 3 * dt);
  const pf = clamp((1 - camera.aspect) / 0.5, 0, 1); // портретный экран телефона: взгляд ниже, чтобы райдер был в кадре
  camera.lookAt(P.x * 0.75, lookY * 0.55 + P.y * 0.45 + 0.6 - pf * 7, -24); // строго вдоль трассы, мир разворачивается сам
  const bank = clamp((cxAt(dist + 30) - 2 * cxAt(dist) + cxAt(dist - 30)) / 900 * 150, -0.1, 0.1);
  camera.rotateZ(-P.vx * 0.006 + bank);
  const fovT = 76 + 8 * clamp(-slopeAt(dist) * V / 70, 0, 1) + 24 * clamp((spd - SPD_START) / (SPD_MAX - SPD_START), 0, 1) + 7 * boostK + (P.air ? 3 : 0); // обзор шире с ростом скорости
  fovCur += (fovT - fovCur) * Math.min(1, 2 * dt); camera.fov = fovCur; camera.updateProjectionMatrix();
  streaks.position.set(camera.position.x, camY, 0); flakes.position.set(camera.position.x, camY - 4, 0);
  if (VIEW === 'char') { camera.position.set(P.x + 4.6, P.y + 3.2, 6.4); camera.lookAt(P.x, P.y + 2.3, 0); camera.up.set(0, 1, 0); camera.fov = 42; camera.updateProjectionMatrix(); }
  sky.position.copy(camera.position); mountains.position.set(-P.x * 0.2, camY - 24, 0);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  tick(dt); renderer.render(scene, camera); requestAnimationFrame(frame);
}
/* меню: персонаж стоит на склоне и покачивается, камера медленно ходит вокруг; персонаж — в правой части кадра */
const hudEl = document.getElementById('hud');
const PORTRAIT = matchMedia('(orientation:portrait) and (max-width:640px)'), ridersEl = document.getElementById('riders'), modesEl = document.getElementById('modes'), chalEl = document.getElementById('chal');
function menuTick(dt) {
  clock += dt; SKY_U.uTime.value = clock;
  P.x = 0; P.y = trackY(0); P.air = false; P.vx = Math.sin(clock * 0.8) * 7;
  updateWorld(0, false); hudEl.style.visibility = 'hidden'; pauseBtn.style.visibility = 'hidden'; points.visible = false; streaks.visible = false; heli.visible = false;
  rider.position.set(0, P.y, 0); rider.rotation.set(0, 0, -P.vx * 0.02);
  shadow.visible = false; shadow.position.set(0, P.y + 0.06, 0); shadow.scale.set(1.75, 2.6, 1); shadow.rotation.set(-Math.PI / 2 + Math.atan(slopeAt(0)), 0, 0); shadow.material.opacity = 0.45;
  RIDER.update(dt, { carve: P.vx / 14, air: false });
  const port = PORTRAIT.matches, H = innerHeight; let R = 9.5, cy = 0.5;
  if (port) { // телефон вертикально: райдер стоит в просвете между выбором персонажа и кнопками
    const top = ridersEl.getBoundingClientRect().bottom, bot = (chalEl.hidden ? modesEl : chalEl).getBoundingClientRect().top, gap = clamp((bot - top) / H, 0.15, 0.7);
    cy = (top + bot) / 2 / H; R = clamp(Math.max(5.2 / (0.828 * gap), 4.4 / (0.828 * camera.aspect)), 9.5, 24);
  }
  const a = 0.75 + Math.sin(clock * 0.2) * 0.55, right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  camera.position.set(Math.sin(a) * R, P.y + 3.6, Math.cos(a) * R);
  camera.up.set(0, 1, 0); camera.lookAt(new THREE.Vector3(0, P.y + 2.1, 0).addScaledVector(right, port ? 0 : -3.0));
  camera.fov = 45;
  if (port) camera.setViewOffset(innerWidth, H, 0, (0.5 - cy) * H, innerWidth, H); else if (camera.view && camera.view.enabled) camera.clearViewOffset();
  camera.updateProjectionMatrix();
  sky.position.copy(camera.position); mountains.position.set(0, P.y - 24, 0);
}
function placeFinish() {
  const D = fin.D; fin.obj = true;
  for (let i = obs.length - 1; i >= 0; i--) { const o = obs[i]; if ((o.type === 'deco' || o.type === 'ramp' || o.type === 'orb') && o.D > D - 70 && o.D < D + 500 && (o.type !== 'deco' || Math.abs(o.x) < 20)) { world.remove(o.mesh); obs.splice(i, 1); } }
  addObj('deco', finishGeo, 0, D, trackY(D), 1); orientRamp(obs[obs.length - 1].mesh, D); obs[obs.length - 1].mesh.rotation.x = 0;
  RZ.push({ D, x: 0, hw: 20, hl: 30 });
}
const lbKey = () => 'bassRider.lb.' + TRACKS[trackI].name, nameBox = document.getElementById('pname');
const lbGet = () => { try { return JSON.parse(localStorage.getItem(lbKey())) || []; } catch (e) { return []; } };
const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function lbHtml(list, me, n) { return list.slice(0, n).map((e, i) => '<div' + (i === me ? ' class="me"' : '') + '>' + (i + 1) + '. ' + esc(e.n) + ' &mdash; ' + e.s + '</div>').join('') || '<div>no results yet</div>'; }
const onlineGet = (track) => fetch('/api/scores?track=' + encodeURIComponent(track), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.top) || null).catch(() => null);
const onlinePost = (track, name, score) => fetch('/api/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ track, name, score }) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
function showLb() { const el = document.getElementById('lb'); el.style.display = MODE === 'track' ? '' : 'none'; const nm = TRACKS[trackI].name, head = (t) => '<b>' + t + ' &mdash; ' + esc(nm) + '</b>'; el.innerHTML = MODE === 'track' ? head('TOP') + lbHtml(lbGet(), -1, 5) : '';
  if (MODE === 'track') onlineGet(nm).then((top) => { if (top && MODE === 'track' && TRACKS[trackI].name === nm) el.innerHTML = head('ONLINE TOP') + lbHtml(top, -1, 5); }); }
/* музыка, вызов другу, счётчик */
const LISTEN_URL = 'https://distrokid.com/hyperfollow/ryda14/euphoria--parallax', GAME_URL = 'https://bassrider.xyz/';
const qs = new URLSearchParams(location.search), num = (n) => Math.floor(n).toLocaleString('en-US');
const CHAL = (() => { const b = parseInt(qs.get('beat'), 10); return b > 0 && b <= 3000000 ? { score: b, track: trackI } : null; })(); // ?track=0&beat=84000 — вызов от друга
const LIVE = location.protocol === 'https:' && !qs.get('manual') && !qs.get('seed'); // локальные проверки и запись рилсов не считаем
function stat(ev, place = '') { if (!LIVE) return; try { navigator.sendBeacon('/api/event', JSON.stringify({ ev, place, track: TRACKS[trackI].name })); } catch (e) { /* счётчик не должен мешать игре */ } }
document.querySelectorAll('[data-listen]').forEach((a) => { a.href = LISTEN_URL; a.addEventListener('click', () => stat('listen', state === 'paused' ? 'pause' : a.dataset.listen)); });
document.getElementById('iglink').addEventListener('click', () => stat('instagram', state === 'paused' ? 'pause' : 'menu'));
const shareBtn = document.getElementById('fshare');
shareBtn.onclick = async () => {
  const sc = Math.floor(score), url = GAME_URL + '?track=' + trackI + '&beat=' + sc, text = 'I scored ' + num(sc) + ' on ' + TRACKS[trackI].name + ' in Bass Rider. Beat me!';
  stat('share', 'finish');
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title: 'Bass Rider', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text + ' ' + url); shareBtn.textContent = 'Link copied!'; } catch (e) { window.prompt('Copy the link:', url); }
  setTimeout(() => { shareBtn.textContent = 'Challenge a friend'; }, 2000);
};
if (CHAL) { MODE = 'track'; chalEl.hidden = false; }
function showChal() { if (CHAL) chalEl.textContent = 'Beat ' + num(CHAL.score) + ' on ' + TRACKS[CHAL.track].name; }
showChal();
try { if (!sessionStorage.getItem('bassRider.seen')) { sessionStorage.setItem('bassRider.seen', '1'); stat('visit', CHAL ? 'challenge' : ''); } } catch (e) { stat('visit', CHAL ? 'challenge' : ''); }
const finBox = document.getElementById('fin'), fadeEl = document.getElementById('fade');
function showFinish() {
  state = 'finish'; const sc = Math.floor(score), list = lbGet(), nm = (nameBox.value.trim() || 'RIDER').toUpperCase().slice(0, 12);
  const e = { n: nm, s: sc, d: Date.now() }; list.push(e); list.sort((a, b) => b.s - a.s || a.d - b.d); const keep = list.slice(0, 10); try { localStorage.setItem(lbKey(), JSON.stringify(keep)); } catch (er) { /* нет хранилища */ }
  const me = keep.indexOf(e);
  document.getElementById('fscore').innerHTML = esc(TRACKS[trackI].name) + ' &mdash; ' + sc + (me === 0 ? '  NEW BEST!' : me > 0 ? '  #' + (me + 1) : '');
  stat('finish'); document.querySelector('#fin [data-listen]').innerHTML = '&#9834; Listen to ' + esc(TRACKS[trackI].name);
  document.getElementById('fchal').textContent = CHAL && CHAL.track === trackI ? (sc > CHAL.score ? 'Challenge beaten!' : num(CHAL.score - sc + 1) + ' more to win the challenge') : '';
  document.getElementById('fboard').innerHTML = lbHtml(keep, me, 10); finBox.classList.remove('hide'); hudEl.style.visibility = 'hidden';
  const tn = TRACKS[trackI].name; onlinePost(tn, nm, sc).then((d) => { if (d && d.top && state === 'finish') { document.getElementById('fboard').innerHTML = '<div>ONLINE TOP</div>' + lbHtml(d.top, d.rank, 10); if (d.rank !== null && d.rank >= 0) document.getElementById('fscore').innerHTML = esc(tn) + ' &mdash; ' + sc + '  ONLINE #' + (d.rank + 1); } });
}
let switching = false;
let nextPre = null;
const FALLBACK = () => ({ step: 0.1, dur: 120, env: Array.from({ length: 1200 }, (_, k) => 0.5 + 0.4 * Math.sin(k * 0.05)), onsets: Array.from({ length: 340 }, (_, k) => [k * 0.35, 3]) });
function preloadNext() { // следующий трек грузится заранее: смена без паузы и загрузки
  const i = (trackI + 1) % TRACKS.length, a = new Audio(TRACKS[i].mp3); a.loop = false; a.preload = 'auto'; a.load();
  nextPre = { i, a, p: fetch(TRACKS[i].json).then((r) => r.json()).catch(FALLBACK) };
}
async function nextTrack() { // free ride: трек закончился — сразу следующий, рельеф плавно перетекает в новый, без остановки
  if (switching) return; switching = true;
  if (!nextPre) preloadNext();
  const pre = nextPre, d = await pre.p; nextPre = null;
  audio = pre.a; audio.muted = muted; bindAudio(audio); try { audio.currentTime = 0; await audio.play(); } catch (e) { /* ждём действия игрока */ }
  trackI = pre.i; trackLbl.innerHTML = '&#9834; Ryda &mdash; ' + TRACKS[trackI].name; [...trackBox.children].forEach((b, j) => b.classList.toggle('on', j === trackI));
  useData(d, dist + 1000); tAbs = 0; beatIdx = 0; beatLoop = 0; orbPtr = 0; orbLoop = 0;
  for (const ch of chunks) fillChunk(ch, ch.D); // рельеф дальше точки перехода строится по новому профилю
  switching = false; preloadNext();
}
function updateRun(dt) {
  if (XB && dist / V > XB.t0 + XB.T + 8) { PROF = XB.B; LAT = XB.LB; XB = null; } // переход закончен, позади него старый профиль уже не нужен
  if (state !== 'play' || switching) return;
  if (MODE === 'track') {
    const du = isFinite(audio.duration) && audio.duration > 1 ? audio.duration : DUR, rem = du - audio.currentTime;
    if (!fin.D && audio.readyState > 1 && !audio.paused && rem < 9) fin.D = dist + clamp(spd * rem, 500, 2600);
    if (fin.D && !fin.obj && fin.D - dist < 430) placeFinish();
    if (fin.D && !fin.crossed && dist > fin.D) { fin.crossed = true; fin.t = 0; popText('FINISH!'); Mu.beat = 1; shake = 0.3; }
    if (fin.crossed) { fin.t += dt; spd = Math.max(0, spd - (60 + spd * 1.3) * dt); if (spd < 1 && fin.t > 1.5 || fin.t > 7) { spd = 0; showFinish(); } }
  }
}
const onEnded = (e) => { if (e.target !== audio || state !== 'play') return; if (MODE === 'free') nextTrack(); else if (!fin.D) fin.D = dist + 450; };
function bindAudio(a) { a.addEventListener('ended', onEnded); }
bindAudio(audio);
function tick(dt) {
  if (state === 'menu' && dataReady) { menuTick(dt); return; }
  if (camera.view && camera.view.enabled) camera.clearViewOffset(); // сдвиг кадра нужен только в мобильном меню
  points.visible = true; streaks.visible = true; hudEl.style.visibility = ''; pauseBtn.style.visibility = state === 'play' ? '' : 'hidden';
  if (state !== 'paused' && dataReady) {
    clock += dt; SKY_U.uTime.value = clock;
    const playing = state === 'play';
    updateMusic(dt, playing); updateWorld(dt, playing); updatePlayer(dt, playing); updateRun(dt); updateHeli(dt);
    updateCamera(dt); // никакой пульсации в бит: просто плавный полёт по трассе
    updateMeter(dt); hud.score.textContent = String(Math.floor(score)).padStart(7, '0'); hud.speed.textContent = Math.round(spd * 0.55) + ' KM/H' + (P.air ? '  AIR ' + P.airT.toFixed(1) + 's' : '');
  }
}

/* ───────────── UI ───────────── */
const overlay = document.getElementById('overlay'), msg = document.getElementById('msg'), muteBtn = document.getElementById('mute'), goBtn = document.getElementById('go');
async function startGame() {
  if (!dataReady) return;
  const fromMenu = state === 'menu';
  if (fromMenu) {
    if (isFinite(SEED)) seedRandom(SEED);
    resetGame();
    const at = new URLSearchParams(location.search).get('at'); // для проверки: ?at=cave | pipe | village | секунды трека
    const T = { cave: FORK_T * TDUR - 6, pipe: 0.762 * TDUR, village: 0.74 * TDUR, canyon: 0.46 * TDUR }[at] ?? parseFloat(at);
    if (isFinite(T)) { window.G.seek(T); /* G внутри модуля — гравитация */ P.y = trackY(dist); camY = P.y + 3.6; heliT = 99; }
  }
  try { audio.muted = muted; await audio.play(); } catch (e) { msg.textContent = 'Music failed to start: ' + e.message; }
  if (fromMenu) stat('start', MODE);
  state = 'play'; overlay.classList.add('hide', 'paused');
  if (fromMenu && isFinite(SEED)) seedRandom(SEED + 1);
}
function pauseGame() { if (state !== 'play') return; state = 'paused'; audio.pause(); overlay.classList.remove('hide'); overlay.classList.add('paused'); goBtn.textContent = '▶ Continue'; menuListen.innerHTML = '&#9834; Listen to ' + TRACKS[trackI].name; }
const menuListen = document.querySelector('[data-listen=menu]');
/* экран выбора персонажа */
const rname = document.getElementById('rname'), chips = document.getElementById('chips');
function showRider() {
  rname.textContent = riderKey === 'custom' ? 'CUSTOM' : LOOKS[riderKey].name.toUpperCase();
  chips.innerHTML = ''; for (const k of riderKeys()) { const b = document.createElement('button'); b.className = 'chip' + (k === riderKey ? ' on' : ''); b.textContent = k === 'custom' ? 'Custom' : LOOKS[k].name; b.onclick = () => { setRider(k); showRider(); }; chips.appendChild(b); }
}
function stepRider(d) { const ks = riderKeys(), i = (ks.indexOf(riderKey) + d + ks.length) % ks.length; setRider(ks[i]); showRider(); }
const pauseBtn = document.getElementById('pausebtn'); pauseBtn.hidden = false; pauseBtn.onclick = () => { if (state === 'play') pauseGame(); };
const fsBtn = document.getElementById('fs'), de = document.documentElement, standalone = navigator.standalone || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
if (!standalone && (de.requestFullscreen || de.webkitRequestFullscreen)) { fsBtn.hidden = false; fsBtn.onclick = () => { if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else (de.requestFullscreen || de.webkitRequestFullscreen).call(de); }; }
if (!standalone && /iPhone|iPad|iPod/.test(navigator.userAgent)) document.getElementById('iosHint').hidden = false;
document.getElementById('prev').onclick = () => stepRider(-1); document.getElementById('next').onclick = () => stepRider(1);
showRider();
goBtn.addEventListener('click', startGame); muteBtn.addEventListener('click', toggleMute);
function toggleMute() { muted = !muted; audio.muted = muted; muteBtn.innerHTML = muted ? '&#9834; off' : '&#9834; on'; }
addEventListener('keydown', (e) => {
  if (e.repeat) return; const k = e.code;
  if (state === 'menu' && (k === 'ArrowLeft' || k === 'ArrowRight')) { stepRider(k === 'ArrowLeft' ? -1 : 1); return; }
  if (k === 'ArrowLeft' || k === 'KeyA') input.left = true;
  else if (k === 'ArrowRight' || k === 'KeyD') input.right = true;
  else if (k === 'Space') { input.grab = true; e.preventDefault(); }
  else if (k === 'ArrowUp' || k === 'KeyW') { input.up = true; e.preventDefault(); }
  else if (k === 'ArrowDown' || k === 'KeyS') { input.down = true; e.preventDefault(); }
  else if (k === 'KeyM') toggleMute();
  else if (k === 'Escape' || k === 'KeyP') { if (state === 'play') pauseGame(); else if (state === 'paused') startGame(); }
  else if (k === 'Enter' && (state === 'menu' || state === 'paused') && !(e.target.closest && e.target.closest('a,button'))) startGame(); // Enter на ссылке или кнопке — обычный клик
});
addEventListener('keyup', (e) => {
  const k = e.code;
  if (k === 'ArrowLeft' || k === 'KeyA') input.left = false; else if (k === 'ArrowRight' || k === 'KeyD') input.right = false;
  else if (k === 'Space') input.grab = false;
  else if (k === 'ArrowUp' || k === 'KeyW') input.up = false;
  else if (k === 'ArrowDown' || k === 'KeyS') input.down = false;
});
addEventListener('blur', () => { input.left = input.right = input.grab = false; });
const touches = new Map();
function touchUpdate() { let s = 0, g = false, up = false, dn = false; for (const t of touches.values()) { const dy = t.y - t.y0; if (Math.abs(dy) > 28) t.f = dy < 0 ? 1 : -1; else if (Math.abs(dy) < 12) t.f = 0; if (t.f === 1) up = true; else if (t.f === -1) dn = true; else if (t.x < 0.4) s--; else if (t.x > 0.6) s++; else g = true; } input.touchSteer = clamp(s, -1, 1); input.touchGrab = g; input.tUp = up; input.tDown = dn; } // тап в середине — прыжок, бока — повороты; палец вверх/вниз от точки касания (в любом месте) — сальто, пока держишь
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; touches.set(e.pointerId, { x: e.clientX / innerWidth, y: e.clientY, y0: e.clientY, f: 0 }); touchUpdate(); });
canvas.addEventListener('pointermove', (e) => { const t = touches.get(e.pointerId); if (t) { t.x = e.clientX / innerWidth; t.y = e.clientY; touchUpdate(); } });
const tEnd = (e) => { touches.delete(e.pointerId); touchUpdate(); };
canvas.addEventListener('pointerup', tEnd); canvas.addEventListener('pointercancel', tEnd);

const trackLbl = document.getElementById('track'), trackBox = document.getElementById('tracks');
function loadTrack(i) { // выбор трека: музыка + форма трассы из её анализа
  trackI = i; try { localStorage.setItem(TRACK_KEY, String(i)); } catch (e) { /* нет хранилища */ }
  trackLbl.innerHTML = '&#9834; Ryda &mdash; ' + TRACKS[i].name; [...trackBox.children].forEach((b, j) => b.classList.toggle('on', j === i));
  audio.pause(); audio.src = TRACKS[i].mp3; audio.load(); dataReady = false; goBtn.textContent = 'loading…';
  return fetch(TRACKS[i].json).then((r) => r.json()).catch(() => ({ // запасной вариант без анализа
    step: 0.1, dur: 120, env: Array.from({ length: 1200 }, (_, k) => 0.5 + 0.4 * Math.sin(k * 0.05)),
    onsets: Array.from({ length: 340 }, (_, k) => [k * 0.35, 3]),
  })).then((d) => { useData(d); resetGame(); goBtn.textContent = '▶ Start'; nextPre = null; preloadNext(); });
}
const modeBtns = [...document.querySelectorAll('#modes button')];
function setMode(mo) { MODE = mo; try { localStorage.setItem('bassRider.mode', mo); } catch (e) { /* нет хранилища */ } modeBtns.forEach((b) => b.classList.toggle('on', b.dataset.m === mo)); trackBox.style.display = mo === 'track' ? '' : 'none'; showLb(); }
modeBtns.forEach((b) => { b.onclick = () => { if (state === 'menu') setMode(b.dataset.m); }; });
try { nameBox.value = localStorage.getItem('bassRider.name') || ''; } catch (e) { /* нет хранилища */ } nameBox.addEventListener('input', () => { try { localStorage.setItem('bassRider.name', nameBox.value); } catch (e) { /* нет хранилища */ } }); nameBox.addEventListener('keydown', (e) => e.stopPropagation()); nameBox.addEventListener('keyup', (e) => e.stopPropagation());
document.getElementById('fretry').onclick = () => { finBox.classList.add('hide'); state = 'menu'; startGame(); };
document.getElementById('fmenu').onclick = () => { finBox.classList.add('hide'); state = 'menu'; overlay.classList.remove('hide', 'paused'); goBtn.textContent = '▶ Start'; menuListen.innerHTML = '&#9834; Listen to Ryda'; resetGame(); showLb(); };
TRACKS.forEach((t, i) => { const b = document.createElement('button'); b.textContent = t.name; b.onclick = () => { if (state === 'menu' && i !== trackI) loadTrack(i).then(showLb); }; trackBox.appendChild(b); });
setMode(MODE); loadTrack(trackI).then(() => { showLb(); requestAnimationFrame(frame); });

window.G = { P, Mu, obs, input, mountains, camera, get state() { return state; }, set state(v) { state = v; }, get dist() { return dist; }, get t() { return tAbs; }, trackY, slopeAt,
  fly() { flyNext = 0; }, // отладка: запустить пролёт вертолёта
  get spd() { return spd; }, set spd(v) { spd = v; }, // отладка: скорость
  get forks() { return forks; },
  step(n = 30) { for (let i = 0; i < n; i++) tick(1 / 60); renderer.render(scene, camera); },
  bridge(force) { if (bridge) return bridge; if (force) { lastTrainSide = -1; spawnBridge(Math.ceil(dist + 600), 1); } return bridge; }, // отладка: мост сейчас
  endTrack() { audio.dispatchEvent(new Event('ended')); },
  finishNow() { MODE = 'track'; fin.D = dist + 500; },
  noTrain() { trainReset(); nextTrainD = 1e9; }, // отладка: убрать обычный поезд
  render() { renderer.render(scene, camera); }, // отладка: перерисовать кадр после ручной постановки камеры
  aur(v) { aurForce = !!v; }, train(force) { if (train) return train; if (force) { nextTrainD = 0; spawnTrain(); } return train; }, // отладка: сияние всегда / поезд сейчас
  seek(t) { tAbs = t; dist = t * V; spd = SPD_START + 40; P.intro = 0; P.crash = 0; P.y = trackY(dist); P.vy = 0; P.air = false; camY = P.y + 3.6; lookY = P.y; try { audio.currentTime = t % DUR; } catch (e) { /* нет */ } } };
