import { NextResponse } from "next/server";
import { db, normalizeDatabaseUrl } from "@/lib/db";

export const dynamic = "force-dynamic";

function inspectDatabaseUrl(rawUrl: string | undefined) {
  if (!rawUrl) {
    return { configured: false };
  }

  const normalized = normalizeDatabaseUrl(rawUrl) || rawUrl;
  try {
    const parsed = new URL(normalized);
    const username = decodeURIComponent(parsed.username || "");
    const hasProjectRef = username.includes(".");
    return {
      configured: true,
      protocol: parsed.protocol,
      host: parsed.hostname,
      port: parsed.port || "(default 5432)",
      usernameHint: username ? `${username.slice(0, 12)}${username.length > 12 ? "..." : ""}` : "(kosong)",
      hasProjectRefInUsername: hasProjectRef,
      hasPassword: Boolean(parsed.password),
      hasPgBouncer: parsed.searchParams.get("pgbouncer") === "true",
      connectionLimit: parsed.searchParams.get("connection_limit") || "(default)",
      sslMode: parsed.searchParams.get("sslmode") || "(default)",
      hadSurroundingQuotes: rawUrl.trim().startsWith('"') || rawUrl.trim().startsWith("'"),
    };
  } catch {
    return {
      configured: true,
      parseError: "Format DATABASE_URL tidak valid (cek apakah password mengandung karakter @ / # / ? yang belum di-URL-encode)",
    };
  }
}

/**
 * GET /api/health
 * Diagnostic endpoint to inspect database connectivity in production without leaking secrets.
 */
export async function GET() {
  const dbConfig = inspectDatabaseUrl(process.env.DATABASE_URL);

  try {
    await db.$queryRaw`SELECT 1`;
    const [usersCount, accountsCount, categoriesCount, transactionsCount] = await Promise.all([
      db.user.count(),
      db.account.count({ where: { archivedAt: null } }),
      db.category.count({ where: { archivedAt: null } }),
      db.transaction.count({ where: { deletedAt: null } }),
    ]);

    return NextResponse.json({
      ok: true,
      environment: process.env.NODE_ENV,
      database: "CONNECTED",
      dbConfig,
      counts: {
        users: usersCount,
        activeAccounts: accountsCount,
        activeCategories: categoriesCount,
        activeTransactions: transactionsCount,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("GET /api/health database error:", error);
    return NextResponse.json(
      {
        ok: false,
        environment: process.env.NODE_ENV,
        database: "ERROR",
        dbConfig,
        errorCode: error?.code || null,
        errorMessage: error?.message || "Unknown database connection error",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
