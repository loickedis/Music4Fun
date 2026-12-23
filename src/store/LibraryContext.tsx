import { createAudioPlayer } from "expo-audio";
import { Directory, File, Paths } from "expo-file-system";
import * as DocumentPicker from "expo-document-picker";
import { AssetField, MediaType, Query, requestPermissionsAsync } from "expo-media-library";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import { loadJson, saveJson } from "../lib/storage";
import { stripSiteTag } from "../lib/format";
import * as LegacyFileSystem from "expo-file-system/legacy";
import { extractTrackData, clearArtworkFiles, type TrackTagData } from "../lib/artwork";
import type { Track } from "../lib/types";

const LIBRARY_KEY = "m4f:library";
const MUSIC_DIR = new Directory(Paths.document, "music");

type LibraryContextValue = {
  tracks: Track[];
  loading: boolean;
  importing: boolean;
  scanning: boolean;
  tagging: { done: number; total: number } | null;
  scanProgress: { done: number; total: number } | null;
  refresh: () => Promise<void>;
  toggleLike: (trackId: string) => void;
  importFiles: () => Promise<number>;
  scanDevice: () => Promise<number>;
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

const NO_TAG_DATA: TrackTagData = { title: null, artist: null, album: null, artwork: null, read: false };

async function extractViaTmpCopy(trackId: string, sourceUri: string): Promise<TrackTagData> {
  const tmp = new File(Paths.cache, `m4fcopy-${Date.now()}-${Math.floor(Math.random() * 1e6)}.bin`);
  try {
    if (sourceUri.startsWith("content:")) {
      await LegacyFileSystem.copyAsync({ from: sourceUri, to: tmp.uri });
    } else if (sourceUri.startsWith("file:")) {
      await new File(sourceUri).copy(tmp, { overwrite: true });
    } else {
      return { ...NO_TAG_DATA };
    }
    if (!tmp.exists || tmp.size === 0) return { ...NO_TAG_DATA };
    return await extractTrackData(trackId, tmp.uri);
  } catch {
    return { ...NO_TAG_DATA };
  } finally {
    try {
      if (tmp.exists) tmp.delete();
    } catch {
      // ignore cleanup issues
    }
  }
}

async function extractFromCandidates(trackId: string, candidates: string[]): Promise<TrackTagData> {
  let best: TrackTagData = { ...NO_TAG_DATA };
  for (const uri of candidates) {
    const direct = await extractTrackData(trackId, uri);
    if (direct.read && direct.artwork) return direct;
    if (direct.read && !best.read) best = direct;
    const viaCopy = await extractViaTmpCopy(trackId, uri);
    if (viaCopy.read && viaCopy.artwork) return viaCopy;
    if (viaCopy.read && !best.read) best = viaCopy;
  }
  return best;
}

async function extractViaRescueCopy(trackId: string, sourceUri: string): Promise<TrackTagData> {
  try {
    if (!MUSIC_DIR.exists) MUSIC_DIR.create({ intermediates: true });
    const safeId = trackId.replace(/[^a-zA-Z0-9_-]/g, "_");
    const dest = new File(MUSIC_DIR, `${safeId}-rescue.${extensionOf(sourceUri)}`);
    if (sourceUri.startsWith("content:")) {
      await LegacyFileSystem.copyAsync({ from: sourceUri, to: dest.uri });
    } else if (sourceUri.startsWith("file:")) {
      await new File(sourceUri).copy(dest, { overwrite: true });
    } else {
      return { ...NO_TAG_DATA };
    }
    if (!dest.exists || dest.size === 0) return { ...NO_TAG_DATA };
    return await extractTrackData(trackId, dest.uri);
  } catch {
    return { ...NO_TAG_DATA };
  }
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
  const [scanning, setScanning] = useState(false);
  const [tagging, setTagging] = useState<{ done: number; total: number } | null>(null);
  const [scanProgress, setScanProgress] = useState<{ done: number; total: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadJson<Track[]>(LIBRARY_KEY, []).then(async (saved) => {
      // Nettoie les titres pollués stockés avant le fix (ex. "[MP3DOWNLOAD.TO] Titre")
      const titleCleaned = saved.map((t) => (t.title.includes("]") ? { ...t, title: stripSiteTag(t.title) } : t));
      // Migration durées : le scan stockait des millisecondes au lieu de secondes (ex. 428:32 au lieu de 7:08).
      // Si n'importe quel morceau scanné dépasse 10 h, c'est que la bibliothèque est en ms : on divise par 1000.
      let stored = titleCleaned;
      if (titleCleaned.some((t) => t.id.startsWith("s") && t.duration != null && t.duration > 36000)) {
        stored = titleCleaned.map((t) =>
          t.id.startsWith("s") && t.duration && t.duration > 300 ? { ...t, duration: Math.round(t.duration / 1000) } : t,
        );
        saveJson(LIBRARY_KEY, stored);
      }
      if (!cancelled) {
        setTracks(stored);
        setLoading(false);
      }
      const pending = stored.filter((t) => {
        if (t.uri.startsWith("file:") && !new File(t.uri).exists) return false;
        if (t.artwork) return false;
        if (!t.tagChecked) return true;
        if (t.tagFails === undefined || t.tagFails >= 2) return true;
        return !t.artTried;
      });
      if (pending.length === 0 || cancelled) return;
      if (!cancelled) setTagging({ done: 0, total: pending.length });
      const index = new Map(stored.map((t, i) => [t.id, i] as const));
      const next = stored.slice();
      let done = 0;
      for (const t of pending) {
        if (cancelled) return;
        const candidates = [t.uri];
        if (t.id.startsWith("s")) {
          candidates.push(t.id.slice(1));
        }
        let data = await extractFromCandidates(t.id, candidates);
        if (!data.artwork && t.uri.startsWith("content:")) {
          const rescued = await extractViaRescueCopy(t.id, t.uri);
          if (rescued.artwork || (!data.read && rescued.read)) data = rescued;
        }
        const i = index.get(t.id);
        if (i === undefined) continue;
        const fails = (t.tagFails ?? 0) + 1;
        next[i] = {
          ...t,
          tagChecked: data.read || fails >= 3,
          tagFails: data.read ? 0 : fails,
          tagDetail: data.detail,
          artTried: true,
          artwork: data.artwork ?? (t.artwork ?? null),
          title: stripSiteTag(data.title ?? t.title),
          artist: data.artist ?? t.artist,
          album: data.album ?? t.album,
        };
        done++;
        if (done % 5 === 0 || done === pending.length) {
          if (!cancelled) {
            setTracks([...next]);
            setTagging({ done, total: pending.length });
            saveJson(LIBRARY_KEY, next);
          }
        }
      }
      if (!cancelled) setTagging(null);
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
      const checked = saved.filter(
        (track) => !track.uri.startsWith("file:") || new File(track.uri).exists,
      );
      persist(checked);
    } catch {
      // ignore scan issues
    } finally {
      setLoading(false);
    }
  }, [persist]);

  const toggleLike = useCallback(
    (trackId: string) => {
      setTracks((prev) => {
        const next = prev.map((t) => (t.id === trackId ? { ...t, liked: !t.liked } : t));
        saveJson(LIBRARY_KEY, next);
        return next;
      });
    },
    [],
  );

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
      const existing = new Set(previous.map((t) => `${stripSiteTag(t.title)}::${t.artist}::${t.album}`));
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
        const trackId = `t${Date.now()}-${added.length}-${Math.floor(Math.random() * 1e6)}`;
        const tagData = await extractTrackData(trackId, dest.uri);
        const track: Track = {
          id: trackId,
          title: stripSiteTag(tagData.title ?? title),
          artist: tagData.artist ?? artist,
          album: tagData.album ?? "Mes imports",
          uri: dest.uri,
          duration: null,
          artwork: tagData.artwork,
          tagChecked: tagData.read,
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
            duration: track.duration ?? (await probeDuration(track.uri)),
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

  const scanDevice = useCallback(async (): Promise<number> => {
    setScanning(true);
    try {
      const permission = await requestPermissionsAsync(false, ["audio"]);
      if (!permission.granted) {
        Alert.alert(
          "Permission refusée",
          "Music4Fun a besoin d'accéder aux fichiers audio du téléphone pour les trouver. Autorise l'accès dans les réglages.",
        );
        return 0;
      }
      const assets = await new Query()
        .eq(AssetField.MEDIA_TYPE, MediaType.AUDIO)
        .orderBy(AssetField.CREATION_TIME)
        .exe();
      const previous = await loadJson<Track[]>(LIBRARY_KEY, []);
      const existingIds = new Set(previous.map((t) => t.id));
      const existingUris = new Set(previous.map((t) => t.uri));
      const existing = new Set(previous.map((t) => `${stripSiteTag(t.title)}::${t.artist}::${t.album}`));
      const added: Track[] = [];
      let unreadable = 0;
      let scanned = 0;
      setScanProgress({ done: 0, total: assets.length });

      for (const asset of assets) {
        try {
          const info = await asset.getInfo();
          const trackId = `s${info.id}`;
          if (existingIds.has(trackId) || existingUris.has(info.uri)) continue;
          const parsed = parseName(info.filename ?? "Inconnu");
          const candidates = [info.uri, info.id];
          let tagData = await extractFromCandidates(trackId, candidates);
          if (!tagData.artwork) {
            const rescued = await extractViaRescueCopy(trackId, info.uri);
            if (rescued.artwork || (!tagData.read && rescued.read)) tagData = rescued;
          }
          if (!tagData.read) unreadable++;
          const track: Track = {
            id: trackId,
            title: stripSiteTag(tagData.title ?? parsed.title),
            artist: tagData.artist ?? parsed.artist,
            album: tagData.album ?? "Téléphone",
            uri: info.uri,
            // MediaStore renvoie la durée en MILLISECONDES sur Android : on stocke des secondes.
            duration: info.duration ? Math.round(info.duration / 1000) : null,
            artwork: tagData.artwork,
            tagChecked: tagData.read,
            tagDetail: tagData.detail,
            artTried: true,
            addedAt: Date.now(),
          };
          const dedupe = `${track.title}::${track.artist}::${track.album}`;
          if (existing.has(dedupe)) continue;
          existing.add(dedupe);
          existingUris.add(info.uri);
          added.push(track);
        } catch {
          // skip broken assets
        } finally {
          scanned++;
          if (scanned % 3 === 0 || scanned === assets.length) {
            setScanProgress({ done: scanned, total: assets.length });
          }
        }
      }

      if (added.length > 0) {
        persist([...previous, ...added]);
      }
      if (unreadable > 0) {
        Alert.alert(
          "Pochettes en attente",
          `${unreadable} morceau${unreadable > 1 ? "x" : ""} n'a${unreadable > 1 ? "ont" : ""} pas pu \u00eatre lu${unreadable > 1 ? "s" : ""} enti\u00e8rement. Ils seront re-test\u00e9s automatiquement au prochain d\u00e9marrage de l'appli.`,
        );
      }
      return added.length;
    } catch {
      return 0;
    } finally {
      setScanning(false);
      setScanProgress(null);
    }
  }, [persist]);

  const autoScanTried = useRef(false);
  useEffect(() => {
    if (loading || scanning || importing || tracks.length > 0 || autoScanTried.current) return;
    autoScanTried.current = true;
    scanDevice();
  }, [loading, tracks, scanning, importing, scanDevice]);

  const clearLibrary = useCallback(async () => {
    const previous = await loadJson<Track[]>(LIBRARY_KEY, []);
    for (const track of previous) {
      if (!track.uri.startsWith("file:")) continue;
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
    () => ({ tracks, loading, importing, scanning, tagging, scanProgress, refresh, toggleLike, importFiles, scanDevice, clearLibrary }),
    [tracks, loading, importing, scanning, tagging, scanProgress, refresh, toggleLike, importFiles, scanDevice, clearLibrary],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used within LibraryProvider");
  return ctx;
}
