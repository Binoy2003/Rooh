/* Real-time 3D flowers: every petal is modelled, textured and able to open and close. */
import * as T from './vendor/three.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const out = t => 1 - (1 - clamp(t)) ** 3;
const soft = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const seeded = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const rnd = (a, b) => a + Math.random() * (b - a);

/* ---------- textures: petal on the left, plain colour swatches on the right ---------- */
const swatch = i => [0.91, 1 - (i + .5) / 8];
function atlas(paint, swatches, sharp = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 512 * sharp;
  const x = c.getContext('2d'); x.scale(sharp, sharp);
  paint(x, 412, 512);
  swatches.forEach((s, i) => { x.fillStyle = s; x.fillRect(420, i * 64, 92, 64); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4 * sharp;
  return t;
}
function petalPaint({ along, edge, edgeW = .3, vein, veins = 46, rib, ribW = 26, dots, dotTo = .62, dotN = 60, seed = 7 }) {
  return (x, w, h) => {
    const r = seeded(seed), y = v => h * (1 - v);
    let g = x.createLinearGradient(0, h, 0, 0);
    along.forEach(([s, c]) => g.addColorStop(s, c)); x.fillStyle = g; x.fillRect(0, 0, w, h);
    if (edge) for (const side of [0, 1]) {
      g = x.createLinearGradient(side ? w : 0, 0, side ? w * (1 - edgeW) : w * edgeW, 0);
      g.addColorStop(0, edge); g.addColorStop(1, edge.replace(/[\d.]+\)$/, '0)'));
      x.fillStyle = g; x.fillRect(0, 0, w, h * .88);
    }
    x.strokeStyle = vein;
    for (let i = 0; i < veins; i++) {
      const p = (i + r() * .7) / veins * w;
      x.globalAlpha = .12 + r() * .3; x.lineWidth = .8 + r() * 1.8;
      x.beginPath(); x.moveTo(p, h);
      x.bezierCurveTo(p + r() * 8 - 4, h * .66, p + r() * 8 - 4, h * .33, p + (p - w / 2) * .06, 0); x.stroke();
    }
    x.globalAlpha = 1;
    if (rib) {
      g = x.createLinearGradient(w / 2 - ribW, 0, w / 2 + ribW, 0);
      g.addColorStop(0, rib.replace(/[\d.]+\)$/, '0)')); g.addColorStop(.5, rib); g.addColorStop(1, rib.replace(/[\d.]+\)$/, '0)'));
      x.fillStyle = g; x.beginPath(); x.moveTo(w / 2 - ribW, h); x.lineTo(w / 2 - ribW * .5, h * .1); x.lineTo(w / 2 + ribW * .5, h * .1); x.lineTo(w / 2 + ribW, h); x.fill();
    }
    if (dots) for (let i = 0; i < dotN; i++) {
      const v = .1 + r() * (dotTo - .1), u = (r() - .5) * .72 * (1 - v * .4);
      x.globalAlpha = .55 + r() * .4; x.fillStyle = dots;
      x.beginPath(); x.ellipse(w * (.5 + u), y(v), 3 + r() * 3.4, 4 + r() * 5, 0, 0, TAU); x.fill();
    }
    x.globalAlpha = 1;
  };
}

