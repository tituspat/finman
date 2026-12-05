import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { calculateNextOccurrence } from "@/lib/recurrence";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const sub = await db.subscription.findFirst({
      where: { id: params.id, userId: user.id },
    });

    if (!sub) {
      return NextResponse.json({ success: false, error: "Langganan tidak ditemukan" }, { status: 404 });
    }

    const currentScheduledDate = sub.nextRunDate;

    // 1. Catat run sebagai SKIPPED
    await db.subscriptionRun.upsert({
      where: {
        subscriptionId_scheduledDate: {
          subscriptionId: sub.id,
          scheduledDate: currentScheduledDate,
        },
      },
      create: {
        subscriptionId: sub.id,
        scheduledDate: currentScheduledDate,
        status: "SKIPPED",
        executedAt: new Date(),
      },
      update: {
        status: "SKIPPED",
        executedAt: new Date(),
      },
    });

    // 2. Hitung tanggal berikutnya setelah currentScheduledDate
    const nextDate = calculateNextOccurrence(
      {
        scheduleType: sub.scheduleType,
        interval: sub.interval,
        dayOfMonth: sub.dayOfMonth,
        weekOfMonth: sub.weekOfMonth,
        weekdays: sub.weekdays,
        month: sub.month,
        startDate: sub.startDate,
      },
      new Date(currentScheduledDate.getTime() + 86400000)
    );

    const newOccurrencesCount = sub.occurrencesCount + 1;
    let newStatus = sub.status;

    if (sub.endType === "AFTER_COUNT" && sub.maxOccurrences && newOccurrencesCount >= sub.maxOccurrences) {
      newStatus = "ENDED";
    } else if (sub.endType === "ON_DATE" && sub.endDate && nextDate > sub.endDate) {
      newStatus = "ENDED";
    }

    const updated = await db.subscription.update({
      where: { id: sub.id },
      data: {
        nextRunDate: nextDate,
        occurrencesCount: newOccurrencesCount,
        status: newStatus,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Periode pemotongan saat ini berhasil dilewati",
      data: {
        ...updated,
        amount: updated.amount.toString(),
      },
    });
  } catch (error: any) {
    console.error("POST /api/subscriptions/[id]/skip error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

