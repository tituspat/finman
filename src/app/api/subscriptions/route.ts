import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { calculateNextOccurrence, ScheduleType } from "@/lib/recurrence";
import { SubscriptionMode, EndType, SubscriptionStatus } from "@prisma/client";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: true, data: [] });
    }

    const subscriptions = await db.subscription.findMany({
      where: { userId: user.id },
      include: {
        account: true,
        category: true,
        runs: {
          orderBy: { scheduledDate: "desc" },
          take: 5,
        },
      },
      orderBy: { nextRunDate: "asc" },
    });

    const formatted = subscriptions.map((s) => ({
      ...s,
      amount: s.amount.toString(),
      account: {
        ...s.account,
        currentBalance: s.account.currentBalance.toString(),
        creditLimit: s.account.creditLimit ? s.account.creditLimit.toString() : null,
      },
    }));

    return NextResponse.json({ success: true, data: formatted });
  } catch (error: any) {
    console.error("GET /api/subscriptions error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch subscriptions" },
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
    const {
      name,
      amount,
      accountId,
      categoryId,
      scheduleType = "MONTHLY_DATE",
      interval = 1,
      dayOfMonth,
      weekOfMonth,
      weekdays,
      month,
      startDate = new Date().toISOString(),
      mode = "AUTO",
      endType = "NEVER",
      endDate,
      maxOccurrences,
      color,
      icon,
    } = body;

    if (!name || !amount || !accountId || !categoryId) {
      return NextResponse.json(
        { success: false, error: "Nama, nominal, akun, dan kategori wajib diisi" },
        { status: 400 }
      );
    }

    const parsedAmount = BigInt(Math.round(Number(amount)));
    const parsedStartDate = new Date(startDate);

    // Calculate initial nextRunDate
    const nextRunDate = calculateNextOccurrence(
      {
        scheduleType: scheduleType as ScheduleType,
        interval: parseInt(interval, 10) || 1,
        dayOfMonth: dayOfMonth ? parseInt(dayOfMonth, 10) : null,
        weekOfMonth: weekOfMonth ? parseInt(weekOfMonth, 10) : null,
        weekdays: weekdays ? String(weekdays) : null,
        month: month ? parseInt(month, 10) : null,
        startDate: parsedStartDate,
      },
      new Date()
    );

    const subscription = await db.subscription.create({
      data: {
        userId: user.id,
        name: name.trim(),
        amount: parsedAmount,
        accountId,
        categoryId,
        scheduleType: scheduleType as any,
        interval: parseInt(interval, 10) || 1,
        dayOfMonth: dayOfMonth ? parseInt(dayOfMonth, 10) : null,
        weekOfMonth: weekOfMonth ? parseInt(weekOfMonth, 10) : null,
        weekdays: weekdays ? String(weekdays) : null,
        month: month ? parseInt(month, 10) : null,
        startDate: parsedStartDate,
        nextRunDate,
        mode: mode as SubscriptionMode,
        endType: endType as EndType,
        endDate: endDate ? new Date(endDate) : null,
        maxOccurrences: maxOccurrences ? parseInt(maxOccurrences, 10) : null,
        status: "ACTIVE" as SubscriptionStatus,
      },
      include: {
        account: true,
        category: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        ...subscription,
        amount: subscription.amount.toString(),
      },
    });
  } catch (error: any) {
    console.error("POST /api/subscriptions error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal membuat langganan" },
      { status: 500 }
    );
  }
}
