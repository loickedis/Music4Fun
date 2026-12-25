import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Animated, Easing, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Cover } from "../components/Cover";
import { Visualizer } from "../components/Visualizer";
import { hexToRgba } from "../lib/covers";
import { shade } from "../lib/artwork";
import { formatTime } from "../lib/format";
import type { Track } from "../lib/types";
import { usePlayer } from "../store/PlayerContext";
import { useSettings } from "../theme/SettingsContext";
import { useTrackColors } from "../theme/useTrackColors";
import type { Palette } from "../theme/palettes";

// Pochette : ~2/3 de la largeur, bornée à 34 % de la hauteur. Mode compact sous 380 de large.
// Recalculé à chaque changement de taille (rotation, écran partagé, pliable).
function usePlayerLayout() {
  const { width, height } = useWindowDimensions();
  return {
    art: Math.min(Math.max(150, Math.min(300, Math.round(width * 0.68))), Math.round(height * 0.34)),
    compact: width < 380,
  };
}

const SLEEP_OPTIONS = [5, 15, 30, 60];

export default function PlayerScreen() {
  const { palette, accent, playbackTheme, dynamicColor } = useSettings();
  const { currentTrack } = usePlayer();

  if (!currentTrack) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]}>
        <View style={styles.noTrack}>
          <Ionicons name="musical-notes-outline" size={40} color={palette.textFaint} />
          <Text style={{ color: palette.textDim, marginTop: 12 }}>Aucun morceau en lecture</Text>
          <TouchableOpacity style={[styles.emptyButton, { backgroundColor: accent }]} onPress={() => router.back()}>
            <Text style={{ color: "#fff", fontWeight: "700" }}>Retour à la bibliothèque</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return <PlayerBody dynamicColor={dynamicColor} accent={accent} palette={palette} playbackTheme={playbackTheme} />;
}

function PlayerBody({
  dynamicColor,
  accent,
  palette,
  playbackTheme,
}: {
  dynamicColor: boolean;
  accent: string;
  palette: Palette;
  playbackTheme: string;
}) {
  const player = usePlayer();
  const track = player.currentTrack as Track;
  const colors = useTrackColors(track, dynamicColor, accent);

  const shared: ChromeProps = {
    track,
    playing: player.playing,
    currentTime: player.currentTime,
    duration: player.duration,
    loop: player.loop,
    shuffle: player.shuffle,
    sleepRemaining: player.sleepRemaining,
    onToggle: player.toggle,
    onNext: player.next,
    onPrev: player.prev,
    onSeek: player.seek,
    onToggleLoop: player.toggleLoop,
    onToggleShuffle: player.toggleShuffle,
    onSetSleep: player.setSleepTimer,
    onClose: () => router.back(),
    palette,
    accent,
    c1: colors[0],
    c2: colors[1],
  };

  if (playbackTheme === "minimal") return <MinimalBody {...shared} />;
  if (playbackTheme === "retro") return <RetroBody {...shared} />;
  if (playbackTheme === "glass") return <GlassBody {...shared} />;
  return <NeonBody {...shared} />;
}

type ChromeProps = {
  track: Track;
  playing: boolean;
  currentTime: number;
  duration: number;
  loop: boolean;
  shuffle: boolean;
  sleepRemaining: number | null;
  onToggle: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (s: number) => void;
  onToggleLoop: () => void;
  onToggleShuffle: () => void;
  onSetSleep: (m: number | null) => void;
  onClose: () => void;
  palette: Palette;
  accent: string;
  c1: string;
  c2: string;
};

function SecondaryRow(props: ChromeProps & { panelStyle?: object }) {
  const { compact } = usePlayerLayout();
  return (
    <View style={[styles.secondaryRow, compact && styles.secondaryRowCompact, props.panelStyle]}>
      <ChipToggle label="Aléatoire" icon="shuffle" active={props.shuffle} color={props.c1} onPress={props.onToggleShuffle} />
      <SleepChip remaining={props.sleepRemaining} onSet={props.onSetSleep} color={props.c1} palette={props.palette} />
      <ChipToggle label="Boucle" icon="repeat" active={props.loop} color={props.c1} onPress={props.onToggleLoop} />
    </View>
  );
}

