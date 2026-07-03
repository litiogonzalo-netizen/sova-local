import { Feather } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { AGENTS } from "@/lib/agents";

const ORDER: (keyof typeof AGENTS)[] = ["planner", "executor-a", "executor-b", "verifier"];

const ICONS: Record<keyof typeof AGENTS, keyof typeof Feather.glyphMap> = {
  planner: "git-branch",
  "executor-a": "layers",
  "executor-b": "smartphone",
  verifier: "check-square",
};

export default function MultiAgentesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
    >
      <Text style={[styles.title, { color: colors.foreground }]}>Equipo de agentes locales</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        Cuando le das una instrucción a Sova Local, no la ejecuta un solo
        proceso de principio a fin: se reparte entre estos agentes, cada uno
        con una responsabilidad distinta, todos corriendo en tu teléfono, sin
        conexión a internet.
      </Text>

      {ORDER.map((key) => {
        const agent = AGENTS[key];
        return (
          <View key={key} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.iconWrap, { backgroundColor: colors.accent }]}>
              <Feather name={ICONS[key]} size={18} color={colors.primary} />
            </View>
            <View style={styles.cardText}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>{agent.name}</Text>
              <Text style={[styles.cardDesc, { color: colors.mutedForeground }]}>
                {agent.description}
              </Text>
            </View>
          </View>
        );
      })}

      <View style={[styles.note, { backgroundColor: colors.accent }]}>
        <Feather name="info" size={14} color={colors.primary} />
        <Text style={[styles.noteText, { color: colors.foreground }]}>
          Cuando pides varias cosas a la vez (ej. "agenda la reunión y
          recuérdame llamar a Ana"), el Planificador divide la instrucción en
          pasos y el Ejecutor A corre esos pasos de fondo en paralelo,
          mientras el Ejecutor B se encarga de los pasos que necesitan abrir
          una app o la pantalla del teléfono, uno a la vez. Al final, el
          Verificador confirma en el chat qué se completó y qué no.
        </Text>
      </View>

      <View style={[styles.note, { backgroundColor: colors.accent, marginTop: 10 }]}>
        <Feather name="cpu" size={14} color={colors.primary} />
        <Text style={[styles.noteText, { color: colors.foreground }]}>
          Estos 4 roles corren sobre un mismo motor de razonamiento local (ver
          Ajustes → Automatización avanzada). No son 4 modelos de IA
          distintos instalados hoy — para correr varios modelos locales
          reales (Qwen, Dolphin, Mistral) a la vez, hace falta compilar la
          app nativa descrita en "native-scaffold", ya que requiere
          descargar e inicializar cada modelo GGUF por separado en memoria.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 24 },
  title: { fontSize: 21, fontFamily: "Inter_700Bold", marginBottom: 10 },
  subtitle: { fontSize: 13.5, lineHeight: 20, fontFamily: "Inter_400Regular", marginBottom: 20 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 14.5, fontFamily: "Inter_600SemiBold" },
  cardDesc: { fontSize: 12.5, fontFamily: "Inter_400Regular", marginTop: 2, lineHeight: 17 },
  note: {
    flexDirection: "row",
    gap: 10,
    borderRadius: 14,
    padding: 14,
    marginTop: 16,
  },
  noteText: { flex: 1, fontSize: 12.5, lineHeight: 18, fontFamily: "Inter_400Regular" },
});
