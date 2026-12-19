// ISO/IEC 15417 Code-128 (Set B) real encoder & pure-JS scanline decoder
// Works 100% offline in all browsers and Android WebViews without native BarcodeDetector.

// Official Code-128 module width patterns (indices 0..106)
// Each string has 6 digits (bar, space, bar, space, bar, space) summing to 11,
// except STOP (106) which has 7 digits summing to 13.
const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312',
  '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222',
  '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131',
  '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321',
  '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121',
  '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321',
  '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224',
  '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114',
  '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112',
  '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113',
  '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412',
  '211214', '211232', '2331112',
];

const START_A = 103;
const START_B = 104;
const START_C = 105;
const STOP = 106;

const PATTERN_TO_VALUE = new Map<string, number>();
CODE128_PATTERNS.forEach((pat, idx) => {
  PATTERN_TO_VALUE.set(pat, idx);
});

export interface EncodedCode128 {
  text: string;
  values: number[];
  checksum: number;
  /** Binary module string: '1' = black bar, '0' = white space (includes quiet zones) */
  modules: string;
  /** SVG bar segments (x, width in module units) */
  bars: Array<{ x: number; w: number }>;
  totalModules: number;
  quietZone: number;
}

/**
 * Sanitizes text to printable ASCII (32..126) valid for Code-128B.
 */
export function sanitizeCode128B(input: string): string {
  const cleaned = (input || '')
    .trim()
    .replace(/[^\x20-\x7e]/g, '');
  return cleaned || 'TAF';
}

/**
 * Encodes an ASCII string into a real ISO/IEC 15417 Code-128B barcode
 * with Start-B, weighted Mod-103 checksum, Stop, and quiet zones.
 */
export function encodeCode128B(input: string, quietZone = 10): EncodedCode128 {
  const text = sanitizeCode128B(input);
  const values: number[] = [START_B];
  let weightedSum = START_B;

  for (let i = 0; i < text.length; i++) {
    const val = text.charCodeAt(i) - 32;
    values.push(val);
    weightedSum += val * (i + 1);
  }

  const checksum = weightedSum % 103;
  values.push(checksum);
  values.push(STOP);

  const qz = Math.max(0, Math.floor(quietZone));
  let modules = '0'.repeat(qz);
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = qz;

  for (const val of values) {
    const pat = CODE128_PATTERNS[val];
    for (let i = 0; i < pat.length; i++) {
      const width = Number(pat[i]);
      const isBar = i % 2 === 0;
      modules += (isBar ? '1' : '0').repeat(width);
      if (isBar) {
        bars.push({ x: cursor, w: width });
      }
      cursor += width;
    }
  }

  modules += '0'.repeat(qz);
  cursor += qz;

  return {
    text,
    values,
    checksum,
    modules,
    bars,
    totalModules: cursor,
    quietZone: qz,
  };
}

/**
 * Quantizes 6 consecutive bar/space run lengths (summing to 11 modules)
 * into a Code-128 pattern string using proportional rounding with strict fit check.
 */
function matchRunGroup6(runs: number[], offset: number): number | null {
  let sum = 0;
  for (let i = 0; i < 6; i++) sum += runs[offset + i];
  if (sum <= 0) return null;

  const unit = sum / 11;
  const scaled: number[] = [];
  let roundedSum = 0;
  let maxErr = 0;

  for (let i = 0; i < 6; i++) {
    const exact = runs[offset + i] / unit;
    const rounded = Math.round(exact);
    if (rounded < 1 || rounded > 4) return null;
    maxErr = Math.max(maxErr, Math.abs(exact - rounded));
    scaled.push(rounded);
    roundedSum += rounded;
  }

  if (roundedSum !== 11 || maxErr > 0.62) return null;
  const key = scaled.join('');
  const val = PATTERN_TO_VALUE.get(key);
  return val === undefined || val === STOP ? null : val;
}

function isStopGroup7(runs: number[], offset: number): boolean {
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += runs[offset + i];
  if (sum <= 0) return false;
  const unit = sum / 13;
  let key = '';
  for (let i = 0; i < 7; i++) {
    const exact = runs[offset + i] / unit;
    const rounded = Math.round(exact);
    if (rounded < 1 || rounded > 4 || Math.abs(exact - rounded) > 0.62) return false;
    key += String(rounded);
  }
  return key === CODE128_PATTERNS[STOP];
}

