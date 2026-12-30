/**
 * The detective game's 3D world in raw WebGL2: a rain-soaked night street (neon, wet
 * road reflections, fog, falling rain), and the Mystery Labyrinth (red rain, a corridor
 * of doors). Boxes for the buildings, billboards for people and clues.
 */
import { SPOTS, Spot } from './case';

export type Scene = 'street' | 'labyrinth';

type Box = [
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  r: number,
  g: number,
  b: number,
  emit?: number,
];

interface Light {
  pos: [number, number, number];
  col: [number, number, number];
}

interface Layout {
  boxes: Box[];
  lights: Light[];
  fog: [number, number, number];
  rain: [number, number, number];
  moon: number;
}

/** Walkable area (x and z ranges). */
export const BOUNDS: Record<Scene, { x: [number, number]; z: [number, number] }> = {
  street: { x: [-3.2, 3.2], z: [-36, 3] },
  labyrinth: { x: [-1.8, 1.8], z: [-32, 2] },
};

/** Where the labyrinth's doors stand (one per step). */
export function doorZ(step: number): number {
  return -5 * (step + 1);
}

function street(): Layout {
  const boxes: Box[] = [
    [0, -0.05, -17, 16, 0.1, 46, 0.07, 0.07, 0.09], // road
    [-3.8, 0.06, -17, 1.4, 0.12, 46, 0.18, 0.18, 0.2], // pavements
    [3.8, 0.06, -17, 1.4, 0.12, 46, 0.18, 0.18, 0.2],
  ];
  // buildings, with gaps for the alley (left, z −25) and the car park (right, z −32)
  for (let z = 2; z > -40; z -= 6) {
    const h = 6 + ((((z * 7919) % 5) + 5) % 5) * 2;
    if (Math.abs(z + 26) > 2) boxes.push([-6.5, h / 2, z, 4, h, 5.4, 0.1, 0.1, 0.14]);
    if (Math.abs(z + 32) > 3) boxes.push([6.5, h / 2 + 1, z, 4, h + 2, 5.4, 0.11, 0.1, 0.15]);
    // lit windows
    for (let k = 1; k < h - 1; k += 2)
      if (((z * 31 + k * 17) & 3) === 0)
        boxes.push([-4.48, k + 0.5, z + 1, 0.05, 0.6, 0.9, 1, 0.85, 0.5, 0.8]);
  }
  // the restaurant: warm front and a neon sign
  boxes.push([-4.6, 1.6, -11, 0.4, 3.2, 6, 0.32, 0.13, 0.06]);
  boxes.push([-4.35, 3.6, -11, 0.15, 0.6, 3.6, 1, 0.45, 0.1, 1.4]);
  // the manager's office window
  boxes.push([4.45, 2.2, -18, 0.1, 1.4, 2.6, 0.2, 0.9, 1, 1]);
  // lamp posts
  for (const [x, z] of [
    [3.2, -2],
    [-3.2, -16],
    [3.2, -27],
  ] as const) {
    boxes.push([x, 2, z, 0.12, 4, 0.12, 0.25, 0.25, 0.28]);
    boxes.push([x, 4.05, z, 0.5, 0.12, 0.5, 0.8, 0.9, 1, 1.5]);
  }
  // the bus stop
  boxes.push([3.6, 2.4, -5, 1.2, 0.1, 2.4, 0.3, 0.3, 0.35]);
  boxes.push([4.15, 1.2, -5, 0.05, 2.4, 2.4, 0.3, 0.8, 1, 0.25]);
  // car park walls and a parked car
  boxes.push([5.5, 0.4, -29.2, 4, 0.8, 0.2, 0.25, 0.25, 0.3]);
  boxes.push([5.5, 0.4, -34.8, 4, 0.8, 0.2, 0.25, 0.25, 0.3]);
  boxes.push([5.4, 0.55, -32.6, 1.8, 0.9, 3.6, 0.4, 0.05, 0.08]);
  // the alley: a dumpster and the welded door
  boxes.push([-5.8, 0.6, -24, 1.4, 1.2, 1.2, 0.1, 0.25, 0.15]);
  boxes.push([-6.4, 1.1, -26, 0.1, 2.2, 1.2, 0.35, 0.3, 0.28]);
  return {
    boxes,
    lights: [
      { pos: [-3.8, 3.4, -11], col: [1, 0.45, 0.12] },
      { pos: [3.1, 3.8, -2], col: [0.6, 0.75, 1] },
      { pos: [-3.1, 3.8, -16], col: [0.6, 0.75, 1] },
      { pos: [3.9, 2.2, -18], col: [0.2, 0.9, 1] },
      { pos: [-4.5, 2, -25], col: [1, 0.2, 0.7] },
      { pos: [3.1, 3.8, -27], col: [1, 0.75, 0.3] },
    ],
    fog: [0.03, 0.04, 0.08],
    rain: [0.6, 0.75, 1],
    moon: 1,
  };
}

