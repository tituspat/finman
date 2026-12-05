import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  hashPassword,
  createSessionToken,
  setSessionCookie,
  seedDefaultCategoriesForUser,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    // Kunci pendaftaran publik di production kecuali secara eksplisit diizinkan via ALLOW_PUBLIC_REGISTRATION="true"
    const isProd = process.env.NODE_ENV === "production";
    const allowRegistration =
      process.env.ALLOW_PUBLIC_REGISTRATION === "true" ||
      (!isProd && process.env.ALLOW_PUBLIC_REGISTRATION !== "false");

    if (!allowRegistration) {
      return NextResponse.json(
        {
          success: false,
          error: "Pendaftaran akun baru dinonaktifkan oleh pemilik aplikasi.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { name, email, password } = body;

    // 1. Validation
    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: "Nama lengkap wajib diisi (minimal 2 karakter)" },
        { status: 400 }
      );
    }

    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: "Format alamat email tidak valid" },
        { status: 400 }
      );
    }

    if (!password || typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { success: false, error: "Kata sandi minimal 8 karakter" },
        { status: 400 }
      );
    }

    // Per PRD AC1: Password combination of letters & numbers
    const hasLetters = /[a-zA-Z]/.test(password);
    const hasNumbers = /[0-9]/.test(password);
    if (!hasLetters || !hasNumbers) {
      return NextResponse.json(
        { success: false, error: "Kata sandi harus kombinasi huruf dan angka" },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 2. Check existing user
    const existingUser = await db.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          error: "Email sudah terdaftar. Silakan gunakan email lain atau langsung masuk.",
        },
        { status: 409 }
      );
    }

    // 3. Hash password & create user
    const passwordHash = await hashPassword(password);
    const user = await db.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        timezone: "Asia/Jakarta",
      },
    });

    // 4. Seed default categories automatically (FR-301)
    await seedDefaultCategoriesForUser(user.id);

    // 5. Create JWT session token & set cookie
    const token = await createSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    setSessionCookie(token);

    return NextResponse.json(
      {
        success: true,
        message: "Akun berhasil dibuat",
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          timezone: user.timezone,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal membuat akun" },
      { status: 500 }
    );
  }
}

