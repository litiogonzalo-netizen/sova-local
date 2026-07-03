import { Feather } from "@expo/vector-icons";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { useModels } from "@/context/ModelsContext";
import { FREE_MODELS, UNCENSORED_MODELS, type ModelInfo } from "@/lib/modelCatalog";

function bytesToLabel(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) return `${mb.toFixed(0)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function ModelCard({ model }: { model: ModelInfo }) {
  const colors = useColors();
  const { isInstalled, activeModelId, downloads, startDownload, cancelDownload, removeModel, setActiveModel } =
    useModels();

  const installed = isInstalled(model.id);
  const active = activeModelId === model.id;
  const downloadState = downloads[model.id];
  const [error, setError] = React.useState<string | null>(null);

  const handleDownload = async () => {
    setError(null);
    try {
      await startDownload(model);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo descargar");
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.cardHeader}>
        <View style={styles.cardText}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>{model.name}</Text>
          <Text style={[styles.cardOrigin, { color: colors.mutedForeground }]}>{model.origin}</Text>
        </View>
        <Text style={[styles.cardSize, { color: colors.mutedForeground }]}>{model.sizeLabel}</Text>
      </View>

      {downloadState ? (
        <View style={styles.progressWrap}>
          <View style={[styles.progressTrack, { backgroundColor: colors.muted }]}>
            <View
              style={[
                styles.progressFill,
                { backgroundColor: colors.primary, width: `${Math.round(downloadState.fraction * 100)}%` },
              ]}
            />
          </View>
          <View style={styles.progressRow}>
            <Text style={[styles.progressText, { color: colors.mutedForeground }]}>
              {bytesToLabel(downloadState.bytesWritten)} / {bytesToLabel(downloadState.totalBytes)} ·{" "}
              {Math.round(downloadState.fraction * 100)}%
            </Text>
            <Pressable onPress={() => cancelDownload(model)} hitSlop={8}>
              <Text style={[styles.linkText, { color: colors.destructive }]}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.actionsRow}>
          {installed ? (
            <>
              <Pressable
                onPress={() => setActiveModel(model.id)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? colors.primary : colors.accent,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Feather
                  name={active ? "check-circle" : "circle"}
                  size={13}
                  color={active ? colors.primaryForeground : colors.accentForeground}
                />
                <Text
                  style={[
                    styles.pillText,
                    { color: active ? colors.primaryForeground : colors.accentForeground },
                  ]}
                >
                  {active ? "Activo" : "Usar este"}
                </Text>
              </Pressable>
              <Pressable onPress={() => removeModel(model)} hitSlop={8}>
                <Text style={[styles.linkText, { color: colors.destructive }]}>Eliminar</Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              onPress={handleDownload}
              style={[styles.pill, { backgroundColor: colors.accent, borderColor: colors.border }]}
            >
              <Feather name="download" size={13} color={colors.accentForeground} />
              <Text style={[styles.pillText, { color: colors.accentForeground }]}>Descargar</Text>
            </Pressable>
          )}
        </View>
      )}
      {error ? <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text> : null}
    </View>
  );
}

export default function ModelsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
    >
      <View style={[styles.note, { backgroundColor: colors.accent }]}>
        <Feather name="info" size={14} color={colors.primary} />
        <Text style={[styles.noteText, { color: colors.foreground }]}>
          Sin APIs, sin límites de uso: cada modelo se descarga completo a tu
          teléfono y queda guardado ahí. La descarga es real (bytes reales
          desde Hugging Face). Hacer que Sova "razone" con el modelo
          descargado requiere el motor nativo descrito en Ajustes →
          Automatización avanzada — hoy la planificación sigue corriendo con
          el motor de reglas local mientras ese motor no está compilado.
        </Text>
      </View>

      <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
        MODELOS LOCALES GRATUITOS
      </Text>
      {FREE_MODELS.map((m) => (
        <ModelCard key={m.id} model={m} />
      ))}

      <Text style={[styles.sectionLabel, { color: colors.mutedForeground, marginTop: 22 }]}>
        MODELOS SIN CENSURA
      </Text>
      <View style={[styles.note, { backgroundColor: colors.destructive + "18", marginBottom: 12 }]}>
        <Feather name="alert-triangle" size={14} color={colors.destructive} />
        <Text style={[styles.noteText, { color: colors.foreground }]}>
          Estos modelos comunitarios no aplican filtros de contenido. Se
          descargan e instalan igual que los anteriores, bajo tu propia
          responsabilidad.
        </Text>
      </View>
      {UNCENSORED_MODELS.map((m) => (
        <ModelCard key={m.id} model={m} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 16 },
  sectionLabel: {
    fontSize: 11.5,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
    marginBottom: 10,
    marginLeft: 4,
  },
  note: {
    flexDirection: "row",
    gap: 10,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  noteText: { flex: 1, fontSize: 12, lineHeight: 17, fontFamily: "Inter_400Regular" },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  cardHeader: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  cardOrigin: { fontSize: 11.5, fontFamily: "Inter_400Regular", marginTop: 2 },
  cardSize: { fontSize: 11.5, fontFamily: "Inter_500Medium" },
  actionsRow: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 12 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  pillText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  linkText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  progressWrap: { marginTop: 12, gap: 6 },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3 },
  progressRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  progressText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  errorText: { fontSize: 11.5, fontFamily: "Inter_500Medium", marginTop: 8 },
});
