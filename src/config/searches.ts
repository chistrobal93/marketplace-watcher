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
    label: "iPhone para reventa",
    query: "iphone",
    type: "resale",
    minPrice: 50_000,
    maxPrice: 450_000,
    city: "santiago",
    radiusKm: 50,
    category: "electronics",
    everyMinutes: 120,
  },
  {
    label: "Bicicletas de ruta/MTB",
    query: "bicicleta",
    type: "resale",
    minPrice: 80_000,
    maxPrice: 600_000,
    city: "santiago",
    radiusKm: 40,
    category: "bikes",
    everyMinutes: 120,
  },
  {
    label: "Herramientas eléctricas",
    query: "taladro percutor",
    type: "resale",
    minPrice: 15_000,
    maxPrice: 200_000,
    city: "santiago",
    radiusKm: 60,
    category: "tools",
    everyMinutes: 180,
  },
];
