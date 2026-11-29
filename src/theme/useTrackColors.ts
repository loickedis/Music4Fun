import { useEffect, useMemo, useState } from "react";
import { coverFor } from "../lib/covers";
import { dominantColors, shade } from "../lib/artwork";
import type { Track } from "../lib/types";

export function useTrackColors(track: Track, dynamicColor: boolean, accent: string): [string, string] {
  const procedural = useMemo(() => coverFor(track).colors, [track]);
  const accentPair = useMemo<[string, string]>(() => [accent, shade(accent, -0.55)], [accent]);
  const [resolved, setResolved] = useState<{ key: string; colors: [string, string] } | null>(null);

  const key = `${track.id}|${track.artwork ?? ""}|${dynamicColor ? 1 : 0}`;

  useEffect(() => {
    if (!dynamicColor || !track.artwork) return;
    let cancelled = false;
    dominantColors(track.artwork).then((pair) => {
      if (!cancelled && pair) setResolved({ key, colors: pair });
    });
    return () => {
      cancelled = true;
    };
  }, [dynamicColor, track.artwork, key]);

  if (resolved && resolved.key === key) return resolved.colors;
  return dynamicColor ? procedural : accentPair;
}
