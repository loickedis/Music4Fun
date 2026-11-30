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
};

const DEFAULTS: SettingsState = {
  mode: "dark",
  accentId: "violet",
  playbackTheme: "neon",
  dynamicColor: true,
  backgroundImage: null,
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
  setBackgroundImage: (uri: string | null) => void;
};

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
    const palette: Palette = state.backgroundImage
      ? {
          ...base,
          bg: isDark ? "rgba(11,9,16,0.74)" : "rgba(247,245,252,0.88)",
          bgElevated: isDark ? "rgba(21,18,33,0.9)" : "rgba(255,255,255,0.92)",
          surface: isDark ? "rgba(28,24,48,0.86)" : "rgba(255,255,255,0.9)",
        }
      : base;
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
      setBackgroundImage: (backgroundImage) => update({ backgroundImage }),
    };
  }, [state, systemScheme, update]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
