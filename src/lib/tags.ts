import { File, FileMode } from "expo-file-system";
import * as LegacyFileSystem from "expo-file-system/legacy";
import { base64ToBytes } from "./binary";
import {
  memoryReader,
  readTrackMeta,
  type ByteReader,
  type EmbeddedArt,
  type TrackMeta,
} from "./tagparse";

export type { ByteReader, EmbeddedArt, TrackMeta } from "./tagparse";

const MAX_SCAN_BYTES = 60 * 1024 * 1024;

export async function readTrackMetaFromUri(uri: string): Promise<TrackMeta | null> {
  try {
    if (uri.startsWith("file:")) {
      const file = new File(uri);
      if (!file.exists) return null;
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
    const info = await LegacyFileSystem.getInfoAsync(uri);
    if (!info.exists || (info.size ?? 0) > MAX_SCAN_BYTES) return null;
    const base64 = await LegacyFileSystem.readAsStringAsync(uri, {
      encoding: LegacyFileSystem.EncodingType.Base64,
    });
    return await readTrackMeta(memoryReader(base64ToBytes(base64)), info.size ?? 0);
  } catch {
    return null;
  }
}

export async function extractEmbeddedArt(uri: string): Promise<EmbeddedArt | null> {
  const meta = await readTrackMetaFromUri(uri);
  return meta?.art ?? null;
}
