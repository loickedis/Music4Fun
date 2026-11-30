import {
  createAudioPlayer,
  requestNotificationPermissionsAsync,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioStatus,
} from "expo-audio";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Track } from "../lib/types";
import { useStats } from "./StatsContext";

type PlayerContextValue = {
  queue: Track[];
  index: number;
  currentTrack: Track | null;
  playing: boolean;
  currentTime: number;
  duration: number;
  loop: boolean;
  shuffle: boolean;
  sleepRemaining: number | null;
  playTrack: (track: Track, queue?: Track[]) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  toggleLoop: () => void;
  toggleShuffle: () => void;
  setSleepTimer: (minutes: number | null) => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { addListeningTime, recordPlay } = useStats();
  const playerRef = useRef<AudioPlayer | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loop, setLoop] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [sleepRemaining, setSleepRemaining] = useState<number | null>(null);

  const eventRef = useRef<string | null>(null);
  const accRef = useRef(0);
  const tickRef = useRef<number | null>(null);

  const currentTrack = index >= 0 && index < queue.length ? queue[index] : null;

  const flushTime = useCallback(() => {
    if (eventRef.current && accRef.current > 0) {
      addListeningTime(eventRef.current, accRef.current);
      accRef.current = 0;
    }
  }, [addListeningTime]);

  const loadTrack = useCallback(
    (track: Track) => {
      flushTime();
      setCurrentTime(0);
      setDuration(track.duration ?? 0);
      eventRef.current = recordPlay(track);
      const player = playerRef.current;
      if (player) {
        player.replace({ uri: track.uri });
        player.play();
        try {
          player.setActiveForLockScreen(
            true,
            {
              title: track.title,
              artist: track.artist,
              albumTitle: track.album,
              artworkUrl: track.artwork ?? undefined,
            },
            { showNextTrack: true, showPreviousTrack: true },
          );
        } catch {
          // lock screen controls are optional
        }
      }
      setPlaying(true);
    },
    [flushTime, recordPlay],
  );

  const playAt = useCallback(
    (q: Track[], i: number, sh: boolean) => {
      if (q.length === 0) return;
      let nextIndex = i;
      if (sh && q.length > 1) {
        do {
          nextIndex = Math.floor(Math.random() * q.length);
        } while (nextIndex === i);
      }
      nextIndex = ((nextIndex % q.length) + q.length) % q.length;
      setIndex(nextIndex);
      loadTrack(q[nextIndex]);
    },
    [loadTrack],
  );

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "doNotMix",
      shouldPlayInBackground: true,
    }).catch(() => undefined);
    requestNotificationPermissionsAsync().catch(() => undefined);
    const player = createAudioPlayer(null, { updateInterval: 250 });
    playerRef.current = player;
    return () => {
      flushTime();
      player.remove();
      playerRef.current = null;
    };
  }, [flushTime]);

  const handleFinished = useCallback(() => {
    flushTime();
    if (loop) {
      const same = queue[index];
      const player = playerRef.current;
      if (same && player) {
        player.seekTo(0);
        player.play();
        eventRef.current = recordPlay(same);
      }
      return;
    }
    playAt(queue, index + 1, shuffle);
  }, [flushTime, loop, queue, index, shuffle, playAt, recordPlay]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const sub = player.addListener("playbackStatusUpdate", (status: AudioStatus) => {
      const now = Date.now();
      if (status.playing && eventRef.current) {
        if (tickRef.current != null) {
          accRef.current += now - tickRef.current;
        }
        tickRef.current = now;
      } else {
        if (tickRef.current != null && eventRef.current) {
          accRef.current += now - tickRef.current;
        }
        tickRef.current = null;
        if (accRef.current > 0) flushTime();
      }

      if (status.isLoaded) {
        setCurrentTime(status.currentTime);
        if (status.duration > 0) setDuration(status.duration);
      }

      if (status.didJustFinish) {
        handleFinished();
      }
    });
    return () => sub.remove();
  }, [handleFinished, flushTime]);

  const playTrack = useCallback(
    (track: Track, newQueue?: Track[]) => {
      const q = newQueue && newQueue.length > 0 ? newQueue : [track];
      const i = Math.max(
        0,
        q.findIndex((t) => t.id === track.id),
      );
      setQueue(q);
      playAt(q, i, false);
    },
    [playAt],
  );

  const toggle = useCallback(() => {
    const player = playerRef.current;
    if (!player || !currentTrack) return;
    if (player.playing) {
      player.pause();
      setPlaying(false);
    } else {
      player.play();
      setPlaying(true);
    }
  }, [currentTrack]);

  const next = useCallback(() => {
    if (queue.length === 0) return;
    playAt(queue, (index + 1) % queue.length, shuffle);
  }, [playAt, queue, index, shuffle]);

  const prev = useCallback(() => {
    const player = playerRef.current;
    if (player && player.currentTime > 3) {
      player.seekTo(0);
      return;
    }
    if (queue.length === 0) return;
    playAt(queue, (index - 1 + queue.length) % queue.length, false);
  }, [playAt, queue, index]);

  const seek = useCallback((seconds: number) => {
    const player = playerRef.current;
    if (player) {
      player.seekTo(Math.max(0, seconds));
      setCurrentTime(Math.max(0, seconds));
    }
  }, []);

  const toggleLoop = useCallback(() => {
    setLoop((prev) => {
      const player = playerRef.current;
      if (player) player.loop = !prev;
      return !prev;
    });
  }, []);

  const toggleShuffle = useCallback(() => setShuffle((prev) => !prev), []);

  const setSleepTimer = useCallback(
    (minutes: number | null) => {
      flushTime();
      setSleepRemaining(minutes == null ? null : minutes * 60);
    },
    [flushTime],
  );

  useEffect(() => {
    if (sleepRemaining == null) return;
    const interval = setInterval(() => {
      setSleepRemaining((prev) => {
        if (prev == null) return null;
        if (prev <= 1) {
          playerRef.current?.pause();
          setPlaying(false);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [sleepRemaining]);

  useEffect(() => {
    if (sleepRemaining != null) return;
    if (accRef.current > 0) flushTime();
  }, [sleepRemaining, flushTime]);

  const value = useMemo<PlayerContextValue>(
    () => ({
      queue,
      index,
      currentTrack,
      playing,
      currentTime,
      duration: duration || currentTrack?.duration || 0,
      loop,
      shuffle,
      sleepRemaining,
      playTrack,
      toggle,
      next,
      prev,
      seek,
      toggleLoop,
      toggleShuffle,
      setSleepTimer,
    }),
    [
      queue,
      index,
      currentTrack,
      playing,
      currentTime,
      duration,
      loop,
      shuffle,
      sleepRemaining,
      playTrack,
      toggle,
      next,
      prev,
      seek,
      toggleLoop,
      toggleShuffle,
      setSleepTimer,
    ],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used within PlayerProvider");
  return ctx;
}
