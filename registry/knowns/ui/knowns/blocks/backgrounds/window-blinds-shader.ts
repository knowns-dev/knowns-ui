/** @registry part-of="window-blinds" */
import type {
  DustMote,
  WindowBlindsEdge,
  WindowBlindsPalette,
} from "./window-blinds-utils";
import { createDustMotes, edgeIndex, rgbToVec3 } from "./window-blinds-utils";

export interface BlindsShaderParams {
  width: number;
  height: number;
  dpr: number;
  time: number;
  openness: number;
  angle: number;
  slats: number;
  softness: number;
  wind: number;
  intensity: number;
  dust: boolean;
  edge: WindowBlindsEdge;
  dark: boolean;
  seed: number;
  ripples: readonly [
    [number, number, number, number],
    [number, number, number, number],
    [number, number, number, number],
  ];
  palette: WindowBlindsPalette;
}

export interface BlindsWebGLRenderer {
  readonly isWebGL2: boolean;
  render(params: BlindsShaderParams): void;
  destroy(): void;
}

const MOTE_COUNT = 44;

/* Shared GLSL optical blinds light field + organic paper edge (compatible with both ES 3.00 and ES 1.00). */
const GLSL_SHARED_OPTICS = `
float h11(float p) {
  float k = fract(p * 0.1031);
  k *= k + 33.33;
  return fract(k * (k + k));
}

float h21(vec2 p) {
  vec2 k = fract(p * vec2(0.1031, 0.11369));
  k += dot(k, k.yx + 33.33);
  return fract((k.x + k.y) * k.x);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x),
    mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm3(vec2 p) {
  float sum = 0.0;
  float amp = 0.54;
  mat2 m = mat2(0.82, 0.57, -0.57, 0.82);
  for (int i = 0; i < 3; i++) {
    sum += amp * vnoise(p);
    p = m * p * 2.03 + vec2(11.3, 7.1);
    amp *= 0.48;
  }
  return sum;
}

vec2 evalRipple(vec2 uv, vec4 rip) {
  float age = rip.z;
  float strength = rip.w;
  if (strength <= 0.001 || age < 0.0 || age > 2.8) return vec2(0.0);
  float distV = abs(uv.y - rip.y);
  float distU = abs(uv.x - rip.x);
  float front = age * 0.62;
  float delta = distV - front;
  float bandW = 0.14 + age * 0.08;
  float attack = clamp(age / 0.07, 0.0, 1.0);
  float decay = exp(-age * 1.28) * exp(-distU * 0.65);
  float env = exp(-(delta * delta) / (bandW * bandW)) * strength * decay * attack;
  if (env <= 0.0008) return vec2(0.0);
  return vec2(
    sin(delta * 17.0 - age * 8.5) * 0.22 * env,
    cos(delta * 13.0 - age * 6.5) * 0.14 * env
  );
}

/* Returns vec2(transmittanceLight, travelDistFromWindow). */
vec2 evalBlindsOptics(
  vec2 uv,
  float time,
  float openness,
  float angleDeg,
  float slats,
  float softness,
  float wind,
  float seed,
  vec4 r0,
  vec4 r1,
  vec4 r2
) {
  float lightDir = angleDeg >= 0.0 ? 1.0 : -1.0;
  float travel = clamp(lightDir > 0.0 ? uv.x : 1.0 - uv.x, 0.0, 1.0);
  float rad = angleDeg * 0.0174532925;
  float slope = tan(rad) * 0.72;

  /* True trapezoidal perspective divergence across the plaster wall */
  float persp = 1.0 + 0.26 * travel;
  float projectedY = (uv.y - 0.5 - (travel - 0.5) * slope) / persp + 0.5;

  float coord = projectedY * slats;
  float slatIdx = floor(coord);
  float seedShift = mod(seed, 97.0) * 0.37;
  float slatRand = h11(slatIdx + 17.3 + seedShift) - 0.5;
  float slatRand2 = h11(slatIdx * 1.91 + 5.7 + seedShift) - 0.5;

  /* Organic phase-offset breeze sway per slat */
  float swayShift = 0.0;
  float swayOpen = 0.0;
  if (wind > 0.001) {
    float ph = slatIdx * 0.62 + seedShift;
    float primary = sin(time * 0.85 + ph);
    float secondary = sin(time * 1.45 + ph * 1.37 + travel * 1.4);
    float breath = 0.78 + 0.22 * sin(time * 0.24);
    swayShift = (primary * 0.68 + secondary * 0.32) * 0.065 * wind * breath * (0.45 + 0.55 * travel);
    swayOpen = (primary * 0.55 - secondary * 0.45) * 0.042 * wind * breath;
  }

  /* Damped traveling click ripples propagating along the slats */
  vec2 rip = evalRipple(uv, r0) + evalRipple(uv, r1) + evalRipple(uv, r2);

  float localCoord = coord + swayShift + rip.x + slatRand * 0.035;
  float cell = fract(localCoord);
  float distCenter = abs(cell - 0.5);

  float localOpen = clamp(openness + slatRand2 * 0.035 + swayOpen + rip.y, 0.08, 0.94);
  float halfLit = localOpen * 0.5;

  /* Distance-dependent optical solar penumbra: crisper near the window, feathered across the wall */
  float penumbra = (0.025 + softness * 0.21) * (0.46 + 0.96 * travel);
  float light = 1.0 - smoothstep(halfLit - penumbra, halfLit + penumbra, distCenter);

  /* Subtle offset architectural window mullion shadow */
  float mullionCenter = (lightDir > 0.0 ? 0.34 : 0.66) + (uv.y - 0.5) * sin(rad) * 0.14;
  float mullionHalf = 0.015 + 0.008 * travel;
  float mullionSoft = 0.012 + softness * 0.048 * (0.55 + 0.85 * travel);
  float mullionMask = smoothstep(mullionHalf, mullionHalf + mullionSoft, abs(uv.x - mullionCenter));
  light *= 0.42 + 0.58 * mullionMask;

  /* Delicate vertical Venetian ladder-tape / tilt-string shadows */
  float cordA = (lightDir > 0.0 ? 0.22 : 0.78) + sin(time * 0.95 + uv.y * 2.4) * 0.0028 * wind;
  float cordB = (lightDir > 0.0 ? 0.74 : 0.26) + sin(time * 0.82 + uv.y * 2.1 + 1.8) * 0.0032 * wind;
  float cordSoft = 0.004 + softness * 0.014 * (0.6 + 0.7 * travel);
  float cordMaskA = smoothstep(0.0022, 0.0022 + cordSoft, abs(uv.x - cordA));
  float cordMaskB = smoothstep(0.0022, 0.0022 + cordSoft, abs(uv.x - cordB));
  light *= (0.76 + 0.24 * cordMaskA) * (0.78 + 0.22 * cordMaskB);

  /* Gentle hanging pull-cord shadow on the far side */
  float pullX = (lightDir > 0.0 ? 0.85 : 0.15) + sin(time * 0.72 + 0.9) * 0.005 * wind * clamp(uv.y / 0.7, 0.0, 1.0);
  if (uv.y < 0.74) {
    float pullSoft = 0.003 + softness * 0.012 * (0.6 + 0.6 * travel);
    float pullMask = smoothstep(0.0018, 0.0018 + pullSoft, abs(uv.x - pullX));
    float endFade = smoothstep(0.74, 0.68, uv.y);
    light *= 1.0 - (1.0 - pullMask) * 0.22 * endFade;
  }

  /* Gentle window headrail / sill envelope + natural inverse falloff across the room */
  float topRail = smoothstep(-0.08, 0.09 + softness * 0.06, projectedY);
  float botRail = smoothstep(1.08, 0.91 - softness * 0.06, projectedY);
  float windowFalloff = (0.76 + 0.24 * topRail * botRail) * (1.0 - travel * 0.18);

  return vec2(clamp(light * windowFalloff, 0.0, 1.0), travel);
}

float evalOrganicDeckleAlpha(vec2 uv, vec2 worldP, vec2 res, float seedOff) {
  vec2 pad = vec2(0.052, 0.064);
  vec2 c = abs(uv - 0.5) - (vec2(0.5) - pad);
  float boxDist = max(c.x, c.y);
  float deckle = (fbm3(worldP * 28.0 + seedOff) - 0.46) * 0.012
               + (vnoise(worldP * 135.0 + seedOff + 3.1) - 0.5) * 0.0036;
  float px = 1.5 / max(1.0, min(res.x, res.y));
  return 1.0 - smoothstep(-px, px, boxDist - deckle);
}
`;

