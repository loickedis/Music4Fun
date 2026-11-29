import { File, FileMode, Paths } from "expo-file-system";
import * as LegacyFileSystem from "expo-file-system/legacy";
import { readTrackMeta, type ByteReader, type EmbeddedArt, type TrackMeta } from "./tagparse";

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

async function readMetaFromContent(uri: string): Promise<TrackMeta | null> {
  const info = await LegacyFileSystem.getInfoAsync(uri);
  if (info.exists && (info.size ?? 0) > MAX_SCAN_BYTES) return null;
  const tmp = new File(Paths.cache, `m4ftag-${Date.now()}-${Math.floor(Math.random() * 1e6)}.bin`);
  try {
    await LegacyFileSystem.copyAsync({ from: uri, to: tmp.uri });
    if (!tmp.exists || tmp.size === 0) return null;
    return await readMetaFromFile(tmp);
  } finally {
    try {
      if (tmp.exists) tmp.delete();
    } catch {
      // ignore cleanup issues
    }
  }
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
