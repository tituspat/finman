/**
 * Helper Script: Set / Update Owner Email & Password on Existing FinMan Database Account
 *
 * Cara pakai:
 *   npx tsx scripts/setup-owner-account.ts email@anda.com PasswordKuat123 "Nama Anda"
 *
 * Script ini mengupdate akun utama yang sudah ada di database (mempertahankan seluruh
 * 12 akun rekening/wallet/investasi/hutang dan riwayat transaksi Anda).
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const [, , rawEmail, rawPassword, rawName] = process.argv;

  if (!rawEmail || !rawPassword) {
    console.error(
      'Penggunaan: npx tsx scripts/setup-owner-account.ts <email> <password> "<Nama Opsional>"'
    );
    process.exit(1);
  }

  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error("Error: Format email tidak valid.");
    process.exit(1);
  }

  if (rawPassword.length < 8 || !/[a-zA-Z]/.test(rawPassword) || !/[0-9]/.test(rawPassword)) {
    console.error("Error: Kata sandi minimal 8 karakter dan wajib kombinasi huruf & angka.");
    process.exit(1);
  }

  // Cari akun utama (prioritaskan demo@finman.local atau akun pertama yang ada)
  const targetUser =
    (await prisma.user.findUnique({ where: { email: "demo@finman.local" } })) ||
    (await prisma.user.findUnique({ where: { email } })) ||
    (await prisma.user.findFirst({ orderBy: { createdAt: "asc" } }));

  if (!targetUser) {
    console.error("Error: Belum ada user di database. Jalankan seed atau register terlebih dahulu.");
    process.exit(1);
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(rawPassword, salt);

  const updated = await prisma.user.update({
    where: { id: targetUser.id },
    data: {
      email,
      passwordHash,
      ...(rawName ? { name: rawName.trim() } : {}),
    },
  });

  console.log("✅ Akun pemilik berhasil diperbarui!");
  console.log(`   ID    : ${updated.id}`);
  console.log(`   Nama  : ${updated.name}`);
  console.log(`   Email : ${updated.email}`);
  console.log("   Seluruh data wallet, investasi, hutang & transaksi tetap aman terhubung.");
}

main()
  .catch((err) => {
    console.error("Gagal memperbarui akun pemilik:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
