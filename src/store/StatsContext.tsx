import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { EVENTS_KEY, summarize, type Summary } from "../lib/stats";
import { loadJson, saveJson, clearKeys } from "../lib/storage";
import type { PlayEvent, Period, Track } from "../lib/types";

type StatsContextValue = {
  events: PlayEvent[];
  ready: boolean;
  recordPlay: (track: Track) => string;
  addListeningTime: (eventId: string, ms: number) => void;
  clearStats: () => Promise<void>;
  summary: (period: Period) => Summary;
};

const StatsContext = createContext<StatsContextValue | null>(null);

export function StatsProvider({ children }: { children: React.ReactNode }) {
  const [events, setEvents] = useState<PlayEvent[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadJson<PlayEvent[]>(EVENTS_KEY, []).then((loaded) => {
      setEvents(loaded);
      setReady(true);
    });
  }, []);

  const recordPlay = useCallback(
    (track: Track): string => {
      const event: PlayEvent = {
        id: `e${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        t: new Date().toISOString(),
        ms: 0,
        trackId: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album,
      };
      setEvents((prev) => {
        const next = [...prev.slice(-4999), event];
        saveJson(EVENTS_KEY, next);
        return next;
      });
      return event.id;
    },
    [],
  );

  const addListeningTime = useCallback((eventId: string, ms: number) => {
    if (ms <= 0) return;
    setEvents((prev) => {
      const next = prev.map((e) => (e.id === eventId ? { ...e, ms: e.ms + ms } : e));
      saveJson(EVENTS_KEY, next);
      return next;
    });
  }, []);

  const clearStats = useCallback(async () => {
    setEvents([]);
    await clearKeys([EVENTS_KEY]);
  }, []);

  const value = useMemo<StatsContextValue>(
    () => ({
      events,
      ready,
      recordPlay,
      addListeningTime,
      clearStats,
      summary: (period: Period) => summarize(events, period),
    }),
    [events, ready, recordPlay, addListeningTime, clearStats],
  );

  return <StatsContext.Provider value={value}>{children}</StatsContext.Provider>;
}

export function useStats(): StatsContextValue {
  const ctx = useContext(StatsContext);
  if (!ctx) throw new Error("useStats must be used within StatsProvider");
  return ctx;
}
