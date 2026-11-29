import type { Track } from "./types";
import { hashString, initialOf } from "./format";

export type Cover = {
  colors: [string, string];
  initial: string;
  angle: number;
};

function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const lig = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to255 = (v: number) => Math.round(255 * v);
  const part = (v: number) => to255(v).toString(16).padStart(2, "0");
  return `#${part(f(0))}${part(f(8))}${part(f(4))}`;
}

export function coverFor(track: Track): Cover {
  const seed = hashString(`${track.artist}::${track.album}::${track.title}`);
  const hue1 = seed % 360;
  const hue2 = (hue1 + 40 + (seed % 80)) % 360;
  return {
    colors: [hslToHex(hue1, 72, 58), hslToHex(hue2, 80, 36)],
    initial: initialOf(track.title),
    angle: 135 + (seed % 4) * 15,
  };
}

export function coverColorsForTrack(track: Track): [string, string] {
  return coverFor(track).colors;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
