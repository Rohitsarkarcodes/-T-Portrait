import {
  ColorTintId,
  ColorTintOption,
  PointerState,
  PortraitSettings,
} from '../types/portrait';

export const DEFAULT_PORTRAIT_SRC = '/assets/aistudio/Firefly_0463e42d.png';

export const COLOR_TINTS: Record<ColorTintId, ColorTintOption> = {
  white: {
    id: 'white',
    label: 'Pure White',
    primaryRgb: [236, 238, 244],
    highlightRgb: [255, 255, 255],
    swatchHex: '#F4F4F5',
  },
  natural: {
    id: 'natural',
    label: 'Natural Color',
    primaryRgb: [248, 240, 232],
    highlightRgb: [255, 255, 255],
    swatchHex: '#F5B895',
  },
  amber: {
    id: 'amber',
    label: 'Warm Amber',
    primaryRgb: [245, 158, 11],
    highlightRgb: [254, 240, 138],
    swatchHex: '#F59E0B',
  },
  cyan: {
    id: 'cyan',
    label: 'Cyan',
    primaryRgb: [34, 211, 238],
    highlightRgb: [207, 250, 254],
    swatchHex: '#22D3EE',
  },
  matrix: {
    id: 'matrix',
    label: 'Matrix Green',
    primaryRgb: [34, 197, 94],
    highlightRgb: [187, 247, 208],
    swatchHex: '#22C55E',
  },
};

export const DEFAULT_CUSTOM_TEXT = 'H!<3';
export const DEFAULT_CUSTOM_NUMBERS = '22520131403';

export const DEFAULT_SETTINGS: PortraitSettings = {
  mode: 'ascii',
  contrast: 1.18,
  brightness: 0.04,
  gamma: 1.2,
  cellSize: 6,
  clarity: 0.34,
  tint: 'white',
  customText: DEFAULT_CUSTOM_TEXT,
  customNumbers: DEFAULT_CUSTOM_NUMBERS,
};

const COMBINED_ROWS = ['H!<3'];
const NUMBER_ROWS = [
  '22520131403',
  '52013140322',
  '03225201314',
];
const BLOCK_RAMP = ' ░▒▓█';

function getActiveTextPattern(customText: string, row: number): string {
  const trimmed = customText.trim();
  if (!trimmed || trimmed === DEFAULT_CUSTOM_TEXT) {
    return COMBINED_ROWS[row % COMBINED_ROWS.length];
  }
  return trimmed.endsWith(' ') ? trimmed : `${trimmed} `;
}

function getActiveNumberPattern(customNumbers: string, row: number): string {
  const trimmed = customNumbers.trim();
  if (!trimmed || trimmed === DEFAULT_CUSTOM_NUMBERS) {
    return NUMBER_ROWS[row % NUMBER_ROWS.length];
  }
  if (trimmed.includes(' ') && !trimmed.endsWith(' ')) {
    return `${trimmed} `;
  }
  return trimmed;
}
const GOLDEN_ANGLE = 2.399963229728653; // ~137.508 deg sunflower phyllotaxis angle

export interface SampledGrid {
  cols: number;
  rows: number;
  cellSize: number;
  offsetX: number;
  offsetY: number;
  drawWidth: number;
  drawHeight: number;
  luminance: Float32Array;
  edgeDetail: Float32Array;
  alphaMap: Float32Array;
  rgb: Uint8ClampedArray;
}

/**
 * Samples an HTMLImageElement or HTMLVideoElement onto an offscreen canvas
 * and extracts normalized luminance, local edge detail, alpha, and RGB channels.
 */
