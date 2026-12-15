import * as THREE from "three";
import { FontLoader, type Font } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import type { TourSection } from "@/lib/tour-sections";
import { getShape, POINT_COUNT } from "./shapes";

const DISC_RADIUS = 6;
const TEXT_RADIUS = 5.05;
const MORPH_SECONDS = 1.5;

const palette = {
  bgLight: new THREE.Color("#f2f2ee"),
  bgDark: new THREE.Color("#0c0c0c"),
  inkLight: new THREE.Color("#111111"),
  inkDark: new THREE.Color("#f2f2ee"),
  lineLight: new THREE.Color("#cfcfc7"),
  lineDark: new THREE.Color("#2b2b2b"),
  discLight: new THREE.Color("#e4e4df"),
  discDark: new THREE.Color("#171717"),
  sideLight: new THREE.Color("#8c8c88"),
  sideDark: new THREE.Color("#5c5c5c"),
  accentLight: new THREE.Color("#4f46e5"),
  accentDark: new THREE.Color("#8b84ff"),
};

const vertexShader = /* glsl */ `
  attribute vec3 aFrom;
  attribute vec3 aNFrom;
  attribute vec3 aNTo;
  attribute float aAccFrom;
  attribute float aAccTo;
  attribute float aRand;
  uniform float uMorph;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uTime;
  varying float vLit;
  varying float vAcc;
  varying float vRand;

  void main() {
    float t = clamp(uMorph * 1.45 - aRand * 0.45, 0.0, 1.0);
    t = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(aFrom, position, t);
    float burst = sin(t * 3.14159);
    vec3 dir = normalize(vec3(sin(aRand * 91.7), cos(aRand * 57.3), sin(aRand * 33.1 + 1.0)) + 1e-4);
    p += dir * burst * 0.9;
    p += dir * 0.015 * sin(uTime * 1.5 + aRand * 40.0);

    vec3 n = normalize(mix(aNFrom, aNTo, t) + 1e-4);
    vec3 nv = normalize(normalMatrix * n);
    vLit = clamp(dot(nv, normalize(vec3(-0.45, 0.75, 0.55))) * 0.5 + 0.5, 0.0, 1.0);
    vAcc = mix(aAccFrom, aAccTo, step(0.5, t));
    vRand = fract(aRand * 7919.0);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (12.0 / -mv.z);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uDot;
  uniform vec3 uAccent;
  uniform float uDark;
  varying float vLit;
  varying float vAcc;
  varying float vRand;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    if (dot(c, c) > 0.25) discard;
    // Stipple: in light mode shadows get more ink; in dark mode lit faces get more light.
    float density = mix(1.0 - pow(vLit, 1.6) * 0.85, 0.18 + pow(vLit, 1.3) * 0.82, uDark);
    if (vAcc > 0.5) density = max(density, 0.75);
    if (vRand > density) discard;
    gl_FragColor = vec4(vAcc > 0.5 ? uAccent : uDot, 1.0);
  }
`;

interface WordMesh {
  group: THREE.Group;
  letters: THREE.Mesh[];
  shown: number; // 0..1
  target: number;
}

