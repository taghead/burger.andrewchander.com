import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  untracked,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Game } from '../game/game';
import { burgerMesh, glDepth, glPlan, scatter } from './depth';
import { ART_INDEX, Art, OUTLINED } from '../game/art';
import { BW_TONES, Tone, nextTone } from './tones';

const MAX_BURGERS = 27;
const MAX_SPRITES = 33;

const FLOOR_VS = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FLOOR_FS = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform float uTime, uFloor, uTunnel, uHue, uKick;
uniform int uArt;
out vec4 o;
vec3 hue(float h) { return 0.55 + 0.45 * cos(6.28318 * (h + vec3(0.0, 0.33, 0.67))); }
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 col = vec3(0.0);
  float a = 0.0;
  float horizon = -0.08;
  if (uFloor > 0.0 && p.y < horizon) {
    float z = 0.3 / (horizon - p.y);
    vec2 uv = vec2(p.x * z * 1.6, z + uTime * (1.2 + uKick * 4.0));
    vec2 g = abs(fract(uv) - 0.5) / fwidth(uv);
    float line = 1.0 - min(min(g.x, g.y), 1.0);
    float k = line * exp(-z * 0.09) * uFloor;
    col += hue(uHue) * k;
    a += k * 0.85;
  }
  float glow = exp(-abs(p.y - horizon) * 16.0) * 0.45 * uFloor;
  col += hue(uHue + 0.08) * glow;
  a += glow;
  if (uTunnel > 0.0) {
    float r = length(p);
    float ang = atan(p.y, p.x);
    float tz = 0.32 / max(r, 0.02) + uTime * (1.6 + uKick * 5.0);
    float ring = smoothstep(0.88, 1.0, fract(tz));
    float spoke = smoothstep(0.94, 1.0, fract(ang * 0.95493));
    float k = (ring + spoke * 0.5) * smoothstep(0.06, 0.45, r) * uTunnel;
    col += hue(uHue + 0.5) * k;
    a += k * 0.7;
  }
  a = clamp(a, 0.0, 1.0);
  float g = dot(col, vec3(0.3, 0.59, 0.11));
  if (uArt == 6 || uArt == 7) col = vec3(g * 1.3);
  else if (uArt == 3) col = vec3(g * 1.2, g * 1.0, g * 0.7);
  else if (uArt == 10) col = mix(col, vec3(0.9, 0.85, 0.8), 0.45);
  else if (uArt == 4 || uArt == 5) col = floor(col * 5.0 + 0.5) / 5.0;
  o = vec4(col * a, a);
}`;

/** Shared by burgers and sprites: fly towards the camera, ortho→perspective by uPersp. */
const PROJECT = `
uniform float uTime, uPersp, uAspect, uSpread, uKick;
uniform int uArt;
uniform vec2 uRes;
vec4 project(vec3 world, float zc) {
  float w = -world.z;
  vec4 persp = vec4(world.x * 1.7 / uAspect, world.y * 1.7, zc * w, w);
  vec4 ortho = vec4(world.x * 0.2 / uAspect, world.y * 0.2, zc, 1.0);
  return mix(ortho, persp, uPersp);
}
float travel(float phase) { return -mod(phase + uTime * (1.0 + uKick * 3.0), 12.0) - 2.0; }
`;

const BURGER_VS = `#version 300 es
in vec3 aPos;
in vec3 aNor;
in vec3 aCol;
in vec4 aInst;
${PROJECT}
uniform float uOutline;
out vec3 vCol;
out vec3 vNor;
out vec3 vView;
out float vFade;
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
void main() {
  float spin = uTime * (0.7 + uKick * 5.0) + aInst.w * 6.2832;
  mat3 R = rotY(spin) * rotX(0.4 + 0.25 * sin(aInst.w * 9.0 + uTime));
  float z = travel(aInst.z);
  vec3 world = vec3(aInst.x * uSpread, aInst.y * uSpread * 0.55, z) + R * ((aPos + aNor * uOutline) * 0.45);
  float zc = clamp((-world.z - 1.0) / 14.0, 0.0, 1.0) * 2.0 - 1.0;
  gl_Position = project(world, zc);
  if (uArt == 5) {
    // PS1 wobble: vertices snap to a coarse screen grid
    vec2 grid = uRes / 6.0;
    gl_Position.xy = floor(gl_Position.xy / gl_Position.w * grid + 0.5) / grid * gl_Position.w;
  }
  vView = world;
  vCol = aCol;
  vNor = R * aNor;
  vFade = smoothstep(14.0, 10.0, -z) * smoothstep(1.6, 3.0, -z);
}`;

const BURGER_FS = `#version 300 es
precision highp float;
precision highp int;
in vec3 vCol;
in vec3 vNor;
in vec3 vView;
in float vFade;
uniform float uAlpha;
uniform int uArt;
uniform float uOutline;
uniform vec3 uInk;
out vec4 o;
void main() {
  float a = uAlpha * vFade;
  if (uOutline > 0.0) {
    o = vec4(uInk * a, a);
    return;
  }
  vec3 L = normalize(vec3(0.4, 0.8, 0.6));
  vec3 N = normalize(vNor);
  if (uArt == 5) N = normalize(cross(dFdx(vView), dFdy(vView)));
  vec3 V = normalize(-vView);
  float l = dot(N, L);
  float d = max(l, 0.0);
  vec3 c;
  if (uArt == 0) {
    // 3D CG: soft light and a highlight
    vec3 H = normalize(L + V);
    c = vCol * (0.28 + 0.75 * d) + pow(max(dot(N, H), 0.0), 32.0) * 0.35;
  } else if (uArt == 1) {
    // anime: three cel bands and a rim light
    float b = l > 0.55 ? 1.0 : l > 0.05 ? 0.72 : 0.48;
    c = vCol * b + smoothstep(0.55, 0.75, 1.0 - abs(dot(N, V))) * 0.18;
  } else if (uArt == 2) {
    c = vCol * (l > 0.15 ? 1.08 : 0.7);
  } else if (uArt == 3) {
    float g = dot(vCol, vec3(0.3, 0.59, 0.11)) * (l > 0.1 ? 1.15 : 0.7);
    c = vec3(g * 1.1, g * 0.95, g * 0.7);
  } else if (uArt == 4) {
    c = floor(vCol * (0.4 + 0.6 * d) * 4.0 + 0.5) / 4.0;
  } else if (uArt == 5) {
    c = floor(vCol * (0.3 + 0.7 * d) * 16.0) / 16.0;
  } else if (uArt == 6) {
    // ink: white paper, hatching in the shadows
    float hatch = mod(gl_FragCoord.x + gl_FragCoord.y, 5.0) < 1.6 ? 0.12 : 0.92;
    c = vec3(l > 0.3 ? 0.95 : hatch);
  } else if (uArt == 7) {
    float g = dot(vCol, vec3(0.3, 0.59, 0.11)) * (0.25 + 1.1 * d);
    c = vec3(smoothstep(0.05, 0.6, g));
  } else if (uArt == 8) {
    // comic: halftone dots in the shade
    float r = length(fract(gl_FragCoord.xy / 6.0) - 0.5);
    c = min(vCol * 1.3, vec3(1.0)) * (r < (1.0 - d) * 0.55 ? 0.4 : 1.0);
  } else if (uArt == 9) {
    // neon: dark bodies, glowing rims
    float rim = pow(1.0 - abs(dot(N, V)), 2.0);
    c = vCol * 0.1 + (vCol * 1.4 + vec3(0.3, 0.0, 0.5)) * rim * 1.5;
  } else {
    // watercolour: pale, soft, a little blotchy
    float blot = 0.9 + 0.1 * sin(gl_FragCoord.x * 0.05 + sin(gl_FragCoord.y * 0.07) * 3.0);
    c = mix(vCol, vec3(1.0), 0.32) * (0.72 + 0.3 * d) * blot;
  }
  o = vec4(c * a, a);
}`;

const SPRITE_VS = `#version 300 es
in vec4 aInst;
${PROJECT}
uniform float uSize;
out float vFade;
void main() {
  float z = travel(aInst.z * 1.3);
  vec3 world = vec3(aInst.x * uSpread * 1.3, aInst.y * uSpread * 0.8, z);
  float zc = clamp((-world.z - 1.0) / 14.0, 0.0, 1.0) * 2.0 - 1.0;
  gl_Position = project(world, zc);
  gl_PointSize = uSize * mix(1.0, 3.0 / -z, uPersp);
  vFade = smoothstep(14.0, 9.0, -z) * smoothstep(1.4, 2.6, -z);
}`;

const SPRITE_FS = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uTex;
uniform float uAlpha;
uniform int uArt;
in float vFade;
out vec4 o;
void main() {
  vec4 t = texture(uTex, gl_PointCoord);
  if (uArt == 6 || uArt == 7) t.rgb = vec3(dot(t.rgb, vec3(0.3, 0.59, 0.11)));
  o = t * uAlpha * vFade;
}`;