/* ---------- geometry ---------- */
class Shape {
  constructor() { this.p = []; this.c = []; this.uv = []; this.d = []; this.i = []; }
  grid(nu, nv, f, delay = 0) {
    const o = this.d.length;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const [p, c, uv] = f(i / nu * 2 - 1, j / nv);
      this.p.push(...p); this.c.push(...c); this.uv.push(...uv); this.d.push(delay);
    }
    const w = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = o + j * w + i; this.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  }
  build() {
    const g = new T.BufferGeometry(), n = this.d.length, f = a => new T.BufferAttribute(new Float32Array(a), 3);
    g.setIndex(n > 65535 ? new T.BufferAttribute(new Uint32Array(this.i), 1) : new T.BufferAttribute(new Uint16Array(this.i), 1));
    g.setAttribute('position', f(this.c)); g.computeVertexNormals();
    const cn = g.getAttribute('normal').clone(), cp = g.getAttribute('position');
    g.setAttribute('position', f(this.p)); g.deleteAttribute('normal'); g.computeVertexNormals();
    g.setAttribute('aP', cp); g.setAttribute('aN', cn);
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('aD', new T.BufferAttribute(new Float32Array(this.d), 1));
    return g;
  }
}
/* A petal follows a curve: angle 0 points along the flower's axis, PI/2 is flat, more curls back. */
function spine(len, angle, nv, r0, z0) {
  const s = []; let r = r0, z = z0;
  for (let j = 0; j <= nv; j++) {
    const a = angle(j / nv); s.push([r, z, a]);
    const b = angle((j + .5) / nv); r += Math.sin(b) * len / nv; z += Math.cos(b) * len / nv;
  }
  return s;
}
function petal(shape, o) {
  const { az, len, width, open, shut, cup = .3, shutCup = .9, ruffle = 0, nu = 8, nv = 16, r0 = .02, z0 = 0, delay = 0, peak = .8, shutW = .6, phase = 0, skew = 0, blunt = .85 } = o;
  const A = spine(len, open, nv, r0, z0), B = spine(len, shut, nv, r0 * .8, z0), ca = Math.cos(az), sa = Math.sin(az);
  const put = (S, v, u, W, k, ruf) => {
    const [r, z, a] = S[Math.round(v * nv)];
    const h = k * W * u * u - .05 * W * Math.exp(-u * u * 30) + ruf * Math.sin(v * 15 + phase + u * 1.6) * Math.abs(u) ** 2.4 * Math.sin(v * Math.PI);
    const R = r - Math.cos(a) * h, Z = z + Math.sin(a) * h, L = u * W + skew * v * v * len;
    return [R * ca - L * sa, R * sa + L * ca, Z];
  };
  shape.grid(nu, nv, (u, v) => {
    const W = width * Math.sin(Math.PI * (.07 + .93 * v) ** peak) ** blunt;
    const w = Number.isFinite(W) ? Math.max(0, W) : 0;
    return [put(A, v, u, w, cup, ruffle), put(B, v, u, w * shutW, shutCup, 0), [.402 + u * .385, .005 + v * .99]];
  }, delay);
}
function tube(shape, pts, rad, sw, shut = p => p, seg = 5) {
  const uv = swatch(sw), n = pts.length - 1;
  shape.grid(seg, n, (u, v) => {
    const k = Math.round(v * n), p = pts[k], q = pts[Math.min(n, k + 1)], o = pts[Math.max(0, k - 1)];
    const t = new T.Vector3(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize();
    const a = new T.Vector3(Math.abs(t.x) > .8 ? 0 : 1, Math.abs(t.x) > .8 ? 1 : 0, 0).cross(t).normalize(), b = t.clone().cross(a);
    const r = typeof rad === 'function' ? rad(v) : rad, th = u * Math.PI;
    const P = [0, 1, 2].map(i => p[i] + (a.getComponent(i) * Math.cos(th) + b.getComponent(i) * Math.sin(th)) * r);
    return [P, shut(P), uv];
  }, .5);
}
function stamens(shape, { n, len, spread, thread, tip, tipLen = .1, pistil }) {
  const shut = p => [p[0] * .15, p[1] * .15, p[2] * .7];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + .35, ca = Math.cos(a), sa = Math.sin(a), L = len * (1 + .1 * Math.sin(i * 5));
    const at = t => { const r = .015 + spread * t ** 1.7; return [ca * r, sa * r, .03 + L * t * (1 - .18 * t)]; };
    tube(shape, [0, .25, .5, .75, 1].map(at), .0085, thread, shut, 4);
    const e = at(1), tx = -sa, ty = ca;
    tube(shape, [-1, -.6, 0, .6, 1].map(t => [e[0] + (tx * .75 + ca * .35) * t * tipLen / 2, e[1] + (ty * .75 + sa * .35) * t * tipLen / 2, e[2] + .012 - .02 * t * t]), v => .004 + .019 * Math.sin(v * Math.PI), tip, shut, 6);
  }
  if (pistil !== undefined) {
    tube(shape, [0, .3, .6, .85, 1, 1.03].map(t => [.05 * t * t, -.07 * t * t, .03 + len * 1.18 * t]), v => v > .75 ? .026 : .012, pistil, shut, 6);
  }
}

