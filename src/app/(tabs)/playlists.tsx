import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { TrackInfoModal } from "../../components/TrackInfoModal";
import { EmptyState } from "../../components/UI";
import { TrackRow } from "../../components/TrackRow";
import { formatTime } from "../../lib/format";
import type { Playlist, Track } from "../../lib/types";
import { useLibrary } from "../../store/LibraryContext";
import { usePlayer } from "../../store/PlayerContext";
import { usePlaylists } from "../../store/PlaylistsContext";
import { useSettings } from "../../theme/SettingsContext";

export default function PlaylistsScreen() {
  const { palette, accent } = useSettings();
  const { tracks, toggleLike } = useLibrary();
  const { playTrack, currentTrack, playing } = usePlayer();
  const { playlists, createPlaylist, deletePlaylist, addTrackTo, removeTrackFrom } = usePlaylists();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [openId, setOpenId] = useState<string | null>(null);
  const [creatorVisible, setCreatorVisible] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [infoTrack, setInfoTrack] = useState<Track | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const open = useMemo(
    () => playlists.find((p) => p.id === openId) ?? null,
    [playlists, openId],
  );

  const resolved = useMemo((): Track[] => {
    if (!open) return [];
    const map = new Map(tracks.map((t) => [t.id, t]));
    return open.trackIds.map((id) => map.get(id)).filter((t): t is Track => Boolean(t));
  }, [open, tracks]);

  const openPicker = () => {
    setPicked([]);
    setPickerQuery("");
    setPickerVisible(true);
  };

  const available = useMemo((): Track[] => {
    if (!open) return [];
    const inList = new Set(open.trackIds);
    const q = pickerQuery.trim().toLowerCase();
    return tracks
      .filter((t) => !inList.has(t.id))
      .filter((t) => !q || t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q));
  }, [open, tracks, pickerQuery]);

  const togglePick = (id: string) =>
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const confirmAdd = () => {
    if (!open || picked.length === 0) return;
    picked.forEach((id) => addTrackTo(open.id, id));
    setPicked([]);
    setPickerQuery("");
    setPickerVisible(false);
  };

  const submitCreate = () => {
    const name = draftName.trim();
    if (!name) return;
    const id = createPlaylist(name);
    setDraftName("");
    setCreatorVisible(false);
    setOpenId(id);
    // Ajouter directement les titres à la playlist créée.
    setPicked([]);
    setPickerQuery("");
    setPickerVisible(true);
  };

  const confirmDelete = (playlist: Playlist) => {
    Alert.alert(`Supprimer « ${playlist.name} » ?`, "Les titres restent dans ta bibliothèque.", [
      { text: "Annuler", style: "cancel" },
      { text: "Supprimer", style: "destructive", onPress: () => { deletePlaylist(playlist.id); setOpenId(null); } },
    ]);
  };

  const playAll = (list: Track[]) => {
    if (list.length === 0) return;
    playTrack(list[0], list);
    router.push("/player");
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={["top"]}>
      {open ? (
        <FlatList
          data={resolved}
          keyExtractor={(t) => t.id}
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            <View>
              <View style={styles.headRow}>
                <TouchableOpacity
                  style={[styles.backButton, { borderColor: palette.border }]}
                  onPress={() => setOpenId(null)}
                  hitSlop={8}
                >
                  <Ionicons name="chevron-back" size={22} color={palette.text} />
                </TouchableOpacity>
                <Text numberOfLines={1} style={[styles.title, { color: palette.text }]}>
                  {open.name}
                </Text>
                <TouchableOpacity onPress={() => confirmDelete(open)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={20} color="#F87171" />
                </TouchableOpacity>
              </View>
              {resolved.length > 0 ? (
                <View style={styles.headMeta}>
                  <Text style={[styles.meta, { color: palette.textDim }]}>
                    {resolved.length} titre{resolved.length > 1 ? "s" : ""} ·{" "}
                    {formatTime(resolved.reduce((sum, t) => sum + (t.duration ?? 0), 0))}
                  </Text>
                  <View style={styles.headActions}>
                    <TouchableOpacity
                      style={[styles.pickAdd, { borderColor: accent }]}
                      activeOpacity={0.85}
                      onPress={openPicker}
                      hitSlop={6}
                    >
                      <Ionicons name="add" size={15} color={accent} />
                      <Text style={[styles.pickAddText, { color: accent }]}>Ajouter</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.playAll, { backgroundColor: accent }]}
                      activeOpacity={0.85}
                      onPress={() => playAll(resolved)}
                    >
                      <Ionicons name="play" size={15} color="#fff" />
                      <Text style={styles.playAllText}>Tout lire</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}
            </View>
          }
          renderItem={({ item }) => (
            <TrackRow
              track={item}
              active={currentTrack?.id === item.id}
              playing={playing}
              onPress={() => {
                playTrack(item, resolved);
                router.push("/player");
              }}
              onInfo={() => setInfoTrack(item)}
              onLike={() => toggleLike(item.id)}
              trailing={
                <TouchableOpacity
                  style={styles.removeTrack}
                  onPress={() => removeTrackFrom(open.id, item.id)}
                  hitSlop={6}
                >
                  <Ionicons name="close" size={16} color={palette.textFaint} />
                </TouchableOpacity>
              }
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <EmptyState
                icon="add-circle-outline"
                title="Playlist vide"
                subtitle="Ajoute directement les titres que tu veux ici."
              />
              <TouchableOpacity
                style={[styles.emptyAdd, { backgroundColor: accent }]}
                activeOpacity={0.85}
                onPress={openPicker}
              >
                <Ionicons name="add" size={17} color="#fff" />
                <Text style={styles.emptyAddText}>Ajouter des titres</Text>
              </TouchableOpacity>
            </View>
          }
          ListFooterComponent={<View style={{ height: 180 }} />}
        />
      ) : (
        <FlatList
          data={playlists}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            <View style={styles.headRow}>
              <Text style={[styles.title, { color: palette.text }]}>Playlists</Text>
              <TouchableOpacity
                style={[styles.newButton, { borderColor: accent }]}
                activeOpacity={0.8}
                onPress={() => {
                  setDraftName("");
                  setCreatorVisible(true);
                }}
              >
                <Ionicons name="add" size={17} color={accent} />
                <Text style={[styles.newButtonText, { color: accent }]}>Nouvelle</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
              activeOpacity={0.8}
              onPress={() => setOpenId(item.id)}
            >
              <View style={[styles.cardIcon, { backgroundColor: `${accent}1A` }]}>
                <Ionicons name="musical-notes" size={20} color={accent} />
              </View>
              <View style={styles.cardInfo}>
                <Text numberOfLines={1} style={[styles.cardName, { color: palette.text }]}>
                  {item.name}
                </Text>
                <Text style={[styles.cardMeta, { color: palette.textDim }]}>
                  {item.trackIds.length} titre{item.trackIds.length > 1 ? "s" : ""}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={palette.textFaint} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="musical-notes-outline"
              title="Aucune playlist"
              subtitle="Crée ta première playlist et regroupe tes morceaux comme tu veux."
            />
          }
          ListFooterComponent={<View style={{ height: 180 }} />}
        />
      )}

      <TrackInfoModal
        track={infoTrack}
        onClose={() => setInfoTrack(null)}
        onPlay={(track) => {
          setInfoTrack(null);
          playTrack(track, resolved);
          router.push("/player");
        }}
        onToggleLike={(track) => toggleLike(track.id)}
      />

      <Modal visible={pickerVisible} transparent animationType="slide" onRequestClose={() => setPickerVisible(false)}>
        <KeyboardAvoidingView
          style={styles.creatorBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <TouchableOpacity style={styles.backdropTouch} activeOpacity={1} onPress={() => setPickerVisible(false)} />
          <View
            style={[
              styles.pickerSheet,
              {
                backgroundColor: palette.bgElevated,
                borderColor: palette.border,
                marginTop: insets.top + 16,
                marginBottom: insets.bottom + 12,
              },
            ]}
          >
            <Text style={[styles.pickerTitle, { color: palette.text }]}>Ajouter des titres</Text>
            <TextInput
              value={pickerQuery}
              onChangeText={setPickerQuery}
              placeholder="Rechercher un titre ou un artiste…"
              placeholderTextColor={palette.textFaint}
              style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }]}
              maxLength={60}
            />
            <FlatList
              data={available}
              keyExtractor={(t) => t.id}
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const isPicked = picked.includes(item.id);
                return (
                  <TouchableOpacity
                    style={[styles.pickerRow, { borderColor: isPicked ? accent : palette.border }]}
                    activeOpacity={0.7}
                    onPress={() => togglePick(item.id)}
                  >
                    <View style={[styles.pickerIcon, { backgroundColor: `${accent}1A` }]}>
                      <Ionicons name="musical-note" size={16} color={accent} />
                    </View>
                    <View style={styles.pickerInfo}>
                      <Text numberOfLines={1} style={[styles.pickerName, { color: palette.text }]}>
                        {item.title}
                      </Text>
                      <Text numberOfLines={1} style={[styles.pickerArtist, { color: palette.textDim }]}>
                        {item.artist}
                      </Text>
                    </View>
                    {isPicked ? (
                      <View style={[styles.pickCheck, { backgroundColor: accent }]}>
                        <Ionicons name="checkmark" size={15} color="#fff" />
                      </View>
                    ) : (
                      <Ionicons name="add" size={18} color={palette.textFaint} />
                    )}
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <Text style={[styles.pickerEmpty, { color: palette.textDim }]}>
                  {pickerQuery ? "Aucun titre trouvé." : "Tous les titres de ta bibliothèque sont déjà dans cette playlist."}
                </Text>
              }
            />
            <View style={styles.pickerActions}>
              <TouchableOpacity
                style={[styles.creatorCancel, { borderColor: palette.border }]}
                onPress={() => setPickerVisible(false)}
              >
                <Text style={[styles.creatorCancelText, { color: palette.textDim }]}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.creatorOk, { backgroundColor: picked.length > 0 ? accent : palette.surfaceAlt }]}
                disabled={picked.length === 0}
                onPress={confirmAdd}
              >
                <Text style={[styles.creatorOkText, { color: picked.length > 0 ? "#fff" : palette.textFaint }]}>
                  {picked.length > 0 ? `Ajouter ${picked.length} titre${picked.length > 1 ? "s" : ""}` : "Ajouter"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={creatorVisible} transparent animationType="fade" onRequestClose={() => setCreatorVisible(false)}>
        <KeyboardAvoidingView
          style={styles.creatorBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <TouchableOpacity style={styles.backdropTouch} activeOpacity={1} onPress={() => setCreatorVisible(false)} />
          <View style={[styles.creatorCard, { backgroundColor: palette.bgElevated, borderColor: palette.border }]}>
            <Text style={[styles.creatorTitle, { color: palette.text }]}>Nouvelle playlist</Text>
            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Nom de la playlist"
              placeholderTextColor={palette.textFaint}
              style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }]}
              autoFocus
              maxLength={60}
              onSubmitEditing={submitCreate}
            />
            <View style={styles.creatorActions}>
              <TouchableOpacity
                style={[styles.creatorCancel, { borderColor: palette.border }]}
                onPress={() => setCreatorVisible(false)}
              >
                <Text style={[styles.creatorCancelText, { color: palette.textDim }]}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.creatorOk, { backgroundColor: draftName.trim() ? accent : palette.surfaceAlt }]}
                disabled={!draftName.trim()}
                onPress={submitCreate}
              >
                <Text style={[styles.creatorOkText, { color: draftName.trim() ? "#fff" : palette.textFaint }]}>Créer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 130 },
  headRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 16,
    marginBottom: 16,
  },
  title: { fontSize: 26, fontWeight: "900", letterSpacing: -0.5, flex: 1 },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  newButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1.5,
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  newButtonText: { fontWeight: "800", fontSize: 13.5 },
  headMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    gap: 8,
  },
  headActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  pickAdd: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 13,
    borderWidth: 1.5,
  },
  pickAddText: { fontWeight: "800", fontSize: 13.5 },
  meta: { fontSize: 13 },
  playAll: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 13,
  },
  playAllText: { color: "#fff", fontWeight: "800", fontSize: 13.5 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 9,
  },
  cardIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  cardInfo: { flex: 1, gap: 2 },
  cardName: { fontSize: 15, fontWeight: "800" },
  cardMeta: { fontSize: 12.5 },
  removeTrack: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  creatorBackdrop: { flex: 1, justifyContent: "center", backgroundColor: "rgba(8,6,14,0.6)" },
  backdropTouch: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  creatorCard: {
    marginHorizontal: 28,
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  creatorTitle: { fontSize: 17, fontWeight: "900" },
  input: {
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
  },
  creatorActions: { flexDirection: "row", gap: 10 },
  emptyWrap: { alignItems: "center", marginTop: 8 },
  emptyAdd: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 4,
  },
  emptyAddText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  pickerSheet: {
    flex: 1,
    marginHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  pickerTitle: { fontSize: 17, fontWeight: "900" },
  pickerList: { flex: 1 },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 7,
  },
  pickerIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerInfo: { flex: 1, gap: 1 },
  pickerName: { fontSize: 14, fontWeight: "700" },
  pickerArtist: { fontSize: 12 },
  pickCheck: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerEmpty: { fontSize: 13.5, textAlign: "center", paddingVertical: 20 },
  pickerActions: { flexDirection: "row", gap: 10 },
  creatorCancel: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: "center",
  },
  creatorCancelText: { fontWeight: "700", fontSize: 14 },
  creatorOk: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 13,
    alignItems: "center",
  },
  creatorOkText: { fontWeight: "800", fontSize: 14 },
});
