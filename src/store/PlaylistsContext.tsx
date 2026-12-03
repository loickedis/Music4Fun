import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { loadJson, saveJson } from "../lib/storage";
import type { Playlist } from "../lib/types";

const PLAYLISTS_KEY = "m4f:playlists";

type PlaylistsContextValue = {
  playlists: Playlist[];
  createPlaylist: (name: string, trackIds?: string[]) => string;
  deletePlaylist: (id: string) => void;
  renamePlaylist: (id: string, name: string) => void;
  addTrackTo: (playlistId: string, trackId: string) => void;
  removeTrackFrom: (playlistId: string, trackId: string) => void;
};

const PlaylistsContext = createContext<PlaylistsContextValue | null>(null);

function newId(): string {
  return `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function PlaylistsProvider({ children }: { children: React.ReactNode }) {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    loadJson<Playlist[]>(PLAYLISTS_KEY, []).then((data) => {
      const stored = Array.isArray(data) ? data.filter((p) => p && typeof p.id === "string") : [];
      setPlaylists((prev) => {
        if (prev.length === 0) return stored;
        // Une playlist créée avant la fin du chargement doit survivre au merge.
        const storedIds = new Set(stored.map((p) => p.id));
        return [...prev.filter((p) => !storedIds.has(p.id)), ...stored];
      });
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (loaded) saveJson(PLAYLISTS_KEY, playlists);
  }, [playlists, loaded]);

  const createPlaylist = useCallback((name: string, trackIds: string[] = []): string => {
    const id = newId();
    const clean = name.trim();
    setPlaylists((prev) => [{ id, name: clean.length > 0 ? clean : "Nouvelle playlist", trackIds, createdAt: Date.now() }, ...prev]);
    return id;
  }, []);

  const deletePlaylist = useCallback((id: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const renamePlaylist = useCallback((id: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setPlaylists((prev) => prev.map((p) => (p.id === id ? { ...p, name: clean } : p)));
  }, []);

  const addTrackTo = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId && !p.trackIds.includes(trackId)
          ? { ...p, trackIds: [...p.trackIds, trackId] }
          : p,
      ),
    );
  }, []);

  const removeTrackFrom = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? { ...p, trackIds: p.trackIds.filter((t) => t !== trackId) } : p)),
    );
  }, []);

  const value = useMemo<PlaylistsContextValue>(
    () => ({ playlists, createPlaylist, deletePlaylist, renamePlaylist, addTrackTo, removeTrackFrom }),
    [playlists, createPlaylist, deletePlaylist, renamePlaylist, addTrackTo, removeTrackFrom],
  );

  return <PlaylistsContext.Provider value={value}>{children}</PlaylistsContext.Provider>;
}

export function usePlaylists(): PlaylistsContextValue {
  const ctx = useContext(PlaylistsContext);
  if (!ctx) throw new Error("usePlaylists must be used within PlaylistsProvider");
  return ctx;
}
