import { migrate } from "drizzle-orm/libsql/migrator";
import { db, client } from "./index";
import { logger } from "../logger";

/**
 * Aplica las migraciones generadas por `npm run db:generate` (carpeta ./drizzle).
 * Idempotente: Drizzle salta las ya aplicadas.
 */
await migrate(db, { migrationsFolder: "./drizzle" });
logger.info("Migraciones aplicadas correctamente");
client.close();
