import type { Comparables, NormalizedListing, ScoreResult } from "../types";
import { estimateMargin } from "./comparables";

/**
 * Scorer heurístico: puntúa por margen estimado frente al margen objetivo de la
 * categoría (ver `alert_criteria`), sin LLM.
 *
 * En Fase 2, cuando haya un LLM configurado (`llm.available`, ver `../llm`), el
 * scoring lo hará el modelo leyendo el `perfil.md` versionado y few-shot de
 * feedback de la categoría. Este heurístico queda como **fallback** cuando no hay
 * LLM (sin API key) y para los tests. La firma (listing + comparables →
 * ScoreResult) se mantiene para que el swap sea transparente para el pipeline.
 */
export function scoreByMargin(
  listing: NormalizedListing,
  comps: Comparables,
  targetMargin = 0.25,
): ScoreResult {
  const margin = estimateMargin(listing.price, comps);

  if (margin == null) {
    return {
      score: 0,
      estimatedMargin: null,
      reasons: ["Sin comparables suficientes para estimar margen"],
    };
  }

  // Mapeo lineal anclado al objetivo: score 50 = margen justo en el objetivo,
  // 100 = lo duplica. Así `minScoreToAlert = 50` significa "cumple el objetivo".
  const score = Math.max(0, Math.min(100, Math.round((margin / (targetMargin * 2)) * 100)));
  const reasons = [
    `Margen estimado ${Math.round(margin * 100)}% (objetivo ${Math.round(targetMargin * 100)}%) frente a la mediana de comparables (${comps.median ?? "?"})`,
  ];
  return { score, estimatedMargin: margin, reasons };
}
