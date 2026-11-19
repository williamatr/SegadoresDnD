import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseSpellNote, parseItemNote, loadCompendium, isIndexNote, stripGearCalloutBlocks } from '../parser/compendium-extractor.ts';
import { parseGearCallout } from '../parser/gear-parser.ts';
import path from 'node:path';

describe('@segadores/obsidian-engine - Compendium Extractor', () => {
  it('parsea un conjuro con frontmatter YAML (formato mock SRD)', () => {
    const raw = `---
title: Proyectil Mágico
type: hechizo
nivel: 1
escuela: Evocación
clases:
  - Mago
  - Hechicero
tiempo_lanzamiento: 1 acción
alcance: 120 pies
componentes: V, S
duracion: Instantánea
tags:
  - dnd/hechizo
  - srd
---

# Proyectil Mágico
> [!info] Mecánica
> Creas tres dardos brillantes.`;

    const spell = parseSpellNote(raw, 'content/mocks/Hechizos/Proyectil_Magico.md');
    assert.equal(spell.slug, 'proyectil-magico');
    assert.equal(spell.name, 'Proyectil Mágico');
    assert.equal(spell.level, 1);
    assert.equal(spell.levelLabel, 'Nivel 1');
    assert.equal(spell.school, 'Evocación');
    assert.deepEqual(spell.classes, ['Mago', 'Hechicero']);
    assert.equal(spell.castingTime, '1 acción');
    assert.equal(spell.range, '120 pies');
    assert.equal(spell.components.verbal, true);
    assert.equal(spell.components.somatic, true);
    assert.equal(spell.components.material, false);
    assert.equal(spell.concentration, false);
  });

  it('parsea un conjuro con metadatos inline (formato Obsidian Wiki)', () => {
    const raw = `# Acelerar
*Nivel 3 - Transmutación*

- **Clases:** Hechicero, Mago
- **Tiempo de Lanzamiento:** Acción
- **Alcance:** ['30 pies', '9 m']
- **Componentes:** V, S, M (Una ralladura de raíz de regaliz.)
- **Duración:** Concentración, Hasta 1 minuto

## Descripción
Elige a una criatura voluntaria que puedas ver dentro del alcance.`;

    const spell = parseSpellNote(raw, 'content/wiki/Acelerar.md');
    assert.equal(spell.slug, 'acelerar');
    assert.equal(spell.name, 'Acelerar');
    assert.equal(spell.level, 3);
    assert.equal(spell.levelLabel, 'Nivel 3');
    assert.equal(spell.school, 'Transmutación');
    assert.deepEqual(spell.classes, ['Hechicero', 'Mago']);
    assert.equal(spell.castingTime, 'Acción');
    assert.equal(spell.range, '30 pies');
    assert.equal(spell.components.verbal, true);
    assert.equal(spell.components.somatic, true);
    assert.equal(spell.components.material, true);
    assert.equal(spell.components.materialDescription, 'Una ralladura de raíz de regaliz.');
    assert.equal(spell.concentration, true);
    assert.ok(spell.description.includes('Elige a una criatura voluntaria'));
  });

  it('parsea un objeto mágico con sintonización y propiedades', () => {
    const raw = `# Aerasúl, Trueno de Gorthok
*Arma (espada larga), muy rara (requiere sincronización / sintonización)*
*Propiedades: Versátil (1d8 cortante a una mano / 1d10 a dos manos)*

## Descripción
Una espada rúnica de hoja afilada y oscura envuelta en ráfagas de viento.`;

    const item = parseItemNote(raw, 'content/wiki/Aerasul.md');
    assert.equal(item.slug, 'aerasul-trueno-de-gorthok');
    assert.equal(item.name, 'Aerasúl, Trueno de Gorthok');
    assert.equal(item.category, 'weapon');
    assert.equal(item.rarity, 'muy rara');
    assert.equal(item.requiresAttunement, true);
    assert.ok(item.description.includes('Una espada rúnica'));
  });

  it('extrae cargas, regla de recarga y riesgo de destrucción en objetos mágicos con cargas', () => {
    const raw = `# Varita de Secretos
*Varita, infrecuente*

## Descripción
Esta varita cuenta con 3 cargas para detectar puertas secretas o trampas a 30 pies.
Recupera 1d3 cargas al amanecer. Si gastas la última carga, tira un d20: con un 1 la varita se deshace en cenizas.`;

    const item = parseItemNote(raw, 'content/wiki/Varita.md');
    assert.equal(item.charges, 3);
    assert.equal(item.maxCharges, 3);
    assert.ok(item.rechargeRule?.includes('Recupera 1d3 cargas'));
    assert.ok(item.riskOnEmpty?.includes('Si gastas la última carga'));
  });

  it('carga compendio completo desde la wiki local sin errores', async () => {
    const rootDir = process.cwd().includes('packages/obsidian-engine')
      ? path.resolve(process.cwd(), '../..')
      : process.cwd();
    const wikiDir = path.resolve(rootDir, 'content/wiki');
    const mockDir = path.resolve(rootDir, 'content/mocks');
    const compendium = await loadCompendium(wikiDir, mockDir);

    assert.ok(compendium.totalSpells > 0);
    assert.ok(compendium.totalItems > 0);
    assert.equal(compendium.isFallback, false);

    // Comprobar que algún conjuro conocido está presente
    const acelerar = compendium.spells.find(s => s.slug === 'acelerar');
    assert.ok(acelerar);
    assert.equal(acelerar.school, 'Transmutación');
  });

  it('carga compendio en modo fallback usando mocks SRD cuando la wiki privada no existe', async () => {
    const rootDir = process.cwd().includes('packages/obsidian-engine')
      ? path.resolve(process.cwd(), '../..')
      : process.cwd();
    const mockDir = path.resolve(rootDir, 'content/mocks');
    const compendium = await loadCompendium('/directorio/inexistente', mockDir);

    assert.equal(compendium.isFallback, true);
    assert.ok(compendium.totalSpells >= 1);
    assert.ok(compendium.totalItems >= 1);

    const projectile = compendium.spells.find(s => s.slug === 'proyectil-magico');
    assert.ok(projectile);
    assert.equal(projectile.level, 1);

    const potion = compendium.items.find(i => i.slug === 'pocion-de-curacion');
    assert.ok(potion);
    assert.equal(potion.category, 'consumable');
  });

  it('excluye notas de índice por tag, frontmatter tipo y nombre de archivo (Regla Anti-Índice en Objetos)', () => {
    // 1. Nota con tag 'indice'
    const noteWithIndexTag = `---
title: Catálogo de Objetos Raros
tags:
  - dnd
  - objetos
  - indice
---
# Catálogo de Objetos Raros
Lista de objetos.`;
    assert.equal(isIndexNote({ tags: ['dnd', 'objetos', 'indice'], title: 'Catálogo de Objetos Raros' }), true);
    assert.equal(parseItemNote(noteWithIndexTag, 'content/wiki/Catalogo.md'), null);

    // 2. Nota con tipo: Indice en frontmatter
    const noteWithTipoIndice = `---
title: Relación de Pociones
tipo: Indice
tags:
  - pociones
---
# Relación de Pociones
Contenido.`;
    assert.equal(isIndexNote({ metadata: { tipo: 'Indice' }, tags: ['pociones'], title: 'Relación de Pociones' }), true);
    assert.equal(parseItemNote(noteWithTipoIndice, 'content/wiki/00_Indice_Pociones.md'), null);

    // 3. Nota con nombre de archivo 00_Indice_*.md
    const noteWith00Name = `# Lista Maestra de Armas
Contenido de índice`;
    assert.equal(isIndexNote({ title: 'Lista Maestra de Armas' }, 'content/wiki/00_Indice_Armas.md'), true);
    assert.equal(parseItemNote(noteWith00Name, 'content/wiki/00_Indice_Armas.md'), null);

    // 4. Nota de objeto legítimo: NO debe excluirse
    const legitItemNote = `# Espada de Plata
*Arma (espada larga), poco común*
## Descripción
Una hermosa espada con runas de plata.`;
    assert.equal(isIndexNote({ tags: ['dnd', 'arma'], title: 'Espada de Plata' }, 'content/wiki/Espada_de_Plata.md'), false);
    const legitItem = parseItemNote(legitItemNote, 'content/wiki/Espada_de_Plata.md');
    assert.ok(legitItem);
    assert.equal(legitItem.slug, 'espada-de-plata');
  });

  it('verifica que loadCompendium purga por completo todos los índices de la lista final de objetos', async () => {
    const rootDir = process.cwd().includes('packages/obsidian-engine')
      ? path.resolve(process.cwd(), '../..')
      : process.cwd();
    const wikiDir = path.resolve(rootDir, 'content/wiki');
    const mockDir = path.resolve(rootDir, 'content/mocks');
    const compendium = await loadCompendium(wikiDir, mockDir);

    // Ningún objeto debe tener tags de índice ni contener 'indice' en su slug o título
    for (const item of compendium.items) {
      assert.equal(
        item.tags.some(t => t.toLowerCase().includes('indice') || t.toLowerCase().includes('index')),
        false,
        `El objeto "${item.name}" no debe tener tags de índice`
      );
      assert.equal(
        item.slug.includes('indice') || item.slug.includes('index'),
        false,
        `El slug "${item.slug}" no debe corresponder a un índice`
      );
      assert.equal(
        item.name.toLowerCase().startsWith('índice') || item.name.toLowerCase().startsWith('indice'),
        false,
        `El nombre "${item.name}" no debe comenzar con Índice`
      );
    }
  });

  it('parsea bloques > [!gear]- de Armas (Formato A) con activación, condicional, Al Impactar y Conjunto', () => {
    const raw = `---
title: Espada Matadragones SRD
tags:
  - dnd/objeto
  - arma
---
# Espada Matadragones SRD
*Arma (espada larga), rara (requiere sintonización)*

## Descripción
Hoja rúnica forjada para enfrentar wyrms.

> [!gear]- ⚙️ Ficha Técnica del Motor (Combate)
> - **Tipo de Equipo:** \`arma\`
> - **Arma Base:** \`espada-larga\` (\`marcial\`)
> - **Daño Base:** \`1d8 cortante\`
> - **Versátil (2 Manos):** \`1d10 cortante\`
> - **Propiedades:** \`versatil\`
> - **Maestría:** \`derribar\`
> - **Bono Mágico:** \`+1\`
> - **Sintonización:** \`si\`
> - **Activación:** \`accion_adicional\` | \`Palabra de mando (Llama)\` | \`+1d6 fuego\`
> - **Daño Pasivo Extra:** \`1d4 radiante\`
> - **Daño Condicional:** \`vs_dragones\` | \`Contra Dragones\` | \`+3d6 cortante\`
> - **Al Impactar 1:** \`Brillo Solar\` | \`siempre\` | \`TS CON CD 15\` | \`1d4 radiante (inicio_turno)\`
> - **Al Impactar 2:** \`Vínculo Estelar\` | \`combo: Escudo Solar\` | \`TS SAB CD 14\` | \`condicion: Cegado (1 ronda)\`
> - **Conjunto:** \`Armamento Solar\` | \`60 pies\` | \`inmunidad: fuego\``;

    const item = parseItemNote(raw, 'content/mocks/Espada_Matadragones.md');
    assert.ok(item);
    assert.equal(item.category, 'weapon');
    assert.equal(item.requiresAttunement, true);
    assert.equal(item.gearData?.requiresAttunement, true);
    assert.ok(!item.description.includes('[!gear]'), 'El bloque [!gear]- debe depurarse de la descripción limpia');
    assert.ok(item.weapon);
    assert.equal(item.weapon?.weaponCategory, 'martial');
    assert.equal(item.weapon?.weaponType, 'espada-larga');
    assert.equal(item.weapon?.damageDice, '1d8');
    assert.equal(item.weapon?.versatileDice, '1d10');
    assert.equal(item.weapon?.damageType, 'cortante');
    assert.equal(item.weapon?.magicalBonus, 1);
    assert.equal(item.weapon?.masteryProperty, 'topple');
    assert.equal(item.weapon?.activation?.actionType, 'bonus_action');
    assert.equal(item.weapon?.activation?.label, 'Palabra de mando (Llama)');
    assert.deepEqual(item.weapon?.activation?.extraDamage, [{ dice: '1d6', type: 'fuego' }]);
    assert.deepEqual(item.weapon?.extraDamage, [{ dice: '1d4', type: 'radiante' }]);
    assert.equal(item.weapon?.conditionalDamage?.length, 1);
    assert.equal(item.weapon?.conditionalDamage?.[0].id, 'vs-dragones');
    assert.equal(item.weapon?.onHitEffects?.length, 2);
    assert.equal(item.weapon?.onHitEffects?.[0].saveAbility, 'CON');
    assert.equal(item.weapon?.onHitEffects?.[0].saveDc, 15);
    assert.deepEqual(item.weapon?.onHitEffects?.[0].recurringDamage, {
      dice: '1d4',
      type: 'radiante',
      timing: 'start_of_turn'
    });
    assert.equal(item.weapon?.onHitEffects?.[1].requiresComboPartnerSlug, 'escudo-solar');
    assert.equal(item.weapon?.onHitEffects?.[1].conditionApplied, 'Cegado');
    assert.deepEqual(item.weapon?.setBonus, {
      setId: 'armamento-solar',
      name: 'Armamento Solar',
      rangeFeet: 60,
      grantsImmunities: ['fuego']
    });
  });

  it('parsea bloques > [!gear]- de Equipo, Armaduras y Objetos Maravillosos (Formato B) ignorando tokens n/a', () => {
    const rawPlate = `# Armadura de Placas Rúnica
## Descripción
Armadura de acero encantado.

> [!gear]- ⚙️ Ficha Técnica del Motor (Equipo)
> - **Tipo de Equipo:** \`armadura\`
> - **Categoría Armadura:** \`pesada\`
> - **CA Base:** \`18\`
> - **Bono Mágico:** \`+2\`
> - **Sigilo:** \`desventaja\`
> - **Sintonización:** \`no\``;

    const armorItem = parseItemNote(rawPlate, 'content/mocks/Placas.md');
    assert.ok(armorItem);
    assert.equal(armorItem.category, 'armor');
    assert.equal(armorItem.requiresAttunement, false);
    assert.deepEqual(armorItem.armor, {
      armorType: 'heavy',
      baseAc: 18,
      magicalBonus: 2,
      maxDexBonus: 0,
      stealthDisadvantage: true
    });

    const rawGauntlets = `# Guanteletes de Fuerza
## Descripción
Otorgan fuerza prodigiosa.

> [!gear]- ⚙️ Ficha Técnica del Motor (Equipo)
> - **Tipo de Equipo:** \`objeto_maravilloso\`
> - **Categoría Armadura:** \`n/a\`
> - **CA Base:** \`n/a\`
> - **Sintonización:** \`si\`
> - **Modificadores Pasivos:** \`FUE=19\` | \`CA +0\`
> - **Cargas:** \`3\` | \`recarga: 1d3 al amanecer\` | \`riesgo: Con un 1 se convierte en polvo\``;

    const item = parseItemNote(rawGauntlets, 'content/mocks/Guanteletes.md');
    assert.ok(item);
    assert.equal(item.category, 'magic_item');
    assert.equal(item.armor, undefined, 'n/a en Categoría Armadura no debe fabricar metadatos de armadura');
    assert.equal(item.requiresAttunement, true);
    assert.equal(item.charges, 3);
    assert.equal(item.maxCharges, 3);
    assert.equal(item.rechargeRule, '1d3 al amanecer');
    assert.ok(item.riskOnEmpty?.includes('se convierte en polvo'));
    assert.deepEqual(item.gearData?.passiveModifiers, ['FUE=19', 'CA +0']);
  });

  it('parsea bloques > [!gear]- de Conjuros (Formato C) y limpia stripGearCalloutBlocks', () => {
    const rawSpell = `---
title: Bola de Fuego SRD
nivel: 3
escuela: Evocación
clases:
  - Mago
tiempo_lanzamiento: 1 acción
alcance: 150 pies
componentes: V, S, M (guano)
duracion: Instantánea
---
# Bola de Fuego SRD
Explosión ígnea de 20 pies de radio.

> [!gear]- ⚙️ Ficha Técnica del Motor (Conjuro)
> - **Tipo Mecánico:** \`conjuro\`
> - **Nivel / Coste:** \`Nv. 3\`
> - **Acción:** \`accion\`
> - **Resolución:** \`salvacion_dano (DES)\`
> - **Fórmula de Dados:** \`8d6 fuego\`
> - **Escalado:** \`+1d6 fuego por nivel superior\`
> - **Efecto / Condición:** \`Mitad de daño si supera la salvación\``;

    const spell = parseSpellNote(rawSpell, 'content/mocks/Hechizos/Bola.md');
    assert.equal(spell.castingTime, '1 acción');
    assert.equal(spell.concentration, false);
    assert.equal(spell.ritual, false);
    assert.ok(spell.gearSpell);
    assert.equal(spell.gearSpell?.action, 'accion');
    assert.equal(spell.gearSpell?.mechanicType, 'conjuro');
    assert.equal(spell.gearSpell?.resolution, 'salvacion_dano (DES)');
    assert.equal(spell.gearSpell?.diceFormula, '8d6 fuego');
    assert.ok(!spell.description.includes('[!gear]'));

    const parsedGear = parseGearCallout(rawSpell);
    assert.ok(parsedGear);
    assert.equal(parsedGear?.spell?.mechanicType, 'conjuro');

    const stripped = stripGearCalloutBlocks(rawSpell);
    assert.ok(stripped.includes('Explosión ígnea'));
    assert.ok(!stripped.includes('Tipo Mecánico'));
  });
});
