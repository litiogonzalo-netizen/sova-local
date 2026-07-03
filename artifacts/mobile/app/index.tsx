import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useRef } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChatBubble } from "@/components/ChatBubble";
import { Composer } from "@/components/Composer";
import { TypingIndicator } from "@/components/TypingIndicator";
import { useAgent } from "@/context/AgentContext";
import { useColors } from "@/hooks/useColors";

const SUGGESTIONS = [
  "Recuérdame llamar al dentista mañana",
  "Manda un mensaje a mi hermano diciendo que llego tarde",
  "Abre Spotify",
  "Búscame un buen café cerca",
];

export default function ChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { messages, isThinking, sendInstruction } = useAgent();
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
        <Pressable
          onPress={() => router.push("/settings")}
          hitSlop={10}
          testID="settings-button"
        >
          <Feather name="settings" size={20} color={colors.mutedForeground} />
        </Pressable>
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
            Todo se procesa localmente en tu teléfono, sin enviar nada a la nube.
          </Text>
          <View style={styles.suggestions}>
            {SUGGESTIONS.map((s) => (
              <Pressable
                key={s}
                onPress={() => sendInstruction(s)}
                style={({ pressed }) => [
                  styles.suggestionChip,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Text style={[styles.suggestionText, { color: colors.cardForeground }]}>
                  {s}
                </Text>
              </Pressable>
            ))}
          </View>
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
  suggestions: { width: "100%", gap: 10 },
  suggestionChip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  suggestionText: { fontSize: 13.5, fontFamily: "Inter_500Medium" },
});
