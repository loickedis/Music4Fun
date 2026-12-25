import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatTime } from "../lib/format";
import type { Track } from "../lib/types";
import { usePlaylists } from "../store/PlaylistsContext";
import { useSettings } from "../theme/SettingsContext";
import { Cover } from "./Cover";

type Props = {
  track: Track | null;
  onClose: () => void;
  onPlay: (track: Track) => void;
  onToggleLike?: (track: Track) => void;
};

function artworkStatus(track: Track): string {
  const extra = track.tagDetail ? ` (${track.tagDetail})` : "";
  if (track.artwork) return "Intégrée au fichier ✨";
  if (!track.tagChecked) return `Essai en cours — relance l'app${extra}`;
  if ((track.tagFails ?? 0) >= 3) return `Fichier illisible${extra}`;
  return `Aucune pochette intégrée${extra}`;
}

function sourceLabel(track: Track): string {
  if (track.uri.startsWith("content:")) return "Téléphone (MediaStore)";
  if (track.uri.includes("/music/")) return "Copie locale";
  return "Fichier importé";
}

export function TrackInfoModal({ track, onClose, onPlay, onToggleLike }: Props) {
  const { palette, accent } = useSettings();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sheetBottom = 16 + insets.bottom;
  const sheetMax = Math.min(height * 0.82, height - insets.top - sheetBottom - 24);
  const artSize = Math.round(Math.min(80, Math.max(58, width * 0.22)));
  const { playlists, addTrackTo, createPlaylist } = usePlaylists();
  const [chooserVisible, setChooserVisible] = useState(false);
  const [quickName, setQuickName] = useState("");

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

  const closeAll = () => {
    setChooserVisible(false);
    setQuickName("");
    onClose();
  };

  const quickCreate = () => {
    const name = quickName.trim();
    if (!name) return;
    createPlaylist(name, [track.id]);
    setQuickName("");
    setChooserVisible(false);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={closeAll}>
      <View style={[styles.backdrop, { backgroundColor: "rgba(8,6,14,0.6)" }]}>
        <TouchableOpacity style={styles.backdropTouch} activeOpacity={1} onPress={closeAll} />
        <View style={[styles.sheet, { backgroundColor: palette.bgElevated, borderColor: palette.border, paddingBottom: sheetBottom }]}>
          {/* Scrollable si la fiche dépasse la hauteur de l'écran : plus rien n'est jamais coupé. */}
          <ScrollView showsVerticalScrollIndicator={false} bounces={false} style={{ maxHeight: Math.round(sheetMax) }}>
          <View style={styles.grabber}>
            <View style={[styles.grabberBar, { backgroundColor: palette.border }]} />
          </View>
          <View style={styles.head}>
            <Cover track={track} size={artSize} radius={Math.round(artSize * 0.22)} />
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
                <Text numberOfLines={2} style={[styles.rowValue, { color: palette.text }]}>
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
              style={[styles.likeButton, { borderColor: track.liked ? "#FB7185" : palette.border }]}
              activeOpacity={0.85}
              onPress={() => onToggleLike?.(track)}
            >
              <Ionicons
                name={track.liked ? "heart" : "heart-outline"}
                size={19}
                color={track.liked ? "#FB7185" : palette.textDim}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.closeButton, { borderColor: palette.border }]}
              activeOpacity={0.85}
              onPress={closeAll}
            >
              <Text style={[styles.closeText, { color: palette.textDim }]}>Fermer</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[styles.playlistButton, { borderColor: accent }]}
            activeOpacity={0.85}
            onPress={() => setChooserVisible(true)}
          >
            <Ionicons name="add-circle-outline" size={17} color={accent} />
            <Text style={[styles.playlistButtonText, { color: accent }]}>Ajouter à une playlist</Text>
          </TouchableOpacity>
          </ScrollView>
        </View>
      </View>

      <Modal visible={chooserVisible} transparent animationType="slide" onRequestClose={() => setChooserVisible(false)}>
        <KeyboardAvoidingView
          style={[styles.backdrop, { backgroundColor: "rgba(8,6,14,0.6)" }]}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <TouchableOpacity style={styles.backdropTouch} activeOpacity={1} onPress={() => setChooserVisible(false)} />
          <View style={[styles.sheet, { backgroundColor: palette.bgElevated, borderColor: palette.border, paddingBottom: sheetBottom }]}>
            <View style={styles.grabber}>
              <View style={[styles.grabberBar, { backgroundColor: palette.border }]} />
            </View>
            <Text style={[styles.chooserTitle, { color: palette.text }]}>Ajouter à une playlist</Text>
            <ScrollView
              style={{ maxHeight: Math.min(260, Math.round(height * 0.35)) }}
              contentContainerStyle={styles.chooserList}
              keyboardShouldPersistTaps="handled"
            >
              {playlists.length === 0 ? (
                <Text style={[styles.chooserEmpty, { color: palette.textDim }]}>
                  Aucune playlist pour l&apos;instant — crée-la ci-dessous.
                </Text>
              ) : (
                playlists.map((p) => {
                  const already = p.trackIds.includes(track.id);
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.chooserRow, { borderColor: palette.border }]}
                      activeOpacity={0.75}
                      onPress={() => {
                        addTrackTo(p.id, track.id);
                        setChooserVisible(false);
                      }}
                    >
                      <Ionicons name="musical-notes" size={17} color={accent} />
                      <Text numberOfLines={1} style={[styles.chooserName, { color: palette.text }]}>
                        {p.name}
                      </Text>
                      {already ? (
                        <Ionicons name="checkmark" size={17} color={accent} />
                      ) : (
                        <Ionicons name="add" size={17} color={palette.textFaint} />
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
            <View style={styles.quickRow}>
              <TextInput
                value={quickName}
                onChangeText={setQuickName}
                placeholder="Ou crée une nouvelle playlist…"
                placeholderTextColor={palette.textFaint}
                style={[styles.quickInput, { backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }]}
                maxLength={60}
                onSubmitEditing={quickCreate}
              />
              <TouchableOpacity
                style={[styles.quickOk, { backgroundColor: quickName.trim() ? accent : palette.surfaceAlt }]}
                disabled={!quickName.trim()}
                onPress={quickCreate}
              >
                <Ionicons name="checkmark" size={17} color={quickName.trim() ? "#fff" : palette.textFaint} />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    paddingTop: 8,
    paddingBottom: 20,
  },
  grabber: { alignItems: "center", paddingBottom: 10 },
  grabberBar: { width: 42, height: 4, borderRadius: 2 },
  head: { flexDirection: "row", gap: 12, alignItems: "center", paddingBottom: 14 },
  headInfo: { flex: 1, gap: 3 },
  title: { fontSize: 17, fontWeight: "900", letterSpacing: -0.3 },
  subtitle: { fontSize: 13 },
  rows: { borderTopWidth: 1, paddingVertical: 5 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    gap: 12,
  },
  rowLabel: { fontSize: 12.5 },
  rowValue: { fontSize: 13, fontWeight: "700", flexShrink: 1, textAlign: "right" },
  actions: { flexDirection: "row", gap: 10, marginTop: 10 },
  playButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 46,
    borderRadius: 14,
  },
  playText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  likeButton: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  closeButton: {
    paddingHorizontal: 18,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: { fontWeight: "700", fontSize: 13.5 },
  playlistButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 44,
    borderRadius: 14,
    borderWidth: 1.5,
    marginTop: 8,
  },
  playlistButtonText: { fontWeight: "800", fontSize: 14 },
  chooserTitle: { fontSize: 16, fontWeight: "900", paddingBottom: 12 },
  chooserList: { gap: 8 },
  chooserEmpty: { fontSize: 13.5, paddingBottom: 6 },
  chooserRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderRadius: 13,
    borderWidth: 1,
  },
  chooserName: { flex: 1, fontSize: 14, fontWeight: "700" },
  quickRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  quickInput: {
    flex: 1,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  quickOk: {
    width: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
});