function buildWallVert(gl2: boolean): string {
  if (gl2) {
    return `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad;
out vec2 vUv;
void main() {
  vUv = vec2(aQuad.x * 0.5 + 0.5, 0.5 - aQuad.y * 0.5);
  gl_Position = vec4(aQuad, 0.0, 1.0);
}`;
  }
  return `
precision highp float;
attribute vec2 aQuad;
varying vec2 vUv;
void main() {
  vUv = vec2(aQuad.x * 0.5 + 0.5, 0.5 - aQuad.y * 0.5);
  gl_Position = vec4(aQuad, 0.0, 1.0);
}`;
}

function buildWallFrag(gl2: boolean): string {
  const header = gl2
    ? `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragOut;`
    : `
precision highp float;
varying vec2 vUv;`;
  const outName = gl2 ? "fragOut" : "gl_FragColor";

  return `${header}

uniform vec2 uRes;
uniform float uTime;
uniform float uOpenness;
uniform float uAngle;
uniform float uSlats;
uniform float uSoftness;
uniform float uWind;
uniform float uIntensity;
uniform float uEdge;
uniform float uDark;
uniform float uSeed;

uniform vec3 uLitCore;
uniform vec3 uLitBase;
uniform vec3 uPenumbra;
uniform vec3 uShadeBase;
uniform vec3 uShadeDeep;
uniform vec3 uBloom;
uniform float uBloomAlpha;

uniform vec4 uRipple0;
uniform vec4 uRipple1;
uniform vec4 uRipple2;

${GLSL_SHARED_OPTICS}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 worldP = vec2(uv.x * aspect, uv.y);
  float seedOff = mod(uSeed * 1.73, 37.0);

  vec2 optics = evalBlindsOptics(
    uv,
    uTime,
    uOpenness,
    uAngle,
    uSlats,
    uSoftness,
    uWind,
    uSeed,
    uRipple0,
    uRipple1,
    uRipple2
  );
  float rawLight = optics.x;
  float travel = optics.y;

  /* Intensity gently scales light-shadow contrast around a calm mid-wall tone */
  float contrast = clamp(uIntensity, 0.0, 1.5);
  float L = clamp(mix(0.46, rawLight, min(contrast, 1.0)), 0.0, 1.0);
  if (contrast > 1.0) {
    float boost = (contrast - 1.0) * 0.55;
    L = clamp(mix(L, smoothstep(0.08, 0.92, L), boost), 0.0, 1.0);
  }
  float shadow = 1.0 - L;

  /* Static multi-scale limewash plaster / cotton paper texture (zero temporal flicker) */
  float limeCloud = fbm3(worldP * 3.4 + seedOff);
  float trowel = fbm3(vec2(worldP.x * 8.5, worldP.y * 5.2) + seedOff + 9.4);
  float mineral = vnoise(worldP * 170.0 + seedOff + 2.3);
  float fineGrain = vnoise(worldP * 420.0 + seedOff + 7.9);
  float plasterTex = (limeCloud - 0.5) * 0.068 + (trowel - 0.5) * 0.032 + (mineral - 0.5) * 0.024 + (fineGrain - 0.5) * 0.018;

  /* Warm directional sunlight ramp across sunlit bands */
  float windowGlow = smoothstep(0.95, 0.0, travel);
  vec3 litCol = mix(uLitBase, uLitCore, clamp(windowGlow * 0.62 + L * 0.34, 0.0, 1.0));
  litCol *= 1.0 + plasterTex * (uDark > 0.5 ? 0.9 : 0.72);

  /* Luminous cool sky-bounce indirect shadow fill across shadow troughs */
  float umbraWeight = smoothstep(0.32, 0.96, shadow) * (0.62 + 0.38 * travel);
  vec3 shadeCol = mix(uShadeBase, uShadeDeep, clamp(umbraWeight, 0.0, 1.0));
  shadeCol *= 1.0 + plasterTex * (uDark > 0.5 ? 1.15 : 0.88);

  /* Optical penumbra colour band (subtle warm/cool bounce at beam borders) */
  float penBand = sin(clamp(L, 0.0, 1.0) * 3.14159265);
  penBand = pow(max(0.0, penBand), 1.35);
  vec3 col = mix(shadeCol, litCol, smoothstep(0.03, 0.97, L));
  col = mix(col, uPenumbra * (1.0 + plasterTex * 0.75), penBand * 0.34);

  /* Subtle directional warm atmospheric bloom entering from the window side */
  float entryBloom = pow(max(0.0, 1.0 - travel), 1.65) * (0.35 + 0.65 * L);
  col += uBloom * (entryBloom * uBloomAlpha * min(contrast, 1.2) * (uDark > 0.5 ? 0.42 : 0.28));

  /* Micro anti-banding dither (static spatial hash, never flickers) */
  col += (h21(gl_FragCoord.xy + seedOff) - 0.5) / 255.0;

  float alpha = 1.0;
  if (uEdge > 0.5) {
    alpha = evalOrganicDeckleAlpha(uv, worldP, uRes, seedOff);
    /* Whisper-subtle deckle edge fiber highlight */
    float rim = smoothstep(0.15, 0.92, alpha) * (1.0 - smoothstep(0.92, 1.0, alpha));
    col = mix(col, mix(col, uLitCore, 0.16), rim * 0.45);
  }

  ${outName} = vec4(clamp(col, 0.0, 1.0), alpha);
}`;
}

