import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Heatmap } from "../../components/Heatmap";
import { TopList } from "../../components/TopList";
import { SectionTitle, StatCard } from "../../components/UI";
import { formatMinutes, pluralize } from "../../lib/format";
import { heatmapDays, periodLabel } from "../../lib/stats";
import type { Period } from "../../lib/types";
import { useStats } from "../../store/StatsContext";
import { useSettings } from "../../theme/SettingsContext";

const PERIODS: { id: Period; label: string }[] = [
  { id: "day", label: "Jour" },
  { id: "week", label: "Semaine" },
  { id: "month", label: "Mois" },
  { id: "year", label: "Année" },
];

export default function StatsScreen() {
  const { summary, events } = useStats();
  const { palette, accent } = useSettings();
  const [period, setPeriod] = useState<Period>("week");

  const data = useMemo(() => summary(period), [summary, period]);
  const heat = useMemo(() => heatmapDays(events, 13), [events]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} removeClippedSubviews={false}>
        <Text style={[styles.title, { color: palette.text }]}>Tes statistiques</Text>
        <Text style={[styles.subtitle, { color: palette.textDim }]}>Tout est calculé localement sur ton téléphone.</Text>

        <View style={[styles.segmented, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          {PERIODS.map((p) => {
            const activeState = period === p.id;
            return (
              <Pressable
                key={p.id}
                hitSlop={6}
                android_ripple={{ color: "rgba(255,255,255,0.14)", borderless: false }}
                style={({ pressed }) => [
                  styles.segment,
                  !activeState && pressed && { backgroundColor: palette.surfaceAlt },
                  activeState && { backgroundColor: accent },
                ]}
                onPress={() => setPeriod(p.id)}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: activeState ? "#fff" : palette.textDim },
                    activeState && styles.segmentTextActive,
                  ]}
                >
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.cardsRow}>
          <StatCard value={String(data.listens)} label={pluralize(data.listens, "écoute", "écoutes")} icon="play-outline" />
          <StatCard value={formatMinutes(data.minutes)} label={"d\u2019écoute"} icon="time-outline" />
          <StatCard value={String(data.distinctArtists)} label={pluralize(data.distinctArtists, "artiste", "artistes")} icon="people-outline" />
        </View>

        <SectionTitle>Top titres · {periodLabel(period)}</SectionTitle>
        <TopList entries={data.topTracks} emptyLabel="Pas encore d'écoutes sur cette période." />

        <SectionTitle>Top albums · {periodLabel(period)}</SectionTitle>
        <TopList entries={data.topAlbums} emptyLabel="Pas encore d'albums écoutés." />

        <SectionTitle>Top artistes · {periodLabel(period)}</SectionTitle>
        <TopList entries={data.topArtists} emptyLabel="Pas encore d'artistes écoutés." />

        <SectionTitle>Ton activité d’écoute (13 dernières semaines)</SectionTitle>
        <Heatmap days={heat} />

        <View style={{ height: 140 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 130 },
  title: { fontSize: 26, fontWeight: "900", marginTop: 16, letterSpacing: -0.5 },
  subtitle: { fontSize: 13, marginTop: 4, marginBottom: 16 },
  segmented: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
  },
  segment: { flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: "center" },
  segmentText: { fontSize: 13, fontWeight: "700" },
  segmentTextActive: { fontWeight: "900" },
  cardsRow: { flexDirection: "row", gap: 10, marginBottom: 20 },
});
