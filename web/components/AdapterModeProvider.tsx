"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { apiFetch } from "@/lib/api";
import type { AdapterMode } from "@/lib/format";

interface AdapterModeContextValue {
  adapterMode: AdapterMode | null;
  offline: boolean;
}

const AdapterModeContext = createContext<AdapterModeContextValue>({
  adapterMode: null,
  offline: false,
});

export function AdapterModeProvider({ children }: { children: ReactNode }) {
  const [adapterMode, setAdapterMode] = useState<AdapterMode | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ adapter_mode: string }>("/api/overview")
      .then((data) => {
        if (!active) return;
        const mode: AdapterMode | null =
          data.adapter_mode === "dineout"
            ? "dineout"
            : data.adapter_mode === "stub"
              ? "stub"
              : null;
        setAdapterMode(mode);
        setOffline(false);
      })
      .catch(() => {
        if (!active) return;
        setOffline(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AdapterModeContext.Provider value={{ adapterMode, offline }}>
      {children}
    </AdapterModeContext.Provider>
  );
}

export function useAdapterMode(): AdapterModeContextValue {
  return useContext(AdapterModeContext);
}
