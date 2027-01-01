/** @registry part-of="backgrounds-core" */
/**
 * The cell engine shared by Dither Wave and the dither charts: the drifting band edge and the light under it, the
 * fixed per-cell grain, and a cell layer that turns one packed colour per cell into crisp square dots. Light is
 * computed per cell into a small image (one pixel per cell), scaled up with nearest-neighbour and cut into dots by a
 * pattern composite, so a frame is one pass over the cells and two draws. The maths is free of the DOM and tested.
 */

/** Three sine layers per edge: [frequency in waves across the box, drift speed in radians per second, weight]. */
const LAYERS: readonly (readonly [number, number, number])[] = [
  [1.15, 0.16, 0.55],
  [2.6, -0.27, 0.3],
  [5.3, 0.41, 0.15],
];

/**
 * The edge offset at `x` (0 to 1 across the box) and time `t` (seconds), in -1 to 1. Layered sines with
 * different lengths and speeds, so the edge never repeats in a way the eye can follow. `seed` shifts the phases.
 */
export function waveEdge(x: number, t: number, seed = 0): number {
  let v = 0;
  for (let i = 0; i < LAYERS.length; i++) {
    const [f, s, w] = LAYERS[i]!;
    v += w * Math.sin(x * f * Math.PI * 2 + t * s * Math.PI * 2 + seed * (i + 1) * 1.7);
  }
  return v;
}

/**
 * Light of a cell `depth` past the edge (in fractions of the box height; negative is outside the band), over a
 * fade of `fade`: 0 outside, rising to 1 at `fade` deep. Eased so the sparse dots near the edge thin out softly
 * instead of in a straight ramp.
 */
export function waveLight(depth: number, fade: number): number {
  if (depth <= 0) return 0;
  const f = Math.max(0.02, fade);
  const u = Math.min(1, depth / f);
  return u * u * (3 - 2 * u);
}

/** A fixed pseudo-random value in [0, 1) for a cell: the same cell and seed always give the same value. */
export function cellNoise(x: number, y: number, seed = 0): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(Math.round(seed * 97), 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Dither thresholds for a grid, `cols` x `rows`: the Bayer matrix mixed with fixed noise by `grain` (0 = pure Bayer,
 * an even pattern; 1 = pure noise, scattered dots). Returned row-major, one per cell.
 */
export function grainThresholds(bayer: ArrayLike<number>, size: number, cols: number, rows: number, grain: number, seed = 0): Float32Array {
  const g = Math.max(0, Math.min(1, grain));
  const out = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const b = bayer[(r % size) * size + (c % size)] ?? 0.5;
      out[r * cols + c] = b * (1 - g) + cellNoise(c, r + 1, seed) * g;
    }
  }
  return out;
}


/** A grid of cells on a canvas: one packed RGBA value per cell in `px` (row-major), drawn by `blit`. */
export interface CellLayer {
  cols: number;
  rows: number;
  /** One cell in device px, a whole number so the grid stays aligned. */
  cell: number;
  W: number;
  H: number;
  /** Packed RGBA per cell (the bytes of an RGBA pixel in a Uint32 view); 0 is an empty cell. */
  px: Uint32Array;
  /** Sizes the grid for a W x H device-px canvas with `cell` px cells and a gap of `gap` (a share of the cell) between dots; 0 for solid cells. */
  resize(ctx: CanvasRenderingContext2D, W: number, H: number, cell: number, gap: number): void;
  /** Clears `ctx` and draws every lit cell as a square dot. */
  blit(ctx: CanvasRenderingContext2D): void;
}

export function createCellLayer(): CellLayer {
  const small = typeof document === "undefined" ? null : document.createElement("canvas");
  const sctx = small?.getContext("2d") ?? null;
  let img: ImageData | null = null;
  let pattern: CanvasPattern | null = null;
  const layer: CellLayer = {
    cols: 0,
    rows: 0,
    cell: 1,
    W: 0,
    H: 0,
    px: new Uint32Array(0),
    resize(ctx, W, H, cell, gap) {
      if (!small || !sctx) return;
      layer.W = W;
      layer.H = H;
      layer.cell = cell;
      layer.cols = Math.ceil(W / cell);
      layer.rows = Math.ceil(H / cell);
      small.width = layer.cols;
      small.height = layer.rows;
      img = sctx.createImageData(Math.max(1, layer.cols), Math.max(1, layer.rows));
      layer.px = new Uint32Array(img.data.buffer);
      pattern = null;
      if (gap <= 0) return;
      const tile = document.createElement("canvas");
      tile.width = tile.height = cell;
      const tctx = tile.getContext("2d");
      const g = Math.max(1, Math.round(cell * gap));
      if (tctx) {
        tctx.fillStyle = "#000";
        tctx.fillRect(0, 0, cell - g, cell - g);
      }
      pattern = ctx.createPattern(tile, "repeat");
    },
    blit(ctx) {
      if (!small || !sctx || !img) return;
      sctx.putImageData(img, 0, 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, layer.W, layer.H);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, layer.cols * layer.cell, layer.rows * layer.cell);
      if (pattern) {
        ctx.globalCompositeOperation = "destination-in";
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, layer.W, layer.H);
        ctx.globalCompositeOperation = "source-over";
      }
    },
  };
  return layer;
}

/** Packs RGBA bytes as one pixel of a Uint32 view (little-endian, as on every browser in use). */
export function packInk(r: number, g: number, b: number, a: number): number {
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}
