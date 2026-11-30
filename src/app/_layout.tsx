import { Image } from "expo-image";
import { Stack } from "expo-router";
import React from "react";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { LibraryProvider } from "../store/LibraryContext";
import { PlayerProvider } from "../store/PlayerContext";
import { PlaylistsProvider } from "../store/PlaylistsContext";
import { SettingsProvider, useSettings } from "../theme/SettingsContext";
import { StatsProvider } from "../store/StatsContext";

function ThemedStack() {
  const { palette, backgroundImage } = useSettings();
  return (
    <View style={styles.fill}>
      {backgroundImage ? (
        <Image
          source={{ uri: backgroundImage }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      ) : null}
      <StatusBar style={palette.isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: backgroundImage ? "transparent" : palette.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="player"
          options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }}
        />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SettingsProvider>
      <PlaylistsProvider>
        <StatsProvider>
          <LibraryProvider>
            <PlayerProvider>
              <ThemedStack />
            </PlayerProvider>
          </LibraryProvider>
        </StatsProvider>
      </PlaylistsProvider>
    </SettingsProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: "#0B0910" },
});
