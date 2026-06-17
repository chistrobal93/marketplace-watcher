import { Bot } from "grammy";
import { env } from "../config/env";
import { child } from "../logger";

const log = child("bot");

/**
 * Crea el bot de Telegram. Devuelve null si no hay token configurado (modo
 * sin alertas, útil en desarrollo/tests). El bot solo atiende al chat autorizado.
 *
 * Los comandos de gestión y los callbacks de feedback (👍/👎/explicar/comprado)
 * se cablean aquí; la lógica de aprendizaje que consumen llega en Fase 2.
 */
export function createBot(): Bot | null {
  if (!env.TELEGRAM_BOT_TOKEN) {
    log.warn("TELEGRAM_BOT_TOKEN no configurado; bot deshabilitado");
    return null;
  }

  const bot = new Bot(env.TELEGRAM_BOT_TOKEN);

  // Middleware de autorización: ignora cualquier chat que no sea el del dueño.
  bot.use(async (ctx, next) => {
    if (env.TELEGRAM_CHAT_ID && ctx.chat?.id !== env.TELEGRAM_CHAT_ID) {
      log.warn({ chatId: ctx.chat?.id }, "Mensaje de chat no autorizado, ignorado");
      return;
    }
    await next();
  });

  bot.command("start", (ctx) =>
    ctx.reply("🛒 Marketplace Watcher activo.\nComandos: /stats, /buscar, /pausar, /perfil"),
  );

  bot.command("stats", (ctx) => ctx.reply("📊 Estadísticas — disponible en Fase 2."));
  bot.command("buscar", (ctx) => ctx.reply("➕ Gestión de búsquedas — disponible en Fase 2."));
  bot.command("pausar", (ctx) => ctx.reply("⏸️ Pausa de búsquedas — disponible en Fase 2."));
  bot.command("perfil", (ctx) => ctx.reply("🧠 Perfil de preferencias — disponible en Fase 2."));

  // Callbacks de feedback de las alertas. La interpretación con LLM llega en Fase 2;
  // por ahora se acusa recibo para validar el flujo de extremo a extremo.
  bot.callbackQuery(/^fb:(up|down|why|bought):(.+)$/, async (ctx) => {
    const [, action, listingId] = ctx.match;
    log.info({ action, listingId }, "Feedback recibido");
    await ctx.answerCallbackQuery({ text: "Registrado ✅ (aprendizaje en Fase 2)" });
  });

  bot.catch((err) => log.error({ err: err.error }, "Error en el bot"));

  return bot;
}
