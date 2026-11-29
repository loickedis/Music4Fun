import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { coverFor } from "../lib/covers";
import type { Track } from "../lib/types";

type Props = {
  track: Track;
  size: number;
  radius?: number;
  initialSize?: number;
};

export function Cover({ track, size, radius = 14, initialSize }: Props) {
  const cover = coverFor(track);
  return (
    <LinearGradient
      colors={cover.colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.cover, { width: size, height: size, borderRadius: radius }]}
    >
      <View style={[styles.gloss, { borderRadius: radius }]} />
      <Text style={[styles.initial, { fontSize: initialSize ?? size * 0.42 }]}>{cover.initial}</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  cover: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  gloss: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.12)",
  },
  initial: {
    color: "rgba(255,255,255,0.92)",
    fontWeight: "800",
  },
});
