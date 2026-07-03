import { Feather } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { useAgentsSettings } from "@/context/AgentsSettingsContext";
import { AGENTS, MAX_ACTIVE_AGENTS, MIN_ACTIVE_AGENTS, PINNED_AGENT, type AgentId } from "@/lib/agents";

const ORDER: AgentId[] = ["planner", "executor-a", "executor-b", "executor-c", "verifier"];

const ICONS: Record<AgentId, keyof typeof Feather.glyphMap> = {
  planner: "git-branch",
  "executor-a": "layers",
  "executor-b": "smartphone",
  "executor-c": "phone-call",
  verifier: "check-square",
  solo: "user",
};

export default function MultiAgentesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { multiAgentEnabled, activeAgentIds, toggleMultiAgent, toggleAgent } = useAgentsSettings();

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
    >
      <View style={[styles.powerCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.powerTextWrap}>
          <Text style={[styles.powerTitle, { color: colors.foreground }]}>Modo multiagentes</Text>
          <Text style={[styles.powerSubtitle, { color: colors.mutedForeground }]}>
            {multiAgentEnabled
              ? `${activeAgentIds.length} de ${MAX_ACTIVE_AGENTS} agentes activos`
              : "Apagado — un solo agente ejecuta todo en orden"}
          </Text>
        </View>
        <Switch
          value={multiAgentEnabled}
          onValueChange={toggleMultiAgent}
          trackColor={{ false: colors.muted, true: colors.primary }}
          thumbColor={colors.foreground}
        />
      </View>

      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        Cuando le das una instrucción a Sova Local, no la ejecuta un solo
        proceso de principio a fin: se reparte entre estos agentes, todos
        corriendo en tu teléfono, sin conexión a internet. Elige entre{" "}
        {MIN_ACTIVE_AGENTS} y {MAX_ACTIVE_AGENTS} agentes activos —{" "}
        {AGENTS[PINNED_AGENT].name} siempre está encendido porque es el que
        garantiza que cualquier plan se pueda ejecutar.
      </Text>

      {ORDER.map((key) => {
        const agent = AGENTS[key];
        const isActive = activeAgentIds.includes(key);
        const isPinned = key === PINNED_AGENT;
        return (
          <View key={key} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, opacity: multiAgentEnabled ? 1 : 0.45 }]}>
            <View style={[styles.iconWrap, { backgroundColor: colors.accent }]}>
              <Feather name={ICONS[key]} size={18} color={colors.primary} />
            </View>
            <View style={styles.cardText}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                {agent.name}
                {isPinned ? "  ·  fijo" : ""}
              </Text>
              <Text style={[styles.cardDesc, { color: colors.mutedForeground }]}>
                {agent.description}
              </Text>
            </View>
            <Switch
              value={isActive || isPinned}
              disabled={isPinned || !multiAgentEnabled}
              onValueChange={() => toggleAgent(key)}
              trackColor={{ false: colors.muted, true: colors.primary }}
              thumbColor={colors.foreground}
            />
          </View>
        );
      })}

      <View style={[styles.note, { backgroundColor: colors.accent, marginTop: 10 }]}>
        <Feather name="cpu" size={14} color={colors.primary} />
        <Text style={[styles.noteText, { color: colors.foreground }]}>
          Estos roles corren sobre un mismo motor de razonamiento local (ver
          Ajustes → Automatización avanzada). No son modelos de IA distintos
          instalados hoy — para que cada agente use un modelo local real
          (Qwen, Dolphin, Mistral) descargado en Ajustes → Modelos, hace
          falta el motor de inferencia nativo descrito en "native-scaffold".
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 24 },
  powerCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  powerTextWrap: { flex: 1, paddingRight: 12 },
  powerTitle: { fontSize: 15.5, fontFamily: "Inter_700Bold" },
  powerSubtitle: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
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
