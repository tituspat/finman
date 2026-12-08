import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { CategoryKind } from "@prisma/client";

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const existing = await db.category.findFirst({
      where: { id: params.id, userId: user.id, archivedAt: null },
      include: { children: { where: { archivedAt: null }, select: { id: true } } },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "Kategori tidak ditemukan" }, { status: 404 });
    }

    const body = await request.json();
    const { name, kind, icon, color, parentId } = body;

    const targetKind = (kind || existing.kind) as CategoryKind;
    let parentIdPatch: { parentId: string | null } | Record<string, never> = {};

    if (parentId !== undefined) {
      if (parentId === null || parentId === "") {
        parentIdPatch = { parentId: null };
      } else {
        if (parentId === params.id) {
          return NextResponse.json(
            { success: false, error: "Kategori tidak boleh menjadi induk dari dirinya sendiri" },
            { status: 400 }
          );
        }
        if (existing.children.length > 0) {
          return NextResponse.json(
            { success: false, error: "Kategori yang sudah memiliki sub-kategori tidak bisa dijadikan sub-kategori" },
            { status: 400 }
          );
        }
        const parent = await db.category.findFirst({
          where: { id: parentId, userId: user.id, archivedAt: null },
        });
        if (!parent || parent.parentId) {
          return NextResponse.json(
            { success: false, error: "Kategori induk tidak valid" },
            { status: 400 }
          );
        }
        if (parent.kind !== targetKind) {
          return NextResponse.json(
            { success: false, error: "Jenis kategori harus sama dengan kategori induknya" },
            { status: 400 }
          );
        }
        parentIdPatch = { parentId: parent.id };
      }
    }

    const updated = await db.category.update({
      where: { id: params.id, userId: user.id },
      data: {
        ...(name ? { name: name.trim() } : {}),
        ...(kind ? { kind: targetKind } : {}),
        ...(icon !== undefined ? { icon } : {}),
        ...(color !== undefined ? { color } : {}),
        ...parentIdPatch,
      },
      include: {
        parent: { select: { id: true, name: true, color: true } },
      },
    });

    revalidatePath("/");
    revalidatePath("/analytics");
    revalidatePath("/transactions");
    revalidatePath("/subscriptions");
    revalidatePath("/debts");
    revalidatePath("/accounts");

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error("PUT /api/categories/[id] error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to update category" },
      { status: 500 }
    );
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

    const now = new Date();
    // Soft-archive category (and its active subcategories) so historical transactions stay intact
    await db.$transaction([
      db.category.updateMany({
        where: { parentId: params.id, userId: user.id, archivedAt: null },
        data: { archivedAt: now },
      }),
      db.category.update({
        where: { id: params.id, userId: user.id },
        data: { archivedAt: now },
      }),
    ]);

    revalidatePath("/");
    revalidatePath("/analytics");
    revalidatePath("/transactions");
    revalidatePath("/subscriptions");
    revalidatePath("/debts");
    revalidatePath("/accounts");

    return NextResponse.json({ success: true, message: "Kategori berhasil diarsipkan" });
  } catch (error: any) {
    console.error("DELETE /api/categories/[id] error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to delete category" },
      { status: 500 }
    );
  }
}
