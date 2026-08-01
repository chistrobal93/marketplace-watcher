import { count } from "drizzle-orm";
import { db, client } from "../db/index";
import { listings, preferenceProfiles, scrapeRuns, searches, sellers } from "../db/schema";
import { seed } from "../db/seed";
import { loadAlertCriteria } from "../scoring/criteria";
import { logger } from "../logger";

/**
 * Muestra un resumen del estado de la base de datos. Útil para verificar el
 * arranque y para operar. Uso: `npm run db:check`.
 */
async function main(): Promise<void> {
  await seed(db);

  const tables = { searches, listings, sellers, scrapeRuns, preferenceProfiles };
  const counts: Record<string, number> = {};
  for (const [name, table] of Object.entries(tables)) {
    const rows = await db.select({ value: count() }).from(table);
    counts[name] = rows[0]?.value ?? 0;
  }

  const activeSearches = await db.select().from(searches);
  logger.info({ counts }, "Estado de la base de datos");
  for (const s of activeSearches) {
    logger.info(`  • [${s.id}] ${s.label} — "${s.query}" (cada ${s.everyMinutes} min, ${s.active ? "activa" : "pausada"})`);
  }

  const criteria = await loadAlertCriteria(db);
  logger.info(
    {
      minScoreToAlert: criteria.minScoreToAlert,
      maxAlertsPerRun: criteria.maxAlertsPerRun,
      defaultTargetMargin: criteria.defaultTargetMargin,
      targetMarginByCategory: criteria.targetMarginByCategory,
      blockSellerAfterDowns: criteria.blockSellerAfterDowns,
    },
    "Criterios de alerta",
  );

  client.close();
}

main().catch((err) => {
  logger.error({ err }, "db-check falló");
  process.exit(1);
});
