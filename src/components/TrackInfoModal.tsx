import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { formatTime } from "../lib/format";
import type { Track } from "../lib/types";
import { useSettings } from "../theme/SettingsContext";
import { Cover } from "./Cover";

type Props = {
  track: Track | null;
  onClose: () => void;
  onPlay: (track: Track) => void;
};

function artworkStatus(track: Track): string {
  if (track.artwork) return "Int\u00e9gr\u00e9e au fichier \u2728";
  if (!track.tagChecked) return "Essai en cours \u2014 relance l'app";
  if ((track.tagFails ?? 0) >= 3) return "Fichier illisible";
  return "Aucune pochette int\u00e9gr\u00e9e";
}

function sourceLabel(track: Track): string {
  if (track.uri.startsWith("content:")) return "T\u00e9l\u00e9phone (MediaStore)";
  if (track.uri.includes("/music/")) return "Copie locale";
  return "Fichier import\u00e9";
}

export function TrackInfoModal({ track, onClose, onPlay }: Props) {
  const { palette, accent } = useSettings();
  if (!track) return null;

  const added = new Date(track.addedAt).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const rows: [string, string][] = [
    ["Artiste", track.artist],
    ["Album", track.album],
    ["Durée", formatTime(track.duration)],
    ["Ajouté le", added],
    ["Pochette", artworkStatus(track)],
    ["Source", sourceLabel(track)],
  ];

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: "rgba(8,6,14,0.6)" }]}>
        <TouchableOpacity style={styles.backdropTouch} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: palette.bgElevated, borderColor: palette.border }]}>
          <View style={styles.grabber}>
            <View style={[styles.grabberBar, { backgroundColor: palette.border }]} />
          </View>
          <View style={styles.head}>
            <Cover track={track} size={92} radius={20} />
            <View style={styles.headInfo}>
              <Text numberOfLines={2} style={[styles.title, { color: palette.text }]}>
                {track.title}
              </Text>
              <Text numberOfLines={1} style={[styles.subtitle, { color: palette.textDim }]}>
                {track.artist}
              </Text>
            </View>
          </View>
          <View style={[styles.rows, { borderTopColor: palette.border }]}>
            {rows.map(([label, value]) => (
              <View key={label} style={styles.row}>
                <Text style={[styles.rowLabel, { color: palette.textFaint }]}>{label}</Text>
                <Text numberOfLines={1} style={[styles.rowValue, { color: palette.text }]}>
                  {value}
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.playButton, { backgroundColor: accent }]}
              activeOpacity={0.85}
              onPress={() => onPlay(track)}
            >
              <Ionicons name="play" size={18} color="#fff" />
              <Text style={styles.playText}>Lire</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.closeButton, { borderColor: palette.border }]}
              activeOpacity={0.85}
              onPress={onClose}
            >
              <Text style={[styles.closeText, { color: palette.textDim }]}>Fermer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end" },
  backdropTouch: { ...StyleSheet.absoluteFill },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 26,
  },
  grabber: { alignItems: "center", paddingBottom: 12 },
  grabberBar: { width: 42, height: 4, borderRadius: 2 },
  head: { flexDirection: "row", gap: 14, alignItems: "center", paddingBottom: 16 },
  headInfo: { flex: 1, gap: 4 },
  title: { fontSize: 19, fontWeight: "900", letterSpacing: -0.3 },
  subtitle: { fontSize: 14 },
  rows: { borderTopWidth: 1, paddingVertical: 6 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 9,
    gap: 12,
  },
  rowLabel: { fontSize: 13 },
  rowValue: { fontSize: 13.5, fontWeight: "700", flexShrink: 1, textAlign: "right" },
  actions: { flexDirection: "row", gap: 10, marginTop: 12 },
  playButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 15,
  },
  playText: { color: "#fff", fontWeight: "800", fontSize: 14.5 },
  closeButton: {
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: { fontWeight: "700", fontSize: 14 },
});
