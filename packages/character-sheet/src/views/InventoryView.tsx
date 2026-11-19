import React, { useState } from 'react';
import {
  Package,
  Shield,
  Swords,
  Sparkles,
  Coins,
  Check,
  Power,
  AlertTriangle,
  Info,
  Filter,
  Send,
  FlaskConical,
  Zap,
  Sun,
  X,
  Plus,
  Minus,
  Trash2
} from 'lucide-react';
import { DndBadge, TaperedRule } from '@segadores/ui';
import type { BaseViewProps, TransferTarget } from '../types.ts';
import {
  type InventoryItem,
  type InventoryCategory,
  isConsumableItem
} from '@segadores/dnd-core';
import { AttunementTracker } from '../components/AttunementTracker.tsx';

export function InventoryView({
  character,
  readOnly = false,
  onToggleAttunement,
  onToggleEquipped,
  onTransferItem,
  onConsumeItem,
  onDropItem,
  onUpdateItemCharges,
  availableTransferTargets = []
}: BaseViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [transferringItem, setTransferringItem] = useState<InventoryItem | null>(null);
  const [targetSlug, setTargetSlug] = useState<string>('');
  const [transferQty, setTransferQty] = useState<number>(1);
  const [isSubmittingTransfer, setIsSubmittingTransfer] = useState<boolean>(false);
  const [droppingItem, setDroppingItem] = useState<InventoryItem | null>(null);
  const [dropQty, setDropQty] = useState<number>(1);
  const [isSubmittingDrop, setIsSubmittingDrop] = useState<boolean>(false);
  const [dropFeedback, setDropFeedback] = useState<string | null>(null);
  const [transferFeedback, setTransferFeedback] = useState<string | null>(null);

  const items = character.inventory || [];
  const currency = character.currency || { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
  const attunementSlots = character.attunement_slots || 3;

  // Contar sintonizados activos
  const attunedItems = items.filter(i => i.requires_attunement && i.attuned);
  const attunedCount = attunedItems.length;

  // Helpers semánticos canónicos y resilientes para clasificación de inventario
  const isItemArmorOrShield = (item: InventoryItem) => {
    if (item.category === 'armor' || item.category === 'shield') return true;
    if (item.armor !== undefined) return true;
    const lower = item.name.toLowerCase();
    if (
      lower.includes('armadura') ||
      lower.includes('cota de') ||
      lower.includes('coraza') ||
      lower.includes('placas') ||
      lower.includes('cuero reforzado')
    )
      return true;
    if (lower.includes('escudo') && !lower.includes('broche') && !lower.includes('hechizo')) return true;
    return false;
  };

  const isItemWeapon = (item: InventoryItem) => {
    if (item.category === 'weapon' || item.weapon !== undefined) return true;
    const lower = item.name.toLowerCase();
    return (
      (lower.includes('espada') ||
        lower.includes('estoque') ||
        lower.includes('daga') ||
        lower.includes('arco') ||
        lower.includes('cimitarra') ||
        lower.includes('ballesta') ||
        lower.includes('bastón')) &&
      !lower.includes('herramientas')
    );
  };

  const isItemMagic = (item: InventoryItem) => {
    if (item.category === 'magic_item' || item.requires_attunement) return true;
    if ((item.armor?.magicalBonus ?? 0) > 0) return true;
    if ((item.weapon?.magicalBonus ?? 0) > 0) return true;
    const lower = item.name.toLowerCase();
    return (
      lower.includes('mágico') ||
      lower.includes('mágica') ||
      lower.includes('rúnic') ||
      lower.includes('+1') ||
      lower.includes('+2') ||
      lower.includes('+3') ||
      lower.includes('+5') ||
      lower.includes('gorthok') ||
      lower.includes('mithral')
    );
  };

  const getItemCategoryLabel = (item: InventoryItem) => {
    const lower = item.name.toLowerCase();
    if (
      item.category === 'shield' ||
      item.armor?.armorType === 'shield' ||
      (lower.includes('escudo') && !lower.includes('broche'))
    ) {
      return 'Escudo';
    }
    if (
      item.category === 'armor' ||
      item.armor !== undefined ||
      lower.includes('armadura') ||
      lower.includes('cota de') ||
      lower.includes('placas')
    ) {
      return 'Armadura';
    }
    if (item.category === 'weapon' || item.weapon !== undefined || isItemWeapon(item)) {
      return 'Arma';
    }
    if (isConsumableItem(item)) {
      return 'Consumible';
    }
    if (item.category === 'magic_item' || item.requires_attunement) {
      return 'Objeto Mágico';
    }
    return 'Equipo de Aventura';
  };

  // Filtrado de objetos
  const filteredItems = items.filter(item => {
    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'attuned') return item.requires_attunement && item.attuned;
    if (selectedCategory === 'weapons') return isItemWeapon(item);
    if (selectedCategory === 'armor') return isItemArmorOrShield(item);
    if (selectedCategory === 'magic') return isItemMagic(item);
    if (selectedCategory === 'consumables') return isConsumableItem(item);
    if (selectedCategory === 'gear') return !isItemWeapon(item) && !isItemArmorOrShield(item) && !isConsumableItem(item);
    return true;
  });

  const handleOpenTransferModal = (item: InventoryItem) => {
    setTransferringItem(item);
    setTransferQty(1);
    setTransferFeedback(null);
    if (availableTransferTargets.length > 0) {
      setTargetSlug(availableTransferTargets[0].slug);
    }
  };

  const handleConfirmTransfer = async () => {
    if (!transferringItem || !targetSlug || !onTransferItem) return;
    try {
      setIsSubmittingTransfer(true);
      await onTransferItem(transferringItem.slug, targetSlug, transferQty);
      setTransferringItem(null);
    } catch (err: any) {
      setTransferFeedback(err?.message || 'Error al transferir el objeto');
    } finally {
      setIsSubmittingTransfer(false);
    }
  };

  const handleOpenDropModal = (item: InventoryItem) => {
    setDroppingItem(item);
    setDropQty(1);
    setDropFeedback(null);
  };

  const handleConfirmDrop = async () => {
    if (!droppingItem || !onDropItem) return;
    try {
      setIsSubmittingDrop(true);
      await onDropItem(droppingItem.slug, dropQty);
      setDroppingItem(null);
    } catch (err: any) {
      setDropFeedback(err?.message || 'Error al soltar el objeto');
    } finally {
      setIsSubmittingDrop(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Panel Superior: Sintonización y Monedero Personal Canónico */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* Gestor de Sintonización Mágica */}
        <div className="lg:col-span-2">
          <AttunementTracker
            attunedCount={attunedCount}
            maxSlots={attunementSlots}
          />
        </div>

        {/* Monedero de 5 Divisas Canónicas D&D 5e */}
        <div className="p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched space-y-3 shadow-md">
          <div className="flex items-center justify-between border-b border-dnd-border-antique/80 pb-2">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-dnd-gold" />
              <h4 className="font-dnd-title font-bold text-xs text-dnd-crimson uppercase tracking-wider">
                Monedero Canónico
              </h4>
            </div>
            <span className="text-[10px] text-dnd-ink-muted font-dnd-title uppercase">5 Divisas</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 text-center">
            <div className="p-2 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique">
              <span className="text-[10px] text-dnd-terracotta font-dnd-title font-black block uppercase">PC</span>
              <span className="text-xs font-dnd-title font-bold text-dnd-terracotta">{currency.cp}</span>
            </div>
            <div className="p-2 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique">
              <span className="text-[10px] text-dnd-ink-subtle font-dnd-title font-black block uppercase">PP</span>
              <span className="text-xs font-dnd-title font-bold text-dnd-ink">{currency.sp}</span>
            </div>
            <div className="p-2 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique">
              <span className="text-[10px] text-sky-600 dark:text-sky-400 font-dnd-title font-black block uppercase">PE</span>
              <span className="text-xs font-dnd-title font-bold text-sky-700 dark:text-sky-300">{currency.ep}</span>
            </div>
            <div className="p-2 rounded-sm bg-dnd-gold-surface border-2 border-dnd-gold shadow-sm">
              <span className="text-[10px] text-dnd-gold font-dnd-title font-black block uppercase">PO</span>
              <span className="text-xs font-dnd-title font-black text-dnd-gold">{currency.gp}</span>
            </div>
            <div className="p-2 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique">
              <span className="text-[10px] text-teal-600 dark:text-teal-400 font-dnd-title font-black block uppercase">PPT</span>
              <span className="text-xs font-dnd-title font-bold text-teal-700 dark:text-teal-300">{currency.pp}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Filtros de Categoría de Inventario */}
      <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-dnd-border-antique/80">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'all', label: 'Todos los Objetos', count: items.length },
            { id: 'attuned', label: 'Sintonizados', count: attunedCount },
            { id: 'weapons', label: 'Armas', count: items.filter(isItemWeapon).length },
            { id: 'armor', label: 'Armaduras / Escudos', count: items.filter(isItemArmorOrShield).length },
            { id: 'magic', label: 'Mágicos & Raros', count: items.filter(isItemMagic).length },
            { id: 'consumables', label: 'Pociones & Consumibles', count: items.filter(isConsumableItem).length },
            {
              id: 'gear',
              label: 'Equipo & Mochila',
              count: items.filter(i => !isItemWeapon(i) && !isItemArmorOrShield(i) && !isConsumableItem(i)).length
            }
          ].map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-dnd-title font-bold transition flex items-center gap-1.5 border ${
                selectedCategory === cat.id
                  ? 'bg-dnd-crimson border-dnd-gold text-white shadow-sm'
                  : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink hover:border-dnd-gold'
              }`}
            >
              <span>{cat.label}</span>
              <span className="text-xs px-1.5 py-0.5 rounded-md bg-dnd-parchment text-dnd-crimson font-bold">
                {cat.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 3. Lista de Objetos del Inventario (Tarjetas de Objeto Mágico D&D 5e) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredItems.map(item => {
          const isAttuned = item.requires_attunement && item.attuned;
          const isEquipped = item.equipped;
          const isConsumable = isConsumableItem(item);
          const hasCharges = item.maxCharges !== undefined && item.maxCharges > 0;
          const currentCharges = item.charges ?? 0;
          const isAtRisk = hasCharges && currentCharges === 0 && Boolean(item.riskOnEmpty);

          return (
            <div
              key={item.slug}
              className={`p-4 rounded-sm border-2 transition flex flex-col justify-between space-y-3 relative dnd-notched shadow-sm ${
                isAttuned
                  ? 'bg-dnd-gold-surface/40 border-dnd-gold'
                  : isEquipped
                  ? 'bg-dnd-parchment border-dnd-terracotta'
                  : 'bg-dnd-parchment border-dnd-border-antique text-dnd-ink'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-dnd-title font-bold text-sm text-dnd-crimson uppercase tracking-wide">
                        {item.name}
                      </span>
                      {item.qty > 1 && (
                        <span className="text-[10px] font-dnd-title font-bold px-1.5 py-0.5 rounded-sm bg-dnd-parchment-contrast text-dnd-crimson border border-dnd-border-antique">
                          x{item.qty}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-dnd-ink-muted font-dnd-title uppercase tracking-wider block mt-0.5">
                      • {getItemCategoryLabel(item)} •
                    </span>
                  </div>

                  {/* Badges de Estado */}
                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                    {item.requires_attunement && (
                      <DndBadge variant={isAttuned ? 'gold' : 'parchment'} size="sm">
                        {isAttuned ? 'Sintonizado ✨' : 'Sin sintonizar'}
                      </DndBadge>
                    )}

                    {isEquipped && (
                      <DndBadge variant="crimson" size="sm">
                        Equipado
                      </DndBadge>
                    )}

                    {isConsumable && (
                      <DndBadge variant="parchment" size="sm">
                        Consumible 🧪
                      </DndBadge>
                    )}
                  </div>
                </div>

                {/* Gestor Dinámico de Cargas de Objetos Mágicos */}
                {hasCharges && (
                  <div className="mt-3 p-2.5 rounded-sm bg-dnd-gold-surface/30 border border-dnd-gold/60 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 font-dnd-title font-bold text-dnd-leather-dark dark:text-amber-300">
                        <Zap className="w-3.5 h-3.5 text-dnd-gold fill-dnd-gold" />
                        <span>Cargas Mágicas:</span>
                        <span className="px-1.5 py-0.2 rounded bg-dnd-parchment text-dnd-crimson border border-dnd-gold/50">
                          {currentCharges} / {item.maxCharges}
                        </span>
                      </div>

                      {!readOnly && onUpdateItemCharges && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => onUpdateItemCharges(item.slug, -1)}
                            disabled={currentCharges <= 0}
                            title="Gastar 1 carga"
                            className="p-1 rounded bg-dnd-parchment border border-dnd-border-antique text-dnd-crimson hover:bg-dnd-crimson hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => onUpdateItemCharges(item.slug, 1)}
                            disabled={currentCharges >= (item.maxCharges ?? 0)}
                            title="Recargar 1 carga"
                            className="p-1 rounded bg-dnd-parchment border border-dnd-border-antique text-emerald-700 hover:bg-emerald-700 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Regla oficial de recarga */}
                    {item.rechargeRule && (
                      <p className="text-[11px] text-dnd-ink-muted flex items-center gap-1 italic">
                        <Sun className="w-3 h-3 text-amber-500 shrink-0" />
                        <span>{item.rechargeRule}</span>
                      </p>
                    )}

                    {/* Alerta de riesgo de destrucción al llegar a 0 */}
                    {isAtRisk && (
                      <div className="p-1.5 rounded bg-red-950/20 border border-red-500/60 text-[11px] text-red-700 dark:text-red-300 flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                        <span className="font-semibold">{item.riskOnEmpty}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Notas y Descripción Canónica */}
                {item.notes && (
                  <p className="text-xs text-dnd-ink font-dnd-body mt-2 leading-relaxed italic bg-dnd-parchment-contrast/70 p-2.5 rounded-sm border border-dnd-border-antique/80">
                    <strong className="font-dnd-title not-italic font-bold text-dnd-crimson">Propiedad. </strong>
                    {item.notes}
                  </p>
                )}
              </div>

              {/* Botones de Acción (Equipar / Sintonizar / Consumir / Transferir) */}
              {!readOnly && (
                <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-dnd-border-antique/80 text-xs">
                  {/* Botón de Transferencia ("Dar a...") */}
                  {availableTransferTargets.length > 0 && onTransferItem && (
                    <button
                      onClick={() => handleOpenTransferModal(item)}
                      className="px-2.5 py-1 rounded-sm border border-dnd-gold bg-dnd-parchment-contrast font-dnd-title font-bold text-xs uppercase tracking-wider text-dnd-leather-dark dark:text-amber-200 hover:bg-dnd-gold hover:text-dnd-leather-dark transition flex items-center gap-1.5 shadow-sm"
                    >
                      <Send className="w-3 h-3" />
                      <span>Dar a...</span>
                    </button>
                  )}

                  {onDropItem && (
                    <button
                      onClick={() => handleOpenDropModal(item)}
                      aria-label={`Soltar ${item.name}`}
                      className="px-2.5 py-1 rounded-sm border border-red-600/70 bg-transparent text-red-700 dark:text-red-300 font-dnd-title font-bold text-xs uppercase tracking-wider hover:bg-red-700 hover:text-white transition flex items-center gap-1.5 shadow-sm"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Soltar</span>
                    </button>
                  )}

                  <div className="flex items-center gap-1.5 ml-auto">
                    {/* Botón de Consumir (Pociones / Pergaminos) */}
                    {isConsumable && onConsumeItem && (
                      <button
                        onClick={() => onConsumeItem(item.slug)}
                        className="px-2.5 py-1 rounded-sm border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-dnd-title font-bold text-xs uppercase tracking-wider hover:bg-emerald-600 hover:text-white transition flex items-center gap-1 shadow-sm"
                      >
                        <FlaskConical className="w-3 h-3" />
                        <span>Consumir (1)</span>
                      </button>
                    )}

                    {/* Botón de Equipar/Desequipar (Armas, Armaduras y Escudos) */}
                    {(isItemWeapon(item) || isItemArmorOrShield(item)) && (
                      <button
                        onClick={() => onToggleEquipped?.(item.slug)}
                        className={`px-3 py-1 rounded-sm border font-dnd-title font-bold text-xs uppercase tracking-wider transition shadow-sm ${
                          isEquipped
                            ? 'bg-dnd-crimson border-dnd-crimson-hover text-white hover:bg-dnd-crimson-hover'
                            : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-crimson hover:bg-dnd-parchment'
                        }`}
                      >
                        {isEquipped ? 'Desequipar' : 'Equipar'}
                      </button>
                    )}

                    {/* Interruptor de Sintonización */}
                    {item.requires_attunement && (
                      <button
                        onClick={() => onToggleAttunement?.(item.slug)}
                        className={`px-3 py-1 rounded-sm border font-dnd-title font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition shadow-sm ${
                          isAttuned
                            ? 'bg-dnd-gold border-dnd-gold-light text-dnd-leather-dark hover:bg-dnd-gold-light'
                            : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-crimson hover:bg-dnd-parchment'
                        }`}
                      >
                        <Sparkles className="w-3 h-3" />
                        {isAttuned ? 'Desintonizar' : 'Sintonizar'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal Interactivo de Transferencia de Objetos ("Dar a...") */}
      {transferringItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-dnd-parchment text-dnd-ink border-4 border-dnd-gold rounded-sm dnd-notched p-5 space-y-4 shadow-2xl relative">
            <button
              onClick={() => setTransferringItem(null)}
              className="absolute top-4 right-4 text-dnd-ink-muted hover:text-dnd-crimson transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="border-b border-dnd-border-antique pb-3">
              <span className="text-[10px] font-dnd-title uppercase tracking-widest text-dnd-gold font-bold block">
                Compañía Segadores de Orcos
              </span>
              <h3 className="font-dnd-title font-bold text-lg text-dnd-crimson flex items-center gap-2">
                <Send className="w-5 h-5" />
                <span>Entregar Objeto</span>
              </h3>
            </div>

            <div className="p-3 rounded bg-dnd-parchment-contrast border border-dnd-border-antique space-y-1">
              <span className="text-xs text-dnd-ink-muted font-dnd-title uppercase block">Objeto seleccionado:</span>
              <p className="font-dnd-title font-bold text-sm text-dnd-leather-dark dark:text-amber-200">
                {transferringItem.name}
              </p>
              <span className="text-xs text-dnd-ink-muted">
                Cantidad disponible en inventario: <strong>{transferringItem.qty}</strong>
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-dnd-title font-bold text-dnd-ink block mb-1">
                  Destinatario (Compañero o Baúl de la Compañía):
                </label>
                <select
                  value={targetSlug}
                  onChange={e => setTargetSlug(e.target.value)}
                  className="w-full p-2 text-xs font-dnd-title font-medium rounded bg-dnd-parchment border-2 border-dnd-border-antique text-dnd-ink focus:border-dnd-gold outline-hidden"
                >
                  {availableTransferTargets.map(target => (
                    <option key={target.slug} value={target.slug}>
                      {target.isVault ? `📦 ${target.name}` : `👤 ${target.name}`}
                    </option>
                  ))}
                </select>
              </div>

              {transferringItem.qty > 1 && (
                <div>
                  <label className="text-xs font-dnd-title font-bold text-dnd-ink block mb-1">
                    Cantidad a transferir (1 a {transferringItem.qty}):
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={transferringItem.qty}
                    value={transferQty}
                    onChange={e => setTransferQty(Math.max(1, Math.min(transferringItem.qty, parseInt(e.target.value, 10) || 1)))}
                    className="w-full p-2 text-xs font-dnd-title font-bold rounded bg-dnd-parchment border-2 border-dnd-border-antique text-dnd-ink focus:border-dnd-gold outline-hidden"
                  />
                </div>
              )}

              {transferFeedback && (
                <p className="text-xs text-red-600 font-semibold bg-red-100 dark:bg-red-950/40 p-2 rounded border border-red-300">
                  {transferFeedback}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-dnd-border-antique">
              <button
                onClick={() => setTransferringItem(null)}
                disabled={isSubmittingTransfer}
                className="px-3 py-1.5 rounded text-xs font-dnd-title font-bold text-dnd-ink-muted hover:text-dnd-ink transition"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmTransfer}
                disabled={isSubmittingTransfer || !targetSlug}
                className="px-4 py-1.5 rounded bg-dnd-crimson border-2 border-dnd-gold text-white font-dnd-title font-bold text-xs uppercase tracking-wider hover:bg-dnd-crimson-hover shadow-md transition disabled:opacity-50"
              >
                {isSubmittingTransfer ? 'Transfiriendo...' : 'Confirmar Entrega'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmación para Soltar / Eliminar un Objeto */}
      {droppingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => !isSubmittingDrop && setDroppingItem(null)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="drop-item-title"
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-dnd-parchment text-dnd-ink border-4 border-red-700 rounded-sm dnd-notched p-5 space-y-4 shadow-2xl relative"
          >
            <button
              onClick={() => setDroppingItem(null)}
              disabled={isSubmittingDrop}
              aria-label="Cerrar"
              className="absolute top-4 right-4 text-dnd-ink-muted hover:text-dnd-crimson transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="border-b border-dnd-border-antique pb-3 pr-8">
              <h3 id="drop-item-title" className="font-dnd-title font-bold text-lg text-red-700 dark:text-red-300 flex items-center gap-2">
                <Trash2 className="w-5 h-5" />
                <span>¿Soltar este objeto?</span>
              </h3>
            </div>

            <div className="p-3 rounded bg-dnd-parchment-contrast border border-dnd-border-antique space-y-1">
              <p className="font-dnd-title font-bold text-sm text-dnd-crimson">{droppingItem.name}</p>
              <span className="text-xs text-dnd-ink-muted">
                Cantidad en inventario: <strong>{droppingItem.qty}</strong>
              </span>
            </div>

            {droppingItem.qty > 1 && (
              <div>
                <label htmlFor="drop-qty" className="text-xs font-dnd-title font-bold text-dnd-ink block mb-1">
                  Cantidad a soltar (1 a {droppingItem.qty}):
                </label>
                <input
                  id="drop-qty"
                  type="number"
                  min={1}
                  max={droppingItem.qty}
                  value={dropQty}
                  onChange={e =>
                    setDropQty(Math.max(1, Math.min(droppingItem.qty, parseInt(e.target.value, 10) || 1)))
                  }
                  className="w-full p-2 text-xs font-dnd-title font-bold rounded bg-dnd-parchment border-2 border-dnd-border-antique text-dnd-ink focus:border-dnd-gold outline-hidden"
                />
              </div>
            )}

            <p className="text-xs text-red-700 dark:text-red-300 font-semibold bg-red-100 dark:bg-red-950/40 p-2 rounded border border-red-300 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                {dropQty >= droppingItem.qty
                  ? 'El objeto desaparecerá por completo de tu inventario.'
                  : `Se soltarán ${dropQty} y te quedarán ${droppingItem.qty - dropQty}.`}{' '}
                Esta acción no se puede deshacer.
              </span>
            </p>

            {dropFeedback && (
              <p className="text-xs text-red-600 font-semibold bg-red-100 dark:bg-red-950/40 p-2 rounded border border-red-300">
                {dropFeedback}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-dnd-border-antique">
              <button
                onClick={() => setDroppingItem(null)}
                disabled={isSubmittingDrop}
                className="px-3 py-1.5 rounded text-xs font-dnd-title font-bold text-dnd-ink-muted hover:text-dnd-ink transition"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmDrop}
                disabled={isSubmittingDrop}
                className="px-4 py-1.5 rounded bg-red-700 border-2 border-red-900 text-white font-dnd-title font-bold text-xs uppercase tracking-wider hover:bg-red-800 shadow-md transition disabled:opacity-50 flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isSubmittingDrop ? 'Soltando...' : 'Sí, soltar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
