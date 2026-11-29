import type { AccentId, PlaybackThemeId } from "../lib/types";

export type Accent = { id: AccentId; name: string; hex: string; dim: string };

export const ACCENTS: Accent[] = [
  { id: "violet", name: "Néon Violet", hex: "#8B5CF6", dim: "#4C2D8F" },
  { id: "sunset", name: "Coucher de Soleil", hex: "#FB7185", dim: "#93364A" },
  { id: "ocean", name: "Océan", hex: "#22D3EE", dim: "#0E7490" },
  { id: "lime", name: "Lime", hex: "#A3E635", dim: "#4D7C0F" },
  { id: "gold", name: "Or", hex: "#FBBF24", dim: "#92700C" },
];

export function accentOf(id: AccentId): Accent {
  return ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];
}

export type PlaybackTheme = {
  id: PlaybackThemeId;
  name: string;
  description: string;
  icon: string;
};

export const PLAYBACK_THEMES: PlaybackTheme[] = [
  { id: "neon", name: "Néon", description: "Dégradé vibrant et lueur", icon: "sparkles-outline" },
  { id: "glass", name: "Verre dépoli", description: "Flou translucide élégant", icon: "contrast-outline" },
  { id: "minimal", name: "Minimal", description: "Épuré, typographie avant tout", icon: "square-outline" },
  { id: "retro", name: "Rétro Vinyle", description: "Disque qui tourne, tons chauds", icon: "disc-outline" },
];

export type Palette = {
  bg: string;
  bgElevated: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textDim: string;
  textFaint: string;
  isDark: boolean;
};

export const DARK: Palette = {
  bg: "#0B0910",
  bgElevated: "#151221",
  surface: "#1C1830",
  surfaceAlt: "#241F3D",
  border: "rgba(255,255,255,0.08)",
  text: "#F4F2FA",
  textDim: "rgba(244,242,250,0.62)",
  textFaint: "rgba(244,242,250,0.36)",
  isDark: true,
};

export const LIGHT: Palette = {
  bg: "#F7F5FC",
  bgElevated: "#FFFFFF",
  surface: "#FFFFFF",
  surfaceAlt: "#F0EDF9",
  border: "rgba(20,10,50,0.08)",
  text: "#171326",
  textDim: "rgba(23,19,38,0.6)",
  textFaint: "rgba(23,19,38,0.38)",
  isDark: false,
};
