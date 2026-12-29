import { burgerMesh, glDepth, glPlan, scatter, windOutwards } from './depth';

describe('WebGL depth', () => {
  it('is off for the hand-made stages, then climbs slowly to fully 3D', () => {
    expect(glDepth(1)).toBe(0);
    expect(glDepth(5)).toBe(0);
    let last = 0;
    for (const n of [6, 10, 33, 111, 333, 600, 1000]) {
      const d = glDepth(n);
      expect(d).toBeGreaterThan(last - 1e-9);
      last = d;
    }
    expect(glDepth(6)).toBeLessThan(0.1);
    expect(glDepth(600)).toBe(1);
    expect(glDepth(1000)).toBe(1);
  });

  it('goes 2D sprites → floor → 3D burgers → tunnel and tilted page', () => {
    const early = glPlan(glDepth(8));
    expect(early.sprites).toBeGreaterThan(0);
    expect(early.persp).toBe(0);
    expect(early.burgers).toBe(0);
    expect(early.floor).toBe(0);
    const mid = glPlan(glDepth(111));
    expect(mid.floor).toBeGreaterThan(0.5);
    expect(mid.burgers).toBeGreaterThan(0);
    expect(mid.page).toBe(0);
    const late = glPlan(1);
    expect(late).toEqual({ persp: 1, floor: 1, tunnel: 1, sprites: 33, burgers: 27, page: 1 });
  });

  it('builds a burger mesh and a stable scatter', () => {
    const mesh = burgerMesh(12);
    expect(mesh.length % 27).toBe(0); // whole triangles, 9 floats a vertex
    expect(mesh.every(Number.isFinite)).toBe(true);
    expect(scatter(5)).toEqual(scatter(5));
    expect(scatter(5).length).toBe(20);
  });

  it('winds every triangle outwards (for inked outlines)', () => {
    const mesh = burgerMesh(12);
    const again = windOutwards(Float32Array.from(mesh));
    expect(Array.from(again)).toEqual(Array.from(mesh));
  });
});
