import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { calculateNextOccurrence, ScheduleType } from "@/lib/recurrence";

export async function GET(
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
      include: {
        account: true,
        category: true,
        runs: {
          orderBy: { scheduledDate: "desc" },
          take: 10,
        },
      },
    });

    if (!sub) {
      return NextResponse.json({ success: false, error: "Langganan tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        ...sub,
        amount: sub.amount.toString(),
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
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
      scheduleType,
      interval,
      dayOfMonth,
      weekOfMonth,
      weekdays,
      month,
      mode,
      endType,
      endDate,
      maxOccurrences,
    } = body;

    const existing = await db.subscription.findFirst({
      where: { id: params.id, userId: user.id },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: "Langganan tidak ditemukan" }, { status: 404 });
    }

    const updatedData: any = {};
    if (name) updatedData.name = name.trim();
    if (amount) updatedData.amount = BigInt(Math.round(Number(amount)));
    if (accountId) updatedData.accountId = accountId;
    if (categoryId) updatedData.categoryId = categoryId;
    if (scheduleType) updatedData.scheduleType = scheduleType;
    if (interval !== undefined) updatedData.interval = parseInt(interval, 10) || 1;
    if (dayOfMonth !== undefined) updatedData.dayOfMonth = dayOfMonth ? parseInt(dayOfMonth, 10) : null;
    if (weekOfMonth !== undefined) updatedData.weekOfMonth = weekOfMonth ? parseInt(weekOfMonth, 10) : null;
    if (weekdays !== undefined) updatedData.weekdays = weekdays ? String(weekdays) : null;
    if (month !== undefined) updatedData.month = month ? parseInt(month, 10) : null;
    if (mode) updatedData.mode = mode;
    if (endType) updatedData.endType = endType;
    if (endDate !== undefined) updatedData.endDate = endDate ? new Date(endDate) : null;
    if (maxOccurrences !== undefined) updatedData.maxOccurrences = maxOccurrences ? parseInt(maxOccurrences, 10) : null;

    // Recalculate nextRunDate if schedule parameters changed
    if (scheduleType || dayOfMonth !== undefined || weekOfMonth !== undefined || weekdays !== undefined || interval !== undefined) {
      updatedData.nextRunDate = calculateNextOccurrence(
        {
          scheduleType: (scheduleType || existing.scheduleType) as ScheduleType,
          interval: updatedData.interval || existing.interval,
          dayOfMonth: updatedData.dayOfMonth !== undefined ? updatedData.dayOfMonth : existing.dayOfMonth,
          weekOfMonth: updatedData.weekOfMonth !== undefined ? updatedData.weekOfMonth : existing.weekOfMonth,
          weekdays: updatedData.weekdays !== undefined ? updatedData.weekdays : existing.weekdays,
          month: updatedData.month !== undefined ? updatedData.month : existing.month,
          startDate: existing.startDate,
        },
        new Date()
      );
    }

    const updated = await db.subscription.update({
      where: { id: params.id },
      data: updatedData,
      include: {
        account: true,
        category: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        ...updated,
        amount: updated.amount.toString(),
      },
    });
  } catch (error: any) {
    console.error("PUT /api/subscriptions/[id] error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal mengupdate langganan" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    await db.subscription.delete({
      where: { id: params.id, userId: user.id },
    });

    return NextResponse.json({
      success: true,
      message: "Langganan berhasil dihapus",
    });
  } catch (error: any) {
    console.error("DELETE /api/subscriptions/[id] error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal menghapus langganan" },
      { status: 500 }
    );
  }
}

