import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";

import { useColors } from "@/hooks/useColors";
import type { ExecutedStep, Message } from "@/context/AgentContext";
import { AGENTS } from "@/lib/agents";

function StepRow({ step }: { step: ExecutedStep }) {
  const colors = useColors();
  const agent = AGENTS[step.agentId];

  const icon =
    step.status === "done"
      ? "check-circle"
      : step.status === "failed"
        ? "x-circle"
        : step.status === "running"
          ? "loader"
          : "circle";

  const color =
    step.status === "done"
      ? colors.success
      : step.status === "failed"
        ? colors.destructive
        : step.status === "running"
          ? colors.primary
          : colors.mutedForeground;

  return (
    <View style={styles.stepRow}>
      <Feather name={icon as never} size={15} color={color} />
      <View style={styles.stepTextWrap}>
        <View style={styles.stepHeaderRow}>
          <Text style={[styles.stepLabel, { color: colors.cardForeground }]}>{step.label}</Text>
          <View style={[styles.agentTag, { backgroundColor: colors.accent }]}>
            <Text style={[styles.agentTagText, { color: colors.primary }]}>{agent.name}</Text>
          </View>
        </View>
        {step.resultMessage ? (
          <Text style={[styles.stepResult, { color: colors.mutedForeground }]}>
            {step.resultMessage}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function ChatBubble({ message }: { message: Message }) {
  const colors = useColors();
  const isUser = message.role === "user";

  return (
    <Animated.View
      entering={FadeInUp.duration(280)}
      style={[styles.row, isUser ? styles.rowRight : styles.rowLeft]}
    >
      <View
        style={[
          styles.bubble,
          {
            backgroundColor: isUser ? colors.primary : colors.card,
            borderColor: colors.border,
          },
          isUser ? styles.bubbleUser : styles.bubbleAgent,
        ]}
      >
        <Text
          style={[
            styles.text,
            { color: isUser ? colors.primaryForeground : colors.cardForeground },
          ]}
        >
          {message.text}
        </Text>

        {message.steps && message.steps.length > 0 ? (
          <View style={styles.steps}>
            {message.steps.map((step) => (
              <StepRow key={step.id} step={step} />
            ))}
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: "100%",
    marginVertical: 6,
    flexDirection: "row",
  },
  rowLeft: { justifyContent: "flex-start" },
  rowRight: { justifyContent: "flex-end" },
  bubble: {
    maxWidth: "84%",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bubbleUser: { borderBottomRightRadius: 6 },
  bubbleAgent: { borderBottomLeftRadius: 6 },
  text: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: "Inter_500Medium",
  },
  steps: {
    marginTop: 10,
    gap: 8,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  stepTextWrap: { flex: 1 },
  stepHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  stepLabel: {
    fontSize: 13.5,
    fontFamily: "Inter_600SemiBold",
  },
  agentTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  agentTagText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
  },
  stepResult: {
    fontSize: 12.5,
    fontFamily: "Inter_400Regular",
    marginTop: 1,
  },
});
