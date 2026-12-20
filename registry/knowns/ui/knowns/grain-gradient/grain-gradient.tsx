"use client";
/** @registry name="grain-gradient" type="ui" title="Grain Gradient" description="Zero-dependency WebGL2/WebGL1 procedural shader gradient with 35mm analog film grain, anti-banding dithering, 6 original presets (Moss, Velvet, Ceramic, Fjord, Dusk, Parchment) with distinct fluid mesh, silk-curtain, mist, and painterly geometry, seamless circular looping, pointer parallax, offscreen pause, reduced-motion support, and Canvas 2D fallback." */

/**
 * Physical metaphor: 35mm medium-format studio light projected onto fine archival film stock.
 * Each preset computes its own original optical field in GLSL (orbiting botanical color pools,
 * vertical pleated silk curtains, dual-lobe terracotta cloud drift, Nordic diagonal mist strata,
 * painterly four-corner bilinear color field, sunlit cotton paper wash) driven by circular time
 * (cos(phase), sin(phase)) so every loopDuration seconds wraps with zero discontinuity.
 * Minimal state invariant: React holds only the renderer telemetry attribute; live loop time,
 * pointer parallax smoothing, WebGL handles, and uniform updates run entirely in refs.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import {
  GRAIN_GRADIENT_PRESETS,
  GRAIN_GRADIENT_PRESET_MAP,
  clampGrain,
  clampLoopDuration,
  clampScale,
  clampSpeed,
  clampWarp,
  computeLoopPhase,
  getGrainGradientPreset,
  normalizeAngle,
  resolveGrainPalette,
  type GrainGradientColors,
  type GrainGradientPreset,
  type GrainGradientPresetConfig,
} from "./grain-gradient-utils";

export { GRAIN_GRADIENT_PRESETS, GRAIN_GRADIENT_PRESET_MAP };
export type { GrainGradientColors, GrainGradientPreset, GrainGradientPresetConfig };

/* ── GLSL Shaders (WebGL2 + WebGL1 shared core) ── */

