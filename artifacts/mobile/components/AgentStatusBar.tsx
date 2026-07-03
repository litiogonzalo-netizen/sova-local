import { Feather } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { useColors } from "@/hooks/useColors";
import { getAgentState, labelForState, subscribeAgentState, type AgentStateEvent } from "@/lib/agentState";

const ICONS: Record<AgentStateEvent["state"], keyof typeof Feather.glyphMap> = {
  IDLE: "circle",
  PLANNING: "cpu",
  OPENING_APP: "external-link",
  SCANNING_SCREEN: "eye",
  PERFORMING_CLICK: "crosshair",
  WRITING: "edit-3",
  WAITING_SCREEN: "clock",
  PAUSED_SAFETY: "shield",
  PAUSED_USER_TOUCH: "pause-circle",
  COMPLETED: "check-circle",
  ERROR: "alert-triangle",
};

/**
 * Live one-line readout of the agent's real internal state machine
 * (IDLE / OPENING_APP / SCANNING_SCREEN / PERFORMING_CLICK / ...), driven
 * by lib/agentState.ts. Shows the human what Sova Local is actually doing
 * on screen right now instead of a single opaque spinner.
 */
export function AgentStatusBar() {
  const colors = useColors();
  const [event, setEvent] = useState<AgentStateEvent>(getAgentState());

  useEffect(() => {
    return subscribeAgentState(setEvent);
  }, []);

  if (event.state === "IDLE") return null;

  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(150)}
      style={[styles.wrap, { backgroundColor: colors.accent, borderColor: colors.border }]}
    >
      <Feather name={ICONS[event.state]} size={13} color={colors.primary} />
      <Text style={[styles.text, { color: colors.primary }]} numberOfLines={1}>
        {labelForState(event.state)}
        {event.detail ? ` — ${event.detail}` : ""}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  text: { fontSize: 11.5, fontFamily: "Inter_600SemiBold" },
});
