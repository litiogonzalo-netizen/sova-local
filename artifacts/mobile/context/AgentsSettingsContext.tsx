/**
 * Persisted settings for the multi-agent team: whether multi-agent mode is
 * on, and which agents (between MIN_ACTIVE_AGENTS and MAX_ACTIVE_AGENTS)
 * are currently active. Read by AgentContext to decide how each plan is
 * assigned and batched.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import {
  AgentId,
  MAX_ACTIVE_AGENTS,
  MIN_ACTIVE_AGENTS,
  PINNED_AGENT,
  TOGGLEABLE_AGENTS,
  clampActiveAgents,
} from "@/lib/agents";

const STORAGE_KEY = "sova_agents_settings_v1";

type AgentsSettingsValue = {
  isReady: boolean;
  multiAgentEnabled: boolean;
  activeAgentIds: AgentId[];
  toggleMultiAgent: () => void;
  toggleAgent: (id: AgentId) => void;
};

const AgentsSettingsContext = createContext<AgentsSettingsValue | undefined>(undefined);

const DEFAULT_ACTIVE: AgentId[] = ["planner", "executor-a", "executor-b", "executor-c", "verifier"];

export function AgentsSettingsProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [multiAgentEnabled, setMultiAgentEnabled] = useState(true);
  const [activeAgentIds, setActiveAgentIds] = useState<AgentId[]>(DEFAULT_ACTIVE);
  const loaded = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed.multiAgentEnabled === "boolean") {
            setMultiAgentEnabled(parsed.multiAgentEnabled);
          }
          if (Array.isArray(parsed.activeAgentIds)) {
            setActiveAgentIds(clampActiveAgents(parsed.activeAgentIds));
          }
        }
      } finally {
        loaded.current = true;
        setIsReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ multiAgentEnabled, activeAgentIds }),
    ).catch(() => {});
  }, [multiAgentEnabled, activeAgentIds]);

  const toggleMultiAgent = useCallback(() => {
    setMultiAgentEnabled((prev) => !prev);
  }, []);

  const toggleAgent = useCallback((id: AgentId) => {
    if (id === PINNED_AGENT || !TOGGLEABLE_AGENTS.includes(id)) return;
    setActiveAgentIds((prev) => {
      const isActive = prev.includes(id);
      if (isActive) {
        if (prev.length <= MIN_ACTIVE_AGENTS) return prev;
        return prev.filter((a) => a !== id);
      }
      if (prev.length >= MAX_ACTIVE_AGENTS) return prev;
      return [...prev, id];
    });
  }, []);

  return (
    <AgentsSettingsContext.Provider
      value={{ isReady, multiAgentEnabled, activeAgentIds, toggleMultiAgent, toggleAgent }}
    >
      {children}
    </AgentsSettingsContext.Provider>
  );
}

export function useAgentsSettings() {
  const ctx = useContext(AgentsSettingsContext);
  if (!ctx) throw new Error("useAgentsSettings must be used within an AgentsSettingsProvider");
  return ctx;
}