const lily = {
  'lily-white': {
    make() {
      const s = new Shape();
      for (let i = 0; i < 6; i++) petal(s, {
        az: i * TAU / 6 + (i % 2) * .06, len: 1.12, width: i % 2 ? .27 : .2, r0: .03, z0: i % 2 ? .012 : 0,
        open: v => .42 + .5 * v + 1.45 * soft((v - .35) / .65), shut: v => .2 - .28 * v,
        cup: .42, ruffle: .018, delay: i % 2 ? .35 : 0, phase: i * 2, peak: .86, nv: 20
      });
      stamens(s, { n: 6, len: .62, spread: .2, thread: 0, tip: 1, tipLen: .15, pistil: 2 });
      return s.build();
    },
    tex: () => atlas(petalPaint({
      along: [[0, '#a9c25c'], [.13, '#e3ebbb'], [.34, '#fdfdf8'], [1, '#ffffff']], vein: '#c9cfc4', rib: 'rgba(206,218,170,.5)', ribW: 22
    }), ['#dfe8b4', '#f08a12', '#a8c46a'])
  },
  'lily-pink': {
    make() {
      const s = new Shape(); let k = 0;
      [[6, 1.02, .25, 1.62, 0], [6, .92, .23, 1.3, .15], [6, .76, .19, .98, .32], [5, .58, .145, .66, .5], [4, .4, .1, .36, .65]].forEach(([n, len, width, to, d], ring) => {
        for (let i = 0; i < n; i++) petal(s, {
          az: i / n * TAU + ring * .52 + Math.sin(k * 3) * .08, len: len * (1 + .05 * Math.sin(k * 7)), width, r0: .02, z0: ring * .035,
          open: v => mix(.35, .1, ring / 4) + (to - .3) * soft(v * 1.5) + .75 * soft((v - .6) / .4), shut: v => .22 - .3 * v - ring * .02,
          cup: .34, ruffle: .022, delay: 1 - d - .35, phase: k++, nu: 7, nv: 14, peak: .84, skew: .05 * Math.sin(k * 2)
        });
      });
      return s.build();
    },
    tex: () => atlas(petalPaint({
      along: [[0, '#c9d08c'], [.1, '#f6c6cf'], [.4, '#f7a9bf'], [.75, '#fbccd9'], [1, '#ffeef2']], edge: 'rgba(255,247,249,.95)', edgeW: .32,
      vein: '#ef8fae', rib: 'rgba(233,104,146,.6)', ribW: 34, dots: '#cf3f70', dotN: 46, dotTo: .5
    }), ['#f3e6b8', '#c9682a', '#b9c97a'])
  },
  'lily-magenta': {
    make() {
      const s = new Shape();
      for (let i = 0; i < 6; i++) petal(s, {
        az: i * TAU / 6, len: 1.12, width: i % 2 ? .3 : .215, r0: .03, z0: i % 2 ? .012 : 0,
        open: v => .75 + .55 * v + 1.75 * soft((v - .38) / .62), shut: v => .2 - .28 * v,
        cup: .3, ruffle: .034, delay: i % 2 ? .35 : 0, phase: i * 1.7, peak: .84, nv: 20
      });
      stamens(s, { n: 6, len: .74, spread: .36, thread: 0, tip: 1, tipLen: .17, pistil: 2 });
      return s.build();
    },
    tex: () => atlas(petalPaint({
      along: [[0, '#d7d873'], [.09, '#d8437f'], [.35, '#c4125f'], [.75, '#d42d78'], [1, '#ee7fae']], edge: 'rgba(255,205,224,.95)', edgeW: .2,
      vein: '#8d0c45', rib: 'rgba(140,8,66,.6)', ribW: 26, dots: '#7a0637', dotN: 90, dotTo: .62
    }), ['#d9e27e', '#7c2f12', '#a9c957'])
  }
};
const sunflower = {
  make() {
    const s = new Shape();
    [[21, .66, .105, 1.5, 0], [21, .62, .1, 1.22, .3]].forEach(([n, len, width, to, d], ring) => {
      for (let i = 0; i < n; i++) {
        const j = Math.sin(i * 12.9 + ring * 4) * .5;
        petal(s, {
          az: (i + ring * .5 + j * .25) / n * TAU, len: len * (1 + j * .16), width, r0: .37, z0: -.03 + ring * .025,
          open: v => to - .15 + j * .2 + .42 * v * v, shut: v => .25 - 1.75 * v, cup: .55, shutCup: .8, delay: d + .3 * Math.abs(j), peak: .8, nu: 4, nv: 9, shutW: .9, phase: i, ruffle: .008
        });
      }
    });
    const shut = p => [p[0] * .86, p[1] * .86, p[2]];
    s.grid(28, 7, (u, v) => { const r = .43 * v, a = -u * Math.PI, p = [Math.cos(a) * r, Math.sin(a) * r, .1 - .13 * v ** 3 - .05 * Math.exp(-v * v * 9)]; return [p, shut(p), swatch(3)]; });
    const N = 330;
    for (let i = 0; i < N; i++) {
      const t = Math.sqrt((i + .5) / N), r = .415 * t, a = i * 2.39996, c = [Math.cos(a) * r, Math.sin(a) * r, .1 - .13 * t ** 3 - .05 * Math.exp(-t * t * 9)];
      const k = .0135 + .005 * t, h = .03 + .035 * soft((t - .45) * 2), sw = swatch(t < .32 ? 2 : t < .68 ? 0 : t < .86 ? 1 : 4);
      s.grid(4, 1, (u, v) => { const q = -u * Math.PI, e = k * (1 - v * .75), p = [c[0] * (1 + v * .05) + Math.cos(q) * e, c[1] * (1 + v * .05) + Math.sin(q) * e, c[2] + v * h]; return [p, shut(p), sw]; });
    }
    /* green cup behind the head */
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU, f = (u, v) => { const r = .2 + .38 * v, w = .09 * Math.sin(Math.PI * (.2 + .8 * v) ** .8) * u; return [r * Math.cos(a) - w * Math.sin(a), r * Math.sin(a) + w * Math.cos(a), -.11 + .03 * v]; };
      s.grid(2, 4, (u, v) => { const p = f(u, Math.min(v, .999)); return [p, p, swatch(5)]; });
    }
    return s.build();
  },
  tex: () => atlas(petalPaint({
    along: [[0, '#d9680a'], [.22, '#f79a0d'], [.6, '#ffbd1a'], [1, '#ffd84a']], vein: '#d97a08', veins: 34, rib: 'rgba(226,128,10,.4)', ribW: 22, edge: 'rgba(255,214,70,.5)', edgeW: .2
  }), ['#3d1a0c', '#8a4a12', '#6f6a22', '#2c1408', '#d98a1a', '#5f8f3c'])
};
/* tulips: three outer and three inner petals wrapped into a cup */
const tulip = (along, edge, vein, rib) => ({
  make() {
    const s = new Shape();
    for (let i = 0; i < 6; i++) {
      const inner = i % 2, lift = inner ? .02 : .12;
      petal(s, {
        az: i * TAU / 6 + .05 * Math.sin(i * 4), len: inner ? 1.06 : 1.02, width: inner ? .285 : .3, r0: .02, z0: inner ? .02 : 0,
        open: v => 1.45 * (1 - soft(v / .44)) + lift - .3 * soft((v - .35) / .4) + (inner ? .22 : .5) * soft((v - .74) / .26),
        shut: v => 1.15 * (1 - soft(v / .34)) - .26 * soft((v - .25) / .6),
        cup: .6, shutCup: .8, ruffle: .012, delay: inner ? .3 : 0, phase: i * 1.9, peak: 1.02, blunt: .62, nu: 14, nv: 26, shutW: .8
      });
    }
    stamens(s, { n: 6, len: .3, spread: .07, thread: 0, tip: 1, tipLen: .1, pistil: 2 });
    return s.build();
  },
  tex: () => atlas(petalPaint({ along, edge, edgeW: .3, vein, veins: 80, rib, ribW: 40, seed: 11 }), ['#e9e3a6', '#4a2438', '#b9cc78'], 2)
});
const tulips = {
  tulip: tulip([[0, '#f4eba8'], [.09, '#f3a3b6'], [.3, '#e23f7c'], [.7, '#ea5a8f'], [1, '#f9b3c9']], 'rgba(255,206,221,.85)', '#b81e5c', 'rgba(196,28,94,.45)'),
  'tulip-blush': tulip([[0, '#e4e9a4'], [.12, '#fbeee2'], [.45, '#fff4f3'], [.8, '#fcd3dd'], [1, '#f59dba']], 'rgba(250,176,200,.7)', '#eeb3c2', 'rgba(244,170,190,.45)'),
  'tulip-coral': tulip([[0, '#f8e27a'], [.12, '#fbb36a'], [.4, '#f4744f'], [.75, '#f88a68'], [1, '#ffd0a6']], 'rgba(255,214,160,.85)', '#d14a30', 'rgba(222,72,48,.4)')
};
/* leafy stems, one unit tall, turned from the petal's z axis to y */
function stem(kind) {
  const s = new Shape(), sun = kind === 'sunflower', turn = ([x, y, z]) => [x, z, -y];
  const add = (o, h) => {
    const t = new Shape(); petal(t, { ...o, shut: o.open, shutW: 1, shutCup: o.cup });
    const base = s.d.length;
    for (let i = 0; i < t.p.length; i += 3) { const q = turn(t.p.slice(i, i + 3)); q[1] += h; s.p.push(...q); s.c.push(...q); }
    s.uv.push(...t.uv); s.d.push(...t.d); s.i.push(...t.i.map(i => i + base));
  };
  const line = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [.035 * Math.sin(t * 3), t, .02 * Math.sin(t * 4)]; });
  tube(s, line, v => (sun ? .019 : .0125) * (1.15 - .4 * v), 0, p => p, 7);
  if (kind === 'tulip') for (let i = 0; i < 3; i++) add({ az: i * 2.5 + .5, len: .74 - i * .1, width: .075, r0: .01, cup: 1.1, ruffle: .012, open: v => .16 + .2 * v + .95 * soft((v - .5) / .5), nu: 8, nv: 18, peak: .72, phase: i * 2 }, .01 + i * .035);
  else if (sun) for (let i = 0; i < 6; i++) add({ az: i * 2.4 + .4, len: .3 - i * .022, width: .105 - i * .007, r0: .01, cup: .28, ruffle: .012, open: v => .75 + 1.35 * v, nu: 6, nv: 10, peak: .55, phase: i }, .2 + i * .11);
  else for (let i = 0; i < 13; i++) add({ az: i * 2.4, len: .27 - i * .009, width: .027, r0: .008, cup: .5, open: v => .55 + 1.25 * v, nu: 4, nv: 9, peak: .7, phase: i }, .12 + i * .062);
  return s.build();
}
function leaf() {
  const s = new Shape(), open = v => 1.25 + .5 * v;
  petal(s, { az: 0, len: 1, width: .17, r0: 0, open, shut: open, shutW: 1, cup: .55, shutCup: .55, ruffle: .02, nu: 6, nv: 12, peak: .72 });
  return s.build();
}
const leafTex = (a, b, c, st) => () => atlas(petalPaint({ along: [[0, a], [.5, b], [1, c]], vein: '#24511f', veins: 26, rib: 'rgba(190,214,130,.75)', ribW: 9 }), [st]);
const spec = {
  sunflower, ...lily, ...tulips,
  'stem-sunflower': { make: () => stem('sunflower'), tex: leafTex('#3f7430', '#4f8a3a', '#6ba24b', '#6f9a45') },
  'stem-tulip': { make: () => stem('tulip'), tex: leafTex('#5d8f52', '#6fa262', '#93bd7c', '#8fb768') },
  leaf: { make: leaf, tex: leafTex('#2f6a2c', '#43853a', '#6da751', '#6a9b4a') },
  'stem-lily': { make: () => stem('lily'), tex: leafTex('#3b7431', '#4b8c3d', '#74ad57', '#6a9b4a') }
};
const cache = {};
const part = k => cache[k] ||= { geo: spec[k].make(), tex: spec[k].tex() };

