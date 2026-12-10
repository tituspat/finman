import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { TelegramService, maskTelegramToken } from "@/services/telegramService";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const dbUser = await db.user.findUnique({
      where: { id: user.id },
      select: {
        telegramBotToken: true,
        telegramChatId: true,
        telegramEnabled: true,
      },
    });

    const hasDbConfig = Boolean(dbUser?.telegramBotToken && dbUser?.telegramChatId);
    const hasEnvConfig = Boolean(
      process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim()
    );

    const activeSource = hasDbConfig ? "database" : hasEnvConfig ? "env" : "none";
    const activeToken = hasDbConfig
      ? dbUser?.telegramBotToken
      : hasEnvConfig
      ? process.env.TELEGRAM_BOT_TOKEN
      : null;
    const activeChatId = hasDbConfig
      ? dbUser?.telegramChatId
      : hasEnvConfig
      ? process.env.TELEGRAM_CHAT_ID
      : "";

    return NextResponse.json({
      success: true,
      data: {
        configured: hasDbConfig || hasEnvConfig,
        enabled: hasDbConfig ? Boolean(dbUser?.telegramEnabled) : hasEnvConfig,
        source: activeSource,
        chatId: activeChatId || "",
        botTokenPreview: maskTelegramToken(activeToken),
        hasStoredToken: Boolean(dbUser?.telegramBotToken),
      },
    });
  } catch (error: any) {
    console.error("GET /api/integrations/telegram error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal memuat konfigurasi Telegram" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const body = await request.json();
    const { action = "SAVE", botToken, chatId, enabled } = body;

    const existing = await db.user.findUnique({
      where: { id: user.id },
      select: {
        telegramBotToken: true,
        telegramChatId: true,
        telegramEnabled: true,
      },
    });

    const effectiveToken =
      (typeof botToken === "string" && botToken.trim()) ||
      existing?.telegramBotToken?.trim() ||
      process.env.TELEGRAM_BOT_TOKEN?.trim() ||
      "";
    const effectiveChatId =
      (typeof chatId === "string" && chatId.trim()) ||
      existing?.telegramChatId?.trim() ||
      process.env.TELEGRAM_CHAT_ID?.trim() ||
      "";

    // 1. Auto-detect Chat ID from latest message sent to the bot
    if (action === "DETECT_CHAT_ID") {
      if (!effectiveToken) {
        return NextResponse.json(
          { success: false, error: "Masukkan Bot Token dari @BotFather terlebih dahulu." },
          { status: 400 }
        );
      }
      const detected = await TelegramService.detectLatestChatId(effectiveToken);
      if (!detected.found) {
        return NextResponse.json(
          { success: false, error: detected.error || "Chat ID belum ditemukan." },
          { status: 400 }
        );
      }
      return NextResponse.json({
        success: true,
        data: { chatId: detected.chatId, label: detected.label },
        message: `Chat ID terdeteksi: ${detected.chatId} (${detected.label})`,
      });
    }

    // 2. Send a test message to verify Bot Token & Chat ID
    if (action === "TEST") {
      if (!effectiveToken || !effectiveChatId) {
        return NextResponse.json(
          { success: false, error: "Bot Token dan Chat ID wajib diisi sebelum mengirim pesan tes." },
          { status: 400 }
        );
      }

      const html = [
        "✅ <b>Koneksi FinMan → Telegram Berhasil!</b>",
        "",
        "Setiap transaksi otomatis dari <b>Gmail Bank</b>, <b>Jadwal Rutin (Gaji/Langganan)</b>, dan pencatatan transaksi Anda akan dikirim langsung ke chat ini.",
      ].join("\n");

      const sent = await TelegramService.sendRawMessage(effectiveToken, effectiveChatId, html);
      if (!sent.sent) {
        return NextResponse.json(
          {
            success: false,
            error: `Telegram menolak pengiriman: ${sent.reason}. Pastikan Bot Token benar dan Anda sudah klik START di bot tersebut.`,
          },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message: "Pesan tes berhasil dikirim! Cek aplikasi Telegram Anda sekarang.",
      });
    }

    // 3. Disconnect / Clear stored Telegram config
    if (action === "DISCONNECT") {
      await db.user.update({
        where: { id: user.id },
        data: {
          telegramBotToken: null,
          telegramChatId: null,
          telegramEnabled: false,
        },
      });
      return NextResponse.json({
        success: true,
        message: "Integrasi Telegram berhasil diputuskan.",
      });
    }

    // 4. Default SAVE config into PostgreSQL
    if (!effectiveToken || !effectiveChatId) {
      return NextResponse.json(
        { success: false, error: "Bot Token dan Chat ID wajib diisi." },
        { status: 400 }
      );
    }

    const updated = await db.user.update({
      where: { id: user.id },
      data: {
        telegramBotToken: effectiveToken,
        telegramChatId: effectiveChatId,
        telegramEnabled: enabled !== undefined ? Boolean(enabled) : true,
      },
      select: {
        telegramBotToken: true,
        telegramChatId: true,
        telegramEnabled: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: updated.telegramEnabled
        ? "Konfigurasi Telegram tersimpan & notifikasi aktif!"
        : "Konfigurasi Telegram tersimpan (status nonaktif).",
      data: {
        configured: true,
        enabled: updated.telegramEnabled,
        source: "database",
        chatId: updated.telegramChatId || "",
        botTokenPreview: maskTelegramToken(updated.telegramBotToken),
        hasStoredToken: true,
      },
    });
  } catch (error: any) {
    console.error("POST /api/integrations/telegram error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal menyimpan konfigurasi Telegram" },
      { status: 500 }
    );
  }
}