function buildMoteVert(gl2: boolean): string {
  const header = gl2
    ? `#version 300 es
precision highp float;
layout(location = 0) in vec4 aPosVel;
layout(location = 1) in vec4 aMeta;
out float vAlpha;
out float vDepth;`
    : `
precision highp float;
attribute vec4 aPosVel;
attribute vec4 aMeta;
varying float vAlpha;
varying float vDepth;`;

  return `${header}

uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform float uOpenness;
uniform float uAngle;
uniform float uSlats;
uniform float uSoftness;
uniform float uWind;
uniform float uIntensity;
uniform float uEdge;
uniform float uSeed;

uniform vec4 uRipple0;
uniform vec4 uRipple1;
uniform vec4 uRipple2;

${GLSL_SHARED_OPTICS}

void main() {
  float phase = aMeta.x;
  float freq = aMeta.y;
  float radius = aMeta.z;
  float depth = fract(aMeta.w);
  float bright = floor(aMeta.w) / 100.0;

  float driftT = uTime * (0.65 + uWind * 0.65);
  float curlX = sin(uTime * freq * 0.62 + phase) * 0.022 + cos(uTime * freq * 0.31 + phase * 1.7) * 0.012;
  float curlY = cos(uTime * freq * 0.54 + phase * 1.3) * 0.018 + sin(uTime * freq * 0.27 + phase) * 0.009;
  vec2 pos = fract(aPosVel.xy + aPosVel.zw * driftT + vec2(curlX, curlY));

  vec2 optics = evalBlindsOptics(
    pos,
    uTime,
    uOpenness,
    uAngle,
    uSlats,
    uSoftness,
    uWind,
    uSeed,
    uRipple0,
    uRipple1,
    uRipple2
  );

  /* Motes brighten ONLY when drifting through a sunlit band and fade out in shadows */
  float beamGate = smoothstep(0.28, 0.84, optics.x);
  beamGate = pow(beamGate, 1.55);
  float shimmer = 0.72 + 0.28 * sin(uTime * (0.9 + freq * 0.7) + phase * 2.1);

  float aspect = uRes.x / max(1.0, uRes.y);
  float edgeMask = 1.0;
  if (uEdge > 0.5) {
    float seedOff = mod(uSeed * 1.73, 37.0);
    edgeMask = evalOrganicDeckleAlpha(pos, vec2(pos.x * aspect, pos.y), uRes, seedOff);
  }

  vAlpha = beamGate * shimmer * bright * edgeMask * clamp(uIntensity, 0.25, 1.35) * (0.58 + 0.42 * (1.0 - optics.y));
  vDepth = depth;

  vec2 ndc = vec2(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0);
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = max(2.0, radius * 2.4 * uDpr * (0.85 + 0.35 * beamGate));
}`;
}

