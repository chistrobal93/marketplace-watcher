import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql/node";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import * as schema from "./schema";
import { env } from "../config/env";

/**
 * Crea una conexión SQLite (libSQL — binarios precompilados, sin compilación
 * nativa) + Drizzle. libSQL es SQLite-compatible y usa WAL para archivos locales.
 * Usar `":memory:"` en tests. En producción se usa el singleton `db` de abajo.
 */
export function createDb(path: string = env.DATABASE_PATH) {
  const url = path === ":memory:" ? ":memory:" : `file:${path}`;
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const client = createClient({ url });
  const db = drizzle({ client, schema });
  return { db, client };
}

const instance = createDb();
export const db = instance.db;
export const client = instance.client;
export { schema };

export type DB = typeof db;
