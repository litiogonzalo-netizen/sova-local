import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";

import { useColors } from "@/hooks/useColors";
import { registerConfirmHandler, type ConfirmRequest } from "@/lib/confirmBridge";

type PendingConfirm = ConfirmRequest & { resolve: (value: boolean) => void };

/**
 * Real blocking confirmation gate for sensitive actions (pagos, compras,
 * transferencias). The automation loop in lib/actions.ts awaits this before
 * tapping anything that looks like "Pagar"/"Confirmar compra"/"Transferir",
 * so the agent never spends money or moves funds without an explicit,
 * human tap on this modal.
 */
export function ConfirmModal() {
  const colors = useColors();
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  const handle = useCallback((request: ConfirmRequest) => {
    return new Promise<boolean>((resolve) => {
      setPending({ ...request, resolve });
    });
  }, []);

  useEffect(() => {
    registerConfirmHandler(handle);
  }, [handle]);

  if (!pending) return null;

  const respond = (value: boolean) => {
    pending.resolve(value);
    setPending(null);
  };

  return (
    <Modal transparent animationType="fade" visible statusBarTranslucent onRequestClose={() => respond(false)}>
      <Animated.View entering={FadeIn.duration(150)} style={styles.backdrop}>
        <Animated.View
          entering={ZoomIn.duration(180)}
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={[styles.iconWrap, { backgroundColor: colors.destructive + "22" }]}>
            <Feather name="alert-triangle" size={22} color={colors.destructive} />
          </View>
          <Text style={[styles.title, { color: colors.cardForeground }]}>{pending.title}</Text>
          <Text style={[styles.message, { color: colors.mutedForeground }]}>{pending.message}</Text>
          <View style={styles.actions}>
            <Pressable
              onPress={() => respond(false)}
              style={[styles.button, styles.cancelButton, { borderColor: colors.border }]}
            >
              <Text style={[styles.buttonText, { color: colors.foreground }]}>Cancelar</Text>
            </Pressable>
            <Pressable
              onPress={() => respond(true)}
              style={[styles.button, { backgroundColor: colors.destructive }]}
            >
              <Text style={[styles.buttonText, { color: "#fff" }]}>Confirmar</Text>
            </Pressable>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 22,
    alignItems: "center",
    gap: 6,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  title: { fontSize: 16.5, fontFamily: "Inter_700Bold", textAlign: "center" },
  message: {
    fontSize: 13.5,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 19,
    marginTop: 2,
    marginBottom: 8,
  },
  actions: { flexDirection: "row", gap: 10, width: "100%" },
  button: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelButton: { borderWidth: StyleSheet.hairlineWidth },
  buttonText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
