'use client';

import React, { useState, useEffect } from 'react';
import {
  Package,
  Search,
  Filter,
  X,
  Plus,
  Sparkles,
  Shield,
  Swords,
  FlaskConical,
  Zap,
  CheckCircle2,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { DndBadge, TaperedRule } from '@segadores/ui';
import type { ItemEntry } from '@segadores/obsidian-engine';
import { CAMPAIGN_CHARACTERS } from '@/lib/campaign/characters';

export interface DmItemDistributorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onItemGranted?: (targetSlug: string, item: any, qty: number) => void;
}

export function DmItemDistributorModal({
  isOpen,
  onClose,
  onItemGranted
}: DmItemDistributorModalProps) {
  const [items, setItems] = useState<ItemEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Estado para el modal de concesión/otorgamiento
  const [grantingItem, setGrantingItem] = useState<ItemEntry | null>(null);
  const [targetSlug, setTargetSlug] = useState<string>('zuma');
  const [grantQty, setGrantQty] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [expandedSlugs, setExpandedSlugs] = useState<Record<string, boolean>>({});

  const toggleExpand = (slug: string) => {
    setExpandedSlugs(prev => ({
      ...prev,
      [slug]: !prev[slug]
    }));
  };

  useEffect(() => {
    if (!isOpen) return;

    let mounted = true;
    setLoading(true);

    fetch('/api/compendium/items')
      .then(res => res.json())
      .then(data => {
        if (mounted && Array.isArray(data.items)) {
          setItems(data.items);
        }
      })
      .catch(err => {
        console.error('Error cargando compendio:', err);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // Filtrado reactivo de objetos
  const filteredItems = items.filter(item => {
    // Excluir cualquier nota que tenga tag de índice o corresponda a un catálogo/índice
    if (
      item.tags?.some(t => {
        const norm = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        return norm === 'indice' || norm === 'index' || norm.includes('indice') || norm.includes('index');
      }) ||
      item.slug.includes('indice') ||
      item.slug.includes('index') ||
      item.name.toLowerCase().startsWith('índice') ||
      item.name.toLowerCase().startsWith('indice')
    ) {
      return false;
    }

    const q = search.toLowerCase().trim();
    if (q) {
      const matchName = item.name.toLowerCase().includes(q);
      const matchDesc = item.description.toLowerCase().includes(q);
      const matchTags = item.tags.some(t => t.toLowerCase().includes(q));
      if (!matchName && !matchDesc && !matchTags) return false;
    }

    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'weapons') return item.category === 'weapon';
    if (selectedCategory === 'armor') return item.category === 'armor' || item.category === 'shield';
    if (selectedCategory === 'magic') return item.category === 'magic_item' || item.requiresAttunement;
    if (selectedCategory === 'consumables') return item.category === 'consumable' || item.tags.includes('pocion') || item.tags.includes('consumible');
    if (selectedCategory === 'charges') return Boolean(item.maxCharges && item.maxCharges > 0);
    return true;
  });

  const handleOpenGrant = (item: ItemEntry) => {
    setGrantingItem(item);
    setGrantQty(1);
    setErrorMessage(null);
  };

  const handleConfirmGrant = async () => {
    if (!grantingItem) return;

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      const res = await fetch('/api/inventory/grant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetSlug,
          qty: grantQty,
          item: {
            slug: grantingItem.slug,
            name: grantingItem.name,
            category: grantingItem.category,
            requires_attunement: grantingItem.requiresAttunement,
            notes: grantingItem.description,
            charges: grantingItem.charges,
            maxCharges: grantingItem.maxCharges,
            rechargeRule: grantingItem.rechargeRule,
            riskOnEmpty: grantingItem.riskOnEmpty,
            tags: grantingItem.tags,
            weapon: grantingItem.weapon,
            armor: grantingItem.armor
          }
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al otorgar el objeto');
      }

      onItemGranted?.(targetSlug, data.grantedItem || grantingItem, grantQty);

      const targetLabel =
        targetSlug === 'campaign_vault'
          ? 'Baúl Comunal de la Compañía'
          : CAMPAIGN_CHARACTERS.find(c => c.slug === targetSlug)?.name || targetSlug;

      setToastMessage(`¡Otorgado x${grantQty} "${grantingItem.name}" a ${targetLabel}!`);
      setGrantingItem(null);

      setTimeout(() => {
        setToastMessage(null);
      }, 4000);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error inesperado');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in">
      <div className="w-full max-w-4xl max-h-[90vh] bg-dnd-parchment text-dnd-ink border-4 border-dnd-gold rounded-sm dnd-notched flex flex-col shadow-2xl relative overflow-hidden">
        {/* Cabecera del Compendio */}
        <div className="p-5 border-b border-dnd-border-antique bg-dnd-parchment-contrast flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-sm bg-dnd-crimson border-2 border-dnd-gold flex items-center justify-center text-dnd-gold shadow-md shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-dnd-title font-bold text-lg text-dnd-crimson uppercase tracking-wide">
                  Compendio y Distribución de Objetos (DM)
                </h2>
                <DndBadge variant="gold" size="sm">
                  Copias Infinitas ✨
                </DndBadge>
              </div>
              <p className="text-xs text-dnd-ink-muted font-dnd-body">
                Selecciona cualquier objeto del tesoro oficial de Segadores de Orcos y adiciónalo a un aventurero o al baúl.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded text-dnd-ink-muted hover:text-dnd-crimson hover:bg-dnd-parchment transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Notificación Toast de Éxito */}
        {toastMessage && (
          <div className="bg-emerald-700 text-white px-4 py-2.5 text-xs font-dnd-title font-bold flex items-center gap-2 shadow-md animate-in slide-in-from-top">
            <CheckCircle2 className="w-4 h-4 text-emerald-200 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Barra de Filtros y Búsqueda */}
        <div className="p-4 border-b border-dnd-border-antique space-y-3 bg-dnd-parchment">
          <div className="relative">
            <Search className="w-4 h-4 text-dnd-ink-muted absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Buscar por nombre, palabra clave, efecto o propiedad..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs font-dnd-title rounded bg-dnd-parchment-contrast border-2 border-dnd-border-antique text-dnd-ink focus:border-dnd-gold outline-hidden"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'all', label: 'Todos' },
              { id: 'weapons', label: 'Armas' },
              { id: 'armor', label: 'Armaduras / Escudos' },
              { id: 'magic', label: 'Objetos Mágicos' },
              { id: 'consumables', label: 'Pociones / Consumibles' },
              { id: 'charges', label: 'Con Cargas' }
            ].map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-2.5 py-1 rounded text-xs font-dnd-title font-bold transition border ${
                  selectedCategory === cat.id
                    ? 'bg-dnd-crimson border-dnd-gold text-white shadow-xs'
                    : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink hover:border-dnd-gold'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Lista de Objetos */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-dnd-ink-muted space-y-2">
              <Loader2 className="w-6 h-6 animate-spin text-dnd-gold" />
              <span className="text-xs font-dnd-title">Cargando compendio de objetos de la campaña...</span>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-12 text-center text-dnd-ink-muted space-y-1">
              <p className="text-sm font-dnd-title font-bold">No se encontraron objetos con ese criterio.</p>
              <p className="text-xs">Prueba con otro término de búsqueda o categoría.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredItems.map(item => {
                const isExpanded = Boolean(expandedSlugs[item.slug]);
                const isLongDesc = Boolean(item.description && item.description.length > 130);

                return (
                  <div
                    key={item.slug}
                    className="p-3.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique hover:border-dnd-gold transition flex flex-col justify-between gap-3 shadow-xs"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-dnd-title font-bold text-sm text-dnd-crimson leading-tight">
                          {item.name}
                        </h4>
                        <div className="flex items-center gap-1 shrink-0">
                          {item.rarity && (
                            <DndBadge variant="gold" size="sm">
                              {item.rarity}
                            </DndBadge>
                          )}
                          {item.requiresAttunement && (
                            <DndBadge variant="parchment" size="sm">
                              Sintonización
                            </DndBadge>
                          )}
                        </div>
                      </div>

                      <div className="text-[10px] text-dnd-ink-muted font-dnd-title uppercase tracking-wider">
                        • {item.category} {item.maxCharges ? `• ${item.maxCharges} cargas` : ''} •
                      </div>

                      <p
                        className={`text-xs text-dnd-ink font-dnd-body leading-relaxed ${
                          isExpanded ? '' : 'line-clamp-3'
                        }`}
                      >
                        {item.description}
                      </p>

                      {isLongDesc && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(item.slug)}
                          className="text-[11px] font-dnd-title font-bold text-dnd-crimson hover:text-dnd-gold transition inline-flex items-center gap-1 cursor-pointer select-none"
                        >
                          <span>{isExpanded ? 'Ver menos' : 'Ver más...'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                      )}

                      {item.rechargeRule && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold italic">
                          {item.rechargeRule}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-dnd-border-antique/80 flex items-center justify-between">
                      <span className="text-[10px] text-dnd-ink-muted font-mono truncate max-w-[180px]">
                        {item.tags.join(', ')}
                      </span>

                      <button
                        onClick={() => handleOpenGrant(item)}
                        className="px-3 py-1 rounded bg-dnd-crimson border border-dnd-gold text-white font-dnd-title font-bold text-xs uppercase tracking-wider hover:bg-dnd-crimson-hover shadow-xs flex items-center gap-1.5 transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Adicionar</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal de Adjudicación / Otorgamiento */}
        {grantingItem && (
          <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 animate-in fade-in">
            <div className="w-full max-w-md bg-dnd-parchment text-dnd-ink border-4 border-dnd-gold rounded-sm dnd-notched p-5 space-y-4 shadow-2xl relative">
              <button
                onClick={() => setGrantingItem(null)}
                className="absolute top-4 right-4 text-dnd-ink-muted hover:text-dnd-crimson"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="border-b border-dnd-border-antique pb-2">
                <span className="text-[10px] font-dnd-title font-bold text-dnd-gold uppercase tracking-wider block">
                  Otorgar al Inventario
                </span>
                <h3 className="font-dnd-title font-bold text-base text-dnd-crimson">
                  {grantingItem.name}
                </h3>
                {grantingItem.description && (
                  <p className="text-xs text-dnd-ink font-dnd-body mt-1.5 max-h-24 overflow-y-auto pr-1 leading-relaxed border-l-2 border-dnd-gold pl-2 italic bg-dnd-parchment-contrast/60 rounded-xs py-1">
                    {grantingItem.description}
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-dnd-title font-bold text-dnd-ink block mb-1">
                    Destinatario:
                  </label>
                  <select
                    value={targetSlug}
                    onChange={e => setTargetSlug(e.target.value)}
                    className="w-full p-2 text-xs font-dnd-title rounded bg-dnd-parchment border-2 border-dnd-border-antique text-dnd-ink focus:border-dnd-gold outline-hidden"
                  >
                    <optgroup label="Héroes de la Mesa">
                      {CAMPAIGN_CHARACTERS.map(c => (
                        <option key={c.slug} value={c.slug}>
                          👤 {c.name} ({c.characterClass})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Tesoro Compartido">
                      <option value="campaign_vault">
                        📦 Baúl Comunal de la Compañía
                      </option>
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-dnd-title font-bold text-dnd-ink block mb-1">
                    Cantidad a otorgar (copias infinitas disponibles):
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={grantQty}
                    onChange={e => setGrantQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full p-2 text-xs font-dnd-title font-bold rounded bg-dnd-parchment border-2 border-dnd-border-antique text-dnd-ink focus:border-dnd-gold outline-hidden"
                  />
                </div>

                {errorMessage && (
                  <p className="text-xs text-red-600 bg-red-100 dark:bg-red-950/40 p-2 rounded border border-red-300">
                    {errorMessage}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-dnd-border-antique">
                <button
                  onClick={() => setGrantingItem(null)}
                  disabled={isSubmitting}
                  className="px-3 py-1.5 rounded text-xs font-dnd-title font-bold text-dnd-ink-muted hover:text-dnd-ink transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmGrant}
                  disabled={isSubmitting}
                  className="px-4 py-1.5 rounded bg-dnd-crimson border-2 border-dnd-gold text-white font-dnd-title font-bold text-xs uppercase tracking-wider hover:bg-dnd-crimson-hover shadow-md transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmitting ? 'Otorgando...' : 'Confirmar Entrega'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
