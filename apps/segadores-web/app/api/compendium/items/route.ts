import { NextResponse } from 'next/server';
import { loadCompendium } from '@segadores/obsidian-engine';
import path from 'node:path';
import fs from 'node:fs';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const cwd = process.cwd();
    const candidateWiki = [
      path.resolve(cwd, 'content/wiki'),
      path.resolve(cwd, '../../content/wiki')
    ];
    const candidateMocks = [
      path.resolve(cwd, 'content/mocks'),
      path.resolve(cwd, '../../content/mocks')
    ];

    const wikiDir = candidateWiki.find(p => fs.existsSync(p)) || candidateWiki[0];
    const mockDir = candidateMocks.find(p => fs.existsSync(p)) || candidateMocks[0];

    const compendium = await loadCompendium(wikiDir, mockDir);

    return NextResponse.json({
      items: compendium.items,
      total: compendium.totalItems,
      isFallback: compendium.isFallback
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error cargando compendio de objetos';
    console.error('[API compendium/items] Error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