function buildMoteFrag(gl2: boolean): string {
  const header = gl2
    ? `#version 300 es
precision highp float;
in float vAlpha;
in float vDepth;
out vec4 fragOut;`
    : `
precision highp float;
varying float vAlpha;
varying float vDepth;`;
  const outName = gl2 ? "fragOut" : "gl_FragColor";

  return `${header}

uniform vec3 uMoteColor;
uniform float uDark;

void main() {
  if (vAlpha <= 0.008) discard;
  vec2 p = gl_PointCoord - 0.5;
  float r = length(p) * 2.0;
  if (r > 1.0) discard;

  /* Crisp core for far motes, airy depth-of-field bokeh halo for near motes */
  float core = exp(-r * r * mix(6.5, 2.8, vDepth));
  float halo = smoothstep(1.0, 0.0, r) * 0.28 * vDepth;
  float strength = (core + halo) * vAlpha * (uDark > 0.5 ? 0.88 : 0.72);
  if (strength <= 0.004) discard;
  ${outName} = vec4(uMoteColor, clamp(strength, 0.0, 0.92));
}`;
}

function compileShader(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function linkProgram(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string,
  attribBindings?: ReadonlyArray<readonly [number, string]>,
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  if (attribBindings) {
    for (const [loc, name] of attribBindings) {
      gl.bindAttribLocation(prog, loc, name);
    }
  }
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function packMoteData(motes: readonly DustMote[]): Float32Array {
  // 8 floats per mote: [x, y, vx, vy, phase, freq, radius, floor(bright*100) + clamp(depth, 0, 0.999)]
  const buf = new Float32Array(motes.length * 8);
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i]!;
    const o = i * 8;
    buf[o] = m.x;
    buf[o + 1] = m.y;
    buf[o + 2] = m.vx;
    buf[o + 3] = m.vy;
    buf[o + 4] = m.phase;
    buf[o + 5] = m.freq;
    buf[o + 6] = m.radius;
    const packedBright = Math.max(10, Math.min(99, Math.round(m.bright * 100)));
    const packedDepth = Math.max(0, Math.min(0.995, m.depth));
    buf[o + 7] = packedBright + packedDepth;
  }
  return buf;
}

