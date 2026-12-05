import { db } from "@/lib/db";

export interface CreateInstallmentDTO {
  userId: string;
  accountId: string;
  categoryId: string;
  name: string;
  totalPrincipal: bigint;
  tenorMonths: number;
  monthlyAmount?: bigint;
  monthlyFee?: bigint;
  startMonth: string; // YYYY-MM
  currentTenor?: number;
  note?: string;
}

/**
 * Installment Service — Handles credit card / paylater installment tracking and limit reservation.
 */
export class InstallmentService {
  /**
   * Creates an installment plan and links it to a credit card/paylater account.
   */
  static async createInstallment(dto: CreateInstallmentDTO) {
    const monthlyAmount =
      dto.monthlyAmount || dto.totalPrincipal / BigInt(dto.tenorMonths);

    return await db.installment.create({
      data: {
        userId: dto.userId,
        accountId: dto.accountId,
        categoryId: dto.categoryId,
        name: dto.name,
        totalPrincipal: dto.totalPrincipal,
        tenorMonths: dto.tenorMonths,
        monthlyAmount,
        monthlyFee: dto.monthlyFee || BigInt(0),
        startMonth: dto.startMonth,
        currentTenor: dto.currentTenor || 1,
        status: "ACTIVE",
        note: dto.note,
      },
    });
  }

  /**
   * Calculates the real available credit limit considering regular balance + remaining installment principals.
   */
  static async getCreditAccountSummary(accountId: string) {
    const account = await db.account.findUniqueOrThrow({
      where: { id: accountId },
      include: {
        installments: {
          where: { status: "ACTIVE" },
        },
      },
    });

    const creditLimit = account.creditLimit || BigInt(0);
    // On credit accounts, regular balance is negative (e.g. -2.000.000). Outstanding = -currentBalance
    const regularOutstanding = account.currentBalance < BigInt(0) ? -account.currentBalance : BigInt(0);

    // Sum of remaining principal for active installments: (tenorMonths - currentTenor + 1) * monthlyAmount
    let remainingInstallmentPrincipal = BigInt(0);
    let currentMonthInstallmentObligation = BigInt(0);

    for (const inst of account.installments) {
      const remainingTenor = Math.max(0, inst.tenorMonths - inst.currentTenor + 1);
      remainingInstallmentPrincipal += BigInt(remainingTenor) * inst.monthlyAmount;
      currentMonthInstallmentObligation += inst.monthlyAmount + inst.monthlyFee;
    }

    const totalBlocked = regularOutstanding + remainingInstallmentPrincipal;
    const availableLimit = creditLimit > totalBlocked ? creditLimit - totalBlocked : BigInt(0);
    const utilizationRate = creditLimit > BigInt(0) ? Number((totalBlocked * BigInt(100)) / creditLimit) : 0;

    return {
      account,
      creditLimit,
      regularOutstanding,
      remainingInstallmentPrincipal,
      totalBlocked,
      availableLimit,
      utilizationRate,
      currentMonthInstallmentObligation,
      activeInstallmentsCount: account.installments.length,
    };
  }

  /**
   * Early payoff: Marks installment as PAID_OFF and releases locked credit limit.
   */
  static async payoffInstallment(userId: string, installmentId: string) {
    return await db.installment.update({
      where: { id: installmentId, userId },
      data: { status: "PAID_OFF" },
    });
  }
}

