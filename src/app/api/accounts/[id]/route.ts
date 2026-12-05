import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const account = await db.account.findFirst({
      where: { id: params.id, userId: user.id },
      include: {
        subscriptions: { where: { status: "ACTIVE" } },
        installments: { where: { status: "ACTIVE" } },
      },
    });

    if (!account) {
      return NextResponse.json({ success: false, error: "Akun tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        ...account,
        currentBalance: account.currentBalance.toString(),
        creditLimit: account.creditLimit ? account.creditLimit.toString() : null,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const body = await request.json();
    const { name, institution, creditLimit, statementDay, dueDay, dueReminderDays, color, icon } = body;

    const dataToUpdate: any = {};
    if (name !== undefined) dataToUpdate.name = name.trim();
    if (institution !== undefined) dataToUpdate.institution = institution?.trim() || null;
    if (color !== undefined) dataToUpdate.color = color;
    if (icon !== undefined) dataToUpdate.icon = icon;
    if (statementDay !== undefined) dataToUpdate.statementDay = statementDay ? parseInt(statementDay, 10) : null;
    if (dueDay !== undefined) dataToUpdate.dueDay = dueDay ? parseInt(dueDay, 10) : null;
    if (dueReminderDays !== undefined) dataToUpdate.dueReminderDays = parseInt(dueReminderDays, 10) || 3;
    if (creditLimit !== undefined) dataToUpdate.creditLimit = BigInt(Math.round(Number(creditLimit) || 0));
    if (body.unarchive === true || body.isArchived === false) dataToUpdate.archivedAt = null;
    if (body.sortOrder !== undefined) dataToUpdate.sortOrder = Number(body.sortOrder);
    if (body.includeInNetWorth !== undefined) dataToUpdate.includeInNetWorth = Boolean(body.includeInNetWorth);

    // Verifikasi kepemilikan akun
    const existing = await db.account.findFirst({
      where: { id: params.id, userId: user.id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "Akun tidak ditemukan" }, { status: 404 });
    }

    const updated = await db.account.update({
      where: { id: params.id },
      data: dataToUpdate,
    });

    revalidatePath("/");
    revalidatePath("/accounts");
    revalidatePath(`/accounts/${params.id}`);
    revalidatePath("/debts");

    return NextResponse.json({
      success: true,
      data: {
        ...updated,
        currentBalance: updated.currentBalance.toString(),
        creditLimit: updated.creditLimit ? updated.creditLimit.toString() : null,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 });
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

    // 1. Cek apakah akun digunakan oleh langganan aktif (FR-206 AC3)
    const activeSubs = await db.subscription.findMany({
      where: { accountId: params.id, status: "ACTIVE" },
    });

    if (activeSubs.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Akun tidak dapat diarsipkan karena masih digunakan oleh ${activeSubs.length} langganan aktif. Hentikan atau pindahkan langganan terlebih dahulu.`,
        },
        { status: 400 }
      );
    }

    // 2. Arsipkan akun (Soft-Archive agar riwayat transaksi tetap valid)
    const existing = await db.account.findFirst({
      where: { id: params.id, userId: user.id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "Akun tidak ditemukan" }, { status: 404 });
    }

    const archived = await db.account.update({
      where: { id: params.id },
      data: { archivedAt: new Date() },
    });

    revalidatePath("/");
    revalidatePath("/accounts");
    revalidatePath(`/accounts/${params.id}`);
    revalidatePath("/debts");

    return NextResponse.json({ success: true, message: "Akun berhasil diarsipkan", data: archived.id });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 });
  }
}

