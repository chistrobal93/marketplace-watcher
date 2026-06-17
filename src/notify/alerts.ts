import { InlineKeyboard, type Bot } from "grammy";
import type { NormalizedListing, ScoreResult } from "../types";
import { env } from "../config/env";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Formatea el texto de una alerta (HTML de Telegram). Función pura → testeable. */
export function formatAlert(listing: NormalizedListing, score?: ScoreResult): string {
  const priceLine =
    listing.price != null
      ? `💵 ${listing.price.toLocaleString("es-CL")} ${listing.currency}`
      : "💵 sin precio";

  const scoreLine = score
    ? `⭐ Score ${score.score}/100` +
      (score.estimatedMargin != null ? ` · margen ~${Math.round(score.estimatedMargin * 100)}%` : "")
    : null;

  const lines = [
    `🛒 <b>${escapeHtml(listing.title)}</b>`,
    priceLine,
    listing.city ? `📍 ${escapeHtml(listing.city)}` : null,
    scoreLine,
    score && score.reasons.length > 0 ? `📝 ${escapeHtml(score.reasons.join("; "))}` : null,
    listing.seller?.name ? `👤 ${escapeHtml(listing.seller.name)}` : null,
    `🔗 ${listing.url}`,
  ].filter((l): l is string => l !== null);

  return lines.join("\n");
}

/** Botonera de feedback de una alerta. El callback_data codifica acción + id. */
export function alertKeyboard(listingFbId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("👍", `fb:up:${listingFbId}`)
    .text("👎", `fb:down:${listingFbId}`)
    .row()
    .text("💬 Explicar", `fb:why:${listingFbId}`)
    .text("🛒 Comprado", `fb:bought:${listingFbId}`);
}

/** Envía una alerta al chat autorizado (con foto si la hay). */
export async function sendAlert(
  bot: Bot,
  listing: NormalizedListing,
  score?: ScoreResult,
): Promise<number | null> {
  if (!env.TELEGRAM_CHAT_ID) return null;
  const text = formatAlert(listing, score);
  const reply_markup = alertKeyboard(listing.fbId);

  const msg = listing.imageUrl
    ? await bot.api.sendPhoto(env.TELEGRAM_CHAT_ID, listing.imageUrl, {
        caption: text,
        parse_mode: "HTML",
        reply_markup,
      })
    : await bot.api.sendMessage(env.TELEGRAM_CHAT_ID, text, {
        parse_mode: "HTML",
        reply_markup,
      });

  return msg.message_id;
}

/** Notificación de operación (checkpoint, errores) al chat autorizado. */
export async function notifyOps(bot: Bot, text: string): Promise<void> {
  if (!env.TELEGRAM_CHAT_ID) return;
  await bot.api.sendMessage(env.TELEGRAM_CHAT_ID, `⚙️ ${text}`);
}
