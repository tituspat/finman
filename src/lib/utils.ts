import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, parseISO } from "date-fns";
import { id } from "date-fns/locale";

/**
 * Standard utility to merge Tailwind CSS class names
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formats a numeric value (or BigInt) into Indonesian Rupiah (IDR) currency format.
 * Example: 1500000 -> "Rp 1.500.000", -25000 -> "-Rp 25.000"
 */
export function formatIDR(amount: number | bigint | string | null | undefined): string {
  if (amount === null || amount === undefined) return "Rp 0";
  const num = typeof amount === "bigint" ? Number(amount) : typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "Rp 0";

  const isNegative = num < 0;
  const absFormatted = Math.abs(num).toLocaleString("id-ID", {
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  });

  return isNegative ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

/**
 * Formats date into standard Indonesian display format
 * Example: "10 Okt 2026"
 */
export function formatDateID(date: Date | string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "dd MMM yyyy", { locale: id });
}

/**
 * Formats date with time
 * Example: "10 Okt 2026, 14:30"
 */
export function formatDateTimeID(date: Date | string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "dd MMM yyyy, HH:mm", { locale: id });
}

