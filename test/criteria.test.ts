import { describe, it, expect } from "vitest";
import { alertCriteriaPatchSchema, targetMarginFor } from "../src/scoring/criteria";
import { scoreByMargin } from "../src/scoring/scorer";
import { computeComparables } from "../src/scoring/comparables";
import type { AlertCriteria } from "../src/db/schema";
import type { NormalizedListing } from "../src/types";

const criteria = (over: Partial<AlertCriteria> = {}): AlertCriteria => ({
  id: 1,
  minScoreToAlert: 50,
  maxAlertsPerRun: 10,
  defaultTargetMargin: 0.25,
  targetMarginByCategory: {},
  blockSellerAfterDowns: 2,
  updatedAt: new Date(),
  ...over,
});

const listing = (price: number | null): NormalizedListing => ({
  fbId: "1",
  title: "Pedal fuzz",
  description: null,
  price,
  currency: "CLP",
  city: null,
  url: "u",
  category: "pedals",
  imageUrl: null,
  seller: null,
  raw: null,
});

describe("targetMarginFor", () => {
  it("usa el override de la categoría si existe", () => {
    const c = criteria({ targetMarginByCategory: { pedals: 0.4 } });
    expect(targetMarginFor(c, "pedals")).toBe(0.4);
  });

  it("cae al default global sin override o sin categoría", () => {
    const c = criteria({ targetMarginByCategory: { pedals: 0.4 } });
    expect(targetMarginFor(c, "guitars")).toBe(0.25);
    expect(targetMarginFor(c, null)).toBe(0.25);
  });
});

describe("alertCriteriaPatchSchema", () => {
  it("acepta un parche parcial válido", () => {
    const p = alertCriteriaPatchSchema.parse({ minScoreToAlert: 70, targetMarginByCategory: { bikes: 0.3 } });
    expect(p.minScoreToAlert).toBe(70);
  });

  it("rechaza valores fuera de rango", () => {
    expect(() => alertCriteriaPatchSchema.parse({ minScoreToAlert: 150 })).toThrow();
    expect(() => alertCriteriaPatchSchema.parse({ defaultTargetMargin: 2 })).toThrow();
    expect(() => alertCriteriaPatchSchema.parse({ maxAlertsPerRun: 0 })).toThrow();
  });

  it("rechaza el parche vacío", () => {
    expect(() => alertCriteriaPatchSchema.parse({})).toThrow();
  });
});

describe("scoreByMargin con margen objetivo", () => {
  // mediana 400, count 5 → precio 300 = margen 25%
  const comps = computeComparables([200, 300, 400, 500, 600]);

  it("da 50 cuando el margen iguala el objetivo", () => {
    expect(scoreByMargin(listing(300), comps, 0.25).score).toBe(50);
  });

  it("satura en 100 al duplicar el objetivo", () => {
    // precio 200 = margen 50% = 2× objetivo 25%
    expect(scoreByMargin(listing(200), comps, 0.25).score).toBe(100);
  });

  it("un objetivo más exigente baja el score del mismo margen", () => {
    expect(scoreByMargin(listing(300), comps, 0.5).score).toBe(25);
  });

  it("sin comparables suficientes devuelve score 0 y margen null", () => {
    const pocos = computeComparables([100, 200]);
    const r = scoreByMargin(listing(300), pocos, 0.25);
    expect(r.score).toBe(0);
    expect(r.estimatedMargin).toBeNull();
  });
});