/**
 * The site slowly turning into WebGL as the stages climb: flat 2D sprites first, then a
 * perspective floor, 3D burgers, a tunnel, and the player tilting into the scene (see
 * glPlan). Raw WebGL2, no library. Nothing at all until stage 6, nothing if the browser
 * has no WebGL2, a still frame with reduced motion, and no drawing while the tab is hidden.
 */
@Component({
  selector: 'app-webgl-stage',
  template: `<canvas #canvas class="gl" [class.pixelated]="chunky()" aria-hidden="true"></canvas>
    @if (veil(); as v) {
      <!-- eslint-disable-next-line @angular-eslint/template/no-inline-styles -->
      <div [class]="'veil art-' + art()" [style.opacity]="v" aria-hidden="true"></div>
    }`,
  styles: `
.gl
  position: fixed
  inset: 0
  z-index: -1
  width: 100vw
  height: 100vh
  pointer-events: none
  display: block
  &.pixelated
    image-rendering: pixelated
// The art style over the whole page: grain, halftone, scanlines, paper…
.veil
  position: fixed
  inset: 0
  z-index: 7990
  pointer-events: none
.art-noir, .art-rubberhose
  background: radial-gradient(ellipse at center, transparent 55%, rgba(0, 0, 0, 0.55)), repeating-radial-gradient(circle at 17% 32%, rgba(0, 0, 0, 0.1) 0 1px, transparent 1px 3px), repeating-radial-gradient(circle at 71% 64%, rgba(255, 255, 255, 0.06) 0 1px, transparent 1px 4px)
  animation: grain 0.8s steps(4) infinite
.art-rubberhose
  background-color: rgba(214, 180, 120, 0.22)
  mix-blend-mode: multiply
.art-comic
  background: radial-gradient(circle, rgba(0, 0, 0, 0.16) 1.2px, transparent 1.6px) 0 0 / 7px 7px
  box-shadow: inset 0 0 0 6px #111
.art-pixel, .art-lowpoly
  background: repeating-linear-gradient(rgba(0, 0, 0, 0.14) 0 1px, transparent 1px 3px)
.art-neon
  background: repeating-linear-gradient(rgba(0, 0, 0, 0.12) 0 1px, transparent 1px 3px)
  box-shadow: inset 0 0 80px rgba(255, 0, 170, 0.35), inset 0 0 160px rgba(0, 220, 255, 0.2)
.art-ink, .art-watercolor
  background: radial-gradient(ellipse at 30% 20%, rgba(255, 240, 210, 0.5), transparent 60%), radial-gradient(ellipse at 80% 80%, rgba(240, 225, 200, 0.45), transparent 55%), repeating-linear-gradient(83deg, rgba(120, 100, 70, 0.05) 0 1px, transparent 1px 9px)
  mix-blend-mode: multiply
.art-watercolor
  background-color: rgba(255, 240, 230, 0.12)
.art-anime
  background: radial-gradient(circle at 12% 8%, rgba(255, 255, 255, 0.28), transparent 35%), radial-gradient(circle at 92% 95%, rgba(140, 200, 255, 0.18), transparent 40%)
  mix-blend-mode: screen
.art-toon
  box-shadow: inset 0 0 0 5px #111, inset 0 0 0 9px #ffeb3b
.art-model
  background: radial-gradient(ellipse at center, transparent 60%, rgba(0, 0, 0, 0.35))
@keyframes grain
  to
    background-position: 0 0, 7px 3px, -5px 9px
@media (prefers-reduced-motion: reduce)
  .veil
    animation: none
`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WebglStage {
  private readonly game = inject(Game);
  private readonly doc = inject(DOCUMENT);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  /** 0–1: how far into WebGL the current stage is. */
  readonly depth = computed(() => glDepth(this.game.scene()?.n ?? 0));
  private readonly hue = computed(() => (this.game.scene()?.hue ?? 0) / 360);
  private readonly motif = computed(() => this.game.scene()?.motif || '🍔');
  /** The stage's art style (from stage 2; plain before). */
  readonly art = computed<Art>(() => {
    const s = this.game.scene();
    return s && s.n > 1 ? s.art : 'model';
  });
  /** How strongly the page takes on the art style: gently at first, fully by stage 100. */
  protected readonly veil = computed(() => {
    const n = this.game.scene()?.n ?? 0;
    return n > 1 ? +Math.min(1, 0.3 + glDepth(Math.max(n, 6)) * 0.9).toFixed(2) : 0;
  });
  /** Pixel and PS1 styles render at a low resolution, scaled up without smoothing. */
  protected readonly chunky = computed(() => this.art() === 'pixel' || this.art() === 'lowpoly');

  private gl: WebGL2RenderingContext | null = null;
  private progs: { floor: WebGLProgram; burger: WebGLProgram; sprite: WebGLProgram } | null = null;
  private vaos: { burger: WebGLVertexArrayObject; sprite: WebGLVertexArrayObject } | null = null;
  private tex: WebGLTexture | null = null;
  private burgerVerts = 0;
  private frame = 0;
  private kick = 0;
  private tilt = 0;
  private readonly start = performance.now();
  private readonly still =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    const root = this.doc.documentElement;
    effect(() => {
      const d = this.depth();
      const plan = glPlan(d);
      untracked(() => {
        if (d > 0 && !this.gl) this.init();
        root.style.setProperty('--gl-page', plan.page.toFixed(3));
        if (this.gl && d > 0) root.dataset['gl'] = 'webgl2';
        else delete root.dataset['gl'];
        if (this.still) this.draw();
        else if (d > 0 && !this.frame) this.loop();
      });
    });
    let tone: Tone = 'silver';
    let toneTimer: ReturnType<typeof setTimeout> | undefined;
    const drift = () => {
      tone = nextTone(tone);
      root.style.setProperty('--bw-filter', BW_TONES[tone]);
      toneTimer = setTimeout(drift, 6000 + Math.random() * 3000);
    };
    inject(DestroyRef).onDestroy(() => clearTimeout(toneTimer));
    effect(() => {
      const art = this.art();
      const n = this.game.scene()?.n ?? 0;
      if (n > 1) root.dataset['art'] = art;
      else delete root.dataset['art'];
      // Black-and-white stages drift between tones (not with reduced motion).
      clearTimeout(toneTimer);
      root.style.setProperty('--bw-filter', BW_TONES.silver);
      tone = 'silver';
      if (n > 1 && (art === 'noir' || art === 'ink') && !this.still)
        toneTimer = setTimeout(drift, 4000);
      if (this.still) untracked(() => this.draw());
    });
    effect(() => {
      const m = this.motif();
      untracked(() => this.paintMotif(m));
    });
    effect(() => {
      this.game.pressTick();
      this.kick = 1;
      if (this.still) untracked(() => this.draw());
    });
    const onMove = (e: PointerEvent) => {
      this.tilt = (e.clientX / innerWidth) * 2 - 1;
      root.style.setProperty('--gl-tilt', this.still ? '0' : this.tilt.toFixed(3));
    };
    addEventListener('pointermove', onMove, { passive: true });
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.frame);
      removeEventListener('pointermove', onMove);
      delete root.dataset['gl'];
      delete root.dataset['art'];
      root.style.removeProperty('--gl-page');
      root.style.removeProperty('--gl-tilt');
    });
  }

  private init(): void {
    const canvas = this.canvas().nativeElement;
    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true });
    } catch {
      gl = null;
    }
    if (!gl) return;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.gl = null;
    });
    const make = (vs: string, fs: string) => {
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
    };
    try {
      this.progs = {
        floor: make(FLOOR_VS, FLOOR_FS),
        burger: make(BURGER_VS, BURGER_FS),
        sprite: make(SPRITE_VS, SPRITE_FS),
      };
    } catch (e) {
      console.warn('🍔 WebGL stage off:', e);
      return;
    }
    const attr = (p: WebGLProgram, name: string) => gl.getAttribLocation(p, name);
    // Burgers: one mesh, instanced.
    const mesh = burgerMesh();
    this.burgerVerts = mesh.length / 9;
    const burger = gl.createVertexArray()!;
    gl.bindVertexArray(burger);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    const b = this.progs.burger;
    [
      ['aPos', 0],
      ['aNor', 3],
      ['aCol', 6],
    ].forEach(([n, off]) => {
      const loc = attr(b, n as string);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 36, (off as number) * 4);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, scatter(MAX_BURGERS, 3), gl.STATIC_DRAW);
    const bi = attr(b, 'aInst');
    gl.enableVertexAttribArray(bi);
    gl.vertexAttribPointer(bi, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(bi, 1);
    // Sprites: points.
    const sprite = gl.createVertexArray()!;
    gl.bindVertexArray(sprite);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, scatter(MAX_SPRITES, 33), gl.STATIC_DRAW);
    const si = attr(this.progs.sprite, 'aInst');
    gl.enableVertexAttribArray(si);
    gl.vertexAttribPointer(si, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.vaos = { burger, sprite };
    this.tex = gl.createTexture();
    this.gl = gl;
    this.paintMotif(this.motif());
  }

  /** The stage's motif emoji, drawn once into a texture. */
  private paintMotif(m: string): void {
    const gl = this.gl;
    if (!gl || !this.tex) return;
    const c = this.doc.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    if (!g) return;
    g.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(m, 64, 70);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  private loop(): void {
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (!this.gl || this.depth() <= 0) return;
      if (!this.doc.hidden) this.draw();
      this.loop();
    });
  }

  private draw(): void {
    const gl = this.gl;
    const progs = this.progs;
    const vaos = this.vaos;
    if (!gl || !progs || !vaos) return;
    const canvas = gl.canvas as HTMLCanvasElement;
    const art = this.art();
    const artIndex = ART_INDEX[art];
    const dpr =
      Math.min(devicePixelRatio || 1, 1.25) *
      (art === 'pixel' ? 0.2 : art === 'lowpoly' ? 0.45 : 1);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const d = this.depth();
    if (d <= 0) return;
    const plan = glPlan(d);
    const t = this.still ? 7 : (performance.now() - this.start) / 1000;
    this.kick *= 0.9;
    const kick = this.still ? 0 : this.kick;
    const hue = this.hue();
    const aspect = w / Math.max(1, h);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    // 1. floor, horizon, tunnel
    if (plan.floor > 0 || plan.tunnel > 0) {
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(progs.floor);
      const u = (n: string) => gl.getUniformLocation(progs.floor, n);
      gl.uniform2f(u('uRes'), w, h);
      gl.uniform1f(u('uTime'), t);
      gl.uniform1f(u('uFloor'), plan.floor);
      gl.uniform1f(u('uTunnel'), plan.tunnel);
      gl.uniform1f(u('uHue'), hue + 0.08);
      gl.uniform1f(u('uKick'), kick);
      gl.uniform1i(u('uArt'), artIndex);
      gl.bindVertexArray(null);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const shared = (p: WebGLProgram) => {
      const u = (n: string) => gl.getUniformLocation(p, n);
      gl.uniform1f(u('uTime'), t);
      gl.uniform1f(u('uPersp'), plan.persp);
      gl.uniform1f(u('uAspect'), aspect);
      gl.uniform1f(u('uSpread'), 2.6 + plan.persp * 1.4);
      gl.uniform1f(u('uKick'), kick);
      gl.uniform1i(u('uArt'), artIndex);
      gl.uniform2f(u('uRes'), w, h);
      return u;
    };
    // 2. sprites (the stage's motif)
    if (plan.sprites > 0 && this.tex) {
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(progs.sprite);
      const u = shared(progs.sprite);
      gl.uniform1f(u('uSize'), 44 * dpr);
      gl.uniform1f(u('uAlpha'), 0.35 + 0.25 * (1 - plan.persp));
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(u('uTex'), 0);
      gl.bindVertexArray(vaos.sprite);
      gl.drawArrays(gl.POINTS, 0, plan.sprites);
    }
    // 3. burgers
    if (plan.burgers > 0) {
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(progs.burger);
      const u = shared(progs.burger);
      gl.uniform1f(u('uAlpha'), 0.9);
      gl.bindVertexArray(vaos.burger);
      gl.enable(gl.CULL_FACE);
      if (OUTLINED.has(art)) {
        // inked outline: the back faces, pushed out along the normals, in black
        gl.cullFace(gl.FRONT);
        gl.uniform1f(u('uOutline'), art === 'rubberhose' || art === 'ink' ? 0.09 : 0.06);
        const ink =
          art === 'noir' ? [0, 0, 0] : art === 'ink' ? [0.05, 0.04, 0.04] : [0.08, 0.04, 0.06];
        gl.uniform3f(u('uInk'), ink[0]!, ink[1]!, ink[2]!);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, this.burgerVerts, plan.burgers);
      }
      gl.cullFace(gl.BACK);
      gl.uniform1f(u('uOutline'), 0);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, this.burgerVerts, plan.burgers);
      gl.disable(gl.CULL_FACE);
    }
    gl.bindVertexArray(null);
  }
}
