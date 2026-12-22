import "server-only";
import { db } from "./db";
import { jakartaRange, todayJakarta } from "./dates";
import { reportPeriod } from "./report-query";
import type { Grouping, Metric, ProductLine } from "./product-report";

export type ProductReportParams = {
  dari?: string;
  sampai?: string;
  q?: string;
  kat?: string;
  jenis?: string;
  o?: string;
  g?: string;
  m?: string;
};

/** Baca filter dari alamat halaman. Outlet: kosong = outlet yang sedang dipakai, "semua" = semua outlet. */
export function productReportFilters(sp: ProductReportParams, currentOutletId: string) {
  const { from, to } = reportPeriod(sp);
  return {
    from,
    to,
    q: (sp.q ?? "").trim().slice(0, 60),
    category: sp.kat || "",
    orderType: sp.jenis || "",
    outlet: sp.o === "semua" ? "semua" : sp.o || currentOutletId,
    grouping: (["hari", "minggu", "bulan"].includes(sp.g ?? "") ? sp.g : "hari") as Grouping,
    metric: (sp.m === "jumlah" ? "jumlah" : "penjualan") as Metric,
  };
}

export type ProductReportFilters = ReturnType<typeof productReportFilters>;

/**
 * Item terjual (transaksi lunas, menurut tanggal bayar) dan item refund (transaksi dibatalkan, menurut tanggal
 * batal) dalam periode. Penjualan per produk = jumlah × harga jual, sebelum potongan promo per transaksi.
 */
export async function loadProductLines(f: ProductReportFilters): Promise<ProductLine[]> {
  const range = jakartaRange(f.from, f.to);
  const sale = {
    ...(f.outlet === "semua" ? {} : { outletId: f.outlet }),
    ...(f.orderType ? { orderType: f.orderType } : {}),
  };
  const product = {
    ...(f.category ? { categoryId: f.category } : {}),
    ...(f.q ? { OR: [{ name: { contains: f.q, mode: "insensitive" as const } }, { sku: { contains: f.q, mode: "insensitive" as const } }] } : {}),
  };
  const items = await db.saleItem.findMany({
    where: {
      product,
      sale: { ...sale, OR: [{ status: "PAID", paidAt: range }, { status: "VOID", voidedAt: range }] },
    },
    select: {
      productId: true,
      qty: true,
      price: true,
      sale: { select: { status: true, paidAt: true, voidedAt: true, createdAt: true } },
      product: { select: { name: true, sku: true, cost: true, category: { select: { name: true } } } },
    },
  });
  const day = (d: Date) => todayJakarta(d);
  return items.map((i) => {
    const refund = i.sale.status === "VOID";
    return {
      productId: i.productId,
      name: i.product.name,
      sku: i.product.sku,
      category: i.product.category.name,
      qty: i.qty,
      price: i.price,
      cost: i.product.cost,
      day: day((refund ? i.sale.voidedAt : i.sale.paidAt) ?? i.sale.createdAt),
      refund,
    };
  });
}

/** Alamat dengan filter yang sama, untuk tombol ekspor dan tautan. */
export function productReportQuery(f: ProductReportFilters, currentOutletId: string, extra: Record<string, string> = {}) {
  const p = new URLSearchParams({ dari: f.from, sampai: f.to });
  if (f.q) p.set("q", f.q);
  if (f.category) p.set("kat", f.category);
  if (f.orderType) p.set("jenis", f.orderType);
  if (f.outlet !== currentOutletId) p.set("o", f.outlet);
  if (f.grouping !== "hari") p.set("g", f.grouping);
  if (f.metric !== "penjualan") p.set("m", f.metric);
  for (const [k, v] of Object.entries(extra)) p.set(k, v);
  return p.toString();
}
