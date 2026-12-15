import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";
import type { ShapeId } from "@/lib/tour-sections";

/**
 * Every shape is built from plain primitives and then sampled into the same number of points,
 * so the particle cloud can morph from one shape to the next point-for-point.
 * Shapes stand on y = 0 (the top of the disc) and are roughly 4 units tall.
 */

export const POINT_COUNT = 16000;
const ACCENT_SHARE = 0.16;

export interface PointShape {
  positions: Float32Array;
  normals: Float32Array;
  accent: Float32Array; // 1 for accent-coloured points, 0 otherwise
}

type Parts = { main: THREE.BufferGeometry[]; accent: THREE.BufferGeometry[] };

function place(
  g: THREE.BufferGeometry,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(1, 1, 1),
  );
  g.applyMatrix4(m);
  return g;
}

const box = (w: number, h: number, d: number, pos: [number, number, number], rot?: [number, number, number]) =>
  place(new THREE.BoxGeometry(w, h, d), pos, rot);
const cyl = (
  rt: number,
  rb: number,
  h: number,
  pos: [number, number, number],
  rot?: [number, number, number],
  seg = 32,
) => place(new THREE.CylinderGeometry(rt, rb, h, seg, 1), pos, rot);
const sphere = (r: number, pos: [number, number, number]) => place(new THREE.SphereGeometry(r, 32, 20), pos);
const torus = (r: number, tube: number, pos: [number, number, number], rot?: [number, number, number], arc = Math.PI * 2) =>
  place(new THREE.TorusGeometry(r, tube, 12, 64, arc), pos, rot);

function person(x: number, z: number, scale = 1, facing = 0): THREE.BufferGeometry[] {
  return [
    sphere(0.42 * scale, [x, 2.45 * scale, z]),
    place(new THREE.CapsuleGeometry(0.55 * scale, 1.0 * scale, 6, 20), [x, 1.15 * scale, z], [0, facing, 0]),
  ];
}

