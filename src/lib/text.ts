/** Inisial untuk tile produk tanpa foto: "Basreng Crunchy" -> "BC" */
export function initials(name: string): string {
  const words = name
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.map((w) => w[0]).join("").slice(0, 3).toUpperCase() || "?";
}
