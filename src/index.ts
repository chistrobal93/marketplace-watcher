import { migrate } from "drizzle-orm/libsql/migrator";
import { eq } from "drizzle-orm";
import { db } from "./db/index";
import { seed } from "./db/seed";
import { searches as searchesT } from "./db/schema";
import { createBot } from "./notify/bot";
import { launchContext, ensureLoggedIn } from "./scraper/browser";
import { Scheduler } from "./scheduler/index";
import { runSearch } from "./pipeline/run";
import { logger } from "./logger";

async function main(): Promise<void> {
  // 1. Esquema + datos semilla (idempotente).
  await migrate(db, { migrationsFolder: "./drizzle" });
  await seed(db);

  // 2. Bot de Telegram (si hay token).
  const bot = createBot();
  if (bot) {
    void bot.start();
    logger.info("Bot de Telegram iniciado");
  }

  // 3. Navegador con sesión persistente + proxy.
  const context = await launchContext();
  await ensureLoggedIn(context);

  // 4. Scheduler: ejecuta búsquedas activas vencidas, de a una.
  const scheduler = new Scheduler(
    async () =>
      db
        .select({ id: searchesT.id, everyMinutes: searchesT.everyMinutes })
        .from(searchesT)
        .where(eq(searchesT.active, true)),
    (searchId) => runSearch({ db, context, bot }, searchId),
  );
  scheduler.start();

  // Apagado ordenado.
  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, "Apagando...");
    scheduler.stop();
    await context.close().catch(() => undefined);
    if (bot) await bot.stop().catch(() => undefined);
    process.exit(0);
  };
  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));

  logger.info("Marketplace Watcher en marcha");
}

main().catch((err) => {
  logger.error({ err }, "Fallo fatal en el arranque");
  process.exit(1);
});
