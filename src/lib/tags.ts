import { File, FileMode } from "expo-file-system";
import {
  readFlacPictureFrom,
  readId3From,
  readMp4CoverFrom,
  sniffContainer,
  type ByteReader,
  type EmbeddedArt,
} from "./tagparse";

export type { ByteReader, EmbeddedArt } from "./tagparse";

export async function extractEmbeddedArt(uri: string): Promise<EmbeddedArt | null> {
  try {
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
      const head = await reader.read(0, 12);
      const kind = sniffContainer(head);
      if (kind === "id3") return await readId3From(reader);
      if (kind === "mp4") return await readMp4CoverFrom(reader, file.size);
      if (kind === "flac") return await readFlacPictureFrom(reader);
      return null;
    } finally {
      handle.close();
    }
  } catch {
    return null;
  }
}
