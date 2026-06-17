# Marketplace Watcher

Monitoreo inteligente de ofertas en Facebook Marketplace para **reventa/flipping**:
scrapea búsquedas configurables, detecta ofertas con buen margen, guarda ofertas y
vendedores, propone compras en lote (otros productos del mismo vendedor) y alerta por
Telegram con un ciclo de feedback que aprende de tus preferencias.

> ⚠️ El scraping de Marketplace viola los ToS de Meta. Uso personal, una cuenta de
> Facebook **dedicada y sacrificable**, y datos de vendedores minimizados (solo
> id/nombre/url públicos). No existe API oficial de Marketplace: toda vía es scraping.

## Stack

- **Node 22+ / TypeScript** (un solo proceso, monolito modular)
- **patchright** (Playwright stealth) con contexto persistente + proxy residencial sticky
- **libSQL** (SQLite, sin binario nativo que compilar) + **Drizzle ORM**
- **grammY** (bot de Telegram)
- **LLM agnóstico** (cliente compatible con OpenAI): Gemini/Groq gratis en desarrollo, Claude en producción — cambiar de modelo = cambiar variables de entorno — _scoring/feedback en Fase 2_

## Puesta en marcha

```bash
npm install
cp .env.example .env        # completa tokens, proxy, etc.
npm run db:migrate          # crea el esquema
npm run db:check            # siembra búsquedas + perfil v1 y muestra el estado
npm run dev                 # arranca scheduler + bot
```

### Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Arranca todo (scheduler + bot) con recarga en caliente |
| `npm start` | Arranque de producción |
| `npm run typecheck` | Chequeo de tipos (`tsc --noEmit`) |
| `npm test` | Tests (vitest) |
| `npm run db:generate` | Genera migraciones desde el esquema Drizzle |
| `npm run db:migrate` | Aplica migraciones |
| `npm run db:check` | Siembra (idempotente) y muestra el estado de la BD |
| `npm run llm:check` | Verifica la conexión con el LLM (prueba tu API key gratis) |
| `npm run scrape:once -- <searchId?>` | Ejecuta UNA búsqueda (para el spike de Fase 0) |

## Configuración

Variables en `.env` (ver `.env.example`). Las búsquedas semilla están en
[`src/config/searches.ts`](src/config/searches.ts) — **ajústalas a tu mercado** antes
del primer arranque. El perfil de preferencias inicial está en
[`src/config/profile.ts`](src/config/profile.ts).

### LLM (scoring / feedback)

El scoring por LLM es **agnóstico al proveedor** vía endpoint compatible con OpenAI.
Para desarrollo consigue una API key gratis en
[Google AI Studio](https://aistudio.google.com) (Gemini) o [Groq](https://console.groq.com),
ponla en `LLM_API_KEY` y verifica con `npm run llm:check`. Para producción cambia
`LLM_BASE_URL` y `LLM_*_MODEL` a Claude (requiere créditos en console.anthropic.com).
Sin key configurada, el sistema usa el scorer heurístico por margen como fallback.

## Estructura

```
src/
  config/      env + búsquedas + perfil semilla
  db/          esquema Drizzle, cliente libSQL, migraciones, seed
  scraper/     navegador (patchright), lógica de Marketplace, detección de checkpoint
  pipeline/    parser GraphQL, dedup, filtros duros, orquestador (run)
  scoring/     comparables (flywheel de precios) + scorer por margen
  llm/         cliente LLM agnóstico (compatible con OpenAI: Gemini/Groq/Claude)
  notify/      bot de Telegram + formato de alertas
  scheduler/   tick por minuto con jitter, ventana diurna y presupuesto de páginas
test/          tests de lógica pura + fixtures GraphQL
```

## Estado (Fase 1 — MVP)

Listo: esquema, pipeline puro (parser/dedup/filtros/comparables), orquestador,
scheduler, bot y alertas. **Pendiente para correr de verdad:** cuenta de FB con
warm-up + proxy residencial (Fase 0). La **capa LLM agnóstica** ya está lista
(`src/llm` + `npm run llm:check`); cablear el scoring con LLM y el ciclo de feedback
conversacional es Fase 2.

Ver el plan completo para el detalle de fases y la estrategia anti-ban.