export function sampleSourceGrid(
  source: HTMLImageElement | HTMLVideoElement,
  sampleCanvas: HTMLCanvasElement,
  viewportWidth: number,
  viewportHeight: number,
  cellSize: number,
  mirrorHorizontal: boolean,
  leftInsetPx: number
): SampledGrid | null {
  const srcWidth =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcHeight =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;

  if (!srcWidth || !srcHeight || viewportWidth <= 0 || viewportHeight <= 0) {
    return null;
  }

  const availableWidth = Math.max(240, viewportWidth - leftInsetPx);
  const padX = Math.min(44, availableWidth * 0.055);
  const padY = Math.min(52, viewportHeight * 0.075);
  const maxW = Math.max(160, availableWidth - padX * 2);
  const maxH = Math.max(180, viewportHeight - padY * 2);

  const srcAspect = srcWidth / srcHeight;
  let drawWidth = maxW;
  let drawHeight = drawWidth / srcAspect;

  if (drawHeight > maxH) {
    drawHeight = maxH;
    drawWidth = drawHeight * srcAspect;
  }

  const cols = Math.max(20, Math.floor(drawWidth / cellSize));
  const rows = Math.max(20, Math.floor(drawHeight / cellSize));
  const snappedWidth = cols * cellSize;
  const snappedHeight = rows * cellSize;

  const offsetX = leftInsetPx + Math.round((availableWidth - snappedWidth) / 2);
  const offsetY = Math.round((viewportHeight - snappedHeight) / 2);

  if (sampleCanvas.width !== cols || sampleCanvas.height !== rows) {
    sampleCanvas.width = cols;
    sampleCanvas.height = rows;
  }

  const sctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  if (!sctx) return null;

  sctx.save();
  sctx.clearRect(0, 0, cols, rows);
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = 'high';
  if (mirrorHorizontal) {
    sctx.translate(cols, 0);
    sctx.scale(-1, 1);
  }
  sctx.drawImage(source, 0, 0, cols, rows);
  sctx.restore();

  const imgData = sctx.getImageData(0, 0, cols, rows).data;
  const total = cols * rows;
  const luminance = new Float32Array(total);
  const edgeDetail = new Float32Array(total);
  const alphaMap = new Float32Array(total);
  const rgb = new Uint8ClampedArray(total * 3);

  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    const r = imgData[idx];
    const g = imgData[idx + 1];
    const b = imgData[idx + 2];
    const a = imgData[idx + 3] / 255;

    rgb[i * 3] = r;
    rgb[i * 3 + 1] = g;
    rgb[i * 3 + 2] = b;
    alphaMap[i] = a;

    const rawLuma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    luminance[i] = rawLuma * a;
  }

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      const center = luminance[i];
      let sum = 0;
      let count = 0;

      if (col > 0) {
        sum += luminance[i - 1];
        count++;
      }
      if (col < cols - 1) {
        sum += luminance[i + 1];
        count++;
      }
      if (row > 0) {
        sum += luminance[i - cols];
        count++;
      }
      if (row < rows - 1) {
        sum += luminance[i + cols];
        count++;
      }

      const avg = count > 0 ? sum / count : center;
      edgeDetail[i] = center - avg;
    }
  }

  return {
    cols,
    rows,
    cellSize,
    offsetX,
    offsetY,
    drawWidth: snappedWidth,
    drawHeight: snappedHeight,
    luminance,
    edgeDetail,
    alphaMap,
    rgb,
  };
}

/**
 * Updates an offscreen tinted portrait underlay canvas so soft photographic detail
 * sits harmoniously beneath the ASCII/Halftone/Binary glyphs.
 */
