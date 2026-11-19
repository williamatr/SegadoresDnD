import type {
  AbilityCodeEs,
  ArmorMetadata,
  WeaponActivationSpec,
  WeaponCategory,
  WeaponConditionalDamageSpec,
  WeaponExtraDamageComponent,
  WeaponMetadata,
  WeaponOnHitEffectSpec,
  WeaponSetBonusSpec
} from '@segadores/dnd-core';
import {
  enrichWeaponMetadataWithBase,
  resolveBaseWeaponSpec,
  type WeaponMasteryPropertyId
} from '@segadores/dnd-core';
import type { ItemCategory } from '../types/compendium.ts';
import { extractCallouts } from './callouts.ts';

export interface ParsedGearSpellData {
  mechanicType?: 'conjuro' | 'habilidad_clase' | 'dote' | 'rasgo_especie' | string;
  levelOrCost?: string;
  action?: string;
  resolution?: string;
  diceFormula?: string;
  scaling?: string;
  effectOrCondition?: string;
}

export interface ParsedGearData {
  rawFields: Record<string, string>;
  category?: ItemCategory;
  requiresAttunement?: boolean;
  weapon?: WeaponMetadata;
  armor?: ArmorMetadata;
  charges?: number;
  maxCharges?: number;
  rechargeRule?: string;
  riskOnEmpty?: string;
  activeEffect?: {
    actionType?: string;
    label?: string;
    formula?: string;
  };
  passiveModifiers?: string[];
  spell?: ParsedGearSpellData;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function slugify(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function stripBackticks(value: string): string {
  return value.replace(/`/g, '').trim();
}

function splitPipeSegments(raw: string): string[] {
  return raw
    .split('|')
    .map(part => stripBackticks(part))
    .filter(Boolean);
}

function isEmptyToken(raw?: string): boolean {
  if (!raw) return true;
  const norm = normalizeText(stripBackticks(raw));
  return !norm || norm === 'ninguno' || norm === 'ninguna' || norm === 'n/a' || norm === '-' || norm === 'no aplica';
}

function parseDamageComponentToken(token: string): WeaponExtraDamageComponent | null {
  const clean = stripBackticks(token).replace(/^\+\s*/, '').trim();
  if (!clean || isEmptyToken(clean)) return null;
  const diceMatch = clean.match(/^(\d+\s*d\s*\d+(?:\s*[+-]\s*\d+)?|\d+)\s*(?:de\s+da[ñn]o\s+(?:de\s+)?)?(.*)$/i);
  if (!diceMatch) return null;
  const dice = diceMatch[1].replace(/\s+/g, '');
  const type = diceMatch[2]
    .replace(/^\(?\s*(?:da[ñn]o\s+(?:de\s+)?)?/i, '')
    .replace(/\)$/, '')
    .trim();
  return {
    dice,
    type: type || 'daño'
  };
}

function parseDamageComponentList(raw: string): WeaponExtraDamageComponent[] {
  if (isEmptyToken(raw)) return [];
  return raw
    .split(',')
    .map(part => parseDamageComponentToken(part))
    .filter((entry): entry is WeaponExtraDamageComponent => entry !== null);
}

const MASTERY_ALIASES: Record<string, WeaponMasteryPropertyId> = {
  derribar: 'topple',
  topple: 'topple',
  hostigar: 'vex',
  vex: 'vex',
  muesca: 'nick',
  mellar: 'nick',
  nick: 'nick',
  hendedura: 'cleave',
  hendidura: 'cleave',
  cleave: 'cleave',
  rozar: 'graze',
  graze: 'graze',
  empujar: 'push',
  push: 'push',
  debilitar: 'sap',
  sap: 'sap',
  frenar: 'slow',
  ralentizar: 'slow',
  slow: 'slow'
};

function mapEquipTypeToCategory(raw: string): ItemCategory | undefined {
  const norm = normalizeText(stripBackticks(raw));
  if (norm === 'arma' || norm === 'weapon') return 'weapon';
  if (norm === 'armadura' || norm === 'armor') return 'armor';
  if (norm === 'escudo' || norm === 'shield') return 'shield';
  if (norm === 'pocion' || norm === 'consumible' || norm === 'pergamino' || norm === 'consumable') return 'consumable';
  if (norm === 'objeto_maravilloso' || norm === 'objeto maravilloso' || norm === 'objeto_magico' || norm === 'magic_item') {
    return 'magic_item';
  }
  if (norm === 'municion' || norm === 'equipo' || norm === 'herramienta' || norm === 'gear') return 'gear';
  return undefined;
}

function parseWeaponCategoryToken(raw: string): WeaponCategory | undefined {
  const norm = normalizeText(raw);
  if (norm.includes('marcial') || norm.includes('martial')) return 'martial';
  if (norm.includes('simple') || norm.includes('sencill')) return 'simple';
  if (norm.includes('fuego') || norm.includes('firearm')) return 'firearm';
  if (norm.includes('desarmad') || norm.includes('unarmed')) return 'unarmed';
  return undefined;
}

function parseOnHitLine(keyName: string, rawVal: string, index: number): WeaponOnHitEffectSpec | null {
  if (isEmptyToken(rawVal)) return null;
  const segments = splitPipeSegments(rawVal);
  if (segments.length === 0) return null;

  const isComboKey = normalizeText(keyName).includes('combo');
  const name = segments[0];
  let requiresActivation = false;
  let requiresComboPartnerSlug: string | undefined;
  let saveAbility: AbilityCodeEs | undefined;
  let saveDc: number | undefined;
  let conditionApplied: string | undefined;
  let durationDice: string | undefined;
  let durationText: string | undefined;
  let recurringDamage: WeaponOnHitEffectSpec['recurringDamage'];
  const extraDescriptions: string[] = [];

  for (let i = 1; i < segments.length; i++) {
    const seg = segments[i];
    const segNorm = normalizeText(seg);

    if (segNorm === 'si_activa' || segNorm === 'activa' || segNorm === 'activada' || segNorm === 'requiere_activacion') {
      requiresActivation = true;
      continue;
    }
    if (segNorm === 'siempre') {
      requiresActivation = false;
      continue;
    }
    if (segNorm.startsWith('combo:')) {
      const partner = seg.slice(seg.indexOf(':') + 1).trim();
      requiresComboPartnerSlug = slugify(partner);
      extraDescriptions.push(`Combo con ${partner}`);
      continue;
    }

    const saveMatch = seg.match(/(?:TS|Salvaci[oó]n)?\s*(?:de\s+)?\b(FUE|DES|CON|INT|SAB|CAR|STR|DEX|WIS|CHA)\b\s*CD\s*(\d+)/i);
    if (saveMatch) {
      const rawAb = saveMatch[1].toUpperCase();
      const mapEn: Record<string, AbilityCodeEs> = {
        STR: 'FUE',
        DEX: 'DES',
        CON: 'CON',
        INT: 'INT',
        WIS: 'SAB',
        CHA: 'CAR'
      };
      saveAbility = (mapEn[rawAb] || rawAb) as AbilityCodeEs;
      saveDc = parseInt(saveMatch[2], 10);
      continue;
    }

    if (segNorm.startsWith('condicion:')) {
      const condRaw = seg.slice(seg.indexOf(':') + 1).trim();
      const parenMatch = condRaw.match(/^([^(]+?)(?:\s*\(([^)]+)\))?$/);
      if (parenMatch) {
        conditionApplied = parenMatch[1].trim();
        const dur = parenMatch[2]?.trim();
        if (dur) {
          const diceInDur = dur.match(/(\d+d\d+)/i);
          if (diceInDur) {
            durationDice = diceInDur[1];
          }
          durationText = dur;
        }
      } else {
        conditionApplied = condRaw;
      }
      extraDescriptions.push(condRaw);
      continue;
    }

    const recurMatch = seg.match(/^(\d+d\d+)\s+([^(|]+?)(?:\s*\(([^)]+)\))?$/i);
    if (recurMatch) {
      const timingNorm = normalizeText(recurMatch[3] || '');
      const timing = timingNorm.includes('fin') || timingNorm.includes('end') ? 'end_of_turn' : 'start_of_turn';
      recurringDamage = {
        dice: recurMatch[1],
        type: recurMatch[2].trim(),
        timing
      };
      extraDescriptions.push(
        `${recurMatch[1]} ${recurMatch[2].trim()} (${timing === 'end_of_turn' ? 'final de turno' : 'inicio de turno'})`
      );
      continue;
    }

    extraDescriptions.push(seg);
  }

  if (isComboKey && !requiresComboPartnerSlug) {
    requiresComboPartnerSlug = 'combo';
  }

  const saveLabel = saveAbility && saveDc ? `TS ${saveAbility} CD ${saveDc}` : '';
  const summaryParts = [saveLabel, ...extraDescriptions].filter(Boolean);

  return {
    id: `${slugify(name) || `effect-${index}`}`,
    name,
    requiresActivation,
    saveAbility,
    saveDc,
    conditionApplied,
    durationDice,
    durationText,
    recurringDamage,
    requiresComboPartnerSlug,
    description: summaryParts.join(' · ') || name
  };
}

/**
 * Parsea los bloques callout `> [!gear]-` o `> [!gear]` de una nota Markdown de Obsidian
 * para extraer metadatos deterministas del motor de juego (armas, armaduras, cargas y conjuros).
 */
export function parseGearCallout(markdown: string): ParsedGearData | null {
  const callouts = extractCallouts(markdown).filter(c => c.type.toLowerCase() === 'gear');
  if (callouts.length === 0) return null;

  const rawFields: Record<string, string> = {};
  const orderedEntries: Array<{ key: string; normKey: string; value: string }> = [];

  for (const callout of callouts) {
    const lines = callout.content.split(/\r?\n/);
    for (const line of lines) {
      const match = line.match(/^\s*(?:[-*]\s+)?\*\*([^*:]+):?\*\*:?\s*(.+)$/);
      if (!match) continue;
      const key = match[1].replace(/:$/, '').trim();
      const normKey = normalizeText(key);
      const value = match[2].trim();
      rawFields[normKey] = value;
      orderedEntries.push({ key, normKey, value });
    }
  }

  if (orderedEntries.length === 0) return null;

  const result: ParsedGearData = { rawFields };

  // 1. Tipo de equipo / Tipo mecánico
  const tipoEquipoRaw = rawFields['tipo de equipo'] || rawFields['tipo'];
  if (tipoEquipoRaw) {
    // Si tiene '|' (ej. plantilla vacía), tomar solo primer valor si es único
    const cleanVal = tipoEquipoRaw.includes('|') ? splitPipeSegments(tipoEquipoRaw)[0] : stripBackticks(tipoEquipoRaw);
    result.category = mapEquipTypeToCategory(cleanVal);
  }

  // 2. Sintonización
  const sintRaw = rawFields['sintonizacion'] || rawFields['sincronizacion'];
  if (sintRaw && !sintRaw.includes('|')) {
    const sintNorm = normalizeText(stripBackticks(sintRaw));
    if (sintNorm === 'si' || sintNorm === 'true' || sintNorm === 'requiere') {
      result.requiresAttunement = true;
    } else if (sintNorm === 'no' || sintNorm === 'false') {
      result.requiresAttunement = false;
    }
  }

  // 3. Cargas
  const cargasRaw = rawFields['cargas'];
  if (cargasRaw && !isEmptyToken(cargasRaw)) {
    const segs = splitPipeSegments(cargasRaw);
    const ratioMatch = segs[0]?.match(/(\d+)(?:\s*\/\s*(\d+))?/);
    if (ratioMatch) {
      result.charges = parseInt(ratioMatch[1], 10);
      result.maxCharges = ratioMatch[2] ? parseInt(ratioMatch[2], 10) : result.charges;
    }
    for (const seg of segs.slice(1)) {
      const segNorm = normalizeText(seg);
      if (segNorm.startsWith('recarga:')) {
        result.rechargeRule = seg.slice(seg.indexOf(':') + 1).trim();
      } else if (segNorm.startsWith('riesgo:')) {
        result.riskOnEmpty = seg.slice(seg.indexOf(':') + 1).trim();
      }
    }
  }

  // 4. Modificadores pasivos y efecto activo (objetos maravillosos / pociones)
  const modPasivosRaw = rawFields['modificadores pasivos'];
  if (modPasivosRaw && !isEmptyToken(modPasivosRaw)) {
    result.passiveModifiers = splitPipeSegments(modPasivosRaw);
  }

  const efectoActivoRaw = rawFields['efecto activo'];
  if (efectoActivoRaw && !isEmptyToken(efectoActivoRaw)) {
    const segs = splitPipeSegments(efectoActivoRaw);
    result.activeEffect = {
      actionType: segs[0],
      label: segs[1],
      formula: segs[2]
    };
  }

  // 5. Detectar y construir Arma si es arma o tiene campos de arma
  const isWeaponBlock =
    result.category === 'weapon' ||
    Boolean(rawFields['arma base'] || rawFields['dano base']);

  if (isWeaponBlock) {
    result.category = 'weapon';
    const partialWeapon: Partial<WeaponMetadata> = {};

    const baseWeaponRaw = rawFields['arma base'];
    if (baseWeaponRaw && !isEmptyToken(baseWeaponRaw)) {
      const cleanBase = stripBackticks(baseWeaponRaw);
      const parenMatch = cleanBase.match(/^([^(|]+)(?:\(([^)]+)\))?(?:\s*\|\s*(.+))?$/);
      const typeToken = (parenMatch?.[1] || cleanBase).trim();
      const catToken = parenMatch?.[2] || parenMatch?.[3] || '';
      const spec = resolveBaseWeaponSpec(typeToken);
      partialWeapon.weaponType = spec?.id ?? slugify(typeToken);
      const explicitCat = parseWeaponCategoryToken(catToken) || parseWeaponCategoryToken(cleanBase);
      if (explicitCat) {
        partialWeapon.weaponCategory = explicitCat;
      }
    }

    const baseDmgRaw = rawFields['dano base'];
    if (baseDmgRaw && !isEmptyToken(baseDmgRaw)) {
      const parsedBase = parseDamageComponentToken(baseDmgRaw);
      if (parsedBase) {
        partialWeapon.damageDice = parsedBase.dice;
        if (parsedBase.type) partialWeapon.damageType = parsedBase.type;
      }
    }

    const versatileRaw = rawFields['versatil (2 manos)'] || rawFields['versatil'];
    if (versatileRaw && !isEmptyToken(versatileRaw)) {
      const vMatch = stripBackticks(versatileRaw).match(/(\d+d\d+)/i);
      if (vMatch) {
        partialWeapon.versatileDice = vMatch[1];
      }
    }

    const rangeRaw = rawFields['alcance'];
    if (rangeRaw && !isEmptyToken(rangeRaw)) {
      partialWeapon.range = stripBackticks(rangeRaw);
    }

    const propsRaw = rawFields['propiedades'];
    if (propsRaw && !isEmptyToken(propsRaw)) {
      const propTokens = stripBackticks(propsRaw)
        .split(',')
        .map(p => p.trim())
        .filter(Boolean);

      for (const token of propTokens) {
        const norm = normalizeText(token);
        if (norm.includes('sutil') || norm.includes('precision') || norm.includes('finesse')) {
          partialWeapon.finesse = true;
        }
        if (norm.includes('ligera') || norm.includes('light')) {
          partialWeapon.light = true;
        }
        if (norm.includes('pesada') || norm.includes('heavy')) {
          partialWeapon.heavy = true;
        }
        if (norm.includes('dos manos') || norm.includes('dos_manos') || norm.includes('twohanded')) {
          partialWeapon.twoHanded = true;
        }
        if (norm.includes('distancia') || norm.includes('municion') || norm.includes('ranged')) {
          partialWeapon.ranged = true;
        }
        if (norm.includes('arrojadiza') || norm.includes('thrown')) {
          const rngMatch = token.match(/(\d+\s*\/\s*\d+)/);
          partialWeapon.thrownRange = rngMatch ? rngMatch[1].replace(/\s+/g, '') : partialWeapon.range || '20/60';
        }
        if (norm.includes('versatil')) {
          const vMatch = token.match(/(\d+d\d+)/i);
          if (vMatch) {
            partialWeapon.versatileDice = vMatch[1];
          }
        }
      }
    }

    const masteryRaw = rawFields['maestria'];
    if (masteryRaw && !isEmptyToken(masteryRaw)) {
      const masteryNorm = normalizeText(stripBackticks(masteryRaw));
      if (MASTERY_ALIASES[masteryNorm]) {
        partialWeapon.masteryProperty = MASTERY_ALIASES[masteryNorm];
      }
    }

    const magicBonusRaw = rawFields['bono magico'];
    if (magicBonusRaw && !isEmptyToken(magicBonusRaw)) {
      const numMatch = stripBackticks(magicBonusRaw).match(/[+-]?\d+/);
      if (numMatch) {
        const parsedBonus = parseInt(numMatch[0], 10);
        if (parsedBonus !== 0) {
          partialWeapon.magicalBonus = parsedBonus;
        }
      }
    }

    const activationRaw = rawFields['activacion'];
    if (activationRaw && !isEmptyToken(activationRaw)) {
      const segs = splitPipeSegments(activationRaw);
      if (segs.length > 0) {
        const actionNorm = normalizeText(segs[0]);
        const actionType: WeaponActivationSpec['actionType'] =
          actionNorm.includes('adicional') || actionNorm.includes('bonus')
            ? 'bonus_action'
            : actionNorm.includes('libre') || actionNorm.includes('gratis') || actionNorm.includes('free')
              ? 'free'
              : 'action';
        const label = segs[1] || 'Activación mágica';
        const extraStr = segs.slice(2).join(', ');
        const extraDamage = parseDamageComponentList(extraStr);
        partialWeapon.activation = {
          actionType,
          label,
          ...(extraDamage.length > 0 ? { extraDamage } : {})
        };
      }
    }

    const passiveExtraRaw = rawFields['dano pasivo extra'];
    if (passiveExtraRaw && !isEmptyToken(passiveExtraRaw)) {
      const passiveExtra = parseDamageComponentList(passiveExtraRaw);
      if (passiveExtra.length > 0) {
        partialWeapon.extraDamage = passiveExtra;
      }
    }

    const condDamageRaw = rawFields['dano condicional'];
    if (condDamageRaw && !isEmptyToken(condDamageRaw)) {
      const segs = splitPipeSegments(condDamageRaw);
      const condEntries: WeaponConditionalDamageSpec[] = [];
      if (segs.length >= 2) {
        const diceSegIdx = segs.findIndex(s => /\d+d\d+/i.test(s));
        if (diceSegIdx !== -1) {
          const parsedDice = parseDamageComponentToken(segs[diceSegIdx]);
          const condLabel = segs.find((_, idx) => idx !== diceSegIdx) || 'Condicional';
          if (parsedDice) {
            condEntries.push({
              id: slugify(condLabel) || 'cond-0',
              label: condLabel,
              conditionText: condLabel,
              dice: parsedDice.dice,
              type: parsedDice.type
            });
          }
        }
      } else if (segs.length === 1) {
        const parsedSingle = parseDamageComponentToken(segs[0]);
        if (parsedSingle) {
          condEntries.push({
            id: 'cond-0',
            label: parsedSingle.type || 'Condicional',
            conditionText: segs[0],
            dice: parsedSingle.dice,
            type: parsedSingle.type
          });
        }
      }
      if (condEntries.length > 0) {
        partialWeapon.conditionalDamage = condEntries;
      }
    }

    const onHitEffects: WeaponOnHitEffectSpec[] = [];
    orderedEntries.forEach((entry, idx) => {
      if (
        entry.normKey === 'al impactar' ||
        /^al impactar\s+\d+$/.test(entry.normKey) ||
        entry.normKey === 'combo'
      ) {
        const parsedEffect = parseOnHitLine(entry.normKey, entry.value, idx);
        if (parsedEffect) {
          onHitEffects.push(parsedEffect);
        }
      }
    });
    if (onHitEffects.length > 0) {
      partialWeapon.onHitEffects = onHitEffects;
      partialWeapon.onHitEffect = onHitEffects.map(e => `${e.name}: ${e.description}`).join(' ');
    }

    const conjuntoRaw = rawFields['conjunto'];
    if (conjuntoRaw && !isEmptyToken(conjuntoRaw)) {
      const segs = splitPipeSegments(conjuntoRaw);
      if (segs.length > 0) {
        const setName = segs[0];
        let rangeFeet: number | undefined;
        const grantsImmunities: string[] = [];
        for (const seg of segs.slice(1)) {
          const segNorm = normalizeText(seg);
          const ftMatch = seg.match(/(\d+)\s*pies/i);
          if (ftMatch) {
            rangeFeet = parseInt(ftMatch[1], 10);
          }
          if (segNorm.startsWith('inmunidad:')) {
            const imm = seg.slice(seg.indexOf(':') + 1).trim();
            if (imm) {
              grantsImmunities.push(...imm.split(',').map(s => s.trim()).filter(Boolean));
            }
          }
        }
        const setBonus: WeaponSetBonusSpec = {
          setId: slugify(setName),
          name: setName,
          ...(rangeFeet ? { rangeFeet } : {}),
          ...(grantsImmunities.length > 0 ? { grantsImmunities } : {})
        };
        partialWeapon.setBonus = setBonus;
      }
    }

    result.weapon = enrichWeaponMetadataWithBase(partialWeapon);
  }

  // 6. Detectar y construir Armadura o Escudo
  const hasArmorFields =
    !isEmptyToken(rawFields['categoria armadura']) ||
    !isEmptyToken(rawFields['ca base']);
  const isArmorOrShield =
    result.category === 'armor' ||
    result.category === 'shield' ||
    hasArmorFields;

  if (isArmorOrShield && !isWeaponBlock) {
    const catArmRaw = normalizeText(stripBackticks(rawFields['categoria armadura'] || ''));
    let armorType: ArmorMetadata['armorType'] = result.category === 'shield' ? 'shield' : 'medium';

    if (catArmRaw.includes('escudo') || result.category === 'shield') {
      armorType = 'shield';
      result.category = 'shield';
    } else if (catArmRaw.includes('pesada') || catArmRaw.includes('heavy')) {
      armorType = 'heavy';
      result.category = 'armor';
    } else if (catArmRaw.includes('ligera') || catArmRaw.includes('light')) {
      armorType = 'light';
      result.category = 'armor';
    } else if (catArmRaw.includes('media') || catArmRaw.includes('intermedia') || catArmRaw.includes('medium')) {
      armorType = 'medium';
      result.category = 'armor';
    }

    const baseAcRaw = stripBackticks(rawFields['ca base'] || '');
    const baseAcNum = parseInt(baseAcRaw, 10);
    const magicRaw = stripBackticks(rawFields['bono magico'] || '');
    const magicNum = parseInt(magicRaw, 10);

    const armorMeta: ArmorMetadata = {
      armorType,
      baseAc: Number.isFinite(baseAcNum) ? baseAcNum : armorType === 'shield' ? 2 : 12
    };
    if (Number.isFinite(magicNum) && magicNum !== 0) {
      armorMeta.magicalBonus = magicNum;
    }
    if (armorType === 'heavy') armorMeta.maxDexBonus = 0;
    else if (armorType === 'medium') armorMeta.maxDexBonus = 2;

    const sigiloNorm = normalizeText(stripBackticks(rawFields['sigilo'] || ''));
    if (sigiloNorm.includes('desventaja')) armorMeta.stealthDisadvantage = true;
    else if (sigiloNorm.includes('normal') || sigiloNorm.includes('sin desventaja') || sigiloNorm.includes('sin_desventaja')) {
      armorMeta.stealthDisadvantage = false;
    }

    const mithralNorm = normalizeText(stripBackticks(rawFields['mithral'] || ''));
    if (mithralNorm === 'si' || mithralNorm === 'true') armorMeta.isMithral = true;

    result.armor = armorMeta;
  }

  // 7. Detectar bloque de Conjuro / Habilidad (Formato C)
  const tipoMecRaw = rawFields['tipo mecanico'];
  if (tipoMecRaw || rawFields['resolucion'] || rawFields['formula de dados']) {
    result.spell = {
      mechanicType: tipoMecRaw ? stripBackticks(tipoMecRaw) : undefined,
      levelOrCost: rawFields['nivel / coste'] ? stripBackticks(rawFields['nivel / coste']) : undefined,
      action: rawFields['accion'] ? stripBackticks(rawFields['accion']) : undefined,
      resolution: rawFields['resolucion'] ? stripBackticks(rawFields['resolucion']) : undefined,
      diceFormula: rawFields['formula de dados'] ? stripBackticks(rawFields['formula de dados']) : undefined,
      scaling: rawFields['escalado'] ? stripBackticks(rawFields['escalado']) : undefined,
      effectOrCondition: rawFields['efecto / condicion'] ? stripBackticks(rawFields['efecto / condicion']) : undefined
    };
  }

  return result;
}
