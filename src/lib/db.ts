import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Auto-serialize BigInt for NextResponse.json and JSON.stringify
if (!(BigInt.prototype as any).toJSON) {
  (BigInt.prototype as any).toJSON = function () {
    const num = Number(this);
    return Number.isSafeInteger(num) ? num : this.toString();
  };
}

/**
 * Normalizes DATABASE_URL for production serverless (Vercel + Supabase PgBouncer):
 * - Strips accidental surrounding quotes/whitespace from env vars
 * - Ensures pgbouncer=true on Supabase Transaction Pooler (port 6543) to prevent
 *   `prepared statement "s0" already exists` errors
 * - Ensures sslmode=require for Supabase hosts
 */
export function normalizeDatabaseUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;

  let cleaned = rawUrl.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  try {
    const parsed = new URL(cleaned);
    const host = parsed.hostname.toLowerCase();
    const isSupabase = host.includes("supabase.com") || host.includes("supabase.co");
    const isSupabasePooler = host.includes("pooler.supabase.com");

    if (isSupabasePooler && parsed.port === "6543") {
      if (!parsed.searchParams.has("pgbouncer")) {
        parsed.searchParams.set("pgbouncer", "true");
      }
      // connection_limit=1 can stall Promise.all dashboards; bump to 5 if unset or 1
      const currentLimit = parsed.searchParams.get("connection_limit");
      if (!currentLimit || currentLimit === "1") {
        parsed.searchParams.set("connection_limit", "5");
      }
    }

    if (isSupabase && !parsed.searchParams.has("sslmode")) {
      parsed.searchParams.set("sslmode", "require");
    }

    return parsed.toString();
  } catch {
    return cleaned;
  }
}

const normalizedUrl = normalizeDatabaseUrl(process.env.DATABASE_URL);

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(normalizedUrl ? { datasources: { db: { url: normalizedUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

// Cache PrismaClient across both dev HMR and warm serverless containers in production
globalForPrisma.prisma = db;
