/**
 * The view out of the window, rendered with three.js in the POV observer's momentary rest frame.
 *
 * Physics applied (c = 1, observer velocity β relative to the Station / the stars):
 *  - Aberration: a star in Station-frame direction n appears in direction
 *      n′ = [n + ((γ−1)(n·û) + γβ) û] / (γ (1 + β n·û))
 *    so the sky crowds towards the direction of motion.
 *  - Doppler shift: received/emitted frequency D = γ (1 + β n·û); star colour uses temperature D·T.
 *  - Searchlight effect: brightness scales as D³.
 *  - Light delay: planets, ships and the Station are drawn where the light now arriving left
 *    them (the past light cone), seen from the observer's frame.
 * Mapping from the 2D physics plane (x, y) to three.js: (x, 0, −y), with +y up out of the plane.
 */
import * as THREE from 'three';
import { boostEvent, dopplerFactor, transformVelocity } from '../physics/lorentz';
import type { View } from '../physics/view';
import { OBSERVERS, OBSERVER_IDS, ageAt, type ObserverId, type World } from '../physics/world';
import type { Place } from '../model/places';
import { planetSprite } from './nebula';
import { dopplerRgb, fmt, fmtSpeed, mulberry32, THEME } from './theme';
import { labHeading } from './scene';
import { chamfer } from './map';
import { beginLabelFrame, placeLabel, type Rect } from './labels';

const STAR_COUNT = 7000;
const SKY_R = 4000;

const GLSL_COMMON = /* glsl */ `
vec3 aberrate(vec3 n, vec3 b, float g) {
  float bl = length(b);
  if (bl < 1e-6) return n;
  vec3 u = b / bl;
  float nu = dot(n, u);
  return normalize((n + ((g - 1.0) * nu + g * bl) * u) / (g * (1.0 + bl * nu)));
}
// Tanner Helland's blackbody approximation, T in kelvin
vec3 blackbody(float T) {
  float t = clamp(T, 1000.0, 40000.0) / 100.0;
  float r = t <= 66.0 ? 1.0 : clamp(1.29293618606 * pow(t - 60.0, -0.1332047592), 0.0, 1.0);
  float g = t <= 66.0 ? clamp(0.390081578769 * log(t) - 0.631841443788, 0.0, 1.0)
                      : clamp(1.12989086089 * pow(t - 60.0, -0.0755148492), 0.0, 1.0);
  float b = t >= 66.0 ? 1.0 : (t <= 19.0 ? 0.0 : clamp(0.543206789110 * log(t - 10.0) - 1.19625408914, 0.0, 1.0));
  return vec3(r, g, b);
}
`;

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`;

const SKY_FRAG = /* glsl */ `
uniform vec3 beta;
uniform float gamma;
uniform vec3 colA;
uniform vec3 colB;
uniform vec3 colC;
varying vec3 vDir;
${GLSL_COMMON}
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
void main() {
  vec3 np = normalize(vDir);
  // where in the Station frame this light came from (inverse aberration)
  vec3 n = aberrate(np, -beta, gamma);
  float D = 1.0 / (gamma * (1.0 - dot(np, beta)));
  vec3 q = n * 2.2;
  float w = fbm(q + vec3(1.7, 9.2, 3.1));
  float d = fbm(q + 2.0 * vec3(w, fbm(q + 4.0), w * 0.5));
  float h = fbm(q * 0.6 + 7.0);
  float dens = smoothstep(0.42, 0.85, d);
  float band = exp(-pow(n.y * 3.2 + 0.25 * sin(n.x * 3.0), 2.0)); // a galactic band near the plane
  vec3 col = mix(mix(colA, colB, smoothstep(0.35, 0.6, h)), colC, smoothstep(0.55, 0.8, h));
  vec3 base = col * dens * (0.35 + 0.65 * band) * 0.55 + vec3(0.05, 0.03, 0.10) * band * 0.6;
  vec3 tint = blackbody(6500.0 * D) / blackbody(6500.0);
  float bright = clamp(pow(D, 2.5), 0.0, 8.0);
  gl_FragColor = vec4(base * tint * bright + vec3(0.016, 0.01, 0.035), 1.0);
}
`;

const STAR_VERT = /* glsl */ `
attribute vec3 dir;
attribute float temp;
attribute float mag;
uniform vec3 beta;
uniform float gamma;
uniform float pixelRatio;
varying vec3 vColor;
varying float vAlpha;
${GLSL_COMMON}
void main() {
  vec3 np = aberrate(dir, beta, gamma);
  float D = gamma * (1.0 + dot(dir, beta));
  float bright = mag * pow(D, 3.0);
  vColor = blackbody(temp * D);
  vAlpha = clamp(bright * 1.4, 0.0, 1.0);
  gl_PointSize = clamp(1.1 + 2.6 * sqrt(bright), 1.0, 10.0) * pixelRatio;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(np * ${SKY_R.toFixed(1)}, 1.0);
  gl_Position = p;
}
`;

const STAR_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  float a = smoothstep(0.5, 0.0, r);
  a = a * a;
  gl_FragColor = vec4(vColor, vAlpha * a);
}
`;