export function buildUnderlayCanvas(params: {
  source: HTMLImageElement | HTMLVideoElement;
  underlayCanvas: HTMLCanvasElement;
  tint: ColorTintId;
  mirrorHorizontal: boolean;
  contrast: number;
  brightness: number;
  gamma: number;
}): void {
  const {
    source,
    underlayCanvas,
    tint,
    mirrorHorizontal,
    contrast,
    brightness,
    gamma,
  } = params;

  const srcW =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcH =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (!srcW || !srcH) return;

  const maxSide = 420;
  const aspect = srcW / srcH;
  const w = aspect >= 1 ? maxSide : Math.max(64, Math.round(maxSide * aspect));
  const h = aspect >= 1 ? Math.max(64, Math.round(maxSide / aspect)) : maxSide;

  if (underlayCanvas.width !== w || underlayCanvas.height !== h) {
    underlayCanvas.width = w;
    underlayCanvas.height = h;
  }

  const uctx = underlayCanvas.getContext('2d', { willReadFrequently: true });
  if (!uctx) return;

  uctx.save();
  uctx.clearRect(0, 0, w, h);
  if (mirrorHorizontal) {
    uctx.translate(w, 0);
    uctx.scale(-1, 1);
  }
  uctx.drawImage(source, 0, 0, w, h);
  uctx.restore();

  const img = uctx.getImageData(0, 0, w, h);
  const data = img.data;
  const tintOption = COLOR_TINTS[tint];
  const [tr, tg, tb] = tintOption.primaryRgb;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 4) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    if (tint === 'natural') {
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const tuned = tuneLuminance(lum, contrast, brightness, gamma);
      const ratio = lum > 0.01 ? tuned / lum : 1;
      data[i] = Math.min(255, Math.round(r * ratio));
      data[i + 1] = Math.min(255, Math.round(g * ratio));
      data[i + 2] = Math.min(255, Math.round(b * ratio));
    } else {
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const tuned = tuneLuminance(lum, contrast, brightness, gamma);
      data[i] = Math.round((tr / 255) * tuned * 255);
      data[i + 1] = Math.round((tg / 255) * tuned * 255);
      data[i + 2] = Math.round((tb / 255) * tuned * 255);
    }
  }

  uctx.putImageData(img, 0, 0);
}

/**
 * Applies contrast, brightness, and gamma curve to raw pixel luminance [0..1].
 */
export function tuneLuminance(
  raw: number,
  contrast: number,
  brightness: number,
  gamma: number
): number {
  let l = Math.max(0, Math.min(1, raw));
  l = Math.pow(l, 1 / Math.max(0.2, gamma));
  l = (l - 0.5) * contrast + 0.5 + brightness;
  return Math.max(0, Math.min(1, l));
}

function mixChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function hashFloat(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Draws delicate golden sunflower phyllotaxis motes and gently drifting petals
 * around the portrait without obscuring facial clarity.
 */
function drawSunflowerEffect(params: {
  ctx: CanvasRenderingContext2D;
  centerX: number;
  centerY: number;
  drawWidth: number;
  drawHeight: number;
  timeSec: number;
  revealProgress: number;
  reducedMotion: boolean;
}): void {
  const {
    ctx,
    centerX,
    centerY,
    drawWidth,
    drawHeight,
    timeSec,
    revealProgress,
    reducedMotion,
  } = params;

  if (reducedMotion) return;

  const baseRadius = Math.max(drawWidth, drawHeight) * 0.54;
  const bloomScale = Math.min(1, Math.pow(revealProgress, 0.7));
  const petalBurstAlpha =
    revealProgress < 1
      ? Math.sin(Math.min(1, revealProgress) * Math.PI) * 0.25 + 0.22
      : 0.22;

  ctx.save();

  // 1. Subtle sunflower phyllotaxis (Fibonacci spiral) golden light motes framing the portrait
  const moteCount = 58;
  for (let i = 10; i < moteCount; i++) {
    const t = i / moteCount;
    const angle = i * GOLDEN_ANGLE + timeSec * 0.08;
    const radius =
      baseRadius * (0.48 + Math.sqrt(t) * 0.55) * (0.45 + 0.55 * bloomScale);
    const breath = 1 + Math.sin(timeSec * 1.1 + i * 0.7) * 0.035;
    const mx = centerX + Math.cos(angle) * radius * breath;
    const my = centerY + Math.sin(angle) * radius * breath * 0.92;

    const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(timeSec * 1.9 + i * 1.3));
    const moteAlpha = twinkle * (0.16 + petalBurstAlpha * 0.45);
    const size = 1.1 + (i % 3) * 0.65;

    ctx.fillStyle =
      i % 2 === 0
        ? `rgba(253, 224, 71, ${moteAlpha.toFixed(3)})`
        : `rgba(245, 158, 11, ${(moteAlpha * 0.85).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mx, my, size, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Delicate floating sunflower petals drifting gracefully in the dark aura
  const petalCount = 20;
  for (let p = 0; p < petalCount; p++) {
    const seed = hashFloat(p + 17);
    const seed2 = hashFloat(p * 3 + 41);
    const orbitAngle =
      (p / petalCount) * Math.PI * 2 +
      timeSec * (0.045 + seed * 0.03) +
      seed2 * 0.8;
    const radialDist =
      baseRadius * (0.64 + seed * 0.36) * (0.35 + 0.65 * bloomScale);
    const driftY = Math.sin(timeSec * 0.7 + p * 1.9) * 14;
    const driftX = Math.cos(timeSec * 0.55 + p * 2.3) * 10;

    const px = centerX + Math.cos(orbitAngle) * radialDist + driftX;
    const py = centerY + Math.sin(orbitAngle) * radialDist * 0.95 + driftY;

    const petalLen = 9 + seed * 8;
    const petalWid = 3.2 + seed2 * 2.4;
    const rot = orbitAngle + Math.PI / 2 + Math.sin(timeSec * 0.9 + p) * 0.25;
    const alpha =
      (0.14 + 0.14 * Math.sin(timeSec * 1.3 + p * 1.1)) *
      Math.min(1, revealProgress * 1.4);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);

    const grad = ctx.createLinearGradient(-petalLen, 0, petalLen, 0);
    grad.addColorStop(0, `rgba(217, 119, 6, ${(alpha * 0.4).toFixed(3)})`);
    grad.addColorStop(0.5, `rgba(251, 191, 36, ${alpha.toFixed(3)})`);
    grad.addColorStop(1, `rgba(254, 240, 138, ${(alpha * 0.75).toFixed(3)})`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-petalLen, 0);
    ctx.quadraticCurveTo(0, -petalWid, petalLen, 0);
    ctx.quadraticCurveTo(0, petalWid, -petalLen, 0);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Renders one frame of the Living ASCII Portrait onto the target 2D canvas,
 * featuring falling raindrop reveal (with zero horizontal line), sunflower glow/petals,
 * unsharp facial detail, soft portrait clarity underlay, and cursor physics.
 */
export function renderPortraitFrame(params: {
  ctx: CanvasRenderingContext2D;
  grid: SampledGrid;
  underlayCanvas: HTMLCanvasElement | null;
  viewportWidth: number;
  viewportHeight: number;
  settings: PortraitSettings;
  timeSec: number;
  revealProgress: number;
  pointer: PointerState;
  reducedMotion: boolean;
}): void {
  const {
    ctx,
    grid,
    underlayCanvas,
    viewportWidth,
    viewportHeight,
    settings,
    timeSec,
    revealProgress,
    pointer,
    reducedMotion,
  } = params;

  const {
    cols,
    rows,
    cellSize,
    offsetX,
    offsetY,
    drawWidth,
    drawHeight,
    luminance,
    edgeDetail,
    alphaMap,
    rgb,
  } = grid;

  const tint = COLOR_TINTS[settings.tint];
  const [pr, pg, pb] = tint.primaryRgb;
  const [hr, hg, hb] = tint.highlightRgb;

  // Matte deep black background
  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, viewportWidth, viewportHeight);

  const isRevealing = revealProgress < 0.999;

  // Sunflower effect aura & drifting petals behind/around portrait
  drawSunflowerEffect({
    ctx,
    centerX: offsetX + drawWidth * 0.5,
    centerY: offsetY + drawHeight * 0.47,
    drawWidth,
    drawHeight,
    timeSec,
    revealProgress,
    reducedMotion,
  });

  // Soft portrait clarity underlay fades in smoothly without any horizontal clip line
  if (underlayCanvas && settings.clarity > 0.01) {
    const underlayRevealAlpha = isRevealing
      ? Math.pow(Math.max(0, Math.min(1, (revealProgress - 0.14) / 0.84)), 1.35)
      : 1;

    if (underlayRevealAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = settings.clarity * underlayRevealAlpha;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(underlayCanvas, offsetX, offsetY, drawWidth, drawHeight);
      ctx.restore();
    }
  }

  // Precompute staggered raindrop column heads so portrait reveals via falling raindrops
  const colDropRow = new Float32Array(cols);
  const rainZoneRows = 11;
  if (isRevealing) {
    for (let col = 0; col < cols; col++) {
      const h1 = hashFloat(col * 1.37 + 5.1);
      const h2 = hashFloat(col * 2.91 + 19.3);
      const colDelay = h1 * 0.28;
      const colSpeed = 1.0 + h2 * 0.35;
      const colProg = Math.max(
        0,
        Math.min(1, ((revealProgress - colDelay) / (1 - 0.28)) * colSpeed)
      );
      colDropRow[col] = colProg * (rows + rainZoneRows);
    }
  }

  const isTextMode = settings.mode === 'ascii' || settings.mode === 'binary';
  if (isTextMode) {
    const fontSize = Math.max(5, Math.round(cellSize * 1.08));
    ctx.font = `500 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
  }

  const physicsRadius = Math.max(115, cellSize * 18);
  const maxRepel = Math.min(15, cellSize * 1.9);
  const pointerActive = pointer.strength > 0.005;
  const isNatural = settings.tint === 'natural';

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const idx = row * cols + col;
      const cellAlpha = alphaMap[idx];

      let revealSettle = 1;
      let rainSplash = 0;

      if (isRevealing) {
        const dropRow = colDropRow[col];
        const delta = dropRow - row;
        if (delta <= 0) {
          continue;
        }
        if (delta < rainZoneRows) {
          const rawT = delta / rainZoneRows;
          revealSettle = 1 - Math.pow(1 - rawT, 3);
          rainSplash = Math.sin(rawT * Math.PI);
        }
      }

      const rawLum = luminance[idx];
      const sharpenedRaw = Math.max(0, Math.min(1, rawLum + edgeDetail[idx] * 0.72));

      let lum = tuneLuminance(
        sharpenedRaw,
        settings.contrast,
        settings.brightness,
        settings.gamma
      );

      if (cellAlpha > 0.3 && lum < 0.09) {
        lum = 0.09 * cellAlpha;
      }

      let cx = offsetX + (col + 0.5) * cellSize;
      let cy = offsetY + (row + 0.5) * cellSize;

      // Raindrop landing splash & vertical settle motion
      if (revealSettle < 1) {
        const inv = 1 - revealSettle;
        const splashDir = ((col + row) & 1) === 0 ? 1 : -1;
        cx += splashDir * inv * (cellSize * 0.9);
        cy -= inv * (cellSize * 2.8);
      }

      // Gentle living breathing & organic wave
      if (!reducedMotion) {
        const waveA = Math.sin(timeSec * 1.15 + col * 0.075 + row * 0.045);
        const waveB = Math.cos(timeSec * 0.75 - row * 0.065 + col * 0.035);
        const combinedWave = waveA * 0.55 + waveB * 0.45;
        if (lum > 0.03) {
          lum = Math.max(0, Math.min(1, lum + combinedWave * 0.035));
          cx += waveB * 0.5;
          cy += waveA * 0.65;
        }
      }

      // Interactive cursor physics: magnetic repel + ripple + local brightness/density shift
      let localScaleBoost = 0;
      if (pointerActive) {
        const dx = cx - pointer.x;
        const dy = cy - pointer.y;
        const distSq = dx * dx + dy * dy;

        if (distSq < physicsRadius * physicsRadius && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const norm = 1 - dist / physicsRadius;
          const falloff = norm * norm * pointer.strength;

          const invDist = 1 / dist;
          const ripple = reducedMotion
            ? 0
            : Math.sin(dist * 0.085 - timeSec * 6.5) * 2.8 * falloff;
          const push = maxRepel * falloff + ripple;

          cx += dx * invDist * push;
          cy += dy * invDist * push;

          lum = Math.min(1, lum + 0.22 * falloff);
          localScaleBoost = falloff;
        }
      }

      if (rainSplash > 0 && cellAlpha > 0.08) {
        lum = Math.min(1, lum + rainSplash * 0.3);
      }

      if (lum < 0.032 && rainSplash < 0.25 && localScaleBoost < 0.15) {
        continue;
      }

      let r: number;
      let g: number;
      let b: number;

      if (isNatural && cellAlpha > 0.05) {
        const sr = rgb[idx * 3];
        const sg = rgb[idx * 3 + 1];
        const sb = rgb[idx * 3 + 2];
        const boost = 1 + rainSplash * 0.3 + localScaleBoost * 0.25;
        r = Math.min(255, Math.round(sr * boost));
        g = Math.min(255, Math.round(sg * boost));
        b = Math.min(255, Math.round(sb * boost));
      } else {
        const hiMix = lum > 0.7 ? (lum - 0.7) / 0.3 : 0;
        r = mixChannel(pr, hr, hiMix);
        g = mixChannel(pg, hg, hiMix);
        b = mixChannel(pb, hb, hiMix);
      }

      const baseAlpha = Math.min(
        1,
        Math.max(0.08, Math.pow(lum, 0.78) * 0.96 + rainSplash * 0.3)
      );
      const alpha = baseAlpha * Math.min(1, 0.15 + revealSettle * 0.85);
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;

      if (settings.mode === 'ascii') {
        const pattern = getActiveTextPattern(settings.customText, row);
        const streamOffset = reducedMotion ? 0 : Math.floor(timeSec * 4.5);
        const char =
          pattern[(col + row * 3 + streamOffset) % pattern.length];
        if (char !== ' ') {
          ctx.fillText(char, cx, cy);
        }
      } else if (settings.mode === 'binary') {
        const pattern = getActiveNumberPattern(settings.customNumbers, row);
        const streamOffset = reducedMotion ? 0 : Math.floor(timeSec * 4.5);
        const digit =
          pattern[(col + row * 2 + streamOffset) % pattern.length];
        if (digit !== ' ') {
          ctx.fillText(digit, cx, cy);
        }
      } else if (settings.mode === 'halftone') {
        const maxRadius = cellSize * 0.5;
        const radius = Math.max(
          0.45,
          Math.pow(lum, 0.88) * maxRadius * (1 + localScaleBoost * 0.25) * revealSettle
        );
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (settings.mode === 'relief3d') {
        const boxSize = Math.max(2, cellSize * 0.82);
        const half = boxSize * 0.5;
        const height =
          (0.28 + Math.pow(lum, 1.15) * 1.65) *
          cellSize *
          (1 + localScaleBoost * 0.85) *
          revealSettle;

        const tiltX = pointerActive
          ? ((pointer.x - cx) / physicsRadius) * 0.14 * pointer.strength
          : 0;
        const tiltY = pointerActive
          ? ((pointer.y - cy) / physicsRadius) * 0.14 * pointer.strength
          : 0;
        const ex = -height * Math.max(0.25, Math.min(0.65, 0.45 - tiltX));
        const ey = -height * Math.max(0.35, Math.min(0.8, 0.62 - tiltY));

        const bx0 = cx - half;
        const bx1 = cx + half;
        const by0 = cy - half;
        const by1 = cy + half;

        const tx0 = bx0 + ex;
        const tx1 = bx1 + ex;
        const ty0 = by0 + ey;
        const ty1 = by1 + ey;

        // Right extrusion wall (mid-tone shading)
        const rr = Math.round(r * 0.56);
        const rg = Math.round(g * 0.56);
        const rb = Math.round(b * 0.56);
        ctx.fillStyle = `rgba(${rr}, ${rg}, ${rb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(tx1, ty0);
        ctx.lineTo(bx1, by0);
        ctx.lineTo(bx1, by1);
        ctx.lineTo(tx1, ty1);
        ctx.closePath();
        ctx.fill();

        // Bottom extrusion wall (deep sculptural shadow)
        const br = Math.round(r * 0.32);
        const bg = Math.round(g * 0.32);
        const bb = Math.round(b * 0.32);
        ctx.fillStyle = `rgba(${br}, ${bg}, ${bb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(tx0, ty1);
        ctx.lineTo(tx1, ty1);
        ctx.lineTo(bx1, by1);
        ctx.lineTo(bx0, by1);
        ctx.closePath();
        ctx.fill();

        // Top raised face
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.fillRect(tx0, ty0, boxSize, boxSize);

        // Subtle top-left specular bevel on raised relief peaks
        if (lum > 0.35 && boxSize >= 3.5) {
          ctx.fillStyle = `rgba(${hr}, ${hg}, ${hb}, ${(alpha * 0.42).toFixed(3)})`;
          ctx.fillRect(tx0, ty0, boxSize, 1);
          ctx.fillRect(tx0, ty0, 1, boxSize);
        }
      } else {
        const maxSize = cellSize * 0.9;
        const size = Math.max(
          1,
          (0.25 + lum * 0.75) * maxSize * (1 + localScaleBoost * 0.18) * revealSettle
        );
        ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
      }
    }
  }

  // Falling raindrops from top revealing the portrait (NO horizontal line)
  if (isRevealing && !reducedMotion) {
    ctx.save();
    const dropStep = Math.max(2, Math.round(12 / cellSize));

    for (let col = 0; col < cols; col += dropStep) {
      const h1 = hashFloat(col * 3.17 + 7.4);
      const h2 = hashFloat(col * 5.23 + 11.9);
      const headRow = colDropRow[col];

      if (headRow <= 0 || headRow >= rows + rainZoneRows * 0.85) {
        continue;
      }

      const x = offsetX + (col + 0.5) * cellSize;
      const yHead = Math.min(offsetY + drawHeight + 18, offsetY + headRow * cellSize);
      const streakLen = 42 + h1 * 64;
      const yTail = Math.max(0, yHead - streakLen);

      const isGoldenDrop = h2 > 0.62;
      const dr = isGoldenDrop ? 253 : hr;
      const dg = isGoldenDrop ? 224 : hg;
      const db = isGoldenDrop ? 71 : hb;

      const grad = ctx.createLinearGradient(x, yTail, x, yHead);
      grad.addColorStop(0, `rgba(${dr}, ${dg}, ${db}, 0)`);
      grad.addColorStop(0.65, `rgba(${dr}, ${dg}, ${db}, 0.28)`);
      grad.addColorStop(1, `rgba(${dr}, ${dg}, ${db}, 0.88)`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.2 + h1 * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, yTail);
      ctx.lineTo(x, yHead);
      ctx.stroke();

      // Luminous droplet tip
      ctx.fillStyle = `rgba(${dr}, ${dg}, ${db}, 0.92)`;
      ctx.beginPath();
      ctx.arc(x, yHead, 1.4 + h1 * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Extra ambient sky raindrops falling from the very top edge
    const ambientCount = 26;
    for (let a = 0; a < ambientCount; a++) {
      const sx = offsetX + hashFloat(a * 9.7 + 2.3) * drawWidth;
      const speed = 0.9 + hashFloat(a * 4.1) * 0.75;
      const phase = (revealProgress * speed + hashFloat(a * 6.3)) % 1;
      const ayHead = phase * (offsetY + drawHeight);
      const aLen = 36 + hashFloat(a * 2.9) * 44;
      const ayTail = Math.max(0, ayHead - aLen);
      const fadeOut = 1 - Math.max(0, (revealProgress - 0.7) / 0.3);

      const grad = ctx.createLinearGradient(sx, ayTail, sx, ayHead);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(1, `rgba(253, 230, 138, ${(0.38 * fadeOut).toFixed(3)})`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, ayTail);
      ctx.lineTo(sx, ayHead);
      ctx.stroke();
    }

    ctx.restore();
  }
}

/**
 * Generates clean plain-text ASCII / Binary / Block output matching current settings.
 */
export function extractPortraitText(
  grid: SampledGrid,
  settings: PortraitSettings
): string {
  const { cols, rows, luminance, edgeDetail } = grid;
  const lines: string[] = [];

  for (let row = 0; row < rows; row++) {
    let line = '';
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      const sharpenedRaw = Math.max(0, Math.min(1, luminance[i] + edgeDetail[i] * 0.72));
      const lum = tuneLuminance(
        sharpenedRaw,
        settings.contrast,
        settings.brightness,
        settings.gamma
      );

      if (settings.mode === 'binary') {
        if (lum < 0.05) {
          line += ' ';
        } else {
          const pattern = getActiveNumberPattern(settings.customNumbers, row);
          line += pattern[(col + row * 2) % pattern.length];
        }
      } else if (settings.mode === 'blocks') {
        const idx = Math.min(
          BLOCK_RAMP.length - 1,
          Math.max(0, Math.floor(lum * (BLOCK_RAMP.length - 1)))
        );
        line += BLOCK_RAMP[idx];
      } else {
        if (lum < 0.04) {
          line += ' ';
        } else {
          const pattern = getActiveTextPattern(settings.customText, row);
          line += pattern[(col + row * 3) % pattern.length];
        }
      }
    }
    lines.push(line);
  }

  return lines.join('\n');
}

/**
 * Renders a crisp high-resolution snapshot centered on a clean #050505 canvas for PNG export.
 */
export function renderHighResSnapshot(params: {
  source: HTMLImageElement | HTMLVideoElement;
  settings: PortraitSettings;
  mirrorHorizontal: boolean;
  timeSec: number;
}): HTMLCanvasElement | null {
  const { source, settings, mirrorHorizontal, timeSec } = params;
  const srcW =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcH =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;

  if (!srcW || !srcH) return null;

  const aspect = srcW / srcH;
  const maxDim = 2000;
  const exportWidth = aspect >= 1 ? maxDim : Math.round(maxDim * aspect);
  const exportHeight = aspect >= 1 ? Math.round(maxDim / aspect) : maxDim;

  const sampleCanvas = document.createElement('canvas');
  const underlayCanvas = document.createElement('canvas');
  const scaleFactor = Math.max(1.3, exportWidth / 900);
  const scaledCell = Math.max(6, Math.round(settings.cellSize * scaleFactor));

  const grid = sampleSourceGrid(
    source,
    sampleCanvas,
    exportWidth,
    exportHeight,
    scaledCell,
    mirrorHorizontal,
    0
  );

  if (!grid) return null;

  buildUnderlayCanvas({
    source,
    underlayCanvas,
    tint: settings.tint,
    mirrorHorizontal,
    contrast: settings.contrast,
    brightness: settings.brightness,
    gamma: settings.gamma,
  });

  const outCanvas = document.createElement('canvas');
  outCanvas.width = exportWidth;
  outCanvas.height = exportHeight;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return null;

  renderPortraitFrame({
    ctx,
    grid,
    underlayCanvas,
    viewportWidth: exportWidth,
    viewportHeight: exportHeight,
    settings: { ...settings, cellSize: scaledCell },
    timeSec,
    revealProgress: 1,
    pointer: {
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      active: false,
      strength: 0,
      speed: 0,
    },
    reducedMotion: true,
  });

  return outCanvas;
}