/**
 * Creates a zero-dependency WebGL2 (with automatic WebGL1 fallback) optical Venetian blinds renderer.
 * Returns null when WebGL is unavailable so WindowBlinds falls back cleanly to Canvas 2D.
 */
export function createBlindsWebGLRenderer(canvas: HTMLCanvasElement): BlindsWebGLRenderer | null {
  const ctxOpts: WebGLContextAttributes = {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: "low-power",
  };

  let isWebGL2 = false;
  let gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;
  try {
    const gl2 = canvas.getContext("webgl2", ctxOpts);
    if (gl2) {
      gl = gl2;
      isWebGL2 = true;
    } else {
      gl = canvas.getContext("webgl", ctxOpts);
    }
  } catch {
    return null;
  }
  if (!gl) return null;

  const wallProg = linkProgram(gl, buildWallVert(isWebGL2), buildWallFrag(isWebGL2), [[0, "aQuad"]]);
  const moteProg = linkProgram(gl, buildMoteVert(isWebGL2), buildMoteFrag(isWebGL2), [
    [0, "aPosVel"],
    [1, "aMeta"],
  ]);
  if (!wallProg || !moteProg) {
    if (wallProg) gl.deleteProgram(wallProg);
    if (moteProg) gl.deleteProgram(moteProg);
    return null;
  }

  const quadBuf = gl.createBuffer();
  const moteBuf = gl.createBuffer();
  if (!quadBuf || !moteBuf) {
    gl.deleteProgram(wallProg);
    gl.deleteProgram(moteProg);
    if (quadBuf) gl.deleteBuffer(quadBuf);
    if (moteBuf) gl.deleteBuffer(moteBuf);
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );

  let builtSeed = Number.NaN;
  const uploadMotes = (seed: number) => {
    if (builtSeed === seed || !gl) return;
    builtSeed = seed;
    const motes = createDustMotes(MOTE_COUNT, seed);
    gl.bindBuffer(gl.ARRAY_BUFFER, moteBuf);
    gl.bufferData(gl.ARRAY_BUFFER, packMoteData(motes), gl.STATIC_DRAW);
  };

  const wLoc = {
    uRes: gl.getUniformLocation(wallProg, "uRes"),
    uTime: gl.getUniformLocation(wallProg, "uTime"),
    uOpenness: gl.getUniformLocation(wallProg, "uOpenness"),
    uAngle: gl.getUniformLocation(wallProg, "uAngle"),
    uSlats: gl.getUniformLocation(wallProg, "uSlats"),
    uSoftness: gl.getUniformLocation(wallProg, "uSoftness"),
    uWind: gl.getUniformLocation(wallProg, "uWind"),
    uIntensity: gl.getUniformLocation(wallProg, "uIntensity"),
    uEdge: gl.getUniformLocation(wallProg, "uEdge"),
    uDark: gl.getUniformLocation(wallProg, "uDark"),
    uSeed: gl.getUniformLocation(wallProg, "uSeed"),
    uLitCore: gl.getUniformLocation(wallProg, "uLitCore"),
    uLitBase: gl.getUniformLocation(wallProg, "uLitBase"),
    uPenumbra: gl.getUniformLocation(wallProg, "uPenumbra"),
    uShadeBase: gl.getUniformLocation(wallProg, "uShadeBase"),
    uShadeDeep: gl.getUniformLocation(wallProg, "uShadeDeep"),
    uBloom: gl.getUniformLocation(wallProg, "uBloom"),
    uBloomAlpha: gl.getUniformLocation(wallProg, "uBloomAlpha"),
    uRipple0: gl.getUniformLocation(wallProg, "uRipple0"),
    uRipple1: gl.getUniformLocation(wallProg, "uRipple1"),
    uRipple2: gl.getUniformLocation(wallProg, "uRipple2"),
  };

  const mLoc = {
    uRes: gl.getUniformLocation(moteProg, "uRes"),
    uDpr: gl.getUniformLocation(moteProg, "uDpr"),
    uTime: gl.getUniformLocation(moteProg, "uTime"),
    uOpenness: gl.getUniformLocation(moteProg, "uOpenness"),
    uAngle: gl.getUniformLocation(moteProg, "uAngle"),
    uSlats: gl.getUniformLocation(moteProg, "uSlats"),
    uSoftness: gl.getUniformLocation(moteProg, "uSoftness"),
    uWind: gl.getUniformLocation(moteProg, "uWind"),
    uIntensity: gl.getUniformLocation(moteProg, "uIntensity"),
    uEdge: gl.getUniformLocation(moteProg, "uEdge"),
    uDark: gl.getUniformLocation(moteProg, "uDark"),
    uSeed: gl.getUniformLocation(moteProg, "uSeed"),
    uMoteColor: gl.getUniformLocation(moteProg, "uMoteColor"),
    uRipple0: gl.getUniformLocation(moteProg, "uRipple0"),
    uRipple1: gl.getUniformLocation(moteProg, "uRipple1"),
    uRipple2: gl.getUniformLocation(moteProg, "uRipple2"),
  };

  let destroyed = false;

  return {
    isWebGL2,
    render(p: BlindsShaderParams) {
      if (destroyed || !gl || gl.isContextLost()) return;
      if (p.width <= 0 || p.height <= 0) return;

      gl.viewport(0, 0, p.width, p.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      const litCore = rgbToVec3(p.palette.litCore);
      const litBase = rgbToVec3(p.palette.litBase);
      const penumbra = rgbToVec3(p.palette.penumbra);
      const shadeBase = rgbToVec3(p.palette.shadeBase);
      const shadeDeep = rgbToVec3(p.palette.shadeDeep);
      const bloom = rgbToVec3(p.palette.bloom);
      const moteColor = rgbToVec3(p.palette.moteColor);
      const eIdx = edgeIndex(p.edge);
      const darkVal = p.dark ? 1 : 0;

      // Pass 1: sunlit limewash wall + Venetian blind optics
      gl.useProgram(wallProg);
      gl.uniform2f(wLoc.uRes, p.width, p.height);
      gl.uniform1f(wLoc.uTime, p.time);
      gl.uniform1f(wLoc.uOpenness, p.openness);
      gl.uniform1f(wLoc.uAngle, p.angle);
      gl.uniform1f(wLoc.uSlats, p.slats);
      gl.uniform1f(wLoc.uSoftness, p.softness);
      gl.uniform1f(wLoc.uWind, p.wind);
      gl.uniform1f(wLoc.uIntensity, p.intensity);
      gl.uniform1f(wLoc.uEdge, eIdx);
      gl.uniform1f(wLoc.uDark, darkVal);
      gl.uniform1f(wLoc.uSeed, p.seed);
      gl.uniform3f(wLoc.uLitCore, litCore[0], litCore[1], litCore[2]);
      gl.uniform3f(wLoc.uLitBase, litBase[0], litBase[1], litBase[2]);
      gl.uniform3f(wLoc.uPenumbra, penumbra[0], penumbra[1], penumbra[2]);
      gl.uniform3f(wLoc.uShadeBase, shadeBase[0], shadeBase[1], shadeBase[2]);
      gl.uniform3f(wLoc.uShadeDeep, shadeDeep[0], shadeDeep[1], shadeDeep[2]);
      gl.uniform3f(wLoc.uBloom, bloom[0], bloom[1], bloom[2]);
      gl.uniform1f(wLoc.uBloomAlpha, p.palette.bloomAlpha);
      gl.uniform4f(wLoc.uRipple0, p.ripples[0][0], p.ripples[0][1], p.ripples[0][2], p.ripples[0][3]);
      gl.uniform4f(wLoc.uRipple1, p.ripples[1][0], p.ripples[1][1], p.ripples[1][2], p.ripples[1][3]);
      gl.uniform4f(wLoc.uRipple2, p.ripples[2][0], p.ripples[2][1], p.ripples[2][2], p.ripples[2][3]);

      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(0);
      gl.disableVertexAttribArray(1);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      // Pass 2: sunlit micro dust motes gated by local beam transmittance
      if (p.dust) {
        uploadMotes(p.seed);
        gl.useProgram(moteProg);
        gl.uniform2f(mLoc.uRes, p.width, p.height);
        gl.uniform1f(mLoc.uDpr, p.dpr);
        gl.uniform1f(mLoc.uTime, p.time);
        gl.uniform1f(mLoc.uOpenness, p.openness);
        gl.uniform1f(mLoc.uAngle, p.angle);
        gl.uniform1f(mLoc.uSlats, p.slats);
        gl.uniform1f(mLoc.uSoftness, p.softness);
        gl.uniform1f(mLoc.uWind, p.wind);
        gl.uniform1f(mLoc.uIntensity, p.intensity);
        gl.uniform1f(mLoc.uEdge, eIdx);
        gl.uniform1f(mLoc.uDark, darkVal);
        gl.uniform1f(mLoc.uSeed, p.seed);
        gl.uniform3f(mLoc.uMoteColor, moteColor[0], moteColor[1], moteColor[2]);
        gl.uniform4f(mLoc.uRipple0, p.ripples[0][0], p.ripples[0][1], p.ripples[0][2], p.ripples[0][3]);
        gl.uniform4f(mLoc.uRipple1, p.ripples[1][0], p.ripples[1][1], p.ripples[1][2], p.ripples[1][3]);
        gl.uniform4f(mLoc.uRipple2, p.ripples[2][0], p.ripples[2][1], p.ripples[2][2], p.ripples[2][3]);

        gl.bindBuffer(gl.ARRAY_BUFFER, moteBuf);
        gl.enableVertexAttribArray(0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
        gl.drawArrays(gl.POINTS, 0, MOTE_COUNT);
      }
    },
    destroy() {
      if (destroyed || !gl) return;
      destroyed = true;
      gl.deleteBuffer(quadBuf);
      gl.deleteBuffer(moteBuf);
      gl.deleteProgram(wallProg);
      gl.deleteProgram(moteProg);
    },
  };
}
