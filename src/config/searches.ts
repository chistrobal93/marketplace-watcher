import type { NewSearch } from "../db/schema";

/**
 * Búsquedas semilla (ejemplos de reventa en una ciudad). Se insertan solo si la
 * tabla `searches` está vacía; después se gestionan desde el bot (/buscar, /pausar).
 *
 * `city` es el slug/identificador de ubicación que usa la URL de Marketplace.
 * Ajusta estas a tu mercado real antes del primer arranque.
 */
export const seedSearches: NewSearch[] = [
  {
    label: "Pedales de guitarra (genérico)",
    query: "pedal guitarra",
    type: "resale",
    minPrice: 20_000,
    maxPrice: 300_000,
    city: "santiago",
    radiusKm: 50,
    category: "pedals",
    everyMinutes: 120,
  },
  {
    label: "Fuzz / distorsión",
    query: "fuzz pedal",
    type: "resale",
    minPrice: 25_000,
    maxPrice: 250_000,
    city: "santiago",
    radiusKm: 50,
    category: "pedals",
    everyMinutes: 180,
  },
  {
    label: "Delay / reverb",
    query: "delay pedal",
    type: "resale",
    minPrice: 30_000,
    maxPrice: 300_000,
    city: "santiago",
    radiusKm: 50,
    category: "pedals",
    everyMinutes: 180,
  },
  {
    label: "Fender (guitarras y amplis)",
    query: "fender",
    type: "resale",
    minPrice: 120_000,
    maxPrice: 900_000,
    city: "santiago",
    radiusKm: 60,
    category: "guitars",
    // Ejemplo de filtro duro por búsqueda: descarta imitaciones desde el título.
    excludeKeywords: ["réplica", "replica"],
    everyMinutes: 180,
  },
];
