import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, SlideInDown } from "react-native-reanimated";

import { useColors } from "@/hooks/useColors";
import { useModels } from "@/context/ModelsContext";
import { findModelById } from "@/lib/modelCatalog";

/**
 * Bottom sheet opened from the composer's "brain" button. Lets the user pick
 * which already-installed local model will handle the next instruction when
 * multi-agent mode is off (solo mode). Only lists models actually downloaded
 * to the device — installing new ones happens in Panel de multiagentes →
 * Modelos.
 */
export function ModelPickerSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useColors();
  const router = useRouter();
  const { installedIds, activeModelId, setActiveModel } = useModels();

  const installedModels = installedIds
    .map((id) => findModelById(id))
    .filter((m): m is NonNullable<typeof m> => !!m);

  const goToModels = () => {
    onClose();
    router.push({ pathname: "/multiagentes", params: { tab: "modelos" } });
  };

  return (
    <Modal transparent animationType="none" visible={visible} statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdropPress} onPress={onClose}>
        <Animated.View entering={FadeIn.duration(150)} style={styles.backdrop} />
      </Pressable>
      <Animated.View
        entering={SlideInDown.duration(220)}
        style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}
      >
        <View style={styles.handle} />
        <View style={styles.headerRow}>
          <Feather name="cpu" size={16} color={colors.primary} />
          <Text style={[styles.title, { color: colors.foreground }]}>Modelo local para esta instrucción</Text>
        </View>

        {installedModels.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              Todavía no tienes modelos descargados. Instala uno para
              elegir cuál ejecuta tus instrucciones.
            </Text>
            <Pressable
              onPress={goToModels}
              style={[styles.installButton, { backgroundColor: colors.primary }]}
            >
              <Feather name="download" size={14} color={colors.primaryForeground} />
              <Text style={[styles.installButtonText, { color: colors.primaryForeground }]}>
                Ir a Modelos
              </Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView style={styles.list} contentContainerStyle={{ gap: 8 }}>
            {installedModels.map((model) => {
              const active = activeModelId === model.id;
              return (
                <Pressable
                  key={model.id}
                  onPress={() => {
                    setActiveModel(model.id);
                    onClose();
                  }}
                  style={[
                    styles.option,
                    {
                      backgroundColor: active ? colors.accent : "transparent",
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <View style={styles.optionText}>
                    <Text style={[styles.optionTitle, { color: colors.foreground }]}>{model.name}</Text>
                    <Text style={[styles.optionSubtitle, { color: colors.mutedForeground }]}>
                      {model.uncensored ? "Sin censura" : model.origin}
                    </Text>
                  </View>
                  <Feather
                    name={active ? "check-circle" : "circle"}
                    size={18}
                    color={active ? colors.primary : colors.mutedForeground}
                  />
                </Pressable>
              );
            })}
            <Pressable onPress={goToModels} style={styles.manageLink}>
              <Feather name="settings" size={12} color={colors.mutedForeground} />
              <Text style={[styles.manageLinkText, { color: colors.mutedForeground }]}>
                Administrar modelos
              </Text>
            </Pressable>
          </ScrollView>
        )}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdropPress: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    paddingBottom: 32,
    maxHeight: "70%",
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(128,128,128,0.35)",
    alignSelf: "center",
    marginBottom: 14,
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  title: { fontSize: 15, fontFamily: "Inter_700Bold" },
  list: { flexGrow: 0 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 13,
  },
  optionText: { flex: 1, paddingRight: 10 },
  optionTitle: { fontSize: 13.5, fontFamily: "Inter_600SemiBold" },
  optionSubtitle: { fontSize: 11.5, fontFamily: "Inter_400Regular", marginTop: 2 },
  manageLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
  },
  manageLinkText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  emptyWrap: { alignItems: "center", gap: 14, paddingVertical: 10 },
  emptyText: { fontSize: 13, lineHeight: 19, fontFamily: "Inter_400Regular", textAlign: "center" },
  installButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  installButtonText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});
