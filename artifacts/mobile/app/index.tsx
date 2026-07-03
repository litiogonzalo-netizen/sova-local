import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useRef } from "react";
import { FlatList, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AgentStatusBar } from "@/components/AgentStatusBar";
import { ChatBubble } from "@/components/ChatBubble";
import { Composer } from "@/components/Composer";
import { TypingIndicator } from "@/components/TypingIndicator";
import { ToastHost } from "@/components/Toast";
import { useAgent } from "@/context/AgentContext";
import { useAgentsSettings } from "@/context/AgentsSettingsContext";
import { useColors } from "@/hooks/useColors";

export default function ChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { messages, isThinking, sendInstruction } = useAgent();
  const { multiAgentEnabled, activeAgentIds, toggleMultiAgent } = useAgentsSettings();
  const listRef = useRef<FlatList>(null);

  const data = [...messages].reverse();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 10, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.headerTitleWrap}>
          <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
            <Feather name="moon" size={16} color={colors.primary} />
          </View>
          <View>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>Sova Local</Text>
            <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
              Procesamiento 100% en el dispositivo
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push("/multiagentes")}
            style={[
              styles.multiAgentToggle,
              { backgroundColor: multiAgentEnabled ? colors.accent : colors.muted, borderColor: colors.border },
            ]}
          >
            <Switch
              value={multiAgentEnabled}
              onValueChange={toggleMultiAgent}
              trackColor={{ false: colors.muted, true: colors.primary }}
              thumbColor={colors.foreground}
              style={styles.headerSwitch}
            />
            <Text
              style={[
                styles.multiAgentToggleText,
                { color: multiAgentEnabled ? colors.primary : colors.mutedForeground },
              ]}
            >
              {multiAgentEnabled ? `${activeAgentIds.length} agentes` : "Off"}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/settings")}
            hitSlop={10}
            testID="settings-button"
          >
            <Feather name="settings" size={20} color={colors.mutedForeground} />
          </Pressable>
        </View>
      </View>

      {messages.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.accent }]}>
            <Feather name="moon" size={28} color={colors.primary} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
            Dile a Sova qué necesitas
          </Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            Escribí libremente lo que quieras que haga — no hay sugerencias ni
            acciones predefinidas, todo lo eliges tú.
          </Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={data}
          inverted
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <ChatBubble message={item} />}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={isThinking ? <TypingIndicator /> : null}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        />
      )}

      <AgentStatusBar />
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={0}>
        <View
          style={[
            styles.composerWrap,
            { paddingBottom: Math.max(insets.bottom, 14) },
          ]}
        >
          <Composer onSend={sendInstruction} disabled={isThinking} />
        </View>
      </KeyboardAvoidingView>
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitleWrap: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 12 },
  multiAgentToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingVertical: 3,
    paddingHorizontal: 6,
  },
  headerSwitch: { transform: [{ scale: 0.7 }] },
  multiAgentToggleText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  headerSubtitle: { fontSize: 11.5, fontFamily: "Inter_400Regular", marginTop: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 12 },
  composerWrap: { paddingHorizontal: 16, paddingTop: 10 },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 36,
    gap: 6,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 19, fontFamily: "Inter_700Bold", textAlign: "center" },
  emptyText: {
    fontSize: 13.5,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 19,
    marginTop: 4,
    marginBottom: 22,
  },
});
