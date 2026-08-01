import { customType, integer, real, sqliteTable, text, index } from "drizzle-orm/sqlite-core";

/**
 * Esquema de la base de datos (SQLite + Drizzle).
 *
 * Convenciones:
 * - Los IDs de Facebook se guardan como `text` (son enteros de 64 bits que
 *   perderían precisión como number de JS).
 * - Los timestamps se guardan como TEXT ISO-8601 (ver `timestamp` abajo): en el
 *   código son `Date`, pero en disco quedan legibles y compatibles con las
 *   funciones date()/datetime() de SQLite.
 * - Las columnas JSON usan `text({ mode: "json" })`.
 */

/**
 * Timestamp persistido como TEXT ISO-8601 (p. ej. "2026-06-27T21:42:00.000Z").
 * SQLite no tiene tipo fecha nativo; ISO-8601 ordena lexicográficamente igual que
 * cronológicamente y es legible al inspeccionar la BD. En el código sigue siendo `Date`.
 */
const timestamp = customType<{ data: Date; driverData: string }>({
  dataType() {
    return "text";
  },
  toDriver(value) {
    return value.toISOString();
  },
  fromDriver(value) {
    return new Date(value);
  },
});

const now = () => new Date();

/** Búsquedas configurables que el scheduler ejecuta periódicamente. */
export const searches = sqliteTable("searches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  label: text("label").notNull(),
  query: text("query").notNull(),
  /** "resale" = reventa/flipping (scoring por margen) · "personal" = uso propio. */
  type: text("type", { enum: ["resale", "personal"] }).notNull().default("resale"),
  minPrice: real("min_price"),
  maxPrice: real("max_price"),
  /** Ciudad base de Marketplace (slug o nombre que usa la URL). */
  city: text("city").notNull(),
  radiusKm: integer("radius_km").notNull().default(60),
  /** Categoría opcional para acotar la búsqueda y agrupar comparables. */
  category: text("category"),
  /** Palabras que descartan un listing si aparecen en el título (filtro duro). */
  excludeKeywords: text("exclude_keywords", { mode: "json" }).$type<string[]>(),
  /** Frecuencia objetivo en minutos (el scheduler aplica jitter). */
  everyMinutes: integer("every_minutes").notNull().default(120),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: timestamp("created_at").notNull().$defaultFn(now),
});

/** Vendedores observados (datos públicos mínimos). */
export const sellers = sqliteTable("sellers", {
  fbId: text("fb_id").primaryKey(),
  name: text("name"),
  url: text("url"),
  firstSeen: timestamp("first_seen").notNull().$defaultFn(now),
  lastSeen: timestamp("last_seen").notNull().$defaultFn(now),
});

/** Ofertas encontradas. `rawJson` conserva el nodo GraphQL original. */
export const listings = sqliteTable(
  "listings",
  {
    fbId: text("fb_id").primaryKey(),
    title: text("title").notNull(),
    price: real("price"),
    currency: text("currency").notNull().default("CLP"),
    city: text("city"),
    url: text("url").notNull(),
    category: text("category"),
    sellerId: text("seller_id").references(() => sellers.fbId),
    imageUrl: text("image_url"),
    /** Búsqueda que lo encontró por primera vez (para agrupar comparables). */
    searchId: integer("search_id").references(() => searches.id),
    rawJson: text("raw_json", { mode: "json" }),
    firstSeen: timestamp("first_seen").notNull().$defaultFn(now),
    lastSeen: timestamp("last_seen").notNull().$defaultFn(now),
  },
  (t) => [
    index("idx_listings_seller").on(t.sellerId),
    index("idx_listings_category").on(t.category),
    index("idx_listings_search").on(t.searchId),
  ],
);

/** Otros productos del mismo vendedor (insumo del detector de lotes). */
export const sellerListings = sqliteTable(
  "seller_listings",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sellerId: text("seller_id").notNull().references(() => sellers.fbId),
    listingFbId: text("listing_fb_id").notNull(),
    title: text("title"),
    price: real("price"),
    url: text("url"),
    seenAt: timestamp("seen_at").notNull().$defaultFn(now),
  },
  (t) => [index("idx_seller_listings_seller").on(t.sellerId)],
);

/** Puntajes asignados por el LLM a cada oferta que pasó los filtros duros. */
export const scores = sqliteTable(
  "scores",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    listingFbId: text("listing_fb_id").notNull().references(() => listings.fbId),
    /** 0-100. */
    score: integer("score").notNull(),
    /** Margen estimado como fracción (0.25 = 25%). null = sin datos suficientes. */
    estimatedMargin: real("estimated_margin"),
    reasons: text("reasons", { mode: "json" }).$type<string[]>(),
    profileVersion: integer("profile_version"),
    model: text("model"),
    createdAt: timestamp("created_at").notNull().$defaultFn(now),
  },
  (t) => [index("idx_scores_listing").on(t.listingFbId)],
);

