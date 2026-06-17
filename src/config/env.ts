import "dotenv/config";
import { z } from "zod";

/**
 * Endpoint LLM por defecto: capa compatible con OpenAI de Gemini (free tier,
 * ideal para desarrollo). Se cambia por Groq/Claude/etc. solo con variables.
 */
const DEFAULT_LLM_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/";

/**
 * Validación de variables de entorno. Falla rápido al arrancar si algo crítico
 * está mal escrito, en lugar de explotar a mitad de un ciclo de scraping.
 */
const schema = z.object({
  // LLM (scoring + feedback). Agnóstico al proveedor: cualquier endpoint
  // compatible con OpenAI. Cambiar de modelo = cambiar estas variables.
  LLM_API_KEY: z.string().optional(),
  LLM_BASE_URL: z
    .string()
    .default(DEFAULT_LLM_BASE_URL)
    .transform((v) => v.trim() || DEFAULT_LLM_BASE_URL),
  LLM_SCORING_MODEL: z.string().default("gemini-3.1-flash-lite"),
  LLM_FEEDBACK_MODEL: z.string().default("gemini-3.1-flash-lite"),

  // Telegram
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_CHAT_ID: z.coerce.number().optional(),

  // Proxy
  PROXY_URL: z.string().optional(),

  // Almacenamiento
  DATABASE_PATH: z.string().default("./data/marketplace.sqlite"),
  BROWSER_USER_DATA_DIR: z.string().default("./data/user-data-dir"),

  // Operación
  TZ: z.string().default("America/Santiago"),
  ACTIVE_HOURS_START: z.coerce.number().min(0).max(23).default(8),
  ACTIVE_HOURS_END: z.coerce.number().min(1).max(24).default(22),
  DAILY_PAGE_BUDGET: z.coerce.number().int().positive().default(180),
  LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error"]).default("info"),
  // z.coerce.boolean trata cualquier string no vacío como true; parseamos a mano.
  HEADLESS: z
    .string()
    .default("true")
    .transform((v) => v !== "false"),
  // Ruta a un ejecutable de navegador alternativo (p. ej. Brave). Vacío = usa el
  // Chromium incluido con patchright.
  BROWSER_EXECUTABLE_PATH: z.string().optional(),
});

export const env = schema.parse(process.env);
export type Env = z.infer<typeof schema>;
