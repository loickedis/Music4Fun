export type ByteReader = {
  read(offset: number, length: number): Promise<Uint8Array>;
};

export type EmbeddedArt = { bytes: Uint8Array; ext: "jpg" | "png" };

const MAX_TAG_BYTES = 3_000_000;
const MIN_ART_BYTES = 100;

function latin1(bytes: Uint8Array, start: number, length: number): string {
  let s = "";
  for (let i = 0; i < length; i++) {
    s += String.fromCharCode(bytes[start + i]);
  }
  return s;
}

function uint32(b: Uint8Array, p: number): number {
  return ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0;
}

function syncsafe(b: Uint8Array, p: number): number {
  return (((b[p] & 0x7f) << 21) | ((b[p + 1] & 0x7f) << 14) | ((b[p + 2] & 0x7f) << 7) | (b[p + 3] & 0x7f)) >>> 0;
}

function sniffImage(bytes: Uint8Array): "jpg" | "png" | null {
  if (bytes.length < 4) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  return null;
}

export function sniffContainer(head: Uint8Array): "id3" | "mp4" | "flac" | null {
  if (head.length < 8) return null;
  if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) return "id3";
  if (latin1(head, 0, 4) === "fLaC") return "flac";
  if (latin1(head, 4, 4) === "ftyp") return "mp4";
  return null;
}

export async function readId3From(reader: ByteReader): Promise<EmbeddedArt | null> {
  const header = await reader.read(0, 10);
  if (header.length < 10) return null;
  const major = header[3];
  if (major < 2 || major > 4) return null;
  const size = syncsafe(header, 6);
  if (size < 10 || size > MAX_TAG_BYTES) return null;
  const tag = await reader.read(10, size);
  return findApic(tag, major);
}

export function findApic(tag: Uint8Array, major: number): EmbeddedArt | null {
  let p = 0;
  while (p + 10 <= tag.length) {
    if (tag[p] === 0x00) break;
    let id: string;
    let frameSize: number;
    let headerLen: number;
    if (major === 2) {
      id = latin1(tag, p, 3);
      frameSize = (tag[p + 3] << 16) | (tag[p + 4] << 8) | tag[p + 5];
      headerLen = 6;
    } else {
      id = latin1(tag, p, 4);
      const raw = uint32(tag, p + 4);
      frameSize = major === 4 ? syncsafe(tag, p + 4) : raw;
      if (major === 4 && (frameSize < 2 || p + 10 + frameSize > tag.length) && p + 10 + raw <= tag.length) {
        frameSize = raw;
      }
      headerLen = 10;
    }
    if (!/^[A-Z0-9]{3,4}$/.test(id) || frameSize <= 0 || p + headerLen + frameSize > tag.length) break;
    if (id === "APIC" || id === "PIC") {
      return parseApic(tag.subarray(p + headerLen, p + headerLen + frameSize), major);
    }
    p += headerLen + frameSize;
  }
  return null;
}

function parseApic(frame: Uint8Array, major: number): EmbeddedArt | null {
  let p = 0;
  if (frame.length < 4) return null;
  const encoding = frame[p++];
  let mime: string;
  if (major === 2) {
    mime = latin1(frame, p, 3).toUpperCase();
    p += 3;
  } else {
    const start = p;
    while (p < frame.length && frame[p] !== 0x00) p++;
    mime = latin1(frame, start, p - start);
    p++;
  }
  p++;
  if (encoding === 1 || encoding === 2) {
    while (p + 1 < frame.length && !(frame[p] === 0x00 && frame[p + 1] === 0x00)) p += 2;
    p += 2;
  } else {
    while (p < frame.length && frame[p] !== 0x00) p++;
    p++;
  }
  if (p >= frame.length) return null;
  const data = frame.subarray(p);
  const ext = sniffImage(data);
  if (ext) return { bytes: new Uint8Array(data), ext };
  const mimeLower = mime.toLowerCase();
  if (mimeLower.includes("png")) return { bytes: new Uint8Array(data), ext: "png" };
  if (mimeLower.includes("jpeg") || mimeLower.includes("jpg") || mimeLower === "jpg") return { bytes: new Uint8Array(data), ext: "jpg" };
  return null;
}

