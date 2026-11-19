import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentPlayer } from '@/lib/auth/get-current-player';
import { createAdminClient } from '@/lib/supabase/admin';
import type { InventoryItem } from '@segadores/dnd-core';

export const dynamic = 'force-dynamic';

/**
 * POST /api/inventory/grant
 * Permite exclusivamente al Dungeon Master otorgar copias de un objeto
 * a cualquier aventurero o al baúl de la compañía.
 */
export async function POST(request: NextRequest) {
  try {
    const { player, user } = await getCurrentPlayer();

    if (!player && !user) {
      return NextResponse.json({ error: 'Sesión no iniciada.' }, { status: 401 });
    }

    if (player?.role !== 'dm') {
      return NextResponse.json(
        { error: 'Acceso denegado. Solo el Dungeon Master puede otorgar objetos libremente.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || !body.targetSlug || !body.item) {
      return NextResponse.json(
        { error: 'Parámetros inválidos. Se requiere "targetSlug" y el objeto "item".' },
        { status: 400 }
      );
    }

    const targetSlug = String(body.targetSlug).trim();
    const qty = Math.max(1, parseInt(body.qty, 10) || 1);
    const itemData = body.item as Partial<InventoryItem>;

    if (!itemData.slug || !itemData.name) {
      return NextResponse.json(
        { error: 'El objeto debe incluir al menos "slug" y "name".' },
        { status: 400 }
      );
    }

    const fullItem: InventoryItem = {
      slug: itemData.slug,
      name: itemData.name,
      category: itemData.category || 'gear',
      qty,
      equipped: false,
      requires_attunement: Boolean(itemData.requires_attunement),
      attuned: false,
      notes: itemData.notes || '',
      charges: itemData.charges,
      maxCharges: itemData.maxCharges,
      rechargeRule: itemData.rechargeRule,
      riskOnEmpty: itemData.riskOnEmpty,
      tags: itemData.tags || [],
      weapon: itemData.weapon,
      armor: itemData.armor
    };

    let admin;
    try {
      admin = createAdminClient();
    } catch {
      return NextResponse.json({
        success: true,
        persistedLocally: true,
        targetSlug,
        grantedItem: fullItem,
        qty,
        message: 'Objeto otorgado localmente (modo offline).'
      });
    }

    const isTargetVault = targetSlug === 'campaign_vault' || targetSlug === 'vault';
    let targetInventory: InventoryItem[] = [];

    if (isTargetVault) {
      const { data: vaultData } = await admin
        .from('campaign_vault')
        .select('items')
        .limit(1)
        .single();
      targetInventory = (vaultData?.items as InventoryItem[]) || [];
    } else {
      const { data: charData, error: charErr } = await admin
        .from('characters')
        .select('inventory')
        .eq('slug', targetSlug)
        .single();
      if (charErr) {
        return NextResponse.json({ error: `Destinatario no encontrado: ${charErr.message}` }, { status: 404 });
      }
      targetInventory = (charData?.inventory as InventoryItem[]) || [];
    }

    // Agregar o incrementar cantidad
    const existingIndex = targetInventory.findIndex(i => i.slug === fullItem.slug);
    let updatedInventory: InventoryItem[];

    if (existingIndex >= 0) {
      updatedInventory = targetInventory.map((it, idx) =>
        idx === existingIndex ? { ...it, qty: it.qty + qty } : it
      );
    } else {
      updatedInventory = [...targetInventory, fullItem];
    }

    if (isTargetVault) {
      await admin.from('campaign_vault').update({ items: updatedInventory }).not('id', 'is', null);
    } else {
      await admin.from('characters').update({ inventory: updatedInventory }).eq('slug', targetSlug);
    }

    return NextResponse.json({
      success: true,
      targetSlug,
      grantedItem: fullItem,
      qty,
      inventory: updatedInventory
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error inesperado';
    console.error('[API inventory/grant] Excepción:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
