import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RollContext,
  useOptionalRollContext,
  type RollContextValue,
  type TabletopRollRequest
} from './RollContext.ts';
import type { RollResultEntry } from '../utils/rollUtils.ts';
import { TabletopRollModal } from '../components/TabletopRollModal.ts';
import { FloatingRollToast } from '../components/FloatingRollToast.ts';

export interface RollProviderProps {
  children?: React.ReactNode;
  scopeKey?: string;
}

const MAX_HISTORY = 8;

export function RollProvider({ children, scopeKey }: RollProviderProps) {
  const [activeTabletopRequest, setActiveTabletopRequest] =
    useState<TabletopRollRequest | null>(null);
  const [lastRoll, setLastRoll] = useState<RollResultEntry | null>(null);
  const [rollHistory, setRollHistory] = useState<RollResultEntry[]>([]);
  const [resultsBySourceId, setResultsBySourceId] = useState<
    Record<string, RollResultEntry>
  >({});
  const [isToastVisible, setIsToastVisible] = useState(false);

  // Reiniciar estado transitorio de tiradas si cambia de personaje activo
  useEffect(() => {
    setActiveTabletopRequest(null);
    setLastRoll(null);
    setRollHistory([]);
    setResultsBySourceId({});
    setIsToastVisible(false);
  }, [scopeKey]);

  const openTabletopRoll = useCallback((request: TabletopRollRequest) => {
    setActiveTabletopRequest(request);
  }, []);

  const closeTabletopRoll = useCallback(() => {
    setActiveTabletopRequest(null);
  }, []);

  const publishRollResult = useCallback((result: RollResultEntry) => {
    setLastRoll(result);
    setIsToastVisible(true);
    setRollHistory(prev => [result, ...prev].slice(0, MAX_HISTORY));
    setResultsBySourceId(prev => ({ ...prev, [result.sourceId]: result }));
  }, []);

  const dismissToast = useCallback(() => {
    setIsToastVisible(false);
  }, []);

  const dismissSourceResult = useCallback((sourceId: string) => {
    setResultsBySourceId(prev => {
      if (!(sourceId in prev)) return prev;
      const next = { ...prev };
      delete next[sourceId];
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setRollHistory([]);
    setLastRoll(null);
    setResultsBySourceId({});
    setIsToastVisible(false);
  }, []);

  const value = useMemo<RollContextValue>(
    () => ({
      activeTabletopRequest,
      lastRoll,
      rollHistory,
      resultsBySourceId,
      isToastVisible,
      openTabletopRoll,
      closeTabletopRoll,
      publishRollResult,
      dismissToast,
      dismissSourceResult,
      clearHistory
    }),
    [
      activeTabletopRequest,
      lastRoll,
      rollHistory,
      resultsBySourceId,
      isToastVisible,
      openTabletopRoll,
      closeTabletopRoll,
      publishRollResult,
      dismissToast,
      dismissSourceResult,
      clearHistory
    ]
  );

  return React.createElement(
    RollContext.Provider,
    { value },
    children,
    React.createElement(TabletopRollModal, null),
    React.createElement(FloatingRollToast, null)
  );
}

/**
 * Envuelve vistas o subcomponentes para que funcionen igual tanto dentro de
 * `<CharacterSheet>` (compartiendo su proveedor global) como de forma aislada.
 */
export function RollBoundary({
  children,
  scopeKey
}: {
  children?: React.ReactNode;
  scopeKey?: string;
}) {
  const existing = useOptionalRollContext();
  if (existing) {
    return React.createElement(React.Fragment, null, children);
  }
  return React.createElement(RollProvider, { scopeKey }, children);
}