const VERTEX_SHADER_GL2 = `#version 300 es
precision highp float;
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const VERTEX_SHADER_GL1 = `
precision highp float;
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_CORE = `
uniform vec2 uResolution;
uniform float uDpr;
uniform float uPhase;
uniform float uGrain;
uniform float uWarp;
uniform float uAngle;
uniform float uScale;
uniform float uMode;
uniform vec2 uPointer;
uniform float uGrainStep;
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

const float PI = 3.14159265359;

float sq(float x) {
  return x * x;
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// Smooth low-frequency periodic atmospheric drift (zero jaggedness, 100% seamless circular wrap)
float softDrift(vec2 p, vec2 ct) {
  float a = vnoise(p + ct * 0.42);
  float b = vnoise(p * 1.45 + vec2(ct.y, -ct.x) * 0.36 + 7.1);
  return a * 0.68 + b * 0.32;
}

// Interleaved gradient noise for zero 8-bit color banding
float ign(vec2 fragCoord) {
  vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
  return fract(magic.z * fract(dot(fragCoord, magic.xy)));
}

// Mode 0: Moss - sculptural C-infinity botanical emerald-mist optical lens halo
vec3 renderMoss(vec2 p, vec2 ct, vec2 ct2, float warp) {
  // Diagonal optical axis running lower-left to upper-right
  vec2 q = rot2(0.68) * p;
  float drift = (softDrift(q * 0.44 + vec2(0.35, -0.25), ct) - 0.5) * 0.14 * warp;

  // Unclamped C-infinity Gaussian lens envelope: billows wide across center, glides smoothly into both corners
  float u = (q.x + 0.08 * ct.x * warp) / 1.12;
  float lensEnv = exp(-u * u * 1.12);
  float breath = 1.0 + 0.14 * ct.y * warp + 0.05 * ct2.x * warp;
  float bandW = (0.055 + 0.58 * lensEnv) * breath;

  // Unbroken optical refraction curve (C-infinity everywhere)
  float spine = 0.22 * cos(q.x * 0.94 - 0.12 + ct.x * 0.22 * warp)
              - 0.045 * sin(q.x * 1.70 + ct.y * 0.24 * warp) * (0.4 + 0.6 * warp)
              + drift;
  float d = q.y - spine;

  // Smooth asymmetric cross-section: crisp pale-mist upper rim + lush wide emerald-sage lower wing
  float sigmaUp = max(0.036, bandW * 0.36);
  float sigmaDown = max(0.058, bandW * 1.22);
  float side = smoothstep(-bandW * 0.32, bandW * 0.32, d);
  float sigma = mix(sigmaDown, sigmaUp, side);

  float body = exp(-sq(d / sigma));
  float sageBelly = exp(-sq((d + bandW * 0.22) / max(0.06, bandW * 0.88)));
  float mistRim = exp(-sq((d - bandW * 0.22) / max(0.036, bandW * 0.28)))
                * smoothstep(-bandW * 0.28, bandW * 0.20, d)
                * (0.28 + 0.72 * lensEnv);
  float mistCrest = exp(-sq((d - bandW * 0.14) / max(0.022, bandW * 0.14)));
  float deepHalo = exp(-sq((d + bandW * 0.46) / max(0.22, bandW * 1.75))) * lensEnv * 0.42;

  vec3 col = uColor0;
  col = mix(col, uColor1, clamp(body * 0.96 + deepHalo, 0.0, 1.0));
  col = mix(col, uColor2, clamp(sageBelly * 0.86 + body * 0.44, 0.0, 1.0));
  col = mix(col, uColor3, clamp(mistRim * 0.88, 0.0, 1.0));
  col += mix(uColor3, vec3(0.95, 1.0, 0.97), 0.42) * mistCrest * 0.46;
  return col;
}

// Mode 1: Velvet - fluted vertical optical silk curtains catching specular lilac refraction
vec3 renderVelvet(vec2 p, vec2 ct, vec2 ct2, float warp) {
  float sway = (softDrift(p * vec2(0.52, 0.40), ct) - 0.5) * 0.30 * warp;

  // Gently curving vertical optical flute coordinate
  float xFold = p.x + 0.16 * sin(p.y * 1.25 + ct.x * 0.62) * warp + sway;

  float pleat1 = sin(xFold * 2.95 + ct.x * 0.90 + 0.35 * sin(p.y * 0.85 + ct.y * 0.48));
  float pleat2 = cos(xFold * 5.10 - ct.y * 0.82 + 0.30 * cos(p.y * 1.15 - ct2.x * 0.4));
  float pleat3 = sin(xFold * 1.75 + p.y * 0.32 + ct2.y * 0.50);

  float drape = clamp(0.5 + 0.36 * pleat1 + 0.18 * pleat2 + 0.16 * pleat3, 0.0, 1.0);
  float vMask = exp(-sq((p.y - 0.06 - 0.08 * ct.y) / 1.22));
  float silkCrest = pow(clamp(0.5 + 0.5 * pleat1, 0.0001, 1.0), 2.2) * vMask;
  float lilacRidge = pow(clamp(0.5 + 0.5 * (pleat1 * 0.72 + pleat2 * 0.28), 0.0001, 1.0), 4.2) * vMask;

  vec3 col = uColor0;
  col = mix(col, uColor1, clamp(drape * 0.94 * (0.45 + 0.55 * vMask), 0.0, 1.0));
  col = mix(col, uColor2, clamp(silkCrest * 0.92, 0.0, 1.0));
  col = mix(col, uColor3, clamp(lilacRidge * 0.88, 0.0, 1.0));
  col += uColor3 * pow(clamp(0.5 + 0.5 * pleat1, 0.0001, 1.0), 7.5) * vMask * 0.28;
  return col;
}

// Mode 2: Ceramic - monumental sculptural terracotta lens crescent arc with chalk specular rim
vec3 renderCeramic(vec2 p, vec2 ct, vec2 ct2, float warp) {
  float drift = (softDrift(p * 0.46, ct) - 0.5) * 0.09 * warp;

  // Expansive off-center optical sphere anchored off top-right so its luminous arc sweeps across the frame
  vec2 center = vec2(0.86 + ct.x * 0.09 * warp, 0.88 + ct.y * 0.08 * warp);
  vec2 dp = p - center;
  float r = length(dp) + drift;
  float radius = 1.44 + 0.05 * ct2.x * warp;
  float d = r - radius;

  // Grazing terracotta studio angle along the lower-left convex crest
  float arcAngle = atan(dp.y, dp.x);
  float lightAngle = -2.35 + ct.x * 0.22;
  float crestFocus = smoothstep(-0.35, 0.98, cos(arcAngle - lightAngle));

  float rimSharp = exp(-sq((d - 0.02) / 0.072)) * (0.48 + 0.52 * crestFocus);
  float rimHalo = exp(-sq((d - 0.16) / 0.30)) * (0.38 + 0.62 * crestFocus) * smoothstep(-0.18, 0.12, d);
  float outerWarmth = exp(-sq((d - 0.38) / 0.72)) * smoothstep(-0.05, 0.36, d) * 0.48;

  // Velvety espresso-clay shadow trough just inside the rim, swelling back into warm terracotta studio bounce
  float innerTrough = exp(-sq((d + 0.15) / 0.22)) * smoothstep(0.08, -0.06, d);
  float innerBounce = smoothstep(-0.16, -1.12, d);
  float cornerSheen = exp(-dot(p - vec2(0.58 - ct.y * 0.12, -0.64), p - vec2(0.58 - ct.y * 0.12, -0.64)) * 1.1) * 0.42;

  vec3 col = uColor0;
  col = mix(col, uColor1, clamp(outerWarmth + cornerSheen + rimHalo * 0.90 + innerBounce * 0.85, 0.0, 1.0));
  col = mix(col, uColor2, clamp(innerBounce * 0.86 + rimHalo * 0.65, 0.0, 1.0));
  col = mix(col, uColor3, clamp(rimSharp * 0.92 + pow(max(innerBounce, 0.0001), 2.3) * 0.42, 0.0, 1.0));
  col = mix(col, uColor0, clamp(innerTrough * 0.88, 0.0, 1.0));
  return col;
}

// Mode 3: Fjord - curved diagonal glacial optical prism refraction
vec3 renderFjord(vec2 p, vec2 ct, vec2 ct2, float warp) {
  vec2 q = rot2(-0.56) * p;
  float drift = (softDrift(q * 0.44 + vec2(0.22, -0.30), ct) - 0.5) * 0.14 * warp;

  // Unclamped C-infinity glacial prism envelope (broad refractive veil at center, smooth edge taper)
  float u = (q.x + 0.08 * ct.y * warp) / 1.10;
  float prismEnv = exp(-u * u * 1.08);
  float breath = 1.0 + 0.13 * ct.x * warp + 0.05 * ct2.y * warp;
  float prismW = (0.056 + 0.54 * prismEnv) * breath;

  float curve = 0.20 * cos(q.x * 0.96 + 0.14 + ct.y * 0.22 * warp)
              - 0.04 * sin(q.x * 1.68 - ct.x * 0.22 * warp) * warp
              + drift;
  float d = q.y - curve;

  float sigmaRim = max(0.034, prismW * 0.36);
  float sigmaVeil = max(0.056, prismW * 1.24);
  float side = smoothstep(-prismW * 0.32, prismW * 0.32, d);
  float sigma = mix(sigmaRim, sigmaVeil, side);

  float body = exp(-sq(d / sigma));
  float steelWing = exp(-sq((d - prismW * 0.32) / max(0.07, prismW * 1.12)));
  float periwinkle = exp(-sq((d - prismW * 0.12) / max(0.055, prismW * 0.72))) * (0.30 + 0.70 * prismEnv);
  float iceRidge = exp(-sq((d + prismW * 0.12) / max(0.026, prismW * 0.22)))
                 * smoothstep(prismW * 0.28, -prismW * 0.18, d);
  float iceRazor = exp(-sq((d + prismW * 0.08) / max(0.018, prismW * 0.12)));
  float slateHalo = exp(-sq((d - prismW * 0.44) / max(0.22, prismW * 1.8))) * prismEnv * 0.45;

  vec3 col = uColor0;
  col = mix(col, uColor1, clamp(steelWing * 0.94 + slateHalo, 0.0, 1.0));
  col = mix(col, uColor2, clamp(periwinkle * 0.88 + body * 0.42, 0.0, 1.0));
  col = mix(col, uColor3, clamp(iceRidge * 0.92, 0.0, 1.0));
  col += mix(uColor3, vec3(0.95, 0.98, 1.0), 0.45) * iceRazor * 0.48;
  return col;
}

// Mode 4: Dusk - sweeping optical twilight caustic ribbon across deep navy and violet mist
vec3 renderDusk(vec2 p, vec2 ct, vec2 ct2, float warp) {
  float drift = (softDrift(p * vec2(0.52, 0.72), ct) - 0.5) * 0.18 * warp;

  // Serene sweeping S-curve optical horizon undulating smoothly across the frame
  float waveA = 0.14 * sin(p.x * 1.18 - 0.45 + ct.x * 0.55) * (0.55 + 0.45 * warp);
  float waveB = 0.045 * cos(p.x * 2.05 + ct2.y * 0.42) * warp;
  float y = p.y - (waveA + waveB + drift);

  // Layered twilight fields: midnight navy zenith, slate-violet mid-sky, dusty-rose lower glow
  float upperViolet = exp(-sq((y - 0.42) / 0.36));
  float lowerMist = smoothstep(0.18, -0.78, y);
  float roseBloom = exp(-sq((y + 0.24 - 0.06 * cos(p.x * 1.25 + ct.y * 0.45)) / 0.26))
                  * exp(-sq((p.x - 0.14 + ct.x * 0.14) / 0.98));

  // Silky luminous peach-rose optical refraction ribbon slicing smoothly between twilight strata
  float ribbonHalo = exp(-sq((y - 0.02) / 0.16));
  float ribbonCore = exp(-sq((y - 0.02) / 0.065)) * (0.76 + 0.24 * cos(p.x * 1.35 - ct.x * 0.58));

  vec3 col = uColor0;
  col = mix(col, uColor1, clamp(upperViolet * 0.84 + lowerMist * 0.86, 0.0, 1.0));
  col = mix(col, uColor2, clamp(smoothstep(0.10, -0.58, y) * 0.78 + ribbonHalo * 0.78, 0.0, 1.0));
  col = mix(col, mix(uColor2, uColor3, 0.55), clamp(roseBloom * 0.55, 0.0, 1.0));
  col = mix(col, uColor3, clamp(ribbonCore * 0.86, 0.0, 1.0));
  return col;
}

// Mode 5: Parchment - sunlit architectural optical veil on archival cotton paper
vec3 renderParchment(vec2 p, vec2 ct, vec2 ct2, float warp) {
  float drift = (softDrift(p * 0.50 + vec2(0.3, -0.2), ct) - 0.5) * 0.20 * warp;

  // Curved oblique sunlit glass refraction arc across warm paper ground
  vec2 q = rot2(-0.52) * p;
  float arc = 0.18 * cos(q.x * 1.05 + ct.x * 0.32 * warp) + drift;
  float d = q.y - arc;
  float sunVeil = exp(-sq(d / 0.56));
  float apricotCaustic = exp(-sq((d + 0.12) / 0.34));

  vec2 sageCenter = vec2(0.46 - ct.x * 0.12, -0.34 - ct.y * 0.10);
  float sageShadow = exp(-dot(p - sageCenter, p - sageCenter) * 0.92);
  float linenWave = clamp(0.5 + 0.5 * sin(p.x * 1.15 - p.y * 0.95 + ct2.x * 0.35), 0.0, 1.0);

  vec3 col = mix(uColor0, uColor1, clamp(linenWave * 0.55 + (1.0 - sunVeil) * 0.32, 0.0, 1.0));
  col = mix(col, uColor2, clamp(apricotCaustic * 0.78, 0.0, 1.0));
  col = mix(col, uColor3, clamp(sageShadow * 0.74, 0.0, 1.0));

  float highlight = exp(-sq((d - 0.08) / 0.22)) * 0.24;
  col = mix(col, vec3(0.996, 0.988, 0.968), highlight);
  return col;
}

vec3 applyAnalogGrain(vec3 col, vec2 fragCoord, float dpr, float grainAmount, float grainStep, float isLight) {
  // Sub-LSB anti-banding dither (always active even at grain = 0)
  float dither = (ign(fragCoord) - 0.5) / 255.0;

  if (grainAmount <= 0.001) {
    return clamp(col + dither, 0.0, 1.0);
  }

  // DPR-normalized 35mm grain coordinate so grain stays crisp and tactile on both 1x and 2x Retina displays
  vec2 gCoord = fragCoord / max(dpr * 0.72, 1.0);
  vec2 seedShift = vec2(fract(grainStep * 0.317) * 211.0, fract(grainStep * 0.713) * 173.0);

  // Bell-shaped silver-halide photographic grain (sum of 2 uncorrelated crisp fine samples)
  float g1 = hash12(floor(gCoord) + seedShift) - 0.5;
  float g2 = hash12(floor(gCoord) + seedShift.yx + vec2(41.7, 19.3)) - 0.5;
  float fineGrain = (g1 + g2) * 0.82;

  // Organic medium-format grain clump (~1.9x fine scale)
  float clump = (vnoise(gCoord * 0.52 + seedShift * 0.17) - 0.5) * 0.55;
  float monoGrain = fineGrain * 0.76 + clump * 0.24;

  // Subtle chromatic film-emulsion micro-jitter
  float chR = hash12(floor(gCoord) + seedShift + vec2(11.3, 5.7)) - 0.5;
  float chB = hash12(floor(gCoord) + seedShift + vec2(29.1, 47.9)) - 0.5;
  vec3 filmNoise = vec3(monoGrain + chR * 0.14, monoGrain, monoGrain + chB * 0.14);

  // Strong tactile response across shadows, midtones, and highlights
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float tonalCurve = 0.72 + 0.36 * (4.0 * lum * (1.0 - lum));
  float strength = pow(max(grainAmount, 0.0001), 0.88) * (isLight > 0.5 ? 0.28 : 0.44) * tonalCurve;

  // Lift deep matte blacks very slightly before adding bipolar grain so dark tones show tactile texture
  vec3 base = isLight > 0.5 ? col : max(col, vec3(0.032 * grainAmount));
  return clamp(base + filmNoise * strength + dither, 0.0, 1.0);
}

vec4 computeGrainGradient(vec2 uv, vec2 fragCoord) {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (uv - 0.5) * 2.0;
  p.x *= aspect;

  // Apply pointer parallax shift and gentle scale/angle transform
  p -= uPointer * 0.16;
  p = rot2(uAngle) * p;
  p /= max(uScale, 0.2);

  vec2 ct = vec2(cos(uPhase), sin(uPhase));
  vec2 ct2 = vec2(cos(uPhase * 2.0), sin(uPhase * 2.0));

  vec3 col;
  float isLight = 0.0;
  if (uMode < 0.5) {
    col = renderMoss(p, ct, ct2, uWarp);
  } else if (uMode < 1.5) {
    col = renderVelvet(p, ct, ct2, uWarp);
  } else if (uMode < 2.5) {
    col = renderCeramic(p, ct, ct2, uWarp);
  } else if (uMode < 3.5) {
    col = renderFjord(p, ct, ct2, uWarp);
  } else if (uMode < 4.5) {
    col = renderDusk(p, ct, ct2, uWarp);
  } else {
    col = renderParchment(p, ct, ct2, uWarp);
    isLight = 1.0;
  }

  col = applyAnalogGrain(col, fragCoord, uDpr, uGrain, uGrainStep, isLight);
  return vec4(col, 1.0);
}
`;