function labyrinth(): Layout {
  const boxes: Box[] = [
    [0, -0.05, -15, 5, 0.1, 40, 0.04, 0.02, 0.03],
    [-2.6, 3, -15, 0.4, 6, 40, 0.12, 0.02, 0.04],
    [2.6, 3, -15, 0.4, 6, 40, 0.12, 0.02, 0.04],
  ];
  for (let i = 0; i < 6; i++) {
    const z = doorZ(i);
    boxes.push([-1.9, 1.5, z, 0.3, 3, 0.3, 1, 0.1, 0.4, 0.9]);
    boxes.push([1.9, 1.5, z, 0.3, 3, 0.3, 1, 0.1, 0.4, 0.9]);
    boxes.push([0, 3.1, z, 4.1, 0.25, 0.3, 1, 0.1, 0.4, 0.9]);
  }
  // floating debris
  for (let k = 0; k < 24; k++) {
    const z = -2 - k * 1.3;
    const x = ((k * 37) % 7) - 3.5;
    boxes.push([x * 0.4, 3.6 + (k % 3), z, 0.3, 0.3, 0.3, 0.6, 0.05, 0.1, 0.5]);
  }
  return {
    boxes,
    lights: Array.from({ length: 6 }, (_, i) => ({
      pos: [0, 2.6, doorZ(i) + 1] as [number, number, number],
      col: [1, 0.15, 0.3] as [number, number, number],
    })),
    fog: [0.08, 0.0, 0.03],
    rain: [1, 0.25, 0.3],
    moon: 0.4,
  };
}

const CUBE = (() => {
  const v: number[] = [];
  const face = (n: number[], a: number[], b: number[], c: number[], d: number[]) => {
    for (const p of [a, b, c, a, c, d]) v.push(...p, ...n);
  };
  face([0, 0, 1], [-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]);
  face([0, 0, -1], [0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]);
  face([1, 0, 0], [0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]);
  face([-1, 0, 0], [-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]);
  face([0, 1, 0], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]);
  face([0, -1, 0], [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]);
  return new Float32Array(v);
})();

const BOX_VS = `#version 300 es
in vec3 aPos; in vec3 aNor; in vec3 iPos; in vec3 iSize; in vec3 iCol; in float iEmit;
uniform mat4 uVP;
out vec3 vW; out vec3 vN; out vec3 vC; out float vE;
void main() { vec3 w = iPos + aPos * iSize; vW = w; vN = aNor; vC = iCol; vE = iEmit; gl_Position = uVP * vec4(w, 1.0); }`;

const BOX_FS = `#version 300 es
precision highp float;
precision highp int;
in vec3 vW; in vec3 vN; in vec3 vC; in float vE;
uniform vec3 uEye, uFog; uniform vec3 uLP[6]; uniform vec3 uLC[6]; uniform float uMoon, uTime;
out vec4 o;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(uEye - vW);
  vec3 c = vC * (0.05 + 0.2 * max(dot(N, normalize(vec3(0.3, 1.0, 0.2))), 0.0)) * uMoon;
  for (int i = 0; i < 6; i++) {
    vec3 L = uLP[i] - vW;
    float d = length(L);
    L /= d;
    float att = 1.0 / (1.0 + 0.22 * d * d);
    c += vC * uLC[i] * max(dot(N, L), 0.0) * att * 2.2;
    if (N.y > 0.9 && vW.y < 0.2) {
      // wet road: the lights smear across it
      vec3 R = reflect(-L, N);
      float ripple = 0.85 + 0.15 * sin(vW.x * 9.0 + uTime * 3.0) * sin(vW.z * 7.0 - uTime * 2.0);
      c += uLC[i] * pow(max(dot(R, V), 0.0), 18.0) * att * 2.4 * ripple;
    }
  }
  c += vC * vE;
  float fog = 1.0 - exp(-length(uEye - vW) * 0.07);
  o = vec4(mix(c, uFog, fog), 1.0);
}`;

const RAIN_VS = `#version 300 es
in vec4 aR;
uniform mat4 uVP; uniform vec3 uEye; uniform float uTime;
out float vA;
void main() {
  float x = mod(aR.x * 16.0 - uEye.x + 8.0, 16.0) - 8.0 + uEye.x;
  float z = mod(aR.y * 16.0 - uEye.z + 8.0, 16.0) - 8.0 + uEye.z;
  float y = mod(aR.z * 10.0 - uTime * 9.0, 10.0);
  vec3 p = vec3(x + aR.w * 0.05, y - aR.w * 0.4, z);
  vA = 0.35 * (1.0 - aR.w * 0.6);
  gl_Position = uVP * vec4(p, 1.0);
}`;