/* ---------- materials ---------- */
const HEAD = 'attribute vec3 aP; attribute vec3 aN; attribute float aD; attribute float aOpen; uniform float uT;\nfloat opened(){ return smoothstep(aD*.45, aD*.45+.55, aOpen); }\n';
const patch = (m, time, glow) => {
  m.onBeforeCompile = s => {
    s.uniforms.uT = time;
    s.vertexShader = HEAD + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(aN, normal, opened()));')
      .replace('#include <begin_vertex>', `vec3 transformed = mix(aP, position, opened());
        float far = length(position.xy);
        transformed.z += sin(uT*1.7 + position.x*4. + position.y*3. + instanceMatrix[3].x*5.) * .014 * far * far * aOpen;`);
    /* light passing through thin petals */
    if (glow) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => `petal${glow}`;
  return m;
};
export function pool(scene, kind, cap, time, shadow) {
  const { geo, tex } = part(kind), g = new T.BufferGeometry();
  g.setIndex(geo.index); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  const open = new T.InstancedBufferAttribute(new Float32Array(cap).fill(1), 1); open.setUsage(T.DynamicDrawUsage);
  g.setAttribute('aOpen', open);
  const leaf = /stem|leaf/.test(kind);
  const m = patch(new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide, roughness: leaf ? .55 : .62, metalness: 0 }), time, leaf ? .04 : kind === 'lily-white' ? .16 : kind.startsWith('tulip') ? .13 : .09);
  const mesh = new T.InstancedMesh(g, m, cap);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0;
  if (shadow) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = patch(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), time, 0);
    mesh.customDepthMaterial.customProgramCacheKey = () => 'petal-depth';
  }
  scene.add(mesh);
  return { mesh, begin() { mesh.count = 0; }, add(mat, o) { mesh.setMatrixAt(mesh.count, mat); open.array[mesh.count++] = o; }, end() { mesh.instanceMatrix.needsUpdate = true; open.needsUpdate = true; } };
}

