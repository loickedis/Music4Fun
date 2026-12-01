import { Directory, File, Paths } from "expo-file-system";
import * as ImageManipulator from "expo-image-manipulator";
import { base64ToBytes } from "./binary";
import { decodePngMostSaturatedPixel, type Rgb } from "./png";
import { readTrackMetaFromUriDetailed, type EmbeddedArt } from "./tags";

const ART_DIR = new Directory(Paths.document, "art");

export type TrackTagData = {
  title: string | null;
  artist: string | null;
  album: string | null;
  artwork: string | null;
  read: boolean;
  detail?: string;
};

function formatBytes(n: number): string {
  if (n <= 0) return "0 o";
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} Ko`;
  return `${(n / (1024 * 1024)).toFixed(1)} Mo`;
}

const EMPTY_TAG_DATA: TrackTagData = {
  title: null,
  artist: null,
  album: null,
  artwork: null,
  read: false,
};

export function clearArtworkFiles(): void {
  try {
    if (ART_DIR.exists) ART_DIR.delete();
  } catch {
    // ignore
  }
}

export async function extractTrackData(trackId: string, sourceUri: string): Promise<TrackTagData> {
  try {
    const result = await readTrackMetaFromUriDetailed(sourceUri);
    const meta = result.meta;
    if (!meta) {
      return {
        ...EMPTY_TAG_DATA,
        detail: result.method
          ? `${result.method} · ${formatBytes(result.bytes)} lus`
          : "fichier inaccessible",
      };
    }
    const artwork = meta.art ? await saveArtwork(trackId, meta.art) : null;
    return {
      title: meta.title,
      artist: meta.artist,
      album: meta.album,
      artwork,
      read: true,
      detail: `${result.method ?? "fichier"} · ${formatBytes(result.bytes)} lus${
        meta.art ? " · image trouvée" : " · pas d'image dans le tag"
      }`,
    };
  } catch {
    return { ...EMPTY_TAG_DATA, detail: "erreur de lecture" };
  }
}

function safeFileName(trackId: string): string {
  return trackId.replace(/[^a-zA-Z0-9_-]/g, "_");
}

async function saveArtwork(trackId: string, art: EmbeddedArt): Promise<string | null> {
  try {
    if (!ART_DIR.exists) ART_DIR.create({ intermediates: true });
    const dest = new File(ART_DIR, `${safeFileName(trackId)}.${art.ext}`);
    dest.create({ overwrite: true, intermediates: true });
    await dest.write(art.bytes);
    return dest.uri;
  } catch (error) {
    console.warn("saveArtwork failed for", trackId, error);
    return null;
  }
}

const colorCache = new Map<string, [string, string]>();

export async function dominantColors(artUri: string): Promise<[string, string] | null> {
  const cached = colorCache.get(artUri);
  if (cached) return cached;
  try {
    const result = await ImageManipulator.manipulateAsync(
      artUri,
      [{ resize: { width: 4, height: 4 } }],
      { format: ImageManipulator.SaveFormat.PNG, base64: true },
    );
    const pixel = result.base64 ? decodePngMostSaturatedPixel(base64ToBytes(result.base64)) : null;
    if (!pixel) return null;
    const base = rgbToHex(pixel);
    const pair: [string, string] = [base, shade(base, -0.55)];
    colorCache.set(artUri, pair);
    return pair;
  } catch {
    return null;
  }
}

function rgbToHex([r, g, b]: Rgb): string {
  const part = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function shade(hex: string, amount: number): string {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  const r = clamp(((num >> 16) & 255) * (1 + amount));
  const g = clamp(((num >> 8) & 255) * (1 + amount));
  const b = clamp((num & 255) * (1 + amount));
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}
