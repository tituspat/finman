import { PrismaClient, CategoryKind, AccountType, AccountClass } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding FinMan database...");

  // 1. Create or find default demo user
  const user = await prisma.user.upsert({
    where: { email: "demo@finman.local" },
    update: {},
    create: {
      name: "Client FinMan",
      email: "demo@finman.local",
      timezone: "Asia/Jakarta",
    },
  });

  console.log(`User created/found: ${user.name} (${user.id})`);

  // 2. Default System Categories
  const defaultCategories: { name: string; kind: CategoryKind; icon: string; color: string }[] = [
    // Pengeluaran (Expense)
    { name: "Makan & Minum", kind: "EXPENSE", icon: "Utensils", color: "#f97316" },
    { name: "Transportasi", kind: "EXPENSE", icon: "Car", color: "#3b82f6" },
    { name: "Belanja & Kebutuhan", kind: "EXPENSE", icon: "ShoppingBag", color: "#ec4899" },
    { name: "Tagihan & Utilitas", kind: "EXPENSE", icon: "Receipt", color: "#eab308" },
    { name: "Langganan & Hiburan", kind: "EXPENSE", icon: "Repeat", color: "#8b5cf6" },
    { name: "Kesehatan", kind: "EXPENSE", icon: "HeartPulse", color: "#ef4444" },
    { name: "Pendidikan & Karir", kind: "EXPENSE", icon: "GraduationCap", color: "#06b6d4" },
    { name: "Keluarga & Donasi", kind: "EXPENSE", icon: "Users", color: "#14b8a6" },
    { name: "Biaya Admin & Bunga", kind: "EXPENSE", icon: "Percent", color: "#64748b" },
    { name: "Pengeluaran Lainnya", kind: "EXPENSE", icon: "MoreHorizontal", color: "#94a3b8" },
    // Pemasukan (Income)
    { name: "Gaji Bulanan", kind: "INCOME", icon: "Briefcase", color: "#10b981" },
    { name: "Bonus & THR", kind: "INCOME", icon: "Gift", color: "#059669" },
    { name: "Hasil Usaha", kind: "INCOME", icon: "TrendingUp", color: "#047857" },
    { name: "Cashback & Refund", kind: "INCOME", icon: "RotateCcw", color: "#34d399" },
    { name: "Pemasukan Lainnya", kind: "INCOME", icon: "PlusCircle", color: "#6ee7b7" },
  ];

  for (const cat of defaultCategories) {
    const existing = await prisma.category.findFirst({
      where: { userId: user.id, name: cat.name },
    });
    if (!existing) {
      await prisma.category.create({
        data: {
          userId: user.id,
          name: cat.name,
          kind: cat.kind,
          icon: cat.icon,
          color: cat.color,
          isSystem: true,
        },
      });
    }
  }

  // 3. Create Demo Accounts
  const existingAccounts = await prisma.account.count({ where: { userId: user.id } });
  if (existingAccounts === 0) {
    // 0. CASH / TUNAI
    const cash = await prisma.account.create({
      data: {
        userId: user.id,
        name: "CASH",
        type: "CASH",
        accountClass: "ASSET",
        institution: null,
        currentBalance: BigInt(750000),
        color: "#10B981",
        icon: "Wallet",
        sortOrder: 0,
      },
    });

    // 1. BANK
    const bca = await prisma.account.create({
      data: {
        userId: user.id,
        name: "BCA",
        type: "BANK",
        accountClass: "ASSET",
        institution: "BCA",
        currentBalance: BigInt(8500000),
        color: "#005E9E",
        icon: "Landmark",
        sortOrder: 1,
      },
    });

    await prisma.account.create({
      data: {
        userId: user.id,
        name: "MANDIRI",
        type: "BANK",
        accountClass: "ASSET",
        institution: "Mandiri",
        currentBalance: BigInt(0),
        color: "#003D79",
        icon: "Landmark",
        sortOrder: 2,
      },
    });

    await prisma.account.create({
      data: {
        userId: user.id,
        name: "SEABANK",
        type: "BANK",
        accountClass: "ASSET",
        institution: "SeaBank",
        currentBalance: BigInt(0),
        color: "#F97316",
        icon: "Landmark",
        sortOrder: 3,
      },
    });

    // 2. E-WALLET
    const gopay = await prisma.account.create({
      data: {
        userId: user.id,
        name: "GOPAY",
        type: "EWALLET",
        accountClass: "ASSET",
        institution: "GoTo",
        currentBalance: BigInt(850000),
        color: "#00AED6",
        icon: "Smartphone",
        sortOrder: 4,
      },
    });

    await prisma.account.create({
      data: {
        userId: user.id,
        name: "SHOPEEPAY",
        type: "EWALLET",
        accountClass: "ASSET",
        institution: "Shopee",
        currentBalance: BigInt(0),
        color: "#EE4D2D",
        icon: "Smartphone",
        sortOrder: 5,
      },
    });

    await prisma.account.create({
      data: {
        userId: user.id,
        name: "LINK AJA",
        type: "EWALLET",
        accountClass: "ASSET",
        institution: "LinkAja",
        currentBalance: BigInt(0),
        color: "#E11922",
        icon: "Smartphone",
        sortOrder: 6,
      },
    });

    // 3. AKUN HUTANG
    await prisma.account.create({
      data: {
        userId: user.id,
        name: "GOPAY PINJAM",
        type: "LOAN",
        accountClass: "LIABILITY",
        institution: "GoTo",
        creditLimit: BigInt(10000000),
        currentBalance: BigInt(0),
        dueDay: 15,
        dueReminderDays: 3,
        color: "#059669",
        icon: "CreditCard",
        sortOrder: 7,
      },
    });

    const spaylater = await prisma.account.create({
      data: {
        userId: user.id,
        name: "SHOPEEPAYLATER",
        type: "PAYLATER",
        accountClass: "LIABILITY",
        institution: "Shopee",
        creditLimit: BigInt(5000000),
        currentBalance: BigInt(-450000),
        dueDay: 5,
        dueReminderDays: 3,
        color: "#C2410C",
        icon: "CreditCard",
        sortOrder: 8,
      },
    });

    // 3b. TABUNGAN BERJANGKA & INVESTASI (Non-Likuid: includeInNetWorth = false)
    await prisma.account.create({
      data: {
        userId: user.id,
        name: "MANDIRI TABUNGAN RENCANA",
        type: "BANK",
        accountClass: "ASSET",
        institution: "Tabungan Berjangka",
        currentBalance: BigInt(0),
        includeInNetWorth: false,
        color: "#003D79",
        icon: "PiggyBank",
        sortOrder: 9,
      },
    });

    await prisma.account.create({
      data: {
        userId: user.id,
        name: "CRYPTO",
        type: "EWALLET",
        accountClass: "ASSET",
        institution: "Investasi Crypto",
        currentBalance: BigInt(0),
        includeInNetWorth: false,
        color: "#F59E0B",
        icon: "Coins",
        sortOrder: 10,
      },
    });

    await prisma.account.create({
      data: {
        userId: user.id,
        name: "SAHAM",
        type: "EWALLET",
        accountClass: "ASSET",
        institution: "Investasi Saham",
        currentBalance: BigInt(0),
        includeInNetWorth: false,
        color: "#8B5CF6",
        icon: "TrendingUp",
        sortOrder: 11,
      },
    });

    // 4. Sample Subscriptions
    const subCat = await prisma.category.findFirst({ where: { userId: user.id, name: "Langganan & Hiburan" } });
    if (subCat) {
      await prisma.subscription.create({
        data: {
          userId: user.id,
          name: "Netflix Premium",
          amount: BigInt(186000),
          accountId: bca.id,
          categoryId: subCat.id,
          scheduleType: "MONTHLY_DATE",
          dayOfMonth: 15,
          startDate: new Date(),
          nextRunDate: new Date(new Date().getFullYear(), new Date().getMonth(), 15),
          mode: "AUTO",
        },
      });

      await prisma.subscription.create({
        data: {
          userId: user.id,
          name: "Spotify Family",
          amount: BigInt(86900),
          accountId: bca.id,
          categoryId: subCat.id,
          scheduleType: "MONTHLY_WEEKDAY",
          weekOfMonth: 2,
          weekdays: "6", // Sabtu minggu ke-2
          startDate: new Date(),
          nextRunDate: new Date(new Date().getFullYear(), new Date().getMonth(), 10),
          mode: "AUTO",
        },
      });
    }

    // 5. Sample Installment (Cicilan)
    const gadgetCat = await prisma.category.findFirst({ where: { userId: user.id, name: "Belanja & Kebutuhan" } });
    if (gadgetCat) {
      await prisma.installment.create({
        data: {
          userId: user.id,
          accountId: spaylater.id,
          categoryId: gadgetCat.id,
          name: "iPhone 15 128GB",
          totalPrincipal: BigInt(14000000),
          tenorMonths: 12,
          monthlyAmount: BigInt(1166667),
          startMonth: "2026-06",
          currentTenor: 5,
          status: "ACTIVE",
          note: "Cicilan 0% 12 bulan di iBox",
        },
      });
    }
  }

  console.log("Seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

