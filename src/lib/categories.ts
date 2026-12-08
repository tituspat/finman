export interface CategoryNode {
  id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
  parentId?: string | null;
  icon?: string | null;
  color?: string | null;
}

export interface CategoryTreeParent extends CategoryNode {
  children: CategoryNode[];
}

export interface CategorySelectOption {
  value: string;
  label: string;
  subtitle?: string;
  badge?: string;
  dotColor?: string;
}

export const CATEGORY_COLOR_PALETTE = [
  "#10b981", // Emerald
  "#f43f5e", // Rose
  "#ec4899", // Pink
  "#f97316", // Orange
  "#eab308", // Amber
  "#3b82f6", // Blue
  "#06b6d4", // Cyan
  "#8b5cf6", // Purple
  "#14b8a6", // Teal
  "#64748b", // Slate
];

/**
 * Organizes a flat list of categories into a 2-level Parent -> Children tree.
 */
export function buildCategoryTree(
  categories: CategoryNode[],
  kind?: "INCOME" | "EXPENSE"
): CategoryTreeParent[] {
  const filtered = kind ? categories.filter((c) => c.kind === kind) : categories;
  const byId = new Map<string, CategoryNode>();
  for (const c of filtered) byId.set(c.id, c);

  const parentsMap = new Map<string, CategoryTreeParent>();
  const orphanChildren: CategoryNode[] = [];

  // First pass: register top-level parents
  for (const c of filtered) {
    if (!c.parentId || !byId.has(c.parentId)) {
      parentsMap.set(c.id, { ...c, children: [] });
    }
  }

  // Second pass: attach children to their parent
  for (const c of filtered) {
    if (c.parentId && parentsMap.has(c.parentId)) {
      parentsMap.get(c.parentId)!.children.push(c);
    } else if (c.parentId && !parentsMap.has(c.parentId)) {
      orphanChildren.push(c);
    }
  }

  // Any orphans (e.g. parent was archived) appear cleanly as top-level
  for (const o of orphanChildren) {
    if (!parentsMap.has(o.id)) {
      parentsMap.set(o.id, { ...o, children: [] });
    }
  }

  const parents = Array.from(parentsMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name, "id")
  );
  for (const p of parents) {
    p.children.sort((a, b) => a.name.localeCompare(b.name, "id"));
  }

  return parents;
}

/**
 * Formats categories as searchable CustomSelect options preserving Parent -> Sub-category grouping.
 */
export function buildCategorySelectOptions(
  categories: CategoryNode[],
  kind?: "INCOME" | "EXPENSE"
): CategorySelectOption[] {
  const tree = buildCategoryTree(categories, kind);
  const options: CategorySelectOption[] = [];

  for (const parent of tree) {
    const fallbackColor = parent.kind === "INCOME" ? "#10b981" : "#f43f5e";
    const parentColor = parent.color || fallbackColor;

    options.push({
      value: parent.id,
      label: parent.name,
      badge: parent.children.length > 0 ? "Utama" : undefined,
      dotColor: parentColor,
    });

    for (const child of parent.children) {
      options.push({
        value: child.id,
        label: `${parent.name} › ${child.name}`,
        subtitle: `Sub-kategori ${parent.name}`,
        dotColor: child.color || parentColor,
      });
    }
  }

  return options;
}

/**
 * Returns a human-readable category path ("Parent › Child" or "Parent").
 */
export function formatCategoryDisplayName(
  category: { name: string; parent?: { name: string } | null } | null | undefined
): string {
  if (!category) return "Lainnya";
  if (category.parent?.name) {
    return `${category.parent.name} › ${category.name}`;
  }
  return category.name;
}

export interface RecommendedCategorySpec {
  name: string;
  kind: "INCOME" | "EXPENSE";
  color: string;
  children: string[];
}

/**
 * Recommended Indonesian Personal Finance Category & Sub-Category Preset
 * (100% database-seeded on demand, fully editable & archivable by the user).
 */
export const RECOMMENDED_CATEGORY_TREE: RecommendedCategorySpec[] = [
  // EXPENSE — NEEDS
  {
    name: "Makan & Minum",
    kind: "EXPENSE",
    color: "#f97316",
    children: ["Makan Harian", "Kopi & Jajan", "Pesan Antar (Food Delivery)", "Bahan Masak"],
  },
  {
    name: "Kost & Utilitas",
    kind: "EXPENSE",
    color: "#3b82f6",
    children: ["Sewa Kost / Tempat Tinggal", "Listrik & Air", "Internet & Pulsa"],
  },
  {
    name: "Transportasi",
    kind: "EXPENSE",
    color: "#06b6d4",
    children: ["Ojol (Grab / Gojek)", "E-Money & Tol", "Bensin & Parkir", "Servis Kendaraan"],
  },
  {
    name: "Kebutuhan Harian",
    kind: "EXPENSE",
    color: "#14b8a6",
    children: ["Minimarket & Groceries", "Laundry & Kebersihan", "Perawatan Diri"],
  },
  {
    name: "Kesehatan",
    kind: "EXPENSE",
    color: "#10b981",
    children: ["Obat & Vitamin", "Dokter & Klinik", "BPJS & Asuransi"],
  },
  {
    name: "Keluarga & Donasi",
    kind: "EXPENSE",
    color: "#eab308",
    children: ["Orang Tua & Keluarga", "Zakat & Sedekah", "Kondangan & Sosial"],
  },

  // EXPENSE — WANTS & RELASI
  {
    name: "Pacar / Pasangan",
    kind: "EXPENSE",
    color: "#ec4899",
    children: ["Kencan & Makan Bareng", "Kado & Kejutan", "Jalan & Hiburan Bareng", "Transfer / Bantuan Pacar"],
  },
  {
    name: "Belanja & Gaya Hidup",
    kind: "EXPENSE",
    color: "#f43f5e",
    children: ["E-Commerce & Shopee", "Pakaian & Aksesoris", "Hobi & Hiburan", "Nongkrong Teman"],
  },
  {
    name: "Langganan Digital",
    kind: "EXPENSE",
    color: "#8b5cf6",
    children: ["Cloud & AI (Google)", "Musik & Streaming (Spotify)", "Aplikasi & Software"],
  },

  // EXPENSE — DEBT & FEES
  {
    name: "Cicilan & Utang",
    kind: "EXPENSE",
    color: "#e11d48",
    children: ["Cicilan PayLater", "Cicilan Kartu Kredit", "Pinjaman Lainnya"],
  },
  {
    name: "Biaya Admin & Bunga",
    kind: "EXPENSE",
    color: "#64748b",
    children: ["Admin Rekening Bank", "Biaya Transfer & Top-Up", "Bunga & Biaya Layanan PayLater"],
  },

  // INCOME
  {
    name: "Gaji Bulanan",
    kind: "INCOME",
    color: "#10b981",
    children: ["Gaji Pokok", "Tunjangan & Uang Makan", "Bonus & THR"],
  },
  {
    name: "Pemasukan Lainnya",
    kind: "INCOME",
    color: "#3b82f6",
    children: ["Freelance & Proyek", "Cashback & Refund", "Dividen & Bunga"],
  },
];
