import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { loadJson, saveJson } from "../lib/storage";
import type { AccentId, AppearanceMode, PlaybackThemeId } from "../lib/types";
import { DARK, LIGHT, accentOf, type Palette } from "./palettes";

const SETTINGS_KEY = "m4f:settings";

type SettingsState = {
  mode: AppearanceMode;
  accentId: AccentId;
  playbackTheme: PlaybackThemeId;
  dynamicColor: boolean;
  backgroundImage: string | null;
  backgroundTint: string | null;
  backgroundOpacity: number;
  autoColor: boolean;
};

const DEFAULTS: SettingsState = {
  mode: "dark",
  accentId: "violet",
  playbackTheme: "neon",
  dynamicColor: true,
  backgroundImage: null,
  backgroundTint: null,
  backgroundOpacity: 0.75,
  autoColor: true,
};

type SettingsContextValue = SettingsState & {
  palette: Palette;
  accent: string;
  accentDim: string;
  isDark: boolean;
  setMode: (mode: AppearanceMode) => void;
  setAccentId: (id: AccentId) => void;
  setPlaybackTheme: (id: PlaybackThemeId) => void;
  setDynamicColor: (enabled: boolean) => void;
  setBackgroundImage: (uri: string | null, tint?: string | null) => void;
  setBackgroundOpacity: (opacity: number) => void;
  setAutoColor: (enabled: boolean) => void;
};

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgba([r, g, b]: [number, number, number], alpha: number): string {
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a.toFixed(3)})`;
}

// Couleur vive et lisible dérivée de la teinte de l'image (pour l'accent de l'app).
function vibrantFromRgb([r, g, b]: [number, number, number]): string {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  const vs = Math.max(s, 0.62);
  const vl = Math.min(0.6, Math.max(0.45, l));
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = vs * Math.min(vl, 1 - vl);
    const v = vl - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * v)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function darkenHex(hex: string, factor: number): string {
  const num = parseInt(hex.replace("#", ""), 16);
  const part = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${part(((num >> 16) & 255) * factor)}${part(((num >> 8) & 255) * factor)}${part((num & 255) * factor)}`;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SettingsState>(DEFAULTS);
  const systemScheme = useColorScheme();

  useEffect(() => {
    loadJson<SettingsState>(SETTINGS_KEY, DEFAULTS).then((loaded) => {
      setState((prev) => ({ ...prev, ...loaded }));
    });
  }, []);

  const update = useCallback((patch: Partial<SettingsState>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      saveJson(SETTINGS_KEY, next);
      return next;
    });
  }, []);

  const value = useMemo<SettingsContextValue>(() => {
    const isDark = state.mode === "system" ? systemScheme !== "light" : state.mode === "dark";
    const accentObj = accentOf(state.accentId);
    let accent = accentObj.hex;
    let accentDim = accentObj.dim;
    const base = isDark ? DARK : LIGHT;
    const tintRgb = state.backgroundTint ? hexToRgb(state.backgroundTint) : null;
    if (state.backgroundImage && state.autoColor && tintRgb) {
      // L'image définit la couleur de l'app : accent vivant dérivé de la teinte dominante.
      accent = vibrantFromRgb(tintRgb);
      accentDim = darkenHex(accent, 0.55);
    }
    let palette: Palette = base;
    if (state.backgroundImage) {
      const opacity = Math.max(0.25, Math.min(0.95, state.backgroundOpacity));
      let veil: [number, number, number];
      if (tintRgb) {
        // Sombre : teinte assombrie pour garder le texte lisible.
        // Clair : teinte délavée vers le blanc.
        veil = isDark
          ? [tintRgb[0] * 0.42, tintRgb[1] * 0.42, tintRgb[2] * 0.42]
          : [
              tintRgb[0] + (255 - tintRgb[0]) * 0.82,
              tintRgb[1] + (255 - tintRgb[1]) * 0.82,
              tintRgb[2] + (255 - tintRgb[2]) * 0.82,
            ];
      } else {
        veil = isDark ? [11, 9, 16] : [247, 245, 252];
      }
      palette = {
        ...base,
        bg: rgba(veil, opacity),
        bgElevated: rgba(veil, Math.min(0.97, opacity + 0.16)),
        surface: rgba(veil, Math.min(0.96, opacity + 0.1)),
      };
    }
    return {
      ...state,
      isDark,
      palette,
      accent,
      accentDim,
      setMode: (mode) => update({ mode }),
      setAccentId: (accentId) => update({ accentId }),
      setPlaybackTheme: (playbackTheme) => update({ playbackTheme }),
      setDynamicColor: (dynamicColor) => update({ dynamicColor }),
      setBackgroundImage: (backgroundImage, tint) =>
        update({ backgroundImage, backgroundTint: backgroundImage ? (tint ?? null) : null }),
      setBackgroundOpacity: (backgroundOpacity) => update({ backgroundOpacity }),
      setAutoColor: (autoColor) => update({ autoColor }),
    };
  }, [state, systemScheme, update]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
