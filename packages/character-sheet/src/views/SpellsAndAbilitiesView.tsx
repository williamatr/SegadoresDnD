import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  BookOpen,
  Search,
  CheckCircle2,
  TrendingUp,
  Flame,
  Shield,
  HeartHandshake,
  Compass,
  Zap,
  RotateCcw,
  Lock,
  Unlock,
  AlertTriangle,
  Scroll,
  Layers,
  Sword,
  X,
  Plus,
  Info
} from 'lucide-react';
import { DndBadge, TaperedRule } from '@segadores/ui';
import {
  getSpellPreparationRules,
  getSpellsForClass,
  CANONICAL_SPELLS_CATALOG,
  getCanonicalSpellBySlugOrName,
  getClassFeatures,
  isEvocationSavant,
  getClassMilestoneReward,
  isSpellCantrip,
  prepareSpell,
  unprepareSpell,
  learnSpell,
  forgetSpell,
  calculateCopySpellCost,
  type ClassFeatureItem,
  type CanonicalSpellData,
  type SpellPreparationRules,
  type ClassSpellcastingState,
  type SpellcastingModel
} from '@segadores/dnd-core';
import type { BaseViewProps } from '../types.ts';

interface SpellDisplayItem {
  name: string;
  level: number;
  school: string;
  role: 'daño' | 'soporte' | 'control' | 'utilidad';
  castingTime: string;
  range: string;
  components: { v: boolean; s: boolean; m: boolean; c: boolean; r: boolean };
  prepared: boolean;
  alwaysPrepared: boolean;
  description: string;
  effectSummary?: string;
  originClass?: string;
  model?: SpellcastingModel;
}

const ROLE_LOOKUP: Record<string, 'daño' | 'soporte' | 'control' | 'utilidad'> = {
  'Curar heridas': 'soporte',
  'Palabra de curación': 'soporte',
  'Piedad con los moribundos': 'soporte',
  'Guía': 'soporte',
  'Falsa vida': 'soporte',
  'Arma mágica': 'soporte',
  'Caída de pluma': 'soporte',
  'Potenciar característica': 'soporte',
  'Animar a los muertos': 'soporte',
  'Escudo': 'soporte',
  'Armadura de mago': 'soporte',
  'Bendición': 'soporte',
  'Escudo de fe': 'soporte',
  'Auxilio': 'soporte',
  'Restablecimiento menor': 'soporte',
  'Plegaria de curación': 'soporte',
  'Aura de vitalidad': 'soporte',
  'Revivir': 'soporte',
  'Santuario': 'soporte',
  'Enmarañar': 'control',
  'Crecimiento espinoso': 'control',
  'Ceguera/Sordera': 'control',
  'Rayo debilitador': 'control',
  'Maremoto': 'control',
  'Confusión': 'control',
  'Hechizar persona': 'control',
  'Dormir': 'control',
  'Sugestión': 'control',
  'Maldecir (Bestow Curse)': 'control',
  'Zona de la verdad': 'control',
  'Duelo forzado': 'control',
  'Patrón hipnótico': 'control',
  'Látigo de espinas': 'daño',
  'Rayo nauseabundo': 'daño',
  'Esfera flamígera': 'daño',
  'Flecha ácida de Melf': 'daño',
  'Agarre electrizante': 'daño',
  'Fuego sagrado': 'daño',
  'Rociada venenosa': 'daño',
  'Manos ardientes': 'daño',
  'Hacer añicos': 'daño',
  'Tocar a los muertos': 'daño',
  'Toque helado': 'daño',
  'Cuchillo de hielo': 'daño',
  'Saeta guía': 'daño',
  'Rayo de luna': 'daño',
  'Marchitar': 'daño',
  'Descarga sobrenatural': 'daño',
  'Ola atronadora': 'daño',
  'Susurros disonantes': 'daño',
  'Proyectil mágico': 'daño',
  'Rayo de escarcha': 'daño',
  'Bola de fuego': 'daño',
  'Relámpago': 'daño',
  'Toque vampírico': 'daño',
  'Asesino fantasmal': 'daño',
  'Muro de fuego': 'daño',
  'Castigo divino': 'daño',
  'Castigo atronador': 'daño',
  'Favor divino': 'daño',
  'Arma espiritual': 'daño',
  'Espíritus guardianes': 'daño',
  'Rayo abrasador': 'daño'
};

