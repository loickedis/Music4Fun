import { Stack } from "expo-router";
import React from "react";
import { StatusBar } from "expo-status-bar";
import { LibraryProvider } from "../store/LibraryContext";
import { PlayerProvider } from "../store/PlayerContext";
import { SettingsProvider, useSettings } from "../theme/SettingsContext";
import { StatsProvider } from "../store/StatsContext";

function ThemedStack() {
  const { palette } = useSettings();
  return (
    <>
      <StatusBar style={palette.isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="player"
          options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SettingsProvider>
      <StatsProvider>
        <LibraryProvider>
          <PlayerProvider>
            <ThemedStack />
          </PlayerProvider>
        </LibraryProvider>
      </StatsProvider>
    </SettingsProvider>
  );
}
