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
};

const DEFAULTS: SettingsState = {
  mode: "dark",
  accentId: "violet",
  playbackTheme: "neon",
  dynamicColor: true,
  backgroundImage: null,
  backgroundTint: null,
  backgroundOpacity: 0.75,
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
    const accent = accentOf(state.accentId);
    const base = isDark ? DARK : LIGHT;
    const tintRgb = state.backgroundTint ? hexToRgb(state.backgroundTint) : null;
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
      accent: accent.hex,
      accentDim: accent.dim,
      setMode: (mode) => update({ mode }),
      setAccentId: (accentId) => update({ accentId }),
      setPlaybackTheme: (playbackTheme) => update({ playbackTheme }),
      setDynamicColor: (dynamicColor) => update({ dynamicColor }),
      setBackgroundImage: (backgroundImage, tint) =>
        update({ backgroundImage, backgroundTint: backgroundImage ? (tint ?? null) : null }),
      setBackgroundOpacity: (backgroundOpacity) => update({ backgroundOpacity }),
    };
  }, [state, systemScheme, update]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
