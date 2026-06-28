import type { FilterDecision, NormalizedListing } from "../types";

/**
 * Configuración de los filtros duros (Capa 1). Baratos y deterministas: descartan
 * la mayoría de los candidatos sin gastar una llamada al LLM. El umbral de margen
 * NO va aquí porque depende de comparables de la BD (ver `scoring/comparables.ts`).
 */
export interface HardFilterConfig {
  minPrice?: number | null;
  maxPrice?: number | null;
  /** Palabras que, si aparecen en el título, descartan el listing. */
  excludeKeywords?: string[];
  /** IDs de vendedores bloqueados por feedback previo. */
  blockedSellerIds?: ReadonlySet<string>;
  /**
   * Descarta avisos cuyo título o descripción sugiera que ya se vendió.
   * Activado por defecto (solo se omite con `false` explícito).
   */
  detectSold?: boolean;
}

/**
 * Señales de "ya vendido" en título/descripción. Evitamos falsos positivos:
 * NO incluimos "se vende" (= en venta, activo) ni "vende" suelto, y acotamos
 * "sold" con límites de palabra para no pegar con "soldado"/"soldadura".
 */
const SOLD_PATTERNS: readonly RegExp[] = [
  /\bvendid[oa]s?\b/i, // vendido / vendida / vendidos / vendidas
  /se\s+vendi[oó]/i, // "se vendió" / "se vendio"
  /\bsold(?:\s+out)?\b/i, // sold / sold out
  /\breservad[oa]s?\b/i, // reservado / reservada (no disponible para flipping)
];

const pass: FilterDecision = { passed: true, rejectedBy: null, reason: null };

function reject(by: string, reason: string): FilterDecision {
  return { passed: false, rejectedBy: by, reason };
}

/**
 * Aplica los filtros duros a un listing. Un listing sin precio NO se rechaza por
 * los filtros de precio (no se puede evaluar) — se deja pasar para que el scorer
 * o el usuario decidan.
 */
export function applyHardFilters(
  listing: NormalizedListing,
  cfg: HardFilterConfig,
): FilterDecision {
  if (listing.price != null) {
    if (cfg.minPrice != null && listing.price < cfg.minPrice) {
      return reject("min_price", `precio ${listing.price} < mínimo ${cfg.minPrice}`);
    }
    if (cfg.maxPrice != null && listing.price > cfg.maxPrice) {
      return reject("max_price", `precio ${listing.price} > máximo ${cfg.maxPrice}`);
    }
  }

  if (cfg.excludeKeywords && cfg.excludeKeywords.length > 0) {
    const haystack = listing.title.toLowerCase();
    const hit = cfg.excludeKeywords.find((k) => haystack.includes(k.toLowerCase()));
    if (hit) return reject("exclude_keyword", `el título contiene "${hit}"`);
  }

  if (cfg.detectSold !== false) {
    const haystack = `${listing.title}\n${listing.description ?? ""}`;
    for (const re of SOLD_PATTERNS) {
      const m = haystack.match(re);
      if (m) return reject("sold", `parece vendido (coincide "${m[0].trim()}")`);
    }
  }

  if (cfg.blockedSellerIds && listing.seller && cfg.blockedSellerIds.has(listing.seller.fbId)) {
    return reject("blocked_seller", `vendedor ${listing.seller.fbId} bloqueado`);
  }

  return pass;
}

/** Conveniencia: filtra un lote devolviendo solo los que pasan. */
export function keepPassing(
  listings: NormalizedListing[],
  cfg: HardFilterConfig,
): NormalizedListing[] {
  return listings.filter((l) => applyHardFilters(l, cfg).passed);
}
