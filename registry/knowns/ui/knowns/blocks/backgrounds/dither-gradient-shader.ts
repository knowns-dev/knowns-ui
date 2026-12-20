/** @registry part-of="dither-gradient" */
import {
  buildPatternTextureData,
  seedOffset,
  type NormalizedDitherGradientConfig,
} from "./dither-gradient-utils";

export interface DitherGradientWebGLRenderer {
  readonly version: 1 | 2;
  render: (
    widthCss: number,
    heightCss: number,
    dpr: number,
    time: number,
    pointerX: number,
    pointerY: number,
    pointerStrength: number,
    config: NormalizedDitherGradientConfig,
  ) => void;
  dispose: () => void;
}

const VERT_WEBGL2 = `#version 300 es
precision highp float;
in vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_WEBGL2 = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform vec2 uCssSize;
uniform float uCellPx;
uniform float uTime;
uniform float uScale;
uniform float uWarp;
uniform float uAngle;
uniform float uSweep;
uniform vec2 uSeedOffset;
uniform int uPattern;
uniform vec2 uPointer;
uniform float uPointerStrength;
uniform float uRadius;
uniform float uFollow;
uniform int uColorCount;
uniform vec3 uColors[8];
uniform sampler2D uPatternTex;

out vec4 outColor;

float hash2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash2(i);
  float b = hash2(i + vec2(1.0, 0.0));
  float c = hash2(i + vec2(0.0, 1.0));
  float d = hash2(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amp * valueNoise(p);
    p = (rot * p + vec2(1.7, 9.2)) * 2.02;
    amp *= 0.5;
  }
  return value;
}

vec3 pickColor(int idx) {
  int clamped = clamp(idx, 0, 7);
  return uColors[clamped];
}

void main() {
  // Top-down physical pixel coordinates so WebGL matches Canvas 2D orientation.
  vec2 fragTop = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec2 cellCoord = floor(fragTop / uCellPx);
  vec2 uv = ((cellCoord + 0.5) * uCellPx) / max(uResolution, vec2(1.0));

  float aspect = uCssSize.x / max(uCssSize.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * (1.9 * uScale);

  float pointerLift = 0.0;
  if (uPointerStrength > 0.001 && uFollow > 0.001) {
    vec2 dpCss = (uv - uPointer) * uCssSize;
    float dist = length(dpCss) / max(uRadius, 1.0);
    if (dist < 1.0) {
      float falloff = (1.0 - dist) * (1.0 - dist);
      float force = falloff * uPointerStrength * uFollow;
      vec2 dirP = dpCss / max(length(dpCss), 1.0);
      p += vec2(-dirP.y * 0.52 + dirP.x * 0.34, dirP.x * 0.52 + dirP.y * 0.34) * force;
      pointerLift = force * 0.14;
    }
  }

  float t = uTime * 0.22;
  vec2 s = p + uSeedOffset;

  vec2 q = vec2(
    fbm(s + vec2(t * 0.28, -t * 0.22)),
    fbm(s + vec2(5.2 - t * 0.24, 1.3 + t * 0.26))
  );

  float w1 = 1.35 * uWarp;
  vec2 r = vec2(
    fbm(s + w1 * q + vec2(1.7 + t * 0.22, 9.2 - t * 0.18)),
    fbm(s + w1 * q + vec2(8.3 - t * 0.19, 2.8 + t * 0.21))
  );

  float w2 = 1.25 * uWarp;
  float n = fbm(s + w2 * r + vec2(t * 0.12, -t * 0.10));
  float ridge = length(r - vec2(0.5)) * 0.26 * min(1.0, uWarp);
  float organic = smoothstep(0.16, 0.84, n + ridge - 0.06);

  float rad = radians(uAngle);
  vec2 dir = vec2(cos(rad), sin(rad));
  float dirTerm = -dot(uv - 0.5, dir);

  float field = clamp(0.5 + (organic - 0.5) * 0.92 + dirTerm * uSweep * 0.92 + pointerLift, 0.0, 1.0);

  vec4 pat = texture(uPatternTex, (mod(cellCoord, 8.0) + 0.5) / 8.0);
  float threshold = pat.r;
  if (uPattern == 1) threshold = pat.g;
  else if (uPattern == 2) threshold = pat.b;
  else if (uPattern == 3) threshold = pat.a;

  float span = float(max(uColorCount - 1, 1));
  float scaled = field * span;
  int lo = min(int(floor(scaled)), uColorCount - 2);
  float frac = scaled - float(lo);
  int idx = frac > threshold ? lo + 1 : lo;

  outColor = vec4(pickColor(idx), 1.0);
}
`;

