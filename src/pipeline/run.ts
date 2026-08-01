import { eq, inArray } from "drizzle-orm";
import type { Bot } from "grammy";
import type { BrowserContext } from "patchright";
import type { DB } from "../db/index";
import {
  alerts as alertsT,
  listings as listingsT,
  scores as scoresT,
  scrapeRuns,
  searches as searchesT,
  sellers as sellersT,
} from "../db/schema";
import type { HardFilterConfig } from "./filters";
import type { NormalizedListing } from "../types";
import { scrapeSearch } from "../scraper/marketplace";
import { applyHardFilters } from "./filters";
import { partitionByKnown } from "./dedup";
import { comparablesForCategory } from "../scoring/comparables";
import { scoreByMargin } from "../scoring/scorer";
import {
  blockedSellersFromFeedback,
  loadAlertCriteria,
  targetMarginFor,
} from "../scoring/criteria";
import { notifyOps, sendAlert } from "../notify/alerts";
import { child } from "../logger";

const log = child("run");

export interface RunDeps {
  db: DB;
  context: BrowserContext;
  bot: Bot | null;
}

/**
 * Orquesta una ejecución de búsqueda de extremo a extremo: scrapea, detecta
 * listings nuevos, los persiste, aplica filtros duros, puntúa por margen y envía
 * alertas. Devuelve cuántas páginas consumió (para el presupuesto del scheduler).
 */
export async function runSearch(deps: RunDeps, searchId: number): Promise<number> {
  const { db, context, bot } = deps;

  const [search] = await db.select().from(searchesT).where(eq(searchesT.id, searchId));
  if (!search) {
    log.warn({ searchId }, "Búsqueda no encontrada");
    return 0;
  }

  const [run] = await db.insert(scrapeRuns).values({ searchId }).returning({ id: scrapeRuns.id });
  if (!run) throw new Error("No se pudo crear el registro de scrape_run");

  const result = await scrapeSearch(context, search);

  if (result.blocked) {
    await db
      .update(scrapeRuns)
      .set({ status: "blocked", finishedAt: new Date(), pagesLoaded: result.pagesLoaded })
      .where(eq(scrapeRuns.id, run.id));
    if (bot) await notifyOps(bot, "⛔ Checkpoint detectado. Regenera la sesión de Facebook.");
    return result.pagesLoaded;
  }

  const all = result.listings;
  const ids = all.map((l) => l.fbId);
  const existing =
    ids.length > 0
      ? await db.select({ fbId: listingsT.fbId }).from(listingsT).where(inArray(listingsT.fbId, ids))
      : [];
  const known = new Set(existing.map((r) => r.fbId));
  const { fresh } = partitionByKnown(all, known);

  await persistFresh(db, fresh, search.id);
  if (known.size > 0) {
    await db.update(listingsT).set({ lastSeen: new Date() }).where(inArray(listingsT.fbId, [...known]));
  }

  // Filtros duros (Capa 1) → score por margen → alertas (las mejores primero).
  const criteria = await loadAlertCriteria(db);
  const cfg: HardFilterConfig = {
    minPrice: search.minPrice,
    maxPrice: search.maxPrice,
    excludeKeywords: search.excludeKeywords ?? undefined,
    blockedSellerIds: await blockedSellersFromFeedback(db, criteria.blockSellerAfterDowns),
  };
  const comps = await comparablesForCategory(db, search.category);
  const targetMargin = targetMarginFor(criteria, search.category);
  const scored = fresh
    .filter((l) => applyHardFilters(l, cfg).passed)
    .map((l) => ({ listing: l, score: scoreByMargin(l, comps, targetMargin) }))
    // Sin margen (sin comparables) no se puede evaluar: se deja pasar, igual que
    // en los filtros duros, para que decida el usuario (clave en el arranque frío).
    .filter(({ score }) => score.estimatedMargin == null || score.score >= criteria.minScoreToAlert)
    .sort((a, b) => b.score.score - a.score.score)
    .slice(0, criteria.maxAlertsPerRun);

  let alertCount = 0;
  for (const { listing, score } of scored) {
    await db.insert(scoresT).values({
      listingFbId: listing.fbId,
      score: score.score,
      estimatedMargin: score.estimatedMargin,
      reasons: score.reasons,
      model: "heuristic-margin",
    });

    if (!bot) continue;
    try {
      // Solo adjuntamos el bloque de score cuando hay margen real (hay comparables).
      const msgId = await sendAlert(bot, listing, score.estimatedMargin != null ? score : undefined);
      await db.insert(alertsT).values({ listingFbId: listing.fbId, telegramMessageId: msgId, status: "sent" });
      alertCount++;
    } catch (err) {
      log.error({ err, fbId: listing.fbId }, "Fallo al enviar alerta");
      await db.insert(alertsT).values({ listingFbId: listing.fbId, status: "failed" });
    }
  }

  await db
    .update(scrapeRuns)
    .set({
      status: "ok",
      finishedAt: new Date(),
      pagesLoaded: result.pagesLoaded,
      newListings: fresh.length,
    })
    .where(eq(scrapeRuns.id, run.id));

  log.info({ searchId, total: all.length, fresh: fresh.length, alerts: alertCount }, "Run completado");
  return result.pagesLoaded;
}

/** Inserta vendedores y listings nuevos del lote (idempotente por PK). */
async function persistFresh(db: DB, fresh: NormalizedListing[], searchId: number): Promise<void> {
  const sellerMap = new Map<string, NonNullable<NormalizedListing["seller"]>>();
  for (const l of fresh) if (l.seller) sellerMap.set(l.seller.fbId, l.seller);

  for (const s of sellerMap.values()) {
    await db
      .insert(sellersT)
      .values({ fbId: s.fbId, name: s.name, url: s.url })
      .onConflictDoUpdate({ target: sellersT.fbId, set: { lastSeen: new Date(), name: s.name } });
  }

  for (const l of fresh) {
    await db
      .insert(listingsT)
      .values({
        fbId: l.fbId,
        title: l.title,
        price: l.price,
        currency: l.currency,
        city: l.city,
        url: l.url,
        category: l.category,
        sellerId: l.seller?.fbId ?? null,
        imageUrl: l.imageUrl,
        searchId,
        rawJson: l.raw,
      })
      .onConflictDoNothing();
  }
}
