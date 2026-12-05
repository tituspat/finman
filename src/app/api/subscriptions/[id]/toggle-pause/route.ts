import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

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

    const newStatus = sub.status === "ACTIVE" ? "PAUSED" : "ACTIVE";

    const updated = await db.subscription.update({
      where: { id: sub.id },
      data: { status: newStatus },
    });

    return NextResponse.json({
      success: true,
      message: newStatus === "PAUSED" ? "Langganan berhasil dijeda" : "Langganan berhasil diaktifkan kembali",
      data: {
        ...updated,
        amount: updated.amount.toString(),
      },
    });
  } catch (error: any) {
    console.error("POST /api/subscriptions/[id]/toggle-pause error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

