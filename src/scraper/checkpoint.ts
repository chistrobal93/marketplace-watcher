import type { Page } from "patchright";

/**
 * Señales textuales (ES/EN) de que Facebook nos pidió verificación o nos bloqueó.
 * En minúsculas; se comparan contra el texto del body.
 */
const CHECKPOINT_MARKERS = [
  "confirma que eres tú",
  "confirm your identity",
  "confirma tu identidad",
  "temporarily blocked",
  "estás temporalmente bloqueado",
  "inicia sesión para continuar",
  "log in to continue",
  "we couldn't verify",
];

/**
 * Detecta un checkpoint/bloqueo. Mira primero la URL (barato) y luego el texto
 * del body. Si devuelve true, el scraper debe pausar y alertar por Telegram para
 * regenerar la sesión manualmente.
 */
export async function detectCheckpoint(page: Page): Promise<boolean> {
  const url = page.url();
  if (url.includes("/checkpoint") || url.includes("/login") || url.includes("/recover")) {
    return true;
  }
  const bodyText = (await page.locator("body").innerText().catch(() => "")).toLowerCase();
  return CHECKPOINT_MARKERS.some((m) => bodyText.includes(m));
}