/* ---------- a canvas that only works while it is on screen ---------- */
export function stage(canvas, { fov, build, still, sharp }) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(fov, 1, .1, 60), time = { value: 0 };
  let dpr = Math.min(devicePixelRatio || 1, sharp || (small ? 1.75 : 2)), id = 0, last = 0, frame = 0, slow = 0, on = false;
  const update = build({ scene, cam, time, small, r });
  const draw = dt => { time.value += dt; if (frame++ % 2 === 0) r.shadowMap.needsUpdate = true; update(time.value, dt); r.render(scene, cam); };
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    r.setPixelRatio(dpr); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); frame = 0; draw(0);
  };
  const loop = t => {
    if (!on) { id = 0; return; }
    const ms = last ? t - last : 16; last = t;
    /* drop resolution a step if the phone cannot keep up */
    if (ms > 38 && ms < 200) slow++; else slow = Math.max(0, slow - .5);
    if (slow > 45 && dpr > 1) { dpr = Math.max(1, dpr - .35); slow = 0; size(); }
    draw(Math.min(.05, ms / 1000)); id = requestAnimationFrame(loop);
  };
  new ResizeObserver(size).observe(canvas); size();
  if (!still) new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !id) { last = 0; id = requestAnimationFrame(loop); } }, { rootMargin: '80px' }).observe(canvas);
  return { scene, cam, draw };
}
const sun = (scene, pos, box, k = 2.7, size = 1024) => {
  const l = new T.DirectionalLight('#fff1dc', k); l.position.set(...pos); l.castShadow = true;
  l.shadow.mapSize.set(size, size); Object.assign(l.shadow.camera, { left: -box, right: box, top: box, bottom: -box, near: .1, far: 40 });
  l.shadow.bias = -.0012; l.shadow.normalBias = .02; l.shadow.radius = 3; l.shadow.intensity = .62;
  scene.add(l, l.target); return l;
};