function NeonBody(props: ChromeProps) {
  const { art: ART } = usePlayerLayout();
  const { palette } = props;
  return (
    <LinearGradient colors={[shade(props.c1, -0.68), shade(props.c2, -0.8), palette.bg]} style={styles.fill}>
      <SafeAreaView style={styles.fill}>
        <PlayerChrome {...props}>
          <View style={styles.artworkShadow}>
            <Cover track={props.track} size={ART} radius={28} />
          </View>
          <Visualizer active={props.playing} color={props.c1} />
        </PlayerChrome>
        <SecondaryRow {...props} />
      </SafeAreaView>
    </LinearGradient>
  );
}

function GlassBody(props: ChromeProps) {
  const { art: ART } = usePlayerLayout();
  const { palette } = props;
  const panel = {
    backgroundColor: palette.isDark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.45)",
    borderColor: "rgba(255,255,255,0.18)",
  };
  return (
    <LinearGradient colors={[props.c2, shade(props.c1, -0.72), palette.bg]} style={styles.fill}>
      <View style={[styles.glassVeil, { backgroundColor: palette.isDark ? "rgba(10,8,16,0.30)" : "rgba(255,255,255,0.12)" }]} />
      <SafeAreaView style={styles.fill}>
        <PlayerChrome {...props} panelStyle={panel}>
          <Cover track={props.track} size={ART} radius={32} />
          <Visualizer active={props.playing} color={hexToRgba(palette.text, 0.55)} barWidth={4} height={44} />
        </PlayerChrome>
        <SecondaryRow {...props} panelStyle={[styles.glassPanel, panel]} />
      </SafeAreaView>
    </LinearGradient>
  );
}

function MinimalBody(props: ChromeProps) {
  const { palette, accent } = props;
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: palette.bg }]}>
      <PlayerChrome {...props} flat>
        <View style={{ flexDirection: "row", gap: 16, alignItems: "center", width: "100%" }}>
          <Cover track={props.track} size={104} radius={16} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text numberOfLines={2} style={{ color: palette.text, fontSize: 20, fontWeight: "800", letterSpacing: -0.3 }}>
              {props.track.title}
            </Text>
            <Text numberOfLines={1} style={{ color: palette.textDim, fontSize: 14 }}>
              {props.track.artist} · {props.track.album}
            </Text>
          </View>
        </View>
      </PlayerChrome>
      <SecondaryRow {...props} panelStyle={{ justifyContent: "flex-start" }} />
      {props.playing && <Visualizer active={props.playing} color={accent} height={40} barWidth={4} />}
      <View style={{ height: 16 }} />
    </SafeAreaView>
  );
}

function RetroBody(props: ChromeProps) {
  const { art: ART } = usePlayerLayout();
  const { palette } = props;
  const spin = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    if (props.playing) {
      const anim = Animated.loop(
        Animated.timing(spin, { toValue: 1, duration: 6000, easing: Easing.linear, useNativeDriver: true }),
      );
      anim.start();
      return () => anim.stop();
    }
  }, [props.playing, spin]);

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: palette.isDark ? "#170F0A" : "#FBF3EA" }]}>
      <PlayerChrome {...props} flat>
        <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }}>
          <LinearGradient
            colors={["#2A1B12", "#1A100A"]}
            style={{ width: ART * 0.86, height: ART * 0.86, borderRadius: ART * 0.43, alignItems: "center", justifyContent: "center" }}
          >
            <Cover track={props.track} size={ART * 0.34} radius={ART * 0.17} />
            <View style={{ position: "absolute", width: 10, height: 10, borderRadius: 5, backgroundColor: "#0B0910" }} />
          </LinearGradient>
        </Animated.View>
      </PlayerChrome>
      <SecondaryRow {...props} panelStyle={{ justifyContent: "flex-start" }} />
      <Text style={{ color: palette.textFaint, fontSize: 11, textAlign: "center", marginBottom: 12 }}>· 33⅓ TOURS ·</Text>
    </SafeAreaView>
  );
}

