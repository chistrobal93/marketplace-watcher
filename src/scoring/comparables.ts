import { and, eq, isNotNull } from "drizzle-orm";
import type { DB } from "../db/index";
import { listings } from "../db/schema";
import type { Comparables } from "../types";

/** Mínimo de comparables para que una estimación de margen sea fiable. */
export const MIN_COMPARABLES = 5;

/** Cuantil por interpolación lineal sobre un arreglo YA ordenado ascendente. */
export function quantile(sorted: number[], q: number): number | null {
  if (sorted.length === 0) return null;
  if (sorted.length === 1) return sorted[0]!;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const lower = sorted[base]!;
  const upper = sorted[base + 1] ?? lower;
  return lower + (upper - lower) * rest;
}

/** Calcula los comparables (mediana, p25, p75) a partir de una lista de precios. */
export function computeComparables(prices: number[]): Comparables {
  const sorted = prices.filter((p) => Number.isFinite(p)).sort((a, b) => a - b);
  return {
    count: sorted.length,
    median: quantile(sorted, 0.5),
    p25: quantile(sorted, 0.25),
    p75: quantile(sorted, 0.75),
  };
}

/**
 * Estima el margen de reventa de un precio frente a los comparables.
 * Margen = (mediana − precio) / mediana. Devuelve null si no hay datos suficientes.
 */
export function estimateMargin(price: number | null, comps: Comparables): number | null {
  if (price == null || comps.median == null || comps.median <= 0) return null;
  if (comps.count < MIN_COMPARABLES) return null;
  return (comps.median - price) / comps.median;
}

/** Consulta la BD para obtener comparables de una categoría (el flywheel de precios). */
export async function comparablesForCategory(
  database: DB,
  category: string | null,
): Promise<Comparables> {
  const rows = await database
    .select({ price: listings.price })
    .from(listings)
    .where(
      category
        ? and(eq(listings.category, category), isNotNull(listings.price))
        : isNotNull(listings.price),
    );
  const prices = rows.map((r) => r.price).filter((p): p is number => p != null);
  return computeComparables(prices);
}