/* ---------- wreath around the portrait ---------- */
const S = 'sunflower', W = 'lily-white', P = 'lily-pink', M = 'lily-magenta';
const ring = [[S, .54], [P, .43], [W, .42], [M, .47], [S, .43], [P, .45], [M, .4], [W, .46], [S, .52], [M, .44], [P, .44], [W, .42], [S, .42], [M, .46], [P, .4], [W, .43]];
export function wreath(canvas, still) {
  return stage(canvas, {
    fov: 24, still,
    build({ scene, cam, time }) {
      cam.position.z = 9.4;
      scene.add(new T.HemisphereLight('#fff4f8', '#c97a9c', 1.25)); sun(scene, [-3.6, 4.6, 4.6], 3);
      const pools = {}; for (const k of [S, W, P, M]) pools[k] = pool(scene, k, ring.length, time, true);
      const leaves = pool(scene, 'leaf', 40, time, true);
      const m = new T.Matrix4(), g = new T.Matrix4(), v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), one = new T.Vector3(1, 1, 1);
      let px = 0, py = 0, tx = 0, ty = 0, sp = scrollY;
      if (!still && matchMedia('(hover:hover)').matches) addEventListener('pointermove', ev => { tx = ev.clientX / innerWidth - .5; ty = ev.clientY / innerHeight - .5; }, { passive: true });
      return (t, dt) => {
        px += (tx - px) * Math.min(1, dt * 3); py += (ty - py) * Math.min(1, dt * 3); sp += (scrollY - sp) * Math.min(1, dt * 7);
        const roll = still ? 0 : sp * .0011 + Math.sin(t * .22) * .05;
        g.compose(v.set(0, 0, 0), q.setFromEuler(e.set(py * .32 + sp * .0004, px * .42 + Math.sin(t * .5) * .05, -roll)), one);
        for (const k in pools) pools[k].begin(); leaves.begin();
        for (let i = 0; i < 40; i++) {
          const a = i / 40 * TAU, s = still ? 1 : out((t - .1 - i * .018) / 1.1), k = i % 3;
          e.set(0, 0, a + [.5, -.45, .05][k] + Math.sin(t * .8 + i) * .035);
          m.compose(v.set(Math.cos(a) * 1.21, Math.sin(a) * 1.21, -.34 - k * .03), q.setFromEuler(e), sc.setScalar([.68, .64, .56][k] * s + .0001)); leaves.add(m.premultiply(g), 1);
        }
        ring.forEach(([k, s], i) => {
          const a = Math.PI / 2 - i / ring.length * TAU, b = i * .1, grow = still ? 1 : out((t - .15 - b) / 1.1), op = still ? 1 : soft((t - .55 - b) / 2.3);
          const R = 1.33 + (i % 2 ? .07 : -.03), tilt = k === S ? .3 : .42, w = Math.sin(t * .9 + i * 1.7) * .06;
          e.set(-Math.sin(a) * tilt + w, Math.cos(a) * tilt + w * .8, i * 1.3 + (1 - op) * 1.2, 'YXZ');
          m.compose(v.set(Math.cos(a) * R, Math.sin(a) * R, k === S ? -.2 : k === P ? .16 : [.08, .3][i % 2]), q.setFromEuler(e), sc.setScalar(s * mix(.45, 1, op) * grow + .0001));
          e.order = 'XYZ'; pools[k].add(m.premultiply(g), op * (still ? 1 : .96 + .04 * Math.sin(t * 1.1 + i)));
        });
        for (const k in pools) pools[k].end(); leaves.end();
      };
    }
  });
}