const RAIN_FS = `#version 300 es
precision highp float;
in float vA; uniform vec3 uRain; out vec4 o;
void main() { o = vec4(uRain * vA, vA); }`;

const SPRITE_VS = `#version 300 es
uniform mat4 uVP; uniform vec3 uCenter, uRight, uUp; uniform float uSize;
out vec2 vUV;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vUV = c * vec2(0.5, -0.5) + 0.5;
  vec3 p = uCenter + (uRight * c.x + uUp * c.y) * uSize;
  gl_Position = uVP * vec4(p, 1.0);
}`;

const SPRITE_FS = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUV; uniform sampler2D uTex; uniform int uGlow; uniform vec3 uTint; uniform float uPulse;
out vec4 o;
void main() {
  if (uGlow == 1) {
    float r = length(vUV - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.2, r) * (0.35 + 0.3 * uPulse);
    o = vec4(uTint * a, a);
    return;
  }
  vec4 t = texture(uTex, vUV);
  if (t.a < 0.05) discard;
  o = t;
}`;

type Mat4 = Float32Array;

function perspective(fov: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fov / 2);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}

function view(
  eye: number[],
  yaw: number,
  pitch: number,
): { m: Mat4; right: number[]; up: number[] } {
  const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const r = [Math.cos(yaw), 0, Math.sin(yaw)];
  const u = [
    r[1]! * f[2]! - r[2]! * f[1]!,
    r[2]! * f[0]! - r[0]! * f[2]!,
    r[0]! * f[1]! - r[1]! * f[0]!,
  ];
  const m = new Float32Array(16);
  const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  m.set([
    r[0]!,
    u[0]!,
    -f[0]!,
    0,
    r[1]!,
    u[1]!,
    -f[1]!,
    0,
    r[2]!,
    u[2]!,
    -f[2]!,
    0,
    -dot(r, eye),
    -dot(u, eye),
    dot(f, eye),
    1,
  ]);
  return { m, right: r, up: [0, 1, 0] };
}

function mul(a: Mat4, b: Mat4): Mat4 {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + j]! * b[i * 4 + k]!;
      o[i * 4 + j] = s;
    }
  return o;
}

export interface Camera {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
}

export class World {
  private readonly gl: WebGL2RenderingContext;
  private progs!: { box: WebGLProgram; rain: WebGLProgram; sprite: WebGLProgram };
  private boxVao!: WebGLVertexArrayObject;
  private boxBuf!: WebGLBuffer;
  private boxCount = 0;
  private rainVao!: WebGLVertexArrayObject;
  private readonly textures = new Map<string, WebGLTexture>();
  private layout: Layout = street();
  scene: Scene = 'street';

  /** Throws if WebGL2 is missing (the detective game then uses its list of places). */
  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: true });
    if (!gl) throw new Error('no WebGL2');
    this.gl = gl;
    this.build();
    this.setScene('street');
  }

  private program(vs: string, fs: string): WebGLProgram {
    const gl = this.gl;
    const p = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    return p;
  }

  private build(): void {
    const gl = this.gl;
    this.progs = {
      box: this.program(BOX_VS, BOX_FS),
      rain: this.program(RAIN_VS, RAIN_FS),
      sprite: this.program(SPRITE_VS, SPRITE_FS),
    };
    const b = this.progs.box;
    this.boxVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.boxVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, CUBE, gl.STATIC_DRAW);
    for (const [name, off] of [
      ['aPos', 0],
      ['aNor', 3],
    ] as const) {
      const loc = gl.getAttribLocation(b, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 24, off * 4);
    }
    this.boxBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boxBuf);
    for (const [name, size, off] of [
      ['iPos', 3, 0],
      ['iSize', 3, 3],
      ['iCol', 3, 6],
      ['iEmit', 1, 9],
    ] as const) {
      const loc = gl.getAttribLocation(b, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 40, off * 4);
      gl.vertexAttribDivisor(loc, 1);
    }
    // rain: 1400 drops, two ends each
    const drops = new Float32Array(1400 * 8);
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1400; i++) {
      const x = rnd();
      const z = rnd();
      const y = rnd();
      drops.set([x, z, y, 0, x, z, y, 1], i * 8);
    }
    this.rainVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.rainVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, drops, gl.STATIC_DRAW);
    const r = gl.getAttribLocation(this.progs.rain, 'aR');
    gl.enableVertexAttribArray(r);
    gl.vertexAttribPointer(r, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    for (const s of SPOTS) this.texture(s.icon);
  }

  setScene(scene: Scene): void {
    this.scene = scene;
    this.layout = scene === 'street' ? street() : labyrinth();
    const data = new Float32Array(this.layout.boxes.length * 10);
    this.layout.boxes.forEach((b, i) =>
      data.set([...(b.slice(0, 9) as number[]), b[9] ?? 0], i * 10),
    );
    this.boxCount = this.layout.boxes.length;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.boxBuf);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, data, this.gl.STATIC_DRAW);
  }

  /** An emoji drawn once into a texture. */
  private texture(icon: string): WebGLTexture {
    const have = this.textures.get(icon);
    if (have) return have;
    const gl = this.gl;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.font = '100px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(icon, 64, 70);
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.textures.set(icon, t);
    return t;
  }

  /**
   * One frame. `sprites`: people and clues to show (with a glow if not yet looked at),
   * and in the labyrinth a marker at the next door.
   */
  draw(
    cam: Camera,
    t: number,
    sprites: { at: [number, number]; icon: string; person: boolean; fresh: boolean }[],
  ): void {
    const gl = this.gl;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    const L = this.layout;
    gl.clearColor(L.fog[0], L.fog[1], L.fog[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const eye = [cam.x, 1.6 + Math.sin(t * 6) * 0.01, cam.z];
    const v = view(eye, cam.yaw, cam.pitch);
    const vp = mul(perspective((65 * Math.PI) / 180, w / Math.max(1, h), 0.05, 80), v.m);

    // boxes
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    const b = this.progs.box;
    gl.useProgram(b);
    const u = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
    gl.uniformMatrix4fv(u(b, 'uVP'), false, vp);
    gl.uniform3fv(u(b, 'uEye'), eye);
    gl.uniform3fv(u(b, 'uFog'), L.fog);
    gl.uniform3fv(
      u(b, 'uLP'),
      L.lights.flatMap((l) => l.pos),
    );
    gl.uniform3fv(
      u(b, 'uLC'),
      L.lights.flatMap((l) => l.col),
    );
    gl.uniform1f(u(b, 'uMoon'), L.moon);
    gl.uniform1f(u(b, 'uTime'), t);
    gl.bindVertexArray(this.boxVao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.boxCount);

    // billboards
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const s = this.progs.sprite;
    gl.useProgram(s);
    gl.uniformMatrix4fv(u(s, 'uVP'), false, vp);
    gl.uniform3fv(u(s, 'uRight'), v.right);
    gl.uniform3fv(u(s, 'uUp'), v.up);
    gl.bindVertexArray(null);
    for (const sp of sprites) {
      const y = sp.person ? 1.2 : 0.9 + Math.sin(t * 2 + sp.at[0]) * 0.08;
      if (sp.fresh) {
        gl.depthMask(false);
        gl.uniform1i(u(s, 'uGlow'), 1);
        gl.uniform3fv(u(s, 'uCenter'), [sp.at[0], y, sp.at[1]]);
        gl.uniform1f(u(s, 'uSize'), sp.person ? 0.9 : 0.6);
        gl.uniform3fv(u(s, 'uTint'), this.scene === 'street' ? [0.4, 0.8, 1] : [1, 0.3, 0.5]);
        gl.uniform1f(u(s, 'uPulse'), 0.5 + 0.5 * Math.sin(t * 4));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.depthMask(true);
      }
      gl.uniform1i(u(s, 'uGlow'), 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture(sp.icon));
      gl.uniform1i(u(s, 'uTex'), 0);
      gl.uniform3fv(u(s, 'uCenter'), [sp.at[0], y, sp.at[1]]);
      gl.uniform1f(u(s, 'uSize'), sp.person ? 0.55 : 0.32);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // rain
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    const r = this.progs.rain;
    gl.useProgram(r);
    gl.uniformMatrix4fv(u(r, 'uVP'), false, vp);
    gl.uniform3fv(u(r, 'uEye'), eye);
    gl.uniform1f(u(r, 'uTime'), t);
    gl.uniform3fv(u(r, 'uRain'), L.rain);
    gl.bindVertexArray(this.rainVao);
    gl.drawArrays(gl.LINES, 0, 2800);
    gl.depthMask(true);
    gl.bindVertexArray(null);
  }
}

/** Move the camera, kept inside the scene (and before the next unopened door). */
export function walk(
  cam: Camera,
  forward: number,
  strafe: number,
  scene: Scene,
  step: number,
): Camera {
  const fx = Math.sin(cam.yaw);
  const fz = -Math.cos(cam.yaw);
  const b = BOUNDS[scene];
  const minZ = scene === 'labyrinth' ? Math.max(b.z[0], doorZ(step) + 0.7) : b.z[0];
  return {
    ...cam,
    x: Math.min(b.x[1], Math.max(b.x[0], cam.x + fx * forward + Math.cos(cam.yaw) * strafe)),
    z: Math.min(b.z[1], Math.max(minZ, cam.z + fz * forward + Math.sin(cam.yaw) * strafe)),
  };
}

export type { Spot };
