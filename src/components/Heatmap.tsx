import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { HeatmapDay } from "../lib/stats";
import { useSettings } from "../theme/SettingsContext";

const CELL = 13;
const GAP = 3;

export function Heatmap({ days }: { days: HeatmapDay[] }) {
  const { palette, accent } = useSettings();

  const max = Math.max(10, ...days.map((d) => d.minutes));
  const columns: HeatmapDay[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    columns.push(days.slice(i, i + 7));
  }

  const monthLabels: { col: number; label: string }[] = [];
  columns.forEach((col, ci) => {
    const first = col[0];
    if (!first) return;
    if (first.date.getDate() <= 7) {
      const label = first.date.toLocaleDateString("fr-FR", { month: "short" });
      monthLabels.push({ col: ci, label });
    }
  });

  return (
    <View>
      <View style={styles.monthsRow}>
        {monthLabels.map(({ col, label }) => (
          <Text key={`${col}-${label}`} style={[styles.month, { color: palette.textFaint, left: col * (CELL + GAP) }]}>
            {label}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {columns.map((col, ci) => (
          <View key={ci} style={styles.col}>
            {col.map((day) => {
              const ratio = Math.min(1, day.minutes / max);
              const level = day.minutes === 0 ? 0 : ratio < 0.25 ? 1 : ratio < 0.5 ? 2 : ratio < 0.75 ? 3 : 4;
              const bg = level === 0 ? palette.surfaceAlt : blend(accent, level);
              return <View key={day.key} style={[styles.cell, { backgroundColor: bg }]} />;
            })}
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <Text style={[styles.legendText, { color: palette.textFaint }]}>Moins</Text>
        {[0, 1, 2, 3, 4].map((l) => (
          <View key={l} style={[styles.cell, { backgroundColor: l === 0 ? palette.surfaceAlt : blend(accent, l) }]} />
        ))}
        <Text style={[styles.legendText, { color: palette.textFaint }]}>Plus</Text>
      </View>
    </View>
  );
}

function blend(accent: string, level: number): string {
  const clean = accent.replace("#", "");
  const num = parseInt(
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean,
    16,
  );
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const mix = (channel: number) => Math.round(channel * (0.25 + level * 0.19));
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

const styles = StyleSheet.create({
  monthsRow: { height: 14, marginBottom: 2 },
  month: { position: "absolute", fontSize: 9, textTransform: "capitalize" },
  grid: { flexDirection: "row", gap: GAP },
  col: { gap: GAP },
  cell: { width: CELL, height: CELL, borderRadius: 3 },
  legend: { flexDirection: "row", alignItems: "center", gap: GAP, marginTop: 8 },
  legendText: { fontSize: 10, marginRight: 2 },
});
