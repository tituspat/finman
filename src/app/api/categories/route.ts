import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { CategoryKind } from "@prisma/client";
import { RECOMMENDED_CATEGORY_TREE } from "@/lib/categories";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: true, data: [] });
    }

    const categories = await db.category.findMany({
      where: { userId: user.id, archivedAt: null },
      include: {
        parent: {
          select: { id: true, name: true, color: true },
        },
      },
      orderBy: [{ parentId: "asc" }, { name: "asc" }],
    });

    return NextResponse.json({ success: true, data: categories });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch categories" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const body = await request.json();

    // Action: Terapkan paket kategori & sub-kategori rekomendasi (idempotent, 100% di DB)
    if (body.action === "APPLY_RECOMMENDED_TREE") {
      const existing = await db.category.findMany({
        where: { userId: user.id, archivedAt: null },
      });

      const byKey = new Map<string, typeof existing[number]>();
      for (const c of existing) {
        const key = `${c.kind}::${c.parentId || "ROOT"}::${c.name.trim().toLowerCase()}`;
        byKey.set(key, c);
      }

      let createdParents = 0;
      let createdChildren = 0;

      for (const spec of RECOMMENDED_CATEGORY_TREE) {
        const parentKey = `${spec.kind}::ROOT::${spec.name.trim().toLowerCase()}`;
        let parent = byKey.get(parentKey);

        if (!parent) {
          parent = await db.category.create({
            data: {
              userId: user.id,
              name: spec.name,
              kind: spec.kind as CategoryKind,
              color: spec.color,
              parentId: null,
            },
          });
          byKey.set(parentKey, parent);
          createdParents++;
        } else if (!parent.color) {
          await db.category.update({
            where: { id: parent.id },
            data: { color: spec.color },
          });
        }

        for (const childName of spec.children) {
          const childKey = `${spec.kind}::${parent.id}::${childName.trim().toLowerCase()}`;
          if (!byKey.has(childKey)) {
            const child = await db.category.create({
              data: {
                userId: user.id,
                name: childName,
                kind: spec.kind as CategoryKind,
                color: spec.color,
                parentId: parent.id,
              },
            });
            byKey.set(childKey, child);
            createdChildren++;
          }
        }
      }

      revalidatePath("/");
      revalidatePath("/analytics");
      revalidatePath("/transactions");
      revalidatePath("/subscriptions");
      revalidatePath("/debts");
      revalidatePath("/accounts");

      return NextResponse.json({
        success: true,
        message: `Berhasil menambahkan ${createdParents} kategori utama & ${createdChildren} sub-kategori baru.`,
        data: { createdParents, createdChildren },
      });
    }

    const { name, kind = "EXPENSE", icon, color, parentId } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ success: false, error: "Nama kategori wajib diisi" }, { status: 400 });
    }

    let resolvedParentId: string | null = null;
    let resolvedColor: string | null = color || null;

    if (parentId) {
      const parent = await db.category.findFirst({
        where: { id: parentId, userId: user.id, archivedAt: null },
      });
      if (!parent) {
        return NextResponse.json({ success: false, error: "Kategori induk tidak ditemukan" }, { status: 400 });
      }
      if (parent.parentId) {
        return NextResponse.json(
          { success: false, error: "Sub-kategori hanya mendukung maksimal 2 tingkat (Induk → Sub-Kategori)" },
          { status: 400 }
        );
      }
      if (parent.kind !== kind) {
        return NextResponse.json(
          { success: false, error: "Jenis sub-kategori harus sama dengan kategori induknya" },
          { status: 400 }
        );
      }
      resolvedParentId = parent.id;
      if (!resolvedColor && parent.color) resolvedColor = parent.color;
    }

    const category = await db.category.create({
      data: {
        userId: user.id,
        name: name.trim(),
        kind: kind as CategoryKind,
        parentId: resolvedParentId,
        icon: icon || null,
        color: resolvedColor,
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

    return NextResponse.json({ success: true, data: category });
  } catch (error: any) {
    console.error("POST /api/categories error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to create category" },
      { status: 500 }
    );
  }
}
