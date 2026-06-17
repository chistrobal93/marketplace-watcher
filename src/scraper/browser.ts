import { chromium, type BrowserContext } from "patchright";
import { mkdirSync } from "node:fs";
import { env } from "../config/env";
import { child } from "../logger";

const log = child("browser");

/** Convierte PROXY_URL (http://user:pass@host:port) al formato de Playwright. */
function parseProxy(url: string | undefined) {
  if (!url) return undefined;
  try {
    const u = new URL(url);
    return {
      server: `${u.protocol}//${u.host}`,
      username: u.username ? decodeURIComponent(u.username) : undefined,
      password: u.password ? decodeURIComponent(u.password) : undefined,
    };
  } catch {
    log.error({ url }, "PROXY_URL inválida; se ignora");
    return undefined;
  }
}

/**
 * Bloquea imágenes, media y fuentes. La info que necesitamos (incluida la URL de
 * la foto) viene en el JSON GraphQL, así que descargar binarios solo gasta proxy:
 * bloquearlos ahorra ~70% del tráfico.
 */
async function blockHeavyResources(context: BrowserContext): Promise<void> {
  await context.route("**/*", (route) => {
    const type = route.request().resourceType();
    if (type === "image" || type === "media" || type === "font") {
      return route.abort();
    }
    return route.continue();
  });
}

/**
 * Lanza un contexto persistente (la sesión de FB vive en BROWSER_USER_DATA_DIR y
 * sobrevive reinicios) con el proxy residencial sticky configurado.
 */
export async function launchContext(): Promise<BrowserContext> {
  mkdirSync(env.BROWSER_USER_DATA_DIR, { recursive: true });
  log.info({ headless: env.HEADLESS, proxy: Boolean(env.PROXY_URL) }, "Lanzando navegador");

  const context = await chromium.launchPersistentContext(env.BROWSER_USER_DATA_DIR, {
    headless: env.HEADLESS,
    executablePath: env.BROWSER_EXECUTABLE_PATH,
    proxy: parseProxy(env.PROXY_URL),
    viewport: { width: 1280, height: 800 },
    locale: "es-CL",
    timezoneId: env.TZ,
  });

  await blockHeavyResources(context);
  return context;
}
