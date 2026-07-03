import { Feather } from "@expo/vector-icons";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import * as NativeAutomation from "@/modules/automation-accessibility";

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
  const [enabled, setEnabled] = React.useState(false);

  React.useEffect(() => {
    setEnabled(NativeAutomation.isServiceEnabled());
  }, []);

  const statusLabel = !NativeAutomation.isAvailable
    ? "No disponible en este build (Expo Go / preview)"
    : enabled
      ? "Activado — Sova Local puede controlar la pantalla"
      : "Instalado pero desactivado — falta habilitarlo en Ajustes";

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
        llamar, navegar) usando permisos estándar de Android. Tocar botones,
        deslizar y leer contenido dentro de apps de terceros (como TikTok o
        Instagram) usa un Servicio de Accesibilidad real que ya está
        implementado en el código — pero solo funciona una vez compilas la
        app fuera de Replit (Expo Go y este preview no soportan módulos
        nativos personalizados).
      </Text>

      <View style={[styles.statusRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Feather
          name={enabled ? "check-circle" : "alert-circle"}
          size={18}
          color={enabled ? "#22c55e" : colors.mutedForeground}
        />
        <Text style={[styles.statusText, { color: colors.foreground }]}>{statusLabel}</Text>
      </View>

      {NativeAutomation.isAvailable && !enabled && (
        <Pressable
          onPress={() => NativeAutomation.openAccessibilitySettings()}
          style={[styles.settingsButton, { backgroundColor: colors.primary }]}
        >
          <Text style={styles.settingsButtonText}>Abrir ajustes de Accesibilidad</Text>
        </Pressable>
      )}

      <Block title="Qué ya está incluido en el código">
        El módulo nativo real (Kotlin + Expo Modules API) vive en
        "modules/automation-accessibility": lee la pantalla completa (texto,
        botones, campos), toca por texto o coordenadas, escribe, hace scroll
        y gestos, y controla Atrás/Home/Recientes. "lib/actions.ts" ya lo usa
        para instrucciones como "abre TikTok y dale like a los videos de
        IA". "native-scaffold/" documenta además cómo sumar un modelo de IA
        local (Qwen, Dolphin, Mistral) para razonar sobre esa pantalla.
      </Block>

      <Block title="Qué falta para activarlo">
        Compilar la app como un proyecto nativo de Android (fuera de este
        entorno, con "npx expo prebuild" + Android Studio o tu propia cuenta
        de EAS — ver native-scaffold/README.md paso a paso), instalarla en tu
        teléfono, y activarla arriba con el botón de Ajustes de
        Accesibilidad. Android exige que ese último toque sea manual del
        usuario por seguridad.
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

      <Block title="Permisos que ya pide la app">
        Al primer inicio, Sova Local pide automáticamente notificaciones,
        calendario, contactos y ubicación. SMS y llamadas usan compositores
        nativos que no piden permiso runtime aparte. Para el control total de
        pantalla, el manifiesto ya declara SYSTEM_ALERT_WINDOW (dibujar sobre
        otras apps), FOREGROUND_SERVICE (mantenerse activo mientras opera),
        QUERY_ALL_PACKAGES (poder abrir cualquier app por su nombre de
        paquete) y el servicio de Accesibilidad (leer y tocar la pantalla).
        Solo el interruptor de Accesibilidad exige un toque manual tuyo —
        Android lo obliga por seguridad, ningún permiso puede saltarse eso.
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
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  statusText: { fontSize: 13, fontFamily: "Inter_600SemiBold", flex: 1 },
  settingsButton: {
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
    marginBottom: 20,
  },
  settingsButtonText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  block: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  blockTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 6 },
  blockText: { fontSize: 13, lineHeight: 19, fontFamily: "Inter_400Regular" },
});