function glowTexture(color: string, kind: 'ship' | 'station'): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.12, 'rgba(255,255,255,0.9)');
  grd.addColorStop(0.3, color + 'aa');
  grd.addColorStop(1, color + '00');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(255,255,255,0.8)';
  g.lineWidth = 2;
  if (kind === 'station') {
    g.beginPath();
    g.arc(S / 2, S / 2, 16, 0, Math.PI * 2);
    g.stroke();
  } else {
    // a little spike flare
    g.globalAlpha = 0.5;
    g.beginPath();
    g.moveTo(S / 2 - 40, S / 2);
    g.lineTo(S / 2 + 40, S / 2);
    g.moveTo(S / 2, S / 2 - 22);
    g.lineTo(S / 2, S / 2 + 22);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const to3 = (x: number, y: number, z = 0) => new THREE.Vector3(x, z, -y);

export interface CockpitHudInfo {
  speed: number;
  gamma: number;
  heading: THREE.Vector3;
}

export class CockpitScene {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(70, 1, 0.01, 20000);
  private skyMat: THREE.ShaderMaterial;
  private starMat: THREE.ShaderMaterial;
  private bodies = new Map<ObserverId, THREE.Sprite>();
  private planets = new Map<string, THREE.Sprite>();
  private dust: THREE.LineSegments;
  private dustBase: Float32Array;
  /** Current camera yaw (radians, about +y) and the user's look offsets. */
  private yaw = 0;
  private yawInit = false;
  lookYaw = 0;
  lookPitch = 0;
  private last = performance.now();

  constructor(canvas: HTMLCanvasElement, seedColors: [string, string, string]) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x05030d);

    const uniforms = { beta: { value: new THREE.Vector3() }, gamma: { value: 1 } };
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        ...uniforms,
        colA: { value: new THREE.Color(seedColors[0]) },
        colB: { value: new THREE.Color(seedColors[1]) },
        colC: { value: new THREE.Color(seedColors[2]) },
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(SKY_R * 1.5, 64, 32), this.skyMat);
    sky.frustumCulled = false;
    sky.renderOrder = -2;
    this.scene.add(sky);

    // stars: fixed in the Station frame at infinity, concentrated along a band near the plane
    const rnd = mulberry32(42);
    const dir = new Float32Array(STAR_COUNT * 3);
    const temp = new Float32Array(STAR_COUNT);
    const mag = new Float32Array(STAR_COUNT);
    for (let i = 0; i < STAR_COUNT; i++) {
      let v: THREE.Vector3;
      if (i % 2 === 0) {
        const a = rnd() * Math.PI * 2;
        const h = (rnd() + rnd() + rnd() - 1.5) * 0.18;
        v = new THREE.Vector3(Math.cos(a), h, Math.sin(a)).normalize();
      } else {
        const z = rnd() * 2 - 1;
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(1 - z * z);
        v = new THREE.Vector3(r * Math.cos(a), z, r * Math.sin(a));
      }
      dir.set([v.x, v.y, v.z], i * 3);
      const tr = rnd();
      temp[i] = tr > 0.93 ? 12000 + rnd() * 20000 : tr > 0.6 ? 6000 + rnd() * 4000 : 3000 + rnd() * 3000;
      mag[i] = Math.pow(rnd(), 3.2) * 0.9 + 0.04;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STAR_COUNT * 3), 3));
    geo.setAttribute('dir', new THREE.BufferAttribute(dir, 3));
    geo.setAttribute('temp', new THREE.BufferAttribute(temp, 1));
    geo.setAttribute('mag', new THREE.BufferAttribute(mag, 1));
    this.starMat = new THREE.ShaderMaterial({
      uniforms: { ...uniforms, pixelRatio: { value: this.renderer.getPixelRatio() } },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(geo, this.starMat);
    stars.frustumCulled = false;
    stars.renderOrder = -1;
    this.scene.add(stars);

    for (const id of OBSERVER_IDS) {
      const info = OBSERVERS[id];
      const mat = new THREE.SpriteMaterial({ map: glowTexture(info.color, info.kind), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const s = new THREE.Sprite(mat);
      this.bodies.set(id, s);
      this.scene.add(s);
    }

    // interstellar dust, at rest relative to the Station: streams past and shows your speed
    const N = 500;
    const r2 = mulberry32(9);
    this.dustBase = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) this.dustBase.set([r2() * 4 - 2, (r2() * 2 - 1) * 0.6, r2() * 4 - 2], i * 3);
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    this.dust = new THREE.LineSegments(dg, new THREE.LineBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }

  setPlaces(places: Place[]) {
    for (const s of this.planets.values()) {
      this.scene.remove(s);
      (s.material as THREE.SpriteMaterial).map?.dispose();
      s.material.dispose();
    }
    this.planets.clear();
    for (const p of places) {
      const tex = new THREE.CanvasTexture(planetSprite(p));
      tex.colorSpace = THREE.SRGBColorSpace;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      s.userData.place = p;
      this.planets.set(p.id, s);
      this.scene.add(s);
    }
  }

  resize(w: number, h: number) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Render one frame; returns screen-space label anchors for the 2D overlay. */
  render(world: World, view: View, labels: CanvasRenderingContext2D, w: number, h: number, places: Place[]): CockpitHudInfo {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const f = view.frame;
    const u = f.u;
    const speed = Math.hypot(u.x, u.y);
    const gamma = 1 / Math.sqrt(1 - speed * speed);
    const beta3 = to3(u.x, u.y);
    for (const m of [this.skyMat, this.starMat]) {
      (m.uniforms.beta.value as THREE.Vector3).copy(beta3);
      m.uniforms.gamma.value = gamma;
    }

    // which way the window faces: the ship's nose, or towards Kestrel from the Station
    let heading: { x: number; y: number };
    if (f.pov === 'station') {
      const o = view.others.ship1!;
      const dx = o.seen.ep.x - f.Ep.x;
      const dy = o.seen.ep.y - f.Ep.y;
      heading = Math.hypot(dx, dy) > 0.05 ? { x: dx, y: dy } : { x: 1, y: 0 };
    } else heading = labHeading(world, f.pov, f.E.t);
    const targetYaw = Math.atan2(-heading.x, heading.y); // yaw about +y so that −z rotates onto the heading
    if (!this.yawInit) {
      this.yaw = targetYaw;
      this.yawInit = true;
    }
    let dy = targetYaw - this.yaw;
    while (dy > Math.PI) dy -= 2 * Math.PI;
    while (dy < -Math.PI) dy += 2 * Math.PI;
    this.yaw += dy * Math.min(1, dt * 3.5);
    this.camera.rotation.set(0, 0, 0);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw + this.lookYaw;
    this.camera.rotation.x = this.lookPitch;
    this.camera.position.set(0, 0, 0);
    this.camera.updateMatrixWorld();

    // bodies at their apparent (light-delayed) positions, tinted by Doppler shift
    const anchors: { x: number; y: number; z: number; lines: string[]; color: string; sub: string }[] = [];
    for (const id of OBSERVER_IDS) {
      const s = this.bodies.get(id)!;
      const o = view.others[id];
      if (!o) {
        s.visible = false;
        continue;
      }
      const rel = to3(o.seen.ep.x - f.Ep.x, o.seen.ep.y - f.Ep.y);
      const d = Math.max(rel.length(), 0.02);
      if (rel.length() < 1e-6) rel.set(0, 0, -1);
      rel.normalize().multiplyScalar(d);
      s.position.copy(rel);
      const ang = Math.max((3.2 * Math.PI) / 180, 2 * Math.atan(0.12 / d));
      s.scale.setScalar(2 * d * Math.tan(ang / 2) * 2.2);
      s.visible = true;
      const [r, g, b] = dopplerRgb(o.seen.doppler);
      (s.material as THREE.SpriteMaterial).color.setRGB(r / 255, g / 255, b / 255);
      (s.material as THREE.SpriteMaterial).opacity = Math.max(0.35, Math.min(1, 0.45 + 0.3 * Math.log2(o.seen.doppler + 1)));
      const info = OBSERVERS[id];
      anchors.push({
        x: rel.x,
        y: rel.y,
        z: rel.z,
        lines: [info.name.toUpperCase(), `${info.crew}, seen aged ${fmt(ageAt(o.seen.tau), 1)}`],
        color: info.color,
        sub: `${fmt(o.seen.delay, 1)} ly · ${o.seen.doppler > 1.02 ? 'blueshifted' : o.seen.doppler < 0.98 ? 'redshifted' : 'unshifted'}`,
      });
    }

    // planets: at rest in the Station frame, seen where their light left them
    const restVel = transformVelocity(f.boost, { x: 0, y: 0 });
    for (const p of places) {
      const s = this.planets.get(p.id);
      if (!s) continue;
      const dist = Math.hypot(f.E.x - p.pos.x, f.E.y - p.pos.y);
      const P = boostEvent(f.boost, { t: f.E.t - dist, x: p.pos.x, y: p.pos.y });
      const rel = to3(P.x - f.Ep.x, P.y - f.Ep.y);
      const d = Math.max(rel.length(), 0.05);
      if (rel.length() < 1e-6) rel.set(0, -1, 0);
      rel.normalize().multiplyScalar(d);
      s.position.copy(rel);
      // apparent size: true angular size of the (larger-than-life) planet, kept between 2° and 12°
      const ang = Math.min((12 * Math.PI) / 180, Math.max((2 * Math.PI) / 180, 2 * Math.atan(p.radius / d)));
      s.scale.setScalar(2 * d * Math.tan(ang / 2) * 1.6);
      const n = { x: -(P.x - f.Ep.x) / d, y: -(P.y - f.Ep.y) / d };
      const D = dopplerFactor(restVel, n);
      const [r, g, b] = dopplerRgb(D);
      (s.material as THREE.SpriteMaterial).color.setRGB(Math.min(1, (r / 255) * 1.05), g / 255, b / 255);
      anchors.push({ x: rel.x, y: rel.y, z: rel.z, lines: [p.name.toUpperCase()], color: p.style.light, sub: `${fmt(f.Ep.t - P.t, 1)} ly away (as seen)` });
    }

    // dust streaks: contracted along your motion, streaming past at your speed
    const pos = this.dust.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const L = 4;
    const uh = speed > 1e-6 ? beta3.clone().normalize() : new THREE.Vector3(1, 0, 0);
    const lab = to3(f.E.x, f.E.y);
    const streak = beta3.clone().multiplyScalar(-0.12);
    for (let i = 0; i < arr.length / 6; i++) {
      const b0 = this.dustBase[i * 3];
      const b1 = this.dustBase[i * 3 + 1];
      const b2 = this.dustBase[i * 3 + 2];
      const wrap = (v: number) => ((((v + L / 2) % L) + L) % L) - L / 2;
      const rel = new THREE.Vector3(wrap(b0 * 3 - lab.x), b1, wrap(b2 * 3 - lab.z));
      const along = rel.dot(uh);
      rel.addScaledVector(uh, (1 / gamma - 1) * along);
      arr.set([rel.x, rel.y, rel.z, rel.x - streak.x, rel.y - streak.y, rel.z - streak.z], i * 6);
    }
    pos.needsUpdate = true;
    (this.dust.material as THREE.LineBasicMaterial).opacity = 0.15 + Math.min(0.5, speed * 0.6);

    this.renderer.render(this.scene, this.camera);

    // labels, placed to avoid overlapping each other
    labels.clearRect(0, 0, w, h);
    beginLabelFrame();
    const v = new THREE.Vector3();
    const taken: Rect[] = [];
    const placed: { a: (typeof anchors)[number]; sx: number; sy: number; tw: number; bh: number }[] = [];
    for (const a of anchors) {
      v.set(a.x, a.y, a.z).project(this.camera);
      if (v.z > 1 || v.z < -1) continue;
      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h;
      if (sx < -50 || sx > w + 50 || sy < -50 || sy > h + 50) continue;
      taken.push({ x: sx - 8, y: sy - 8, w: 16, h: 16 });
      labels.font = `700 12.5px ${THEME.display}`;
      const tw = Math.max(...a.lines.map((t) => labels.measureText(t).width), labels.measureText(a.sub).width) + 16;
      placed.push({ a, sx, sy, tw, bh: 12 + a.lines.length * 14 + 12 });
    }
    for (const p of placed) {
      const { a, sx, sy, tw, bh } = p;
      const r = placeLabel(
        `cockpit:${a.lines[0]}`,
        sx,
        sy,
        tw,
        bh,
        [
          [22, -22 - bh],
          [22, 22],
          [-22 - tw, -22 - bh],
          [-22 - tw, 22],
          [22, -60 - bh],
          [-22 - tw, 60],
          [22, 60],
          [-tw / 2, -100 - bh],
        ],
        taken,
        w,
        h,
      );
      // leader line from the object to its tag
      const lx = r.x < sx ? r.x + r.w : r.x;
      const ly = r.y < sy ? r.y + r.h : r.y;
      labels.strokeStyle = a.color;
      labels.globalAlpha = 0.7;
      labels.lineWidth = 1;
      labels.beginPath();
      labels.moveTo(sx, sy);
      labels.lineTo(lx, ly);
      labels.stroke();
      labels.globalAlpha = 1;
      labels.fillStyle = 'rgba(10,6,24,0.72)';
      chamfer(labels, r.x, r.y, tw, bh, 6);
      labels.fill();
      labels.fillStyle = a.color;
      labels.fillRect(r.x, r.y + 5, 2, bh - 10);
      labels.textAlign = 'left';
      a.lines.forEach((t, i) => {
        labels.font = i === 0 ? `700 12.5px ${THEME.display}` : `500 11px ${THEME.font}`;
        labels.fillStyle = i === 0 ? a.color : THEME.text;
        labels.fillText(t, r.x + 9, r.y + 15 + i * 14);
      });
      labels.font = `500 10px ${THEME.mono}`;
      labels.fillStyle = THEME.textDim;
      labels.fillText(a.sub, r.x + 9, r.y + 15 + a.lines.length * 14);
    }
    return { speed, gamma, heading: to3(heading.x, heading.y) };
  }

  dispose() {
    this.renderer.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose?.();
    });
  }
}

export { fmtSpeed };
