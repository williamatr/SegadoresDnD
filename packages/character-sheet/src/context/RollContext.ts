import { createContext, useContext } from 'react';
import type {
  ExtraDamageComponentSpec,
  RollCategory,
  RollResultEntry,
  RolledExtraDamageEntry,
  TabletopRollKind
} from '../utils/rollUtils.ts';

export interface TabletopRollSubmitPayload {
  d20?: number;
  damageDiceSum?: number;
  damageTotal?: number;
  effectiveDamageFormula?: string;
  extraDamageResults?: RolledExtraDamageEntry[];
  hitDieRoll?: number;
  notes?: string;
}

export interface TabletopRollRequest {
  sourceId: string;
  title: string;
  subtitle?: string;
  badge?: string;
  kind: TabletopRollKind;
  category: RollCategory;
  d20Modifier?: number;
  d20Label?: string;
  showCritBadges?: boolean;
  rawD20Only?: boolean;
  d20PreviewFormatter?: (
    d20: number
  ) => { label: string; tone?: 'success' | 'danger' | 'gold' | 'neutral' } | null;
  damageFormula?: string;
  extraDamageFormulas?: string[];
  extraDamageComponents?: ExtraDamageComponentSpec[];
  damageLabel?: string;
  damageOptional?: boolean;
  extraDamageNotes?: string[];
  dieSides?: number;
  conModifier?: number;
  currentHp?: number;
  maxHp?: number;
  saveDcLabel?: string;
  slotInfo?: string;
  slotConsumptionWarning?: string;
  effectDescription?: string;
  confirmButtonLabel?: string;
  hasAdvantageReminder?: boolean;
  hasDisadvantageReminder?: boolean;
  onConfirm: (payload: TabletopRollSubmitPayload) => RollResultEntry | void;
}

export interface RollContextValue {
  activeTabletopRequest: TabletopRollRequest | null;
  lastRoll: RollResultEntry | null;
  rollHistory: RollResultEntry[];
  resultsBySourceId: Record<string, RollResultEntry>;
  isToastVisible: boolean;
  openTabletopRoll: (request: TabletopRollRequest) => void;
  closeTabletopRoll: () => void;
  publishRollResult: (result: RollResultEntry) => void;
  dismissToast: () => void;
  dismissSourceResult: (sourceId: string) => void;
  clearHistory: () => void;
}

export const RollContext = createContext<RollContextValue | null>(null);

/**
 * Devuelve el contexto de tiradas si existe un RollProvider en el árbol, o `null` en caso contrario.
 */
export function useOptionalRollContext(): RollContextValue | null {
  return useContext(RollContext);
}

/**
 * Hook obligatorio cuando el componente está garantizado dentro de `<RollProvider>` o `<RollBoundary>`.
 */
export function useRollManager(): RollContextValue {
  const ctx = useContext(RollContext);
  if (!ctx) {
    throw new Error('useRollManager debe usarse dentro de un RollProvider o RollBoundary.');
  }
  return ctx;
}
