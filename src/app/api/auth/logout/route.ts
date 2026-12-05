import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

export async function POST() {
  try {
    clearSessionCookie();
    return NextResponse.json({
      success: true,
      message: "Berhasil keluar dari akun",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal keluar" },
      { status: 500 }
    );
  }
}

