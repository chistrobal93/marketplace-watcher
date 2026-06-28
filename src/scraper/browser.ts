import { chromium, type BrowserContext, type Page } from "patchright";
import { mkdirSync } from "node:fs";
import { env } from "../config/env";
import { child } from "../logger";
import { sleep } from "../util/timing";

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

  // OJO: el bloqueo de imágenes NO se aplica aquí. El captcha de login de FB se
  // sirve como imágenes; si las abortamos, el usuario ve recuadros vacíos y no
  // puede resolverlo. Se activa en `ensureLoggedIn`, ya con sesión confirmada.
  return context;
}

const MARKETPLACE_URL = "https://www.facebook.com/marketplace/";
const LOGIN_POLL_MS = 3_000;
const LOGIN_TIMEOUT_MS = 5 * 60_000;

/**
 * Comprueba si hay sesión válida leyendo las cookies (sin navegar).
 *
 * No basta con mirar la URL: sin sesión, FB deja la URL en /marketplace mostrando
 * un muro de login (o redirige a /login?next=...%2Fmarketplace%2F, que también
 * contiene "/marketplace"). La señal fiable es la cookie `c_user`, que FB solo
 * setea con sesión real. De paso descartamos pantallas de login/checkpoint.
 */
async function hasValidSession(page: Page): Promise<boolean> {
  const cookies = await page.context().cookies("https://www.facebook.com");
  const loggedIn = cookies.some((c) => c.name === "c_user" && c.value.length > 0);
  return loggedIn && !/\/(login|checkpoint)\b/.test(page.url());
}

/**
 * Navega a Marketplace una vez y comprueba la sesión. Usado en el chequeo inicial;
 * el sondeo de login posterior solo relee cookies para no recargar la página.
 */
async function navigateAndCheckSession(page: Page): Promise<boolean> {
  // "commit" basta: el dato útil llega por GraphQL, no necesitamos esperar al
  // evento load de todos los recursos. El sleep cubre los redirects JS de FB.
  await page.goto(MARKETPLACE_URL, { waitUntil: "commit", timeout: 60_000 });
  await sleep(5_000);
  return hasValidSession(page);
}

/**
 * Verifica que haya sesión de Facebook válida. Si no, espera login manual
 * (máximo 5 minutos). Requiere HEADLESS=false si no hay sesión.
 */
export async function ensureLoggedIn(context: BrowserContext): Promise<void> {
  const page = await context.newPage();
  try {
    await waitForSession(page);
  } finally {
    await page.close();
  }

  // Ya hay sesión: ahora sí bloqueamos imágenes/media/fuentes para ahorrar proxy
  // durante el scraping (la info útil viene por GraphQL). Se hace después del
  // login porque el captcha de FB se sirve como imágenes.
  await blockHeavyResources(context);
}

/** Confirma que hay sesión válida; si no, espera login manual o lanza error. */
async function waitForSession(page: Page): Promise<void> {
  if (await navigateAndCheckSession(page)) {
    log.info("Sesión de Facebook válida");
    return;
  }

  if (env.HEADLESS) {
    throw new Error(
      "No hay sesión de Facebook y el navegador está en modo headless. " +
        "Ejecuta con HEADLESS=false para iniciar sesión manualmente.",
    );
  }

  log.warn("Sesión no válida — esperando login manual en el navegador");
  console.log("\n⚠️  No hay sesión activa de Facebook.");
  console.log("   Inicia sesión en la ventana del navegador que se abrió.");
  console.log("   Cuando termines, la verificación es automática.\n");

  const deadline = Date.now() + LOGIN_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await sleep(LOGIN_POLL_MS);

    // Solo releemos cookies: la `c_user` aparece al completar el login sin
    // importar en qué página esté el usuario. No re-navegamos para no recargar
    // la pantalla mientras escribe sus credenciales.
    if (await hasValidSession(page)) {
      log.info("Login completado exitosamente");
      return;
    }
  }

  throw new Error("Timeout esperando login manual de Facebook (5 min)");
}
