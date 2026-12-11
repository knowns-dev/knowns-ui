/** @registry part-of="water-caustics" */
import {
  edgeIndex,
  MAX_WATER_RIPPLES,
  rgbToVec3,
  variantIndex,
  type WaterCausticsEdge,
  type WaterCausticsPalette,
  type WaterCausticsVariant,
} from "./water-caustics-utils";

export interface WaterShaderParams {
  width: number;
  height: number;
  dpr: number;
  time: number;
  scale: number;
  clarity: number;
  dispersion: number;
  intensity: number;
  seed: number;
  variant: WaterCausticsVariant;
  edge: WaterCausticsEdge;
  dark: boolean;
  pointerX: number;
  pointerY: number;
  pointerEnergy: number;
  pointerVx: number;
  pointerVy: number;
  /** Packed Float32Array of length MAX_WATER_RIPPLES * 4: [x, y, age, strength]. */
  ripples: Float32Array;
  palette: WaterCausticsPalette;
}

export interface WaterWebGLRenderer {
  readonly isWebGL2: boolean;
  render(params: WaterShaderParams): void;
  destroy(): void;
}

/* Shared GLSL optical caustics body compatible with both WebGL2 (300 es) and WebGL1 (100). */
const GLSL_CAUSTICS_BODY = `
uniform vec2 uRes;
uniform float uTime;
uniform float uScale;
uniform float uClarity;
uniform float uDispersion;
uniform float uIntensity;
uniform float uSeed;
uniform float uVariant;
uniform float uEdge;
uniform float uDark;

uniform vec3 uBedDeep;
uniform vec3 uBedMid;
uniform vec3 uBedWarm;
uniform vec3 uCausticCore;
uniform vec3 uCausticHalo;
uniform vec3 uFringeWarm;
uniform vec3 uFringeCool;
uniform float uDepthTint;
uniform float uDispersionGain;
uniform float uGrainStrength;

uniform vec4 uPointer;
uniform vec2 uPointerVel;
uniform vec4 uRipples[${MAX_WATER_RIPPLES}];

float hash21(vec2 p) {
  vec2 k = fract(p * vec2(0.1031, 0.11369));
  k += dot(k, k.yx + 33.33);
  return fract((k.x + k.y) * k.x);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm3(vec2 p) {
  float sum = 0.0;
  float amp = 0.54;
  mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    sum += amp * vnoise(p);
    p = m * p * 2.03 + vec2(13.7, 7.9);
    amp *= 0.48;
  }
  return sum;
}

/* Gentle counter-drifting shallow water capillary wave slope (Snell refraction displacement). */
vec2 capillarySlope(vec2 p, float t) {
  vec2 s = vec2(0.0);
  float ph1 = dot(p, vec2(1.42, 0.78)) - t * 0.48;
  float ph2 = dot(p, vec2(-0.88, 1.36)) - t * 0.41;
  float ph3 = dot(p, vec2(0.54, -1.68)) - t * 0.56;
  float ph4 = dot(p, vec2(-1.74, -0.62)) - t * 0.35;
  s += vec2(1.42, 0.78) * cos(ph1) * 0.050;
  s += vec2(-0.88, 1.36) * cos(ph2) * 0.044;
  s += vec2(0.54, -1.68) * cos(ph3) * 0.032;
  s += vec2(-1.74, -0.62) * cos(ph4) * 0.028;
  return s;
}

/* Interactive expanding concentric ripples + subtle pointer wake lens.
   Returns vec3(refractDx, refractDy, opticalCrestFocus). */
vec3 evalSurfaceDisturbance(vec2 uv, float aspect) {
  vec2 refractShift = vec2(0.0);
  float crestFocus = 0.0;

  if (uPointer.z > 0.002) {
    vec2 dp = (uv - uPointer.xy) * vec2(aspect, 1.0);
    float dist = length(dp);
    float fall = smoothstep(0.24, 0.0, dist) * uPointer.z;
    vec2 dir = dist > 0.0005 ? dp / dist : vec2(0.0);
    float wave = sin(dist * 28.0 - uTime * 3.2) * 0.5 + 0.5;
    refractShift += (dir * (0.042 + 0.018 * wave) + uPointerVel * 0.018) * fall;
    crestFocus += smoothstep(0.18, 0.03, dist) * (0.35 + 0.65 * wave) * fall * 0.32;
  }

  for (int i = 0; i < ${MAX_WATER_RIPPLES}; i++) {
    vec4 rip = uRipples[i];
    float strength = rip.w;
    float age = rip.z;
    if (strength > 0.001 && age >= 0.0 && age < 3.4) {
      vec2 delta = (uv - rip.xy) * vec2(aspect, 1.0);
      float dist = length(delta);
      float radius = 0.015 + age * 0.34;
      float width = 0.052 + age * 0.036;
      float band = (dist - radius) / width;
      float rise = smoothstep(0.0, 0.08, age);
      float env = exp(-band * band) * strength * exp(-age * 0.92) * rise;
      float phase = band * 4.4;
      vec2 dir = dist > 0.0005 ? delta / dist : vec2(0.0);
      /* Primary wave packet refracts filaments laterally and focuses a crisp ring crest. */
      refractShift += dir * sin(phase) * env * 0.115;
      crestFocus += cos(phase) * env * 0.58;
      /* Trailing secondary capillary ringlet for authentic water surface tension. */
      float band2 = (dist - max(0.0, radius - 0.065)) / (width * 0.85);
      float env2 = exp(-band2 * band2) * strength * exp(-age * 1.12) * rise * 0.45;
      refractShift += dir * sin(band2 * 5.2) * env2 * 0.055;
      crestFocus += cos(band2 * 5.2) * env2 * 0.24;
    }
  }

  return vec3(refractShift, crestFocus);
}

/* Smooth liquid domain warp that curves straight Voronoi bisectors into flowing organic water ribbons. */
vec2 fluidWarp(vec2 p, float t) {
  vec2 w = vec2(
    sin(p.y * 1.95 + t * 0.48) * 0.24 + cos(p.x * 1.55 - p.y * 1.25 - t * 0.36) * 0.14,
    cos(p.x * 1.88 - t * 0.44) * 0.24 + sin(p.y * 1.62 + p.x * 1.18 + t * 0.39) * 0.14
  );
  w += 0.085 * vec2(
    sin(p.y * 3.55 - p.x * 2.15 + t * 0.68),
    cos(p.x * 3.35 + p.y * 2.35 - t * 0.62)
  );
  return w;
}

/* Exact perpendicular-bisector Voronoi edge distance (Inigo Quilez formulation).
   Orbit radius 0.295 keeps every cell seed strictly inside [0.205, 0.795], guaranteeing
   the nearest seed always lies within [-1, 1] with zero grid-boundary wedge artifacts. */
vec2 voronoiBorder(vec2 x, float t, float seedOff) {
  vec2 n = floor(x);
  vec2 f = fract(x);

  vec2 mg = vec2(0.0);
  vec2 mr = vec2(0.0);
  float md = 8.0;

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 h = hash22(n + g + seedOff);
      vec2 o = 0.5 + 0.295 * sin(vec2(t * 0.62, t * 0.54) + 6.28318 * h + vec2(0.0, 1.5708));
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < md) {
        md = d;
        mr = r;
        mg = g;
      }
    }
  }

  float edgeDist = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      if (i == 0 && j == 0) continue;
      vec2 g = mg + vec2(float(i), float(j));
      vec2 h = hash22(n + g + seedOff);
      vec2 o = 0.5 + 0.295 * sin(vec2(t * 0.62, t * 0.54) + 6.28318 * h + vec2(0.0, 1.5708));
      vec2 r = g + o - f;
      vec2 diff = r - mr;
      float d2 = dot(diff, diff);
      if (d2 > 0.0001) {
        float bisector = max(0.0, dot(0.5 * (mr + r), diff * inversesqrt(d2)));
        edgeDist = min(edgeDist, bisector);
      }
    }
  }

  return vec2(edgeDist, sqrt(md));
}

/* Dual-layer counter-drifting optical caustic potential.
   Returns vec3(sharpFilament, softHalo, troughDepth). */
vec3 causticSample(vec2 p, float t, vec2 waveShift, vec2 rippleShift, float seedOff) {
  vec2 baseA = p * 3.85 + vec2(t * 0.09, t * 0.05) + waveShift * 0.95 + rippleShift * 3.8;
  vec2 pA = baseA + fluidWarp(baseA * 0.72, t);
  vec2 vA = voronoiBorder(pA, t * 0.90, seedOff);

  /* Layer B: finer counter-drifting cross-wave octave rotated ~38 deg */
  mat2 rotB = mat2(0.788, -0.616, 0.616, 0.788);
  vec2 baseB = rotB * (p * 5.45) + vec2(-t * 0.072, t * 0.084) + (rotB * waveShift) * 1.15 + (rotB * rippleShift) * 4.4;
  vec2 pB = baseB + fluidWarp(baseB * 0.68 + vec2(4.3, 2.7), t * 1.08);
  vec2 vB = voronoiBorder(pB, t * 1.12 + 3.1, seedOff + 17.0);

  float sharpK = mix(11.0, 26.0, uClarity);
  float haloK = mix(2.6, 5.4, uClarity);

  float filA = exp(-vA.x * sharpK);
  float filB = exp(-vB.x * (sharpK * 0.92));

  float haloA = exp(-vA.x * haloK);
  float haloB = exp(-vB.x * (haloK * 1.08));

  /* Constructive optical cusp sparkle where two filaments intersect */
  float cusp = pow(clamp(filA * filB * 2.2, 0.0, 1.0), 0.76);
  float sharp = clamp(filA * 0.76 + filB * 0.42 + cusp * 0.58, 0.0, 1.32);
  float halo = clamp(haloA * 0.62 + haloB * 0.38, 0.0, 1.0);

  /* Calm deeper pools inside cell interiors (light conservation) */
  float trough = smoothstep(0.05, 0.42, vA.x) * 0.70 + smoothstep(0.05, 0.40, vB.x) * 0.30;

  return vec3(sharp, halo, trough);
}

/* Procedural submerged physical bed colour per variant (limestone, azure pool, river basalt, cotton paper). */
vec3 evalSubmergedBed(vec2 worldP, vec2 uv, vec2 refractShift, float trough, float seedOff) {
  vec2 bedP = worldP + refractShift * 0.24;
  float sunGrad = clamp(dot(uv - 0.5, vec2(-0.62, -0.52)) * 0.78 + 0.52, 0.0, 1.0);

  /* Dual-scale micro-grain for physical limestone/basalt/paper tactility */
  float fineGrain = vnoise(bedP * 190.0 + seedOff) * 0.62 + vnoise(bedP * 380.0 + seedOff + 5.3) * 0.38;
  float macroTex = fbm3(bedP * 4.2 + seedOff * 0.37);

  vec3 base = mix(uBedDeep, uBedMid, smoothstep(0.08, 0.92, sunGrad * 0.64 + (1.0 - trough) * 0.36));
  base = mix(base, uBedWarm, smoothstep(0.32, 0.78, macroTex) * 0.42 * (0.55 + 0.45 * sunGrad));

  if (uVariant < 0.5) {
    /* 0: Shallow sunlit cove over travertine limestone & subtle sand ripples */
    float sandRipple = sin(bedP.y * 19.0 + bedP.x * 4.5 + macroTex * 3.4) * 0.5 + 0.5;
    float stonePore = smoothstep(0.28, 0.82, fineGrain);
    base = mix(base, uBedWarm, sandRipple * 0.12);
    base *= 0.955 + (stonePore - 0.5) * 0.095 * uGrainStrength;
  } else if (uVariant < 1.5) {
    /* 1: Architectural Mediterranean pool floor with whisper-subtle refracted tile rhythm */
    vec2 tileUv = bedP * 7.5;
    vec2 tileF = abs(fract(tileUv) - 0.5);
    float grout = smoothstep(0.465, 0.496, max(tileF.x, tileF.y));
    float tileShade = (hash21(floor(tileUv) + seedOff) - 0.5) * 0.045;
    base *= 1.0 + tileShade;
    base = mix(base, uBedDeep, grout * (uDark > 0.5 ? 0.20 : 0.11));
    base *= 0.975 + (fineGrain - 0.5) * 0.045 * uGrainStrength;
  } else if (uVariant < 2.5) {
    /* 2: Japanese onsen river basalt stone with organic mineral speckles */
    float vein = smoothstep(0.42, 0.58, fbm3(bedP * 9.5 + vec2(3.1, 8.7) + seedOff));
    float mineral = vnoise(bedP * 85.0 + seedOff) * 0.55 + fineGrain * 0.45;
    base = mix(base, uBedDeep, vein * 0.16);
    base *= 0.935 + (mineral - 0.5) * 0.13 * uGrainStrength;
  } else {
    /* 3: Cold-press archival cotton paper with delicate fiber tooth */
    float fiber = vnoise(vec2(bedP.x * 260.0 + seedOff, bedP.y * 85.0)) * 0.45
                + vnoise(vec2(bedP.x * 95.0, bedP.y * 240.0 + seedOff + 4.1)) * 0.55;
    float paperTooth = fineGrain * 0.65 + fiber * 0.35;
    base *= 0.965 + (paperTooth - 0.5) * 0.075 * uGrainStrength;
  }

  /* Gentle optical depth darkening inside quiet troughs between caustic ridges */
  base = mix(base, uBedDeep, trough * uDepthTint * 0.34);
  return base;
}

vec4 renderWaterCaustics(vec2 uv) {
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 worldP = vec2(uv.x * aspect, uv.y);
  float seedOff = floor(mod(abs(uSeed) * 7.0, 97.0));

  vec2 scaledP = (worldP - vec2(aspect * 0.5, 0.5)) * uScale + vec2(aspect * 0.5, 0.5);
  vec2 waveShift = capillarySlope(scaledP * 1.45 + seedOff * 0.1, uTime);
  vec3 disturb = evalSurfaceDisturbance(uv, aspect);
  vec2 rippleShift = disturb.xy;
  float rippleCrest = disturb.z;

  /* Centre wavelength (Green) caustic evaluation */
  vec3 cG = causticSample(scaledP, uTime, waveShift, rippleShift, seedOff);

  /* Whisper-thin spectral chromatic dispersion along the brightest caustic ridges only */
  float dispAmt = uDispersion * uDispersionGain * 0.017;
  vec2 dispDir = normalize(vec2(0.76, 0.65) + waveShift * 2.2 + rippleShift * 4.0);

  float sharpG = cG.x;
  float haloG = cG.y;
  float trough = cG.z;

  float sharpR = sharpG;
  float sharpB = sharpG;
  if (dispAmt > 0.0005) {
    sharpR = causticSample(scaledP + dispDir * dispAmt, uTime, waveShift, rippleShift, seedOff).x;
    sharpB = causticSample(scaledP - dispDir * dispAmt, uTime, waveShift, rippleShift, seedOff).x;
  }

  /* Physical bed texture refracted slightly by the water surface */
  vec3 col = evalSubmergedBed(worldP, uv, waveShift * 0.32 + rippleShift, trough, seedOff);

  /* Soft luminous pool glow around filaments */
  float haloStrength = clamp(haloG * 0.56 * uIntensity, 0.0, 1.0);
  col = mix(col, uCausticHalo, haloStrength * (uDark > 0.5 ? 0.55 : 0.48));

  /* Crisp primary optical caustic filaments + ripple focusing ring */
  float rippleLight = max(0.0, rippleCrest) * (0.28 + 0.42 * haloG);
  float filament = clamp((sharpG * 0.92 + rippleLight) * uIntensity, 0.0, 1.25);

  /* Subtle dark-trough contrast around expanding ripples */
  col *= 1.0 - max(0.0, -rippleCrest) * 0.14 * uIntensity;

  /* Screen-like additive luminous blending on bright crests (keeps highlights natural, never clipped neon) */
  float coreMix = smoothstep(0.05, 0.92, filament);
  col = mix(col, uCausticCore, coreMix * (uDark > 0.5 ? 0.86 : 0.78));
  col += uCausticCore * pow(clamp(filament, 0.0, 1.2), 2.1) * (uDark > 0.5 ? 0.24 : 0.20);

  /* Restrained spectral prism fringes strictly gated to bright caustic crests */
  float crestGate = smoothstep(0.24, 0.88, max(sharpG, max(sharpR, sharpB))) * clamp(uIntensity, 0.0, 1.2);
  float warmFringe = clamp((sharpR - sharpG) * 1.45, 0.0, 0.65) * crestGate;
  float coolFringe = clamp((sharpB - sharpG) * 1.45, 0.0, 0.65) * crestGate;
  col = mix(col, uFringeWarm, warmFringe * 0.62);
  col = mix(col, uFringeCool, coolFringe * 0.62);

  /* Subtle serene vignette framing for depth */
  vec2 centered = uv - 0.5;
  float vig = 1.0 - dot(centered, centered) * (uDark > 0.5 ? 0.28 : 0.12);
  col *= clamp(vig, 0.82, 1.04);

  float alpha = 1.0;
  if (uEdge > 0.5) {
    /* Handmade deckle / organic print edge matching museum-print gallery framing */
    vec2 pad = vec2(0.050, 0.060);
    vec2 c = abs(uv - 0.5) - (vec2(0.5) - pad);
    float boxDist = max(c.x, c.y);
    float contour = (fbm3(worldP * 24.0 + seedOff) - 0.46) * 0.013
                  + (vnoise(worldP * 115.0 + seedOff) - 0.5) * 0.004;
    float feather = 2.2 / max(1.0, min(uRes.x, uRes.y));
    alpha = 1.0 - smoothstep(-feather, feather * 1.6, boxDist - contour);
  }

  return vec4(clamp(col, 0.0, 1.0), alpha);
}
`;

