import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  verifyPassword,
  createSessionToken,
  setSessionCookie,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: "Email dan kata sandi wajib diisi" },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 1. Find user by email
    const user = await db.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Email atau kata sandi tidak sesuai" },
        { status: 401 }
      );
    }

    // 2. Check password hash
    if (!user.passwordHash) {
      return NextResponse.json(
        {
          success: false,
          error: "Akun ini belum memiliki kata sandi atau menggunakan metode login lain.",
        },
        { status: 401 }
      );
    }

    const isPasswordValid = await verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      return NextResponse.json(
        { success: false, error: "Email atau kata sandi tidak sesuai" },
        { status: 401 }
      );
    }

    // 3. Create session & set cookie
    const token = await createSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    setSessionCookie(token);

    return NextResponse.json({
      success: true,
      message: "Berhasil masuk",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        timezone: user.timezone,
      },
    });
  } catch (error: any) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal memproses login" },
      { status: 500 }
    );
  }
}