const FRAGMENT_SHADER_GL2 = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
${FRAGMENT_CORE}
void main() {
  fragColor = computeGrainGradient(vUv, gl_FragCoord.xy);
}
`;

const FRAGMENT_SHADER_GL1 = `
precision highp float;
varying vec2 vUv;
${FRAGMENT_CORE}
void main() {
  gl_FragColor = computeGrainGradient(vUv, gl_FragCoord.xy);
}
`;

/* ── WebGL helpers ── */

type AnyGL = WebGL2RenderingContext | WebGLRenderingContext;
type RendererKind = "webgl2" | "webgl1" | "2d";

interface GlHandles {
  gl: AnyGL;
  kind: "webgl2" | "webgl1";
  program: WebGLProgram;
  buffer: WebGLBuffer;
  posLoc: number;
  uResolution: WebGLUniformLocation | null;
  uDpr: WebGLUniformLocation | null;
  uPhase: WebGLUniformLocation | null;
  uGrain: WebGLUniformLocation | null;
  uWarp: WebGLUniformLocation | null;
  uAngle: WebGLUniformLocation | null;
  uScale: WebGLUniformLocation | null;
  uMode: WebGLUniformLocation | null;
  uPointer: WebGLUniformLocation | null;
  uGrainStep: WebGLUniformLocation | null;
  uColor0: WebGLUniformLocation | null;
  uColor1: WebGLUniformLocation | null;
  uColor2: WebGLUniformLocation | null;
  uColor3: WebGLUniformLocation | null;
}

function compileShader(gl: AnyGL, type: number, source: string): WebGLShader | null {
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

function initWebGL(canvas: HTMLCanvasElement): GlHandles | null {
  const attrs: WebGLContextAttributes = {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
    powerPreference: "default",
  };

  let gl: AnyGL | null = null;
  let kind: "webgl2" | "webgl1" = "webgl2";

  try {
    gl = canvas.getContext("webgl2", attrs) as WebGL2RenderingContext | null;
  } catch {
    gl = null;
  }
  if (!gl) {
    kind = "webgl1";
    try {
      gl = (canvas.getContext("webgl", attrs) || canvas.getContext("experimental-webgl", attrs)) as WebGLRenderingContext | null;
    } catch {
      gl = null;
    }
  }
  if (!gl) return null;

  const vsSource = kind === "webgl2" ? VERTEX_SHADER_GL2 : VERTEX_SHADER_GL1;
  const fsSource = kind === "webgl2" ? FRAGMENT_SHADER_GL2 : FRAGMENT_SHADER_GL1;

  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );

  const posLoc = gl.getAttribLocation(program, "aPos");
  if (posLoc < 0) {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    return null;
  }

  return {
    gl,
    kind,
    program,
    buffer,
    posLoc,
    uResolution: gl.getUniformLocation(program, "uResolution"),
    uDpr: gl.getUniformLocation(program, "uDpr"),
    uPhase: gl.getUniformLocation(program, "uPhase"),
    uGrain: gl.getUniformLocation(program, "uGrain"),
    uWarp: gl.getUniformLocation(program, "uWarp"),
    uAngle: gl.getUniformLocation(program, "uAngle"),
    uScale: gl.getUniformLocation(program, "uScale"),
    uMode: gl.getUniformLocation(program, "uMode"),
    uPointer: gl.getUniformLocation(program, "uPointer"),
    uGrainStep: gl.getUniformLocation(program, "uGrainStep"),
    uColor0: gl.getUniformLocation(program, "uColor0"),
    uColor1: gl.getUniformLocation(program, "uColor1"),
    uColor2: gl.getUniformLocation(program, "uColor2"),
    uColor3: gl.getUniformLocation(program, "uColor3"),
  };
}

function disposeWebGL(handles: GlHandles | null) {
  if (!handles) return;
  const { gl, program, buffer } = handles;
  try {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  } catch {
    // Context may already be lost during teardown
  }
}

/* ── Graceful Canvas 2D Fallback ── */

function drawFallback2D(
  canvas: HTMLCanvasElement,
  hex: readonly [string, string, string, string],
  mode: number,
  grain: number,
  phase: number,
  pointerX: number,
  pointerY: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  if (w < 1 || h < 1) return;

  const driftX = Math.cos(phase) * w * 0.05 + pointerX * w * 0.05;
  const driftY = Math.sin(phase) * h * 0.05 + pointerY * h * 0.05;

  ctx.fillStyle = hex[0];
  ctx.fillRect(0, 0, w, h);

  if (mode === 1) {
    // Velvet: vertical pleated silk bands
    const lg = ctx.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, hex[0]);
    lg.addColorStop(0.25, hex[1]);
    lg.addColorStop(0.5, hex[2]);
    lg.addColorStop(0.75, hex[3]);
    lg.addColorStop(1, hex[1]);
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);
  } else if (mode === 4) {
    // Dusk: painterly 4-corner color field
    const lg = ctx.createLinearGradient(0, 0, w, h);
    lg.addColorStop(0, hex[0]);
    lg.addColorStop(0.4, hex[1]);
    lg.addColorStop(0.72, hex[2]);
    lg.addColorStop(1, hex[3]);
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);
  } else if (mode === 5) {
    // Parchment: sunlit light wash
    const g1 = ctx.createRadialGradient(w * 0.25 + driftX, h * 0.25 + driftY, 0, w * 0.25, h * 0.25, Math.max(w, h) * 0.85);
    g1.addColorStop(0, hex[2]);
    g1.addColorStop(0.55, hex[1]);
    g1.addColorStop(1, hex[0]);
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    ctx.globalAlpha = 0.65;
    const g2 = ctx.createRadialGradient(w * 0.78 - driftX, h * 0.74 - driftY, 0, w * 0.78, h * 0.74, Math.max(w, h) * 0.7);
    g2.addColorStop(0, hex[3]);
    g2.addColorStop(1, "transparent");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  } else {
    // Orbiting multi-pool fluid glow for moss, ceramic, fjord
    const g1 = ctx.createRadialGradient(w * 0.3 + driftX, h * 0.35 + driftY, 0, w * 0.3, h * 0.35, Math.max(w, h) * 0.75);
    g1.addColorStop(0, hex[1]);
    g1.addColorStop(1, "transparent");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.7 - driftX, h * 0.62 - driftY, 0, w * 0.7, h * 0.62, Math.max(w, h) * 0.65);
    g2.addColorStop(0, hex[3]);
    g2.addColorStop(0.45, hex[2]);
    g2.addColorStop(1, "transparent");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
  }

  // Deterministic lightweight Canvas 2D grain overlay
  if (grain > 0.02) {
    try {
      const tileSize = 96;
      const tile = document.createElement("canvas");
      tile.width = tileSize;
      tile.height = tileSize;
      const tctx = tile.getContext("2d");
      if (tctx) {
        const img = tctx.createImageData(tileSize, tileSize);
        const data = img.data;
        let s = 1337;
        const alpha = Math.round(grain * 48);
        for (let i = 0; i < data.length; i += 4) {
          s = (s * 16807) % 2147483647;
          const v = s & 255;
          data[i] = v;
          data[i + 1] = v;
          data[i + 2] = v;
          data[i + 3] = alpha;
        }
        tctx.putImageData(img, 0, 0);
        const pat = ctx.createPattern(tile, "repeat");
        if (pat) {
          ctx.fillStyle = pat;
          ctx.fillRect(0, 0, w, h);
        }
      }
    } catch {
      // Ignore if ImageData is unavailable in minimal headless environments
    }
  }
}

/* ── Self-contained Motion & Visibility Gate ── */

function useViewportLive(ref: React.RefObject<HTMLElement | null>, paused: boolean): { live: boolean; reduced: boolean } {
  const [inView, setInView] = useState(true);
  const [visible, setVisible] = useState(() => (typeof document === "undefined" ? true : document.visibilityState !== "hidden"));
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => setInView(entries.some((e) => e.isIntersecting)),
      { rootMargin: "120px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVis = () => setVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return { live: !paused && inView && visible && !reduced, reduced };
}

/* ── Component ── */

export interface GrainGradientProps {
  /** Curated shader preset with distinct optical geometry. Default "moss". */
  preset?: GrainGradientPreset;
  /** Optional 4-color hex palette override [base, secondary, primary, highlight]. */
  colors?: GrainGradientColors;
  /** Analog 35mm film grain intensity (0..1). Default 0.38. */
  grain?: number;
  /** Animation playback speed multiplier (0..4). Default 1. */
  speed?: number;
  /** Organic domain warp amplitude (0..2.5). Default 1. */
  warp?: number;
  /** Rotation angle in degrees. Default 0. */
  angle?: number;
  /** Pattern zoom scale (0.4..3). Default 1. */
  scale?: number;
  /** Seamless circular loop duration in seconds (>= 1). Default 12. */
  loopDuration?: number;
  /** Pause the animation loop while keeping the settled frame visible. Default false. */
  paused?: boolean;
  /** Subtle pointer parallax/tilt response on hover. Default false. */
  interactive?: boolean;
  /** Lock film grain like printed paper when true; 24fps analog shimmer when false. Default false. */
  staticGrain?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

export function GrainGradient({
  preset = "moss",
  colors,
  grain = 0.38,
  speed = 1,
  warp = 1,
  angle = 0,
  scale = 1,
  loopDuration = 12,
  paused = false,
  interactive = false,
  staticGrain = false,
  className,
  style,
  children,
}: GrainGradientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [renderer, setRenderer] = useState<RendererKind>("webgl2");

  const { live } = useViewportLive(containerRef, paused);

  const presetCfg = getGrainGradientPreset(preset);
  const palette = resolveGrainPalette(presetCfg.id, colors);
  const safeGrain = clampGrain(grain);
  const safeSpeed = clampSpeed(speed);
  const safeWarp = clampWarp(warp);
  const safeScale = clampScale(scale);
  const safeLoop = clampLoopDuration(loopDuration);
  const { radians: safeAngleRad } = normalizeAngle(angle);

  // Keep latest shader params in a ref so uniform updates never recreate the WebGL context
  const paramsRef = useRef({
    mode: presetCfg.mode,
    rgb: palette.rgb,
    hex: palette.hex,
    grain: safeGrain,
    speed: safeSpeed,
    warp: safeWarp,
    angleRad: safeAngleRad,
    scale: safeScale,
    loopDuration: safeLoop,
    staticGrain,
    interactive,
    live,
  });

  paramsRef.current = {
    mode: presetCfg.mode,
    rgb: palette.rgb,
    hex: palette.hex,
    grain: safeGrain,
    speed: safeSpeed,
    warp: safeWarp,
    angleRad: safeAngleRad,
    scale: safeScale,
    loopDuration: safeLoop,
    staticGrain,
    interactive,
    live,
  };

  // Start at a balanced loop offset so first settled frame looks richly composed
  const elapsedRef = useRef(2.4);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const pointerCurrentRef = useRef({ x: 0, y: 0 });
  const paintNowRef = useRef<(() => void) | null>(null);

  // Interactive pointer tracking
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !interactive) {
      pointerTargetRef.current.x = 0;
      pointerTargetRef.current.y = 0;
      return;
    }

    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      pointerTargetRef.current.x = Math.max(-1, Math.min(1, nx));
      pointerTargetRef.current.y = Math.max(-1, Math.min(1, ny));
      if (!paramsRef.current.live) paintNowRef.current?.();
    };

    const onLeave = () => {
      pointerTargetRef.current.x = 0;
      pointerTargetRef.current.y = 0;
      if (!paramsRef.current.live) paintNowRef.current?.();
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [interactive]);

  // WebGL2 / WebGL1 / Canvas 2D lifecycle (created once per mount, recovers on context loss)
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let handles: GlHandles | null = initWebGL(canvas);
    let contextLost = false;
    let width = 1;
    let height = 1;
    let dpr = 1;

    setRenderer(handles ? handles.kind : "2d");

    const sizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.round(rect.width * dpr));
      const nextH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      width = nextW;
      height = nextH;
    };

    const paint = () => {
      if (contextLost) return;
      const p = paramsRef.current;
      const { phase, progress } = computeLoopPhase(elapsedRef.current, p.loopDuration);
      const grainStep = p.staticGrain ? 0 : Math.floor(progress * p.loopDuration * 24);

      if (handles) {
        const { gl } = handles;
        gl.viewport(0, 0, width, height);
        gl.useProgram(handles.program);
        gl.bindBuffer(gl.ARRAY_BUFFER, handles.buffer);
        gl.enableVertexAttribArray(handles.posLoc);
        gl.vertexAttribPointer(handles.posLoc, 2, gl.FLOAT, false, 0, 0);

        gl.uniform2f(handles.uResolution, width, height);
        gl.uniform1f(handles.uDpr, dpr);
        gl.uniform1f(handles.uPhase, phase);
        gl.uniform1f(handles.uGrain, p.grain);
        gl.uniform1f(handles.uWarp, p.warp);
        gl.uniform1f(handles.uAngle, p.angleRad);
        gl.uniform1f(handles.uScale, p.scale);
        gl.uniform1f(handles.uMode, p.mode);
        gl.uniform2f(handles.uPointer, pointerCurrentRef.current.x, pointerCurrentRef.current.y);
        gl.uniform1f(handles.uGrainStep, grainStep);
        gl.uniform3f(handles.uColor0, p.rgb[0][0], p.rgb[0][1], p.rgb[0][2]);
        gl.uniform3f(handles.uColor1, p.rgb[1][0], p.rgb[1][1], p.rgb[1][2]);
        gl.uniform3f(handles.uColor2, p.rgb[2][0], p.rgb[2][1], p.rgb[2][2]);
        gl.uniform3f(handles.uColor3, p.rgb[3][0], p.rgb[3][1], p.rgb[3][2]);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      } else {
        drawFallback2D(
          canvas,
          p.hex,
          p.mode,
          p.grain,
          phase,
          pointerCurrentRef.current.x,
          pointerCurrentRef.current.y,
        );
      }
    };

    paintNowRef.current = paint;

    const onResize = () => {
      sizeCanvas();
      paint();
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      handles = null;
    };

    const onContextRestored = () => {
      contextLost = false;
      handles = initWebGL(canvas);
      setRenderer(handles ? handles.kind : "2d");
      sizeCanvas();
      paint();
    };

    sizeCanvas();
    paint();

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    ro?.observe(container);
    window.addEventListener("resize", onResize);
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    return () => {
      paintNowRef.current = null;
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      disposeWebGL(handles);
      handles = null;
    };
  }, []);

  // Re-paint immediately whenever visual props change while paused or reduced-motion
  useEffect(() => {
    paintNowRef.current?.();
  }, [presetCfg.mode, palette.hex[0], palette.hex[1], palette.hex[2], palette.hex[3], safeGrain, safeWarp, safeAngleRad, safeScale, safeLoop, staticGrain]);

  // Zero-idle rAF animation loop: stops completely when paused, offscreen, tab hidden, or reduced-motion
  useEffect(() => {
    if (!live || safeSpeed <= 0) {
      paintNowRef.current?.();
      return;
    }

    let raf = 0;
    let last = 0;

    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0;
      last = now;

      const p = paramsRef.current;
      elapsedRef.current += dt * p.speed;

      // Smooth exponential pointer easing (frame-rate independent)
      const smooth = 1 - Math.exp(-dt * 8);
      const tx = p.interactive ? pointerTargetRef.current.x : 0;
      const ty = p.interactive ? pointerTargetRef.current.y : 0;
      pointerCurrentRef.current.x += (tx - pointerCurrentRef.current.x) * smooth;
      pointerCurrentRef.current.y += (ty - pointerCurrentRef.current.y) * smooth;

      paintNowRef.current?.();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [live, safeSpeed]);

  return (
    <div
      ref={containerRef}
      data-slot="grain-gradient"
      data-preset={presetCfg.id}
      data-renderer={renderer}
      data-live={live ? "true" : "false"}
      className={cn("relative overflow-hidden", className)}
      style={{ backgroundColor: palette.hex[0], ...style }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block size-full"
      />
      {children ? <div className="relative z-[1] size-full">{children}</div> : null}
    </div>
  );
}

export default GrainGradient;
