import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArtistBubble, TopList } from "../../components/TopList";
import { Cover } from "../../components/Cover";
import { EmptyState } from "../../components/UI";
import { hexToRgba } from "../../lib/covers";
import { formatMinutes } from "../../lib/format";
import { yearlyStats, yearsWithData } from "../../lib/stats";
import type { Track } from "../../lib/types";
import { useLibrary } from "../../store/LibraryContext";
import { useStats } from "../../store/StatsContext";
import { useSettings } from "../../theme/SettingsContext";

const SLIDE_DURATION = 5000;

export default function WrappedScreen() {
  const { events } = useStats();
  const { tracks } = useLibrary();
  const { palette, accent } = useSettings();
  const years = useMemo(() => yearsWithData(events), [events]);
  const [year, setYear] = useState<number | null>(null);
  const [slide, setSlide] = useState(0);
  const [replayKey, setReplayKey] = useState(0);
  const screen = useWindowDimensions();
  const [zoneHeight, setZoneHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const fit = zoneHeight > 0 && contentHeight > zoneHeight ? (zoneHeight - 16) / contentHeight : 1;
  const fade = useMemo(() => new Animated.Value(0), []);
  const scale = useMemo(() => new Animated.Value(0.94), []);

  const selectedYear = year ?? years[0] ?? null;
  const data = useMemo(
    () => (selectedYear == null ? null : yearlyStats(events, selectedYear)),
    [events, selectedYear],
  );

  // Pochoires représentatives pour illustrer le Wrapped.
  const trackById = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
  const albumSample = useMemo(() => {
    const m = new Map<string, Track>();
    for (const t of tracks) {
      const key = `${t.artist}::${t.album}`;
      if (!m.has(key)) m.set(key, t);
    }
    return m;
  }, [tracks]);
  const artistSample = useMemo(() => {
    const m = new Map<string, Track>();
    for (const t of tracks) {
      if (!m.has(t.artist)) m.set(t.artist, t);
    }
    return m;
  }, [tracks]);

  const slides = useMemo(() => {
    if (!data || !selectedYear) return [] as { key: string; content: React.ReactNode }[];
    const list: { key: string; content: React.ReactNode }[] = [
      {
        key: "intro",
        content: (
          <View style={styles.slideInner}>
            <Text style={styles.bigEmoji}>🎧</Text>
            <Text style={[styles.kicker, { color: palette.textFaint }]}>Ton année</Text>
            <Text style={[styles.headline, { color: palette.text }]}>{selectedYear}</Text>
            <Text style={[styles.phrase, { color: palette.textDim }]}>en musique, c&apos;était…</Text>
          </View>
        ),
      },
    ];
    if (data.topArtists.length > 0) {
      const top = data.topArtists[0];
      list.push({
        key: "artist",
        content: (
          <View style={styles.slideInner}>
            <Text style={[styles.kicker, { color: palette.textFaint }]}>Ton artiste n°1 {data.rangeLabel}</Text>
            {artistSample.get(top.label) ? (
              <Cover track={artistSample.get(top.label)!} size={110} radius={55} initialSize={40} />
            ) : (
              <ArtistBubble name={top.label} size={110} />
            )}
            <Text numberOfLines={2} adjustsFontSizeToFit style={[styles.headline, { color: palette.text, textAlign: "center" }]}>{top.label}</Text>
            <Text style={[styles.phrase, { color: palette.textDim }]}>
              {top.count} {top.count > 1 ? "écoutes" : "écoute"} · tu as clairement un préféré 😍
            </Text>
          </View>
        ),
      });
      list.push({
        key: "artists",
        content: (
          <View style={styles.slideInner}>
            <Text style={[styles.kicker, { color: palette.textFaint }]}>Ton top 5 artistes</Text>
            <View style={[styles.listCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <TopList entries={data.topArtists} emptyLabel="" covers={(e) => artistSample.get(e.key)} />
            </View>
          </View>
        ),
      });
    }
    if (data.topTracks.length > 0) {
      const top = data.topTracks[0];
      list.push({
        key: "track",
        content: (
          <View style={styles.slideInner}>
            <Text style={[styles.kicker, { color: palette.textFaint }]}>Ta chanson de l&apos;année</Text>
            {trackById.get(top.key) ? (
              <Cover track={trackById.get(top.key)!} size={120} radius={24} initialSize={44} />
            ) : (
              <Text style={styles.bigEmoji}>🏆</Text>
            )}
            <Text numberOfLines={2} adjustsFontSizeToFit style={[styles.headline, { color: palette.text, textAlign: "center" }]}>{top.label}</Text>
            <Text style={[styles.phrase, { color: palette.textDim }]}>{top.sub}</Text>
          </View>
        ),
      });
    }
    if (data.topAlbums.length > 0) {
      list.push({
        key: "album",
        content: (
          <View style={styles.slideInner}>
            <Text style={[styles.kicker, { color: palette.textFaint }]}>Ton album le plus écouté</Text>
            {albumSample.get(data.topAlbums[0].key) ? (
              <Cover track={albumSample.get(data.topAlbums[0].key)!} size={120} radius={24} initialSize={44} />
            ) : (
              <Text style={styles.bigEmoji}>💿</Text>
            )}
            <Text numberOfLines={2} adjustsFontSizeToFit style={[styles.headline, { color: palette.text, textAlign: "center" }]}>{data.topAlbums[0].label}</Text>
            <Text style={[styles.phrase, { color: palette.textDim }]}>{data.topAlbums[0].sub}</Text>
          </View>
        ),
      });
    }
    list.push({
      key: "numbers",
      content: (
        <View style={styles.slideInner}>
          <Text style={[styles.kicker, { color: palette.textFaint }]}>Les grands chiffres</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.mega, { color: accent }]}>{formatMinutes(data.minutes)}</Text>
          <Text style={[styles.phrase, { color: palette.textDim }]}>d&apos;écoute cumulée</Text>
          <View style={styles.numbersRow}>
            <View style={[styles.numberCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[styles.numberValue, { color: palette.text }]}>{data.listens}</Text>
              <Text style={[styles.numberLabel, { color: palette.textDim }]}>écoutes</Text>
            </View>
            <View style={[styles.numberCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[styles.numberValue, { color: palette.text }]}>{data.distinctArtists}</Text>
              <Text style={[styles.numberLabel, { color: palette.textDim }]}>artistes</Text>
            </View>
          </View>
        </View>
      ),
    });
    list.push({
      key: "outro",
      content: (
        <View style={styles.slideInner}>
          <Text style={styles.bigEmoji}>🥳</Text>
          <Text style={[styles.headline, { color: palette.text, textAlign: "center" }]}>Merci d&apos;avoir écouté</Text>
          <Text style={[styles.phrase, { color: palette.textDim }]}>
            Rendez-vous l&apos;année prochaine pour un nouveau Wrapped !
          </Text>
        </View>
      ),
    });
    return list;
  }, [data, selectedYear, palette, accent, trackById, albumSample, artistSample]);

  useEffect(() => {
    fade.setValue(0);
    scale.setValue(0.94);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, speed: 30, bounciness: 6, useNativeDriver: true }),
    ]).start();
  }, [slide, fade, scale, replayKey]);

  useEffect(() => {
    if (slides.length === 0 || slide >= slides.length) return;
    const timer = setInterval(() => {
      setSlide((prev) => (prev + 1 >= slides.length ? slides.length : prev + 1));
    }, SLIDE_DURATION);
    return () => clearInterval(timer);
  }, [slides.length, slide, replayKey]);

  if (!data || years.length === 0 || slides.length === 0) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]}>
        <View style={styles.emptyContainer}>
          <EmptyState
            icon="sparkles-outline"
            title="Pas encore de Wrapped"
            subtitle="Écoute de la musique pendant quelques jours et ton récap annuel animé apparaîtra ici, comme par magie ✨"
          />
        </View>
      </SafeAreaView>
    );
  }

  const finished = slide >= slides.length;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={["top", "bottom"]}>
      <View style={styles.progressRow}>
        {slides.map((s, i) => (
          <View key={s.key} style={[styles.progressSeg, { backgroundColor: i < slide ? accent : palette.surfaceAlt }]}>
            {i === slide && !finished && <View style={[styles.progressActive, { backgroundColor: hexToRgba(accent, 0.6) }]} />}
          </View>
        ))}
      </View>

      {years.length > 1 && (
        <View style={styles.yearRow}>
          {years.map((y) => (
            <TouchableOpacity
              key={y}
              onPress={() => {
                setYear(y);
                setSlide(0);
                setReplayKey((k) => k + 1);
              }}
              style={[
                styles.yearChip,
                { backgroundColor: y === selectedYear ? accent : palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={{ color: y === selectedYear ? "#fff" : palette.textDim, fontWeight: "700", fontSize: 12 }}>{y}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {finished ? (
        <View style={styles.finished}>
          <Text style={styles.bigEmoji}>🎉</Text>
          <Text style={[styles.finishedText, { color: palette.text }]}>C&apos;est tout pour {selectedYear} !</Text>
          <TouchableOpacity
            style={[styles.replayButton, { backgroundColor: accent }]}
            onPress={() => {
              setSlide(0);
              setReplayKey((k) => k + 1);
            }}
          >
            <Ionicons name="refresh" size={16} color="#fff" />
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>Rejouer mon Wrapped</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          activeOpacity={1}
          style={styles.storyZone}
          onLayout={(e) => setZoneHeight(e.nativeEvent.layout.height)}
          onPress={(e) => {
            if (e.nativeEvent.locationX > screen.width / 2) goTo(slide + 1);
            else if (slide > 0) setSlide(slide - 1);
          }}
        >
          <Animated.View style={[styles.slide, { opacity: fade, transform: [{ scale }] }]}>
            <View
              style={[styles.fitBox, { transform: [{ scale: fit }] }]}
              onLayout={(e) => setContentHeight(e.nativeEvent.layout.height)}
            >
              {slides[slide]?.content}
            </View>
          </Animated.View>
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );

  function goTo(index: number) {
    setSlide(Math.min(index, slides.length));
  }
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  progressRow: {
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  progressSeg: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressActive: {
    ...StyleSheet.absoluteFill,
    opacity: 0.55,
  },
  yearRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 20, paddingTop: 12 },
  yearChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  storyZone: { flex: 1 },
  fitBox: { width: "100%" },
  slide: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  slideInner: { alignItems: "center", gap: 14, width: "100%" },
  kicker: { fontSize: 13, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1 },
  headline: { fontSize: 32, fontWeight: "900", letterSpacing: -0.5 },
  phrase: { fontSize: 14.5, textAlign: "center", lineHeight: 21 },
  bigEmoji: { fontSize: 56 },
  mega: { fontSize: 44, fontWeight: "900" },
  listCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    width: "100%",
  },
  numbersRow: { flexDirection: "row", gap: 12, marginTop: 8 },
  numberCard: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 2,
  },
  numberValue: { fontSize: 22, fontWeight: "900" },
  numberLabel: { fontSize: 12 },
  finished: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  finishedText: { fontSize: 22, fontWeight: "900" },
  replayButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 16,
    marginTop: 6,
  },
  emptyContainer: { flex: 1, justifyContent: "center" },
});
