import { Feather } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { useToast } from "@/context/ToastContext";

export function ToastHost() {
  const { toast, dismissToast } = useToast();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  if (!toast) return null;

  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOutUp.duration(180)}
      style={[styles.wrap, { top: insets.top + 8 }]}
      pointerEvents="box-none"
    >
      <View style={[styles.toast, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Feather name="bell" size={15} color={colors.primary} />
        <Text style={[styles.text, { color: colors.cardForeground }]} numberOfLines={3}>
          {toast.message}
        </Text>
        {toast.action ? (
          <Pressable
            onPress={() => {
              toast.action?.onPress();
              dismissToast();
            }}
            hitSlop={8}
          >
            <Text style={[styles.action, { color: colors.primary }]}>{toast.action.label}</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={dismissToast} hitSlop={8}>
          <Feather name="x" size={15} color={colors.mutedForeground} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 50,
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  text: { flex: 1, fontSize: 12.5, fontFamily: "Inter_500Medium" },
  action: { fontSize: 12.5, fontFamily: "Inter_700Bold" },
});
