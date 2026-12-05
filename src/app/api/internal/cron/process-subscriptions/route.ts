import { NextResponse } from "next/server";
import crypto from "crypto";
import { SubscriptionService } from "@/services/subscriptionService";

function isValidBearerToken(authHeader: string | null, expectedSecret: string | undefined): boolean {
  if (!authHeader || !expectedSecret) return false;
  const expected = `Bearer ${expectedSecret}`;
  if (authHeader.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected));
}

/**
 * Scheduled Cron Worker Route
 * Strictly protected by Bearer Token (CRON_SECRET).
 * Vercel Cron automatically sends `Authorization: Bearer ${CRON_SECRET}` when CRON_SECRET is set.
 * GitHub Actions workflow also sends `Authorization: Bearer ${CRON_SECRET}`.
 */
async function handleCronExecution(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret) {
      return NextResponse.json(
        { success: false, error: "Server misconfiguration: CRON_SECRET is not set" },
        { status: 500 }
      );
    }

    if (!isValidBearerToken(authHeader, cronSecret)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Invalid or missing cron secret token" },
        { status: 401 }
      );
    }

    const results = await SubscriptionService.processDueSubscriptions();

    return NextResponse.json({
      success: true,
      data: results,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("Cron processing error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleCronExecution(request);
}

export async function POST(request: Request) {
  return handleCronExecution(request);
}
