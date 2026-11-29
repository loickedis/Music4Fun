import { inflateZlib } from "./inflate";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export type Rgb = [number, number, number];

type DecodedPng = {
  width: number;
  height: number;
  bpp: number;
  lines: Uint8Array[];
};

function readUint32(bytes: Uint8Array, p: number): number {
  return ((bytes[p] << 24) | (bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3]) >>> 0;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

function decodePng(bytes: Uint8Array): DecodedPng | null {
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return null;
  }
  let p = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat: Uint8Array[] = [];

  while (p + 8 <= bytes.length) {
    const length = readUint32(bytes, p);
    const type = String.fromCharCode(bytes[p + 4], bytes[p + 5], bytes[p + 6], bytes[p + 7]);
    const dataStart = p + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.length) return null;

    if (type === "IHDR") {
      width = readUint32(bytes, dataStart);
      height = readUint32(bytes, dataStart + 4);
      bitDepth = bytes[dataStart + 8];
      colorType = bytes[dataStart + 9];
      interlace = bytes[dataStart + 12];
    } else if (type === "IDAT") {
      idat.push(bytes.subarray(dataStart, dataEnd));
    } else if (type === "IEND") {
      break;
    }
    p = dataEnd + 4;
  }

  if (bitDepth !== 8 || interlace !== 0 || width === 0 || height === 0) return null;
  if (colorType !== 6 && colorType !== 2 && colorType !== 0) return null;
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 1;

  const total = idat.reduce((acc, chunk) => acc + chunk.length, 0);
  const compressed = new Uint8Array(total);
  let offset = 0;
  for (const chunk of idat) {
    compressed.set(chunk, offset);
    offset += chunk.length;
  }

  let raw: Uint8Array;
  try {
    raw = inflateZlib(compressed);
  } catch {
    return null;
  }

  const stride = width * bpp;
  if (raw.length < height * (stride + 1)) return null;

  const lines: Uint8Array[] = [];
  let src = 0;
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[src++];
    const line = raw.subarray(src, src + stride);
    src += stride;
    const out = new Uint8Array(stride);
    for (let x = 0; x < stride; x++) {
      const left = x >= bpp ? out[x - bpp] : 0;
      const up = prev[x];
      const upLeft = x >= bpp ? prev[x - bpp] : 0;
      let value = line[x];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += (left + up) >> 1;
      else if (filter === 4) value += paeth(left, up, upLeft);
      out[x] = value & 0xff;
    }
    lines.push(out);
    prev = out;
  }

  return { width, height, bpp, lines };
}

function pixelAt(img: DecodedPng, x: number, y: number): Rgb {
  const line = img.lines[y];
  const o = x * img.bpp;
  if (img.bpp === 1) {
    const v = line[o];
    return [v, v, v];
  }
  return [line[o], line[o + 1], line[o + 2]];
}

export function decodePngCenterPixel(bytes: Uint8Array): Rgb | null {
  const img = decodePng(bytes);
  if (!img) return null;
  return pixelAt(img, Math.floor(img.width / 2), Math.floor(img.height / 2));
}

export function decodePngMostSaturatedPixel(bytes: Uint8Array): Rgb | null {
  const img = decodePng(bytes);
  if (!img) return null;
  let best: Rgb | null = null;
  let bestScore = -1;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const [r, g, b] = pixelAt(img, x, y);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const score = (max - min) * 3 + max;
      if (score > bestScore) {
        bestScore = score;
        best = [r, g, b];
      }
    }
  }
  return best;
}
