import React, { useEffect, useMemo, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

type Props = {
  active: boolean;
  color: string;
  bars?: number;
  height?: number;
  barWidth?: number;
};

export function Visualizer({ active, color, bars = 7, height = 56, barWidth = 5 }: Props) {
  const values = useMemo(() => Array.from({ length: bars }, () => new Animated.Value(0.15)), [bars]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!active) {
      values.forEach((v) => v.stopAnimation());
      values.forEach((v, i) => Animated.timing(v, { toValue: 0.12, duration: 300, useNativeDriver: false }).start());
      return;
    }
    const animations = values.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, {
            toValue: 1,
            duration: 260 + ((i * 97 + tick * 53) % 240),
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: false,
          }),
          Animated.timing(v, {
            toValue: 0.15,
            duration: 240 + ((i * 131 + tick * 71) % 260),
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: false,
          }),
        ]),
      ),
    );
    animations.forEach((a) => a.start());
    return () => animations.forEach((a) => a.stop());
  }, [active, tick, values]);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick((t) => t + 1), 1200);
    return () => clearInterval(id);
  }, [active]);

  return (
    <View style={[styles.row, { height }]}>
      {values.map((v, i) => (
        <Animated.View
          key={i}
          style={{
            width: barWidth,
            borderRadius: barWidth / 2,
            backgroundColor: color,
            height: v.interpolate({
              inputRange: [0, 1],
              outputRange: [4, height],
            }),
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
});
