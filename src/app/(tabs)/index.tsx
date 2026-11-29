import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { EmptyState } from "../../components/UI";
import { TrackRow } from "../../components/TrackRow";
import { useLibrary } from "../../store/LibraryContext";
import { usePlayer } from "../../store/PlayerContext";
import { useSettings } from "../../theme/SettingsContext";

export default function LibraryScreen() {
  const { tracks, loading, importing, importFiles } = useLibrary();
  const { currentTrack, playing, playTrack } = usePlayer();
  const { palette, accent } = useSettings();
  const [query, setQuery] = useState("");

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

  const handleImport = async () => {
    const added = await importFiles();
    if (added > 0) {
      Alert.alert(
        "Import terminé",
        `${added} titre${added > 1 ? "s" : ""} ajouté${added > 1 ? "s" : ""} à ta bibliothèque 🎉`,
      );
    }
  };

  const handlePlay = (track: (typeof tracks)[number]) => {
    playTrack(track, filtered);
    router.push("/player");
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]}>
      <View style={styles.header}>
        <View>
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
          style={[styles.importButton, { backgroundColor: accent }]}
          onPress={handleImport}
          disabled={importing}
          activeOpacity={0.8}
        >
          {importing ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Ionicons name="add-circle-outline" size={18} color="#fff" />
              <Text style={styles.importText}>Importer</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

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

      {loading ? (
        <ActivityIndicator style={styles.loader} color={accent} />
      ) : tracks.length === 0 ? (
        <EmptyState
          icon="musical-notes-outline"
          title="Ta bibliothèque est vide"
          subtitle="Appuie sur « Importer » pour ajouter des fichiers audio depuis ton téléphone. Astuce : nomme tes fichiers « Artiste - Titre.mp3 » pour que tout soit bien classé."
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TrackRow
              track={item}
              active={currentTrack?.id === item.id}
              playing={playing && currentTrack?.id === item.id}
              onPress={() => handlePlay(item)}
            />
          )}
          ListEmptyComponent={
            <EmptyState icon="search-outline" title="Aucun résultat" subtitle="Essaie un autre mot-clé." />
          }
        />
      )}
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
  },
  brand: { fontSize: 28, fontWeight: "900", letterSpacing: -0.5 },
  sub: { fontSize: 12.5, marginTop: 2 },
  importButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  importText: { color: "#fff", fontWeight: "700", fontSize: 13.5 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14 },
  loader: { marginTop: 40 },
  list: { paddingHorizontal: 12, paddingBottom: 140 },
});
