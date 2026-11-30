import { File, FileMode, Paths } from "expo-file-system";
import * as LegacyFileSystem from "expo-file-system/legacy";
import { base64ToBytes } from "./binary";
import { memoryReader, readTrackMeta, type ByteReader, type EmbeddedArt, type TrackMeta } from "./tagparse";

export type { ByteReader, EmbeddedArt, TrackMeta } from "./tagparse";

const MAX_SCAN_BYTES = 60 * 1024 * 1024;

export type MetaRead = { meta: TrackMeta | null; method: string | null; bytes: number };

async function readMetaFromFile(file: File): Promise<MetaRead> {
  const handle = file.open(FileMode.ReadOnly);
  try {
    const reader: ByteReader = {
      async read(offset, length) {
        handle.offset = offset;
        return await handle.readBytes(length);
      },
    };
    const meta = await readTrackMeta(reader, file.size);
    return { meta, method: "fichier", bytes: file.size };
  } finally {
    handle.close();
  }
}

async function readMetaViaCopy(uri: string): Promise<MetaRead> {
  const tmp = new File(Paths.cache, `m4ftag-${Date.now()}-${Math.floor(Math.random() * 1e6)}.bin`);
  try {
    await LegacyFileSystem.copyAsync({ from: uri, to: tmp.uri });
    if (!tmp.exists || tmp.size === 0 || tmp.size > MAX_SCAN_BYTES) {
      return { meta: null, method: "copie", bytes: tmp.exists ? tmp.size : 0 };
    }
    const result = await readMetaFromFile(tmp);
    return { ...result, method: "copie" };
  } finally {
    try {
      if (tmp.exists) tmp.delete();
    } catch {
      // ignore cleanup issues
    }
  }
}

async function readMetaViaBase64(uri: string): Promise<MetaRead> {
  const info = await LegacyFileSystem.getInfoAsync(uri);
  if (!info.exists || (info.size ?? 0) > MAX_SCAN_BYTES) {
    return { meta: null, method: "base64", bytes: 0 };
  }
  const base64 = await LegacyFileSystem.readAsStringAsync(uri, {
    encoding: LegacyFileSystem.EncodingType.Base64,
  });
  const bytes = base64ToBytes(base64);
  const meta = await readTrackMeta(memoryReader(bytes), bytes.length);
  return { meta, method: "base64", bytes: bytes.length };
}

async function readMetaViaFetch(uri: string): Promise<MetaRead> {
  const res = await fetch(uri);
  if (!res.ok) return { meta: null, method: "fetch", bytes: 0 };
  const blob = await res.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("blob read failed"));
    reader.readAsDataURL(blob);
  });
  const comma = dataUrl.indexOf(",");
  const bytes = base64ToBytes(comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl);
  if (bytes.length === 0 || bytes.length > MAX_SCAN_BYTES) {
    return { meta: null, method: "fetch", bytes: bytes.length };
  }
  const meta = await readTrackMeta(memoryReader(bytes), bytes.length);
  return { meta, method: "fetch", bytes: bytes.length };
}

async function readMetaFromContent(uri: string): Promise<MetaRead> {
  let last: MetaRead = { meta: null, method: null, bytes: 0 };
  try {
    return await readMetaViaCopy(uri);
  } catch {
    // fall through
  }
  try {
    last = await readMetaViaBase64(uri);
    if (last.meta) return last;
  } catch {
    // fall through
  }
  try {
    return await readMetaViaFetch(uri);
  } catch {
    return last;
  }
}

export async function readTrackMetaFromUri(uri: string): Promise<TrackMeta | null> {
  return (await readTrackMetaFromUriDetailed(uri)).meta;
}

export async function readTrackMetaFromUriDetailed(uri: string): Promise<MetaRead> {
  try {
    if (uri.startsWith("file:")) {
      const file = new File(uri);
      if (!file.exists) return { meta: null, method: null, bytes: 0 };
      return await readMetaFromFile(file);
    }
    return await readMetaFromContent(uri);
  } catch {
    return { meta: null, method: null, bytes: 0 };
  }
}

export async function extractEmbeddedArt(uri: string): Promise<EmbeddedArt | null> {
  const meta = await readTrackMetaFromUri(uri);
  return meta?.art ?? null;
}
