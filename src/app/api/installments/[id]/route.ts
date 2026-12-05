import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    await db.installment.delete({
      where: { id: params.id, userId: user.id },
    });

    return NextResponse.json({
      success: true,
      message: "Cicilan berhasil dihapus",
    });
  } catch (error: any) {
    console.error("DELETE /api/installments/[id] error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

