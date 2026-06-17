/** Pausa asíncrona. */
export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Entero aleatorio en [min, max). */
export const randomBetween = (min: number, max: number): number =>
  Math.floor(min + Math.random() * (max - min));

/**
 * Aplica jitter ±pct a un valor base. Sirve para que los intervalos del scheduler
 * y las pausas del scraper no sean robóticamente regulares (higiene anti-ban).
 */
export const jitter = (baseMs: number, pct = 0.2): number => {
  const delta = baseMs * pct;
  return Math.round(baseMs - delta + Math.random() * 2 * delta);
};
