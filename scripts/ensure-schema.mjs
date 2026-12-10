/**
 * Idempotent schema migration helper run during `npm run build` (e.g. on Vercel).
 * Ensures additive columns like `categories.parent_id` exist in PostgreSQL
 * even when PgBouncer transaction pooler is used (where `prisma db push` can hang).
 */
import { PrismaClient } from "@prisma/client";

function normalizeDatabaseUrl(rawUrl) {
  if (!rawUrl) return undefined;
  let cleaned = rawUrl.trim().replace(/^["']|["']$/g, "");
  if (!cleaned) return undefined;
  try {
    const parsed = new URL(cleaned);
    const isSupabasePooler =
      parsed.hostname.includes("pooler.supabase.com") || parsed.port === "6543";
    if (isSupabasePooler && !parsed.searchParams.has("pgbouncer")) {
      parsed.searchParams.set("pgbouncer", "true");
    }
    if (parsed.hostname.includes("supabase") && !parsed.searchParams.has("sslmode")) {
      parsed.searchParams.set("sslmode", "require");
    }
    cleaned = parsed.toString();
  } catch {
    // Keep raw URL if not parseable
  }
  return cleaned;
}

const url = normalizeDatabaseUrl(process.env.DATABASE_URL);
if (!url) {
  console.log("[ensure-schema] DATABASE_URL not set; skipping.");
  process.exit(0);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

try {
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "categories"
    ADD COLUMN IF NOT EXISTS "parent_id" UUID REFERENCES "categories"("id") ON DELETE SET NULL;
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "categories_user_id_parent_id_idx"
    ON "categories"("user_id", "parent_id");
  `);
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "users"
    ADD COLUMN IF NOT EXISTS "telegram_bot_token" VARCHAR(255),
    ADD COLUMN IF NOT EXISTS "telegram_chat_id" VARCHAR(100),
    ADD COLUMN IF NOT EXISTS "telegram_enabled" BOOLEAN NOT NULL DEFAULT FALSE;
  `);
  console.log("[ensure-schema] Schema verified: categories.parent_id & users.telegram_* are ready.");
} catch (err) {
  console.warn(
    "[ensure-schema] Skipped live DB check (database unreachable in current environment):",
    err?.message || err
  );
} finally {
  await prisma.$disconnect();
}
