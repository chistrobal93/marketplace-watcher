import type { NormalizedListing, NormalizedSeller } from "../types";

/**
 * Parser tolerante del JSON GraphQL interno de Facebook Marketplace.
 *
 * El formato exacto de FB es interno y cambia sin aviso, así que en vez de
 * acoplarnos a una ruta fija (`data.marketplace_search.feed_units.edges[…]`)
 * recorremos el payload de forma recursiva y recolectamos cualquier nodo que
 * "parezca" un listing. El nodo crudo se conserva en `raw` para re-parsear si
 * el formato cambia. El formato real se fija con fixtures en el spike (Fase 0).
 */

type Json = unknown;

const ITEM_BASE_URL = "https://www.facebook.com/marketplace/item/";

function asRecord(v: Json): Record<string, Json> | null {
  return typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, Json>)
    : null;
}

function asString(v: Json): string | null {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  return null;
}

/** Convierte montos que pueden venir como número o string ("$350.000", "350000"). */
function asAmount(v: Json): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    const cleaned = v.replace(/[^\d]/g, "");
    if (cleaned === "") return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function looksLikeListing(r: Record<string, Json>): boolean {
  return "marketplace_listing_title" in r || ("listing_price" in r && "id" in r);
}

/** Recorre el payload y recolecta todos los nodos que parecen listings. */
export function extractListingNodes(payload: Json): Record<string, Json>[] {
  const out: Record<string, Json>[] = [];
  const seen = new WeakSet<object>();

  const visit = (v: Json): void => {
    if (typeof v !== "object" || v === null) return;
    if (seen.has(v)) return;
    seen.add(v);

    if (Array.isArray(v)) {
      for (const item of v) visit(item);
      return;
    }
    const r = v as Record<string, Json>;
    if (looksLikeListing(r)) out.push(r);
    for (const key of Object.keys(r)) visit(r[key]);
  };

  visit(payload);
  return out;
}

function parseSeller(node: Record<string, Json>): NormalizedSeller | null {
  const sellerRaw =
    asRecord(node.marketplace_listing_seller) ?? asRecord(node.seller) ?? null;
  if (!sellerRaw) return null;
  const fbId = asString(sellerRaw.id);
  if (!fbId) return null;
  return {
    fbId,
    name: asString(sellerRaw.name),
    url: fbId ? `https://www.facebook.com/${fbId}` : null,
  };
}

/** Normaliza un único nodo de listing. Devuelve null si falta lo esencial (id, título). */
export function parseListingNode(node: Json): NormalizedListing | null {
  const outer = asRecord(node);
  if (!outer) return null;
  // El listing puede venir envuelto en `.listing` o estar al nivel del nodo.
  const l = asRecord(outer.listing) ?? outer;

  const fbId = asString(l.id);
  const title =
    asString(l.marketplace_listing_title) ??
    asString(l.title) ??
    asString(l.custom_title);
  if (!fbId || !title) return null;

  // FB recorta/oculta descripciones según el contexto; probamos las rutas conocidas.
  const description =
    asString(asRecord(l.redacted_description)?.text) ??
    asString(asRecord(l.description)?.text) ??
    asString(l.marketplace_listing_description) ??
    null;

  const priceObj = asRecord(l.listing_price) ?? asRecord(l.price);
  const price = priceObj ? asAmount(priceObj.amount) : null;
  const currency = (priceObj && asString(priceObj.currency)) || "CLP";

  const location = asRecord(l.location);
  const city =
    (location && asString(asRecord(location.reverse_geocode)?.city)) ??
    asString(asRecord(l.location_text)?.text) ??
    null;

  const photo = asRecord(l.primary_listing_photo);
  const imageUrl =
    asString(asRecord(photo?.image)?.uri) ??
    asString(asRecord(photo?.listing_image)?.uri) ??
    null;

  return {
    fbId,
    title,
    description,
    price,
    currency,
    city,
    url: `${ITEM_BASE_URL}${fbId}/`,
    category: asString(l.marketplace_listing_category_id) ?? null,
    imageUrl,
    seller: parseSeller(l),
    raw: node,
  };
}

/** Extrae y normaliza todos los listings de un payload GraphQL. */
export function parseGraphQLPayload(payload: Json): NormalizedListing[] {
  const result: NormalizedListing[] = [];
  for (const node of extractListingNodes(payload)) {
    const parsed = parseListingNode(node);
    if (parsed) result.push(parsed);
  }
  return result;
}
