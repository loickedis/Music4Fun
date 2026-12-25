import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Track } from "../lib/types";
import { useSettings } from "../theme/SettingsContext";
import { Cover } from "./Cover";

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  const { palette } = useSettings();
  return (
    <View style={styles.titleRow}>
      <Text style={[styles.title, { color: palette.text }]}>{children}</Text>
      {action}
    </View>
  );
}

export function StatCard({ value, label, icon }: { value: string; label: string; icon: keyof typeof Ionicons.glyphMap }) {
  const { palette, accent } = useSettings();
  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={[styles.iconWrap, { backgroundColor: `${accent}22` }]}>
        <Ionicons name={icon} size={16} color={accent} />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.value, { color: palette.text }]}>{value}</Text>
      <Text style={[styles.label, { color: palette.textDim }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({ icon, title, subtitle }: { icon: keyof typeof Ionicons.glyphMap; title: string; subtitle: string }) {
  const { palette, accent } = useSettings();
  return (
    <View style={styles.emptyWrap}>
      <View style={[styles.emptyIcon, { backgroundColor: `${accent}1A` }]}>
        <Ionicons name={icon} size={34} color={accent} />
      </View>
      <Text style={[styles.emptyTitle, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.emptySubtitle, { color: palette.textDim }]}>{subtitle}</Text>
    </View>
  );
}

export function CurrentTrackBadge({ track }: { track: Track }) {
  const { palette } = useSettings();
  return (
    <View style={styles.badgeRow}>
      <Cover track={track} size={22} radius={6} initialSize={10} />
      <Text style={[styles.badgeText, { color: palette.textDim }]} numberOfLines={1}>
        {track.title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    marginTop: 4,
  },
  title: { fontSize: 17, fontWeight: "800", flexShrink: 1 },
  card: {
    flex: 1,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    gap: 4,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  value: { fontSize: 18, fontWeight: "800" },
  label: { fontSize: 11 },
  emptyWrap: { alignItems: "center", paddingVertical: 36, gap: 6 },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  emptyTitle: { fontSize: 16, fontWeight: "800" },
  emptySubtitle: { fontSize: 13, textAlign: "center", paddingHorizontal: 32, lineHeight: 19 },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  badgeText: { fontSize: 11, flexShrink: 1 },
});