function decodeRunsDirection(runs: number[], firstIsBar: boolean): string | null {
  // Align so index startOffset is a bar
  const startBase = firstIsBar ? 0 : 1;
  for (let pos = startBase; pos + 13 <= runs.length; pos += 2) {
    const startVal = matchRunGroup6(runs, pos);
    if (startVal !== START_B && startVal !== START_A && startVal !== START_C) {
      continue;
    }

    const decodedValues: number[] = [startVal];
    let cur = pos + 6;
    let valid = false;

    while (cur + 6 <= runs.length) {
      if (cur + 7 <= runs.length && isStopGroup7(runs, cur)) {
        valid = true;
        break;
      }
      const nextVal = matchRunGroup6(runs, cur);
      if (nextVal === null) break;
      decodedValues.push(nextVal);
      cur += 6;
    }

    if (!valid || decodedValues.length < 3) continue;

    // Last value before STOP is Mod-103 checksum
    const checksumVal = decodedValues[decodedValues.length - 1];
    const dataValues = decodedValues.slice(0, -1);
    let weighted = dataValues[0];
    for (let i = 1; i < dataValues.length; i++) {
      weighted += dataValues[i] * i;
    }
    if (weighted % 103 !== checksumVal) continue;

    // Convert Code-128 symbols to text (supports Set A, Set B, and Set C)
    let mode: 'A' | 'B' | 'C' =
      startVal === START_A ? 'A' : startVal === START_C ? 'C' : 'B';
    let out = '';

    for (let i = 1; i < dataValues.length; i++) {
      const code = dataValues[i];
      if (mode === 'C') {
        if (code === 100) mode = 'B';
        else if (code === 101) mode = 'A';
        else if (code >= 0 && code <= 99) out += String(code).padStart(2, '0');
      } else if (mode === 'B') {
        if (code === 99) mode = 'C';
        else if (code === 101) mode = 'A';
        else if (code >= 0 && code <= 95) out += String.fromCharCode(code + 32);
      } else {
        if (code === 99) mode = 'C';
        else if (code === 100) mode = 'B';
        else if (code >= 0 && code <= 63) out += String.fromCharCode(code + 32);
        else if (code >= 64 && code <= 95) out += String.fromCharCode(code - 64);
      }
    }

    if (out.length > 0) return out;
  }
  return null;
}

/**
 * Decodes a single 1D grayscale scanline (0..255) for Code-128 (left-to-right & reversed).
 */
export function decodeCode128FromScanline(luma: ArrayLike<number>): string | null {
  const len = luma.length;
  if (len < 30) return null;

  let min = 255;
  let max = 0;
  for (let i = 0; i < len; i++) {
    const v = luma[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  // Low contrast line cannot contain a crisp barcode
  if (max - min < 35) return null;

  const threshold = (min + max) * 0.5;
  const runs: number[] = [];
  let curBar = luma[0] < threshold;
  const firstIsBar = curBar;
  let count = 1;

  for (let i = 1; i < len; i++) {
    const isBar = luma[i] < threshold;
    if (isBar === curBar) {
      count++;
    } else {
      runs.push(count);
      curBar = isBar;
      count = 1;
    }
  }
  runs.push(count);

  if (runs.length < 19) return null;

  const forward = decodeRunsDirection(runs, firstIsBar);
  if (forward) return forward;

  // Try upside-down / reversed scan
  const lastIsBar = (runs.length % 2 === 1) ? firstIsBar : !firstIsBar;
  const rev = runs.slice().reverse();
  return decodeRunsDirection(rev, lastIsBar);
}

/**
 * Scans multiple horizontal rows of an RGBA image buffer for a Code-128 barcode.
 * Works offline without native BarcodeDetector.
 */
export function decodeCode128FromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): string | null {
  if (width < 40 || height < 4) return null;
  const rowCount = Math.min(25, Math.max(9, Math.floor(height / 24)));
  const row = new Uint8Array(width);

  for (let r = 0; r < rowCount; r++) {
    const y = Math.floor(((r + 1) / (rowCount + 1)) * height);
    const base = y * width * 4;
    for (let x = 0; x < width; x++) {
      const i = base + x * 4;
      // Blend transparent pixels onto white background
      const alpha = rgba[i + 3] / 255;
      const rr = rgba[i] * alpha + 255 * (1 - alpha);
      const gg = rgba[i + 1] * alpha + 255 * (1 - alpha);
      const bb = rgba[i + 2] * alpha + 255 * (1 - alpha);
      row[x] = Math.round(0.299 * rr + 0.587 * gg + 0.114 * bb);
    }
    const decoded = decodeCode128FromScanline(row);
    if (decoded) return decoded;
  }
  return null;
}

/**
 * Extracts all likely Animal ID / UUID / Barcode candidates from any scanned QR/barcode string.
 * Supports plain ID ("TAF-GT-000001"), URL ("https://.../?animal=TAF-GT-000001"),
 * JSON payload ({"id":"TAF-GT-000001"}), and inventory barcodes ("BC-...").
 */
export function extractScanCandidates(raw: string): string[] {
  const trimmed = (raw || '').trim();
  if (!trimmed) return [];

  const candidates = new Set<string>();
  candidates.add(trimmed);

  // JSON payload support
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      for (const key of ['id', 'animalId', 'uuid', 'code', 'barcode']) {
        const val = parsed[key];
        if (typeof val === 'string' && val.trim()) {
          candidates.add(val.trim());
        }
      }
    } catch {
      // ignore invalid JSON
    }
  }

  // URL query param support (?animal=..., ?id=..., ?uuid=..., ?code=...)
  const paramRe = /[?&](?:animal|animalId|id|uuid|code|barcode)=([^&#]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = paramRe.exec(trimmed)) !== null) {
    try {
      candidates.add(decodeURIComponent(m[1]).trim());
    } catch {
      candidates.add(m[1].trim());
    }
  }

  // Embedded permanent animal ID pattern (TAF-XX-000001)
  const tafMatch = /TAF-[A-Z0-9]+-\d+/i.exec(trimmed);
  if (tafMatch) {
    candidates.add(tafMatch[0].toUpperCase());
  }

  return Array.from(candidates);
}
