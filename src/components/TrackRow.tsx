import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { formatTime } from "../lib/format";
import type { Track } from "../lib/types";
import { useSettings } from "../theme/SettingsContext";
import { Cover } from "./Cover";

type Props = {
  track: Track;
  active: boolean;
  playing: boolean;
  onPress: () => void;
  onInfo?: () => void;
  onLike?: () => void;
  trailing?: React.ReactNode;
};

export function TrackRow({ track, active, playing, onPress, onInfo, onLike, trailing }: Props) {
  const { palette, accent } = useSettings();
  // Tout s'adapte à la largeur d'écran : petit téléphone => pochette, écarts et boutons réduits.
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const veryCompact = width < 340;
  // Pochette proportionnelle à la largeur (~15 %), façon référence, avec bornes de sécurité.
  const art = Math.round(Math.min(56, Math.max(38, width * 0.15)));
  const gap = veryCompact ? 7 : compact ? 9 : 12;
  return (
    <TouchableOpacity
      style={[
        styles.row,
        { gap },
        active && { backgroundColor: palette.surfaceAlt },
        !active && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Cover track={track} size={art} radius={Math.round(art * 0.25)} />
      <View style={styles.info}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.title, compact && styles.titleCompact, { color: active ? accent : palette.text }]}
        >
          {track.title}
        </Text>
        <Text
          numberOfLines={1}
          style={[styles.artist, compact && styles.artistCompact, { color: palette.textDim }]}
        >
          {track.artist} · {track.album}
        </Text>
      </View>
      {active && playing ? (
        <View style={styles.eq}>
          {[0, 1, 2].map((i) => (
            <EqBar key={i} active={playing} index={i} color={accent} />
          ))}
        </View>
      ) : (
        <Text style={[styles.duration, { color: palette.textFaint }]}>{formatTime(track.duration)}</Text>
      )}
      {onLike && (
        <TouchableOpacity onPress={onLike} hitSlop={8} style={[styles.infoButton, compact && styles.infoButtonCompact]}>
          <Ionicons
            name={track.liked ? "heart" : "heart-outline"}
            size={compact ? 17 : 19}
            color={track.liked ? "#FB7185" : palette.textFaint}
          />
        </TouchableOpacity>
      )}
      {onInfo && (
        <TouchableOpacity onPress={onInfo} hitSlop={8} style={[styles.infoButton, compact && styles.infoButtonCompact]}>
          <Ionicons name="information-circle-outline" size={compact ? 18 : 20} color={palette.textFaint} />
        </TouchableOpacity>
      )}
      {trailing}
    </TouchableOpacity>
  );
}

const EQ_HEIGHTS = [10, 16, 8];

function EqBar({ active, index, color }: { active: boolean; index: number; color: string }) {
  const [h, setH] = React.useState(EQ_HEIGHTS[index]);
  React.useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      setH(4 + Math.random() * 16);
    }, 180 + index * 60);
    return () => clearInterval(id);
  }, [active, index]);

  return <View style={{ width: 3, borderRadius: 2, backgroundColor: color, height: h }} />;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 16,
  },
  info: { flex: 1, gap: 2 },
  title: { fontSize: 15, fontWeight: "700" },
  titleCompact: { fontSize: 13.5 },
  artist: { fontSize: 12.5 },
  artistCompact: { fontSize: 11 },
  // Colonne durée alignée à droite comme la référence (les durées se superposent verticalement).
  duration: { fontSize: 12, fontVariant: ["tabular-nums"], minWidth: 42, textAlign: "right" },
  eq: { flexDirection: "row", alignItems: "flex-end", gap: 2, height: 18 },
  infoButton: { padding: 4, marginLeft: 2 },
  infoButtonCompact: { padding: 3, marginLeft: 1 },
});
