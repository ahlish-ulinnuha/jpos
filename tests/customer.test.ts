import { describe, expect, it } from "vitest";
import { matchPointRows, newCustomerCode, normPhone, parseCustomerRows, pointsFor } from "@/lib/customer";
import { receiptText, RECEIPT_WIDTH } from "@/lib/receipt";

// Bentuk file ekspor "Data Pelanggan" majoo: judul dulu, baris kepala, lalu data dan "Powered by" di bawah.
const majoo = [
  ["Data Pelanggan", "", "", "", "", "", "", "", "", "", "Seblak Jagoan"],
  ["", "", "", "", "", "", "", "", "Date Generated 14/12/2026 - 12:46:05 WIB"],
  ["Kode Pelanggan", "Nama Pelanggan", "Jenis Kelamin", "Alamat", "Tanggal Lahir", "Kota", "Email", "No Telepon", "Jumlah Poin Reward", "Saldo Deposit(Rp)", "Grup Pelanggan"],
  ["SE250208J5PG", "Linda", "P", "", "", "", "", "085707865194", "62", "0", ""],
  ["SE250901U385", " Alea ", "p", "-", "", "", "a@b.id", "+62 896-6630-5118", "22", "0", ""],
  ["SE250208J5PG", "Linda lagi", "P", "", "", "", "", "0811", "5", "0", ""],
  ["SE2503265474", "Erika", "X", "", "", "", "", "085707865194", "", "0", ""],
  ["", "", "", "", "", "", "", "", "", "Powered by", ""],
];

describe("customer", () => {
  it("normalises phone numbers to 08...", () => {
    expect(normPhone("+62 812-3456-7890")).toBe("081234567890");
    expect(normPhone("6281234567890")).toBe("081234567890");
    expect(normPhone("81234567890")).toBe("081234567890");
    expect(normPhone("0811")).toBeNull();
    expect(normPhone("")).toBeNull();
  });
  it("reads the majoo export with points", () => {
    const res = parseCustomerRows(majoo);
    if ("error" in res) throw new Error(res.error);
    expect(res.rows).toEqual([
      { code: "SE250208J5PG", name: "Linda", phone: "085707865194", gender: "P", email: null, address: null, points: 62 },
      { code: "SE250901U385", name: "Alea", phone: "089666305118", gender: "P", email: "a@b.id", address: null, points: 22 },
      // Nomor HP yang sudah dipakai pelanggan pertama dikosongkan, poin kosong jadi 0.
      { code: "SE2503265474", name: "Erika", phone: null, gender: null, email: null, address: null, points: 0 },
    ]);
    expect(res.skipped).toBe(1);
  });
  it("rejects files without the customer header", () => {
    expect(parseCustomerRows([["Nama", "Harga"]])).toHaveProperty("error");
  });
  it("gives 1 point per full step of spending, none when turned off", () => {
    expect(pointsFor(25000, 10000)).toBe(2);
    expect(pointsFor(9999, 10000)).toBe(0);
    expect(pointsFor(25000, 0)).toBe(0);
  });
  it("makes new customer codes like JP261214XXXX", () => {
    expect(newCustomerCode(new Date("2026-12-14T05:00:00Z"), () => 0)).toBe("JP261214AAAA");
  });
  it("prints earned points and balance on the receipt", () => {
    const text = receiptText({
      brand: "Seblak Jagoan",
      outlet: "Jagoan Gogorante",
      number: "SBJGGK11797079238",
      date: "14/12/2026 12.00",
      cashier: "Kasir 1",
      orderType: "Dine In",
      customer: "Linda",
      lines: [{ name: "Seblak", qty: 1, price: 25000 }],
      total: 25000,
      payments: [{ method: "Tunai", amount: 25000 }],
      change: 0,
      points: { earned: 2, balance: 1355 },
    });
    expect(text).toContain("POIN +2");
    expect(text).toContain("Total 1.355");
    for (const line of text.split("\n")) expect(line.length).toBeLessThanOrEqual(RECEIPT_WIDTH);
  });
});

describe("matchPointRows", () => {
  const row = (code: string, phone: string | null, points: number) => ({ code, name: code, phone, gender: null, email: null, address: null, points });
  const existing = [
    { id: "a", code: "SE1", phone: "0811", name: "Ana", points: 10 },
    { id: "b", code: "JP1", phone: "0822", name: "Budi", points: 5 },
  ];
  it("cocok dari kode lalu nomor HP, sisanya baru", () => {
    const m = matchPointRows([row("SE1", null, 30), row("SE2", "0822", 7), row("SE3", "0899", 1)], existing);
    expect(m.map((x) => [x.id, x.by, x.old])).toEqual([
      ["a", "code", 10],
      ["b", "phone", 5],
      [null, null, 0],
    ]);
  });
  it("pelanggan yang cocok dari kode tidak direbut baris lain lewat HP", () => {
    const m = matchPointRows([row("SE9", "0811", 1), row("SE1", null, 2)], existing);
    expect(m.map((x) => x.id)).toEqual([null, "a"]);
  });
});
