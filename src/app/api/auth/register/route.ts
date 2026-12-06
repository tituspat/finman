import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      error: "Aplikasi berjalan dalam mode pribadi (single-user) tanpa pendaftaran user.",
    },
    { status: 410 }
  );
}