const VERT_WEBGL1 = `
precision highp float;
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_WEBGL1 = `
precision highp float;

uniform vec2 uResolution;
uniform vec2 uCssSize;
uniform float uCellPx;
uniform float uTime;
uniform float uScale;
uniform float uWarp;
uniform float uAngle;
uniform float uSweep;
uniform vec2 uSeedOffset;
uniform int uPattern;
uniform vec2 uPointer;
uniform float uPointerStrength;
uniform float uRadius;
uniform float uFollow;
uniform int uColorCount;
uniform vec3 uColors[8];
uniform sampler2D uPatternTex;

float hash2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash2(i);
  float b = hash2(i + vec2(1.0, 0.0));
  float c = hash2(i + vec2(0.0, 1.0));
  float d = hash2(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amp * valueNoise(p);
    p = (rot * p + vec2(1.7, 9.2)) * 2.02;
    amp *= 0.5;
  }
  return value;
}

vec3 pickColor(int idx) {
  if (idx <= 0) return uColors[0];
  if (idx == 1) return uColors[1];
  if (idx == 2) return uColors[2];
  if (idx == 3) return uColors[3];
  if (idx == 4) return uColors[4];
  if (idx == 5) return uColors[5];
  if (idx == 6) return uColors[6];
  return uColors[7];
}

