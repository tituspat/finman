import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { InstallmentService } from "@/services/installmentService";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: true, data: [] });
    }

    const installments = await db.installment.findMany({
      where: { userId: user.id },
      include: {
        account: true,
        category: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const formatted = installments.map((i) => ({
      ...i,
      totalPrincipal: i.totalPrincipal.toString(),
      monthlyAmount: i.monthlyAmount.toString(),
      monthlyFee: i.monthlyFee.toString(),
      account: {
        ...i.account,
        currentBalance: i.account.currentBalance.toString(),
        creditLimit: i.account.creditLimit ? i.account.creditLimit.toString() : null,
      },
    }));

    return NextResponse.json({ success: true, data: formatted });
  } catch (error: any) {
    console.error("GET /api/installments error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch installments" },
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
      accountId,
      categoryId,
      totalPrincipal,
      tenorMonths,
      monthlyAmount,
      monthlyFee = 0,
      startMonth,
      currentTenor = 1,
      note,
    } = body;

    if (!name || !accountId || !categoryId || !totalPrincipal || !tenorMonths) {
      return NextResponse.json(
        { success: false, error: "Nama, akun kredit, kategori, pokok cicilan, dan tenor wajib diisi" },
        { status: 400 }
      );
    }

    const parsedPrincipal = BigInt(Math.round(Number(totalPrincipal)));
    const parsedTenor = parseInt(tenorMonths, 10);
    const parsedMonthlyAmount = monthlyAmount
      ? BigInt(Math.round(Number(monthlyAmount)))
      : parsedPrincipal / BigInt(parsedTenor);
    const parsedMonthlyFee = BigInt(Math.round(Number(monthlyFee) || 0));

    const installment = await InstallmentService.createInstallment({
      userId: user.id,
      accountId,
      categoryId,
      name: name.trim(),
      totalPrincipal: parsedPrincipal,
      tenorMonths: parsedTenor,
      monthlyAmount: parsedMonthlyAmount,
      monthlyFee: parsedMonthlyFee,
      startMonth: startMonth || new Date().toISOString().substring(0, 7),
      currentTenor: parseInt(currentTenor, 10) || 1,
      note,
    });

    return NextResponse.json({
      success: true,
      data: {
        ...installment,
        totalPrincipal: installment.totalPrincipal.toString(),
        monthlyAmount: installment.monthlyAmount.toString(),
        monthlyFee: installment.monthlyFee.toString(),
      },
    });
  } catch (error: any) {
    console.error("POST /api/installments error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal membuat cicilan" },
      { status: 500 }
    );
  }
}

