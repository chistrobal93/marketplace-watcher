import { count } from "drizzle-orm";
import type { DB } from "./index";
import { db as defaultDb } from "./index";
import { alertCriteria, preferenceProfiles, searches } from "./schema";
import { seedSearches } from "../config/searches";
import { seedProfileMarkdown } from "../config/profile";
import { ALERT_CRITERIA_ID } from "../scoring/criteria";
import { logger } from "../logger";

/**
 * Inserta datos semilla solo si las tablas están vacías. Idempotente: seguro de
 * llamar en cada arranque. Las búsquedas luego se gestionan desde el bot.
 */
export async function seed(database: DB = defaultDb): Promise<void> {
  const searchRows = await database.select({ value: count() }).from(searches);
  if ((searchRows[0]?.value ?? 0) === 0) {
    await database.insert(searches).values(seedSearches);
    logger.info({ n: seedSearches.length }, "Búsquedas semilla insertadas");
  }

  const profileRows = await database.select({ value: count() }).from(preferenceProfiles);
  if ((profileRows[0]?.value ?? 0) === 0) {
    await database.insert(preferenceProfiles).values({ markdown: seedProfileMarkdown });
    logger.info("Perfil de preferencias v1 insertado");
  }

  // Fila única de criterios de alerta; los defaults numéricos viven en el esquema.
  const criteriaRows = await database.select({ value: count() }).from(alertCriteria);
  if ((criteriaRows[0]?.value ?? 0) === 0) {
    await database.insert(alertCriteria).values({ id: ALERT_CRITERIA_ID });
    logger.info("Criterios de alerta por defecto insertados");
  }
}
