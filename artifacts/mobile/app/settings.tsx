import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAgent } from "@/context/AgentContext";
import { useColors } from "@/hooks/useColors";

function Row({
  icon,
  title,
  subtitle,
  onPress,
  destructive,
}: {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  destructive?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View
        style={[
          styles.rowIcon,
          { backgroundColor: destructive ? colors.destructive + "22" : colors.accent },
        ]}
      >
        <Feather name={icon} size={16} color={destructive ? colors.destructive : colors.primary} />
      </View>
      <View style={styles.rowTextWrap}>
        <Text
          style={[
            styles.rowTitle,
            { color: destructive ? colors.destructive : colors.foreground },
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.rowSubtitle, { color: colors.mutedForeground }]}>{subtitle}</Text>
        ) : null}
      </View>
      {onPress ? <Feather name="chevron-right" size={18} color={colors.mutedForeground} /> : null}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { clearHistory } = useAgent();

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
    >
      <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
        MOTOR LOCAL
      </Text>
      <View style={styles.group}>
        <Row
          icon="cpu"
          title="Motor de planificación local"
          subtitle="Reglas locales — ningún dato sale del teléfono"
        />
        <Row
          icon="shield"
          title="Sin conexión a APIs externas"
          subtitle="Sova Local nunca envía tus instrucciones a un servidor"
        />
      </View>

      <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
        AUTOMATIZACIÓN
      </Text>
      <View style={styles.group}>
        <Row
          icon="users"
          title="Panel de multiagentes"
          subtitle="Enciende/apaga agentes y elige entre 2 y 5 activos"
          onPress={() => router.push("/multiagentes")}
        />
        <Row
          icon="zap"
          title="Automatización avanzada"
          subtitle="Control total de cualquier app — requiere un paso extra"
          onPress={() => router.push("/advanced-automation")}
        />
      </View>

      <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>EQUIPO</Text>
      <View style={styles.group}>
        <Row
          icon="activity"
          title="Optimización"
          subtitle="Analiza y libera espacio real de almacenamiento y batería"
          onPress={() => router.push("/optimizer")}
        />
      </View>

      <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>MODELOS</Text>
      <View style={styles.group}>
        <Row
          icon="hard-drive"
          title="Modelos locales"
          subtitle="10 modelos gratis (Qwen, Mistral, Alibaba...) + sección sin censura"
          onPress={() => router.push("/models")}
        />
      </View>

      <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>DATOS</Text>
      <View style={styles.group}>
        <Row
          icon="trash-2"
          title="Borrar historial de conversación"
          destructive
          onPress={() =>
            Alert.alert("Borrar historial", "Esta acción no se puede deshacer.", [
              { text: "Cancelar", style: "cancel" },
              { text: "Borrar", style: "destructive", onPress: clearHistory },
            ])
          }
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 16 },
  sectionLabel: {
    fontSize: 11.5,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 18,
    marginLeft: 4,
  },
  group: { gap: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 14,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTextWrap: { flex: 1 },
  rowTitle: { fontSize: 14.5, fontFamily: "Inter_600SemiBold" },
  rowSubtitle: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
});