const VERT_300 = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad;
out vec2 vUv;
void main() {
  vUv = vec2(aQuad.x * 0.5 + 0.5, 0.5 - aQuad.y * 0.5);
  gl_Position = vec4(aQuad, 0.0, 1.0);
}
`;

const FRAG_300 = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragOut;
${GLSL_CAUSTICS_BODY}
void main() {
  fragOut = renderWaterCaustics(vUv);
}
`;

const VERT_100 = `
precision highp float;
attribute vec2 aQuad;
varying vec2 vUv;
void main() {
  vUv = vec2(aQuad.x * 0.5 + 0.5, 0.5 - aQuad.y * 0.5);
  gl_Position = vec4(aQuad, 0.0, 1.0);
}
`;

const FRAG_100 = `
precision highp float;
varying vec2 vUv;
${GLSL_CAUSTICS_BODY}
void main() {
  gl_FragColor = renderWaterCaustics(vUv);
}
`;

function compileShader(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function linkProgram(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  vertSrc: string,
  fragSrc: string,
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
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
  gl.bindAttribLocation(prog, 0, "aQuad");
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

/**
 * Creates a zero-dependency WebGL2 (falling back to WebGL1) fullscreen optical water caustics renderer.
 * Returns null cleanly when WebGL is unavailable so the component falls back to Canvas 2D.
 */
export function createWaterWebGLRenderer(canvas: HTMLCanvasElement): WaterWebGLRenderer | null {
  const attrs: WebGLContextAttributes = {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: "default",
  };

  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  let isWebGL2 = false;
  try {
    const gl2 = canvas.getContext("webgl2", attrs);
    if (gl2) {
      gl = gl2;
      isWebGL2 = true;
    } else {
      gl = canvas.getContext("webgl", attrs);
    }
  } catch {
    return null;
  }

  if (!gl) return null;

  const program = linkProgram(gl, isWebGL2 ? VERT_300 : VERT_100, isWebGL2 ? FRAG_300 : FRAG_100);
  if (!program) return null;

  const quadBuf = gl.createBuffer();
  if (!quadBuf) {
    gl.deleteProgram(program);
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );

  let vao: WebGLVertexArrayObject | null = null;
  if (isWebGL2) {
    const gl2 = gl as WebGL2RenderingContext;
    vao = gl2.createVertexArray();
    gl2.bindVertexArray(vao);
    gl2.bindBuffer(gl2.ARRAY_BUFFER, quadBuf);
    gl2.enableVertexAttribArray(0);
    gl2.vertexAttribPointer(0, 2, gl2.FLOAT, false, 0, 0);
    gl2.bindVertexArray(null);
  }

  const loc = {
    res: gl.getUniformLocation(program, "uRes"),
    time: gl.getUniformLocation(program, "uTime"),
    scale: gl.getUniformLocation(program, "uScale"),
    clarity: gl.getUniformLocation(program, "uClarity"),
    dispersion: gl.getUniformLocation(program, "uDispersion"),
    intensity: gl.getUniformLocation(program, "uIntensity"),
    seed: gl.getUniformLocation(program, "uSeed"),
    variant: gl.getUniformLocation(program, "uVariant"),
    edge: gl.getUniformLocation(program, "uEdge"),
    dark: gl.getUniformLocation(program, "uDark"),
    bedDeep: gl.getUniformLocation(program, "uBedDeep"),
    bedMid: gl.getUniformLocation(program, "uBedMid"),
    bedWarm: gl.getUniformLocation(program, "uBedWarm"),
    causticCore: gl.getUniformLocation(program, "uCausticCore"),
    causticHalo: gl.getUniformLocation(program, "uCausticHalo"),
    fringeWarm: gl.getUniformLocation(program, "uFringeWarm"),
    fringeCool: gl.getUniformLocation(program, "uFringeCool"),
    depthTint: gl.getUniformLocation(program, "uDepthTint"),
    dispersionGain: gl.getUniformLocation(program, "uDispersionGain"),
    grainStrength: gl.getUniformLocation(program, "uGrainStrength"),
    pointer: gl.getUniformLocation(program, "uPointer"),
    pointerVel: gl.getUniformLocation(program, "uPointerVel"),
    ripples: gl.getUniformLocation(program, "uRipples[0]"),
  };

  let destroyed = false;

  const render = (p: WaterShaderParams) => {
    if (destroyed || !gl || gl.isContextLost()) return;
    const w = Math.max(1, p.width);
    const h = Math.max(1, p.height);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(program);

    const bedDeep = rgbToVec3(p.palette.bedDeep);
    const bedMid = rgbToVec3(p.palette.bedMid);
    const bedWarm = rgbToVec3(p.palette.bedWarm);
    const core = rgbToVec3(p.palette.causticCore);
    const halo = rgbToVec3(p.palette.causticHalo);
    const fWarm = rgbToVec3(p.palette.fringeWarm);
    const fCool = rgbToVec3(p.palette.fringeCool);

    gl.uniform2f(loc.res, w, h);
    gl.uniform1f(loc.time, p.time);
    gl.uniform1f(loc.scale, p.scale);
    gl.uniform1f(loc.clarity, p.clarity);
    gl.uniform1f(loc.dispersion, p.dispersion);
    gl.uniform1f(loc.intensity, p.intensity);
    gl.uniform1f(loc.seed, p.seed);
    gl.uniform1f(loc.variant, variantIndex(p.variant));
    gl.uniform1f(loc.edge, edgeIndex(p.edge));
    gl.uniform1f(loc.dark, p.dark ? 1 : 0);

    gl.uniform3f(loc.bedDeep, bedDeep[0], bedDeep[1], bedDeep[2]);
    gl.uniform3f(loc.bedMid, bedMid[0], bedMid[1], bedMid[2]);
    gl.uniform3f(loc.bedWarm, bedWarm[0], bedWarm[1], bedWarm[2]);
    gl.uniform3f(loc.causticCore, core[0], core[1], core[2]);
    gl.uniform3f(loc.causticHalo, halo[0], halo[1], halo[2]);
    gl.uniform3f(loc.fringeWarm, fWarm[0], fWarm[1], fWarm[2]);
    gl.uniform3f(loc.fringeCool, fCool[0], fCool[1], fCool[2]);
    gl.uniform1f(loc.depthTint, p.palette.depthTint);
    gl.uniform1f(loc.dispersionGain, p.palette.dispersionGain);
    gl.uniform1f(loc.grainStrength, p.palette.grainStrength);

    gl.uniform4f(loc.pointer, p.pointerX, p.pointerY, p.pointerEnergy, 0);
    gl.uniform2f(loc.pointerVel, p.pointerVx, p.pointerVy);
    gl.uniform4fv(loc.ripples, p.ripples);

    if (isWebGL2 && vao) {
      const gl2 = gl as WebGL2RenderingContext;
      gl2.bindVertexArray(vao);
      gl2.drawArrays(gl2.TRIANGLES, 0, 6);
      gl2.bindVertexArray(null);
    } else {
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  };

  const destroy = () => {
    if (destroyed || !gl) return;
    destroyed = true;
    if (isWebGL2 && vao) {
      (gl as WebGL2RenderingContext).deleteVertexArray(vao);
      vao = null;
    }
    gl.deleteBuffer(quadBuf);
    gl.deleteProgram(program);
  };

  return { isWebGL2, render, destroy };
}