void main() {
  vec2 fragTop = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec2 cellCoord = floor(fragTop / uCellPx);
  vec2 uv = ((cellCoord + 0.5) * uCellPx) / max(uResolution, vec2(1.0));

  float aspect = uCssSize.x / max(uCssSize.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * (1.9 * uScale);

  float pointerLift = 0.0;
  if (uPointerStrength > 0.001 && uFollow > 0.001) {
    vec2 dpCss = (uv - uPointer) * uCssSize;
    float dist = length(dpCss) / max(uRadius, 1.0);
    if (dist < 1.0) {
      float falloff = (1.0 - dist) * (1.0 - dist);
      float force = falloff * uPointerStrength * uFollow;
      vec2 dirP = dpCss / max(length(dpCss), 1.0);
      p += vec2(-dirP.y * 0.52 + dirP.x * 0.34, dirP.x * 0.52 + dirP.y * 0.34) * force;
      pointerLift = force * 0.14;
    }
  }

  float t = uTime * 0.22;
  vec2 s = p + uSeedOffset;

  vec2 q = vec2(
    fbm(s + vec2(t * 0.28, -t * 0.22)),
    fbm(s + vec2(5.2 - t * 0.24, 1.3 + t * 0.26))
  );

  float w1 = 1.35 * uWarp;
  vec2 r = vec2(
    fbm(s + w1 * q + vec2(1.7 + t * 0.22, 9.2 - t * 0.18)),
    fbm(s + w1 * q + vec2(8.3 - t * 0.19, 2.8 + t * 0.21))
  );

  float w2 = 1.25 * uWarp;
  float n = fbm(s + w2 * r + vec2(t * 0.12, -t * 0.10));
  float ridge = length(r - vec2(0.5)) * 0.26 * min(1.0, uWarp);
  float organic = smoothstep(0.16, 0.84, n + ridge - 0.06);

  float rad = radians(uAngle);
  vec2 dir = vec2(cos(rad), sin(rad));
  float dirTerm = -dot(uv - 0.5, dir);

  float field = clamp(0.5 + (organic - 0.5) * 0.92 + dirTerm * uSweep * 0.92 + pointerLift, 0.0, 1.0);

  vec4 pat = texture2D(uPatternTex, (mod(cellCoord, 8.0) + 0.5) / 8.0);
  float threshold = pat.r;
  if (uPattern == 1) threshold = pat.g;
  else if (uPattern == 2) threshold = pat.b;
  else if (uPattern == 3) threshold = pat.a;

  float span = float(uColorCount - 1);
  if (span < 1.0) span = 1.0;
  float scaled = field * span;
  int lo = int(floor(scaled));
  if (lo > uColorCount - 2) lo = uColorCount - 2;
  if (lo < 0) lo = 0;
  float frac = scaled - float(lo);
  int idx = frac > threshold ? lo + 1 : lo;

  gl_FragColor = vec4(pickColor(idx), 1.0);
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
  return program;
}

/**
 * Initializes a WebGL2 (preferred) or WebGL1 renderer on `canvas`.
 * Returns null when WebGL is unavailable so the caller can fall back cleanly to Canvas 2D.
 */
export function createDitherGradientWebGLRenderer(
  canvas: HTMLCanvasElement,
): DitherGradientWebGLRenderer | null {
  const attrs: WebGLContextAttributes = {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance",
  };

  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  let version: 1 | 2 = 2;

  try {
    gl = canvas.getContext("webgl2", attrs);
  } catch {
    gl = null;
  }

  if (!gl) {
    version = 1;
    try {
      gl = (canvas.getContext("webgl", attrs) ?? canvas.getContext("experimental-webgl", attrs)) as WebGLRenderingContext | null;
    } catch {
      gl = null;
    }
  }

  if (!gl) return null;

  const program =
    version === 2
      ? linkProgram(gl, VERT_WEBGL2, FRAG_WEBGL2)
      : linkProgram(gl, VERT_WEBGL1, FRAG_WEBGL1);

  if (!program) return null;

  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  if (!buffer || !texture) {
    if (buffer) gl.deleteBuffer(buffer);
    if (texture) gl.deleteTexture(texture);
    gl.deleteProgram(program);
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 8, 8, 0, gl.RGBA, gl.UNSIGNED_BYTE, buildPatternTextureData());

  const loc = {
    uResolution: gl.getUniformLocation(program, "uResolution"),
    uCssSize: gl.getUniformLocation(program, "uCssSize"),
    uCellPx: gl.getUniformLocation(program, "uCellPx"),
    uTime: gl.getUniformLocation(program, "uTime"),
    uScale: gl.getUniformLocation(program, "uScale"),
    uWarp: gl.getUniformLocation(program, "uWarp"),
    uAngle: gl.getUniformLocation(program, "uAngle"),
    uSweep: gl.getUniformLocation(program, "uSweep"),
    uSeedOffset: gl.getUniformLocation(program, "uSeedOffset"),
    uPattern: gl.getUniformLocation(program, "uPattern"),
    uPointer: gl.getUniformLocation(program, "uPointer"),
    uPointerStrength: gl.getUniformLocation(program, "uPointerStrength"),
    uRadius: gl.getUniformLocation(program, "uRadius"),
    uFollow: gl.getUniformLocation(program, "uFollow"),
    uColorCount: gl.getUniformLocation(program, "uColorCount"),
    uColors: gl.getUniformLocation(program, "uColors[0]"),
    uPatternTex: gl.getUniformLocation(program, "uPatternTex"),
  };

  const colorScratch = new Float32Array(8 * 3);
  let disposed = false;

  return {
    version,
    render(widthCss, heightCss, dpr, time, pointerX, pointerY, pointerStrength, config) {
      if (disposed || !gl || gl.isContextLost()) return;
      const w = canvas.width;
      const h = canvas.height;
      if (w < 1 || h < 1) return;

      gl.viewport(0, 0, w, h);
      gl.useProgram(program);

      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);

      const cellPx = Math.max(1, Math.round(config.pixelSize * dpr));
      const [sox, soy] = seedOffset(config.seed);

      const count = Math.min(8, Math.max(2, config.colors.length));
      for (let i = 0; i < 8; i++) {
        const c = config.colors[Math.min(i, count - 1)];
        colorScratch[i * 3] = c[0];
        colorScratch[i * 3 + 1] = c[1];
        colorScratch[i * 3 + 2] = c[2];
      }

      gl.uniform2f(loc.uResolution, w, h);
      gl.uniform2f(loc.uCssSize, Math.max(1, widthCss), Math.max(1, heightCss));
      gl.uniform1f(loc.uCellPx, cellPx);
      gl.uniform1f(loc.uTime, time);
      gl.uniform1f(loc.uScale, config.scale);
      gl.uniform1f(loc.uWarp, config.warp);
      gl.uniform1f(loc.uAngle, config.angle);
      gl.uniform1f(loc.uSweep, config.sweep);
      gl.uniform2f(loc.uSeedOffset, sox, soy);
      gl.uniform1i(loc.uPattern, config.patternIndex);
      gl.uniform2f(loc.uPointer, pointerX, pointerY);
      gl.uniform1f(loc.uPointerStrength, pointerStrength);
      gl.uniform1f(loc.uRadius, config.radius);
      gl.uniform1f(loc.uFollow, config.follow);
      gl.uniform1i(loc.uColorCount, count);
      gl.uniform3fv(loc.uColors, colorScratch);
      gl.uniform1i(loc.uPatternTex, 0);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      if (disposed || !gl) return;
      disposed = true;
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
