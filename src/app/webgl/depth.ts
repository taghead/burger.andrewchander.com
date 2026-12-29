/**
 * How far the site has turned into WebGL, by stage. Pure helpers (tested without a GPU).
 *
 *   0       stages 1–5: plain CSS, no canvas at all
 *   > 0     flat 2D sprites (the stage's motif), orthographic
 *   0.25+   a perspective grid floor and horizon fade in
 *   0.4+    3D burgers fly through (up to 27, three cubed)
 *   0.7+    a hex tunnel, and the player itself tilts into 3D space
 *   1       stage 600 onwards: fully 3D
 */
export function glDepth(n: number): number {
  if (n <= 5) return 0;
  return Math.min(1, Math.log(n / 5) / Math.log(600 / 5));
}

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** What the scene draws at this depth. */
export function glPlan(d: number): {
  /** 0 = orthographic (2D), 1 = full perspective (3D). */
  persp: number;
  floor: number;
  tunnel: number;
  sprites: number;
  burgers: number;
  /** How far the page's player tilts into 3D. */
  page: number;
} {
  return {
    persp: smoothstep(0.15, 0.6, d),
    floor: smoothstep(0.25, 0.5, d),
    tunnel: smoothstep(0.7, 1, d),
    sprites: d > 0 ? 9 + Math.round(24 * smoothstep(0, 0.6, d)) : 0,
    burgers: Math.round(27 * smoothstep(0.4, 1, d)),
    page: smoothstep(0.7, 1, d),
  };
}

/** A deterministic scatter (so the field doesn't jump between frames or reloads). */
export function scatter(count: number, seed = 3): Float32Array {
  const out = new Float32Array(count * 4);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < count; i++) {
    out[i * 4] = rnd() * 2 - 1; // x
    out[i * 4 + 1] = rnd() * 2 - 1; // y
    out[i * 4 + 2] = rnd() * 12; // z phase
    out[i * 4 + 3] = rnd(); // spin phase
  }
  return out;
}

/**
 * A low-poly burger: bottom bun, patty, cheese, lettuce, top bun (a dome), as one mesh of
 * triangles with interleaved position, normal and colour (9 floats per vertex).
 */
export function burgerMesh(segments = 20): Float32Array {
  const v: number[] = [];
  const push = (p: number[], n: number[], c: number[]) => v.push(...p, ...n, ...c);
  const ring = (i: number, r: number, y: number) => {
    const a = (i / segments) * Math.PI * 2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const normal = (i: number, ny = 0) => {
    const a = (i / segments) * Math.PI * 2;
    const k = Math.sqrt(1 - ny * ny);
    return [Math.cos(a) * k, ny, Math.sin(a) * k];
  };
  const disc = (r: number, y: number, up: boolean, c: number[]) => {
    for (let i = 0; i < segments; i++) {
      const a = ring(i, r, y);
      const b = ring(i + 1, r, y);
      const n = [0, up ? 1 : -1, 0];
      push([0, y, 0], n, c);
      push(up ? b : a, n, c);
      push(up ? a : b, n, c);
    }
  };
  const band = (r0: number, r1: number, y0: number, y1: number, c: number[], ny = 0) => {
    for (let i = 0; i < segments; i++) {
      const a0 = ring(i, r0, y0);
      const b0 = ring(i + 1, r0, y0);
      const a1 = ring(i, r1, y1);
      const b1 = ring(i + 1, r1, y1);
      const na = normal(i, ny);
      const nb = normal(i + 1, ny);
      push(a0, na, c);
      push(a1, na, c);
      push(b1, nb, c);
      push(a0, na, c);
      push(b1, nb, c);
      push(b0, nb, c);
    }
  };
  const layer = (r: number, y0: number, y1: number, c: number[]) => {
    band(r, r, y0, y1, c);
    disc(r, y1, true, c);
    disc(r, y0, false, c);
  };
  const bun = [0.86, 0.56, 0.24];
  layer(0.95, -0.55, -0.32, bun); // bottom bun
  layer(1.02, -0.32, -0.08, [0.36, 0.19, 0.1]); // patty
  layer(1.05, -0.08, -0.02, [1, 0.78, 0.18]); // cheese
  layer(1.08, -0.02, 0.04, [0.38, 0.75, 0.28]); // lettuce
  // top bun: a dome in a few bands
  const steps = 5;
  for (let k = 0; k < steps; k++) {
    const t0 = k / steps;
    const t1 = (k + 1) / steps;
    const r0 = Math.cos((t0 * Math.PI) / 2) * 1;
    const r1 = Math.cos((t1 * Math.PI) / 2) * 1;
    band(
      r0,
      Math.max(r1, 0.001),
      0.04 + Math.sin((t0 * Math.PI) / 2) * 0.5,
      0.04 + Math.sin((t1 * Math.PI) / 2) * 0.5,
      bun,
      Math.sin(((t0 + t1) * Math.PI) / 4),
    );
  }
  disc(1, 0.04, false, bun);
  return windOutwards(new Float32Array(v));
}

/** Makes every triangle counter-clockwise seen from outside (its normals' side). */
export function windOutwards(m: Float32Array): Float32Array {
  const S = 9;
  for (let t = 0; t < m.length; t += S * 3) {
    const p = (k: number, c: number) => m[t + k * S + c]!;
    const e1 = [p(1, 0) - p(0, 0), p(1, 1) - p(0, 1), p(1, 2) - p(0, 2)];
    const e2 = [p(2, 0) - p(0, 0), p(2, 1) - p(0, 1), p(2, 2) - p(0, 2)];
    const n = [
      e1[1]! * e2[2]! - e1[2]! * e2[1]!,
      e1[2]! * e2[0]! - e1[0]! * e2[2]!,
      e1[0]! * e2[1]! - e1[1]! * e2[0]!,
    ];
    let dot = 0;
    for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) dot += n[c]! * p(k, 3 + c);
    if (dot < 0) {
      // swap vertices 1 and 2
      const a = m.slice(t + S, t + 2 * S);
      m.copyWithin(t + S, t + 2 * S, t + 3 * S);
      m.set(a, t + 2 * S);
    }
  }
  return m;
}
