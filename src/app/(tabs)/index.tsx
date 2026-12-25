import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { EmptyState } from "../../components/UI";
import { TrackInfoModal } from "../../components/TrackInfoModal";
import { TrackRow } from "../../components/TrackRow";
import { Cover } from "../../components/Cover";
import { formatTime } from "../../lib/format";
import type { Track } from "../../lib/types";
import { useLibrary } from "../../store/LibraryContext";
import { usePlayer } from "../../store/PlayerContext";
import { useSettings } from "../../theme/SettingsContext";

type LibraryView = "titles" | "liked" | "albums" | "artists";

type Group = { key: string; name: string; tracks: Track[]; totalMs: number };

function groupTracks(tracks: Track[], by: "album" | "artist"): Group[] {
  const map = new Map<string, Track[]>();
  for (const track of tracks) {
    const key = (by === "album" ? track.album : track.artist) || "Inconnu";
    const list = map.get(key) ?? [];
    list.push(track);
    map.set(key, list);
  }
  return Array.from(map.entries())
    .map(([name, groupTracksList]) => ({
      key: name,
      name,
      tracks: [...groupTracksList].sort((a, b) => a.title.localeCompare(b.title)),
      totalMs: groupTracksList.reduce((acc, t) => acc + (t.duration ?? 0), 0),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export default function LibraryScreen() {
  const { tracks, loading, importing, scanning, tagging, scanProgress, toggleLike, importFiles, scanDevice } = useLibrary();
  const { currentTrack, playing, playTrack } = usePlayer();
  const { palette, accent } = useSettings();
  const { width } = useWindowDimensions();
  const groupArt = Math.round(Math.min(54, Math.max(38, width * 0.15)));
  const [query, setQuery] = useState("");
  const [view, setView] = useState<LibraryView>("titles");
  const [openGroup, setOpenGroup] = useState<Group | null>(null);
  const [infoTrack, setInfoTrack] = useState<Track | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q),
    );
  }, [tracks, query]);

  const likedTracks = useMemo(() => filtered.filter((t) => t.liked), [filtered]);
  const albumGroups = useMemo(() => groupTracks(filtered, "album"), [filtered]);
  const artistGroups = useMemo(() => groupTracks(filtered, "artist"), [filtered]);

  const visibleTracks = useMemo(() => {
    if (view === "titles") return filtered;
    if (view === "liked") return likedTracks;
    if (!openGroup) return [];
    return openGroup.tracks.filter((t) => filtered.some((f) => f.id === t.id));
  }, [view, openGroup, filtered, likedTracks]);

  const handleImport = async () => {
    const added = await importFiles();
    if (added > 0) {
      Alert.alert(
        "Import terminé",
        `${added} titre${added > 1 ? "s" : ""} ajouté${added > 1 ? "s" : ""} à ta bibliothèque 🎉`,
      );
    }
  };

  const handleScan = async () => {
    const added = await scanDevice();
    if (added > 0) {
      Alert.alert(
        "Scan terminé",
        `${added} titre${added > 1 ? "s" : ""} trouvé${added > 1 ? "s" : ""} sur ton téléphone 🎉`,
      );
    }
  };

  const handlePlay = (track: Track) => {
    playTrack(track, visibleTracks.length > 0 ? visibleTracks : filtered);
    router.push("/player");
  };

  const groupLabel = (g: Group) =>
    `${g.tracks.length} titre${g.tracks.length > 1 ? "s" : ""} · ${formatTime(g.totalMs / 1000)}`;

  const views: { id: LibraryView; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { id: "titles", label: "Titres", icon: "musical-notes-outline" },
    { id: "liked", label: "Favoris", icon: "heart-outline" },
    { id: "albums", label: "Albums", icon: "disc-outline" },
    { id: "artists", label: "Artistes", icon: "mic-outline" },
  ];

  const showGroupList = view !== "titles" && view !== "liked" && !openGroup;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.brand, { color: palette.text }]}>
            Music<Text style={{ color: accent }}>4</Text>Fun
          </Text>
          <Text style={[styles.sub, { color: palette.textDim }]}>
            {tracks.length === 0
              ? "Importe ta musique pour commencer"
              : `${tracks.length} titre${tracks.length > 1 ? "s" : ""} dans ta bibliothèque`}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.scanIcon, { borderColor: accent }]}
          onPress={handleScan}
          disabled={scanning || importing}
          activeOpacity={0.8}
        >
          {scanning ? (
            <ActivityIndicator size="small" color={accent} />
          ) : (
            <Ionicons name="scan-outline" size={20} color={accent} />
          )}
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[styles.importButton, { backgroundColor: accent }]}
        onPress={handleImport}
        disabled={importing || scanning}
        activeOpacity={0.8}
      >
        {importing ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <>
            <Ionicons name="folder-open-outline" size={18} color="#fff" />
            <Text numberOfLines={1} style={styles.importText}>
              Importer des fichiers
            </Text>
          </>
        )}
      </TouchableOpacity>

      {scanning && scanProgress ? (
        <Text style={[styles.taggingText, { color: palette.textDim }]}>
          Scan du téléphone… {scanProgress.done}/{scanProgress.total}
        </Text>
      ) : tagging ? (
        <Text style={[styles.taggingText, { color: palette.textDim }]}>
          Extraction des pochettes… {tagging.done}/{tagging.total}
        </Text>
      ) : null}

      <View style={[styles.search, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Ionicons name="search" size={16} color={palette.textFaint} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Rechercher un titre, artiste, album…"
          placeholderTextColor={palette.textFaint}
          style={[styles.searchInput, { color: palette.text }]}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery("")} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={palette.textFaint} />
          </TouchableOpacity>
        )}
      </View>

      {/* Segmented control : les onglets se partagent la largeur, jamais coupés ni scrollés. */}
      <View
        style={[
          styles.viewSwitch,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        {views.map((v) => {
          const selected = view === v.id;
          return (
            <TouchableOpacity
              key={v.id}
              style={[styles.viewChip, selected && { backgroundColor: accent }]}
              onPress={() => {
                setView(v.id);
                setOpenGroup(null);
              }}
              activeOpacity={0.8}
            >
              <Ionicons name={v.icon} size={13} color={selected ? "#fff" : palette.textDim} />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                style={[styles.viewChipText, { color: selected ? "#fff" : palette.textDim }]}
              >
                {v.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} color={accent} />
      ) : view === "liked" && likedTracks.length === 0 ? (
        <EmptyState
          icon="heart-outline"
          title="Aucun favori"
          subtitle="Touche le cœur d'un morceau pour le retrouver ici."
        />
      ) : tracks.length === 0 ? (
        <ScrollView contentContainerStyle={styles.emptyScroll}>
        <EmptyState
          icon="musical-notes-outline"
          title="Ta bibliothèque est vide"
          subtitle="Au premier lancement, autorise l'accès aux fichiers audio : toute la musique de ton téléphone (avec pochettes, artistes et albums) s'affiche automatiquement. « Importer des fichiers » pour ajouter manuellement."
        />
        </ScrollView>
      ) : showGroupList ? (
        <FlatList
          data={view === "albums" ? albumGroups : artistGroups}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.groupRow, { backgroundColor: palette.surface, borderColor: palette.border }]}
              activeOpacity={0.8}
              onPress={() => setOpenGroup(item)}
            >
              <Cover track={item.tracks[0]} size={groupArt} radius={Math.round(groupArt * 0.26)} />
              <View style={styles.groupInfo}>
                <Text numberOfLines={1} style={[styles.groupName, { color: palette.text }]}>
                  {item.name}
                </Text>
                <Text numberOfLines={1} style={[styles.groupMeta, { color: palette.textDim }]}>
                  {groupLabel(item)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={palette.textFaint} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <EmptyState icon="search-outline" title="Aucun résultat" subtitle="Essaie un autre mot-clé." />
          }
        />
      ) : (
        <FlatList
          data={visibleTracks}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TrackRow
              track={item}
              active={currentTrack?.id === item.id}
              playing={playing && currentTrack?.id === item.id}
              onPress={() => handlePlay(item)}
              onLike={() => toggleLike(item.id)}
              onInfo={() => setInfoTrack(item)}
            />
          )}
          ListHeaderComponent={
            openGroup ? (
              <TouchableOpacity
                style={styles.backRow}
                onPress={() => setOpenGroup(null)}
                activeOpacity={0.7}
              >
                <Ionicons name="chevron-back" size={18} color={accent} />
                <Text style={[styles.backText, { color: accent }]}>
                  {view === "albums" ? "Tous les albums" : "Tous les artistes"}
                </Text>
              </TouchableOpacity>
            ) : undefined
          }
          ListHeaderComponentStyle={openGroup ? styles.backWrap : undefined}
          ListEmptyComponent={
            <EmptyState icon="search-outline" title="Aucun résultat" subtitle="Essaie un autre mot-clé." />
          }
        />
      )}

      <TrackInfoModal
        track={infoTrack}
        onClose={() => setInfoTrack(null)}
        onToggleLike={(track) => toggleLike(track.id)}
        onPlay={(track) => {
          setInfoTrack(null);
          handlePlay(track);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 10,
  },
  headerText: { flex: 1 },
  brand: { fontSize: 24, fontWeight: "900", letterSpacing: -0.4 },
  sub: { fontSize: 11.5, marginTop: 2 },
  scanIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  importButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginHorizontal: 20,
    marginBottom: 7,
    paddingVertical: 10,
    borderRadius: 13,
  },
  importText: { color: "#fff", fontWeight: "800", fontSize: 13.5 },
  taggingText: { fontSize: 12, fontWeight: "600", paddingHorizontal: 20, marginBottom: 8 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 13.5 },
  viewSwitch: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  viewChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 8,
  },
  viewChipText: { fontSize: 12.5, fontWeight: "700" },
  groupRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 8,
  },
  groupInfo: { flex: 1, gap: 2 },
  groupName: { fontSize: 15.5, fontWeight: "800" },
  groupMeta: { fontSize: 12.5 },
  backWrap: { paddingBottom: 6 },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  backText: { fontSize: 14, fontWeight: "700" },
  emptyScroll: { paddingBottom: 180 },
  loader: { marginTop: 40 },
  list: { paddingHorizontal: 12, paddingBottom: 180 },
});
