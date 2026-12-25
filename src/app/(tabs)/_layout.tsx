import { Ionicons } from "@expo/vector-icons";
import { router, Tabs } from "expo-router";
import React from "react";
import { StyleSheet, View } from "react-native";
import { MiniPlayer } from "../../components/MiniPlayer";
import { usePlayer } from "../../store/PlayerContext";
import { useSettings } from "../../theme/SettingsContext";

export default function TabsLayout() {
  const { palette, accent } = useSettings();
  const { currentTrack, playing, currentTime, duration, toggle } = usePlayer();

  return (
    <View style={styles.flex}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: accent,
          tabBarInactiveTintColor: palette.textFaint,
          tabBarLabelStyle: { fontSize: 10, fontWeight: "600" },
          tabBarAllowFontScaling: false,
          tabBarStyle: {
            backgroundColor: palette.bgElevated,
            borderTopColor: palette.border,
          },
          sceneStyle: { backgroundColor: palette.bg },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Bibliothèque",
            tabBarIcon: ({ color, size }) => <Ionicons name="library-outline" size={size} color={(color as string) ?? undefined} />,
          }}
        />
        <Tabs.Screen
          name="playlists"
          options={{
            title: "Playlists",
            tabBarIcon: ({ color, size }) => <Ionicons name="albums-outline" size={size} color={(color as string) ?? undefined} />,
          }}
        />
        <Tabs.Screen
          name="stats"
          options={{
            title: "Stats",
            tabBarIcon: ({ color, size }) => <Ionicons name="stats-chart-outline" size={size} color={(color as string) ?? undefined} />,
          }}
        />
        <Tabs.Screen
          name="wrapped"
          options={{
            title: "Wrapped",
            tabBarIcon: ({ color, size }) => <Ionicons name="sparkles-outline" size={size} color={(color as string) ?? undefined} />,
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: "Réglages",
            tabBarIcon: ({ color, size }) => <Ionicons name="options-outline" size={size} color={(color as string) ?? undefined} />,
          }}
        />
      </Tabs>
      <MiniPlayer
        track={currentTrack}
        playing={playing}
        progress={duration > 0 ? currentTime / duration : 0}
        onToggle={toggle}
        onOpen={() => router.push("/player")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
