import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { useColors } from "@/hooks/useColors";
import { useAgentsSettings } from "@/context/AgentsSettingsContext";
import { useModels } from "@/context/ModelsContext";
import { findModelById } from "@/lib/modelCatalog";
import { ModelPickerSheet } from "@/components/ModelPickerSheet";

export function Composer({
  onSend,
  disabled,
}: {
  onSend: (text: string) => void;
  disabled?: boolean;
}) {
  const colors = useColors();
  const [text, setText] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const { multiAgentEnabled } = useAgentsSettings();
  const { activeModelId } = useModels();
  const activeModel = activeModelId ? findModelById(activeModelId) : undefined;

  const canSend = text.trim().length > 0 && !disabled;
  const showModelButton = !multiAgentEnabled;

  const handleSend = () => {
    if (!canSend) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSend(text.trim());
    setText("");
  };

  return (
    <>
      <View
        style={[
          styles.container,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        {showModelButton ? (
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setPickerOpen(true);
            }}
            style={({ pressed }) => [
              styles.modelButton,
              {
                backgroundColor: activeModel ? colors.accent : colors.muted,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
            testID="composer-model-button"
            hitSlop={4}
          >
            <Feather
              name="cpu"
              size={16}
              color={activeModel ? colors.primary : colors.mutedForeground}
            />
          </Pressable>
        ) : null}
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={
            showModelButton && activeModel
              ? `Instrucción para ${activeModel.name}…`
              : "Dile a Sova qué hacer…"
          }
          placeholderTextColor={colors.mutedForeground}
          style={[styles.input, { color: colors.foreground }]}
          multiline
          maxLength={500}
          editable={!disabled}
          testID="composer-input"
        />
        <Pressable
          onPress={handleSend}
          disabled={!canSend}
          style={({ pressed }) => [
            styles.sendButton,
            {
              backgroundColor: canSend ? colors.primary : colors.muted,
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.94 : 1 }],
            },
          ]}
          testID="composer-send"
        >
          <Feather
            name="arrow-up"
            size={18}
            color={canSend ? colors.primaryForeground : colors.mutedForeground}
          />
        </Pressable>
      </View>
      {showModelButton ? (
        <ModelPickerSheet visible={pickerOpen} onClose={() => setPickerOpen(false)} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-end",
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 6,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 8,
  },
  modelButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 2,
    marginBottom: 1,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    maxHeight: 110,
    paddingVertical: 8,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
});