export async function findAtomRange(reader: ByteReader, start: number, end: number, type: string): Promise<[number, number] | null> {
  let off = start;
  while (off + 8 <= end) {
    const header = await reader.read(off, 8);
    if (header.length < 8) return null;
    const size = uint32(header, 0);
    const name = latin1(header, 4, 4);
    if (size === 1 || size < 8) return null;
    if (name === type) return [off + 8, Math.min(off + size, end)];
    off += size;
  }
  return null;
}

export async function readMp4CoverFrom(reader: ByteReader, fileSize: number): Promise<EmbeddedArt | null> {
  const moov = await findAtomRange(reader, 0, fileSize, "moov");
  if (!moov) return null;
  const udta = await findAtomRange(reader, moov[0], moov[1], "udta");
  if (!udta) return null;
  const meta = await findAtomRange(reader, udta[0], udta[1], "meta");
  if (!meta) return null;
  const ilst = await findAtomRange(reader, meta[0] + 4, meta[1], "ilst");
  if (!ilst) return null;
  const covr = await findAtomRange(reader, ilst[0], ilst[1], "covr");
  if (!covr) return null;
  const data = await findAtomRange(reader, covr[0], covr[1], "data");
  if (!data) return null;
  const payloadLength = data[1] - data[0] - 8;
  if (payloadLength <= MIN_ART_BYTES) return null;
  const payload = await reader.read(data[0], payloadLength);
  if (payload.length < 12) return null;
  const body = payload.subarray(8);
  const ext = sniffImage(body);
  if (ext) return { bytes: new Uint8Array(body), ext };
  if (payload[3] === 14) return { bytes: new Uint8Array(body), ext: "png" };
  if (payload[3] === 13) return { bytes: new Uint8Array(body), ext: "jpg" };
  return null;
}

export function parseFlacPicture(block: Uint8Array): EmbeddedArt | null {
  let p = 4;
  if (block.length < 36) return null;
  const mimeLength = uint32(block, p);
  p += 4;
  if (mimeLength > 100 || p + mimeLength > block.length) return null;
  const mime = latin1(block, p, mimeLength);
  p += mimeLength;
  if (p + 4 > block.length) return null;
  const descLength = uint32(block, p);
  p += 4 + descLength + 16;
  if (p + 4 > block.length) return null;
  const dataLength = uint32(block, p);
  p += 4;
  if (dataLength <= MIN_ART_BYTES || p + dataLength > block.length) return null;
  const data = block.subarray(p, p + dataLength);
  const ext = sniffImage(data);
  if (ext) return { bytes: new Uint8Array(data), ext };
  if (mime.toLowerCase().includes("png")) return { bytes: new Uint8Array(data), ext: "png" };
  return { bytes: new Uint8Array(data), ext: "jpg" };
}

export async function readFlacPictureFrom(reader: ByteReader): Promise<EmbeddedArt | null> {
  const magic = await reader.read(0, 4);
  if (magic.length < 4 || latin1(magic, 0, 4) !== "fLaC") return null;
  let off = 4;
  for (let i = 0; i < 128; i++) {
    const header = await reader.read(off, 4);
    if (header.length < 4) return null;
    const isLast = (header[0] & 0x80) !== 0;
    const blockType = header[0] & 0x7f;
    const length = (header[1] << 16) | (header[2] << 8) | header[3];
    if (blockType === 6 && length > 64 && length <= MAX_TAG_BYTES) {
      const block = await reader.read(off + 4, length);
      return parseFlacPicture(block);
    }
    off += 4 + length;
    if (isLast) break;
  }
  return null;
}
