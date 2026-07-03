import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AccessibilityGate } from "@/components/AccessibilityGate";
import { ConfirmModal } from "@/components/ConfirmModal";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AgentProvider } from "@/context/AgentContext";
import { AgentsSettingsProvider } from "@/context/AgentsSettingsContext";
import { ModelsProvider } from "@/context/ModelsContext";
import { ToastProvider } from "@/context/ToastContext";
import { useColors } from "@/hooks/useColors";

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{
        headerBackTitle: "Atrás",
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="settings" options={{ title: "Ajustes", presentation: "modal" }} />
      <Stack.Screen name="multiagentes" options={{ title: "Panel de multiagentes" }} />
      <Stack.Screen name="models" options={{ title: "Modelos" }} />
      <Stack.Screen
        name="advanced-automation"
        options={{ title: "Automatización avanzada" }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView>
            <KeyboardProvider>
              <ToastProvider>
                <AgentsSettingsProvider>
                  <ModelsProvider>
                    <AgentProvider>
                      <AccessibilityGate>
                        <RootLayoutNav />
                        <ConfirmModal />
                      </AccessibilityGate>
                    </AgentProvider>
                  </ModelsProvider>
                </AgentsSettingsProvider>
              </ToastProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
