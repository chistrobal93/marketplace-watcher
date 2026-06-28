import { describe, it, expect } from "vitest";
import { applyHardFilters } from "../src/pipeline/filters";
import type { NormalizedListing } from "../src/types";

const mk = (over: Partial<NormalizedListing> = {}): NormalizedListing => ({
  fbId: "1",
  title: "Fender Stratocaster",
  description: null,
  price: 100000,
  currency: "CLP",
  city: null,
  url: "u",
  category: null,
  imageUrl: null,
  seller: null,
  raw: null,
  ...over,
});

describe("applyHardFilters", () => {
  it("rechaza por encima del precio máximo", () => {
    const d = applyHardFilters(mk({ price: 999999 }), { maxPrice: 500000 });
    expect(d.passed).toBe(false);
    expect(d.rejectedBy).toBe("max_price");
  });

  it("rechaza por debajo del precio mínimo", () => {
    expect(applyHardFilters(mk({ price: 1000 }), { minPrice: 50000 }).rejectedBy).toBe("min_price");
  });

  it("rechaza por keyword excluida (sin distinguir mayúsculas)", () => {
    const d = applyHardFilters(mk({ title: "Fender Stratocaster REPLICA" }), { excludeKeywords: ["replica"] });
    expect(d.rejectedBy).toBe("exclude_keyword");
  });

  it("rechaza avisos que parecen vendidos por el título", () => {
    const d = applyHardFilters(mk({ title: "Amplificador Marshall (Vendido)" }), {});
    expect(d.passed).toBe(false);
    expect(d.rejectedBy).toBe("sold");
  });

  it("detecta 'vendido' también en la descripción", () => {
    const d = applyHardFilters(mk({ description: "Excelente estado. Ya se vendió, gracias." }), {});
    expect(d.rejectedBy).toBe("sold");
  });

  it("no confunde 'se vende' (activo) con vendido", () => {
    expect(applyHardFilters(mk({ title: "Se vende guitarra Fender" }), {}).passed).toBe(true);
  });

  it("permite desactivar la detección de vendido", () => {
    const d = applyHardFilters(mk({ title: "Marshall (Vendido)" }), { detectSold: false });
    expect(d.passed).toBe(true);
  });

  it("rechaza vendedores bloqueados", () => {
    const d = applyHardFilters(mk({ seller: { fbId: "x", name: null, url: null } }), {
      blockedSellerIds: new Set(["x"]),
    });
    expect(d.rejectedBy).toBe("blocked_seller");
  });

  it("deja pasar lo que cumple todo", () => {
    expect(applyHardFilters(mk(), { minPrice: 1000, maxPrice: 500000 }).passed).toBe(true);
  });

  it("no rechaza por precio si el listing no tiene precio", () => {
    expect(applyHardFilters(mk({ price: null }), { maxPrice: 10 }).passed).toBe(true);
  });
});
