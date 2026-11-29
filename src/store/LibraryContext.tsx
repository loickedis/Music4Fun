import { createAudioPlayer } from "expo-audio";
import { Directory, File, Paths } from "expo-file-system";
import * as DocumentPicker from "expo-document-picker";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { loadJson, saveJson } from "../lib/storage";
import { extractArtwork, clearArtworkFiles } from "../lib/artwork";
import type { Track } from "../lib/types";

const LIBRARY_KEY = "m4f:library";
const MUSIC_DIR = new Directory(Paths.document, "music");

type LibraryContextValue = {
  tracks: Track[];
  loading: boolean;
  importing: boolean;
  refresh: () => Promise<void>;
  importFiles: () => Promise<number>;
  clearLibrary: () => Promise<void>;
};

const LibraryContext = createContext<LibraryContextValue | null>(null);

function parseName(filename: string): { title: string; artist: string } {
  const base = filename
    .replace(/\.[a-zA-Z0-9]{1,5}$/, "")
    .replace(/_/g, " ")
    .trim();
  const parts = base.split(/\s+-\s+/);
  if (parts.length >= 2) {
    return { artist: parts[0].trim(), title: parts.slice(1).join(" - ").trim() };
  }
  return { artist: "Artiste inconnu", title: base || filename };
}

function extensionOf(uri: string, fallbackMime?: string): string {
  const match = /\.([a-zA-Z0-9]{1,5})(?:\?|$)/.exec(uri);
  if (match) return match[1].toLowerCase();
  if (fallbackMime?.includes("mpeg")) return "mp3";
  if (fallbackMime?.includes("wav")) return "wav";
  if (fallbackMime?.includes("ogg")) return "ogg";
  if (fallbackMime?.includes("flac")) return "flac";
  if (fallbackMime?.includes("mp4")) return "m4a";
  return "mp3";
}

async function probeDuration(uri: string): Promise<number | null> {
  let player: ReturnType<typeof createAudioPlayer> | null = null;
  try {
    player = createAudioPlayer({ uri }, { updateInterval: 200 });
    const duration = await new Promise<number | null>((resolve) => {
      const timeout = setTimeout(() => {
        cleanup();
        resolve(null);
      }, 6000);
      const sub = player!.addListener("playbackStatusUpdate", (status) => {
        if (status.isLoaded && status.duration > 0) {
          clearTimeout(timeout);
          cleanup();
          resolve(status.duration);
        }
      });
      function cleanup() {
        sub?.remove();
      }
    });
    return duration;
  } catch {
    return null;
  } finally {
    player?.remove();
  }
}

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadJson<Track[]>(LIBRARY_KEY, []).then(async (saved) => {
      const pending = saved.filter((t) => t.artwork === undefined && new File(t.uri).exists);
      if (pending.length === 0) {
        if (!cancelled) setTracks(saved);
        setLoading(false);
        return;
      }
      const found = new Map<string, string | null>();
      await Promise.all(
        pending.map(async (t) => {
          found.set(t.id, await extractArtwork(t.id, t.uri));
        }),
      );
      const enriched = saved.map((t) => (found.has(t.id) ? { ...t, artwork: found.get(t.id) ?? null } : t));
      if (!cancelled) {
        setTracks(enriched);
        saveJson(LIBRARY_KEY, enriched);
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((next: Track[]) => {
    setTracks(next);
    saveJson(LIBRARY_KEY, next);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const saved = await loadJson<Track[]>(LIBRARY_KEY, []);
      const checked = saved.filter((track) => new File(track.uri).exists);
      persist(checked);
    } catch {
      // ignore scan issues
    } finally {
      setLoading(false);
    }
  }, [persist]);

  const importFiles = useCallback(async (): Promise<number> => {
    setImporting(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        multiple: true,
        type: ["audio/mpeg", "audio/mp4", "audio/wav", "audio/ogg", "audio/flac", "audio/aiff"],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return 0;

      if (!MUSIC_DIR.exists) {
        MUSIC_DIR.create({ intermediates: true });
      }
      const previous = await loadJson<Track[]>(LIBRARY_KEY, []);
      const existing = new Set(previous.map((t) => `${t.title}::${t.artist}::${t.album}`));
      const added: Track[] = [];

      for (const file of result.assets) {
        const name = file.name ?? "Inconnu";
        const ext = extensionOf(file.uri, file.mimeType);
        const dest = new File(MUSIC_DIR, `${Date.now()}-${added.length}-${Math.floor(Math.random() * 1e6)}.${ext}`);
        try {
          await new File(file.uri).copy(dest, { overwrite: true });
        } catch {
          continue;
        }
        const { title, artist } = parseName(name);
        const track: Track = {
          id: `t${Date.now()}-${added.length}-${Math.floor(Math.random() * 1e6)}`,
          title,
          artist,
          album: "Mes imports",
          uri: dest.uri,
          duration: null,
          addedAt: Date.now(),
        };
        const dedupe = `${track.title}::${track.artist}::${track.album}`;
        if (existing.has(dedupe)) continue;
        existing.add(dedupe);
        added.push(track);
      }

      if (added.length > 0) {
        persist([...previous, ...added]);
        const enriched = await Promise.all(
          added.map(async (track) => ({
            ...track,
            duration: await probeDuration(track.uri),
            artwork: await extractArtwork(track.id, track.uri),
          })),
        );
        const current = await loadJson<Track[]>(LIBRARY_KEY, []);
        const byId = new Map(current.map((t) => [t.id, t]));
        for (const track of enriched) byId.set(track.id, track);
        persist(Array.from(byId.values()));
      }
      return added.length;
    } finally {
      setImporting(false);
    }
  }, [persist]);

  const clearLibrary = useCallback(async () => {
    const previous = await loadJson<Track[]>(LIBRARY_KEY, []);
    for (const track of previous) {
      try {
        new File(track.uri).delete();
      } catch {
        // already gone
      }
    }
    clearArtworkFiles();
    persist([]);
  }, [persist]);

  const value = useMemo(
    () => ({ tracks, loading, importing, refresh, importFiles, clearLibrary }),
    [tracks, loading, importing, refresh, importFiles, clearLibrary],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used within LibraryProvider");
  return ctx;
}