/* ---------- tulips around the closing portrait ---------- */
/* x, depth, height, lean, colour: tall at the sides, low across the front */
const bed = [
  [-1.2, -.35, 2.02, .1, 1], [1.2, -.35, 1.96, -.11, 0], [-.98, -.1, 2.3, .05, 0], [1.0, -.12, 2.22, -.05, 2],
  [-1.3, .1, 1.46, .16, 2], [1.32, .1, 1.5, -.17, 1], [-1.02, .3, 1.66, .07, 1], [1.05, .28, 1.62, -.07, 0],
  [-1.2, .5, 1.0, .15, 0], [1.2, .5, 1.04, -.14, 2], [-.84, .58, 1.14, .05, 2], [.86, .56, 1.16, -.05, 1],
  [-.6, .78, .7, .07, 0], [.6, .8, .74, -.07, 0], [-.3, .92, .52, .04, 1], [.31, .94, .5, -.04, 2], [0, 1.02, .6, 0, 0]
];
export function tulipBed(canvas, still) {
  return stage(canvas, {
    fov: 24, still, sharp: 3,
    build({ scene, cam, time }) {
      cam.position.set(0, .1, 7.4); cam.lookAt(0, 0, 0);
      scene.add(new T.HemisphereLight('#fff2f7', '#a35a80', 1.35)); sun(scene, [-3.4, 4.8, 5], 2.4, 2.9, 2048);
      const kinds = Object.keys(tulips), heads = kinds.map(k => pool(scene, k, bed.length, time, true)), stems = pool(scene, 'stem-tulip', bed.length, time, true);
      const m = new T.Matrix4(), v = new T.Vector3(), sc = new T.Vector3(), q = new T.Quaternion(), a = new T.Quaternion(), b = new T.Quaternion(), e = new T.Euler();
      let px = 0, tx = 0;
      if (!still && matchMedia('(hover:hover)').matches) addEventListener('pointermove', ev => { tx = ev.clientX / innerWidth - .5; }, { passive: true });
      return (t, dt) => {
        px += (tx - px) * Math.min(1, dt * 2.5);
        heads.forEach(h => h.begin()); stems.begin();
        bed.forEach(([x, z, h, lean, k], i) => {
          const s = t - .3 - (i * 7 % bed.length) * .09, up = still ? 1 : out(s / 1.8), size = still ? 1 : out((s - .5) / 1.4), op = still ? 1 : soft((s - 1.3) / 2.2);
          const wind = Math.sin(t * 1.05 + x * 1.4 + i) * .022 + Math.sin(t * 2.1 + i * 2) * .008 - px * .09;
          q.setFromEuler(e.set(0, 0, lean + wind)); b.copy(q).multiply(a.setFromEuler(e.set(0, i * 1.9, 0)));
          const w = .75 + h * .22;
          m.compose(v.set(x * .93, -1.62, z), b, sc.set(w * mix(.4, 1, up), h * up + .0001, w * mix(.4, 1, up))); stems.add(m, 1);
          v.set(.035 * Math.sin(3), .985, .02 * Math.sin(4)).applyMatrix4(m);
          /* stand the cup upright, tip it a little towards the viewer, then turn it on its own axis */
          b.copy(q).multiply(a.setFromEuler(e.set(-Math.PI / 2 + .3 + .1 * Math.sin(i * 3), 0, 0))).multiply(a.setFromEuler(e.set(0, 0, i * 1.3 + wind)));
          m.compose(v, b, sc.setScalar((.4 + .035 * Math.sin(i * 5)) * mix(.6, 1, op) * size + .0001));
          heads[k].add(m, op * (still ? 1 : .9 + .1 * Math.sin(t * .7 + i)));
        });
        heads.forEach(h => h.end()); stems.end();
      };
    }
  });
}

