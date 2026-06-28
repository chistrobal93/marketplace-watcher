/**
 * Tipos compartidos del dominio. Los tipos de fila de la BD viven en `db/schema.ts`;
 * aquí están las formas intermedias que fluyen por el pipeline antes de persistir.
 */

/** Vendedor extraído de un listing (datos públicos mínimos). */
export interface NormalizedSeller {
  fbId: string;
  name: string | null;
  url: string | null;
}

/** Oferta ya normalizada desde el JSON crudo de GraphQL, lista para el pipeline. */
export interface NormalizedListing {
  fbId: string;
  title: string;
  /** Descripción del aviso (puede venir vacía o recortada por FB). */
  description: string | null;
  price: number | null;
  currency: string;
  city: string | null;
  url: string;
  category: string | null;
  imageUrl: string | null;
  seller: NormalizedSeller | null;
  /** Nodo GraphQL original, para depurar y para re-parsear si cambia el formato. */
  raw: unknown;
}

/** Resultado de aplicar los filtros duros a un listing. */
export interface FilterDecision {
  passed: boolean;
  /** Nombre del filtro que lo rechazó (null si pasó). */
  rejectedBy: string | null;
  /** Explicación legible del rechazo. */
  reason: string | null;
}

/** Comparables de mercado calculados desde la propia BD para una categoría/búsqueda. */
export interface Comparables {
  count: number;
  median: number | null;
  p25: number | null;
  p75: number | null;
}

/** Salida del scorer LLM para una oferta. */
export interface ScoreResult {
  /** 0-100. */
  score: number;
  /** Margen estimado como fracción (0.25 = 25%); null si no hay datos suficientes. */
  estimatedMargin: number | null;
  reasons: string[];
}
