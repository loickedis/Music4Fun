import { File, FileMode, Paths } from "expo-file-system";
import * as LegacyFileSystem from "expo-file-system/legacy";
import { base64ToBytes } from "./binary";
import { memoryReader, readTrackMeta, type ByteReader, type EmbeddedArt, type TrackMeta } from "./tagparse";

export type { ByteReader, EmbeddedArt, TrackMeta } from "./tagparse";

const MAX_SCAN_BYTES = 60 * 1024 * 1024;

async function readMetaFromFile(file: File): Promise<TrackMeta | null> {
  const handle = file.open(FileMode.ReadOnly);
  try {
    const reader: ByteReader = {
      async read(offset, length) {
        handle.offset = offset;
        return await handle.readBytes(length);
      },
    };
    return await readTrackMeta(reader, file.size);
  } finally {
    handle.close();
  }
}

async function readMetaViaCopy(uri: string): Promise<TrackMeta | null> {
  const tmp = new File(Paths.cache, `m4ftag-${Date.now()}-${Math.floor(Math.random() * 1e6)}.bin`);
  try {
    await LegacyFileSystem.copyAsync({ from: uri, to: tmp.uri });
    if (!tmp.exists || tmp.size === 0 || tmp.size > MAX_SCAN_BYTES) return null;
    return await readMetaFromFile(tmp);
  } finally {
    try {
      if (tmp.exists) tmp.delete();
    } catch {
      // ignore cleanup issues
    }
  }
}

async function readMetaViaBase64(uri: string): Promise<TrackMeta | null> {
  const info = await LegacyFileSystem.getInfoAsync(uri);
  if (!info.exists || (info.size ?? 0) > MAX_SCAN_BYTES) return null;
  const base64 = await LegacyFileSystem.readAsStringAsync(uri, {
    encoding: LegacyFileSystem.EncodingType.Base64,
  });
  return await readTrackMeta(memoryReader(base64ToBytes(base64)), info.size ?? 0);
}

async function readMetaViaFetch(uri: string): Promise<TrackMeta | null> {
  const res = await fetch(uri);
  if (!res.ok) return null;
  const blob = await res.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("blob read failed"));
    reader.readAsDataURL(blob);
  });
  const comma = dataUrl.indexOf(",");
  const bytes = base64ToBytes(comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl);
  if (bytes.length === 0 || bytes.length > MAX_SCAN_BYTES) return null;
  return await readTrackMeta(memoryReader(bytes), bytes.length);
}

async function readMetaFromContent(uri: string): Promise<TrackMeta | null> {
  try {
    return await readMetaViaCopy(uri);
  } catch {
    // fall through
  }
  try {
    return await readMetaViaBase64(uri);
  } catch {
    // fall through
  }
  return await readMetaViaFetch(uri);
}

export async function readTrackMetaFromUri(uri: string): Promise<TrackMeta | null> {
  try {
    if (uri.startsWith("file:")) {
      const file = new File(uri);
      if (!file.exists) return null;
      return await readMetaFromFile(file);
    }
    return await readMetaFromContent(uri);
  } catch {
    return null;
  }
}

export async function extractEmbeddedArt(uri: string): Promise<EmbeddedArt | null> {
  const meta = await readTrackMetaFromUri(uri);
  return meta?.art ?? null;
}