/* ---------- the garden ---------- */
export function garden(canvas, still) {
  const plants = []; let camera, dims, now = 0, awake = still, cap;
  const add = (kind, x, z, delay = 0) => {
    const h = (kind === S ? rnd(1.3, 1.75) : rnd(.95, 1.4));
    plants.push({ kind, x, z, h, yaw: rnd(-.35, .35), spin: rnd(0, TAU), nod: rnd(.05, .25), born: now + delay, ph: rnd(0, TAU) });
    const alive = plants.filter(p => !p.gone); if (alive.length > cap) alive[0].gone = now;
  };
  const half = z => Math.tan(camera.fov * Math.PI / 360) * (camera.position.z - z) * camera.aspect;
  const st = stage(canvas, {
    fov: 34, still,
    build({ scene, cam, time, small }) {
      camera = cam; cap = small ? 20 : 34;
      cam.position.set(0, 1.55, 7); cam.lookAt(0, 1.08, 0); cam.aspect = canvas.clientWidth / canvas.clientHeight || 1;
      scene.fog = new T.Fog('#ffd9c9', 8, 23);
      scene.add(new T.HemisphereLight('#ffeaf1', '#7f9a55', 1.7));
      const light = sun(scene, [-5, 7, 6], small ? 4 : 7, 2.7, small ? 1024 : 2048);
      light.target.position.set(0, 0, 0);
      const bump = (x, z) => .07 * Math.sin(x * .9 + z * .5) + .05 * Math.sin(x * 2.1 - z * 1.3) + clamp((-z - 3) / 10) * .35 * Math.sin(x * .35 + 1);
      const ground = new T.PlaneGeometry(46, 32, 60, 40); ground.rotateX(-Math.PI / 2); ground.translate(0, 0, -11);
      const gp = ground.attributes.position; for (let i = 0; i < gp.count; i++) gp.setY(i, bump(gp.getX(i), gp.getZ(i))); ground.computeVertexNormals();
      const gm = new T.Mesh(ground, new T.MeshLambertMaterial({ color: '#5d8a3c' })); gm.receiveShadow = true; scene.add(gm);

      /* grass */
      const B = new T.BufferGeometry();
      B.setAttribute('position', new T.BufferAttribute(new Float32Array([-.012, 0, 0, .012, 0, 0, -.008, .5, .03, .008, .5, .03, 0, 1, .16]), 3));
      B.setAttribute('normal', new T.BufferAttribute(new Float32Array([0, 1, .2, 0, 1, .2, 0, 1, .2, 0, 1, .2, 0, 1, .2]), 3)); B.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
      const n = small ? 7000 : 15000, gmat = new T.MeshLambertMaterial({ side: T.DoubleSide });
      gmat.onBeforeCompile = s => {
        s.uniforms.uT = time;
        s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; vec4 o = instanceMatrix[3];
          transformed.z += (sin(uT*1.3 + o.x*1.1 + o.z*.7)*.22 + sin(uT*2.9 + o.x*3.)*.06) * position.y*position.y;`)
          .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb *= .55 + .6*position.y;');
      };
      const grass = new T.InstancedMesh(B, gmat, n), m = new T.Matrix4(), v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), col = new T.Color();
      const wide = small ? 1.5 : 2.6;
      for (let i = 0; i < n; i++) {
        const z = 4.2 - 15 * Math.random() ** 1.5, x = (Math.random() * 2 - 1) * (7.4 - z) * .32 * wide, h = rnd(.16, .4);
        grass.setMatrixAt(i, m.compose(v.set(x, bump(x, z) - .01, z), q.setFromEuler(e.set(0, rnd(-.9, .9), rnd(-.2, .2))), sc.set(1.1, h, 1)));
        grass.setColorAt(i, col.setHSL(rnd(.24, .31), rnd(.45, .62), rnd(.2, .33)));
      }
      grass.frustumCulled = false; grass.receiveShadow = true; scene.add(grass);

      const heads = {}; for (const k of [S, W, P, M]) heads[k] = pool(scene, k, cap + 6, time, true);
      const st = { sun: pool(scene, 'stem-sunflower', cap + 6, time, true), lily: pool(scene, 'stem-lily', cap + 6, time, true) };
      const top = new T.Matrix4(), hq = new T.Quaternion();
      return (t, dt) => {
        if (!awake) return; now += dt;
        for (const k in heads) heads[k].begin(); st.sun.begin(); st.lily.begin();
        for (let i = plants.length - 1; i >= 0; i--) {
          const p = plants[i]; if (p.gone !== undefined && now - p.gone > .8) { plants.splice(i, 1); continue; }
          const a = still ? 99 : now - p.born; if (a < 0) continue;
          const bye = p.gone === undefined ? 1 : 1 - soft((now - p.gone) / .8), up = out(a / 1.9) * bye, size = out((a - .5) / 1.5) * bye, op = soft((a - 1.5) / 2.4), isSun = p.kind === S;
          const wind = Math.sin(t * 1.1 + p.x * .8 + p.ph * .3) * .035 + Math.sin(t * 2.3 + p.ph) * .012;
          e.set(wind * .5, p.yaw, -wind); q.setFromEuler(e);
          m.compose(v.set(p.x, bump(p.x, p.z) - .02, p.z), q, sc.set(p.h * mix(.5, 1, up), p.h * up + .0001, p.h * mix(.5, 1, up)));
          (isSun ? st.sun : st.lily).add(m, 1);
          v.set(.035 * Math.sin(3), 1, .02 * Math.sin(4)).applyMatrix4(m);
          e.set((isSun ? -.02 : -.12) - p.nod * (isSun ? .3 : 1) + (1 - op) * -.9 + wind * 1.5, p.yaw * 1.6, isSun ? 0 : p.spin, 'YXZ'); hq.setFromEuler(e); e.order = 'XYZ';
          const hs = (isSun ? .34 : .37) * size * mix(.55, 1, op) + .0001;
          if (isSun) { sc.set(0, 0, .035).applyQuaternion(hq); v.add(sc); }
          top.compose(v, hq, sc.setScalar(hs)); heads[p.kind].add(top, op);
        }
        for (const k in heads) heads[k].end(); st.sun.end(); st.lily.end();
      };
    }
  });
  /* choose the emptiest of a few random spots, measured the way the eye sees them */
  const free = (near, back) => {
    let best, far = -1;
    for (let i = 0; i < 26; i++) {
      const z = rnd(back, near), sx = rnd(-.9, .9), wide = Math.min(2.6, 1.6 * camera.aspect);
      const d = Math.min(9, ...plants.map(p => Math.hypot((p.x / half(p.z) - sx) * wide, (p.z - z) * .22)));
      if (d > far) { far = d; best = [sx * half(z), z]; }
    }
    return best;
  };
  const n = camera.aspect < .9 ? 10 : 20, order = [S, W, M, P];
  for (let i = 0; i < n; i++) add(order[i % 4], ...free(2.3, -3.2), i * .14);
  const redraw = () => { if (still) st.draw(0); };
  redraw();
  return {
    wake() { awake = true; },
    plant(kind) { add(kind, ...free(2, .2)); redraw(); },
    plantAt(kind, nx, ny) {
      const v = new T.Vector3(nx, ny, .5).unproject(camera).sub(camera.position), s = v.y < -.01 ? -camera.position.y / v.y : 9;
      const z = clamp(camera.position.z + v.z * s, -4, 2.2); add(kind, nx * half(z), z); redraw();
    }
  };
}
