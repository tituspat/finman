import { db } from "@/lib/db";
import { formatIDR } from "@/lib/utils";

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  enabled: boolean;
  source: "database" | "env";
}

export interface TelegramSendResult {
  sent: boolean;
  reason?: string;
}

export interface TransactionTelegramPayload {
  userId: string;
  type: "INCOME" | "EXPENSE" | "TRANSFER" | "ADJUSTMENT";
  amount: bigint | number;
  accountName: string;
  toAccountName?: string | null;
  categoryName?: string | null;
  note?: string | null;
  sourceLabel?: string; // e.g. "Auto-Email BCA", "Jadwal Rutin", "Input Manual"
  newAccountBalance?: bigint | number | null;
  occurredAt?: Date | string;
}

/**
 * Escapes HTML special characters for Telegram `parse_mode: "HTML"`.
 */
export function escapeTelegramHtml(text: string): string {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Masks a Telegram Bot Token for safe UI display (e.g. "74210...x9Aq").
 */
export function maskTelegramToken(token: string | null | undefined): string | null {
  if (!token) return null;
  const trimmed = token.trim();
  if (trimmed.length <= 10) return "••••••••";
  return `${trimmed.slice(0, 6)}••••••${trimmed.slice(-4)}`;
}

/**
 * Formats a clean Indonesian HTML Telegram notification for a financial transaction.
 */
export function formatTransactionTelegramMessage(payload: TransactionTelegramPayload): string {
  const isIncome = payload.type === "INCOME";
  const isTransfer = payload.type === "TRANSFER";

  const icon = isIncome ? "💰" : isTransfer ? "🔄" : "💸";
  const headerTitle = isIncome
    ? "Pemasukan Tercatat"
    : isTransfer
    ? "Transfer Antar Akun"
    : "Pengeluaran Tercatat";

  const amountPrefix = isIncome ? "+" : isTransfer ? "" : "-";
  const formattedAmount = `${amountPrefix}${formatIDR(payload.amount)}`;

  const lines: string[] = [
    `${icon} <b>${headerTitle}</b>`,
    payload.sourceLabel ? `<i>Sumber: ${escapeTelegramHtml(payload.sourceLabel)}</i>` : "",
    "",
    `💵 Nominal: <b>${escapeTelegramHtml(formattedAmount)}</b>`,
    isTransfer && payload.toAccountName
      ? `🏦 Akun: <b>${escapeTelegramHtml(payload.accountName)}</b> → <b>${escapeTelegramHtml(payload.toAccountName)}</b>`
      : `🏦 Akun: <b>${escapeTelegramHtml(payload.accountName)}</b>`,
  ];

  if (payload.categoryName) {
    lines.push(`🏷️ Kategori: ${escapeTelegramHtml(payload.categoryName)}`);
  }

  if (payload.note) {
    lines.push(`📝 Catatan: ${escapeTelegramHtml(payload.note)}`);
  }

  if (payload.newAccountBalance !== undefined && payload.newAccountBalance !== null) {
    lines.push(`📊 Saldo ${escapeTelegramHtml(payload.accountName)}: <b>${escapeTelegramHtml(formatIDR(payload.newAccountBalance))}</b>`);
  }

  return lines.filter((line, idx) => line !== "" || idx === 2).join("\n");
}

/**
 * Telegram Notification Service (Database-backed per user with env-var fallback).
 * Never throws into caller flows; failures are logged cleanly.
 */
export class TelegramService {
  /**
   * Resolves effective Telegram config for a user (DB first, then env vars).
   */
  static async getUserConfig(userId: string): Promise<TelegramConfig | null> {
    try {
      const user = await db.user.findUnique({
        where: { id: userId },
        select: {
          telegramBotToken: true,
          telegramChatId: true,
          telegramEnabled: true,
        },
      });

      if (user?.telegramBotToken && user?.telegramChatId) {
        return {
          botToken: user.telegramBotToken.trim(),
          chatId: user.telegramChatId.trim(),
          enabled: user.telegramEnabled,
          source: "database",
        };
      }
    } catch {
      // Fallback to env if DB query fails or columns aren't ready yet
    }

    const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const envChatId = process.env.TELEGRAM_CHAT_ID?.trim();
    if (envToken && envChatId) {
      return {
        botToken: envToken,
        chatId: envChatId,
        enabled: true,
        source: "env",
      };
    }

    return null;
  }

  /**
   * Low-level Telegram Bot API sendMessage call.
   */
  static async sendRawMessage(
    botToken: string,
    chatId: string,
    htmlText: string
  ): Promise<TelegramSendResult> {
    try {
      const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: htmlText,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(5000),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        const desc = json?.description || `HTTP ${res.status}`;
        console.warn("[TelegramService] sendMessage failed:", desc);
        return { sent: false, reason: desc };
      }

      return { sent: true };
    } catch (err: any) {
      console.warn("[TelegramService] Network error:", err?.message || err);
      return { sent: false, reason: err?.message || "Network error" };
    }
  }

  /**
   * Sends a generic notification (title + body) to the user's configured Telegram chat.
   */
  static async notifyGeneric(
    userId: string,
    title: string,
    body: string,
    emoji = "🔔"
  ): Promise<TelegramSendResult> {
    const cfg = await this.getUserConfig(userId);
    if (!cfg || !cfg.enabled) {
      return { sent: false, reason: "Telegram belum aktif" };
    }

    const html = `${emoji} <b>${escapeTelegramHtml(title)}</b>\n${escapeTelegramHtml(body)}`;
    return await this.sendRawMessage(cfg.botToken, cfg.chatId, html);
  }

  /**
   * Sends a rich transaction receipt to the user's configured Telegram chat.
   */
  static async notifyTransaction(
    payload: TransactionTelegramPayload
  ): Promise<TelegramSendResult> {
    const cfg = await this.getUserConfig(payload.userId);
    if (!cfg || !cfg.enabled) {
      return { sent: false, reason: "Telegram belum aktif" };
    }

    const html = formatTransactionTelegramMessage(payload);
    return await this.sendRawMessage(cfg.botToken, cfg.chatId, html);
  }

  /**
   * Inspects recent Telegram bot updates to auto-detect the user's Chat ID
   * after they send /start to their bot.
   */
  static async detectLatestChatId(botToken: string): Promise<{
    found: boolean;
    chatId?: string;
    label?: string;
    error?: string;
  }> {
    try {
      const res = await fetch(`https://api.telegram.org/bot${botToken.trim()}/getUpdates?limit=10`, {
        method: "GET",
        signal: AbortSignal.timeout(6000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        return { found: false, error: json?.description || "Bot Token tidak valid" };
      }

      const updates: any[] = Array.isArray(json.result) ? json.result : [];
      for (let i = updates.length - 1; i >= 0; i--) {
        const msg = updates[i]?.message || updates[i]?.edited_message || updates[i]?.channel_post;
        const chat = msg?.chat;
        if (chat?.id) {
          const nameParts = [chat.first_name, chat.last_name].filter(Boolean).join(" ");
          const label = chat.username
            ? `${nameParts || chat.title || "Telegram"} (@${chat.username})`
            : nameParts || chat.title || `Chat ${chat.id}`;
          return {
            found: true,
            chatId: String(chat.id),
            label,
          };
        }
      }

      return {
        found: false,
        error:
          "Belum ada pesan masuk ke bot. Buka bot Anda di Telegram, klik START (atau kirim pesan 'halo'), lalu coba klik Deteksi lagi.",
      };
    } catch (err: any) {
      return { found: false, error: err?.message || "Gagal menghubungi Telegram API" };
    }
  }
}
