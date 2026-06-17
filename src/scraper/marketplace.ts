import type { BrowserContext, Page, Response } from "patchright";
import type { Search } from "../db/schema";
import type { NormalizedListing } from "../types";
import { parseGraphQLPayload } from "../pipeline/parse";
import { detectCheckpoint } from "./checkpoint";
import { dedupInBatch } from "../pipeline/dedup";
import { randomBetween, sleep } from "../util/timing";
import { child } from "../logger";

const log = child("marketplace");

export interface ScrapeResult {
  listings: NormalizedListing[];
  pagesLoaded: number;
  blocked: boolean;
}

/** Construye la URL de búsqueda de Marketplace para una ciudad + filtros. */
export function buildSearchUrl(search: Search): string {
  const params = new URLSearchParams({ query: search.query });
  if (search.minPrice != null) params.set("minPrice", String(Math.round(search.minPrice)));
  if (search.maxPrice != null) params.set("maxPrice", String(Math.round(search.maxPrice)));
  if (search.radiusKm) params.set("radius", String(search.radiusKm));
  return `https://www.facebook.com/marketplace/${encodeURIComponent(
    search.city,
  )}/search?${params.toString()}`;
}

/** Cierra el modal de login de Marketplace (es descartable, no un muro real). */
async function dismissLoginModal(page: Page): Promise<void> {
  const close = page
    .locator('div[role="dialog"] div[aria-label="Close"], div[role="dialog"] div[aria-label="Cerrar"]')
    .first();
  try {
    await close.click({ timeout: 4000 });
    log.debug("Modal de login cerrado");
  } catch {
    /* el modal no apareció: seguimos */
  }
}

/** Scroll con ritmo humano para disparar la carga incremental (más respuestas GraphQL). */
async function humanScroll(page: Page, rounds: number): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    await page.mouse.wheel(0, randomBetween(600, 1300));
    await sleep(randomBetween(1500, 3500));
  }
}

/**
 * Scrapea una búsqueda: navega, cierra el modal, intercepta las respuestas
 * GraphQL (más estables que el DOM), hace scroll y normaliza los listings.
 *
 * Requiere una sesión válida y un proxy configurado para funcionar de verdad
 * (Fase 0). La estructura ya está completa; los fixtures de tests cubren el parser.
 */
export async function scrapeSearch(
  context: BrowserContext,
  search: Search,
  opts: { scrollRounds?: number } = {},
): Promise<ScrapeResult> {
  const scrollRounds = opts.scrollRounds ?? 4;
  const page = await context.newPage();
  const collected: NormalizedListing[] = [];

  const onResponse = (res: Response): void => {
    if (!res.url().includes("/api/graphql/")) return;
    void res
      .json()
      .then((json) => collected.push(...parseGraphQLPayload(json)))
      .catch(() => {
        /* respuesta no-JSON o irrelevante */
      });
  };
  page.on("response", onResponse);

  try {
    await page.goto(buildSearchUrl(search), { waitUntil: "domcontentloaded", timeout: 60_000 });
    await dismissLoginModal(page);

    if (await detectCheckpoint(page)) {
      log.warn({ searchId: search.id }, "Checkpoint detectado; abortando búsqueda");
      return { listings: [], pagesLoaded: 1, blocked: true };
    }

    await humanScroll(page, scrollRounds);
  } finally {
    page.off("response", onResponse);
    await page.close();
  }

  const listings = dedupInBatch(collected);
  log.info({ searchId: search.id, found: listings.length }, "Búsqueda completada");
  return { listings, pagesLoaded: scrollRounds + 1, blocked: false };
}
