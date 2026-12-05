import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { InstallmentService } from "@/services/installmentService";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const updated = await InstallmentService.payoffInstallment(user.id, params.id);

    return NextResponse.json({
      success: true,
      message: "Cicilan berhasil dilunasi lebih awal dan sisa limit kredit telah dilepaskan kembali",
      data: {
        ...updated,
        totalPrincipal: updated.totalPrincipal.toString(),
        monthlyAmount: updated.monthlyAmount.toString(),
        monthlyFee: updated.monthlyFee.toString(),
      },
    });
  } catch (error: any) {
    console.error("POST /api/installments/[id]/payoff error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

