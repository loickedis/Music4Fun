export type Track = {
  id: string;
  title: string;
  artist: string;
  album: string;
  uri: string;
  duration: number | null;
  artwork?: string | null;
  tagChecked?: boolean;
  tagFails?: number;
  tagDetail?: string;
  artTried?: boolean;
  liked?: boolean;
  addedAt: number;
};

export type PlayEvent = {
  id: string;
  t: string;
  ms: number;
  trackId: string;
  title: string;
  artist: string;
  album: string;
};

export type Period = "day" | "week" | "month" | "year";

export type Playlist = {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
};

export type AppearanceMode = "dark" | "light" | "system";

export type PlaybackThemeId = "neon" | "glass" | "minimal" | "retro";

export type AccentId = "violet" | "sunset" | "ocean" | "lime" | "gold";
