import { Feather } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { AppState, Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { useColors } from "@/hooks/useColors";
import * as NativeAutomation from "@/modules/automation-accessibility";

/**
 * Real permission gate: once this app is compiled natively and installed
 * (NativeAutomation.isAvailable === true), Sova Local's whole value
 * proposition — controlling any app on screen — depends on the user
 * enabling the Accessibility service. This blocks the main UI with an
 * explanatory dialog until that's done, and re-checks whenever the app
 * returns to the foreground (e.g. right after the user flips the switch in
 * system Settings). It never appears in Expo Go / Replit preview, since
 * NativeAutomation.isAvailable is false there.
 */
export function AccessibilityGate({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  const [enabled, setEnabled] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  const check = () => setEnabled(!NativeAutomation.isAvailable || NativeAutomation.isServiceEnabled());

  useEffect(() => {
    check();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => sub.remove();
  }, []);

  const shouldBlock = NativeAutomation.isAvailable && !enabled && !dismissed;

  return (
    <>
      {children}
      <Modal transparent visible={shouldBlock} animationType="fade" statusBarTranslucent>
        <View style={styles.backdrop}>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.iconWrap, { backgroundColor: colors.accent }]}>
              <Feather name="shield" size={24} color={colors.primary} />
            </View>
            <Text style={[styles.title, { color: colors.cardForeground }]}>
              Activa el control de pantalla
            </Text>
            <Text style={[styles.message, { color: colors.mutedForeground }]}>
              Sova Local necesita el servicio de Accesibilidad activado para
              tocar, escribir y navegar dentro de otras apps por ti. Sin esto
              solo puede abrir apps, mandar SMS, llamar y agendar — no
              controlar la pantalla.
            </Text>
            <Pressable
              onPress={() => NativeAutomation.openAccessibilitySettings()}
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.primaryButtonText}>Abrir ajustes de Accesibilidad</Text>
            </Pressable>
            <Pressable onPress={() => setDismissed(true)} hitSlop={8}>
              <Text style={[styles.secondaryText, { color: colors.mutedForeground }]}>
                Continuar sin automatización avanzada
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 22,
    alignItems: "center",
    gap: 6,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  title: { fontSize: 17, fontFamily: "Inter_700Bold", textAlign: "center" },
  message: {
    fontSize: 13.5,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 19,
    marginTop: 2,
    marginBottom: 10,
  },
  primaryButton: {
    width: "100%",
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
    marginBottom: 12,
  },
  primaryButtonText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  secondaryText: { fontSize: 12.5, fontFamily: "Inter_500Medium" },
});
