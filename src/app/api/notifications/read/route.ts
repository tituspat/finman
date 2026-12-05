import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const { notificationId } = body;

    if (notificationId) {
      // Mark specific notification as read
      await db.notification.updateMany({
        where: { id: notificationId, userId: user.id },
        data: { readAt: new Date() },
      });
    } else {
      // Mark all unread as read
      await db.notification.updateMany({
        where: { userId: user.id, readAt: null },
        data: { readAt: new Date() },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Notifikasi telah ditandai dibaca",
    });
  } catch (error: any) {
    console.error("POST /api/notifications/read error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