export function SpellsAndAbilitiesView({
  character,
  readOnly = false,
  onUpdateSpellSlot,
  onTogglePreparedSpell,
  onLearnSpell,
  onForgetSpell,
  onToggleConcentration
}: BaseViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<string>('learned');
  const [selectedClassTab, setSelectedClassTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [filterComponent, setFilterComponent] = useState<string>('all');
  const [catalogSchool, setCatalogSchool] = useState<string>('all');
  const [catalogLevel, setCatalogLevel] = useState<string>('all');
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [catalogClassFilter, setCatalogClassFilter] = useState<string>('all');
  const [actionNotice, setActionNotice] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const knownSpells = character.known_spells || [];
  const preparedSpells = character.prepared_spells || [];

  // 1. Motor de Reglas Canónicas de Preparación y Multiclase
  const prepRules: SpellPreparationRules = useMemo(() => {
    return getSpellPreparationRules(character);
  }, [character]);

  const classStates = prepRules.classes;

  // Clase activa seleccionada para la vista de preparación
  const activeClassState: ClassSpellcastingState | undefined = useMemo(() => {
    if (classStates.length === 0) return undefined;
    if (selectedClassTab === 'all') {
      return classStates[0];
    }
    return classStates.find(cs => cs.className.toLowerCase() === selectedClassTab.toLowerCase()) || classStates[0];
  }, [classStates, selectedClassTab]);

  // Limpiar aviso tras 4 segundos
  const triggerNotice = (message: string, type: 'success' | 'error') => {
    setActionNotice({ message, type });
    setTimeout(() => setActionNotice(null), 4000);
  };

  // 2. Construcción de lista de conjuros según el modelo de la clase activa
  const spellItems: SpellDisplayItem[] = useMemo(() => {
    if (!activeClassState) {
      // Si el personaje no tiene clases lanzadoras, mostrar conocidos
      return knownSpells.map(name => {
        const canonical = getCanonicalSpellBySlugOrName(name);
        return {
          name: canonical?.name || name,
          level: canonical?.level ?? 1,
          school: canonical?.school || 'Arcana',
          role: ROLE_LOOKUP[canonical?.name || name] || 'utilidad',
          castingTime: canonical?.castingTime || '1 acción',
          range: canonical?.range || '30 pies',
          components: {
            v: canonical?.components.verbal ?? true,
            s: canonical?.components.somatic ?? true,
            m: canonical?.components.material ?? false,
            c: canonical?.concentration ?? false,
            r: canonical?.ritual ?? false
          },
          prepared: preparedSpells.includes(name),
          alwaysPrepared: false,
          description: canonical?.description || 'Conjuro de campaña.',
          effectSummary: canonical?.effectSummary
        };
      });
    }

    const { model, availableClassSpells, alwaysPreparedSpells, currentKnownSpells } = activeClassState;
    const alwaysPrepSet = new Set(alwaysPreparedSpells.map(s => s.toLowerCase()));
    const preparedSet = new Set(preparedSpells.map(s => s.toLowerCase()));

    // A. Preparadores Universales (Clérigo, Druida, Paladín, Artífice):
    // Tienen acceso a TODA la lista de su clase hasta su nivel máximo de conjuro lanzable
    if (model === 'universal') {
      const spellsMap = new Map<string, SpellDisplayItem>();

      // 1. Añadir todos los conjuros oficiales de su catálogo de clase (hasta maxCastableSpellLevel)
      for (const sp of availableClassSpells) {
        const isAlways = alwaysPrepSet.has(sp.name.toLowerCase());
        const isPrep = isAlways || preparedSet.has(sp.name.toLowerCase()) || sp.level === 0;

        spellsMap.set(sp.name.toLowerCase(), {
          name: sp.name,
          level: sp.level,
          school: sp.school,
          role: ROLE_LOOKUP[sp.name] || 'utilidad',
          castingTime: sp.castingTime,
          range: sp.range,
          components: {
            v: sp.components.verbal,
            s: sp.components.somatic,
            m: sp.components.material,
            c: sp.concentration,
            r: sp.ritual
          },
          prepared: isPrep,
          alwaysPrepared: isAlways,
          description: sp.description,
          effectSummary: sp.effectSummary,
          originClass: activeClassState.className,
          model: 'universal' as const
        });
      }

      // 2. Si el personaje tiene conjuros preparados o de subclase en prepared_spells no incluidos en el catálogo
      for (const pName of preparedSpells) {
        if (!spellsMap.has(pName.toLowerCase())) {
          const canonical = getCanonicalSpellBySlugOrName(pName);
          const isAlways = alwaysPrepSet.has(pName.toLowerCase());
          spellsMap.set(pName.toLowerCase(), {
            name: canonical?.name || pName,
            level: canonical?.level ?? 1,
            school: canonical?.school || 'Divina',
            role: ROLE_LOOKUP[canonical?.name || pName] || 'utilidad',
            castingTime: canonical?.castingTime || '1 acción',
            range: canonical?.range || '30 pies',
            components: {
              v: canonical?.components.verbal ?? true,
              s: canonical?.components.somatic ?? true,
              m: canonical?.components.material ?? false,
              c: canonical?.concentration ?? false,
              r: canonical?.ritual ?? false
            },
            prepared: true,
            alwaysPrepared: isAlways,
            description: canonical?.description || 'Conjuro preparado de lista de clase.',
            effectSummary: canonical?.effectSummary,
            originClass: activeClassState.className,
            model: 'universal' as const
          });
        }
      }

      return Array.from(spellsMap.values()).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    }

    // B. Preparadores de Grimorio (Mago):
    // Prepara exclusivamente de los conjuros anotados en su Libro de Conjuros (known_spells de Mago)
    if (model === 'spellbook') {
      const wizardSpells = currentKnownSpells.length > 0 ? currentKnownSpells : knownSpells;
      return wizardSpells.map(name => {
        const canonical = getCanonicalSpellBySlugOrName(name);
        const isAlways = alwaysPrepSet.has(name.toLowerCase());
        const isPrep = isAlways || preparedSet.has(name.toLowerCase()) || (canonical && canonical.level === 0);

        return {
          name: canonical?.name || name,
          level: canonical?.level ?? (isSpellCantrip(name) ? 0 : 1),
          school: canonical?.school || 'Evocación',
          role: ROLE_LOOKUP[canonical?.name || name] || 'utilidad',
          castingTime: canonical?.castingTime || '1 acción',
          range: canonical?.range || '30 pies',
          components: {
            v: canonical?.components.verbal ?? true,
            s: canonical?.components.somatic ?? true,
            m: canonical?.components.material ?? false,
            c: canonical?.concentration ?? false,
            r: canonical?.ritual ?? false
          },
          prepared: Boolean(isPrep),
          alwaysPrepared: isAlways,
          description: canonical?.description || 'Conjuro anotado en el Grimorio.',
          effectSummary: canonical?.effectSummary,
          originClass: 'Mago',
          model: 'spellbook' as const
        };
      }).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    }

    // C. Repertorio Fijo (Bardo, Brujo, Hechicero, Explorador, Eldritch Knight, Arcane Trickster):
    // Sus conjuros conocidos están siempre listos en combate
    const fixedSpells = currentKnownSpells.length > 0 ? currentKnownSpells : knownSpells;
    return fixedSpells.map(name => {
      const canonical = getCanonicalSpellBySlugOrName(name);
      return {
        name: canonical?.name || name,
        level: canonical?.level ?? (isSpellCantrip(name) ? 0 : 1),
        school: canonical?.school || 'Encantamiento',
        role: ROLE_LOOKUP[canonical?.name || name] || 'utilidad',
        castingTime: canonical?.castingTime || '1 acción',
        range: canonical?.range || '30 pies',
        components: {
          v: canonical?.components.verbal ?? true,
          s: canonical?.components.somatic ?? true,
          m: canonical?.components.material ?? false,
          c: canonical?.concentration ?? false,
          r: canonical?.ritual ?? false
        },
        prepared: true, // Siempre listos en combate
        alwaysPrepared: false,
        description: canonical?.description || 'Conjuro de repertorio fijo.',
        effectSummary: canonical?.effectSummary,
        originClass: activeClassState.className,
        model: 'fixed' as const
      };
    }).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  }, [activeClassState, knownSpells, preparedSpells]);

  // 3. Filtrado de conjuros para la vista actual
  const filteredSpells = useMemo(() => {
    return spellItems.filter(sp => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!sp.name.toLowerCase().includes(q) && !sp.school.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (selectedLevel !== 'all') {
        const lvlNum = selectedLevel === '0' ? 0 : parseInt(selectedLevel, 10);
        if (sp.level !== lvlNum) return false;
      }
      if (selectedRole !== 'all' && sp.role !== selectedRole) {
        return false;
      }
      if (filterComponent !== 'all') {
        if (filterComponent === 'v' && !sp.components.v) return false;
        if (filterComponent === 's' && !sp.components.s) return false;
        if (filterComponent === 'm' && !sp.components.m) return false;
        if (filterComponent === 'c' && !sp.components.c) return false;
        if (filterComponent === 'r' && !sp.components.r) return false;
      }
      return true;
    });
  }, [spellItems, searchQuery, selectedLevel, selectedRole, filterComponent]);

  // 4. Agrupar por nivel
  const spellsByLevel = useMemo(() => {
    return filteredSpells.reduce((acc, sp) => {
      const key = sp.level === 0 ? 'Trucos (Cantrips)' : `Conjuros de Nivel ${sp.level}`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(sp);
      return acc;
    }, {} as Record<string, SpellDisplayItem[]>);
  }, [filteredSpells]);

  // 5. Clases lanzadoras del personaje
  const castingClasses = useMemo(() => {
    return classStates.map(cs => cs.className);
  }, [classStates]);

  // 6. Catálogo de conjuros disponibles para aprender/transcribir
  const catalogSpells = useMemo(() => {
    let list = CANONICAL_SPELLS_CATALOG;

    if (catalogClassFilter !== 'all') {
      list = getSpellsForClass(catalogClassFilter);
    } else if (castingClasses.length > 0) {
      const spellMap = new Map<string, CanonicalSpellData>();
      for (const cls of castingClasses) {
        for (const sp of getSpellsForClass(cls)) {
          spellMap.set(sp.slug, sp);
        }
      }
      list = Array.from(spellMap.values());
    }

    return list.filter(sp => {
      if (catalogSearch.trim()) {
        const q = catalogSearch.toLowerCase();
        if (!sp.name.toLowerCase().includes(q) && !sp.school.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (catalogLevel !== 'all') {
        const lvl = parseInt(catalogLevel, 10);
        if (sp.level !== lvl) return false;
      }
      if (catalogSchool !== 'all') {
        if (sp.school.toLowerCase() !== catalogSchool.toLowerCase()) return false;
      }
      return true;
    }).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  }, [castingClasses, catalogClassFilter, catalogSearch, catalogLevel, catalogSchool]);

  // 7. Lista de clases para sub-pestañas dinámicas de rasgos
  const multiclassEntries = useMemo(() => {
    if (character.multiclass && character.multiclass.length > 0) {
      return character.multiclass;
    }
    return [
      {
        class: character.character_class || 'Aventurero',
        level: character.level || 1,
        subclass: undefined
      }
    ];
  }, [character]);

  // Helper para renderizar espacios de conjuro por nivel
  const renderSlotTracker = (levelNum: number) => {
    if (levelNum === 0) return null;
    const levelKey = String(levelNum);
    const slotPool = character.spell_slots?.[levelKey];
    if (!slotPool || slotPool.total === 0) return null;

    const total = slotPool.total;
    const used = slotPool.used || 0;
    const available = Math.max(0, total - used);

    return (
      <div className="flex items-center gap-2 bg-dnd-parchment-contrast px-2.5 py-1 rounded-sm border border-dnd-border-antique shadow-xs">
        <span className="text-[10px] font-dnd-title font-bold text-dnd-crimson uppercase tracking-wider">
          Espacios:
        </span>
        <div className="flex items-center gap-1.5">
          {Array.from({ length: total }).map((_, idx) => {
            const isSlotAvailable = idx < available;
            return (
              <button
                key={idx}
                type="button"
                disabled={readOnly || !onUpdateSpellSlot}
                onClick={() => {
                  if (readOnly || !onUpdateSpellSlot) return;
                  const newUsed = isSlotAvailable ? used + 1 : Math.max(0, used - 1);
                  onUpdateSpellSlot(levelKey, newUsed);
                }}
                title={
                  isSlotAvailable
                    ? `Espacio ${idx + 1} disponible (clic para consumir)`
                    : `Espacio ${idx + 1} consumido (clic para recuperar)`
                }
                className={`w-3.5 h-3.5 rounded-full border transition flex items-center justify-center text-[9px] font-bold ${
                  isSlotAvailable
                    ? 'bg-emerald-700 border-emerald-500 text-dnd-parchment shadow-xs hover:scale-110 cursor-pointer'
                    : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-subtle opacity-60 hover:opacity-100 cursor-pointer'
                }`}
              >
                {isSlotAvailable ? '●' : '○'}
              </button>
            );
          })}
        </div>
        <span className="text-[10px] font-dnd-body font-bold text-dnd-ink-muted">
          ({available}/{total})
        </span>
      </div>
    );
  };

  // Manejador centralizado para preparar o despreparar con validación canónica de dnd-core
  const handleTogglePrepare = (spellName: string) => {
    if (readOnly || !onTogglePreparedSpell) return;
    const isCurrentlyPrep = preparedSpells.some(s => s.toLowerCase() === spellName.toLowerCase());

    if (isCurrentlyPrep) {
      const validation = unprepareSpell(character, spellName, activeClassState?.className);
      if (!validation.success) {
        triggerNotice(validation.error || 'No se puede despreparar este conjuro.', 'error');
        return;
      }
      onTogglePreparedSpell(spellName);
      if (validation.actionMessage) triggerNotice(validation.actionMessage, 'success');
    } else {
      const validation = prepareSpell(character, spellName, activeClassState?.className);
      if (!validation.success) {
        triggerNotice(validation.error || 'No se puede preparar este conjuro.', 'error');
        return;
      }
      onTogglePreparedSpell(spellName);
      if (validation.actionMessage) triggerNotice(validation.actionMessage, 'success');
    }
  };

  return (
    <div className="space-y-6">
      {/* Alerta de notificación flotante */}
      {actionNotice && (
        <div
          className={`p-3 rounded-sm border-2 text-xs font-dnd-body flex items-center justify-between shadow-lg animate-in fade-in ${
            actionNotice.type === 'success'
              ? 'bg-emerald-950/90 text-emerald-100 border-emerald-500'
              : 'bg-rose-950/90 text-rose-100 border-rose-500'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{actionNotice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-white/60 hover:text-white ml-2"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* 1. Barra de Navegación de Sub-Pestañas Superiores               */}
      {/* ============================================================== */}
      <div className="flex items-center justify-between border-b border-dnd-border-antique/80 pb-3 flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Sub-Pestaña 1: Gestión de Conjuros y Preparación Canónica */}
          <button
            type="button"
            onClick={() => setActiveSubTab('learned')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-sm text-xs font-dnd-title font-bold transition border cursor-pointer ${
              activeSubTab === 'learned'
                ? 'bg-dnd-parchment border-dnd-crimson text-dnd-crimson shadow-sm'
                : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
            }`}
          >
            <BookOpen className="w-4 h-4 text-dnd-gold" />
            Gestión y Preparación de Conjuros ({spellItems.length})
          </button>

          {/* Sub-Pestaña 2: Catálogo de Conjuros por Aprender */}
          <button
            type="button"
            onClick={() => setActiveSubTab('catalog')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-sm text-xs font-dnd-title font-bold transition border cursor-pointer ${
              activeSubTab === 'catalog'
                ? 'bg-dnd-parchment border-dnd-crimson text-dnd-crimson shadow-sm'
                : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
            }`}
          >
            <Sparkles className="w-4 h-4 text-dnd-gold" />
            Catálogo de Conjuros por Aprender
          </button>

          {/* Sub-Pestaña 3: Progresión de Clases & Rasgos */}
          <button
            type="button"
            onClick={() => setActiveSubTab('classes')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-sm text-xs font-dnd-title font-bold transition border cursor-pointer ${
              activeSubTab === 'classes'
                ? 'bg-dnd-parchment border-dnd-crimson text-dnd-crimson shadow-sm'
                : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
            }`}
          >
            <Shield className="w-4 h-4 text-dnd-terracotta" />
            Rasgos de Clase ({multiclassEntries.length})
          </button>

          {/* Sub-Pestaña 4: Árbol de Aprendizaje y Progresión */}
          <button
            type="button"
            onClick={() => setActiveSubTab('progression')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-sm text-xs font-dnd-title font-bold transition border cursor-pointer ${
              activeSubTab === 'progression'
                ? 'bg-dnd-parchment border-dnd-crimson text-dnd-crimson shadow-sm'
                : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
            }`}
          >
            <TrendingUp className="w-4 h-4 text-dnd-terracotta" />
            Árbol de Aprendizaje & Progresión
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* VISTA 1: Gestión de Conjuros & Preparación Canónica             */}
      {/* ============================================================== */}
      {activeSubTab === 'learned' && (
        <div className="space-y-6">
          {/* SELECTOR DE CLASE LANZADORA (Multiclase Dinámica) */}
          {classStates.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap bg-dnd-parchment-contrast p-2.5 rounded-sm border border-dnd-border-antique">
              <span className="text-[11px] font-dnd-title font-bold text-dnd-crimson uppercase tracking-wider mr-1 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-dnd-gold" />
                Gestionar Magia de:
              </span>
              {classStates.map(cs => {
                const isSelected = (activeClassState?.className.toLowerCase() === cs.className.toLowerCase());
                return (
                  <button
                    key={cs.className}
                    type="button"
                    onClick={() => setSelectedClassTab(cs.className.toLowerCase())}
                    className={`px-3 py-1.5 rounded-sm text-xs font-dnd-title font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-dnd-crimson border-dnd-gold text-white shadow-xs'
                        : 'bg-dnd-parchment border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink hover:border-dnd-crimson'
                    }`}
                  >
                    <span>{cs.className} {cs.subclass ? `(${cs.subclass})` : ''} Nv.{cs.classLevel || cs.casterLevel}</span>
                    <span className="text-[10px] font-mono opacity-80">
                      ({cs.model === 'universal' ? 'Universal' : cs.model === 'spellbook' ? 'Grimorio' : 'Fijo'})
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* BANNER EDITORIAL SEGÚN EL MODELO CANÓNICO DE LA CLASE ACTIVA */}
          {activeClassState ? (
            <div className="p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched space-y-3 shadow-md">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-dnd-border-antique/80 pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {activeClassState.model === 'universal' ? (
                      <Sparkles className="w-5 h-5 text-dnd-gold" />
                    ) : activeClassState.model === 'spellbook' ? (
                      <BookOpen className="w-5 h-5 text-dnd-gold" />
                    ) : (
                      <Shield className="w-5 h-5 text-dnd-terracotta" />
                    )}
                    <h3 className="font-dnd-title font-bold text-sm text-dnd-crimson uppercase tracking-wide">
                      {activeClassState.model === 'universal'
                        ? `Preparación Universal — Lista Completa de ${activeClassState.className}`
                        : activeClassState.model === 'spellbook'
                        ? `Estudio Diario del Grimorio — ${activeClassState.className} (${activeClassState.subclass || 'General'})`
                        : `Repertorio Fijo — ${activeClassState.className} (${activeClassState.subclass || 'General'})`}
                    </h3>
                  </div>

                  <p className="text-xs text-dnd-ink font-dnd-body">
                    {activeClassState.model === 'universal' ? (
                      <>
                        Acceso automático a <strong>toda la lista oficial de {activeClassState.className}</strong> hasta Nivel {activeClassState.maxCastableSpellLevel}. Preparas cada mañana tras un Descanso Largo.
                      </>
                    ) : activeClassState.model === 'spellbook' ? (
                      <>
                        Preparas de entre los conjuros anotados en tu <strong>Libro de Conjuros</strong> tras un Descanso Largo.
                      </>
                    ) : (
                      <>
                        Tus conjuros aprendidos están <strong>siempre listos en combate</strong>. Solo puedes sustituir 1 conjuro al subir de nivel en {activeClassState.className}.
                      </>
                    )}
                  </p>

                  <p className="text-[11px] text-dnd-ink-muted font-dnd-body">
                    Fórmula oficial: <strong className="text-dnd-ink font-semibold">{activeClassState.formulaDescription}</strong>
                  </p>
                </div>

                {/* Contador de Preparación / Conocidos */}
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[10px] text-dnd-ink-muted uppercase font-dnd-title block">
                      {activeClassState.model === 'fixed' ? 'Conjuros Conocidos' : 'Conjuros Preparados'}
                    </span>
                    <span className="text-base font-dnd-title font-bold text-dnd-crimson">
                      {activeClassState.model === 'fixed'
                        ? `${activeClassState.currentKnownCount} / ${activeClassState.maxKnown} máx`
                        : `${activeClassState.currentPreparedCount} / ${activeClassState.maxPrepared} máx`}
                    </span>
                  </div>

                  <div className="w-24 bg-dnd-parchment-contrast h-3 rounded-full border border-dnd-border-antique overflow-hidden p-0.5">
                    <div
                      className={`h-full rounded-full transition-all ${
                        activeClassState.model === 'fixed'
                          ? 'bg-dnd-gold'
                          : activeClassState.currentPreparedCount >= activeClassState.maxPrepared
                          ? 'bg-amber-600'
                          : 'bg-emerald-600'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          activeClassState.model === 'fixed'
                            ? (activeClassState.currentKnownCount / Math.max(1, activeClassState.maxKnown)) * 100
                            : (activeClassState.currentPreparedCount / Math.max(1, activeClassState.maxPrepared)) * 100
                        )}%`
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Notas de Manual: Rituales y Subclase */}
              <div className="text-[11px] text-dnd-ink-muted font-dnd-body space-y-1">
                {activeClassState.canCastRitualsUnprepared && (
                  <p className="flex items-center gap-1.5 text-dnd-gold font-medium">
                    <span>✦</span>
                    <strong>Lanzamiento Ritual sin Preparar:</strong> Como Mago, puedes lanzar cualquier conjuro con el sello{' '}
                    <span className="px-1 py-0.2 rounded-sm bg-dnd-parchment-contrast text-dnd-crimson border border-dnd-crimson/50 font-mono font-bold text-[9px]">
                      R
                    </span>{' '}
                    directamente desde tu libro sin tenerlo preparado (+10 min).
                  </p>
                )}
                {activeClassState.alwaysPreparedSpells.length > 0 && (
                  <p className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-400 font-medium">
                    <span>✦</span>
                    <strong>Conjuros de Subclase Siempre Preparados:</strong> Otorgados por tu subclase (
                    {activeClassState.alwaysPreparedSpells.join(', ')}) están siempre listos gratis y no consumen tu límite diario de preparación.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched text-center text-xs text-dnd-ink-muted font-dnd-body">
              Este personaje no posee clases lanzadoras de conjuros activas.
            </div>
          )}

          {/* BARRA DE BÚSQUEDA Y FILTROS */}
          <div className="p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched space-y-3 shadow-md">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              {/* Búsqueda por Texto */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-dnd-ink-subtle" />
                <input
                  type="text"
                  placeholder="Buscar en la lista (nombre, escuela)..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-xs text-dnd-ink placeholder:text-dnd-ink-subtle font-dnd-body focus:outline-none focus:border-dnd-gold"
                />
              </div>

              {/* Filtro por Nivel de Conjuro */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {['all', '0', '1', '2', '3', '4', '5'].map(lvl => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSelectedLevel(lvl)}
                    className={`px-2.5 py-1 rounded-md text-xs font-dnd-title font-bold border transition cursor-pointer ${
                      selectedLevel === lvl
                        ? 'bg-dnd-crimson border-dnd-gold text-white shadow-xs'
                        : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
                    }`}
                  >
                    {lvl === 'all' ? 'Todos' : lvl === '0' ? 'Trucos' : `Nv ${lvl}`}
                  </button>
                ))}
              </div>
            </div>

            {/* Filtros Secundarios: Rol y Sellos de Componente */}
            <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-dnd-border-antique/80 text-xs">
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[11px] text-dnd-ink-muted font-dnd-title mr-1 uppercase">Rol:</span>
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'daño', label: 'Daño' },
                  { id: 'soporte', label: 'Soporte' },
                  { id: 'control', label: 'Control' },
                  { id: 'utilidad', label: 'Utilidad' }
                ].map(r => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRole(r.id)}
                    className={`px-2 py-0.5 rounded-sm text-[11px] font-dnd-body border capitalize cursor-pointer ${
                      selectedRole === r.id
                        ? 'bg-dnd-gold border-dnd-gold-light text-dnd-leather-dark font-bold'
                        : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[11px] text-dnd-ink-muted font-dnd-title mr-1 uppercase">Sellos:</span>
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'v', label: 'V' },
                  { id: 's', label: 'S' },
                  { id: 'm', label: 'M' },
                  { id: 'c', label: 'C (Conc.)' },
                  { id: 'r', label: 'R (Ritual)' }
                ].map(cmp => (
                  <button
                    key={cmp.id}
                    type="button"
                    onClick={() => setFilterComponent(cmp.id)}
                    className={`px-2 py-0.5 rounded-sm text-[11px] font-mono border cursor-pointer ${
                      filterComponent === cmp.id
                        ? 'bg-dnd-terracotta border-dnd-terracotta text-dnd-parchment font-bold'
                        : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
                    }`}
                  >
                    {cmp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* TARJETAS DE CONJUROS AGRUPADOS POR NIVEL */}
          {Object.keys(spellsByLevel).length > 0 ? (
            Object.entries(spellsByLevel).map(([groupTitle, spells]) => {
              const sampleLevel = spells[0]?.level ?? 0;

              return (
                <div key={groupTitle} className="space-y-4">
                  {/* Encabezado con Contador de Slots */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-dnd-gold" />
                        <h4 className="font-dnd-title font-bold text-sm uppercase tracking-wider text-dnd-crimson">
                          {groupTitle}
                        </h4>
                        <span className="text-[11px] text-dnd-ink-muted font-dnd-body font-semibold">
                          ({spells.length} {spells.length === 1 ? 'conjuro' : 'conjuros'})
                        </span>
                      </div>

                      {renderSlotTracker(sampleLevel)}
                    </div>
                    <TaperedRule variant="crimson" />
                  </div>

                  {/* Grid de Conjuros */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {spells.map(spell => {
                      const isCantrip = spell.level === 0;
                      const isAlwaysPrepared = spell.alwaysPrepared;
                      const isPrepared = spell.prepared;
                      const isFixedModel = activeClassState?.model === 'fixed';
                      const canToggle = !readOnly && !isCantrip && !isAlwaysPrepared && !isFixedModel && !!onTogglePreparedSpell;
                      const cannotPrepareMore = !isPrepared && Boolean(activeClassState && !activeClassState.canPrepareMore);

                      return (
                        <div
                          key={spell.name}
                          className={`p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 dnd-notched-sm flex flex-col justify-between space-y-3 shadow-sm transition ${
                            isPrepared
                              ? 'border-dnd-gold/80 bg-amber-500/5'
                              : 'border-dnd-border-antique opacity-85 hover:opacity-100 hover:border-dnd-gold'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2 border-b border-dnd-border-antique/80 pb-2">
                              <div>
                                <span className="font-dnd-title font-bold text-sm text-dnd-crimson block">
                                  {spell.name}
                                </span>
                                <span className="text-[11px] text-dnd-gold font-dnd-body italic block">
                                  {spell.school} &bull; <span className="capitalize">{spell.role}</span> &bull; {spell.range}
                                </span>
                              </div>

                              {/* Sellos de Componentes */}
                              <div className="flex items-center gap-1">
                                {spell.components.v && (
                                  <span
                                    className="px-1.5 py-0.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink-muted text-[10px] font-mono font-bold"
                                    title="Componente Verbal"
                                  >
                                    V
                                  </span>
                                )}
                                {spell.components.s && (
                                  <span
                                    className="px-1.5 py-0.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink-muted text-[10px] font-mono font-bold"
                                    title="Componente Somático"
                                  >
                                    S
                                  </span>
                                )}
                                {spell.components.m && (
                                  <span
                                    className="px-1.5 py-0.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink-muted text-[10px] font-mono font-bold"
                                    title="Componente Material"
                                  >
                                    M
                                  </span>
                                )}
                                {spell.components.c && (
                                  <span
                                    className="w-5 h-5 rounded-full bg-dnd-gold-surface text-dnd-gold border border-dnd-gold text-[10px] font-mono font-black flex items-center justify-center shadow-xs"
                                    title="Requiere Concentración (C)"
                                  >
                                    C
                                  </span>
                                )}
                                {spell.components.r && (
                                  <span
                                    className="w-5 h-5 rounded-full bg-dnd-parchment-contrast text-dnd-crimson border border-dnd-crimson/50 text-[10px] font-mono font-black flex items-center justify-center shadow-xs"
                                    title="Puede lanzarse como Ritual (R)"
                                  >
                                    R
                                  </span>
                                )}
                              </div>
                            </div>

                            <p className="text-xs text-dnd-ink font-dnd-body mt-2 leading-relaxed">
                              {spell.description}
                            </p>

                            {spell.effectSummary && (
                              <p className="text-[11px] text-dnd-ink-muted font-dnd-body italic mt-1.5">
                                Efecto: {spell.effectSummary}
                              </p>
                            )}
                          </div>

                          {/* Pie de Tarjeta con Selector Interactivo de Preparación */}
                          <div className="flex items-center justify-between pt-2 border-t border-dnd-border-antique/80 text-[11px] gap-2">
                            <span className="text-dnd-ink-muted font-dnd-title uppercase tracking-wider text-[10px]">
                              {isCantrip ? 'Truco a Voluntad' : `Espacio Nv. ${spell.level}`}
                            </span>

                            {isCantrip ? (
                              <DndBadge variant="parchment" size="sm">
                                Truco a Voluntad
                              </DndBadge>
                            ) : isAlwaysPrepared ? (
                              <DndBadge
                                variant="gold"
                                size="sm"
                                icon={<CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                              >
                                Siempre Preparado (Subclase)
                              </DndBadge>
                            ) : isFixedModel ? (
                              <DndBadge variant="gold" size="sm">
                                Siempre Listo (Conocido)
                              </DndBadge>
                            ) : canToggle ? (
                              <button
                                type="button"
                                onClick={() => handleTogglePrepare(spell.name)}
                                disabled={cannotPrepareMore}
                                title={
                                  cannotPrepareMore
                                    ? `Límite alcanzado (${activeClassState?.currentPreparedCount}/${activeClassState?.maxPrepared}). Desprepara otro conjuro primero.`
                                    : isPrepared
                                    ? 'Clic para desmarcar de la lista preparada diaria'
                                    : 'Clic para preparar para la jornada'
                                }
                                className={`px-2.5 py-1 rounded-sm text-xs font-dnd-title font-bold border transition flex items-center gap-1.5 shadow-xs ${
                                  isPrepared
                                    ? 'bg-emerald-800 text-white border-emerald-600 hover:bg-emerald-700 cursor-pointer'
                                    : cannotPrepareMore
                                    ? 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-subtle opacity-50 cursor-not-allowed'
                                    : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-crimson hover:border-dnd-crimson cursor-pointer'
                                }`}
                              >
                                {isPrepared ? (
                                  <>
                                    <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                                    <span>Preparado ✓</span>
                                  </>
                                ) : (
                                  <>
                                    <Zap className="w-3 h-3 text-dnd-gold" />
                                    <span>+ Preparar</span>
                                  </>
                                )}
                              </button>
                            ) : (
                              <DndBadge variant={isPrepared ? 'gold' : 'parchment'} size="sm">
                                {isPrepared ? 'Preparado' : 'Conocido'}
                              </DndBadge>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-8 rounded-sm bg-dnd-parchment border-2 border-dnd-border-antique dnd-notched text-center text-xs text-dnd-ink-muted font-dnd-body">
              No se encontraron conjuros que coincidan con los filtros seleccionados.
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* VISTA 2: Catálogo de Conjuros por Aprender / Transcribir        */}
      {/* ============================================================== */}
      {activeSubTab === 'catalog' && (
        <div className="space-y-6">
          {/* Panel Informativo de Reglas de Transcripción y Adquisición */}
          <div className="p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched space-y-2 shadow-md">
            <div className="flex items-center gap-2">
              <Scroll className="w-4 h-4 text-dnd-gold" />
              <h3 className="font-dnd-title font-bold text-sm text-dnd-crimson uppercase tracking-wide">
                Catálogo Canónico de Conjuros de D&D 5.5e
              </h3>
            </div>
            <p className="text-xs text-dnd-ink font-dnd-body leading-relaxed">
              Consulta todos los conjuros oficiales disponibles. Si eres <strong>Mago</strong>, puedes copiar conjuros a tu libro ({' '}
              <em>2 horas y 50 po por nivel</em>, o <em>1 hora y 25 po</em> si eres <strong>Evocador</strong> en conjuros de evocación). Si eres <strong>Clérigo, Druida, Paladín o Artífice</strong>, dispones automáticamente de toda la lista de tu clase para prepararla tras cada Descanso Largo.
            </p>
          </div>

          {/* Filtros del Catálogo */}
          <div className="p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched space-y-3 shadow-md">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-dnd-ink-subtle" />
                <input
                  type="text"
                  placeholder="Buscar en el catálogo general (nombre, escuela)..."
                  value={catalogSearch}
                  onChange={e => setCatalogSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-xs text-dnd-ink placeholder:text-dnd-ink-subtle font-dnd-body focus:outline-none focus:border-dnd-gold"
                />
              </div>

              {/* Filtro por Clase */}
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[11px] text-dnd-ink-muted font-dnd-title uppercase mr-1">Clase:</span>
                {['all', ...castingClasses].map(cls => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setCatalogClassFilter(cls)}
                    className={`px-2.5 py-1 rounded-sm text-xs font-dnd-title font-bold border transition cursor-pointer ${
                      catalogClassFilter === cls
                        ? 'bg-dnd-crimson border-dnd-gold text-white shadow-xs'
                        : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
                    }`}
                  >
                    {cls === 'all' ? 'Todas' : cls}
                  </button>
                ))}
              </div>
            </div>

            {/* Filtros por Nivel y Escuela */}
            <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-dnd-border-antique/80 text-xs">
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[11px] text-dnd-ink-muted font-dnd-title mr-1 uppercase">Nivel:</span>
                {['all', '0', '1', '2', '3', '4', '5'].map(lvl => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setCatalogLevel(lvl)}
                    className={`px-2 py-0.5 rounded-sm text-[11px] font-dnd-title font-bold border cursor-pointer ${
                      catalogLevel === lvl
                        ? 'bg-dnd-crimson text-white border-dnd-gold'
                        : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
                    }`}
                  >
                    {lvl === 'all' ? 'Todos' : lvl === '0' ? 'Trucos' : `Nv ${lvl}`}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[11px] text-dnd-ink-muted font-dnd-title mr-1 uppercase">Escuela:</span>
                {['all', 'Abjuración', 'Adivinación', 'Conjuración', 'Encantamiento', 'Evocación', 'Ilusión', 'Nigromancia', 'Transmutación'].map(sch => (
                  <button
                    key={sch}
                    type="button"
                    onClick={() => setCatalogSchool(sch)}
                    className={`px-2 py-0.5 rounded-sm text-[11px] font-dnd-body border capitalize cursor-pointer ${
                      catalogSchool === sch
                        ? 'bg-dnd-gold border-dnd-gold-light text-dnd-leather-dark font-bold'
                        : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
                    }`}
                  >
                    {sch === 'all' ? 'Todas' : sch}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Grid de Conjuros del Catálogo */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {catalogSpells.map(spell => {
              const alreadyKnown = knownSpells.some(
                s => s.toLowerCase() === spell.name.toLowerCase() || s.toLowerCase() === spell.slug
              );
              const alreadyPrepared = preparedSpells.some(
                s => s.toLowerCase() === spell.name.toLowerCase()
              );
              const maxSlotAccessible = Math.max(
                0,
                ...Object.keys(character.spell_slots || {}).map(k => parseInt(k, 10))
              );
              const canCastLevel = spell.level === 0 || spell.level <= maxSlotAccessible;
              const isEvocationWizard =
                isEvocationSavant(character) &&
                (spell.school.toLowerCase() === 'evocación' || spell.school.toLowerCase() === 'evocation');
              const copyCost = calculateCopySpellCost(spell.level, isEvocationWizard);

              const isWizard = castingClasses.some(c => c.toLowerCase().includes('mago'));
              const isUniversal = castingClasses.some(c =>
                c.toLowerCase().includes('clerigo') ||
                c.toLowerCase().includes('druida') ||
                c.toLowerCase().includes('paladin') ||
                c.toLowerCase().includes('artif')
              );

              return (
                <div
                  key={spell.slug}
                  className={`p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 dnd-notched-sm flex flex-col justify-between space-y-3 shadow-sm transition ${
                    alreadyPrepared
                      ? 'border-dnd-gold/80 bg-amber-500/5'
                      : alreadyKnown
                      ? 'border-emerald-600/60 bg-emerald-500/5'
                      : 'border-dnd-border-antique hover:border-dnd-gold'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 border-b border-dnd-border-antique/80 pb-2">
                      <div>
                        <span className="font-dnd-title font-bold text-sm text-dnd-crimson block">
                          {spell.name}
                        </span>
                        <span className="text-[11px] text-dnd-gold font-dnd-body italic block">
                          {spell.school} &bull; {spell.level === 0 ? 'Truco' : `Nivel ${spell.level}`} &bull;{' '}
                          {spell.castingTime} &bull; {spell.range}
                        </span>
                        <span className="text-[10px] text-dnd-ink-subtle font-mono block mt-0.5">
                          Clases: {spell.classes.join(', ')}
                        </span>
                      </div>

                      {/* Sellos */}
                      <div className="flex items-center gap-1">
                        {spell.components.verbal && (
                          <span className="px-1.5 py-0.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink-muted text-[10px] font-mono font-bold">
                            V
                          </span>
                        )}
                        {spell.components.somatic && (
                          <span className="px-1.5 py-0.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink-muted text-[10px] font-mono font-bold">
                            S
                          </span>
                        )}
                        {spell.components.material && (
                          <span className="px-1.5 py-0.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink-muted text-[10px] font-mono font-bold">
                            M
                          </span>
                        )}
                        {spell.concentration && (
                          <span
                            className="w-5 h-5 rounded-full bg-dnd-gold-surface text-dnd-gold border border-dnd-gold text-[10px] font-mono font-black flex items-center justify-center shadow-xs"
                            title="Requiere Concentración"
                          >
                            C
                          </span>
                        )}
                        {spell.ritual && (
                          <span
                            className="w-5 h-5 rounded-full bg-dnd-parchment-contrast text-dnd-crimson border border-dnd-crimson/50 text-[10px] font-mono font-black flex items-center justify-center shadow-xs"
                            title="Ritual"
                          >
                            R
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-dnd-ink font-dnd-body mt-2 leading-relaxed">
                      {spell.description}
                    </p>

                    {spell.effectSummary && (
                      <p className="text-[11px] text-dnd-ink-muted font-dnd-body italic mt-1">
                        Efecto: {spell.effectSummary}
                      </p>
                    )}
                  </div>

                  {/* Estado de Adquisición / Acciones de Catálogo */}
                  <div className="flex items-center justify-between pt-2 border-t border-dnd-border-antique/80 text-[11px] flex-wrap gap-2">
                    <div className="text-[10px] text-dnd-ink-muted font-dnd-title uppercase tracking-wider">
                      {alreadyPrepared ? (
                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Preparado
                        </span>
                      ) : alreadyKnown ? (
                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> En Grimorio / Conocido
                        </span>
                      ) : canCastLevel ? (
                        <span className="text-dnd-gold font-bold">
                          Disponible para {isWizard ? 'Copiar' : isUniversal ? 'Preparar' : 'Aprender'}
                        </span>
                      ) : (
                        <span className="text-dnd-crimson flex items-center gap-1">
                          <Lock className="w-3 h-3" /> Requiere Nivel Superior
                        </span>
                      )}
                    </div>

                    {/* Botón de Transcribir para Mago */}
                    {isWizard && !alreadyKnown && spell.level > 0 && canCastLevel && onLearnSpell && !readOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          onLearnSpell(spell.name, 'Mago');
                          triggerNotice(`"${spell.name}" ha sido copiado a tu Grimorio (${copyCost.goldGp} po y ${copyCost.hours}h).`, 'success');
                        }}
                        className="px-2.5 py-1 rounded-sm text-xs font-dnd-title font-bold bg-dnd-gold/20 text-dnd-ink border border-dnd-gold hover:bg-dnd-gold/30 cursor-pointer flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3 text-dnd-crimson" />
                        <span>Copiar ({copyCost.goldGp} po / {copyCost.hours}h)</span>
                      </button>
                    )}

                    {/* Botón de Preparar para Universal Casters */}
                    {isUniversal && !alreadyPrepared && canCastLevel && onTogglePreparedSpell && !readOnly && (
                      <button
                        type="button"
                        onClick={() => handleTogglePrepare(spell.name)}
                        className="px-2.5 py-1 rounded-sm text-xs font-dnd-title font-bold bg-dnd-crimson/15 text-dnd-crimson border border-dnd-crimson/50 hover:bg-dnd-crimson/25 cursor-pointer flex items-center gap-1"
                      >
                        <Zap className="w-3 h-3 text-dnd-gold" />
                        <span>+ Preparar</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VISTA 3: Progreso de Clases y Rasgos (Niveles 1 a 20)           */}
      {/* ============================================================== */}
      {activeSubTab === 'classes' && (
        <div className="space-y-6">
          {multiclassEntries.map(mc => {
            const features = getClassFeatures(mc.class);

            return (
              <div key={mc.class} className="space-y-4">
                {/* Encabezado Editorial de la Clase */}
                <div className="p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched space-y-2 shadow-md">
                  <div className="flex items-start justify-between gap-3 border-b border-dnd-border-antique/80 pb-2 flex-wrap">
                    <div>
                      <h3 className="font-dnd-title font-bold text-sm text-dnd-crimson uppercase tracking-wide flex items-center gap-2">
                        <Shield className="w-4 h-4 text-dnd-gold" />
                        {mc.class} {mc.subclass ? `(${mc.subclass})` : ''} &bull; Nivel {mc.level}
                      </h3>
                      <p className="text-xs text-dnd-ink-muted font-dnd-body">
                        {features.filter(f => mc.level >= f.level).length} de {features.length} rasgos desbloqueados
                      </p>
                    </div>

                    <DndBadge variant="gold" size="sm">
                      Nivel {mc.level}
                    </DndBadge>
                  </div>
                </div>

                {/* Listado de Rasgos */}
                <div className="grid grid-cols-1 gap-3">
                  {features.map(feature => {
                    const isUnlocked = mc.level >= feature.level;

                    return (
                      <div
                        key={feature.id}
                        className={`p-3.5 rounded-sm bg-dnd-parchment text-dnd-ink border-2 dnd-notched-sm space-y-1.5 shadow-xs transition ${
                          isUnlocked
                            ? 'border-dnd-gold/80 bg-amber-500/5'
                            : 'border-dnd-border-antique opacity-70 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            {isUnlocked ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                              <Lock className="w-4 h-4 text-dnd-ink-subtle shrink-0" />
                            )}
                            <div>
                              <span className="font-dnd-title font-bold text-sm text-dnd-crimson block">
                                {feature.name}
                              </span>
                              <span className="text-[11px] text-dnd-gold font-dnd-body italic">
                                Nivel {feature.level} {feature.subclass ? `• ${feature.subclass}` : ''}
                              </span>
                            </div>
                          </div>

                          {feature.resourceCost && (
                            <span className="px-2 py-0.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-terracotta text-[10px] font-dnd-title font-bold">
                              {feature.resourceCost}
                            </span>
                          )}
                        </div>

                        {feature.gearRestrictions && (
                          <div className="flex items-center gap-1 text-[11px] text-amber-800 dark:text-amber-400 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>{feature.gearRestrictions}</span>
                          </div>
                        )}

                        <p className="text-xs text-dnd-ink font-dnd-body leading-relaxed">
                          {feature.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================== */}
      {/* VISTA 4: Árbol de Aprendizaje y Progresión Futura (50% XP)      */}
      {/* ============================================================== */}
      {activeSubTab === 'progression' && (
        <div className="p-6 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched space-y-6 shadow-md">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-dnd-gold" />
              <h3 className="font-dnd-title font-bold text-base text-dnd-crimson uppercase tracking-wide">
                Progresión y Árbol de Aprendizaje Futuro
              </h3>
            </div>
            <p className="text-xs text-dnd-ink-muted font-dnd-body">
              Planificación táctica de mejoras de característica, dotes y rasgos para los siguientes niveles de campaña (Niveles 8, 9 y 10).
            </p>
            <TaperedRule variant="crimson" />
          </div>

          <div className="space-y-4">
            {/* Regla de Oro: Catch-up Multiclase al 50% */}
            <div className="p-4 rounded-sm bg-dnd-gold/10 border-2 border-dnd-gold/70 space-y-2">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-dnd-gold" />
                <h4 className="font-dnd-title font-bold text-xs text-dnd-crimson uppercase tracking-wider">
                  Regla de Mesa Oficial: Alcance de Multiclase al 50% de PX
                </h4>
              </div>
              <p className="text-xs text-dnd-ink font-dnd-body leading-relaxed">
                Para fomentar la versatilidad táctica y la narrativa de aprendizaje entre compañeros, tras alcanzar Nivel 7 en la clase principal, el coste de puntos de experiencia para subir niveles en clases secundarias (hasta Nivel 7) se <strong>reduce al 50%</strong>.
              </p>
            </div>

            {/* Hito Nivel 8 */}
            <div className="p-4 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-dnd-title font-bold text-xs text-dnd-crimson uppercase tracking-wider">
                  Nivel 8 (Mejora de Característica o Dote)
                </span>
                <DndBadge variant="gold" size="sm">
                  ASI / Dote
                </DndBadge>
              </div>
              <p className="text-xs text-dnd-ink font-dnd-body leading-relaxed">
                Aumento de Puntuación de Característica (+2 a un atributo o +1 a dos atributos) o elección de una dote general de D&D 5.5e (ej. <em>Combatiente con dos armas</em>, <em>Resiliente</em>, <em>Iniciativa Rápida</em>, <em>Alerta</em>). Si incrementas Constitución, tus PG aumentan en +1 retroactivo por cada nivel acumulado.
              </p>
            </div>

            {/* Hito Nivel 9 */}
            <div className="p-4 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-dnd-title font-bold text-xs text-dnd-crimson uppercase tracking-wider">
                  Nivel 9 (Bonificador por Competencia +4)
                </span>
                <DndBadge variant="parchment" size="sm">
                  PB +4
                </DndBadge>
              </div>
              <p className="text-xs text-dnd-ink font-dnd-body leading-relaxed">
                Tu bonificador por competencia asciende automáticamente a <strong className="text-dnd-crimson font-dnd-title">+4</strong>, incrementando todas tus tiradas de salvación competentes, habilidades, CD de conjuros y tiradas de ataque con armas.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
