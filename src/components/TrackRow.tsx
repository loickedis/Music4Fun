import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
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
  return (
    <TouchableOpacity
      style={[styles.row, active && { backgroundColor: palette.surfaceAlt }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Cover track={track} size={48} radius={12} />
      <View style={styles.info}>
        <Text numberOfLines={1} style={[styles.title, { color: active ? accent : palette.text }]}>
          {track.title}
        </Text>
        <Text numberOfLines={1} style={[styles.artist, { color: palette.textDim }]}>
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
        <TouchableOpacity onPress={onLike} hitSlop={8} style={styles.infoButton}>
          <Ionicons
            name={track.liked ? "heart" : "heart-outline"}
            size={19}
            color={track.liked ? "#FB7185" : palette.textFaint}
          />
        </TouchableOpacity>
      )}
      {onInfo && (
        <TouchableOpacity onPress={onInfo} hitSlop={8} style={styles.infoButton}>
          <Ionicons name="information-circle-outline" size={20} color={palette.textFaint} />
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
  artist: { fontSize: 12.5 },
  duration: { fontSize: 12, fontVariant: ["tabular-nums"] },
  eq: { flexDirection: "row", alignItems: "flex-end", gap: 2, height: 18 },
  infoButton: { padding: 4, marginLeft: 2 },
});