function PlayerChrome({ children, panelStyle, flat, ...props }: ChromeProps & { children?: React.ReactNode; panelStyle?: object; flat?: boolean }) {
  const { compact } = usePlayerLayout();
  const { palette, accent } = props;
  const dim = palette.text;
  return (
    <View style={[styles.chrome, flat ? { backgroundColor: "transparent" } : panelStyle]}>
      {/* Garde-fou : si le contenu dépasse la hauteur (gros texte, petit écran), le lecteur défile au lieu de déborder. */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
      <View style={styles.topRow}>
        <TouchableOpacity onPress={props.onClose} hitSlop={10} style={[styles.ghostButton, { borderColor: "rgba(150,140,180,0.3)" }]}>
          <Ionicons name="chevron-down" size={22} color={dim} />
        </TouchableOpacity>
        <View style={styles.topCenter}>
          <Text style={{ color: palette.textFaint, fontSize: 11, fontWeight: "700", letterSpacing: 1 }}>EN LECTURE</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.artworkArea}>{children}</View>

      <View style={styles.titleBlock}>
        <Text numberOfLines={1} style={{ color: dim, fontSize: 24, fontWeight: "900", letterSpacing: -0.4 }}>
          {props.track.title}
        </Text>
        <Text numberOfLines={1} style={{ color: palette.textDim, fontSize: 15, marginTop: 4 }}>
          {props.track.artist} · {props.track.album}
        </Text>
      </View>

      <SeekBar
        value={props.currentTime}
        duration={props.duration}
        fillColor={accent}
        trackColor={palette.surfaceAlt}
        textColor={palette.textDim}
        onSeek={props.onSeek}
      />

      <View style={[styles.controlsRow, compact && { gap: 22 }]}>
        <ControlButton icon="play-skip-back" onPress={props.onPrev} color={dim} size={26} />
        <TouchableOpacity onPress={props.onToggle} activeOpacity={0.85} style={[styles.playButton, compact && styles.playButtonCompact, { backgroundColor: accent, shadowColor: accent }]}>
          <Ionicons name={props.playing ? "pause" : "play"} size={30} color="#fff" style={{ marginLeft: props.playing ? 0 : 3 }} />
        </TouchableOpacity>
        <ControlButton icon="play-skip-forward" onPress={props.onNext} color={dim} size={26} />
      </View>
      </ScrollView>
    </View>
  );
}

function SeekBar(props: { value: number; duration: number; fillColor: string; trackColor: string; textColor: string; onSeek: (s: number) => void }) {
  const [width, setWidth] = useState(0);
  const ratio = props.duration > 0 ? Math.min(1, props.value / props.duration) : 0;
  const timeFromX = (x: number) => (width > 0 ? (x / width) * props.duration : 0);

  return (
    <View style={{ width: "100%", marginTop: 18 }}>
      <View
        style={{ paddingVertical: 10 }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => props.onSeek(timeFromX(e.nativeEvent.locationX))}
        onResponderMove={(e) => props.onSeek(timeFromX(e.nativeEvent.locationX))}
      >
        <View style={[styles.seekTrack, { backgroundColor: props.trackColor }]}>
          <View style={[styles.seekFill, { width: `${ratio * 100}%`, backgroundColor: props.fillColor }]} />
        </View>
        <View style={[styles.seekThumb, { left: `${ratio * 100}%`, backgroundColor: props.fillColor }]} />
      </View>
      <View style={styles.seekTimes}>
        <Text style={{ color: props.textColor, fontSize: 11.5, fontVariant: ["tabular-nums"] }}>{formatTime(props.value)}</Text>
        <Text style={{ color: props.textColor, fontSize: 11.5, fontVariant: ["tabular-nums"] }}>{formatTime(props.duration)}</Text>
      </View>
    </View>
  );
}

