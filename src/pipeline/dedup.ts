import type { NormalizedListing } from "../types";

/** Elimina duplicados dentro de un mismo lote, por `fbId` (gana la primera aparición). */
export function dedupInBatch(listings: NormalizedListing[]): NormalizedListing[] {
  const seen = new Set<string>();
  const out: NormalizedListing[] = [];
  for (const l of listings) {
    if (seen.has(l.fbId)) continue;
    seen.add(l.fbId);
    out.push(l);
  }
  return out;
}

/**
 * Separa los listings nuevos de los ya conocidos, dado el conjunto de IDs que ya
 * existen en la BD. Mantener esto puro (recibe el Set) hace el pipeline testeable
 * sin tocar la base de datos.
 */
export function partitionByKnown(
  listings: NormalizedListing[],
  knownIds: ReadonlySet<string>,
): { fresh: NormalizedListing[]; known: NormalizedListing[] } {
  const fresh: NormalizedListing[] = [];
  const known: NormalizedListing[] = [];
  for (const l of listings) {
    (knownIds.has(l.fbId) ? known : fresh).push(l);
  }
  return { fresh, known };
}
