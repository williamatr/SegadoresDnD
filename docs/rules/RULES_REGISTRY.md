# Registro Maestro de Reglas Canónicas (Rules Registry)
*Segadores de Orcos — D&D 5.5e (Player's Handbook 2024 / SRD 5.2.1) + Tasha + Xanathar + Reglas Propias de Campaña*

> [!important] Aviso Crítico de Aislamiento para Agentes de IA y Desarrolladores
> Las fuentes canónicas referenciadas en este documento corresponden a la bóveda privada externa de notas del Dungeon Master (rutas relativas a `DnD wiki/...`).
> **ESTÁ TERMINANTEMENTE PROHIBIDO** importar, requerir o codificar rutas absolutas locales del host (como `/home/william/Proyectos/Obsidian/...`) en el código fuente, paquetes (`packages/*`), componentes o scripts de ingesta. En entornos de CI/CD (GitHub Actions) y producción (Vercel), esas rutas locales no existen y provocarán fallos fatales de build.

---

## 🧭 Guía Rápida para Agentes: «¿Quieres construir X? Consulta aquí»

Sigue este flujo de 5 pasos cada vez que implementes o amplíes una característica de juego:

```mermaid
flowchart TD
    A["1. Identificar la Mecánica en el Registro"] --> B["2. Contrastar con la Nota Canónica (DnD wiki/...)"]
    B --> C["3. Localizar o Crear la Función Pura en @segadores/dnd-core"]
    C --> D["4. Escribir Tests Reales (State Diff & No Placebos)"]
    D --> E["5. Enlazar con UI (@segadores/character-sheet o Web)"]
```

1. **Paso 1: Localiza la regla en la matriz inferior:**
   Verifica si la mecánica ya está implementada en `@segadores/dnd-core`, si está en estado pendiente o si requiere decisión de mesa.
2. **Paso 2: Consulta la regla canónica externa:**
   Revisa el archivo correspondiente en la bóveda externa local (solo lectura, en `DnD wiki/Reglas/`, `DnD wiki/Clases/` o `DnD wiki/Subclases/`). Comprende los casos de borde (ej. si aplica por turno o por asalto, si se redondea hacia arriba o abajo).
3. **Paso 3: Modela o enlaza en `@segadores/dnd-core`:**
   Toda la lógica de reglas debe residir en `packages/dnd-core/src/rules/` como funciones y tipos de TypeScript puros, libres de efectos secundarios, cookies, variables de entorno o llamadas a Supabase.
4. **Paso 4: Verificación estricta de pruebas (Sección 9 de GEMINI.md):**
   Escribe tests con aserciones matemáticas reales, comprobando el diferencial de estado (*state diff*) antes y después de la operación, límites de frontera (*boundary testing*) y casos negativos de rechazo. Prohibido el uso de tests placebo o auto-mocking de la lógica probada.
5. **Paso 5: Conexión con componentes y vistas:**
   Expón los resultados en `@segadores/character-sheet` (vistas puras) y conéctalos en `apps/segadores-web` a través de los Server Actions o endpoints autorizados de Supabase.

---

## 📚 1. Matriz de Guías de Reglas del Sistema (`DnD wiki/Reglas/`)

Las 15 guías canónicas de reglas de la bóveda externa y su mapeo al código:

| Guía Canónica (Bóveda Externa) | Temas y Mecánicas Clave | Módulo / Función en `@segadores/dnd-core` | Tests Asociados | Dónde Enlazar en la App | Estado |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **[[00_Indice_Reglas]]** | Índice enciclopédico del sistema 5.5e y marco metodológico | Marco documental de referencia | — | Documentación general | ✅ Base |
| **[[Mecanica_Central_Caracteristicas_y_Pruebas_d20]]** | Modificadores (-5 a +10), escala CDs (5 a 30), bonificador de competencia, 18 habilidades, ventaja por sinergia de herramientas, Inspiración Heroica 5.5e (repetir cualquier dado), acciones Estudiar y Buscar | `calculateAbilityModifier`, `calculateProficiencyBonus`, `calculateSkillOrSaveBonus` en `src/rules/abilities.ts` | `rules.test.ts`, `canonical-audit-rules.test.ts` | `CoreStatsView.tsx` | ✅ Cumple |
| **[[Interaccion_Social_y_Actitudes]]** | Actitudes de PNJs (Amistosa, Indiferente, Hostil), Acción Influir 5.5e (CD = máx[15, INT del PNJ]), cooldown 24h | Especificación de reglas sociales | — | Módulo DM / Notas de PNJ | 📋 Especificado |
| **[[Economia_de_Accion_y_Combate]]** | Asaltos de 6s, Sorpresa 5.5e (desventaja en iniciativa), recursos por turno (movimiento, acción, acción adicional, reacción, interacción gratuita), las 11 acciones estándar, Ataques sin Armas en 5.5e (daño 1+FUE, agarre/empujón con CD = 8+FUE+PB) | `getTacticalActions` en `src/rules/tactical-actions.ts`, `calculateGrappleOrShoveDC` en `src/rules/abilities.ts` | `rules.test.ts`, `combat-console.test.ts` | `CombatConsoleView.tsx` | ✅ Cumple |
| **[[Dominio de Armas]]** | Las 8 propiedades tácticas de armas 5.5e (*Cleave*, *Graze*, *Nick*, *Push*, *Sap*, *Slow*, *Topple*, *Vex*), activación automática, versatilidad en descanso largo | `WEAPON_MASTERY_PROPERTIES`, `calculateToppleSaveDC`, `getWeaponMasteryDefinition` en `src/rules/weapon-mastery.ts`; `BASE_WEAPONS_CATALOG` en `src/data/base-weapons.ts` | `canonical-audit-rules.test.ts`, `weapons-and-proficiencies.test.ts` | `CombatConsoleView.tsx`, `WeaponAttackCard.ts` | ✅ Cumple |
| **Competencias con Armas, Sintonización y Combate Táctico** | Competencias simple/marcial/fuego por clase primaria, multiclase 5.5e, subclase y objeto; bloqueo de `+PB` sin competencia y bloqueo estricto de propiedades mágicas si `!attuned`; versátil (`1M`/`2M`) y palabra de mando | `resolveWeaponProficiency`, `resolveCharacterWeaponProficienciesSummary` (`src/rules/proficiencies.ts`); `resolveCharacterWeaponAttack`, `calculateWeaponAttack` (`src/rules/combat-calculator.ts`) | `weapons-and-proficiencies.test.ts`, `combat-console.test.ts` | `CombatConsoleView.tsx`, `ContextualRulesView.tsx` | ✅ Cumple |
| **[[Combate_Avanzado_Monturas_Entorno_y_Objetos]]** | Tamaños tácticos, movimiento entre aliados/enemigos, apretujarse (*squeezing*), combate montado (salvación DES CD 10), combate subacuático, estadísticas de objetos (CA, PG, umbral de daño) | Especificación táctica de combate | — | `CombatConsoleView.tsx` | 📋 Especificado |
| **[[Dano_Resistencias_Vulnerabilidades_y_Criticos]]** | Puntos de golpe, estado **Maltrecho (*Bloodied*, $\le 50\%$ PG)**, los 13 tipos de daño, orden oficial estricto (Inmunidad $\to$ Resistencia $\to$ Vulnerabilidad), críticos (doblar dados de daño), noquear a 0 PG (1 PG, inconsciente tras descanso corto) | `isBloodied`, `calculateDamageWithResistances` en `src/rules/combat-calculator.ts` | `canonical-audit-rules.test.ts` | `HpTracker.tsx`, `CombatConsoleView.tsx` | ✅ Cumple |
| **[[Descansos_Curacion_Muerte_y_Agotamiento]]** | Descanso Corto (gastar Dados de Golpe + CON), Descanso Largo (restauración total de PG y Dados de Golpe en 5.5e), PG Temporales (no se acumulan, absorben primero), caer a 0 PG, muerte instantánea (*overflow* $\ge$ maxHp), Agotamiento 5.5e (-2 por nivel) | `applyShortRest`, `applyLongRest`, `applyTemporaryHp`, `applyDamageToCharacter`, `isInstantDeath` en `src/rules/combat-calculator.ts` | `rules.test.ts`, `canonical-audit-rules.test.ts` | `HpTracker.tsx`, `ExhaustionSelector.tsx` | ✅ Cumple |
| **[[Estados_y_Condiciones]]** | Catálogo unificado de los 15 estados oficiales: Agarrado, Apresado, Asustado, Aturdido, Cansancio (Agotamiento 1-6), Cegado, Derribado, Ensordecido, Envenenado, Hechizado, Incapacitado, Inconsciente, Invisible, Paralizado y Petrificado | `evaluateCharacterState` en `src/rules/state-evaluator.ts` | `agnostic-rules.test.ts` | `ConditionsAndEffectsView.tsx` | ✅ Cumple |
| **[[Peligros_Ambientales_Supervivencia_Venenos_y_Trampas]]** | Daño por caída (1d6/3m hasta 20d6), asfixia (+1 cansancio/turno en 5.5e), consumo de agua/comida, clima extremo, 14 venenos oficiales, trampas | Especificación de peligros ambientales | — | Consola de DM / Bitácora | 📋 Especificado |
| **[[Exploracion_Vision_Sigilo_y_Viaje]]** | Luz (brillante, tenue, oscuridad), visión en la oscuridad/ciega/verdadera, acción oficial **Esconderse (CD 15 fija y condición Invisible en 5.5e)**, ritmo de viaje, sintonización de objetos mágicos (límite base de 3) | `evaluateCharacterState`, `getEffectiveAbilityScore`, `transferInventoryItem` | `agnostic-rules.test.ts`, `inventory.test.ts` | `AttunementTracker.tsx`, `InventoryView.tsx` | ✅ Cumple |
| **[[Reglas_de_Subir_de_Nivel]]** | Procedimiento de 5 pasos, Dados de Golpe y PG fijos/tirada, ganancia mínima de 1 PG, **aumento retroactivo de PG por CON**, bonificador por competencia, dotes épicas (niv. 19), escalamiento de trucos (1, 2, 3, 4 dados) | `previewLevelUp`, `applyLevelUp` en `src/rules/level-up.ts`, `getCantripDiceCount`, `calculateRetroactiveHpFromConstitution` en `src/rules/abilities.ts` | `level-up.test.ts`, `canonical-audit-rules.test.ts` | `LevelUpModal.tsx`, `CoreStatsView.tsx` | ✅ Cumple |
| **[[Reglas_de_Multiclase]]** | Prerrequisitos de características (13+ en clases actuales y nueva), competencias multiclase, lanzador multiclase (redondeo hacia arriba en artífice/paladín/explorador), y **Regla de Mesa: Coste al 50% por Alcance (Catch-Up tras Nivel 7)** | `calculateMulticlassLevelUpCost`, `calculateMulticlassCasterLevel`, `checkMulticlassPrerequisites` en `src/rules/multiclass.ts` | `level-up.test.ts`, `canonical-audit-rules.test.ts` | `LevelUpModal.tsx`, `ContextualRulesView.tsx` | ✅ Cumple |
| **[[Reglas_de_Lanzamiento_de_Conjuros]]** | Preparación por clase, **Regla de Oro: Un Espacio de Conjuro por Turno (5.5e)**, Rituales (+10 min sin espacio), Componentes (V, S, M, mano compartida y herramientas de artífice), Concentración (CD max(10, daño/2) $\le$ 30) | `validateOneSpellSlotPerTurnRule`, `validateSpellComponents` en `src/rules/spell-casting-rules.ts`, `getSpellPreparationRules` en `src/rules/spell-preparation.ts`, `calculateConcentrationDC` en `src/rules/abilities.ts` | `canonical-audit-rules.test.ts`, `spell-preparation.test.ts` | `CombatConsoleView.tsx`, `SpellsAndAbilitiesView.tsx` | ✅ Cumple |
| **[[Adquisicion_y_Preparacion_de_Conjuros]]** | Los 3 arquetipos mágicos: Preparadores Universales (Clérigo, Druida, Paladín, Artífice: lista completa hasta nivel máx), Preparador de Grimorio (Mago: copiado 50 po/2h, +2 gratis/nivel, rituales sin preparar) y Lanzadores de Repertorio Fijo (Bardo, Brujo, Hechicero, Explorador, Eldritch Knight, Arcane Trickster: conocidos siempre listos en combate). Multiclase dinámica y gestión inmutable. | `getClassSpellcastingOverview`, `prepareSpell`, `unprepareSpell`, `learnSpell`, `forgetSpell`, `calculateCopySpellCost`, `getSpellPreparationRules` en `src/rules/spell-preparation.ts` | `spell-preparation.test.ts`, `canonical-audit-rules.test.ts` | `SpellsAndAbilitiesView.tsx`, `CombatConsoleView.tsx` | ✅ Cumple |

---

## 🛡️ 2. Matriz de las 14 Clases Oficiales (`DnD wiki/Clases/`)

Progresión canónica de las 14 clases bajo la edición 5.5e y su estado en el monorepo:

| Clase | Dado de Golpe | Atributo Principal | Salvaciones | Arquetipo Mágico | Nivel de Subclase (5.5e) | Rasgos Clave 5.5e y Módulo en `@segadores/dnd-core` | Estado |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- | :---: |
| **[[Artífice]]** | d8 | INT | CON, INT | Universal (Toda la lista) | Nivel 3 | Foco obligatorio de herramientas/infusión, preparación $\lfloor \text{lvl}/2 \rfloor + \text{INT}$, Destello de Genialidad Nv. 7, Sintonización 4/5/6 objetos. (`level-up.ts`, `spell-preparation.ts`, `class-features.ts`) | ✅ Cumple |
| **[[Bárbaro]]** | d12 | FUE | FUE, CON | No lanzador | Nivel 3 | Furia (+2 a +4 daño), Defensa sin Armadura (10+DES+CON), Ataque Temerario, Dominio de Armas (2 armas), Campeón Primordial Nv. 20 (+4 FUE/CON, máx 25). (`level-up.ts`, `class-features.ts`) | ✅ Cumple |
| **[[Bardo]]** | d8 | CAR | DES, CAR | Repertorio Fijo | Nivel 3 | Inspiración Bárdica (d6 a d12, recarga en descanso corto Nv. 5), Aprendiz de Mucho, Secretos Mágicos Nv. 10 (listas de Clérigo, Druida y Mago). (`level-up.ts`, `combat-resources.ts`, `class-features.ts`) | ✅ Cumple |
| **[[Brujo]]** | d8 | CAR | SAB, CAR | Magia del Pacto | Nivel 3 | Ranuras al nivel máximo con recarga en Descanso Corto, Invocaciones desde Nv. 1 en 5.5e, Astucia Mágica Nv. 2, Arcano Místico Nv. 11-17. (`combat-resources.ts`, `level-up.ts`, `class-features.ts`) | ✅ Cumple |
| **[[Clérigo]]** | d8 | SAB | SAB, CAR | Universal (Toda la lista) | Nivel 3 | Orden Divino Nv. 1 (Protector/Taumaturgo), Canalizar Divinidad Nv. 2 (Chispa Divina), Golpes Bendecidos Nv. 7, Intervención Divina Garantizada Nv. 10 (sin d100 en 5.5e). (`spell-preparation.ts`, `level-up.ts`, `class-features.ts`) | ✅ Cumple |
| **[[Druida]]** | d8 | SAB | INT, SAB | Universal (Toda la lista) | Nivel 3 | Orden Primigenio Nv. 1 (Mago Naturaleza/Guardián), Forma Salvaje como Acción Adicional Nv. 2 + Compañero Salvaje, Golpe Primigenio Nv. 7, Archidruida Nv. 20. (`spell-preparation.ts`, `level-up.ts`, `contextual-rules.ts`) | ✅ Cumple |
| **[[Explorador]]** | d10 | DES, SAB | FUE, DES | Repertorio Fijo | Nivel 3 | Conjuración desde Nv. 1 en 5.5e, Dominio de Armas (2 armas), Marca del Cazador gratuita (2/día Nv. 1). (`level-up.ts`, `class-features.ts`) | ✅ Cumple |
| **[[Guerrero]]** | d10 | FUE o DES | FUE, CON | No lanzador / 1/3 lanzador | Nivel 3 | Dominio de Armas (3 a 6 armas), Nuevas Energías Nv. 1, Acción Súbita Nv. 2, 7 ASI en total (Nv. 4, 6, 8, 12, 14, 16, 19), Ataque Adicional (hasta 4 ataques), Indómito. (`level-up.ts`, `class-features.ts`) | ✅ Cumple |
| **[[Hechicero]]** | d6 | CAR | CON, CAR | Repertorio Fijo | Nivel 3 | Hechicería Innata Nv. 1 (ventaja en ataques de conjuros y +1 a CD por 1 min, 2/descanso largo), Fuente de Magia y Metamagia Nv. 2, Restauración Hechiceresca Nv. 5, Hechicería Encarnada Nv. 7. (`level-up.ts`, `combat-resources.ts`, `class-features.ts`) | ✅ Cumple |
| **[[Mago]]** | d6 | INT | INT, SAB | Grimorio | Nivel 3 | Grimorio arcano (+2 gratis/nivel, copiado 50 po/2h, rituales sin preparar), Recuperación Arcana Nv. 1, Erudito Nv. 2, Memorizar Conjuro en descanso corto Nv. 5, Maestría Nv. 18. (`level-up.ts`, `spell-preparation.ts`, `class-features.ts`) | ✅ Cumple |
| **[[Monje]]** | d8 | DES, SAB | FUE, DES | No lanzador | Nivel 3 | Artes Marciales (d6 a d12, golpe desarmado gratis en acción adicional), Defensa sin Armadura (10+DES+SAB), Ki / Enfoque Nv. 2 (Ráfaga, Defensa Paciente, Paso del Viento), Metabolismo Prodigioso Nv. 2, Golpe Aturdidor Nv. 5. (`level-up.ts`, `state-evaluator.ts`, `combat-resources.ts`) | ✅ Cumple |
| **[[Paladín]]** | d10 | FUE, CAR | SAB, CAR | Universal (Toda la lista) | Nivel 3 | Conjuración desde Nv. 1 en 5.5e, Dominio de Armas, Imposición de Manos como Acción Adicional Nv. 1, Castigo Divino como conjuro preparado Nv. 1 lanzado en acción adicional al impactar (1 gratis/día), Auras Nv. 6 y 10. (`tactical-actions.ts`, `level-up.ts`, `class-features.ts`) | ✅ Cumple |
| **[[Pícaro]]** | d8 | DES | DES, INT | No lanzador / 1/3 lanzador | Nivel 3 | Pericia Nv. 1 y 6, Ataque Furtivo (1d6 a 10d6), Acción Astuta Nv. 2, Dominio de Armas, Golpe Astuto Nv. 5, 6 ASI (Nv. 4, 8, 10, 12, 16, 19), Evasión y Talento Fiable a Nv. 7 en 5.5e. (`combat-calculator.ts`, `level-up.ts`, `tactical-actions.ts`) | ✅ Cumple |

---

## 🗂️ 3. Catálogo de Subclases (`DnD wiki/Subclases/`)

La bóveda real cuenta con el compendio central `00_Indice_Subclases.md` y 12 carpetas con aproximadamente 110 subclases. Destacamos las especializaciones activas de los héroes de la campaña y las más representativas:

### Subclases Activas de la Compañía (Segadores de Orcos)
1. **[[Solaria]] $\rightarrow$ Druida: [[Círculo de las Esporas]] (`DnD wiki/Subclases/Druida/Círculo de las Esporas.md`):**
   * *Nivel 3:* Conjuros de Círculo (*Toque helado*, *Ceguera/sordera*, *Rayo debilitador*), Halo de Esporas (1d4 necrótico en reacción), Entidad Simbiótica (+4 PG temp/nivel, daño duplicado de esporas y +1d6 necrótico cuerpo a cuerpo).
   * *Nivel 6:* Infestación Fúngica (reanimar zombi temporal con reacción), Halo de Esporas a 1d6.
   * *Nivel 10:* Difusión de Esporas (cubo de 10 pies a 30 pies), Halo a 1d8.
   * *Nivel 14:* Cuerpo Fúngico (inmunidad a ceguera, sordera, asustado, veneno), Halo a 1d10.
   * *En el código:* `getContextualRules` (`symbiotic-entity`, `fungal-infestation`), `spell-preparation.ts` (conjuros de círculo gratuitos), `tactical-actions.ts`.

2. **[[Zuma]] $\rightarrow$ Pícaro: [[Embaucador Arcano]] (`DnD wiki/Subclases/Pícaro/Embaucador Arcano.md`):**
   * *Nivel 3:* Conjuración de Mago (sin restricciones de escuela en 5.5e), Mano de Mago Furtiva (invisible, forzar cerraduras o hurtar a 30 pies).
   * *Nivel 9:* Emboscador Mágico (desventaja en salvaciones enemigas si estás oculto).
   * *Nivel 13:* Distracción Versátil (usar Mano de mago para otorgarte ventaja con Acción Astuta).
   * *Nivel 17:* Ladrón de Conjuros.
   * *En el código:* `calculateMulticlassCasterLevel` ($\lfloor \text{lvl}/3 \rfloor$), `getContextualRules` (`mage-hand-lucky`).

3. **[[Alizar]] $\rightarrow$ Artífice: [[Alquimista]] (`DnD wiki/Subclases/Artífice/Alquimista.md`):**
   * *Nivel 3:* Competencia con suministros de alquimista, Conjuros de Alquimista (*Curar heridas*, *Rayo nauseabundo*), Elixir Experimental (1 gratis tras descanso largo o por ranura N1+).
   * *Nivel 5:* Experto en Alquimia (+INT a curación y daño de ácido, fuego, necrótico, veneno con foco alquímico).
   * *Nivel 9:* Reactivos Restablecedores (+2d6+INT PG temporales al beber elixir).
   * *Nivel 15:* Dominio de la Química (inmunidad a veneno y estado envenenado).
   * *En el código:* `getContextualRules` (`alchemical-savant`), `tactical-actions.ts` (`artificer-elixir`), `canonical-buffs.ts` (elixires de osadía, resiliencia, rapidez, vuelo).

4. **[[Honiel]] $\rightarrow$ Mago: [[Evocador]] (`DnD wiki/Subclases/Mago/Evocador.md`):**
   * *Nivel 3 (5.5e):* Experto en Evocación (añadir conjuros de evocación gratis), Truco Potente (*Potent Cantrip*: mitad de daño si el objetivo supera la salvación o el ataque falla).
   * *Nivel 6:* Esculpir Conjuros (*Sculpt Spells*: inmunidad total a 1 + nivel del conjuro aliados en área).
   * *Nivel 10:* Evocación Potenciada (+INT al daño de evocación).
   * *Nivel 14:* Sobrecanalizar (*Overchannel*: maximizar dados de daño en conjuros N1-N5).
   * *En el código:* `isEvocationSavant`, `getContextualRules` (`sculpt-spells`, `potent-cantrip`), `spell-preparation.ts`.

5. **[[Eru]] $\rightarrow$ Guerrero: [[Caballero Eldritch]] (`DnD wiki/Subclases/Guerrero/Caballero Eldritch.md`):**
   * *Nivel 3:* Conjuración de Mago (sin restricciones de escuela en 5.5e), Vínculo con el Arma (invocar a la mano, inmune a ser desarmado).
   * *Nivel 7:* Magia de Guerra (en 5.5e: sustituir uno de los ataques de la acción Atacar por un truco).
   * *Nivel 10:* Golpe Arcano (desventaja en salvación de tu siguiente conjuro al impactar con arma).
   * *Nivel 15:* Carga Arcana (teletransporte de 30 pies al usar Acción Súbita).
   * *Nivel 18:* Magia de Guerra Mejorada (sustituir dos ataques por un conjuro de N1 o N2).
   * *En el código:* `calculateMulticlassCasterLevel` ($\lfloor \text{lvl}/3 \rfloor$), `tactical-actions.ts`.

---

## 🎲 4. Reglas de Mesa Propias de Segadores de Orcos

Mecánicas personalizadas exclusivas de la campaña dirigidas por el DM William:

| Regla Canónica | Mecánica en Mesa | Implementación en `@segadores/dnd-core` | Tests Asociados | Dónde Enlazar en la App |
| :--- | :--- | :--- | :--- | :--- |
| **Tabla A: Heridas Menores (1d20)** | Impactos de un solo golpe > 50% PG máximos o crítico que deje al PJ Malherido (< 50% PG). 1d20 genera efectos temporales (falta de aire, brazo entumecido, sangrado, defensas abolladas, 20 adrenalina pura). | `TABLE_A_INJURIES`, `evaluateInjuryTrigger` en `src/rules/lingering-injuries.ts` | `agnostic-rules.test.ts` | `CombatConsoleView.tsx`, `ConditionsAndEffectsView.tsx` |
| **Tabla B: Heridas Graves (1d20)** | Caer a 0 PG o fallar salvación de muerte $\le 5$. 1d20 genera lesiones persistentes (pérdida de extremidad, ojo, traumatismo craneal, hemorragia interna, 19 estabilización, 20 milagro a 1 PG). | `TABLE_B_INJURIES`, `createInjuryActiveEffect` en `src/rules/lingering-injuries.ts` | `agnostic-rules.test.ts` | `CombatConsoleView.tsx`, `ConditionsAndEffectsView.tsx` |
| **Prótesis Arcana de Eru (FUE 20)** | Mano amputada reemplazada por prótesis espectral permanente con Fuerza 20 (+5), sin concentración ni límite de tiempo. Permite empuñar dos espadas largas o embrazar escudo. | `getEffectiveAbilityScore` en `src/rules/abilities.ts`, `getContextualRules` | `rules.test.ts` | `CoreStatsView.tsx`, `CombatConsoleView.tsx` |
| **Combo Rúnico de Gorthok (Rúthaglar + Aerasúl)** | Si Rúthaglar (Estruendo) y Aerasúl (Trueno) impactan al mismo objetivo en el mismo turno, se desata resonancia de trueno (TS CON CD 15 o Paralizado 1d4 turnos). | `getContextualRules` en `src/rules/contextual-rules.ts` | `rules.test.ts` | `ContextualRulesView.tsx` |
| **Filtrado Contextual de Buffs de Compañía** | Filtrado por rol (Player vs DM) y objetivo (*self*, *allies*, *both*), permitiendo inyectar buffs de soporte entre compañeros. | `filterAvailableBuffs`, `CANONICAL_PARTY_BUFFS` en `src/rules/canonical-buffs.ts` | `buffs.test.ts` | `CombatConsoleView.tsx` |
