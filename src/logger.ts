import pino from "pino";
import { env } from "./config/env";

const isProd = process.env.NODE_ENV === "production";

export const logger = pino({
  level: env.LOG_LEVEL,
  // En desarrollo: salida bonita y legible. En producción: JSON (lo ingiere Docker).
  transport: isProd ? undefined : { target: "pino-pretty", options: { translateTime: "SYS:HH:MM:ss" } },
});

/** Crea un logger hijo con contexto (p. ej. `child("scraper", { searchId })`). */
export function child(module: string, bindings: Record<string, unknown> = {}) {
  return logger.child({ module, ...bindings });
}
