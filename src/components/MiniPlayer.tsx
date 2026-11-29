import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { hexToRgba } from "../lib/covers";
import type { Track } from "../lib/types";
import { useSettings } from "../theme/SettingsContext";
import { Cover } from "./Cover";

type Props = {
  track: Track | null;
  playing: boolean;
  progress: number;
  onToggle: () => void;
  onOpen: () => void;
};

export function MiniPlayer({ track, playing, progress, onToggle, onOpen }: Props) {
  const { palette, accent } = useSettings();
  const insets = useSafeAreaInsets();
  if (!track) return null;

  return (
    <TouchableOpacity
      style={[styles.wrap, { bottom: insets.bottom + 58 }]}
      activeOpacity={0.9}
      onPress={onOpen}
    >
      <View style={[styles.bar, { backgroundColor: hexToRgba(palette.isDark ? "#241F3D" : "#FFFFFF", 0.94), borderColor: palette.border }]}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.min(100, progress * 100)}%`, backgroundColor: accent }]} />
        </View>
        <Cover track={track} size={42} radius={10} />
        <View style={styles.info}>
          <Text numberOfLines={1} style={[styles.title, { color: palette.text }]}>
            {track.title}
          </Text>
          <Text numberOfLines={1} style={[styles.artist, { color: palette.textDim }]}>
            {track.artist}
          </Text>
        </View>
        <TouchableOpacity onPress={onToggle} style={[styles.button, { backgroundColor: accent }]} hitSlop={8}>
          <Text style={{ color: "#fff", fontSize: 17, fontWeight: "900" }}>{playing ? "❚❚" : "▶"}</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 12,
    right: 12,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  progressTrack: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: { height: 3 },
  info: { flex: 1, gap: 1 },
  title: { fontSize: 13.5, fontWeight: "700" },
  artist: { fontSize: 11.5 },
  button: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
});