export class TourStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  private points: THREE.Points;
  private pointsMat: THREE.ShaderMaterial;
  private object = new THREE.Group();
  private roomMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.9 });
  private ringMat = new THREE.LineDashedMaterial({ dashSize: 0.06, gapSize: 0.12, transparent: true, opacity: 0.5 });
  private discMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  private frontMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  private sideMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  private font: Font | null = null;
  private words = new Map<number, WordMesh>();
  private sections: TourSection[];
  private current = -1;
  private morph = 1;
  private dark = 1;
  private darkTarget = 1;
  private pointer = new THREE.Vector2();
  private pointerSmooth = new THREE.Vector2();
  private clock = new THREE.Clock();
  private raf = 0;
  private reducedMotion: boolean;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, sections: TourSection[]) {
    this.sections = sections;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(-4, 8, 6);
    this.scene.add(sun);

    this.buildRoom();
    this.buildDisc();

    const geo = new THREE.BufferGeometry();
    const rand = new Float32Array(POINT_COUNT);
    for (let i = 0; i < POINT_COUNT; i++) rand[i] = Math.random();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(POINT_COUNT * 3), 3));
    geo.setAttribute("aFrom", new THREE.BufferAttribute(new Float32Array(POINT_COUNT * 3), 3));
    geo.setAttribute("aNFrom", new THREE.BufferAttribute(new Float32Array(POINT_COUNT * 3), 3));
    geo.setAttribute("aNTo", new THREE.BufferAttribute(new Float32Array(POINT_COUNT * 3), 3));
    geo.setAttribute("aAccFrom", new THREE.BufferAttribute(new Float32Array(POINT_COUNT), 1));
    geo.setAttribute("aAccTo", new THREE.BufferAttribute(new Float32Array(POINT_COUNT), 1));
    geo.setAttribute("aRand", new THREE.BufferAttribute(rand, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 6);
    this.pointsMat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uMorph: { value: 1 },
        uSize: { value: 2.2 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uTime: { value: 0 },
        uDot: { value: new THREE.Color() },
        uAccent: { value: new THREE.Color() },
        uDark: { value: 1 },
      },
    });
    this.points = new THREE.Points(geo, this.pointsMat);
    this.object.add(this.points);
    this.object.position.set(0, 0.05, -0.6);
    this.object.scale.setScalar(1.2);
    this.scene.add(this.object);

    new FontLoader().load("/fonts/helvetiker_bold.typeface.json", (font) => {
      if (this.disposed) return;
      this.font = font;
      if (this.current >= 0) this.showWord(this.current);
    });

    window.addEventListener("resize", this.resize);
    window.addEventListener("pointermove", this.onPointer);
    this.resize();
    this.applyTheme();
    this.loop();
  }

  setSection(index: number) {
    if (index === this.current) return;
    const section = this.sections[index];
    if (!section) return;
    const prev = this.current;
    this.current = index;

    const geo = this.points.geometry;
    const to = getShape(section.shape);
    const attr = (name: string) => geo.getAttribute(name) as THREE.BufferAttribute;
    if (prev < 0) {
      (attr("aFrom").array as Float32Array).set(to.positions);
      (attr("aNFrom").array as Float32Array).set(to.normals);
      (attr("aAccFrom").array as Float32Array).set(to.accent);
    } else {
      // Start from wherever the last target was (a mid-morph jump snaps, which reads fine at this speed).
      (attr("aFrom").array as Float32Array).set(attr("position").array as Float32Array);
      (attr("aNFrom").array as Float32Array).set(attr("aNTo").array as Float32Array);
      (attr("aAccFrom").array as Float32Array).set(attr("aAccTo").array as Float32Array);
    }
    (attr("position").array as Float32Array).set(to.positions);
    (attr("aNTo").array as Float32Array).set(to.normals);
    (attr("aAccTo").array as Float32Array).set(to.accent);
    for (const n of ["position", "aFrom", "aNFrom", "aNTo", "aAccFrom", "aAccTo"]) attr(n).needsUpdate = true;
    this.morph = prev < 0 || this.reducedMotion ? 1 : 0;

    this.darkTarget = section.dark ? 1 : 0;
    if (prev < 0 || this.reducedMotion) this.dark = this.darkTarget;
    this.showWord(index);
  }

  private showWord(index: number) {
    for (const [i, w] of this.words) w.target = i === index ? 1 : 0;
    if (!this.font) return;
    let word = this.words.get(index);
    if (!word) {
      word = this.buildWord(this.sections[index].discWord);
      this.words.set(index, word);
      this.scene.add(word.group);
    }
    word.target = 1;
    if (this.reducedMotion) for (const w of this.words.values()) w.shown = w.target;
  }

  private buildWord(text: string): WordMesh {
    const font = this.font as Font;
    const group = new THREE.Group();
    const chars = [...text];
    let size = 0.85;
    const make = (s: number) =>
      chars.map((ch) => {
        if (ch === " ") return { geo: null, width: s * 0.38 };
        const geo = new TextGeometry(ch, { font, size: s, depth: s * 0.42, curveSegments: 6, bevelEnabled: false });
        geo.computeBoundingBox();
        const bb = geo.boundingBox as THREE.Box3;
        geo.translate(-(bb.min.x + bb.max.x) / 2, 0, -(s * 0.42) / 2);
        return { geo, width: bb.max.x - bb.min.x + s * 0.08 };
      });
    let glyphs = make(size);
    const maxArc = TEXT_RADIUS * 1.6;
    const arc = glyphs.reduce((a, g) => a + g.width, 0);
    if (arc > maxArc) {
      glyphs.forEach((g) => g.geo?.dispose());
      size *= maxArc / arc;
      glyphs = make(size);
    }
    const total = glyphs.reduce((a, g) => a + g.width, 0);
    const letters: THREE.Mesh[] = [];
    let run = -total / 2;
    for (const g of glyphs) {
      const center = run + g.width / 2;
      run += g.width;
      if (!g.geo) continue;
      const theta = center / TEXT_RADIUS;
      const mesh = new THREE.Mesh(g.geo, [this.frontMat, this.sideMat]);
      mesh.position.set(Math.sin(theta) * TEXT_RADIUS, 0, Math.cos(theta) * TEXT_RADIUS);
      mesh.rotation.y = theta;
      mesh.userData.delay = (center / total + 0.5) * 0.35;
      letters.push(mesh);
      group.add(mesh);
    }
    return { group, letters, shown: 0, target: 1 };
  }

  private buildRoom() {
    const W = 11;
    const yLo = -4;
    const yHi = 10;
    const zBack = -16;
    const zFront = 14;
    const v: number[] = [];
    const seg = (a: number[], b: number[]) => v.push(...a, ...b);
    // Frames receding into the room.
    for (let z = zBack; z <= zFront; z += 5) {
      seg([-W, yLo, z], [W, yLo, z]);
      seg([-W, yHi, z], [W, yHi, z]);
      seg([-W, yLo, z], [-W, yHi, z]);
      seg([W, yLo, z], [W, yHi, z]);
    }
    // Long lines on floor, ceiling and walls, plus their grid on the back wall.
    for (let x = -W; x <= W + 0.01; x += W / 4) {
      seg([x, yLo, zBack], [x, yLo, zFront]);
      seg([x, yHi, zBack], [x, yHi, zFront]);
      seg([x, yLo, zBack], [x, yHi, zBack]);
    }
    for (let y = yLo; y <= yHi + 0.01; y += (yHi - yLo) / 5) {
      seg([-W, y, zBack], [-W, y, zFront]);
      seg([W, y, zBack], [W, y, zFront]);
      seg([-W, y, zBack], [W, y, zBack]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    this.scene.add(new THREE.LineSegments(geo, this.roomMat));
  }

  private buildDisc() {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(DISC_RADIUS, DISC_RADIUS, 0.7, 160), this.discMat);
    disc.position.y = -0.35;
    this.scene.add(disc);
    for (const r of [2.9, 4.3]) {
      const pts = new THREE.EllipseCurve(0, 0, r, r, 0, Math.PI * 2).getPoints(200);
      const geo = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p.x, 0.01, p.y)));
      const loop = new THREE.Line(geo, this.ringMat);
      loop.computeLineDistances();
      this.scene.add(loop);
    }
  }

  private applyTheme() {
    const d = this.dark;
    const mix = (a: THREE.Color, b: THREE.Color) => a.clone().lerp(b, d);
    const bg = mix(palette.bgLight, palette.bgDark);
    this.renderer.setClearColor(bg);
    this.roomMat.color.copy(mix(palette.lineLight, palette.lineDark));
    this.ringMat.color.copy(mix(palette.inkLight, palette.inkDark));
    this.discMat.color.copy(mix(palette.discLight, palette.discDark));
    this.frontMat.color.copy(mix(palette.inkLight, palette.inkDark));
    this.sideMat.color.copy(mix(palette.sideLight, palette.sideDark));
    (this.pointsMat.uniforms.uDot.value as THREE.Color).copy(mix(palette.inkLight, palette.inkDark));
    (this.pointsMat.uniforms.uAccent.value as THREE.Color).copy(mix(palette.accentLight, palette.accentDark));
    this.pointsMat.uniforms.uDark.value = d;
  }

  private onPointer = (e: PointerEvent) => {
    this.pointer.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  };

  private resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep the whole disc in frame on narrow screens.
    const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect);
    this.camera.userData.dist = Math.max(16, (DISC_RADIUS + 1.6) / Math.tan(hfov / 2));
    this.camera.updateProjectionMatrix();
    this.pointsMat.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
  };

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    this.morph = Math.min(1, this.morph + dt / MORPH_SECONDS);
    this.pointsMat.uniforms.uMorph.value = this.morph;
    this.pointsMat.uniforms.uTime.value = t;

    if (this.dark !== this.darkTarget) {
      const step = dt / 0.6;
      this.dark = this.dark < this.darkTarget ? Math.min(this.darkTarget, this.dark + step) : Math.max(this.darkTarget, this.dark - step);
      this.applyTheme();
    }

    for (const w of this.words.values()) {
      if (w.shown !== w.target) {
        const step = dt / 0.9;
        w.shown = w.shown < w.target ? Math.min(w.target, w.shown + step) : Math.max(w.target, w.shown - step);
      }
      w.group.visible = w.shown > 0;
      for (const m of w.letters) {
        const local = THREE.MathUtils.clamp((w.shown * 1.35 - (m.userData.delay as number)) / 1, 0, 1);
        const e = 1 - Math.pow(1 - local, 3);
        m.position.y = -(1 - e) * 1.4;
        m.scale.set(1, Math.max(0.001, e), 1);
      }
    }

    const motion = this.reducedMotion ? 0 : 1;
    this.pointerSmooth.lerp(this.pointer, 0.05);
    this.object.rotation.y = motion * (Math.sin(t * 0.3) * 0.35 + this.pointerSmooth.x * 0.25);

    const dist = this.camera.userData.dist as number;
    this.camera.position.set(motion * this.pointerSmooth.x * 0.6, 5.6 - motion * this.pointerSmooth.y * 0.4, dist);
    // On portrait screens aim higher so the disc sits below the text.
    this.camera.lookAt(0, this.camera.aspect < 1 ? 4.8 : 0.9, 0);
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("pointermove", this.onPointer);
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) o.geometry.dispose();
    });
    for (const m of [this.pointsMat, this.roomMat, this.ringMat, this.discMat, this.frontMat, this.sideMat]) m.dispose();
    this.renderer.dispose();
  }
}
