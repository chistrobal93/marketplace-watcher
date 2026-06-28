import { migrate } from "drizzle-orm/libsql/migrator";
import { eq } from "drizzle-orm";
import { db, client } from "../db/index";
import { seed } from "../db/seed";
import { searches as searchesT } from "../db/schema";
import { launchContext, ensureLoggedIn } from "../scraper/browser";
import { runSearch } from "../pipeline/run";
import { logger } from "../logger";

/**
 * Ejecuta UNA búsqueda y termina. Útil para el spike de Fase 0 y para depurar el
 * parser sin esperar al scheduler. Uso: `npm run scrape:once -- <searchId?>`.
 */
async function main(): Promise<void> {
  await migrate(db, { migrationsFolder: "./drizzle" });
  await seed(db);

  const idArg = Number(process.argv[2]);
  const [search] = Number.isFinite(idArg)
    ? await db.select().from(searchesT).where(eq(searchesT.id, idArg))
    : await db.select().from(searchesT).limit(1);

  if (!search) {
    logger.error("No hay búsquedas configuradas");
    process.exit(1);
  }

  logger.info({ searchId: search.id, label: search.label }, "Ejecutando búsqueda única");
  const context = await launchContext();
  try {
    await ensureLoggedIn(context);
    await runSearch({ db, context, bot: null }, search.id);
  } finally {
    await context.close().catch(() => undefined);
    client.close();
  }
}

main().catch((err) => {
  logger.error({ err }, "scrape-once falló");
  process.exit(1);
});
