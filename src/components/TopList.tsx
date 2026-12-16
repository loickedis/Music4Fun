import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { hashString, initialOf } from "../lib/format";
import type { TopEntry } from "../lib/stats";
import type { Track } from "../lib/types";
import { useSettings } from "../theme/SettingsContext";
import { Cover } from "./Cover";

const MEDALS = ["🥇", "🥈", "🥉"];

export function TopList({
  entries,
  emptyLabel,
  covers,
}: {
  entries: TopEntry[];
  emptyLabel: string;
  covers?: (entry: TopEntry) => Track | undefined;
}) {
  const { palette, accent } = useSettings();

  if (entries.length === 0) {
    return <Text style={[styles.empty, { color: palette.textFaint }]}>{emptyLabel}</Text>;
  }

  const max = entries[0].count || 1;

  return (
    <View style={styles.container}>
      {entries.map((entry, i) => (
        <View key={entry.key} style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          {covers?.(entry) ? (
            <Cover track={covers(entry)!} size={40} radius={12} />
          ) : (
            <Text style={styles.medal}>{MEDALS[i] ?? `${i + 1}.`}</Text>
          )}
          <View style={styles.info}>
            <Text numberOfLines={1} style={[styles.label, { color: palette.text }]}>
              {entry.label}
            </Text>
            <Text numberOfLines={1} style={[styles.sub, { color: palette.textDim }]}>
              {entry.sub}
            </Text>
            <View style={[styles.trackBg, { backgroundColor: palette.surfaceAlt }]}>
              <View
                style={[
                  styles.trackFill,
                  {
                    width: `${Math.max(12, Math.round((entry.count / max) * 100))}%`,
                    backgroundColor: accent,
                  },
                ]}
              />
            </View>
          </View>
          <Text style={[styles.count, { color: palette.textDim }]}>
            {entry.count} {entry.count > 1 ? "écoutes" : "écoute"}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function ArtistBubble({ name, size = 56 }: { name: string; size?: number }) {
  const seed = hashString(name);
  const hue = seed % 360;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: `hsl(${hue}, 65%, 45%)`,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: "#fff", fontWeight: "800", fontSize: size * 0.4 }}>{initialOf(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  medal: { fontSize: 18, width: 30, textAlign: "center" },
  info: { flex: 1, gap: 4 },
  label: { fontSize: 14, fontWeight: "700" },
  sub: { fontSize: 12 },
  trackBg: { height: 4, borderRadius: 2, marginTop: 4, overflow: "hidden" },
  trackFill: { height: 4, borderRadius: 2 },
  count: { fontSize: 12, fontWeight: "600" },
  empty: { fontSize: 13, paddingVertical: 8 },
});