const builders: Record<ShapeId, () => Parts> = {
  orb: () => ({
    main: [sphere(1.75, [0, 2.2, 0]), cyl(0.9, 1.3, 0.4, [0, 0.2, 0])],
    accent: [
      torus(2.45, 0.05, [0, 2.2, 0], [Math.PI / 2.4, 0.3, 0]),
      torus(2.2, 0.05, [0, 2.2, 0], [Math.PI / 1.7, -0.5, 0.4]),
    ],
  }),

  resume: () => {
    const tilt: [number, number, number] = [-0.12, 0.25, 0.04];
    const main = [box(2.6, 3.5, 0.08, [-0.2, 1.95, 0], tilt)];
    // text lines on the sheet
    for (let i = 0; i < 8; i++) {
      const w = i % 3 === 0 ? 1.2 : 1.9 - (i % 2) * 0.4;
      main.push(box(w, 0.1, 0.06, [-0.2 - (1.9 - w) / 2 + 0.05, 2.9 - i * 0.3, 0.12], tilt));
    }
    main.push(box(0.6, 0.6, 0.06, [0.55, 3.25, 0.1], tilt)); // photo
    return {
      main,
      accent: [
        cyl(0.12, 0.12, 2.6, [1.55, 1.6, 0.6], [0, 0, -0.55]),
        cyl(0.0, 0.12, 0.35, [0.82, 0.5, 0.6], [0, 0, -0.55 + Math.PI]),
      ],
    };
  },

  city: () => {
    const main: THREE.BufferGeometry[] = [];
    const rnd = mulberry32(7);
    for (let x = -2; x <= 2; x++) {
      for (let z = -2; z <= 1; z++) {
        const center = 1 - Math.min(1, Math.hypot(x, z + 0.5) / 3);
        const h = 0.4 + center * 3.4 * (0.6 + rnd() * 0.6);
        const w = 0.55 + rnd() * 0.2;
        main.push(box(w, h, w, [x * 0.85, h / 2, z * 0.85]));
      }
    }
    // people and cars on the streets
    const accent: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 14; i++) {
      const street = rnd() > 0.5;
      const t = (rnd() - 0.5) * 4.2;
      const lane = Math.round((rnd() - 0.5) * 4) * 0.85 + 0.42;
      accent.push(box(0.16, 0.16, 0.16, street ? [t, 0.1, lane - 0.8] : [lane, 0.1, t - 0.4]));
    }
    return { main, accent };
  },

  magnifier: () => ({
    main: [
      torus(1.25, 0.2, [-0.3, 2.6, 0], [0, 0.3, 0]),
      cyl(0.22, 0.26, 1.9, [0.95, 0.85, 0.25], [0.15, 0, 0.75]),
    ],
    accent: [sphere(0.32, [-0.3, 2.95, 0]), place(new THREE.CapsuleGeometry(0.42, 0.25, 4, 16), [-0.3, 2.2, 0])],
  }),

  match: () => ({
    main: [...person(-1.6, 0, 1, 0.4), ...person(1.6, 0, 1, -0.4)],
    accent: [
      torus(1.6, 0.06, [0, 2.4, 0], [0, 0, 0], Math.PI),
      sphere(0.2, [0, 4.0, 0]),
      sphere(0.12, [-0.85, 3.75, 0]),
      sphere(0.12, [0.85, 3.75, 0]),
    ],
  }),

  gradcap: () => ({
    main: [
      cyl(1.05, 1.15, 1.0, [0, 1.6, 0]),
      box(3.2, 0.12, 3.2, [0, 2.2, 0], [0.18, Math.PI / 4, 0.08]),
      box(2.6, 0.25, 0.4, [0, 0.35, 0.6], [0, 0.2, 0]), // book
      box(2.6, 0.25, 0.4, [0, 0.12, 0.6], [0, -0.1, 0]),
    ],
    accent: [
      sphere(0.14, [0, 2.32, 0]),
      cyl(0.04, 0.04, 1.25, [1.2, 1.7, 0.35], [0, 0, 0.12]),
      cyl(0.13, 0.03, 0.4, [1.27, 1.0, 0.35]),
    ],
  }),

  capitol: () => {
    const main: THREE.BufferGeometry[] = [box(4.4, 0.2, 2.4, [0, 0.1, 0]), box(4.0, 0.2, 2.1, [0, 0.3, 0])];
    for (let i = 0; i < 6; i++) main.push(cyl(0.16, 0.18, 2.1, [-1.6 + i * 0.64, 1.45, 0.7], undefined, 20));
    main.push(box(4.0, 0.25, 2.1, [0, 2.62, 0]));
    const roof = new THREE.Shape();
    roof.moveTo(-2.05, 0);
    roof.lineTo(2.05, 0);
    roof.lineTo(0, 0.9);
    roof.closePath();
    main.push(place(new THREE.ExtrudeGeometry(roof, { depth: 2.0, bevelEnabled: false }), [0, 2.74, -1.0]));
    main.push(box(3.6, 1.9, 0.1, [0, 1.45, -0.6])); // back wall
    return {
      main,
      accent: [cyl(0.03, 0.03, 1.0, [0, 4.1, 0], undefined, 8), box(0.6, 0.35, 0.03, [0.3, 4.4, 0])],
    };
  },

  envelope: () => {
    const flap = new THREE.Shape();
    flap.moveTo(-1.6, 0);
    flap.lineTo(1.6, 0);
    flap.lineTo(0, -1.2);
    flap.closePath();
    return {
      main: [
        box(3.2, 2.1, 0.12, [0, 2.0, 0], [-0.1, 0.2, 0]),
        place(new THREE.ExtrudeGeometry(flap, { depth: 0.06, bevelEnabled: false }), [0, 3.04, 0.16], [-0.1, 0.2, 0]),
      ],
      accent: [
        place(new THREE.CapsuleGeometry(0.42, 0.9, 6, 20), [1.8, 3.6, 0.4], [0, 0, Math.PI / 2]),
        cyl(0.0, 0.2, 0.4, [1.4, 3.2, 0.4], [0, 0, 2.5], 12),
      ],
    };
  },
};

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function merged(list: THREE.BufferGeometry[]) {
  const clean = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const key of Object.keys(n.attributes)) if (key !== "position" && key !== "normal") n.deleteAttribute(key);
    if (!n.attributes.normal) n.computeVertexNormals();
    return n;
  });
  const out = mergeGeometries(clean);
  if (!out) throw new Error("Could not merge shape geometry");
  return out;
}

function sampleInto(geo: THREE.BufferGeometry, count: number, offset: number, out: PointShape, accent: number) {
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(geo)).build();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    sampler.sample(p, n);
    const k = (offset + i) * 3;
    out.positions[k] = p.x;
    out.positions[k + 1] = p.y;
    out.positions[k + 2] = p.z;
    out.normals[k] = n.x;
    out.normals[k + 1] = n.y;
    out.normals[k + 2] = n.z;
    out.accent[offset + i] = accent;
  }
}

const cache = new Map<ShapeId, PointShape>();

export function getShape(id: ShapeId): PointShape {
  const hit = cache.get(id);
  if (hit) return hit;
  const parts = builders[id]();
  const out: PointShape = {
    positions: new Float32Array(POINT_COUNT * 3),
    normals: new Float32Array(POINT_COUNT * 3),
    accent: new Float32Array(POINT_COUNT),
  };
  const accentCount = Math.floor(POINT_COUNT * ACCENT_SHARE);
  sampleInto(merged(parts.main), POINT_COUNT - accentCount, 0, out, 0);
  sampleInto(merged(parts.accent), accentCount, POINT_COUNT - accentCount, out, 1);
  // Shuffle so morphs don't move whole parts in lockstep.
  const rnd = mulberry32(id.length * 101);
  for (let i = POINT_COUNT - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    for (let a = 0; a < 3; a++) {
      [out.positions[i * 3 + a], out.positions[j * 3 + a]] = [out.positions[j * 3 + a], out.positions[i * 3 + a]];
      [out.normals[i * 3 + a], out.normals[j * 3 + a]] = [out.normals[j * 3 + a], out.normals[i * 3 + a]];
    }
    [out.accent[i], out.accent[j]] = [out.accent[j], out.accent[i]];
  }
  cache.set(id, out);
  return out;
}
