# CLAUDE.md — SegadoresDnD

Las reglas del proyecto viven en un único archivo compartido con otros agentes (Gemini, etc.). Se importan aquí para evitar duplicación y desincronización:

@GEMINI.md

## Notas específicas para Claude Code

* **Fuente de verdad:** `GEMINI.md` (reglas) y `.agents/` (roles). No dupliques reglas aquí; si cambian, edita `GEMINI.md`.
* **Subagentes:** definidos en `.claude/agents/` (`frontend-engineer`, `backend-engineer`, `qa-integration-tester`, `theme-design-reviewer`, `solution-architect-critic`). Son copias con frontmatter de Claude de `.agents/01..05`. Si editas un rol en `.agents/`, replica el cambio en `.claude/agents/`.
* **Orquestador:** en Claude Code los subagentes no pueden invocar a otros subagentes, por lo que el rol de `.agents/00-orchestrator.md` lo asume la **sesión principal**. Sigue su protocolo (backlog en `docs/tasks/`, auditoría previa con `solution-architect-critic`, delegación a frontend/backend, luego QA y revisión visual, cierre con registro en el log de la tarea).
* **Permisos:** `.claude/settings.json` bloquea `git push`, `--no-verify`, lectura de `.env*` y edición de `content/wiki/`, y pide confirmación para `git add`/`git commit`.
* **Reglas críticas (resumen, ver `GEMINI.md`):**
  * **Lectura obligatoria de `SYSTEM_SPECS.md`:** Antes de buscar notas de campaña, boveda de Obsidian o rutas del equipo local, lee siempre `SYSTEM_SPECS.md` (ubicado en la raíz de este proyecto, ignorado en git). PROHIBIDO buscar rutas del host o carpetas de Obsidian dentro de este repo o inventar rutas relativas.
  * **Control de versiones:** Nunca `git push`; confirmación previa del usuario para `git commit` y `git add`.
  * **Edición de lore:** Solo en la bóveda de Obsidian local (ver `SYSTEM_SPECS.md`), nunca en `content/wiki/`.
  * **Entorno y herramientas:** `pnpm` (no `npm`), terminal `vim`/`nvim` (nunca `nano`).
  * **Gobernanza:** Actualizar `CHANGELOG.md` `[Unreleased]`; tests reales sin tautologías ni auto-mocking; sincronizar `pnpm-lock.yaml` con cada cambio de `package.json`.
