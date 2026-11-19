# Changelog (Registro de Cambios)

Todos los cambios notables en este proyecto serán documentados en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y este proyecto se adhiere a [Semantic Versioning](https://semver.org/lang/es/).

---

## [Unreleased]

### Añadido
* **Motor de Competencias con Armas, Sintonización Estricta, Contrato `> [!gear]-` y Combate Táctico Multi-Daño:**
  * **Catálogo SRD 5.2.1 y Competencias por Clase/Multiclase (`@segadores/dnd-core`):**
    * Nuevo catálogo `BASE_WEAPONS_CATALOG` (`src/data/base-weapons.ts`) con armas simples y marciales del SRD 5.2.1, alias español/inglés, propiedades (`versatileDice`, `finesse`, `light`, `ranged`, `twoHanded`), maestrías (`WeaponMasteryPropertyId`) y helper `enrichWeaponMetadataWithBase`.
    * Nuevo módulo `src/rules/proficiencies.ts` (`resolveCharacterWeaponProficienciesSummary`, `resolveWeaponProficiency`) que deduce competencias reales según clase primaria, tabla oficial de multiclase 5.5e (`Reglas_de_Multiclase.md`: ej. multiclase secundario a Monje no hereda armas marciales, Guerrero sí), subclases marciales (Clérigo *Protector/Guerra/...*, Druida *Guardián*, Bardo *Valor/Espadas*, Artífice *Herrero de Batalla*, Brujo *Filo Maléfico*), objetos sintonizados (*Brazales de arquería*) y concesiones explícitas (`weapon_proficiencies`).
    * Nuevo evaluador `resolveCharacterWeaponAttack` y ampliación de `calculateWeaponAttack` (`src/rules/combat-calculator.ts`): bloquea `+PB` cuando falta competencia, anula bonos mágicos/activaciones/efectos al impactar/bono de conjunto si `requires_attunement && !attuned`, soporta empuñadura versátil (`1M` vs `2M` con advertencia si hay escudo equipado), elección `FUE`/`DES` en armas sutiles (preservando Ataque Furtivo), interruptor de activación mágica (`Palabra de mando`), daño condicional y estilos de combate (`archery`, `dueling`, `two_weapon_fighting`).
    * Nueva tarjeta dinámica `weapon-proficiencies-audit` en `getContextualRules` (`src/rules/contextual-rules.ts`) y detección de activaciones por acción adicional en `tactical-actions.ts`.
  * **Parser de Fichas Técnicas `> [!gear]-` (`@segadores/obsidian-engine` & `scripts/sync-characters-push.mjs`):**
    * Nuevo parser `parseGearCallout` (`src/parser/gear-parser.ts`) para los 3 formatos del callout plegado `> [!gear]-`: Armas (Formato A), Armaduras/Escudos/Objetos Maravillosos/Pociones (Formato B con cargas, recarga, riesgo e ignorando tokens `n/a`), y Conjuros/Habilidades (Formato C). Integrado en `parseItemNote`, `parseSpellNote`, `Callout` theme `gear`, `DmItemDistributorModal` y `scripts/sync-characters-push.mjs` (con fallback determinista a `BASE_WEAPONS_CATALOG`).
  * **Tarjetas Interactivas de Armas y Críticos Reales Multi-Daño (`@segadores/character-sheet`):**
    * Nuevo componente `WeaponAttackCard.ts` (`EquippedWeaponCard` + `AttackCard`) integrado en `CombatConsoleView.tsx` con insignia de competencia (`✓ Competente (+PB)` vs `⚠️ Sin competencia (+0 PB)`), maestría (`WEAPON_MASTERY_PROPERTIES`), bloqueo visual de sintonización pendiente, selector `1M`/`2M` con alerta de escudo, selector `FUE`/`DES` en armas Sutiles, interruptor de activación mágica persistible (`onUpdateWeaponTacticalState` cableado en `CharacterSheet`, `portal-dashboard.tsx` y `demo/page.tsx`) y píldoras `onHitEffects` con tiradores rápidos (`1d4` daño recurrente / duración).
    * `executeDigitalWeaponRoll` (`rollUtils.ts`) ahora duplica realmente los dados en Crítico Natural (`d20 === 20`) tanto en daño base como en daño elemental extra activo manteniendo constante el modificador fijo, y genera `extraDamageBreakdown`.
    * `TabletopRollModal.ts` y `FloatingRollToast.ts` ahora soportan `extraDamageComponents` desglosados por tipo de daño con validadores matemáticos individuales (`min..max`, escalados $\times 2$ en `20★`) y total combinado legible.
  * **Cobertura de Pruebas (`GEMINI.md` §9):** Nuevos tests reales en `packages/dnd-core/src/tests/weapons-and-proficiencies.test.ts` (6 tests), `packages/obsidian-engine/src/tests/compendium.test.ts` & `callouts.test.ts` (4 tests), y `packages/character-sheet/src/tests/roll-system.test.ts` & `combat-console.test.ts` (3 tests nuevos + verificación real de crítico $\times 2$ digital).

### Cambiado
* **Rediseño Integral y Estandarización UX/UI de Tiradas Digitales y en Mesa (`@segadores/character-sheet`):**
  * **Modal Unificado de Tiradas en Mesa (`TabletopRollModal.ts`):** Se eliminaron todos los formularios inline ad-hoc de "Tiré en Mesa" repartidos en tarjetas de armas, ataque desarmado, conjuros, `HitDiceTracker`, `DeathSavesTracker` y `ConditionsAndEffectsView` (tablas A/B de heridas), reemplazándolos por un único pop-up centrado vía portal (`ESC` / clic fuera) que no deforma las rejillas de tarjetas y soporta los 6 modos canónicos: `attack_damage`, `damage_or_effect`, `d20_check`, `hit_die`, `death_save` y `utility_action`. En conjuros, las ranuras ahora se deducen únicamente al confirmar el lanzamiento en mesa. Además, incorpora **validación matemática estricta** sobre los dados físicos (`minDiceSum..maxDiceSum`, aplicando automáticamente el modificador plano en vivo igual que en `1d20`), selector directo por caras cuando el rango es compacto ($\le 20$), opción fija sin input arbitrario para daño plano (ej. `1 contundente`), y **escalado automático por Crítico ($\times 2$ dados al marcar `20★`)** con bloqueo de valores fuera de rango.
  * **Retroalimentación Contextual + Pop-up Flotante de Tiradas (`FloatingRollToast.ts`, `InlineRollBadge.ts`, `RollProvider.ts`):** Se eliminó el banner superior de resultado en `CombatConsoleView` que obligaba a desplazarse hacia arriba (`scrollIntoView`). Ahora cada tirada (digital o en mesa) muestra inmediatamente una píldora compacta `InlineRollBadge` justo debajo del botón/tarjeta accionada **y** un toast flotante no bloqueante (`FloatingRollToast`, con desglose completo de dados individuales, modificadores, CD de salvación, críticos/pifias, pin fijador, auto-ocultado pausable e historial reciente de sesión).
  * **Motor Puro de Clasificación y Parsing de Dados (`rollUtils.ts`):** Clasificación fiel de conjuros del catálogo (`buildSpellRollSpec`) distinguiendo ataques con conjuro (`Rayo de escarcha`), conjuros de salvación (`Bola de fuego` sin d20 ficticio), impacto automático (`Proyectil mágico` `3d4 + 3`), curaciones/PG temporales (`Curar heridas`, `Falsa vida`), pruebas mágicas (`Contrahechizo`) y utilitarios (`Armadura de mago`), además de soporte para modificadores negativos en armas (`1d6-1`) y tiradas rápidas desde `CoreStatsView` (Iniciativa, Pruebas de Característica, Salvaciones y las 18 Habilidades).
  * **Cobertura de Pruebas (`roll-system.test.ts`):** 16 pruebas unitarias nuevas sin auto-mocking ni tests placebo (parser de dados, escalado crítico $\times 2$ con preservación del modificador plano, rechazo estricto de valores fuera de rango como `2134` o `0` en `1d6`, todo el catálogo oficial de conjuros, Agotamiento 5.5e, curación de Dado de Golpe, Salvaciones contra la Muerte y renderizado HTML real de `TabletopRollModal`, `FloatingRollToast` e `InlineRollBadge`), elevando `@segadores/character-sheet` a 33 tests verdes.

### Corregido
* **`InfoPopover` (ⓘ) recortado por contenedores:** la ventana flotante y el bottom-sheet móvil ahora se renderizan en un portal en `document.body` con `position: fixed`, se ajustan a los bordes del viewport y se invierten hacia arriba si no hay espacio debajo, evitando que las tarjetas con `overflow` los recorten.

### Añadido
### Añadido
* **Motor Dinámico y Multiclase de Adquisición y Preparación de Conjuros (`spell-preparation.ts`, `Adquisicion_y_Preparacion_de_Conjuros.md`):**
  * **Los 3 Modelos Canónicos de Gestión Mágica:** Soporte diferenciado por clase para *Preparadores Universales* (Clérigo, Druida, Paladín, Artífice: lista completa hasta el nivel máximo lanzable), *Preparador de Grimorio* (Mago: libro de conjuros con transcripción y copiado a 50 po/2h por nivel, rituales sin preparar) y *Lanzadores de Repertorio Fijo* (Bardo, Brujo, Hechicero, Explorador, Caballero Eldritch, Embaucador Arcano: conocidos fijos siempre listos en combate).
  * **Multiclase Dinámica sin Hardcoding:** Cada clase de un personaje calcula de forma autónoma su aptitud mágica, modificador, nivel máximo de conjuro lanzable (`getMaxCastableSpellLevel`), límite de preparados/conocidos (`calculateMaxPreparedSpells`, `calculateMaxKnownSpells`) y conjuros siempre preparados de subclase (`getSubclassAlwaysPreparedSpells`).
  * **Operaciones Inmutables con Validación de Reglas:** Funciones puras `prepareSpell`, `unprepareSpell`, `learnSpell`, `forgetSpell` y `calculateCopySpellCost`, garantizando que no se puedan preparar conjuros de nivel no accesible ni desmarcar conjuros de dominio/círculo/juramento.
  * **Expansión del Catálogo Canónico de Conjuros (`class-spells.ts`):** 29 nuevos conjuros de D&D 5.5e y SRD 5.2.1 integrados (*Bendición*, *Escudo de fe*, *Castigo divino*, *Auxilio*, *Arma espiritual*, *Espíritus guardianes*, *Revivir*, *Marca del cazador*, *Pasar sin rastro*, *Contrahechizo*, *Descarga sobrenatural*, *Acelerar*, etc.), elevando el catálogo a 96 conjuros oficiales con cobertura para todas las clases lanzadoras.
  * **Gestión Táctica e Interactiva en la Hoja de Personaje (`SpellsAndAbilitiesView.tsx`):**
    * Selector interactivo para personajes multiclase para conmutar entre sus distintas disciplinas mágicas.
    * Banners temáticos con explicaciones narrativas y fórmulas oficiales para cada modelo mágico.
    * Filtros avanzados por nivel de conjuro, escuela mágica, rol táctico y sellos de componentes (V, S, M, Concentración, Ritual).
    * Botones dinámicos `+ Preparar` y `Preparado ✓` con contador `X / Y máx` y barras de progreso.
    * Catálogo general de clase con opciones para transcribir al grimorio o preparar directamente.
  * **Reflejo Inmediato en la Consola de Combate (`CombatConsoleView.tsx`):** Cálculo reactivo de conjuros activos en combate reuniendo preparados explícitos, trucos a voluntad, conjuros siempre preparados de subclase y conocidos de repertorio fijo, actualizándose al instante al cambiar la preparación.
  * **Cobertura de Pruebas Unitarias:** 5 nuevas pruebas unitarias en `spell-preparation.test.ts` (State Diff en preparación/despreparación, rechazo en nivel de conjuro excesivo, protección de conjuros de subclase, coexistencia multiclase Guerrero Arcano / Paladín y costes de transcripción al grimorio), elevando la suite de `@segadores/dnd-core` a 106 tests verdes y 172 tests en el monorepo.
* **Soltar objetos del inventario:** nuevo botón «Soltar» en cada tarjeta de `InventoryView` con modal de confirmación (selector de cantidad para pilas, aviso de acción irreversible). Lógica pura `dropInventoryItem` en `@segadores/dnd-core` con tests (`drop-item.test.ts`) y prop `onDropItem` cableada en `CharacterSheet` y `portal-dashboard`.
* **Auditoría Canónica Integral D&D 5.5e y Registro Central (`docs/rules/`):**
  * **Auditoría Exhaustiva de la Bóveda Completa:** Inspección de las 15 guías de reglas en `DnD wiki/Reglas/`, las 14 clases oficiales en `DnD wiki/Clases/` y las ~110 subclases en `DnD wiki/Subclases/`.
  * **Registro Maestro de Reglas Canónicas (`docs/rules/RULES_REGISTRY.md`):** Directorio exhaustivo que mapea cada regla oficial de D&D 5.5e (SRD 5.2.1), progresión de clases, subclases y reglas de mesa hacia la nota fuente en la bóveda externa local (`DnD wiki/...`), función implementadora en `@segadores/dnd-core`, tests asociados y ubicación UI en la app, incluyendo la guía para agentes *«¿Quieres construir X? Consulta aquí»*.
  * **Índice Estructurado Máquina-Legible (`docs/rules/rules-registry.json`):** Catálogo JSON v1.1.0 de reglas, funciones y ubicaciones de tests para agentes y tooling automatizado.
  * **Motor de Dominio de Armas (`packages/dnd-core/src/rules/weapon-mastery.ts`):** Modelado de las 8 propiedades tácticas de armas en D&D 5.5e (*Cleave*, *Graze*, *Nick*, *Push*, *Sap*, *Slow*, *Topple*, *Vex*) y cálculo matemático de la CD de Derribar (`calculateToppleSaveDC`).
  * **Estado Maltrecho (*Bloodied*) y Mitigación Estricta de Daño (`src/rules/combat-calculator.ts`):** `isBloodied` ($\le \lfloor \text{PG Máx} / 2 \rfloor$), `isInstantDeath` (*overflow* $\ge$ PG Máx) y orden oficial de daño (Inmunidad $\to$ Resistencia $\to$ Vulnerabilidad).
  * **Unificación Canónica de Subclases a Nivel 3 y Rasgos 5.5e (`src/rules/level-up.ts`):** Actualización de `CLASS_FEATURES_BY_LEVEL` para Mago, Clérigo, Druida, Paladín, Brujo y Hechicero a nivel 3, incorporando Orden Divino, Erudito, Hechicería Innata y soporte de progresión para las 14 clases oficiales.
  * **Motor de Validación de Lanzamiento de Conjuros (`packages/dnd-core/src/rules/spell-casting-rules.ts`):**
    * *Regla de Oro (5.5e)*: `validateOneSpellSlotPerTurnRule` (solo 1 espacio por turno; permite segundo conjuro sin espacio; reacciones fuera de turno permitidas, pero bloqueadas en el turno propio si ya se gastó espacio).
    * `validateSpellComponents`: Validación de Verbal (V - silencio), Somático (S - mano compartida S+M o War Caster), y Material (M - herramientas de artífice y coste en oro).
  * **Soporte de Preparación de Conjuros para Clérigo (`src/rules/spell-preparation.ts`):** Incorporación completa de Clérigo (`Mod. SAB + Nivel` en Sabiduría), tratando los conjuros de dominio (ej. Vida, Luz) como siempre preparados y gratuitos.
  * **Prerrequisitos Oficiales de Multiclase (13+):** `MULTICLASS_PREREQUISITES` y `checkMulticlassPrerequisites` en `src/rules/multiclass.ts`, integrados en `validateLevelUp` (`level-up.ts`) para validar bidireccionalmente el mínimo de 13 en las características clave.
  * **Escalamiento de Dados de Trucos (`getCantripDiceCount`) e Incremento Retroactivo de PG por CON (`calculateRetroactiveHpFromConstitution`)** en `src/rules/abilities.ts`.
  * **Actualización de Imposición de Manos a Acción Adicional en 5.5e** en `tactical-actions.ts` y `combat-resources.ts`.
  * **Catálogo Central de Rasgos para las 14 Clases** en `class-features.ts`.
  * **Batería de Pruebas Canónicas (`canonical-audit-rules.test.ts`):** 29 tests unitarios rigurosos sin auto-mocking que elevan la suite de `@segadores/dnd-core` a 98 tests verdes (164 tests totales en el monorepo).

### Cambiado
* **Barra de recursos (consola de combate):** las ranuras de conjuro, la magia de pacto y los poderes de clase (Ki, etc.) vuelven a mostrarse como círculos interactivos: círculo lleno = uso disponible, vacío = gastado. Un toque gasta o recupera un uso; se eliminan los botones `−`/`+`. Se conserva el `ⓘ` con la descripción.

### Cambiado
* **Tirador de dados digitales (consola de combate):** se elimina el registro manual de dados "en mesa" del tirador libre (si ya lo tiraste en la mesa, no hace falta registrarlo). Ahora permite tirar varios dados a la vez (`NdX`, hasta 20 dados) con modificador y motivo, mostrando cada dado y el total. Nueva función pura `rollDiceGroup` en `@segadores/dnd-core` con tests. El resultado sigue siendo solo visual (no se persiste).

### Añadido
* **Refactor UX de la Consola de Combate (Propuesta A Aprobada):**
  * **Barra Compacta de Recursos Superior:** Se reemplazó el panel extendido de reservas por una barra compacta de chips interactivos arriba. Cada chip incluye icono temático, nombre, contador `restante/total`, botón `ⓘ` y botones táctiles rápidos `−` y `+` para gastar y recuperar usos. Ranuras de conjuro estándar y de pacto agrupadas por nivel, y poderes tácticos / reservas de clase en un grupo contiguo separado por una línea divisoria fina; diseño `flex-wrap` adaptable a móviles con alto contraste.
  * **Economía de Acciones en 3 Filas Únicas de Ancho Completo:** Se desmanteló el grid de 2 columnas asimétrico, transformándolo en una secuencia vertical de ancho completo de 3 filas principales: 1. Acción Principal, 2. Acción Adicional y 3. Reacción (seguida por 4. Interacción con el Entorno). Preserva la totalidad de la funcionalidad táctica existente (armas equipadas, ataque desarmado con cálculo de artes marciales vs estándar, opciones tácticas universales, objetos con cargas, consumibles y conjuros preparados) aprovechando al máximo el ancho de pantalla en desktop mediante rejillas internas de 3 y 4 columnas.
  * **Componente Reutilizable y Accesible `InfoPopover` (`@segadores/character-sheet`):** Componente agnóstico sin dependencias adicionales que renderiza una ventana flotante en escritorio y un panel inferior (*bottom-sheet*) con fondo translúcido en móvil. Incorpora accesibilidad completa (`aria-label`, `aria-expanded`, `aria-haspopup="dialog"`, foco gestionado, cierre con tecla `Escape` y cierre por clic fuera). Muestra título, tipo de acción, coste, recarga y descripción en español basada estrictamente en el SRD 5.1/5.2.1. Si no hay descripción disponible, omite condicionalmente el glifo `ⓘ`.
  * **Catálogo Canónico de Descripciones Tácticas SRD en `@segadores/dnd-core` (`combat-resources.ts`):** Metadatos y descripciones detalladas para todas las clases y recursos principales (Recuperación Arcana, Ki, Metabolismo Prodigioso, Forma Salvaje, Puntos de Hechicería, Inspiración de Bardo, Nuevas Energías, Acción Súbita, Indomable, Furia, Imposición de Manos, Sentido Divino, Canalizar Divinidad, Magia de Pacto y notas de Artificiero). Reducción del ruido visual en la hoja: los párrafos descriptivos largos se extraen al popover, manteniendo las tarjetas limpias e intuitivas.
  * **Integridad y Cobertura de Pruebas:** Nuevas pruebas unitarias en `combat-resources.test.ts` (asegurando descripciones no vacías y metadatos en todos los recursos devueltos por `getCombatResourcesOverview`) y en `combat-console.test.ts` (validación de accesibilidad, apertura/cierre reactivo por clic, Escape y clic fuera, y no-renderizado sin descripción de `InfoPopover`).
* **Compatibilidad con Claude Code:** `CLAUDE.md` (importa `GEMINI.md` como fuente única de reglas), subagentes en `.claude/agents/` (frontend, backend, QA, revisor de diseño, arquitecto crítico; el orquestador lo asume la sesión principal) y `.claude/settings.json` con permisos (bloqueo de `git push`, `--no-verify`, lectura de `.env*` y edición de `content/wiki/`).
* **Reestructuración Completa de la Consola de Combate (`CombatConsoleView.tsx`) y Motor de Recursos (`combat-resources.ts`):**
  * **Tirador Táctico Libre Independiente:** Panel dedicado superior e independiente ("solito") con selectores interactivos para dados `d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`, entrada de modificador y motivo (ej. "Bendición 1d4", "Salvación FUE"), botón de tirada digital inmediata y botonera interactiva para registrar tiradas obtenidas en mesa física.
  * **Motor Extensible de Recursos de Combate y Espacios Mágicos (`getCombatResourcesOverview` en `@segadores/dnd-core`):**
    * Ranuras de conjuro estándar (Niveles 1-9) con descanso largo.
    * Magia de Pacto de Brujo (Pact Magic Slots: ranuras al nivel máximo de pacto con recarga en descanso corto).
    * Puntos de Ki / Disciplina de Monje (escalan con nivel de monje, descanso corto; activos en Honiel Mago 7 / Monje 2, ausentes en Druida).
    * Cargas de Forma Salvaje de Druida (descanso corto; activas en Solaria, ausentes en Monje).
    * Puntos de Hechicería, Inspiración Bárdica, Nuevas Energías / Acción Súbita de Guerrero, Imposición de Manos de Paladín y Destello de Genialidad de Artificiero, activándose según la clase y multiclase del personaje.
    * Organización en filas claras y separadas con título editorial *"Reservas de Combate y Magia"*, con controles directos de gasto y recuperación de 1 clic vinculados a `onUpdateResource` y `onUpdateSpellSlot`.
  * **Reorganización Integral de la Economía de Acciones en 4 Bloques Secuenciales:**
    * Se desmontó el bloque aislado lateral de armas equipadas.
    * **1. Acción Principal:** Ataques con armas equipadas y ataque desarmado dinámico (Artes Marciales vs Estándar) con tirada digital y registro en mesa + CD de Agarre/Empujón + Opciones tácticas universales (Atacar, Lanzar Conjuro, Destrabarse, Correr, Esquivar, Ayudar, Ocultarse, Preparar) + Habilidades de clase / Objetos con cargas + Conjuros de 1 acción listos y preparados.
    * **2. Acción Adicional:** Consumo de pociones (Regla oficial D&D 5.5e) + Ataques secundarios y Artes Marciales (Golpe Desarmado adicional y Ráfaga de Golpes) + Habilidades de clase (Acción Astuta, Inspiración Bárdica, Nuevas Energías, Entidad Simbiótica) + Conjuros rápidos preparados.
    * **3. Reacción:** Ataques de oportunidad con tirada directa para cada arma cuerpo a cuerpo equipada + Reacciones de clase (Destello de Genialidad, Esquiva Asombrosa, Desviar Proyectiles, Halo de Esporas) + Conjuros de reacción preparados (Escudo, Contrahechizo, Caída de Pluma).
    * **4. Interacción con el Entorno:** Recordatorio táctico de 1 interacción gratuita por turno (desenvainar arma, sacar poción o varita de la mochila, abrir puertas, recoger objetos).
* **Sistema Avanzado de Inventario: Intercambio entre Jugadores, Consumibles, Cargas y Distribución DM:**
  * **Retiro de Objetos desde el Baúl Comunal hacia el Inventario (`portal-dashboard.tsx`, `/api/inventory/transfer`):**
    * Cualquier jugador puede acudir al Baúl Comunal de la Compañía y retirar provisiones u objetos hacia su propio personaje asignado mediante el botón interactivo *"Tomar (1)"*.
    * RBAC actualizado para permitir retiro legítimo del baúl hacia el personaje propio o hacia cualquier personaje si el rol es DM.
  * **Integración Táctica de Objetos en la Consola de Combate (`CombatConsoleView.tsx`):**
    * **Regla Anti-Fantasma en Combate:** Un personaje solo puede consumir o activar objetos que estén presentes en su `character.inventory`.
    * **Acción Adicional (Regla 5.5e):** Muestra las pociones y elixires disponibles en la mochila con botón *"Beber (1)"*. Si el aventurero no posee pociones, muestra el estado claro *"Sin pociones ni elixires en el inventario"*, impidiendo usos espurios.
    * **Acción Principal:** Sección reactiva de *"Objetos con Cargas"* (varitas, bastones) con desglose de cargas restantes, regla oficial de recarga y botón *"Gastar Carga"*.
    * **Interacción con el Entorno:** Recordatorio táctico de interacción libre (1/turno) para extraer pociones o varitas de la mochila antes de su uso.
    * **Modal de Confirmación Anti-Missclick:** Diálogo modal protector previo a cualquier consumo o gasto de carga; advierte si es la última unidad (eliminación de inventario) o si el objeto corre peligro de destrucción al llegar a 0 cargas.
  * **Transferencia de Objetos entre Aventureros y Baúl (`@segadores/dnd-core`, `InventoryView.tsx`, `/api/inventory/transfer`):**
    * Los jugadores pueden regalar o transferir objetos de su inventario personal hacia cualquier compañero o al Baúl Comunal de la Compañía (`campaign_vault`) desde el modal interactivo *"Dar a..."*.
    * **Seguridad Estricta RBAC Anti-Robo:** Solo el propietario legítimo (`assigned_character_slug === sourceSlug`) o el Dungeon Master pueden iniciar la transferencia de un objeto; ningún jugador puede sustraer ítems ajenos.
    * **Agnosticismo y Sincronización:** El objeto entra en el destinatario desequipado y sin sintonizar; la operación descuenta unidades del emisor y suma al receptor de forma atómica en Supabase y en el estado reactivo local.
  * **Ciclo de Vida de Consumibles (`consumeInventoryItem`):**
    * Los objetos con tag `consumible` o denominación de poción/pergamino disponen del botón *"Consumir (1)"*; al consumirse reducen su cantidad ($qty - 1$), y al llegar a 0 son removidos automáticamente del inventario.
  * **Gestión Dinámica de Cargas y Riesgo de Destrucción (`useItemCharges`, `rechargeItemCharges`):**
    * Los objetos mágicos con cargas disponen de contador dinámico, botones rápidos de gasto (`-`) y recarga (`+`), visualización de la regla oficial de recarga al amanecer, y una alerta visual carmesí si se agotan las cargas y el objeto estipula riesgo de destrucción por tirada de d20.
  * **Consola de Compendio y Distribución para el DM (`DmItemDistributorModal`, `/api/inventory/grant`):**
    * Interfaz exclusiva para el Dungeon Master con acceso a todos los objetos mágicos y normales del compendio (`content/wiki` y mocks) con buscador, filtros y botón *"Adicionar"*.
    * Permite al DM adjudicar $1, 2, \dots, n$ copias infinitas hacia cualquiera de los héroes o al baúl comunitario.
    * El Baúl de la Compañía en la pestaña de Inventario es ahora completamente dinámico y refleja en vivo todos los objetos y provisiones transferidos u otorgados.
    * **Optimización de UX en Catálogo de Objetos (Tarjetas Uniformes con «Ver más»):**
      * Las tarjetas del compendio mantienen una altura homogénea mediante truncado suave a 3 líneas (`line-clamp-3`).
      * Para descripciones extensas, se incorpora un botón interactivo temático *"Ver más..."* / *"Ver menos"* con icono de chevron (`ChevronDown` / `ChevronUp`), permitiendo expandir individualmente cada objeto sin distorsionar la cuadrícula.
      * En el diálogo de confirmación de adjudicación, se muestra la descripción completa del objeto para que el DM valide sus propiedades antes de otorgarlo.
    * **Purga y Exclusión Automática de Notas de Índice en Compendio (`isIndexNote`):**
      * Se implementó el discriminador agnóstico `isIndexNote` en `@segadores/obsidian-engine`, excluyendo automáticamente de los listados de objetos y conjuros cualquier nota que contenga tags de índice (`indice`, `índice`, `index`, `#indice`), propiedad `tipo: Indice` en frontmatter o nomenclatura `00_Indice_*.md`.
      * Se previene que archivos estructurales de Obsidian (como el *Índice Maestro de Objetos Mágicos*, *Índice Maestro de Objetos Normales* o *Compendio de Pociones*) se listen erróneamente como ítems de inventario adjudicables.
      * Se añadió doble capa de filtrado defensivo en el frontend de `DmItemDistributorModal` y cobertura de tests unitarios exhaustivos.
* **Gobernanza Canónica del Lore y Separación de Entornos en `GEMINI.md`:**
  * Formalizada la regla por la cual toda edición de notas maestras de personajes, objetos, sesiones y reglas de mesa de la campaña debe realizarse directamente en la Bóveda de Obsidian local (`/home/william/Proyectos/Obsidian/Bochica/DnD/`), manteniendo `content/wiki/` como submódulo Git espejo de solo lectura y `content/mocks/` como única fuente de datos editada en el monorepo para la demo pública.

### Corregido
* **Categorización Semántica y Normalización de Armaduras y Escudos en Fichas e Inventario:**
  * Resuelto el problema por el cual objetos protectores como la [[Armadura de placas negra]], el [[Escudo mágico baluarte (+5 CA)]] y el [[Escudo +1]] de Eru, la [[Armadura de pieles]] y el [[Escudo de madera]] de Solaria, la [[Armadura de cuero reforzada con piel de mantícora]] y el [[Escudo atrapaflechas]] de Zuma, y la [[Armadura de placas enana]] de Alizar no se categorizaban como armaduras o escudos ni aparecían en el filtro "Armaduras / Escudos" del inventario.
  * **Estandarización y Sistema de Tags en Obsidian:** Se crearon y unificaron secciones canónicas `### Armaduras y Escudos` en los 5 archivos de personaje (`Eru.md`, `Solaria.md`, `Zuma.md`, `Alizar.md`, `Honiel.md`), incorporando tags en línea (`#armadura`, `#escudo`, `#objeto-magico`).
  * **Normalización de Frontmatter en Notas Individuales de Objetos (`DnD wiki/`):** Se dotó de frontmatter YAML y etiquetas canónicas (`tags: [dnd, objeto-magico, armadura, escudo]`) a las notas maestras de los escudos y armaduras. Se corrigieron además falsos positivos en objetos como [[Guanteletes de fuerza de ogro]] y [[Yelmo Temible]] (clasificados indebidamente como armaduras en vez de `Objeto maravilloso`).
  * **Motor de Ingesta Inteligente Orientado por Tags (`scripts/sync-characters-push.mjs`):** El parser ahora consulta tanto los tags en línea de la ficha como los tags del frontmatter del archivo del objeto en la wiki (`lookupWikiItemTags`), garantizando discriminación determinista (los accesorios o broches nunca colisionan con escudos).
  * **Filtrado Resiliente en Interfaz (`InventoryView.tsx`):** La pestaña "Armaduras / Escudos" evalúa tanto la categoría canónica como la presencia de metadatos de armadura o términos clave, permitiendo que piezas mágicas y comunes se listen simultáneamente en sus pestañas temáticas correspondientes.
  * **Actualización del Catálogo Canónico (`characters.ts`):** Añadidas las entradas de armaduras y escudos faltantes a los fallbacks de los personajes en la web con sus propiedades completas.
* **Coherencia y Claridad Visual en la Barra de Nivel y Experiencia (PX) (`CoreStatsView.tsx`, `multiclass.ts`):**
  * Resuelta la discrepancia visual entre la insignia superior de experiencia sobre el nombre del personaje (`character.experience_points`) y los valores renderizados en la barra de progreso de nivel.
  * `getCharacterXpProgress` ahora discrimina limpiamente entre:
    * `currentAvailableXp`: Puntos de experiencia poseídos y disponibles dentro del escalón de nivel actual (ej. 3.600 PX de Alizar).
    * `totalAccumulatedXp`: Experiencia acumulada histórica total a lo largo de la trayectoria del héroe (ej. 26.600 PX de Alizar).
    * `xpNeededForNextLevel`: Coste del escalón del siguiente nivel (ej. 11.000 PX para Nivel 8).
    * `remainingXp`: Puntos faltantes para subir de nivel (0 si el personaje ya dispone de PX suficientes, como Eru con 16.960 PX).
  * La barra táctica de `CoreStatsView.tsx` ahora presenta de forma destacada los PX disponibles respecto al coste del nivel (`3.600 / 11.000 PX del nivel`), acompañados del cálculo acumulado total `(26.600 / 34.000 PX acumulados totales)`, garantizando total consistencia visual e intuitiva para los jugadores.
  * Corregido el valor de `experience_points` de Honiel Spellbinder en `apps/segadores-web/lib/campaign/characters.ts`, fijándolo en sus **9.650 PX** reales en sincronía con su ficha canónica en Obsidian.

### Cambiado
* **Actualización Canónica de la Regla de Mesa de Multiclase (Desbloqueo a Nivel 7 y Límite hasta Nivel 7):**
  * Se formalizan las condiciones de la regla casera de *Catch-Up* (descuento del 50% de PX):
    1. **Desbloqueo obligatorio:** Solo se activa si el personaje ha alcanzado al menos el **Nivel 7 con su clase principal**.
    2. **Exclusividad para multiclase:** Solo aplica para clases secundarias; la clase principal siempre sube al 100% normal.
    3. **Adquisición bajo reglas oficiales:** Requiere cumplir las exigencias oficiales de D&D (puntuaciones de característica de 13+ en ambas clases).
    4. **Expiración a Nivel 7:** La regla de descuento al 50% es válida únicamente mientras la clase secundaria sea inferior a Nivel 7 (subir a niveles 1, 2, 3, 4, 5, 6 y 7). Al alcanzar Nivel 7 en la multiclase, la regla expira y subir a Nivel 8 o posterior requiere el 100% del coste normal de PX.
  * Actualizada la lógica matemática en `packages/dnd-core/src/rules/multiclass.ts` (`calculateMulticlassLevelUpCost`) y el simulador de `ContextualRulesView.tsx`.
  * Sincronizadas las fuentes maestras del lore y reglas en Obsidian (`02_Reglas_de_Mesa_y_Combate.md`, `Reglas_de_Multiclase.md`, `Reglas_de_Subir_de_Nivel.md`) e incorporado diagrama explicativo Mermaid en la documentación.

### Añadido
* **Arquitectura 100% Agnóstica de UI en `@segadores/character-sheet` y `@segadores/dnd-core`:**
  * Eliminado todo acoplamiento por slug (`character.slug === '...'`) en las vistas del paquete `@segadores/character-sheet`:
    * `CombatConsoleView.tsx`: La Fuerza efectiva se evalúa mediante `getEffectiveAbilityScore(character, 'str')` analizando objetos con stat override (Guanteletes de ogro, Prótesis arcanas, etc.) sin depender de slugs específicos.
    * `ContextualRulesView.tsx`: Dinamizado por completo utilizando la función agnóstica `getContextualRules(character)` que deriva reglas de clase, subclase, raza, prótesis y combinaciones de armas rúnicas.
    * `SpellsAndAbilitiesView.tsx`: Evaluación agnóstica de Sabio en Evocación (`isEvocationSavant(character)`) para el 50% de coste en oro y tiempo de copiado, e hitos de nivel derivados mediante `getClassMilestoneReward(character, 10)`.
  * Diseñado y exportado en `@segadores/dnd-core`:
    * `getContextualRules(character: Character): ContextualRule[]`
    * `getTacticalActions(character: Character, availability?: ActionAvailabilityMap): TacticalActionsResult`
    * `getEffectiveAbilityScore(character: Character, ability: AbilityKey): number`
    * `isEvocationSavant(character: Character): boolean`
    * `getClassMilestoneReward(character: Character, level?: number): string`
  * Añadida suite de pruebas unitarias exhaustiva en `packages/dnd-core/src/tests/agnostic-rules.test.ts` (10 pruebas cubriendo personajes genéricos y de campaña).
* **Endpoint REST y Persistencia Robusta con Debouncing en Base de Datos Supabase (`/api/characters/[slug]`):**
  * Creado el endpoint `PATCH /api/characters/[slug]` (con soporte de `POST` y fallback automático a `/api/characters/update`) en Next.js App Router para persistir mutaciones de personajes con control de acceso estricto RBAC (DM edita todos; Jugadores solo su personaje asignado).
  * Implementada persistencia en `portal-dashboard.tsx` con cola ordenada y debouncing (400 ms) para prevenir condiciones de carrera y colisiones de estado en ráfagas rápidas de mutaciones o edición de notas.
  * Conectado el disparador de heridas persistentes `onTriggerInjuryTable` con tirada d20 sobre Tablas A y B (`createInjuryActiveEffect`).
  * Indicador visual interactivo y elegante en la cabecera del dashboard con estados:
    * Spinner discreto: `"Guardando cambios..."`
    * Check verde: `"Cambios guardados en la nube"`
    * Aviso ámbar/rojo con botón manual: `"Modo sin conexión / Error al sincronizar" (Reintentar)`
  * Preservado el respaldo en `localStorage` como fallback offline de contingencia sin interferir con la sincronización con Supabase.
* **Persistencia Real de Hojas de Personaje en Supabase (`/api/characters/update`, `portal-dashboard.tsx`):**
  * Creado el endpoint de backend `POST /api/characters/update` con autenticación mediante sesión de Supabase y control de acceso estricto RBAC (el DM puede editar cualquier personaje de la campaña; los jugadores solo pueden mutar su personaje asignado).
  * Conectado `updateCurrentCharacter` en `portal-dashboard.tsx` para sincronizar en tiempo real cualquier cambio de estado (desequipar/equipar armaduras, armas y escudos, sintonización, puntos de golpe, ranuras de conjuro, notas, etc.) directamente en la tabla `public.characters` de Supabase.
  * Añadida reconciliación defensiva de timestamps (`updated_at`) en `portal-dashboard.tsx` para que al recargar la página no se sobreescriban modificaciones locales recientes, preservando el estado desequipado y mutaciones offline.
  * Incorporado un indicador visual de sincronización en la barra de héroes (`☁️ Guardando en base de datos...`, `✓ Guardado en Supabase`, `💾 Guardado local (offline)`).
* **Opciones de Tirada en Mesa y Digital para Ataque Desarmado (`CombatConsoleView.tsx`):**
  * Añadido el botón interactivo `🎲 Tiré en Mesa` en la tarjeta de Ataque Desarmado (tanto en versión estándar como con Artes Marciales de Monje), desplegando el selector de d20 y el campo de daño físico obtenido en la mesa, idéntico al panel de armas equipadas.
* **Lanzamiento Interactivo de Conjuros con Consumo Automático de Ranuras y Soporte de Rituales (`CombatConsoleView.tsx`):**
  * Habilitada la interacción de lanzamiento en las viñetas de Economía de Acciones (Acción, Acción Adicional y Reacción) con dos modalidades: `💻 Digital` y `🎲 En Mesa`.
  * Deducción automática e inmediata de la ranura de conjuro correspondiente mediante `onUpdateSpellSlot` al lanzar conjuros de nivel 1 o superior, con validación de disponibilidad y bloqueo amigable si no quedan espacios.
  * Opción dedicada `📖 Lanzar como Ritual (0 ranuras)` para conjuros con la propiedad Ritual (como *Identificar* o *Disco flotante de Tenser*), permitiendo lanzarlos sin consumir ranuras mágicas.
  * Feedback visual inmediato en la propia tarjeta del conjuro (`✨ ¡Lanzado! (Ranura Nv.X Y/Z)`) y desplazamiento suave automático hacia el banner superior de tirada en vivo.

### Corregido
* **Resolución de Variables de Entorno en Monorepo (`scripts/sync-wiki.mjs`):**
  * Vinculación automática del archivo `.env.local` de la raíz del monorepo hacia `apps/segadores-web/.env.local` en el script `predev` (`sync-wiki.mjs`), asegurando que Next.js cargue siempre las credenciales oficiales de Supabase sin advertencias de cliente degradado en desarrollo local.
* **Detección de Escudo y Cálculo de Reglas de CA para Monje Multiclase (`@segadores/dnd-core/src/rules/state-evaluator.ts`):**
  * Subsanado el falso positivo en la detección de escudos donde accesorios como el *Broche de escudo* (*Brooch of Shielding*) eran interpretados erróneamente como escudos físicos empuñados por contener la palabra "escudo" en su nombre, lo cual provocaba la desactivación indebida de *Defensa sin Armadura* y *Artes Marciales* en personajes Monje como Honiel (Mago/Monje).
  * Corregida la normalización multiclase en `state-evaluator.ts` para detectar variantes en inglés (`monk`, `wizard`, etc.) y recursos de clase (`ki`, `artes marciales`).
  * Al desequipar la armadura en Honiel, el sistema recalcula limpiamente la CA de Monje sin armadura (10 + DES + SAB = 14), reactiva las *Artes Marciales* y concede el bono de +10 pies de velocidad (40 pies).
  * Incorporado test unitario específico en `apps/segadores-web/lib/campaign/characters.test.mjs` que valida este caso borde de forma estricta.

  * Definido el catálogo de buffs canónicos de la compañía en `@segadores/dnd-core` (`canonical-buffs.ts`) con más de 20 habilidades, conjuros y elixires para los 5 héroes (`alizar`, `eru`, `honiel`, `solaria`, `zuma`), con scopes de objetivo tipados (`self`, `allies`, `both`) y modificadores mecánicos precisos (bonificadores de CA, dados de ataque/salvación `1d4`, velocidad, etc.).
  * Motor de filtrado canónico contextual (`filterAvailableBuffs`):
    * **Jugador viendo su propia ficha:** Muestra exclusivamente los buffs propios que puede aplicarse a sí mismo (`self` o `both`).
    * **Jugador viendo la ficha de un compañero:** Muestra únicamente los buffs que su héroe activo (`viewerCharacterSlug`) puede conceder a aliados (`allies` o `both`). Los botones se mantienen interactivos incluso cuando el resto de la ficha está en solo lectura (`readOnly`), permitiendo inyectar soporte táctico y retirar los efectos aplicados.
    * **Master DM (`userRole === 'dm'`):** Despliega todas las posibilidades (buffs propios del personaje y buffs de soporte de todos los aliados), incorporando distintivos visuales explícitos con el nombre del héroe propietario (`Propio · [Nombre]` o `[Nombre del Aliado]`) y asignando `applied_by: buff.ownerName` al registrar el `ActiveEffect`.
  * Suite de pruebas unitarias reales y completas en `packages/dnd-core/src/tests/buffs.test.ts` (7 pruebas rigurosas, comprobando integridad del catálogo, filtros de jugador propio/aliado, vista DM completa, creación de `ActiveEffect` e impacto matemático en `evaluateCharacterState`).

### Corregido
* **Layout de Economía de Acciones en la Consola de Combate (`CombatConsoleView.tsx`):**
  * Subsanado el error estructural de anidamiento de rejillas en `CombatConsoleView.tsx` eliminando la etiqueta de grid duplicada en la cabecera y la Columna 4 (`Interacción Entorno`) duplicada al final del archivo.
  * Restablecido el contenedor principal de 4 columnas simétricas con `grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start w-full` y protegidas las tarjetas internas contra desbordamientos con `min-w-0` y `break-words`.
* **Contraste y Legibilidad en la Consola de Pruebas DM (`portal-dashboard.tsx`):**
  * Corregida la invisibilidad de texto en Modo Claro sobre la barra fija de cuero oscuro (`bg-dnd-leather-dark`), sustituyendo las clases de tinta oscura (`text-dnd-ink`, `text-dnd-ink-muted`) por tokens de alto contraste invariantes (`text-[#f7f1e6]`, `text-[#d8ccb8]`, `text-amber-300`, `bg-[#2b1b13]`, `border-[#5a4232]`).
  * Conectado el slug del héroe activo hacia la suite de la ficha pasando `viewerCharacterSlug={effectiveAssignedSlug}` a `<CharacterSheet ... />`.
* **Consola de Combate Reactiva y Evaluador de Estado Dinámico (`@segadores/dnd-core`, `CombatConsoleView.tsx`):**
  * Implementada la reactividad en tiempo real de la Consola de Combate y el evaluador de reglas (`state-evaluator.ts`) ante el equipamiento de armaduras, escudos y armas.
  * Lógica canónica de interacción marcial para Monje (Honiel Spellbinder):
    * Con *Cota de Malla de Mithral* equipada: CA 16 fija, velocidad 30 pies, *Artes Marciales* (dado d6 y ataque desarmado como acción adicional) y *Movimiento sin Armadura* (+10 pies) quedan deshabilitados con aviso táctico claro en la consola; las acciones de Enfoque/Ki que no exigen ir desarmado (*Defensa Paciente*, *Paso del Viento*) se mantienen operativas.
    * Al desequipar la armadura en Inventario: la CA conmuta inmediatamente a *Defensa sin Armadura* (10 + DES + SAB = 14), la velocidad asciende a 40 pies y se habilitan el *Ataque Desarmado (Artes Marciales 1d6+DES)* y la acción adicional de *Artes Marciales / Ráfaga de Golpes*.
  * Integración reactiva de la Economía de Acciones (1 Acción, 1 Acción Adicional, 1 Reacción):
    * Muestra tarjetas tácticas de los **conjuros actualmente preparados** y trucos conocidos categorizados por su tiempo de lanzamiento, con bonificador de ataque, CD, concentración y tiradas de daño.
    * Bloque de Acción Adicional dinámico con poderes de clase/Ki (*Ráfaga de Golpes*, *Defensa Paciente*, *Paso del Viento*, *Acción Astuta*, *Inspiración Bárdica*, *Nuevas Energías*, pociones).
    * Bloque de Reacciones con conjuros preparados (*Escudo* [+5 CA], *Contrahechizo*, *Caída de pluma*) y rasgos de clase (*Destello de Genialidad*, *Halo de Esporas*, *Esquiva Asombrosa*).
  * Posibilidad de equipar y desequipar armas, armaduras y escudos directamente en `InventoryView.tsx` con propagación reactiva al estado del personaje.

* **Completitud Canónica de los 30 Hechizos de Honiel y Motor de Preparación Canónico:**
  * Creado el motor de reglas canónicas de preparación de conjuros en `@segadores/dnd-core` (`getSpellPreparationRules`), calculando el límite máximo estricto según la clase y atributo clave:
    * Mago (Honiel): Nivel de Mago 7 + INT 20 (+5) = **12 conjuros preparados máximo** de nivel 1 o superior. Los trucos (nivel 0) no consumen cupo y los rituales pueden lanzarse directamente desde el grimorio.
    * Druida (Solaria): Nivel de Druida 7 + SAB 20 (+5) = 12 conjuros preparados máximo; los 7 conjuros del *Círculo de las Esporas* están siempre preparados y son gratuitos.
    * Artificiero (Alizar): $\lfloor 7 \div 2 \rfloor + \text{INT } 4 = 7$ conjuros preparados máximo; los conjuros de *Alquimista* están siempre preparados.
  * Actualizado `apps/segadores-web/lib/campaign/characters.ts` y la base de datos Supabase con los **30 conjuros completos** del grimorio de `Honiel.md` (5 trucos, 12 de nivel 1, 6 de nivel 2, 5 de nivel 3 y 2 de nivel 4) y sus 12 conjuros preparados tácticos.

* **Arquitectura de 4 Sub-Pestañas en la Vista de Hechizos y Habilidades (`SpellsAndAbilitiesView.tsx`):**
  * **Sub-pestaña 1 (Grimorio y Conjuros Adquiridos):** Barra visual de progreso de preparación (`X / Max preparados`), alternancia interactiva con botón `Preparado ✓` / `+ Preparar` que se deshabilita con tooltip de aviso al alcanzar el límite canónico, y distintivos para trucos y conjuros de subclase.
  * **Sub-pestaña 2 (Conjuros por Aprender - Catálogo de Clase):** Catálogo enriquecido extraído de `CANONICAL_SPELLS_CATALOG` filtrable por nivel, escuela y búsqueda de texto; distintivos de estado (`Ya en tu Grimorio`, `Disponible para Aprender`, `Requiere Nivel Superior`) y cálculo de reglas de coste y tiempo de transcripción (con descuento del 50% para la Escuela de Evocación de Honiel).
  * **Sub-pestañas Dinámicas por Clase (`Clase: [Nombre]`):** Generadas automáticamente para cada clase de multiclase (`character.multiclass`), desplegando el catálogo completo de rasgos (Niveles 1 a 20) de `@segadores/dnd-core` (`getClassFeatures`), estado de desbloqueo, restricciones de armadura y costes de recursos.
  * **Sub-pestaña 4 (Árbol de Aprendizaje & Progresión):** Hitos tácticos de subida de nivel (Niveles 8, 9 y 10) y panel explicativo de la regla de mesa de **Alcance de Multiclase al 50% de PX**.

* **Visibilidad Condicional del Baúl de la Compañía (`portal-dashboard.tsx`):**
  * La sección "Baúl de la Compañía (Pertenencias Comunes)" ahora solo se renderiza cuando el usuario se encuentra en la pestaña de Inventario (`activeSheetTab === 'inventory'`), liberando espacio visual en las demás vistas.

* **Guía Maestra de Sincronización y Gobernanza de Datos (`docs/DATABASE_SYNC_GUIDE.md`):**
  * Creado documento maestro con diagramas Mermaid (`flowchart LR` y `sequenceDiagram`) documentando el flujo de 3 eslabones (`Bóveda Obsidian -> GitHub SegadoresDnD-Private -> content/wiki/ -> Scripts de Ingesta -> Supabase DB + Paquetes -> Vercel Prod`).
  * Actualizado `GEMINI.md` estableciendo la prohibición terminante para agentes y scripts de leer rutas locales del host fuera del repositorio.
  * Sincronizados con éxito los 5 héroes oficiales a la base de datos de producción en Supabase mediante `pnpm sync:push`.

* **Sincronización en Vivo de Personajes desde Supabase en el Portal (`/portal`):**
  * Actualizado `apps/segadores-web/app/portal/page.tsx` con `revalidate = 0` para consultar directamente la tabla `public.characters` de Supabase en cada visita e inyectar `initialCharacters` al dashboard.
  * Actualizado `PortalDashboard` (`apps/segadores-web/components/portal/portal-dashboard.tsx`) para priorizar los datos frescos de la base de datos sobre la caché previa de `localStorage` y conectar las 5 tarjetas superiores de selección de héroes al estado vivo (`charactersMap`).
  * Sincronizados los datos canónicos de los 5 personajes en Supabase y en el fallback local (`apps/segadores-web/lib/campaign/characters.ts` y `characters.test.mjs`) con la bóveda de Obsidian (incluyendo el ascenso de Honiel Spellbinder a Nivel 9: Mago 7 / Monje 2, 58 PG, 48.000 PX, INT 20, PB +4, Puntos de Ki y Metabolismo Prodigioso).

* **Motor Dinámico de 4 Temas por Tokens CSS y Arquitectura Zero-FOUC:**
  * Implementado soporte nativo para 4 temas canónicos completos a través de variables CSS semánticas en `apps/segadores-web/app/globals.css`:
    * `parchment-royal`: Pergamino Real 5.5e (modo claro oficial por defecto / alias `'light'`).
    * `parchment-classic`: Pergamino Clásico Cálido (modo claro alternativo de tomo envejecido).
    * `grimoire-blood`: Grimorio Sangre & Obsidiana (modo oscuro oficial por defecto / alias `'dark'`).
    * `grimoire-abyssal`: Tomo Nigromántico Abisal (modo oscuro arcano amatista con fuego fatuo espectral).
  * Creado el módulo de tipado y lógica pura `apps/segadores-web/components/theme/theme-constants.ts` con helpers de resolución (`resolveSpecificTheme`, `isDarkTheme`) y metadatos de las 4 opciones (`THEME_OPTIONS`).
  * Actualizado `ThemeProvider` en `theme-provider.tsx` para sincronizar automáticamente el atributo `data-theme` y la clase `.dark` en `<html>`, manteniendo retrocompatibilidad absoluta con consumidores existentes.
  * Diseñado el componente interactivo `ThemeToggle` con acción dual: clic rápido para alternar claro/oscuro y menú emergente compacto accesible para seleccionar individualmente cualquiera de los 4 temas con indicación visual activa.
  * Añadido script síncrono anti-FOUC (0ms) en `apps/segadores-web/app/layout.tsx` que lee `localStorage` y las preferencias del sistema antes del primer pintado, eliminando cualquier parpadeo de tema.
  * Creada la suite de pruebas unitarias `apps/segadores-web/components/theme/theme.test.mjs` que valida la resolución de temas, alias legados y presencia de tokens obligatorios.

* **Tipografía Híbrida Moderna (Regla 20/80) y Legibilidad Humana:**
  * Integrada la fuente `Inter` junto a `Cinzel` y `Spectral` en `layout.tsx` y configurada en `fontFamily.sans` en `tailwind.config.ts`.
  * La tipografía técnica y de interfaz (números, tablas, botones, formularios, etiquetas y modificadores) utiliza `Inter`, reservando `Cinzel` exclusivamente para títulos principales y `Spectral` para narrativa y lore.
  * Eliminado el forzado de `font-variant-caps: small-caps` en `.font-dnd-title`, restaurando la nitidez de numerales, acrónimos y jerarquía visual.
  * Elevados los tamaños de micro-texto ilegibles (`text-[9px]`, `text-[10px]`) a tamaños accesibles `text-xs` (11px-12px) en badges, puntuaciones de características, tiradas de salvación y contadores de recursos.

* **Suavizado de Bordes, Cajas y Estética Editorial Moderna:**
  * Rediseñadas las clases `.dnd-notched` y `.dnd-notched-sm` en `globals.css` reemplazando los recortes poligonales agresivos por bordes limpios de `1px` (`border`), esquinas suavemente redondeadas (`rounded-lg` / `rounded-md`) y sombras sutiles.
  * Refactorizados los componentes de `packages/ui` (`ParchmentFrame`, `DndBadge`, `HeraldicShield`, `DndTable`) y callouts de `packages/obsidian-engine` para eliminar bordes dobles pesados y garantizar contraste de lectura óptimo.
  * Modernizadas las 7 vistas de la hoja de personaje (`packages/character-sheet/src/views/*`) y sus componentes complementarios (`HpTracker`, `HitDiceTracker`, `DeathSavesTracker`, `ExhaustionSelector`, `AttunementTracker`, `LevelUpModal`).

### Corregido
* **Corrección de Merge Duplicado en `SpellsAndAbilitiesView.tsx`, Passthrough de Variables en `turbo.json` y Backport Automático (`main` -> `develop`):**
  * Resuelta la colisión de merge de Git en la rama `develop` (`502faef`) donde `renderSlotTracker` se había duplicado al fusionar `main` hacia `develop`.
  * Añadidas a `turbo.json` (`tasks.build.env`) las variables de entorno de servidor de Vercel (`SUPABASE_*`, `POSTGRES_*`, `ADMIN_EMAILS`, `ALLOWED_EMAILS`) para evitar que Turborepo 2.x las filtre en modo estricto durante el build.
  * Creado el workflow de GitHub Actions `.github/workflows/sync-main-to-develop.yml` para ejecutar automáticamente el backport de `main` hacia `develop` en cada push a `main`, manteniendo ambas ramas alineadas en historial de commits.
* **Contraste y Legibilidad en Elementos Interactivos Carmesí (`bg-dnd-crimson`):**
  * Desacopladas las variables `--dnd-crimson-btn` (fondo de botón interactivo de alto impacto) y `--dnd-crimson-fg` / `--dnd-on-crimson` (`#FFFFFF`), resolviendo el problema de texto lavado o ilegible en temas oscuros.
  * Corregidos todos los botones primarios, selectores y badges con fondo carmesí a lo largo de `apps/segadores-web` (`header.tsx`, `portal-dashboard.tsx`, `dm-invitations-console.tsx`, `login/page.tsx`, `acceso-denegado/page.tsx`, `demo/page.tsx`, `hero-action-buttons.tsx`) y `packages/character-sheet`.

* **Sistema de Tema Dual Canónico: "Pergamino Diurno" y "Códice Nocturno" (TASK-12):**
  * Implementado el sistema completo de theming dual mediante variables CSS en `globals.css` (`--dnd-canvas`, `--dnd-parchment`, `--dnd-ink`, `--dnd-crimson`, `--dnd-gold`, etc.) y tokens semánticos de Tailwind (`bg-dnd-parchment`, `text-dnd-ink`, `border-dnd-border-antique`, etc.).
  * Soporte fluido de modo claro ("Pergamino Diurno" para lectura sobre papel cálido) y modo oscuro ("Códice Nocturno" para sesiones de juego en salas oscuras), alternable con persistencia en `localStorage` o sincronizado con las preferencias del sistema operativo.
  * Creado el componente interactivo `ThemeToggle` integrado en la barra de navegación (`Header.tsx`) y en el panel de sesión del usuario en el portal (`portal-dashboard.tsx`).
  * Solucionados los problemas de contraste en modo oscuro en encabezados principales ("Portal de Campaña", subtítulos y cabeceras de héroes de la compañía), garantizando legibilidad y accesibilidad WCAG AA/AAA.

### Corregido
* **Eliminación de Redundancia en la Clase de Armadura (CA) y Limpieza Visual de la Ficha:**
  * Eliminado el escudo SVG duplicado que repetía el valor numérico al lado del contenedor de Clase de Armadura en `CoreStatsView.tsx`, reemplazándolo por una iconografía limpia y unificada con `<Shield className="w-5 h-5 text-dnd-gold" />`.
  * Purgados los bloques con estética azulada/marina residual (`slate-900`) en "Agotamiento (D&D 5.5e)", "Recursos de Clase y Poderes Consumibles" y "Dados de Golpe y Descansos", alineándolos al tono de pergamino y cuero medieval del resto de la ficha.
  * Eliminado el bloque de cabecera duplicado en el modal de subida de nivel (`LevelUpModal.tsx`).
* **Erradicación Total de Clases Legadas y Migración a Tokens Semánticos Dinámicos:**
  * Purgadas al 100% las clases estáticas `bg-slate-*`, `text-slate-*`, `border-slate-*`, `bg-dnd-card` y `bg-dnd-surface` en todas las vistas de `@segadores/character-sheet`, componentes de `@segadores/ui`, `@segadores/obsidian-engine` y páginas de `apps/segadores-web`.
  * Migrados los componentes de `@segadores/ui` (`DndBadge`, `ParchmentFrame`, `DropCap`, `DndTable`) a tokens semánticos y actualizadas sus pruebas unitarias en `components.test.ts`.
  * Verificado el conjunto de 57 pruebas del monorepo (`turbo run test`) y compilación exitosa de Next.js (`turbo run build`) con 0 errores y 12/12 páginas generadas.
* **Resolución de Rutas y Modo Fallback en `@segadores/obsidian-engine`:**
  * Corregida la resolución de rutas de `content/wiki` y `content/mocks` para que se resuelvan dinámicamente con respecto a la raíz del monorepo, haciendo que las pruebas unitarias pasen sin importar desde qué directorio se ejecuten.
  * Creado el directorio `content/mocks/Objetos/` con fixtures canónicos SRD 5.2.1 amparados bajo CC-BY-4.0 (`Pocion_de_Curacion.md` y `Espada_Larga.md`), garantizando que el modo de contingencia cargue tanto hechizos como objetos sin dependencias de la wiki privada.
  * Añadida prueba de contingencia automática (`carga compendio en modo fallback usando mocks SRD cuando la wiki privada no existe`).
* **Arquitectura de Monorepo y Desacoplamiento de `@segadores/character-sheet` (Regla 3 de `GEMINI.md`):**
  * Eliminada la importación invertida de `CAMPAIGN_FULL_CHARACTERS` desde `apps/segadores-web` hacia `packages/character-sheet`.
  * La suite de `@segadores/character-sheet` ahora utiliza fixtures agnósticos canónicos de SRD 5.2.1 (`mockSrdFighter`) garantizando que los paquetes agnósticos de `packages/*` no dependan de la aplicación web.
  * Los tests de los 5 personajes reales de campaña se consolidaron en `apps/segadores-web/lib/campaign/characters.test.mjs`.
  * Añadido `"type": "module"` en `packages/character-sheet/package.json`, eliminando advertencias `MODULE_TYPELESS_PACKAGE_JSON` de Node.js.
* **Pipeline Unificado de Tests y Linter en el Workspace (`turbo test` y `turbo lint`):**
  * Añadida la tarea `"test"` en `turbo.json` y el comando `"test": "turbo run test"` en el `package.json` raíz.
  * Conectados los scripts de test en `@segadores/character-sheet` y `apps/segadores-web`. La suite ejecuta ahora los 57 tests del monorepo de forma centralizada con 100% de éxito.
  * Removido script huérfano `"lint": "eslint ."` de `@segadores/dnd-core` y enlazado `"lint": "tsc --noEmit"` en `apps/segadores-web`, logrando que `pnpm run lint` valide tipos y sintaxis en todo el monorepo sin bloqueos ni prompts interactivos.
* **Enmascaramiento Canónico y Manejo de Sesión en Producción (`apps/segadores-web`):**
  * Redirección HTTP 308 automática desde cualquier subdominio `*.vercel.app` hacia `www.segadoresdnd.com` en el middleware de producción.
  * Salvaguarda en middleware para interceptar callbacks de OAuth con `/?code=...` y reenviarlos directamente a `/auth/callback`, evitando caídas en la página de inicio y llevando al usuario de inmediato al portal.
  * Forzado el dominio canónico `www.segadoresdnd.com` en los enlaces de invitación generados por la consola del DM y en el parámetro `redirectTo` de inicio de sesión con Google.

### Añadido
* **Inmersión Visual del Portal del Jugador, Wiki y Bitácora del DM (TASK-11):**
  * **Barra de Navegación Global (`Header.tsx`):** Shell de tomo encuadernado en cuero repujado (`#1c130e`) con doble filete dorado (`#c29b38`), logotipo "Segadores" en `Cinzel`, escudo heráldico con dagas grabadas y botón "Portal de Campaña" en carmesí oficial y oro.
  * **Colofón Editorial (`Footer.tsx`):** Rematado con la línea cónica `TaperedRule` dorada, atribución canónica a Wizards of the Coast (SRD 5.1 / 5.2.1 CC-BY-4.0) y tipografía de imprenta antigua.
  * **Portada de Acceso (`/login`):** Marco biselado de pergamino `dnd-notched`, medalla de cera carmesí, título en `Cinzel` (`#58180D`) y botón de Google OAuth integrado en estética medieval.
  * **Portal de Campaña (`/portal`):** Tarjetas de los 5 personajes con marcos de pergamino biselados `dnd-notched-sm`, insignias de estado (PG verde, CA oro viejo), y baúl de campaña con provisiones y divisas.
  * **Bitácora Secreta del DM (`dm-invitations-console.tsx`):** Consola del máster transformada en un libro de registro de pergamino, formulario con campos en crema de manual y tarjetas de aventureros con sellos de estado.
  * **Callouts Temáticos y Statblocks Canónicos (`@segadores/obsidian-engine`):** Renderizado de `[!statblock]` en pergamino amarillento (`#fdf1dc`) con bordes dobles carmesí estilo *Monster Manual*, bloque `[!dm]` con cera roja suave (`#fbeeed`) y candado medieval dorado 🔒, y notas temáticas con tipografía editorial `Spectral`.
* **Refactor Visual Integral de la Hoja de Personaje D&D 5e (`@segadores/character-sheet`) (TASK-10):**
  * **Cabecera y Pestañas:** Marco superior de pergamino envejecido (`#fdf6ea`), bordes biselados `dnd-notched`, cintillas en `Cinzel` (`#58180D`), insignias para clase, nivel y especie, y pestañas de libro encuadernado en cuero repujado (`#2c1e18`).
  * **Escudo Heráldico de CA y Tríada de Combate:** Silueta de escudo medieval clásico (`HeraldicShield`) para la Clase de Armadura (CA), cajas biseladas `dnd-notched` para Iniciativa y Velocidad.
  * **Cajas de Características Notched:** Bloques de atributos FUE, DES, CON, INT, SAB, CAR con recorte biselado, puntuación base reducida, modificador protagónico en óvalo central (`+3`) y tiradas de salvación con indicadores de maestría `●`/`○`.
  * **Salvaciones contra la Muerte (`DeathSavesTracker`):** Tríada canónica de 3 orbes circulares encadenados `○─○─○` para éxitos (verde bosque) y fallos (carmesí) con línea conectora horizontal.
  * **Puntos de Golpe (`HpTracker`):** Contenedor de pergamino biselado, barra de vitalidad en carmesí degradado (`#58180D`) y botones táctiles en crema de manual.
  * **Sintonización y Monedero Canónico de 5 Divisas (`InventoryView`):** Gestor de sintonización mágica y monedero de 5 compartimentos apilados: **PC**, **PP**, **PE**, **PO**, **PPT**.
  * **Tarjetas de Objetos Mágicos:** Formato editorial de suplementos con texto de propiedades en cursiva con *lead-in* en negrita (`***Propiedad.***`) y pie de página en versalitas.
  * **Grimorio de Conjuros y Espacios Interactivos (`SpellsAndAbilitiesView`):** Encabezados por nivel de conjuro con `TaperedRule` cónica, gemas interactivas de espacios de conjuro (`●`/`○`) para consumir o recuperar con un clic, sellos circulares clásicos de Concentración (`C`) y Ritual (`R`), y vista de Árbol de Progresión.
* **Sistema de Diseño Editorial D&D 5e (`@segadores/ui` & Tailwind) (TASK-09):**
  * Configurada la paleta canónica de manual de D&D 5e en `tailwind.config.ts`: pergamino claro (`#fdf6ea`), pergamino envejecido (`#f4ebe1`), carmesí oficial (`#58180D`), terracota (`#c45b1d`), oro viejo (`#c29b38`), tinta de imprenta (`#242528`) y lomo de cuero (`#2c1e18`).
  * Integrada la tipografía oficial `Cinzel` (encabezados y rótulos) y `Spectral` (cuerpo editorial de libro de rol) con fallbacks sólidos y clases `.font-dnd-title` y `.font-dnd-body`.
  * Implementados los componentes anatómicos en `@segadores/ui`: `TaperedRule` (línea divisoria SVG cónica), `ParchmentFrame` (marcos biselados notched 45°), `DropCap` (letra capitular de oro), `HeraldicShield` (escudo medieval para Clase de Armadura), `DndBadge` (insignias en versalitas) y `DndTable` (tablas alternadas pergamino/carmesí).
  * Añadida suite de 8 tests unitarios en `@segadores/ui` validados mediante `renderToStaticMarkup`.
* **Redirecciones Canónicas y Dominio Oficial (`apps/segadores-web`):**
  * Enrutamiento de enlaces de invitación y retornos OAuth de Google directamente al dominio canónico `www.segadoresdnd.com`, evitando desajustes de origen cruzado en vistas previas de Vercel.
* **Backlog de Inmersión Visual D&D 5e (Sprint 2):**
  * Creadas las épicas de diseño y refactor visual: `TASK-09` (Sistema de Diseño Editorial D&D 5e: tokens, paleta pergamino, heráldica y tipografía), `TASK-10` (Refactor de la Hoja de Personaje D&D 5e: escudo medieval CA, cajas notched y tarjetas de conjuro) y `TASK-11` (Inmersión Visual del Portal, Wiki y Bitácora del DM).
  * Reorganizado el tablero `docs/tasks/README.md` priorizando la experiencia y juego en mesa de los aventureros antes de las tareas de tooling interno (`TASK-07` y `TASK-08`).

## [0.1.2]

### Corregido
* **Seguridad y Control de Acceso en Producción:**
  * Bloqueado y purgado el panel y endpoints de inicio de sesión de desarrollo local (`/api/auth/dev-login` y cookie `segadores_dev_session`) fuera del entorno `NODE_ENV === 'development'`, impidiendo que sea visible en la UI o ejecutable en producción (`www.segadoresdnd.com`).
* **CI/CD en Vercel y Resolución de Dependencias:**
  * Sincronizado `pnpm-lock.yaml` para incluir la especificación de `lucide-react@^0.460.0` bajo el paquete `@segadores/character-sheet` y las 7 dependencias de `@segadores/obsidian-engine`, resolviendo el error `[ERR_PNPM_OUTDATED_LOCKFILE]` al desplegar en Vercel con `--frozen-lockfile`.
  * Añadidas dependencias de desarrollo `@types/react` y `@types/react-dom` en `@segadores/character-sheet` y `@segadores/ui`, solucionando el error de compilación de TypeScript en Vercel por aislamiento de enlaces simbólicos en `node_modules`.

### Añadido
* **Gobernanza de CI/CD y Despliegues en Vercel (`GEMINI.md` - Sección 10 y `PROJECT_SPEC.md`):**
  * Especificación obligatoria para agentes y desarrolladores sobre integridad estricta del lockfile (`--frozen-lockfile`), prohibición de commitear `package.json` sin su correspondiente `pnpm-lock.yaml`, declaración mandatoria de `@types/react` y `@types/react-dom` en cada paquete con JSX/TSX del workspace para superar el aislamiento de pnpm, checklist de validación local previa (`pnpm install --frozen-lockfile` y `turbo run build`) y tolerancia a fallos en submódulos privados.
* **Integración de Vercel CLI Global en Entorno de Desarrollo:**
  * Documentada la disponibilidad de `vercel` CLI global instalado vía `pnpm` en `SYSTEM_SPECS.md`, `PROJECT_SPEC.md`, `README.md` y cheatsheet central de Obsidian (`Comandos de Sistema.md`).
  * Eliminado campo redundante `workspaces` de `package.json` de la raíz para respetar la especificación nativa de `pnpm-workspace.yaml` y silenciar advertencias de `pnpm`.
* **Soporte Universal para Tiradas Físicas en Mesa de Juego (Juego Híbrido Mesa / Digital):**
  * **Subida de Nivel (`LevelUpModal.tsx` en `@segadores/character-sheet` y `level-up.ts` en `@segadores/dnd-core`):**
    * Selector de 3 vías en el Paso 3 para el incremento de PG Máximos: *Media Fija Oficial*, *Dado Digital Interactivo* y *Tiré en Mesa 🎲 (Físico)*.
    * Teclado numérico rápido (1 al valor del dado de clase, ej. d6, d8, d10, d12) con cálculo reactivo inmediato: `Dado físico + Mod. CON = +X PG Máximos`.
    * Soporte para `hpMethod: 'manual'` en el motor matemático de reglas (`packages/dnd-core/src/rules/level-up.ts`) con acotación canónica de límites de frontera (1 a valor del dado de clase).
  * **Dados de Golpe y Curación en Descansos Cortos (`HitDiceTracker.tsx` en `@segadores/character-sheet`):**
    * Botones duales independientes: `🎲 Tirar Digital` y `🎲 Tiré en Mesa (Físico)`.
    * Panel desplegable con teclado numérico (1 a valor del dado de golpe), adición automática del modificador de Constitución y botón de aplicación de curación física con distinción en notificaciones.
  * **Heridas Persistentes y Traumatismos (`ConditionsAndEffectsView.tsx` en `@segadores/character-sheet`):**
    * Botonera dual para Tabla A (Heridas Menores) y Tabla B (Heridas Graves): `Tirar 1d20 Digital` y `🎲 Tiré en Mesa (1d20 Físico)`.
    * Selector interactivo de 1 a 20 para buscar y aplicar de inmediato a la ficha la lesión exacta obtenida con el dado físico en la mesa.
  * **Salvaciones contra la Muerte (`DeathSavesTracker.tsx` en `@segadores/character-sheet`):**
    * Incorporación de botones `🎲 Tirar Digital` y `🎲 Tiré en Mesa (1d20)` con selector rápido de 1 al 20 y aplicación canónica de reglas de 5e (pifia 1: +2 fallos, 2-9: +1 fallo, 10-19: +1 éxito, 20: estabilización / crítico natural) junto con mensaje de historial.
  * **Consola de Combate y Tirador Táctico Libre (`CombatConsoleView.tsx` en `@segadores/character-sheet`):**
    * Cada arma equipada cuenta ahora con selector dual: `🎲 Tirar Digital` y `🎲 Tiré en Mesa`.
    * Panel desplegable de tirada física por arma con botonera rápida para el d20 (1 al 20, botones directos de pifia 1 y crítico 20), desglose en tiempo real `d20 + mod. ataque = total al impacto`, campo numérico para daño físico total sacado en la mesa, y registro con distintivo visual en vivo `🎲 Tirado en Mesa`.
    * **Tirador Táctico Libre para Bufos y Reglas de Campaña:** Widget interactivo integrado para cualquier dado de juego (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`) con selector de tirada digital o registro físico en mesa, modificador ajustable y campo de motivo (Inspiración Bárdica, Bendición, Salvación, Daño adicional, Resonancia Rúnica, etc.).
* **Pruebas de Estado y Mutación (State Diff & Mutation Testing):**
  * Nueva prueba unitaria en `packages/dnd-core/src/tests/level-up.test.ts` verificando el cálculo exacto de PG con tirada manual en mesa (`hpMethod = manual`), comprobación del diferencial de estado antes vs después, invariabilidad de propiedades no alteradas y pruebas de límites de frontera (Boundary Testing). Total: 45 pruebas unitarias pasando al 100%.

## [0.0.2]

### Añadido
* **Regla Estricta de Repositorio sobre Integridad y Veracidad de Tests (`GEMINI.md` - Sección 9):**
  * Prohibición terminante de tests tautológicos o placebo (aserciones vacías, `assert.ok(true)`, o pruebas que no ejecutan la lógica real de producción).
  * Exigencia obligatoria de comprobación del diferencial de estado (*State Diff Verification*): capturar y comparar el estado ANTES y DESPUÉS de cualquier mutación (subida de nivel, curación, daño, descanso, deducción de PX, etc.), verificando la fórmula matemática exacta.
  * Prohibición de auto-mocking engañoso sobre el motor de reglas (`@segadores/dnd-core`), componentes puros (`@segadores/character-sheet`) y motores de Markdown (`@segadores/obsidian-engine`), restringiendo mocks exclusivamente a límites de I/O de red externos.
  * Comprobación obligatoria de casos de error y fronteras (*Boundary Testing*) garantizando que ante fallos no ocurran mutaciones parciales ni corrupciones de estado.
* **Motor de Subida de Nivel (Level-Up Engine) y Modal Interactivo con Vista Previa (`@segadores/dnd-core`, `@segadores/character-sheet`, `apps/segadores-web`):**
  * **Motor Matemático Puro en `@segadores/dnd-core` (`src/rules/level-up.ts`):**
    * Función `validateLevelUp(character, targetClass)`: evalúa avance en clases existentes o inicio de nuevas multiclases, aplicando la Regla de Campaña personalizada de Multiclase al 50% de Alcance (Catch-Up) cuando el nivel objetivo es menor a la clase principal, o 100% RAW cuando está igualada o es la clase primaria. Valida puntos de experiencia disponibles, calcula PX restantes o faltantes y bloquea avances por encima del nivel épico máximo 20.
    * Función `previewLevelUp(character, targetClass, options)`: genera una vista previa completa e inmutable del personaje simulando la subida antes de persistirla en base de datos. Calcula aumento de PG por media fija oficial o tirada de dado manual (`options.hpMethod`), actualiza dados de golpe acumulados (`formatHitDiceTotal`, ej. `7d6 + 2d8`), deduce el coste de PX de la reserva del héroe, recalcula el bonificador de competencia (PB) si el personaje alcanza los umbrales de nivel 5, 9, 13 o 17 (actualizando habilidades, CD de salvación y ataques mágicos), ajusta espacios de conjuros multiclase y escala recursos de clase (ej. desbloqueo y actualización de Puntos de Ki para Monje Nivel 2+).
    * Función `applyLevelUp(character, targetClass, options)`: ejecuta formalmente la subida con validación estricta previa, lanzando excepción si faltan PX.
    * Catálogo canónico de datos de clase: dados de golpe (d6, d8, d10, d12) y rasgos de clase esenciales por nivel para las 13 clases oficiales de D&D 5.5e / SRD 5.2.1 (Mago, Monje, Guerrero, Paladín, Artífice, Druida, Pícaro, Bardo, Clérigo, Hechicero, Brujo, Explorador, Bárbaro).
  * **Componente Modal Interactivo `LevelUpModal` en `@segadores/character-sheet`:**
    * Diálogo accesible y responsivo con estética Dark Fantasy para gestionar la subida de nivel en 5 pasos:
      1. Selección de clase a subir (tarjetas individuales para clases actuales o selector para nueva multiclase).
      2. Validación de PX en vivo con distintivos temáticos de Regla de Campaña (resaltado de ahorro de PX y alerta en rojo de PX faltantes si no alcanza).
      3. Selector de método de PG (media fija oficial o tirador interactivo de dados con animación de tirada en tiempo real).
      4. **Vista Previa ("Mira, así quedaría tu héroe")**: tablero comparativo ANTES vs DESPUÉS con distintivos visuales esmeralda/dorados para aumentos de estadísticas (Nivel, Clases, PG, Dados de Golpe, PX, Competencia y Recursos) junto con el desglose de nuevos rasgos desbloqueados.
      5. Botón de confirmación `Confirmar Subida de Nivel` con estados de carga y confirmación animada.
    * Integración de botón de activación `⚡ Subir de Nivel` en el encabezado táctico de `CharacterSheet.tsx` y en la tarjeta de progreso de experiencia de `CoreStatsView.tsx`.
  * **Integración en `apps/segadores-web`:**
    * Conexión del callback `onLevelUp` en `PortalDashboard` (`components/portal/portal-dashboard.tsx`) para actualizar de forma inmediata e interactiva la ficha del aventurero en memoria y almacenamiento local.
    * Conexión en `app/demo/page.tsx` para permitir a usuarios y visitantes probar la simulación de subida de nivel de los héroes de demostración.
  * **Pruebas Unitarias Exhaustivas:** Suite de pruebas en `packages/dnd-core/src/tests/level-up.test.ts` y ampliación de `packages/character-sheet/src/tests/character-sheet.test.ts` (verificando a Honiel Spellbinder Mago 7 / Monje 1 subiendo a Monje 2 al 50% de coste, desbloqueando Ki y alcanzando PB +4). 42 tests unitarios pasando al 100% y 0 errores de TypeScript (`tsc --noEmit`).
* **Suite de Hojas de Personaje para Jugadores (Las 7 Vistas Interactivas A–G) e Ingesta de los 5 Héroes Reales (`@segadores/character-sheet`, `apps/segadores-web` - TASK-06 Completada):**
  * **Ingesta Oficial de los 5 Héroes Reales de la Campaña:** Ingesta directa de los archivos de Obsidian en `content/wiki/Personajes_Jugadores/` reemplazando los mocks anteriores por:
    * **Alizar Thorne** (`alizar`): Enano de la colina, Artificiero (Alquimista) Nivel 7 (FUE 11, DES 12, CON 15, INT 18, SAB 19, CAR 7 - CA 17/20, HP 63, Destello de Genialidad, Tratamiento Alquímico, Elixires).
    * **Eru Lion** (`eru`): Alto Elfo, Guerrero (Nivel 7) / Paladín (Nivel 1) Nivel 8 (FUE 20, DES 10, CON 16, INT 8, SAB 10, CAR 6 - CA 25, HP 58, Prótesis arcana permanente de FUE 20, Rúthaglar y Aerasúl de Gorthok, Nuevas Energías).
    * **Honiel Spellbinder** (`honiel`): Elfo Lunar, Mago Evocación (Nivel 7) / Monje (Nivel 1) Nivel 8 (FUE 8, DES 14, CON 14, INT 18, SAB 13, CAR 7 - CA 21, HP 44, Marginem Noctis, Esculpir Conjuros, Defensa sin Armadura).
    * **Solaria** (`solaria`): Humana, Druida Círculo de las Esporas Nivel 7 (FUE 8, DES 12, CON 10, INT 15, SAB 20, CAR 14 - CA 14, HP 54, Entidad Simbiótica con +28 PG temp y +1d6 necrótico, Infección Fúngica, Halo de Esporas, y placeholders interactivos para campos pendientes).
    * **Zuma Kobold** (`zuma`): Mediano Piesligeros, Pícaro Embaucador Arcano (Nivel 7) / Bardo (Nivel 1) Nivel 8 (FUE 10 [19 con Guanteletes de Ogro], DES 15, CON 12, INT 13, SAB 7, CAR 14 - CA 19, HP 60, Sa Yue de Gorthok, Ataque Furtivo 4d6 con Fuerza, Acordeón de Gli-Aerth, Inspiración Bárdica).
  * **Paquete Agnóstico y Desacoplado `@segadores/character-sheet`:**
    * Componente Raíz `CharacterSheet`: selector de las 7 pestañas A–G con estética Dark Fantasy, cabecera táctica con medidor rápido de salud, toggle de inspiración, indicador de concentración activa, nivel de agotamiento y soporte para modos `editable` y `readOnly`.
    * **VISTA A (`CoreStatsView`):** Estadísticas nucleares, 6 atributos con modificador y tiradas de salvación con competencia, métricas defensivas dinámicas (CA, velocidad con penalizador, iniciativa, percepción pasiva), controlador táctil de PG (`HpTracker`) con botones rápidos (`-5`, `-1`, `+1`, `+5`, daño y curación directa) y alerta reactiva de tirada en Tabla A / Tabla B, contador interactivo de Salvaciones contra la Muerte (`DeathSavesTracker`: 3 éxitos / 3 fallos con reseteo), dados de golpe consumibles (`HitDiceTracker`) con botones de Descanso Corto y Largo, selector de Agotamiento D&D 5.5e (`ExhaustionSelector`: 0–6 con badge del penalizador), recursos de clase (`ClassResourcesTracker`) y lista de las 18 habilidades de D&D con marcado de competencia y pericia.
    * **VISTA B (`CombatConsoleView`):** Consola de combate en vivo organizada por economía oficial de acciones (Principal, Adicional con beber pociones según 5.5e, Reacción e Interacción con objetos), atenuación reactiva de acciones bloqueadas mediante `evaluateCharacterState` de `dnd-core`, armas equipadas listas para impactar con bonificador calculado (`+8 al impacto`), desglose de dados (`1d8+5 cortante + 1d6 eléctrico + 1d6 fuego`) y simulador de tirada de ataque y daño, ranuras de conjuro interactivas por nivel con checkboxes de gasto/recuperación, y aptitud mágica multiclase dual.
    * **VISTA C (`InventoryView`):** Inventario inteligente y sintonización mágica (`AttunementTracker`) con control estricto del límite de 3 ranuras (o 4 para artificiero), interruptor para sintonizar/desintonizar, equipamiento de armas y armaduras con cálculo transparente de CA, curiosidades de campaña y monedero personal (PC, PP, PE, PO, PPT).
    * **VISTA D (`SpellsAndAbilitiesView`):** Pestañas de conjuros adquiridos vs árbol de progresión futura (niveles 8, 9 y 10), con filtros avanzados por nivel (Truco a Nivel 4+), función/rol (Daño, Soporte, Control, Utilidad) y componentes mágicos (V, S, M, C, R).
    * **VISTA E (`LoreAndChronicleView`):** Pilares de personalidad (rasgos, ideales, vínculos y defectos) con placeholders interactivos para campos pendientes (como en Solaria), trasfondo formal, alineamiento moral, crónica de origen, apariencia física y libreta de notas de sesión del jugador (`player_notes`).
    * **VISTA F (`ContextualRulesView`):** Reglas exclusivas que aplican al héroe activo (prótesis arcana de FUE 20 de Eru, combo sónico de Gorthok, tratamiento alquímico de Alizar, entidad simbiótica de Solaria, sneak attack con Fuerza de Zuma, propiedades de armas) y calculadora interactiva de la regla de multiclase al 50% con cálculo de ahorro de PX mediante `calculateMulticlassLevelUpCost`.
    * **VISTA G (`ConditionsAndEffectsView`):** Gestor de efectos activos en tiempo real con opción de retiro, tirador interactivo de dados d20 para Heridas (Tabla A y Tabla B) con animación y aplicación directa a la ficha, glosario de las 15 condiciones estándar de D&D accionable con 1 clic, e inyector rápido de buffs aliados.
  * **Integración en `apps/segadores-web`:** Conexión de `CharacterSheet` en `portal-dashboard.tsx` para los 5 héroes reales de la mesa y en `app/demo/page.tsx` para demostración pública interactiva con persistencia de sesión.
* **Consola de Administración de Aventureros, Invitaciones y Asignación de Héroes por el DM (`apps/segadores-web` & `scripts/sql`):**
  * Script SQL idempotente `scripts/sql/04_player_invitations.sql`: ampliación de `public.players` con columnas `assigned_character_slug` e `invited_by`, índices de rendimiento y políticas RLS para que el Dungeon Master inserte, actualice y revoque accesos en la mesa.
  * Route Handlers de administración en `/api/admin/invitations` (`apps/segadores-web/app/api/admin/invitations/route.ts`): endpoints seguros `GET`, `POST` y `DELETE` protegidos con validación estricta de rol DM (`role === 'dm'`), prevención de auto-revocación para el Master DM y sincronización automática de `characters.player_id`.
  * Componente de interfaz reactiva `DmInvitationsConsole` (`apps/segadores-web/components/portal/dm-invitations-console.tsx`): formulario de invitación para autorizar cuentas de Google con asignación de héroe de campaña (Zuma, Eru Illúvatar, Gary, Rick, Skelly o creación libre a futuro), selector de rol (Jugador / Co-DM), copia instantánea de enlaces de invitación (`/login?invited=true`) al portapapeles y tabla interactiva de aventureros con estados (🟢 Activo / ⏳ Invitación pendiente), edición rápida y modal de confirmación de revocación.
  * Experiencia del Jugador Invitado en `PortalDashboard` (`apps/segadores-web/components/portal/portal-dashboard.tsx`): apertura y selección automática del personaje asignado en base de datos (`assigned_character_slug`), distintivo visual de héroe propio, y tarjeta arcana informativa para aventureros de creación libre sin personaje asignado aún.
  * Tarjeta de bienvenida temática en `/login` (`apps/segadores-web/app/login/page.tsx`) activada mediante el parámetro `?invited=true`.
  * Módulo desacoplado de héroes de campaña (`apps/segadores-web/lib/campaign/characters.ts`) y suite de pruebas unitarias (`apps/segadores-web/lib/campaign/characters.test.mjs`) ejecutadas con `node:test`.
* **Autenticación Google OAuth, Allowlist y Clientes Supabase SSR (`apps/segadores-web` - TASK-05 Completada):**
  * Configuración integral de clientes `@supabase/ssr` con cookies seguras y degradación elegante: cliente para navegador (`apps/segadores-web/lib/supabase/client.ts`), servidor con `cookies()` (`apps/segadores-web/lib/supabase/server.ts`), helper de sesión para Edge (`apps/segadores-web/lib/supabase/middleware.ts`) y cliente administrativo con privilegios de rol de servicio (`apps/segadores-web/lib/supabase/admin.ts`).
  * Middleware en el Edge (`apps/segadores-web/middleware.ts`) con verificación criptográfica de sesiones vía `supabase.auth.getUser()` (rechazo estricto de `getSession` en servidor) y control de acceso en dos niveles: validación principal contra `public.players` y lista blanca de fallback mediante `ALLOWED_EMAILS`.
  * Redirección segura anti-open-redirect desde rutas privadas (`/portal`, `/personajes/*`) hacia la nueva vista temática `/login` conservando la ruta de destino original (`?next=...`).
  * Vista temática de login en `/login` (`apps/segadores-web/app/login/page.tsx`) con diseño de fantasía oscura D&D, botón de Google OAuth y panel informativo de errores parametrizado con `Suspense`.
  * Route Handler de intercambio OAuth en `/auth/callback` (`apps/segadores-web/app/auth/callback/route.ts`): intercambio atómico de código por sesión, auto-vinculación de `auth_user_id` en `public.players` mediante el cliente admin y registro automático de nuevos usuarios de la lista blanca forzando rol `'player'` (salvaguarda estricta anti-escalada al rol `'dm'`).
  * Endpoint seguro de cierre de sesión en `/auth/signout` (`apps/segadores-web/app/auth/signout/route.ts`) mediante método POST y redirección 303 al inicio (`/`).
  * Vista de error 403 personalizada y temática en `/acceso-denegado` (`apps/segadores-web/app/acceso-denegado/page.tsx`) con botón de cierre de sesión para cuentas autenticadas no autorizadas en la mesa.
  * Helper de sesión para Server Components (`apps/segadores-web/lib/auth/get-current-player.ts`) y conversión de `/portal` a Server Component conectado al perfil real del jugador (`apps/segadores-web/components/portal/portal-dashboard.tsx`), sustituyendo el simulador ficticio por el rol y nombre reales con soporte de vista previa de jugador para el DM.
  * Carga segura de variables de entorno de la raíz en `next.config.mjs` utilizando `@next/env` sin exponer secretos ni crear enlaces simbólicos inseguros.
* **Landing Page, Compendio `/hechizos` y Cascarón de Rutas (`apps/segadores-web` - TASK-04 Completada):**
  * Modularización de componentes de navegación y pie de página ([`Header`](file:///home/william/Proyectos/Webs/SegadoresDnD/apps/segadores-web/components/layout/header.tsx) y [`Footer`](file:///home/william/Proyectos/Webs/SegadoresDnD/apps/segadores-web/components/layout/footer.tsx)) con menú responsive adaptado a móviles.
  * Modal informativo accesible [`AboutProjectModal`](file:///home/william/Proyectos/Webs/SegadoresDnD/apps/segadores-web/components/landing/about-project-modal.tsx) detallando el licenciamiento dual (Código MIT + Contenido D&D SRD bajo CC-BY-4.0) y el origen de la campaña en la mesa de William Tovar.
  * Buscador y compendio interactivo de hechizos en [`/hechizos`](file:///home/william/Proyectos/Webs/SegadoresDnD/apps/segadores-web/app/hechizos/page.tsx) con el componente [`SpellExplorer`](file:///home/william/Proyectos/Webs/SegadoresDnD/apps/segadores-web/components/spells/spell-explorer.tsx) conectado a `@segadores/obsidian-engine`, con filtros por nivel (Truco a Nivel 9), escuela, clase, componentes (`V`, `S`, `M`), concentración y ritual.
  * Cascarón de demostración pública en [`/demo`](file:///home/william/Proyectos/Webs/SegadoresDnD/apps/segadores-web/app/demo/page.tsx) con selector visual de los 12 arquetipos canónicos de clase y persistencia de selección en `localStorage`.
  * Cascarón del portal de campaña en [`/portal`](file:///home/william/Proyectos/Webs/SegadoresDnD/apps/segadores-web/app/portal/page.tsx) con vista de los 5 personajes de *Segadores de Orcos* (*Zuma, Eru, Gary, Rick, Skelly*), tesoro compartido (`campaign_vault`) y simulador de roles anti-metajuego (Jugador vs Máster 🔒).
  * Enlace y navegación íntegra entre todas las rutas sin errores 404 y compilación de Next.js 14 verificada al 100%.
* **Motor Markdown, Callouts y Anti-Metajuego (`@segadores/obsidian-engine` - TASK-03 Completada):**
  * Parser agnóstico de frontmatter YAML y metadatos inline (`src/parser/frontmatter.ts`), normalizador de tags y detector automático de visibilidad (`'player' | 'dm'`).
  * Extractor y transformador de wikilinks (`src/parser/wikilinks.ts`): soporte para enlaces simples, con alias (`[[Nota|Alias]]`), anclas (`[[Nota#Seccion]]`), incrustaciones (`![[Nota]]`) y assets multimedia (`![[imagen.png]]`).
  * Extractor de compendio (`src/parser/compendium-extractor.ts`): extracción automática de conjuros (`SpellEntry`) y objetos (`ItemEntry`) soportando formatos YAML y sintaxis inline de Obsidian, con escaneo y fallback automático entre `content/wiki/` y `content/mocks/`.
  * Filtro anti-metajuego estricto (`src/filters/anti-metagame.ts`): purga completa de bloques confidenciales `> [!dm]` para jugadores, restricción de acceso a carpetas reservadas (`Campañas predefinidas/`, `Bestiario/`, `Notas del Máster/`, `Secretos/`) y filtrado seguro de árboles de navegación.
  * Renderizador de callouts de Obsidian (`src/parser/callouts.ts` y `src/components/callouts.tsx`): segmentador de texto y componente React temático compatible con SSR (utiliza `<details>` para colapsado nativo y accesible) con diseño personalizado de fantasía oscura (`statblock`, `dnd-grid`, `info`, `tip`, `warning`, `todo`, `dm` con sello 🔒).
  * Suite de 20 pruebas unitarias automatizadas (`src/tests/*.test.ts`) ejecutadas con `node:test`.
* **Motor de Reglas D&D 5.5e y Evaluador de Estados (`@segadores/dnd-core` - TASK-02 Completada):**
  * Contratos de tipos TypeScript estrictos (`src/types/character.ts`, `src/types/effects.ts`, `src/types/spells.ts`) alineados 1:1 con `public.characters` y `public.demo_characters`.
  * Fórmulas matemáticas D&D 5.5e y calculadora de combate (`src/rules/abilities.ts`, `src/rules/combat-calculator.ts`): modificadores de característica, bonificador de competencia, habilidades y salvaciones con agotamiento 5.5e (`-2 × nivel`), CD de conjuros, CD de agarre/empujón y concentración, cálculo de CA sin acumular fórmulas incompatibles, ataques con armas *Sutiles (Finesse)* y descansos corto/largo.
  * Matriz de Heridas en Combate (`src/rules/lingering-injuries.ts`): mapeo íntegro de la Tabla A (Heridas Menores / Estrés de Combate - d20) y Tabla B (Heridas Graves y Persistentes - d20) con evaluación automática de disparadores (`evaluateInjuryTrigger`) y conversión a `ActiveEffect`.
  * Progresión Multiclase al 50% por Alcance (`src/rules/multiclass.ts`): cálculo de coste incremental de PX al 50% (*Catch-Up*) mientras la clase secundaria sea menor que la clase principal, y cálculo de espacios de conjuro multiclase.
  * Evaluador de Estados y Disponibilidad de Acciones (`src/rules/state-evaluator.ts`): cálculo de modificadores netos, bloqueos explícitos de acciones y recordatorios tácticos de clase (Monje con armadura, Artífice con foco Material, Druida de las Esporas y lanzador multiclase dual).
  * Suite de pruebas unitarias (`src/tests/rules.test.ts`) ejecutada con `node:test`.
* **Reorganización Secuencial del Backlog (`docs/tasks/`):** Reestructuración de las épicas en orden estricto de dependencias (`TASK-00` a `TASK-07`).
* **Saneamiento Integral de Base de Datos y Cierre de TASK-01 (antes TASK-05):**
  * Blindaje de seguridad RLS en `scripts/sql/02_rls_policies.sql`: cláusula `WITH CHECK` en `public.players` para impedir escalada de privilegios (`role = 'dm'`), y `SET search_path = public` en funciones `SECURITY DEFINER`.
  * Ampliación idempotente en `scripts/sql/03_character_sheet_enhancements.sql`: soporte para `background`, `class_resources` (Ki, Forma Salvaje, Acción Súbita, Destello de Genialidad, Inspiración Bárdica), `exhaustion` (0–6 D&D 5.5e), `concentrating_on`, `spellcasting_stats` (doble aptitud mágica en multiclase), paridad 100% de columnas en `public.demo_characters` y publicación idempotente de Supabase Realtime para `characters` y `campaign_vault`.
  * Reparación del parser en `scripts/sync-characters-push.mjs` y `scripts/sync-demo-characters.mjs`: soporte dual para tablas e inline de atributos, extracción real de habilidades y pericias, desglose de multiclase con subclase, ranuras de conjuro, conjuros conocidos/preparados, inventario categorizado con sintonización y recursos de clase.
  * Nuevo script `scripts/sync-characters-pull.mjs` (`pnpm sync:pull`) para volcado quirúrgico y no destructivo desde PostgreSQL hacia las fichas Markdown de Obsidian.
  * Directivas anti-indexación (`X-Robots-Tag: noindex, nofollow, noarchive` en `next.config.mjs`, `robots` en `layout.tsx` y `public/robots.txt`) y escaneo de `@segadores/obsidian-engine` en `tailwind.config.ts`.
* **Infraestructura Base y Shell de Next.js (TASK-00 Completada):**
  * Configuración completa de Next.js 14 App Router, TypeScript y Tailwind CSS con paleta temática de fantasía oscura y pergaminos D&D (`apps/segadores-web`).
  * Creación de `layout.tsx` y `page.tsx` base con hero de campaña, accesos a demo pública y créditos legales (MIT + CC-BY-4.0).
  * Verificación de compilación limpia en monorepo con Turborepo (`turbo run build` / `pnpm build`) saliendo con código 0 (Vercel-Ready).
* **Ampliación DDL y Funciones RPC para Hojas de Personaje (03_character_sheet_enhancements.sql):**
  * Campo unificado `active_effects` (JSONB) para almacenar condiciones, buffs, debuffs y heridas temporales/persistentes.
  * Campos mecánicos y narrativos: `death_saves` (éxitos/fallos 0-3), `inspiration`, `skills`, `saving_throws_prof`, `personality` (rasgos, ideales, vínculos, defectos), `backstory` (TEXT independiente), `multiclass` y `attunement_slots`.
  * Funciones de seguridad `apply_character_effect` (autorizada para DM, jugador y aliados para buffs) y `remove_character_effect` (restringida estrictamente al DM y al dueño de la ficha).
  * Habilitación de Supabase Realtime para la tabla `characters`.
* **Nuevas Épicas en Backlog (`docs/tasks/`):**
  * `TASK-03`: Suite de Hojas de Personaje para Jugadores (Especificación completa de las 7 Vistas interactivas A a G).
  * `TASK-07`: Motor de Sincronización Inteligente Bidireccional (Obsidian $\leftrightarrow$ PostgreSQL) con diff semántico (`pnpm sync:diff` y `pnpm sync:smart`).
  * `TASK-08`: Motor de Reglas D&D y Evaluador de Estados en `@segadores/dnd-core` (Tablas A y B de Heridas d20, Evaluador de Estados y regla de multiclase al 50% de coste en PX).
* **Actualización de Scripts de Ingesta:** Extracción automática de competencias en salvaciones, habilidades, multiclase y personalidad desde las notas de Obsidian en `scripts/sync-characters-push.mjs` y `scripts/sync-demo-characters.mjs`.
* **Arquitectura de Base de Datos Relacional y RLS en Supabase:** Creación de DDL (`scripts/sql/01_init_schema.sql`) y políticas de Row Level Security (`scripts/sql/02_rls_policies.sql`) con soporte de relación N:M (`campaign_characters`), baúl de campaña compartido (`campaign_vault`) y personajes de demostración aislados (`demo_characters`).
* **Scripts de Ingesta y Sincronización:**
  * `scripts/sync-characters-push.mjs` (`pnpm sync:push`): Ingesta y sanitización de fichas reales de jugadores desde Obsidian a PostgreSQL.
  * `scripts/sync-demo-characters.mjs` (`pnpm sync:demo`): Ingesta de 12 arquetipos de clase canónicos para la demo pública.
* **Sistema de Pre-Commit y Auditoría de Seguridad Automatizada:**
  * Hook nativo en `.githooks/pre-commit` vinculado mediante `prepare` (`git config core.hooksPath .githooks`).
  * Script `scripts/verify-secrets.mjs` que valida:
    * Detección de credenciales y secretos (GitHub PATs, Supabase JWTs/Service Keys, connection strings con contraseñas, claves privadas SSH/RSA/PGP, tokens AWS/Vercel).
    * Protección de Privacidad y PII: Bloqueo de correos electrónicos personales o reales (solo `@ejemplo.com` / `@example.com` autorizados), rutas absolutas locales del usuario (`/home/<usuario>`, `/Users/<usuario>`), especificaciones de hardware personal y posibles números telefónicos.
    * Bloqueo de nombres de archivo sensibles (`.env*`, `*system_specs*`, `*specs_report*`, `*personal*`, `*.pem`, `*.key`, `serviceAccount*.json`, temporales, volcados).
    * Restricción estricta de archivos `.sql` fuera de `scripts/sql/`.
    * Prohibición absoluta de archivos `.pdf` y control de tamaño máximo por archivo (10 MB).
    * Validador de sintaxis `.json` para prevenir fallos de compilación en CI/CD y Vercel.
    * Auditoría anti-metajuego y fugas de lore (`#dm-only`, `visibility: dm`, `> [!dm]`) en mocks públicos (`content/mocks/`).
* **Framework Multi-Agente y Backlog Estructurado:** Especificación de roles especialistas en `.agents/` y backlog de tareas en `docs/tasks/` (`task-00` a `task-06`).
* **Arquitectura de Visibilidad de Lore y Anti-Metajuego (Player vs DM):** Especificación en `PROJECT_SPEC.md` (Sección 4.4) y `GEMINI.md` (Regla 8) para el filtrado estricto por roles (`player` vs `dm`) mediante frontmatter (`visibility: 'player' | 'dm'`), tags (`#player-facing`, `#dm-only`) y callouts secretos (`> [!dm]`) procesados por `@segadores/obsidian-engine`.

## [0.0.1] - 2026-10-23

### Añadido
* **Integración de Vercel CLI Global en Entorno de Desarrollo:**
  * Documentada la disponibilidad de `vercel` CLI global instalado vía `pnpm` en `SYSTEM_SPECS.md`, `PROJECT_SPEC.md`, `README.md` y cheatsheet central de Obsidian (`Comandos de Sistema.md`).
  * Eliminado campo redundante `workspaces` de `package.json` de la raíz para respetar la especificación nativa de `pnpm-workspace.yaml` y silenciar advertencias de `pnpm`.
* **Arquitectura Monorepo:** Estructura modular basada en Turborepo y pnpm workspaces dividida en `apps/` y `packages/`.
* **Componentes Agnósticos:** Especificación de diseño de contratos de datos (`Data Contracts`) para desacoplar componentes de UI (`packages/character-sheet`), lógica pura (`packages/dnd-core`) y motor de Markdown (`packages/obsidian-engine`).
* **Estrategia de Dos Repositorios:** Separación entre el repositorio de código abierto/portafolio y el repositorio privado de notas de Obsidian (`content/wiki/` vía Git Submodule) para proteger material con derechos de autor de D&D.
* **Documentación Técnica:**
  * Creación de `PROJECT_SPEC.md` con arquitectura, esquemas de base de datos Supabase, reglas de seguridad y roadmap.
  * Creación de `SYSTEM_SPECS.md` con especificaciones del entorno de desarrollo (Arch Linux, KDE Wayland, `yay` como AUR helper, Node.js `v26.11.1` y `pnpm` `v11.28.5`).
  * Creación de plantilla oficial de Pull Request en `.github/pull_request_template.md`.
* **Licencia de Código:** Adopción de la licencia permisiva [MIT](./LICENSE) para el código y componentes del proyecto.
* **Estrategia de Ramas:** Definición del flujo Git Flow (`develop` $\rightarrow$ `main`) y configuración de GitHub Rulesets con protección contra force push, borrado accidental e historial lineal.
* **Reglas del Sistema para IAs (GEMINI.md):** Creación de [GEMINI.md](./GEMINI.md) para inyectar reglas estrictas de desarrollo, prohibición de exponer datos privados en mocks y convenciones de código a los agentes.
* **Políticas Estrictas de Git para Agentes:** Incorporación en [GEMINI.md](./GEMINI.md) de la prohibición absoluta de `git push`, solicitud obligatoria de confirmación previa para `git commit`/`git add` y apego estricto al Git Flow.
* **Mocks Públicos SRD 5.1/5.2.1 (content/mocks/):** Fixtures públicos amparados bajo Creative Commons (CC-BY-4.0) para pruebas y compilación pública sin requerir acceso al repo privado.
* **Script de Sincronización Inteligente (scripts/sync-wiki.mjs):** Script ejecutado en `predev` (`pnpm dev`) para sincronizar el submódulo o activar los mocks automáticamente sin romper el servidor.

### Cambiado
* Reemplazo de enlaces simbólicos de Linux (`ln -s`) por submódulos de Git para garantizar compatibilidad con Vercel.
* Vinculación del submódulo `content/wiki` apuntando al repositorio privado de notas (`SegadoresDnD-Private.git`).
