export type ByteReader = {
  read(offset: number, length: number): Promise<Uint8Array>;
};

export type EmbeddedArt = { bytes: Uint8Array; ext: "jpg" | "png" };

export type TrackMeta = {
  title: string | null;
  artist: string | null;
  album: string | null;
  art: EmbeddedArt | null;
};

const MAX_TAG_BYTES = 3_000_000;
const MIN_ART_BYTES = 100;

function latin1(bytes: Uint8Array, start: number, length: number): string {
  let s = "";
  for (let i = 0; i < length; i++) {
    s += String.fromCharCode(bytes[start + i]);
  }
  return s;
}

function decodeUtf8(bytes: Uint8Array, start: number, end: number): string {
  let out = "";
  let i = start;
  while (i < end) {
    const c = bytes[i];
    if (c < 0x80) {
      out += String.fromCharCode(c);
      i += 1;
    } else if (c < 0xe0 && i + 1 < end) {
      out += String.fromCharCode(((c & 0x1f) << 6) | (bytes[i + 1] & 0x3f));
      i += 2;
    } else if (c < 0xf0 && i + 2 < end) {
      out += String.fromCharCode(((c & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f));
      i += 3;
    } else if (i + 3 < end) {
      const cp = ((c & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
      if (cp >= 0x10000) {
        out += String.fromCharCode(0xd800 + ((cp - 0x10000) >> 10), 0xdc00 + (cp & 0x3ff));
      } else {
        out += String.fromCharCode(cp);
      }
      i += 4;
    } else {
      i += 1;
    }
  }
  return out;
}

function decodeUtf16(bytes: Uint8Array, start: number, end: number, bigEndianDefault: boolean): string {
  let bigEndian = bigEndianDefault;
  let s = start;
  if (end - start >= 2) {
    if (bytes[start] === 0xff && bytes[start + 1] === 0xfe) {
      bigEndian = false;
      s = start + 2;
    } else if (bytes[start] === 0xfe && bytes[start + 1] === 0xff) {
      bigEndian = true;
      s = start + 2;
    }
  }
  let out = "";
  for (let i = s; i + 1 < end; i += 2) {
    const unit = bigEndian ? (bytes[i] << 8) | bytes[i + 1] : (bytes[i + 1] << 8) | bytes[i];
    out += String.fromCharCode(unit);
  }
  return out;
}

function decodeTextBytes(bytes: Uint8Array, start: number, end: number, encoding: number): string {
  if (encoding === 1) return decodeUtf16(bytes, start, end, false);
  if (encoding === 2) return decodeUtf16(bytes, start, end, true);
  if (encoding === 3) return decodeUtf8(bytes, start, end);
  return latin1(bytes, start, end - start);
}

function cleanTagText(value: string): string | null {
  const cleaned = value.replace(/\0+$/, "").trim();
  return cleaned.length > 0 ? cleaned : null;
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

export function memoryReader(bytes: Uint8Array): ByteReader {
  return {
    async read(offset, length) {
      if (offset >= bytes.length) return new Uint8Array(0);
      return bytes.subarray(offset, Math.min(offset + length, bytes.length));
    },
  };
}

const ID3_TEXT_FIELDS: Record<string, "title" | "artist" | "album"> = {
  TIT2: "title",
  TT2: "title",
  TPE1: "artist",
  TP1: "artist",
  TALB: "album",
  TAL: "album",
};

function parseTextFrame(frame: Uint8Array): string | null {
  if (frame.length < 2) return null;
  return cleanTagText(decodeTextBytes(frame, 1, frame.length, frame[0]));
}

function deunsync(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  let n = 0;
  for (let i = 0; i < data.length; i++) {
    out[n++] = data[i];
    if (data[i] === 0xff && i + 1 < data.length && data[i + 1] === 0x00) i++;
  }
  return out.subarray(0, n);
}

export function parseId3Tag(tag: Uint8Array, major: number): TrackMeta {
  const meta: TrackMeta = { title: null, artist: null, album: null, art: null };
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
    let frame = tag.subarray(p + headerLen, p + headerLen + frameSize);
    if (major === 4 && headerLen === 10) {
      const frameFlags = tag[p + 9];
      if ((frameFlags & 0x02) !== 0) frame = deunsync(frame);
      if ((frameFlags & 0x01) !== 0 && frame.length > 4) frame = frame.subarray(4);
    }
    if (id === "APIC" || id === "PIC") {
      if (!meta.art) meta.art = parseApic(frame, major);
    } else {
      const field = ID3_TEXT_FIELDS[id];
      if (field && !meta[field]) meta[field] = parseTextFrame(frame);
    }
    p += headerLen + frameSize;
  }
  return meta;
}

export async function readId3MetaFrom(reader: ByteReader): Promise<TrackMeta | null> {
  const header = await reader.read(0, 10);
  if (header.length < 10) return null;
  const major = header[3];
  if (major < 2 || major > 4) return null;
  const size = syncsafe(header, 6);
  if (size < 10 || size > MAX_TAG_BYTES) return null;
  let tag = await reader.read(10, size);
  if ((header[5] & 0x80) !== 0) tag = deunsync(tag);
  return parseId3Tag(tag, major);
}

export async function readId3From(reader: ByteReader): Promise<EmbeddedArt | null> {
  const meta = await readId3MetaFrom(reader);
  return meta?.art ?? null;
}

export function findApic(tag: Uint8Array, major: number): EmbeddedArt | null {
  return parseId3Tag(tag, major).art;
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

async function findIlstRange(reader: ByteReader, fileSize: number): Promise<[number, number] | null> {
  const moov = await findAtomRange(reader, 0, fileSize, "moov");
  if (!moov) return null;
  const udta = await findAtomRange(reader, moov[0], moov[1], "udta");
  if (!udta) return null;
  const meta = await findAtomRange(reader, udta[0], udta[1], "meta");
  if (!meta) return null;
  return await findAtomRange(reader, meta[0] + 4, meta[1], "ilst");
}

const MP4_TEXT_FIELDS: Record<string, "title" | "artist" | "album"> = {
  "\u00a9nam": "title",
  "\u00a9ART": "artist",
  "\u00a9alb": "album",
};

async function readMp4TextData(reader: ByteReader, start: number, end: number): Promise<string | null> {
  const data = await findAtomRange(reader, start, end, "data");
  if (!data) return null;
  const payloadLength = data[1] - data[0] - 8;
  if (payloadLength <= 0) return null;
  const payload = await reader.read(data[0] + 8, payloadLength);
  return cleanTagText(decodeUtf8(payload, 0, payload.length));
}

async function readMp4CovrData(reader: ByteReader, start: number, end: number): Promise<EmbeddedArt | null> {
  const data = await findAtomRange(reader, start, end, "data");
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

export async function readMp4MetaFrom(reader: ByteReader, fileSize: number): Promise<TrackMeta | null> {
  const ilst = await findIlstRange(reader, fileSize);
  if (!ilst) return null;
  const meta: TrackMeta = { title: null, artist: null, album: null, art: null };
  let off = ilst[0];
  while (off + 8 <= ilst[1]) {
    const header = await reader.read(off, 8);
    if (header.length < 8) break;
    const size = uint32(header, 0);
    const name = latin1(header, 4, 4);
    if (size === 1 || size < 8) break;
    const contentStart = off + 8;
    const contentEnd = Math.min(off + size, ilst[1]);
    if (name === "covr") {
      if (!meta.art) meta.art = await readMp4CovrData(reader, contentStart, contentEnd);
    } else {
      const field = MP4_TEXT_FIELDS[name];
      if (field && !meta[field]) meta[field] = await readMp4TextData(reader, contentStart, contentEnd);
    }
    off += size;
  }
  return meta;
}

export async function readMp4CoverFrom(reader: ByteReader, fileSize: number): Promise<EmbeddedArt | null> {
  const meta = await readMp4MetaFrom(reader, fileSize);
  return meta?.art ?? null;
}

function parseFlacPicture(block: Uint8Array): EmbeddedArt | null {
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

function applyVorbisComments(block: Uint8Array, meta: TrackMeta): void {
  let p = 0;
  if (block.length < 8) return;
  const vendorLength = uint32(block, p);
  p += 4 + vendorLength;
  if (p + 4 > block.length) return;
  const count = uint32(block, p);
  p += 4;
  for (let i = 0; i < count && p + 4 <= block.length; i++) {
    const len = uint32(block, p);
    p += 4;
    if (len > block.length - p) break;
    const comment = decodeUtf8(block, p, p + len);
    p += len;
    const eq = comment.indexOf("=");
    if (eq <= 0) continue;
    const key = comment.slice(0, eq).toUpperCase();
    const value = cleanTagText(comment.slice(eq + 1));
    if (!value) continue;
    if (key === "TITLE" && !meta.title) meta.title = value;
    else if (key === "ARTIST" && !meta.artist) meta.artist = value;
    else if (key === "ALBUM" && !meta.album) meta.album = value;
  }
}

export async function readFlacMetaFrom(reader: ByteReader): Promise<TrackMeta | null> {
  const magic = await reader.read(0, 4);
  if (magic.length < 4 || latin1(magic, 0, 4) !== "fLaC") return null;
  const meta: TrackMeta = { title: null, artist: null, album: null, art: null };
  let off = 4;
  for (let i = 0; i < 128; i++) {
    const header = await reader.read(off, 4);
    if (header.length < 4) break;
    const isLast = (header[0] & 0x80) !== 0;
    const blockType = header[0] & 0x7f;
    const length = (header[1] << 16) | (header[2] << 8) | header[3];
    if (length <= MAX_TAG_BYTES) {
      if (blockType === 4 && length > 8) {
        const block = await reader.read(off + 4, length);
        applyVorbisComments(block, meta);
      } else if (blockType === 6 && length > 64 && !meta.art) {
        const block = await reader.read(off + 4, length);
        meta.art = parseFlacPicture(block);
      }
    }
    off += 4 + length;
    if (isLast) break;
  }
  return meta;
}

export async function readFlacPictureFrom(reader: ByteReader): Promise<EmbeddedArt | null> {
  const meta = await readFlacMetaFrom(reader);
  return meta?.art ?? null;
}

export async function readTrackMeta(reader: ByteReader, fileSize: number): Promise<TrackMeta | null> {
  const head = await reader.read(0, 12);
  const kind = sniffContainer(head);
  if (kind === "id3") return await readId3MetaFrom(reader);
  if (kind === "mp4") return await readMp4MetaFrom(reader, fileSize);
  if (kind === "flac") return await readFlacMetaFrom(reader);
  return null;
}
