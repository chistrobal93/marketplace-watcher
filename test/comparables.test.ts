import { describe, it, expect } from "vitest";
import { computeComparables, estimateMargin, quantile } from "../src/scoring/comparables";

describe("quantile", () => {
  it("calcula la mediana con y sin interpolación", () => {
    expect(quantile([1, 2, 3], 0.5)).toBe(2);
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
  });
  it("devuelve null para arreglo vacío", () => {
    expect(quantile([], 0.5)).toBeNull();
  });
});

describe("computeComparables", () => {
  it("calcula count, mediana, p25 y p75", () => {
    const c = computeComparables([300, 100, 500, 200, 400]); // se ordena internamente
    expect(c.count).toBe(5);
    expect(c.median).toBe(300);
    expect(c.p25).toBe(200);
    expect(c.p75).toBe(400);
  });
});

describe("estimateMargin", () => {
  it("devuelve null si no hay comparables suficientes (<5)", () => {
    expect(estimateMargin(100, computeComparables([100, 200]))).toBeNull();
  });

  it("calcula el margen frente a la mediana", () => {
    const c = computeComparables([200, 300, 400, 500, 600]); // mediana 400, count 5
    expect(estimateMargin(300, c)).toBeCloseTo(0.25);
  });
});
