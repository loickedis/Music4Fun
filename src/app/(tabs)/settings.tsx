import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import * as ImagePicker from "expo-image-picker";
import { Directory, File, Paths } from "expo-file-system";
import Slider from "@react-native-community/slider";
import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { dominantColors } from "../../lib/artwork";
import { SectionTitle } from "../../components/UI";
import { useStats } from "../../store/StatsContext";
import { useLibrary } from "../../store/LibraryContext";
import { useSettings } from "../../theme/SettingsContext";
import { ACCENTS, PLAYBACK_THEMES } from "../../theme/palettes";
import type { AccentId, AppearanceMode, PlaybackThemeId } from "../../lib/types";

const MODES: { id: AppearanceMode; label: string }[] = [
  { id: "dark", label: "Sombre" },
  { id: "light", label: "Clair" },
  { id: "system", label: "Système" },
];

export default function SettingsScreen() {
  const settings = useSettings();
  const { palette, accent } = settings;
  const { events, clearStats } = useStats();
  const { tracks, clearLibrary } = useLibrary();

  const confirmStats = () => {
    Alert.alert("Réinitialiser les statistiques ?", "Ton historique d'écoute sera définitivement effacé.", [
      { text: "Annuler", style: "cancel" },
      { text: "Effacer", style: "destructive", onPress: () => void clearStats() },
    ]);
  };

  const cleanupOldBackgrounds = (keepName: string) => {
    try {
      const dir = new Directory(Paths.document);
      for (const item of dir.list()) {
        if (item instanceof File && /^background.*\.jpg$/.test(item.name) && item.name !== keepName) {
          item.delete();
        }
      }
    } catch {
      // ignore
    }
  };

  const pickBackground = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Permission refusée",
        "Music4Fun a besoin d'accéder à tes photos pour choisir une image de fond.",
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsMultipleSelection: false,
    });
    if (result.canceled || result.assets.length === 0) return;
    try {
      // Nom unique à chaque choix : évite les caches (expo-image + couleurs dominantes)
      // qui gardaient l'ancienne photo et son ancienne couleur.
      const dest = new File(Paths.document, `background-${Date.now()}.jpg`);
      await new File(result.assets[0].uri).copy(dest, { overwrite: true });
      const colors = await dominantColors(dest.uri);
      settings.setBackgroundImage(dest.uri, colors ? colors[0] : null);
      cleanupOldBackgrounds(dest.name);
    } catch {
      Alert.alert("Oups", "Impossible d'utiliser cette image.");
    }
  };

  const removeBackground = () => settings.setBackgroundImage(null);

  const [opacityDraft, setOpacityDraft] = useState<number | null>(null);

  const confirmLibrary = () => {
    Alert.alert(
      "Vider la bibliothèque ?",
      `${tracks.length} titre(s) seront retirés de l'app. Les fichiers sources ne sont pas supprimés.`,
      [
        { text: "Annuler", style: "cancel" },
        { text: "Vider", style: "destructive", onPress: () => void clearLibrary() },
      ],
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: palette.text }]}>Réglages</Text>

        <SectionTitle>Thème de l&apos;application</SectionTitle>
        <View style={styles.chipRow}>
          {MODES.map((m) => (
            <TouchableOpacity
              key={m.id}
              style={[
                styles.chip,
                { backgroundColor: settings.mode === m.id ? accent : palette.surface, borderColor: palette.border },
              ]}
              onPress={() => settings.setMode(m.id)}
            >
              <Text style={{ color: settings.mode === m.id ? "#fff" : palette.textDim, fontWeight: "700", fontSize: 13 }}>
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <SectionTitle>Couleur d&apos;accent</SectionTitle>
        <View style={styles.accentRow}>
          {ACCENTS.map((a) => (
            <TouchableOpacity
              key={a.id}
              onPress={() => settings.setAccentId(a.id as AccentId)}
              style={[
                styles.accentDot,
                { backgroundColor: a.hex, borderColor: settings.accentId === a.id ? palette.text : "transparent" },
              ]}
            >
              {settings.accentId === a.id && <Ionicons name="checkmark" size={18} color="#fff" />}
            </TouchableOpacity>
          ))}
        </View>
        <View style={[styles.inlineCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.inlineTextWrap}>
            <Text style={[styles.inlineTitle, { color: palette.text }]}>Couleurs dynamiques</Text>
            <Text style={[styles.inlineSubtitle, { color: palette.textDim }]}>
              Le lecteur s&apos;accorde aux couleurs de la pochette du morceau en cours.
            </Text>
          </View>
          <Switch
            value={settings.dynamicColor}
            onValueChange={settings.setDynamicColor}
            trackColor={{ false: palette.surfaceAlt, true: accent }}
            thumbColor="#fff"
          />
        </View>

        <SectionTitle>Thème de lecture</SectionTitle>
        <View style={styles.themesGrid}>
          {PLAYBACK_THEMES.map((t) => {
            const selected = settings.playbackTheme === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                style={[styles.themeCard, { backgroundColor: palette.surface, borderColor: selected ? accent : palette.border }]}
                onPress={() => settings.setPlaybackTheme(t.id as PlaybackThemeId)}
                activeOpacity={0.8}
              >
                <View style={[styles.themeIcon, { backgroundColor: `${accent}1A` }]}>
                  <Ionicons name={t.icon as keyof typeof Ionicons.glyphMap} size={22} color={accent} />
                </View>
                <Text style={[styles.themeName, { color: palette.text }]}>{t.name}</Text>
                <Text style={[styles.themeDesc, { color: palette.textDim }]}>{t.description}</Text>
                {selected && (
                  <View style={[styles.checkBadge, { backgroundColor: accent }]}>
                    <Ionicons name="checkmark" size={12} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        <SectionTitle>Image de fond</SectionTitle>
        <View style={[styles.inlineCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.inlineTextWrap}>
            <Text style={[styles.inlineTitle, { color: palette.text }]}>Fond personnalisé</Text>
            <Text style={[styles.inlineSubtitle, { color: palette.textDim }]}>
              {settings.backgroundImage
                ? "Ton image habille toute l'app."
                : "Choisis une photo pour habiller toute l'app."}
            </Text>
          </View>
          {settings.backgroundImage ? (
            <View style={styles.bgActions}>
              <TouchableOpacity
                style={[styles.bgChange, { borderColor: accent }]}
                onPress={() => void pickBackground()}
                hitSlop={6}
              >
                <Text style={[styles.bgChangeText, { color: accent }]}>Changer</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={removeBackground} hitSlop={6}>
                <Ionicons name="trash-outline" size={19} color="#F87171" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.bgChoose, { backgroundColor: accent }]}
              onPress={() => void pickBackground()}
              hitSlop={6}
            >
              <Ionicons name="image-outline" size={15} color="#fff" />
              <Text style={styles.bgChooseText}>Choisir</Text>
            </TouchableOpacity>
          )}
        </View>

        {settings.backgroundImage ? (
          <View style={[styles.inlineCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <View style={styles.inlineTextWrap}>
              <Text style={[styles.inlineTitle, { color: palette.text }]}>Couleur de l&apos;app</Text>
              <Text style={[styles.inlineSubtitle, { color: palette.textDim }]}>
                L&apos;appli prend la couleur dominante de l&apos;image (boutons, onglets, lecteur).
              </Text>
            </View>
            <Switch
              value={settings.autoColor}
              onValueChange={settings.setAutoColor}
              trackColor={{ false: palette.surfaceAlt, true: accent }}
              thumbColor="#fff"
            />
          </View>
        ) : null}

        {settings.backgroundImage ? (
          <View
            style={[
              styles.opacityCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.opacityHead}>
              <Ionicons name="contrast-outline" size={15} color={accent} />
              <Text style={[styles.opacityLabel, { color: palette.text }]}>Présence de l&apos;image</Text>
              <Text style={[styles.opacityValue, { color: accent }]}>
                {Math.round((opacityDraft ?? settings.backgroundOpacity) * 100)} %
              </Text>
            </View>
            <Slider
              style={styles.opacitySlider}
              minimumValue={0.25}
              maximumValue={0.95}
              step={0.01}
              value={opacityDraft ?? settings.backgroundOpacity}
              onValueChange={setOpacityDraft}
              onSlidingComplete={(value) => {
                setOpacityDraft(null);
                settings.setBackgroundOpacity(value);
              }}
              minimumTrackTintColor={accent}
              maximumTrackTintColor={palette.border}
              thumbTintColor={accent}
            />
            <Text style={[styles.opacityHint, { color: palette.textDim }]}>
              À droite l&apos;image ressort davantage, à gauche l&apos;appli prend sa couleur.
            </Text>
          </View>
        ) : null}

        <SectionTitle>Données</SectionTitle>
        <View style={[styles.inlineCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.inlineTextWrap}>
            <Text style={[styles.inlineTitle, { color: palette.text }]}>Historique d&apos;écoute</Text>
            <Text style={[styles.inlineSubtitle, { color: palette.textDim }]}>
              {events.length} événement{events.length > 1 ? "s" : ""} enregistré{events.length > 1 ? "s" : ""} localement.
            </Text>
          </View>
          <TouchableOpacity onPress={confirmStats} hitSlop={6}>
            <Ionicons name="trash-outline" size={20} color="#F87171" />
          </TouchableOpacity>
        </View>
        <View style={[styles.inlineCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.inlineTextWrap}>
            <Text style={[styles.inlineTitle, { color: palette.text }]}>Bibliothèque</Text>
            <Text style={[styles.inlineSubtitle, { color: palette.textDim }]}>{tracks.length} titre(s) importé(s).</Text>
          </View>
          <TouchableOpacity onPress={confirmLibrary} hitSlop={6}>
            <Ionicons name="trash-outline" size={20} color="#F87171" />
          </TouchableOpacity>
        </View>

        <Text style={[styles.footer, { color: palette.textFaint }]}>
          {`Music4Fun v${Constants.expoConfig?.version ?? "?"} · build ${Constants.expoConfig?.android?.versionCode ?? "?"}\n100 % local, tes données ne quittent jamais ton téléphone 💜`}
        </Text>
        <View style={{ height: 140 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 130 },
  title: { fontSize: 26, fontWeight: "900", marginTop: 16, marginBottom: 8, letterSpacing: -0.5 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 13,
    borderWidth: 1,
  },
  accentRow: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginBottom: 18, paddingHorizontal: 4 },
  accentDot: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  themesGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 18 },
  themeCard: {
    width: "48%",
    flexGrow: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
    gap: 4,
  },
  themeIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  themeName: { fontSize: 14.5, fontWeight: "800" },
  themeDesc: { fontSize: 11.5, lineHeight: 15 },
  checkBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  inlineCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  bgActions: { flexDirection: "row", alignItems: "center", gap: 12 },
  bgChange: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  bgChangeText: { fontWeight: "800", fontSize: 13 },
  bgChoose: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  bgChooseText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  inlineTextWrap: { flex: 1, gap: 2 },
  inlineTitle: { fontSize: 14.5, fontWeight: "700" },
  inlineSubtitle: { fontSize: 12, lineHeight: 16 },
  footer: { textAlign: "center", fontSize: 12, marginTop: 16 },
  opacityCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    gap: 4,
  },
  opacityHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  opacityLabel: { fontSize: 14.5, fontWeight: "700", flex: 1 },
  opacityValue: { fontSize: 13, fontWeight: "800" },
  opacitySlider: { width: "100%", height: 34 },
  opacityHint: { fontSize: 11.5, lineHeight: 15 },
});
