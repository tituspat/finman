import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { db } from "@/lib/db";
import { CategoryKind, User } from "@prisma/client";

function getAppSecret(): string {
  const envSecret = process.env.APP_SECRET;
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "APP_SECRET environment variable wajib diset minimal 32 karakter di production!"
    );
  }
  return "finman-super-secret-key-at-least-32-characters-long!";
}

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(getAppSecret());
}

const SESSION_COOKIE_NAME = "finman_session";
const SESSION_DURATION = 30 * 24 * 60 * 60; // 30 days in seconds

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  [key: string]: any;
}

// 1. Password Utilities
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// 2. JWT Session Utilities
export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload as unknown as SessionPayload;
  } catch (err) {
    return null;
  }
}

// 3. Cookie Management
export function setSessionCookie(token: string) {
  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION,
  });
}

export function clearSessionCookie() {
  const cookieStore = cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

// 4. Authenticated User Retrieval (Strict JWT Cookie Verification)
export async function getCurrentUser(): Promise<User | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifySessionToken(token);
    if (!payload?.userId) return null;

    const user = await db.user.findUnique({
      where: { id: payload.userId },
    });
    return user || null;
  } catch (err) {
    // In background workers or environments where cookies() is unavailable
    return null;
  }
}

// 5. Default Categories Seeding for New User
export async function seedDefaultCategoriesForUser(userId: string) {
  const defaultCategories: { name: string; kind: CategoryKind; icon: string; color: string }[] = [
    // Pengeluaran (Expense)
    { name: "Makan & Minum", kind: "EXPENSE", icon: "Utensils", color: "#f97316" },
    { name: "Transportasi", kind: "EXPENSE", icon: "Car", color: "#3b82f6" },
    { name: "Belanja & Kebutuhan", kind: "EXPENSE", icon: "ShoppingBag", color: "#ec4899" },
    { name: "Tagihan & Utilitas", kind: "EXPENSE", icon: "Receipt", color: "#eab308" },
    { name: "Langganan & Hiburan", kind: "EXPENSE", icon: "Repeat", color: "#8b5cf6" },
    { name: "Kesehatan", kind: "EXPENSE", icon: "HeartPulse", color: "#ef4444" },
    { name: "Pendidikan & Karir", kind: "EXPENSE", icon: "GraduationCap", color: "#06b6d4" },
    { name: "Keluarga & Donasi", kind: "EXPENSE", icon: "Users", color: "#14b8a6" },
    { name: "Biaya Admin & Bunga", kind: "EXPENSE", icon: "Percent", color: "#64748b" },
    { name: "Pengeluaran Lainnya", kind: "EXPENSE", icon: "MoreHorizontal", color: "#94a3b8" },
    // Pemasukan (Income)
    { name: "Gaji Bulanan", kind: "INCOME", icon: "Briefcase", color: "#10b981" },
    { name: "Bonus & THR", kind: "INCOME", icon: "Gift", color: "#059669" },
    { name: "Hasil Usaha", kind: "INCOME", icon: "TrendingUp", color: "#047857" },
    { name: "Cashback & Refund", kind: "INCOME", icon: "RotateCcw", color: "#34d399" },
    { name: "Pemasukan Lainnya", kind: "INCOME", icon: "PlusCircle", color: "#6ee7b7" },
  ];

  await db.category.createMany({
    data: defaultCategories.map((cat) => ({
      userId,
      name: cat.name,
      kind: cat.kind,
      icon: cat.icon,
      color: cat.color,
      isSystem: true,
    })),
    skipDuplicates: true,
  });
}

// 6. Personal Webhook Token Generation & Verification (for Email Auto-Sync)
export function generateUserWebhookKey(userId: string): string {
  const sig = crypto
    .createHmac("sha256", getAppSecret())
    .update(`email-webhook:${userId}`)
    .digest("hex")
    .slice(0, 24);
  return `fm_wh_${userId}_${sig}`;
}

export function verifyUserWebhookKey(token: string): string | null {
  if (!token || !token.startsWith("fm_wh_")) return null;
  const parts = token.split("_");
  // Format: fm_wh_<uuid>_<sig>
  if (parts.length !== 4) return null;
  const userId = parts[2];
  const providedSig = parts[3];

  const expectedKey = generateUserWebhookKey(userId);
  const expectedSig = expectedKey.split("_")[3];

  if (providedSig.length !== expectedSig.length) return null;
  const isValid = crypto.timingSafeEqual(
    Buffer.from(providedSig),
    Buffer.from(expectedSig)
  );

  return isValid ? userId : null;
}


