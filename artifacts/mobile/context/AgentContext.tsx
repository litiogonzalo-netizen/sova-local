import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { executeAction } from "@/lib/actions";
import { assignAgent, batchByConcurrency, type AgentId } from "@/lib/agents";
import { planTask, type PlannedAction } from "@/lib/localBrain";
import { primePermissionsOnce } from "@/lib/permissions";
import { useAgentsSettings } from "@/context/AgentsSettingsContext";
import { useToast } from "@/context/ToastContext";

export type StepStatus = "pending" | "running" | "done" | "failed";

export type ExecutedStep = PlannedAction & {
  status: StepStatus;
  resultMessage?: string;
  agentId: AgentId;
};

export type Message = {
  id: string;
  role: "user" | "agent";
  text: string;
  steps?: ExecutedStep[];
  createdAt: number;
};

type AgentContextValue = {
  messages: Message[];
  isThinking: boolean;
  isReady: boolean;
  sendInstruction: (text: string) => Promise<void>;
  clearHistory: () => void;
};

const AgentContext = createContext<AgentContextValue | undefined>(undefined);

const STORAGE_KEY = "sova_local_messages_v1";

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function AgentProvider({ children }: { children: React.ReactNode }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const messagesRef = useRef<Message[]>([]);
  messagesRef.current = messages;
  const { multiAgentEnabled, activeAgentIds } = useAgentsSettings();
  const { showToast } = useToast();

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setMessages(JSON.parse(raw));
      } finally {
        setIsReady(true);
      }
    })();
    primePermissionsOnce()
      .then((primed) => {
        if (primed) showToast("Permisos de calendario, notificaciones y contactos listos ✓");
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isReady) {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(messages)).catch(() => {});
    }
  }, [messages, isReady]);

  const updateStep = useCallback(
    (messageId: string, stepId: string, patch: Partial<ExecutedStep>) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                steps: m.steps?.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
              }
            : m,
        ),
      );
    },
    [],
  );

  const sendInstruction = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMessage: Message = {
      id: Crypto.randomUUID(),
      role: "user",
      text: trimmed,
      createdAt: Date.now(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setIsThinking(true);

    await delay(450);

    const plan = planTask(trimmed);
    const agentMessageId = Crypto.randomUUID();
    const agentMessage: Message = {
      id: agentMessageId,
      role: "agent",
      text: plan.summary,
      steps: plan.steps.map((s) => ({
        ...s,
        status: "pending" as StepStatus,
        agentId: assignAgent(s.type, activeAgentIds, multiAgentEnabled),
      })),
      createdAt: Date.now(),
    };
    setMessages((prev) => [...prev, agentMessage]);
    setIsThinking(false);

    // El equipo local de agentes se reparte el plan: los pasos que no
    // necesitan tomar la pantalla (agenda, recordatorios) corren en
    // paralelo entre sí; los que sí toman la pantalla (abrir apps,
    // llamar, navegar, mandar SMS) corren uno a la vez, en orden.
    const batches = batchByConcurrency(plan.steps, multiAgentEnabled);

    for (const batch of batches) {
      batch.forEach((step) => updateStep(agentMessageId, step.id, { status: "running" }));
      await delay(400);

      await Promise.all(
        batch.map(async (step) => {
          try {
            const result = await executeAction(step);
            updateStep(agentMessageId, step.id, {
              status: result.ok ? "done" : "failed",
              resultMessage: result.message,
            });
          } catch (err) {
            updateStep(agentMessageId, step.id, {
              status: "failed",
              resultMessage: err instanceof Error ? err.message : "Error al ejecutar la acción",
            });
          }
        }),
      );
      await delay(200);
    }
  }, [updateStep, activeAgentIds, multiAgentEnabled]);

  const clearHistory = useCallback(() => {
    setMessages([]);
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  }, []);

  return (
    <AgentContext.Provider
      value={{ messages, isThinking, isReady, sendInstruction, clearHistory }}
    >
      {children}
    </AgentContext.Provider>
  );
}

export function useAgent() {
  const ctx = useContext(AgentContext);
  if (!ctx) throw new Error("useAgent must be used within an AgentProvider");
  return ctx;
}
