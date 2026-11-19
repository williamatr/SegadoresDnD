import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentPlayer } from '@/lib/auth/get-current-player';
import { createAdminClient } from '@/lib/supabase/admin';
import { transferInventoryItem, type InventoryItem } from '@segadores/dnd-core';

export const dynamic = 'force-dynamic';

/**
 * POST /api/inventory/transfer
 * Transfiere un objeto entre dos aventureros o entre un aventurero y el baúl comunal.
 * 
 * Reglas de Seguridad RBAC Anti-Robo:
 * - Un jugador solo puede transferir objetos de su propio personaje (assigned_character_slug === sourceSlug).
 * - Ningún jugador puede quitarle o sustraer objetos a otro personaje.
 * - El Dungeon Master (role === 'dm') puede transferir objetos entre cualquier participante y el baúl.
 */
export async function POST(request: NextRequest) {
  try {
    const { player, user } = await getCurrentPlayer();

    if (!player && !user) {
      return NextResponse.json(
        { error: 'Sesión no iniciada. Debes autenticarte para realizar transferencias.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || !body.sourceSlug || !body.targetSlug || !body.itemSlug) {
      return NextResponse.json(
        { error: 'Parámetros inválidos. Se requiere "sourceSlug", "targetSlug" e "itemSlug".' },
        { status: 400 }
      );
    }

    const sourceSlug = String(body.sourceSlug).trim();
    const targetSlug = String(body.targetSlug).trim();
    const itemSlug = String(body.itemSlug).trim();
    const qty = Math.max(1, parseInt(body.qty, 10) || 1);

    if (sourceSlug === targetSlug) {
      return NextResponse.json(
        { error: 'El emisor y el destinatario no pueden ser el mismo.' },
        { status: 400 }
      );
    }

    // Validación RBAC: Dueño estricto, retiro de baúl permitido para el personaje asignado, o DM
    const isDm = player?.role === 'dm';
    const isSourceOwner = player?.role === 'player' && player.assigned_character_slug === sourceSlug;
    const isSourceVault = sourceSlug === 'campaign_vault' || sourceSlug === 'vault';
    const isVaultWithdrawal = isSourceVault && (isDm || (player?.role === 'player' && player.assigned_character_slug === targetSlug));

    if (!isDm && !isSourceOwner && !isVaultWithdrawal) {
      return NextResponse.json(
        {
          error: `Acceso denegado. Solo puedes transferir objetos que tú posees ("${sourceSlug}") o retirar del baúl comunal hacia tu propio personaje. No se permite sustraer objetos a otros personajes.`
        },
        { status: 403 }
      );
    }

    let admin;
    try {
      admin = createAdminClient();
    } catch {
      // Offline / Entorno sin Supabase
      return NextResponse.json({
        success: true,
        persistedLocally: true,
        sourceSlug,
        targetSlug,
        itemSlug,
        qty,
        message: 'Cambio transferido localmente (entorno offline).'
      });
    }

    // 1. Obtener inventario de origen
    let sourceInventory: InventoryItem[] = [];

    if (isSourceVault) {
      const { data: vaultData, error: vaultErr } = await admin
        .from('campaign_vault')
        .select('items')
        .limit(1)
        .single();
      if (vaultErr && vaultErr.code !== 'PGRST116') {
        return NextResponse.json({ error: `Error leyendo baúl: ${vaultErr.message}` }, { status: 500 });
      }
      sourceInventory = (vaultData?.items as InventoryItem[]) || [];
    } else {
      const { data: charData, error: charErr } = await admin
        .from('characters')
        .select('inventory')
        .eq('slug', sourceSlug)
        .single();
      if (charErr) {
        return NextResponse.json({ error: `Personaje origen no encontrado: ${charErr.message}` }, { status: 404 });
      }
      sourceInventory = (charData?.inventory as InventoryItem[]) || [];
    }

    // 2. Obtener inventario de destino
    let targetInventory: InventoryItem[] = [];
    const isTargetVault = targetSlug === 'campaign_vault' || targetSlug === 'vault';

    if (isTargetVault) {
      const { data: vaultData, error: vaultErr } = await admin
        .from('campaign_vault')
        .select('items')
        .limit(1)
        .single();
      if (vaultErr && vaultErr.code !== 'PGRST116') {
        return NextResponse.json({ error: `Error leyendo baúl: ${vaultErr.message}` }, { status: 500 });
      }
      targetInventory = (vaultData?.items as InventoryItem[]) || [];
    } else {
      const { data: charData, error: charErr } = await admin
        .from('characters')
        .select('inventory')
        .eq('slug', targetSlug)
        .single();
      if (charErr) {
        return NextResponse.json({ error: `Personaje destino no encontrado: ${charErr.message}` }, { status: 404 });
      }
      targetInventory = (charData?.inventory as InventoryItem[]) || [];
    }

    // 3. Ejecutar transferencia inmutable en motor agnóstico
    const transferResult = transferInventoryItem(sourceInventory, targetInventory, itemSlug, qty);

    // 4. Persistir emisor
    if (isSourceVault) {
      await admin.from('campaign_vault').update({ items: transferResult.source }).not('id', 'is', null);
    } else {
      await admin.from('characters').update({ inventory: transferResult.source }).eq('slug', sourceSlug);
    }

    // 5. Persistir receptor
    if (isTargetVault) {
      await admin.from('campaign_vault').update({ items: transferResult.target }).not('id', 'is', null);
    } else {
      await admin.from('characters').update({ inventory: transferResult.target }).eq('slug', targetSlug);
    }

    return NextResponse.json({
      success: true,
      sourceSlug,
      targetSlug,
      itemSlug,
      qty,
      transferredItem: transferResult.transferredItem,
      sourceInventory: transferResult.source,
      targetInventory: transferResult.target
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error inesperado';
    console.error('[API inventory/transfer] Excepción:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
