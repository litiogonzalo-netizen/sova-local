import { Feather } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.block, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.blockTitle, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.blockText, { color: colors.mutedForeground }]}>{children}</Text>
    </View>
  );
}

export default function AdvancedAutomationScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
    >
      <View style={[styles.badge, { backgroundColor: colors.accent }]}>
        <Feather name="zap" size={22} color={colors.primary} />
      </View>
      <Text style={[styles.title, { color: colors.foreground }]}>
        Control total de cualquier app
      </Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        Hoy Sova Local ejecuta acciones reales (abrir apps, mandar SMS, agendar,
        llamar, navegar) usando permisos estándar de Android. Tocar botones y
        llenar formularios dentro de apps de terceros (como Uber o Starbucks)
        necesita un permiso especial de Android llamado Servicio de
        Accesibilidad, que solo se puede compilar en una app nativa — este
        entorno no puede compilar ni instalar ese tipo de app directamente.
      </Text>

      <Block title="Qué ya está incluido en el código">
        El código fuente completo del servicio de accesibilidad (en Kotlin) y
        la integración del modelo de IA local ya están escritos dentro del
        proyecto, en la carpeta "native-scaffold". Son la base real para la
        automatización completa.
      </Block>

      <Block title="Qué falta para activarlo">
        Compilar la app como un proyecto nativo de Android (fuera de este
        entorno, con Android Studio o tu propia cuenta de EAS), instalarla en
        tu teléfono, y activar el servicio de accesibilidad desde Ajustes de
        Android. Un desarrollador puede tomar el código ya escrito y
        completar este paso.
      </Block>

      <Block title="Modelo de IA local">
        El motor de razonamiento está aislado en un solo archivo para poder
        reemplazarlo fácilmente por un modelo local real (Qwen, Dolphin o
        Mistral) usando llama.cpp/llama.rn una vez compilada la app nativa —
        sin tocar el resto de la aplicación.
      </Block>

      <Block title="Descarga e instalación del modelo (plano técnico)">
        Ya está documentado, con URLs de descarga directa (formato GGUF
        cuantizado Q4_K_M, entre 1.5 y 4.5 GB) y el flujo completo de
        verificación de espacio, descarga en segundo plano al almacenamiento
        privado de la app, y carga en memoria vía llama.cpp/JNI, en
        native-scaffold/README.md.
      </Block>

      <Block title="Protocolo de control de pantalla">
        El modelo nativo no conversa cuando opera la pantalla: recibe el
        árbol de accesibilidad (texto, IDs, coordenadas) y responde con un
        único comando por turno — CLICK, TEXT, SCROLL, WAIT, HOME o
        TASK_FINISHED — que el servicio de accesibilidad ejecuta antes de
        pedir el siguiente. El system prompt exacto y el esqueleto en
        Kotlin ya están en native-scaffold/.
      </Block>

      <Block title="Panel de multiagentes">
        Hoy la app ya reparte cada instrucción entre 4 roles locales
        (Planificador, dos Ejecutores y un Verificador) que corren pasos en
        paralelo cuando es seguro hacerlo. Ver Ajustes → Panel de
        multiagentes. Al activar el modelo nativo, esos mismos roles pasan a
        emitir comandos CLICK/TEXT/SCROLL reales en vez de usar las APIs
        estándar de Android.
      </Block>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 24 },
  badge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: { fontSize: 21, fontFamily: "Inter_700Bold", marginBottom: 10 },
  subtitle: { fontSize: 13.5, lineHeight: 20, fontFamily: "Inter_400Regular", marginBottom: 20 },
  block: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  blockTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 6 },
  blockText: { fontSize: 13, lineHeight: 19, fontFamily: "Inter_400Regular" },
});
