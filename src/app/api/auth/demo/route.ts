import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  createSessionToken,
  setSessionCookie,
  seedDefaultCategoriesForUser,
} from "@/lib/auth";

export async function POST() {
  try {
    // Nonaktifkan 1-Click Demo Login di production kecuali ENABLE_DEMO_LOGIN="true"
    const isProd = process.env.NODE_ENV === "production";
    const demoEnabled =
      process.env.ENABLE_DEMO_LOGIN === "true" ||
      (!isProd && process.env.ENABLE_DEMO_LOGIN !== "false");

    if (!demoEnabled) {
      return NextResponse.json(
        {
          success: false,
          error: "Mode login demo dinonaktifkan di production. Silakan masuk dengan email & kata sandi Anda.",
        },
        { status: 403 }
      );
    }

    let demoUser = await db.user.findFirst({
      where: { email: "demo@finman.local" },
    });

    if (!demoUser) {
      demoUser = await db.user.findFirst();
    }

    if (!demoUser) {
      demoUser = await db.user.create({
        data: {
          name: "Client FinMan Demo",
          email: "demo@finman.local",
          timezone: "Asia/Jakarta",
        },
      });
      await seedDefaultCategoriesForUser(demoUser.id);
    }

    const token = await createSessionToken({
      userId: demoUser.id,
      email: demoUser.email,
      name: demoUser.name,
    });

    setSessionCookie(token);

    return NextResponse.json({
      success: true,
      message: "Berhasil masuk sebagai Akun Demo",
      user: {
        id: demoUser.id,
        name: demoUser.name,
        email: demoUser.email,
        timezone: demoUser.timezone,
      },
    });
  } catch (error: any) {
    console.error("POST /api/auth/demo error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal masuk demo" },
      { status: 500 }
    );
  }
}