function ControlButton({ icon, onPress, color, size }: { icon: keyof typeof Ionicons.glyphMap; onPress: () => void; color: string; size: number }) {
  return (
    <TouchableOpacity onPress={onPress} hitSlop={12} style={styles.controlButton}>
      <Ionicons name={icon} size={size} color={color} />
    </TouchableOpacity>
  );
}

function ChipToggle({ label, icon, active, color, onPress }: { label: string; icon: keyof typeof Ionicons.glyphMap; active: boolean; color: string; onPress: () => void }) {
  const { compact } = usePlayerLayout();
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.chipToggle, compact && styles.chipToggleCompact, { backgroundColor: active ? hexToRgba(color, 0.18) : "transparent", borderColor: active ? color : "rgba(150,140,180,0.35)" }]}
    >
      <Ionicons name={icon} size={compact ? 12 : 14} color={active ? color : "rgba(200,195,215,0.8)"} />
      <Text style={{ color: active ? color : "rgba(200,195,215,0.8)", fontSize: compact ? 10.5 : 11.5, fontWeight: "700" }}>{label}</Text>
    </TouchableOpacity>
  );
}

function SleepChip({ remaining, onSet, color, palette }: { remaining: number | null; onSet: (m: number | null) => void; color: string; palette: Palette }) {
  const [open, setOpen] = useState(false);
  const label = remaining != null ? `🌙 ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}` : "🌙 Minuteur";

  return (
    <View>
      <TouchableOpacity
        onPress={() => (remaining != null ? onSet(null) : setOpen((o) => !o))}
        style={[styles.chipToggle, { backgroundColor: remaining != null ? hexToRgba(color, 0.18) : "transparent", borderColor: remaining != null ? color : "rgba(150,140,180,0.35)" }]}
      >
        <Text style={{ color: remaining != null ? color : "rgba(200,195,215,0.8)", fontSize: 11.5, fontWeight: "700" }}>{label}</Text>
      </TouchableOpacity>
      {open && (
        <View style={[styles.sleepMenu, { backgroundColor: palette.bgElevated, borderColor: palette.border }]}>
          {SLEEP_OPTIONS.map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => {
                onSet(m);
                setOpen(false);
              }}
              style={styles.sleepOption}
            >
              <Text style={{ color: palette.text, fontSize: 13 }}>{m} min</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  fill: { flex: 1 },
  noTrack: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  emptyButton: { marginTop: 12, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 14 },
  chrome: {
    flex: 1,
    paddingHorizontal: 24,
    paddingBottom: 16,
    borderRadius: 28,
  },
  topRow: { flexDirection: "row", alignItems: "center", paddingTop: 8 },
  topCenter: { flex: 1, alignItems: "center" },
  ghostButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  artworkArea: { alignItems: "center", justifyContent: "center", flex: 1, gap: 18 },
  artworkShadow: {
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 16 },
    elevation: 16,
  },
  titleBlock: { alignItems: "center", gap: 2, marginTop: 8 },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 34,
    marginTop: 10,
  },
  controlButton: { padding: 8 },
  playButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
    shadowOpacity: 0.45,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  playButtonCompact: {
    width: 62,
    height: 62,
    borderRadius: 31,
  },
  secondaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 10,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  secondaryRowCompact: {
    gap: 6,
    paddingHorizontal: 12,
  },
  glassPanel: {
    marginHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 10,
  },
  glassVeil: {
    ...StyleSheet.absoluteFill,
  },
  chipToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  chipToggleCompact: {
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  seekTrack: { height: 5, borderRadius: 3, overflow: "hidden" },
  seekFill: { height: 5 },
  seekThumb: {
    position: "absolute",
    top: 7,
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: -6,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  seekTimes: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 2,
  },
  sleepMenu: {
    position: "absolute",
    bottom: 44,
    left: 0,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 4,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
    zIndex: 20,
  },
  sleepOption: { paddingHorizontal: 16, paddingVertical: 8 },
});
