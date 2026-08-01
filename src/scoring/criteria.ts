import { count, eq, gte } from "drizzle-orm";
import { z } from "zod";
import type { DB } from "../db/index";
import { alertCriteria, feedback, listings, type AlertCriteria } from "../db/schema";
import { child } from "../logger";

const log = child("criteria");

/** La tabla `alert_criteria` es de fila única; este es su id fijo. */
export const ALERT_CRITERIA_ID = 1;

/**
 * Cambios permitidos sobre los criterios de alerta. Este esquema es el contrato
 * de escritura de la Fase 2: el LLM (o un comando del bot) propone un parche,
 * zod lo valida y recién entonces se persiste. Los rangos evitan que un valor
 * disparatado silencie todas las alertas o inunde el chat.
 */
export const alertCriteriaPatchSchema = z
  .object({
    minScoreToAlert: z.number().int().min(0).max(100),
    maxAlertsPerRun: z.number().int().min(1).max(50),
    defaultTargetMargin: z.number().min(0.01).max(0.9),
    targetMarginByCategory: z.record(z.string().min(1), z.number().min(0.01).max(0.9)),
    blockSellerAfterDowns: z.number().int().min(1).max(20),
  })
  .partial()
  .refine((p) => Object.keys(p).length > 0, { message: "El parche no puede estar vacío" });

export type AlertCriteriaPatch = z.infer<typeof alertCriteriaPatchSchema>;

/**
 * Carga la fila única de criterios; si no existe (BD anterior a esta tabla) la
 * crea con los defaults del esquema, así ningún llamador necesita ocuparse del
 * caso vacío.
 */
export async function loadAlertCriteria(db: DB): Promise<AlertCriteria> {
  const [existing] = await db
    .select()
    .from(alertCriteria)
    .where(eq(alertCriteria.id, ALERT_CRITERIA_ID));
  if (existing) return existing;

  const [created] = await db
    .insert(alertCriteria)
    .values({ id: ALERT_CRITERIA_ID })
    .onConflictDoNothing()
    .returning();
  if (created) {
    log.info("Criterios de alerta creados con valores por defecto");
    return created;
  }
  // Carrera improbable: otro proceso la insertó entre el select y el insert.
  const [row] = await db.select().from(alertCriteria).where(eq(alertCriteria.id, ALERT_CRITERIA_ID));
  if (!row) throw new Error("No se pudo crear la fila de alert_criteria");
  return row;
}

/** Aplica un parche validado a los criterios y devuelve la fila resultante. */
export async function updateAlertCriteria(db: DB, patch: AlertCriteriaPatch): Promise<AlertCriteria> {
  const valid = alertCriteriaPatchSchema.parse(patch);
  await loadAlertCriteria(db); // garantiza que la fila exista antes del update
  const [updated] = await db
    .update(alertCriteria)
    .set({ ...valid, updatedAt: new Date() })
    .where(eq(alertCriteria.id, ALERT_CRITERIA_ID))
    .returning();
  if (!updated) throw new Error("No se pudo actualizar alert_criteria");
  log.info({ patch: valid }, "Criterios de alerta actualizados");
  return updated;
}

/** Margen objetivo vigente para una categoría (override o default global). */
export function targetMarginFor(criteria: AlertCriteria, category: string | null): number {
  if (category) {
    const override = criteria.targetMarginByCategory[category];
    if (override != null) return override;
  }
  return criteria.defaultTargetMargin;
}

/**
 * Vendedores a bloquear en los filtros duros, derivados del feedback: un
 * vendedor con `minDowns` o más veredictos "down" no merece más alertas. No hay
 * tabla propia — el feedback ya es la fuente de verdad.
 */
export async function blockedSellersFromFeedback(db: DB, minDowns: number): Promise<Set<string>> {
  const rows = await db
    .select({ sellerId: listings.sellerId })
    .from(feedback)
    .innerJoin(listings, eq(feedback.listingFbId, listings.fbId))
    .where(eq(feedback.verdict, "down"))
    .groupBy(listings.sellerId)
    .having(gte(count(), minDowns));
  return new Set(rows.map((r) => r.sellerId).filter((id): id is string => id != null));
}
