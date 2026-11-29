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
};

const DEFAULTS: SettingsState = {
  mode: "dark",
  accentId: "violet",
  playbackTheme: "neon",
  dynamicColor: true,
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
    return {
      ...state,
      isDark,
      palette: isDark ? DARK : LIGHT,
      accent: accent.hex,
      accentDim: accent.dim,
      setMode: (mode) => update({ mode }),
      setAccentId: (accentId) => update({ accentId }),
      setPlaybackTheme: (playbackTheme) => update({ playbackTheme }),
      setDynamicColor: (dynamicColor) => update({ dynamicColor }),
    };
  }, [state, systemScheme, update]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