/** Alertas enviadas por Telegram. */
export const alerts = sqliteTable(
  "alerts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    listingFbId: text("listing_fb_id").notNull().references(() => listings.fbId),
    telegramMessageId: integer("telegram_message_id"),
    status: text("status", { enum: ["sent", "failed"] }).notNull().default("sent"),
    sentAt: timestamp("sent_at").notNull().$defaultFn(now),
  },
  (t) => [index("idx_alerts_listing").on(t.listingFbId)],
);

/** Feedback del usuario sobre una oferta sugerida (cierra el ciclo de aprendizaje). */
export const feedback = sqliteTable(
  "feedback",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    listingFbId: text("listing_fb_id").notNull().references(() => listings.fbId),
    verdict: text("verdict", { enum: ["up", "down", "bought"] }).notNull(),
    /** Texto libre opcional con la explicación del usuario. */
    text: text("text"),
    /** Resumen de la lección que el LLM extrajo y aplicó. */
    lessonApplied: text("lesson_applied"),
    profileVersionBefore: integer("profile_version_before"),
    profileVersionAfter: integer("profile_version_after"),
    createdAt: timestamp("created_at").notNull().$defaultFn(now),
  },
  (t) => [index("idx_feedback_listing").on(t.listingFbId)],
);

/**
 * Criterios de alerta deterministas (fila única, id = 1). La contraparte
 * estructurada del perfil semántico (`preference_profiles`): números que lee el
 * código (scorer heurístico y umbral de alerta), no prosa que lee el LLM. En
 * Fase 2 el LLM los edita vía tool calls validadas con zod (ver `scoring/criteria.ts`).
 */
export const alertCriteria = sqliteTable("alert_criteria", {
  id: integer("id").primaryKey(),
  /** Score mínimo (0-100) para alertar. Con el mapeo del scorer, 50 = "alcanza el margen objetivo". */
  minScoreToAlert: integer("min_score_to_alert").notNull().default(50),
  /** Tope de alertas por ejecución para no inundar el chat. */
  maxAlertsPerRun: integer("max_alerts_per_run").notNull().default(10),
  /** Margen objetivo como fracción (0.25 = 25%) para categorías sin override. */
  defaultTargetMargin: real("default_target_margin").notNull().default(0.25),
  /** Overrides de margen objetivo por categoría, p. ej. { pedals: 0.3 }. */
  targetMarginByCategory: text("target_margin_by_category", { mode: "json" })
    .$type<Record<string, number>>()
    .notNull()
    .$defaultFn(() => ({})),
  /** Nº de feedbacks "down" sobre un mismo vendedor para bloquearlo en los filtros duros. */
  blockSellerAfterDowns: integer("block_seller_after_downs").notNull().default(2),
  updatedAt: timestamp("updated_at").notNull().$defaultFn(now),
});

/** Historial versionado del perfil de preferencias en Markdown. */
export const preferenceProfiles = sqliteTable("preference_profiles", {
  version: integer("version").primaryKey({ autoIncrement: true }),
  markdown: text("markdown").notNull(),
  /** Diff legible respecto de la versión anterior. */
  diff: text("diff"),
  /** Feedback que originó esta versión (null para la versión semilla). */
  feedbackOriginId: integer("feedback_origin_id"),
  createdAt: timestamp("created_at").notNull().$defaultFn(now),
});

/** Métricas por ejecución del scraper (control de presupuesto y salud). */
export const scrapeRuns = sqliteTable(
  "scrape_runs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    searchId: integer("search_id").references(() => searches.id),
    startedAt: timestamp("started_at").notNull().$defaultFn(now),
    finishedAt: timestamp("finished_at"),
    pagesLoaded: integer("pages_loaded").notNull().default(0),
    newListings: integer("new_listings").notNull().default(0),
    errorCount: integer("error_count").notNull().default(0),
    /** Megabytes de proxy consumidos (estimado). */
    mbUsed: real("mb_used"),
    status: text("status", { enum: ["ok", "blocked", "error"] }).notNull().default("ok"),
    note: text("note"),
  },
  (t) => [index("idx_runs_search").on(t.searchId)],
);

// Tipos de fila inferidos, reutilizables en el resto del código.
export type Search = typeof searches.$inferSelect;
export type NewSearch = typeof searches.$inferInsert;
export type Listing = typeof listings.$inferSelect;
export type NewListing = typeof listings.$inferInsert;
export type Seller = typeof sellers.$inferSelect;
export type Score = typeof scores.$inferSelect;
export type Feedback = typeof feedback.$inferSelect;
export type AlertCriteria = typeof alertCriteria.$inferSelect;
export type PreferenceProfile = typeof preferenceProfiles.$inferSelect;
export type ScrapeRun = typeof scrapeRuns.$inferSelect;
