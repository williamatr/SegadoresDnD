/**
 * @segadores/dnd-core - Motor de Validación de Reglas de Lanzamiento de Conjuros
 * Fuentes Oficiales Canónicas:
 * - Player's Handbook (2024 / 5.5e): Capítulo 7 (Spells, págs. 235–239).
 * - SRD 5.2.1 en Español: Sección Conjuros (págs. 114–118).
 * - Reglas_de_Lanzamiento_de_Conjuros.md en la bóveda de Obsidian.
 */

export interface SpellCastAttempt {
  spellName: string;
  isCantrip: boolean;
  spendsSpellSlot: boolean;
  spellLevel?: number;
  actionType: 'action' | 'bonus_action' | 'reaction' | 'other';
  isCurrentTurn: boolean; // true si ocurre durante el turno activo del lanzador
  source?: 'spell_slot' | 'magic_item' | 'racial_trait' | 'feat_free_cast' | 'scroll';
}

export interface SpellSlotTurnValidationResult {
  isLegal: boolean;
  reason?: string;
  totalSlotsSpentThisTurn: number;
}

/**
 * Valida la Regla de Oro de D&D 5.5e / SRD 5.2.1:
 * "Un Espacio de Conjuro por Turno (One Spell with a Spell Slot per Turn)"
 *
 * REGLAS CANÓNICAS:
 * 1. En un mismo turno, un personaje solo puede gastar UN espacio de conjuro para lanzar un conjuro.
 * 2. Esta limitación NO impide lanzar en el mismo turno conjuros que no consuman espacios de conjuro
 *    (ej. Trucos, conjuros de objetos mágicos, pergaminos, usos gratuitos de dotes o razas).
 * 3. La regla es POR TURNO (no por asalto completo):
 *    - Reacciones en turno ajeno (ej. turno enemigo): pueden gastar un espacio de conjuro aunque en tu propio
 *      turno hayas gastado uno.
 *    - Reacciones en tu propio turno (ej. Contrahechizo al recibir un Contrahechizo enemigo contra tu Bola de Fuego):
 *      NO pueden gastar otro espacio de conjuro si ya gastaste uno en ese mismo turno.
 */
export function validateOneSpellSlotPerTurnRule(
  historyInTurn: SpellCastAttempt[],
  attempt: SpellCastAttempt
): SpellSlotTurnValidationResult {
  // 1. Si el conjuro a lanzar no gasta espacio de conjuro, siempre es legal respecto a esta regla
  if (!attempt.spendsSpellSlot) {
    const slotsSpent = historyInTurn.filter(s => s.isCurrentTurn && s.spendsSpellSlot).length;
    return {
      isLegal: true,
      totalSlotsSpentThisTurn: slotsSpent
    };
  }

  // 2. Si es una reacción fuera del turno propio (turno de otra criatura), la cuenta de turno propio no aplica
  if (!attempt.isCurrentTurn) {
    // En el turno ajeno, comprobar solo si ya gastó un espacio en ESE turno ajeno
    const slotsInForeignTurn = historyInTurn.filter(s => !s.isCurrentTurn && s.spendsSpellSlot).length;
    if (slotsInForeignTurn >= 1) {
      return {
        isLegal: false,
        reason: 'Regla de Oro (5.5e): Ya has gastado un espacio de conjuro durante este turno ajeno.',
        totalSlotsSpentThisTurn: slotsInForeignTurn
      };
    }
    return {
      isLegal: true,
      totalSlotsSpentThisTurn: slotsInForeignTurn + 1
    };
  }

  // 3. En el propio turno del lanzador
  const slotsSpentInCurrentTurn = historyInTurn.filter(s => s.isCurrentTurn && s.spendsSpellSlot).length;

  if (slotsSpentInCurrentTurn >= 1) {
    const prevSpell = historyInTurn.find(s => s.isCurrentTurn && s.spendsSpellSlot);
    const actionDesc = attempt.actionType === 'reaction' ? 'como Reacción' : attempt.actionType === 'bonus_action' ? 'como Acción Adicional' : 'como Acción';
    return {
      isLegal: false,
      reason: `Regla de Oro (5.5e): Ya has gastado un espacio de conjuro en este turno (con "${prevSpell?.spellName || 'conjuro previo'}"). No puedes gastar otro espacio para lanzar "${attempt.spellName}" ${actionDesc}.`,
      totalSlotsSpentThisTurn: slotsSpentInCurrentTurn
    };
  }

  return {
    isLegal: true,
    totalSlotsSpentThisTurn: slotsSpentInCurrentTurn + 1
  };
}

export interface SpellComponentsRequirement {
  verbal: boolean;
  somatic: boolean;
  material: boolean;
  materialCostInGp?: number;
  materialIsConsumed?: boolean;
}

export interface SpellCasterContext {
  isSilenced: boolean;
  freeHands: number; // 0, 1, 2
  hasSpellcastingFocusInHand: boolean;
  hasInfusionOrArtificerToolInHand: boolean;
  isArtificer: boolean;
  hasWarCasterFeat?: boolean;
  possessedValuedMaterialsGp?: number;
}

export interface SpellComponentValidationResult {
  canCast: boolean;
  missingComponents: string[];
}

/**
 * Valida si un personaje puede satisfacer los componentes (V, S, M) de un conjuro
 * bajo sus condiciones actuales de combate y equipo.
 */
export function validateSpellComponents(
  components: SpellComponentsRequirement,
  context: SpellCasterContext
): SpellComponentValidationResult {
  const missingComponents: string[] = [];

  // 1. Componente Verbal (V)
  if (components.verbal && context.isSilenced) {
    missingComponents.push('Componente Verbal (V): No puedes vocalizar mientras estés Silenciado o amordazado.');
  }

  // 2. Artífice: requiere obligatoriamente foco de herramienta o infusión en mano para TODO conjuro
  if (context.isArtificer && !context.hasInfusionOrArtificerToolInHand) {
    missingComponents.push('Herramientas/Infusión de Artífice: Todo conjuro de Artífice exige sostener una herramienta de artesano o un objeto infundido.');
  }

  // 3. Componente Material (M) con coste en oro o consumido
  if (components.material) {
    if (components.materialCostInGp && components.materialCostInGp > 0) {
      const availableGp = context.possessedValuedMaterialsGp ?? 0;
      if (availableGp < components.materialCostInGp) {
        missingComponents.push(`Componente Material valioso: Requiere material específico valorado en al menos ${components.materialCostInGp} po.`);
      }
    } else if (!context.hasSpellcastingFocusInHand && !context.hasInfusionOrArtificerToolInHand && context.freeHands < 1) {
      missingComponents.push('Componente Material (M): Requiere un foco de conjuración, saquito de componentes o mano libre.');
    }
  }

  // 4. Componente Somático (S)
  if (components.somatic) {
    if (context.hasWarCasterFeat) {
      // Conjurador de Guerra permite hacer S con armas o escudos en ambas manos
    } else if (components.material && (context.hasSpellcastingFocusInHand || context.hasInfusionOrArtificerToolInHand)) {
      // Regla de la mano compartida (S + M): la misma mano con foco puede hacer los gestos somáticos
    } else if (context.freeHands < 1) {
      missingComponents.push('Componente Somático (S): Requiere al menos una mano libre para gesticular.');
    }
  }

  return {
    canCast: missingComponents.length === 0,
    missingComponents
  };
}
