# AGENTS.md

Instrucciones para agentes de IA que trabajen en este repositorio. (Claude Code lee
`CLAUDE.md`, que importa este archivo.) La documentación para humanos está en `README.md`.

## Proyecto

Marketplace Watcher monitorea Facebook Marketplace para **reventa/flipping**: scrapea
búsquedas configurables, detecta ofertas con buen margen, guarda ofertas y vendedores, y
alerta por Telegram con un ciclo de feedback que aprende preferencias. Es un **monolito
modular** en un solo proceso Node/TypeScript.

⚠️ El scraping de Marketplace viola los ToS de Meta. Uso personal, cuenta de Facebook
**dedicada y sacrificable**, y datos de vendedores minimizados (solo id/nombre/url
públicos). No existe API oficial de Marketplace: toda vía es scraping.

## Comandos

| Comando | Uso |
|---|---|
| `npm run dev` | Arranca scheduler + bot (hot reload) |
| `npm start` | Arranque de producción |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Tests (vitest, sin red) |
| `npm run db:generate` | Genera migraciones desde el schema Drizzle |
| `npm run db:migrate` | Aplica migraciones |
| `npm run db:check` | Siembra (idempotente) + muestra estado de la BD |
| `npm run llm:check` | Verifica la conexión con el LLM |
| `npm run scrape:once -- <searchId?>` | Ejecuta UNA búsqueda (spike de Fase 0) |

**Antes de dar por terminado un cambio:** `npm run typecheck` y `npm test` deben pasar limpios.

## Arquitectura

```
src/
  config/     env (zod, fail-fast) + búsquedas y perfil semilla
  db/         schema Drizzle, cliente libSQL, migraciones, seed
  scraper/    navegador (patchright), lógica de Marketplace, detección de checkpoint
  pipeline/   parser GraphQL, dedup, filtros duros, orquestador (run.ts)
  scoring/    comparables (flywheel de precios de la propia BD) + scorer
  llm/        cliente LLM agnóstico al proveedor (compatible con OpenAI)
  notify/     bot de Telegram (grammY) + formato de alertas
  scheduler/  tick por minuto con jitter, ventana diurna, presupuesto de páginas
  cli/        utilidades one-shot (db-check, llm-check, scrape-once)
test/         tests de lógica pura + fixtures GraphQL
```

Flujo del pipeline (`src/pipeline/run.ts`): scrapear → dedup vs BD → persistir nuevos →
comparables por categoría → filtros duros → score → alertar (top N) → registrar el run.

## Convenciones de código

- **ESM puro** (`"type": "module"`): imports ESM, nada de `require`.
- **TypeScript strict** con `noUncheckedIndexedAccess`, `verbatimModuleSyntax` y
  `noImplicitOverride`. En consecuencia: usa `import type` para tipos; los accesos por
  índice/array pueden ser `undefined` (manéjalo, p. ej. destructurando `const [row] = ...`
  y comprobando antes de usar).
- **Idioma: español.** Código, comentarios, logs y mensajes de commit en español, por
  consistencia con el resto del repo.
- Logging con `pino` vía `src/logger.ts` (`child(modulo)`); evita `console.*` en el código
  de la app (las utilidades de `src/cli` sí usan `console`).
- Comentarios que explican el **porqué**, no el qué; densidad como la del código vecino.

## Reglas críticas (no romper)

1. **SQLite = libSQL, NO better-sqlite3.** El entorno (Windows + Node 24) no compila
   addons nativos. Usa `@libsql/client` + `drizzle-orm/libsql`. **La capa de BD es
   asíncrona**: siempre `await db.select()...`. No reintroduzcas `better-sqlite3` ni
   añadas dependencias con binario nativo sin prebuild disponible (preferir JS puro / WASM).
2. **LLM agnóstico al proveedor.** Todo acceso a LLM pasa por `src/llm` (SDK `openai` con
   `baseURL`/`model` por entorno). No acoples a un proveedor ni añadas `@anthropic-ai/sdk`:
   cambiar de modelo = cambiar variables `LLM_*` en `.env`. Sin `LLM_API_KEY` el sistema cae
   al scorer heurístico (`src/scoring/scorer.ts`); mantén ese fallback. Los identificadores
   de modelo de Gemini cambian seguido (p. ej. `gemini-2.0-flash` se apagó en jun 2026):
   verifica el vigente.
3. **Cambios de esquema → migración.** Edita `src/db/schema.ts`, luego `npm run db:generate`
   (genera SQL en `./drizzle/`) y `npm run db:migrate`. No edites el SQL generado a mano ni
   escribas DDL ad-hoc.
4. **Env nuevas → valídalas en `src/config/env.ts`** (zod, con default sensato). No leas
   `process.env` directo fuera de ese archivo.
5. **Tests sin red.** Mockea proveedores externos (ver `test/llm.test.ts`); la lógica pura
   (parser, dedup, filtros, comparables) se prueba con fixtures.
6. **Anti-ban / privacidad.** No subas los límites de scraping (presupuesto de páginas,
   ventana diurna, delays humanos, proxy sticky) sin una razón explícita: existen para no
   quemar la cuenta. Minimiza los datos de vendedor que se persisten.
7. **Secretos.** Nunca escribas claves reales en archivos versionados. `.env` está en
   `.gitignore`; los ejemplos van en `.env.example` con placeholders.

## Estado del proyecto (fases)

- **Fase 1 (MVP) — hecha:** schema, pipeline puro (parser/dedup/filtros/comparables),
  orquestador, scheduler, bot, alertas y la capa LLM agnóstica (infraestructura). Tests verdes.
- **Fase 0 — pendiente (acción del usuario):** cuenta de FB dedicada + warm-up manual de
  2-3 semanas, proxy residencial sticky, y spike GO/NO-GO con `scrape:once` contra Marketplace
  real (el parser GraphQL se afina ahí contra el JSON real).
- **Fase 2 — pendiente:** cablear el scoring por LLM (leyendo el `perfil.md` versionado +
  comparables) y el ciclo de feedback conversacional que reescribe el perfil.
