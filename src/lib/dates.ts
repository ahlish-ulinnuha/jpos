const TZ = "Asia/Jakarta";

/** Tanggal hari ini di Jakarta dalam format YYYY-MM-DD. */
export function todayJakarta(now = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: TZ });
}

export function isDateString(v: string | undefined): v is string {
  return !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00+07:00`));
}

/** Rentang [awal hari `from`, awal hari setelah `to`) dalam waktu Jakarta. */
export function jakartaRange(from: string, to: string): { gte: Date; lt: Date } {
  const gte = new Date(`${from}T00:00:00+07:00`);
  const lt = new Date(`${to}T00:00:00+07:00`);
  lt.setUTCDate(lt.getUTCDate() + 1);
  return { gte, lt };
}

export function jakartaHour(d: Date): number {
  return Number(d.toLocaleString("en-US", { timeZone: TZ, hour: "2-digit", hour12: false })) % 24;
}

export function fmtDateTime(d: Date): string {
  return d.toLocaleString("id-ID", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function fmtDate(v: string): string {
  return new Date(`${v}T00:00:00+07:00`).toLocaleDateString("id-ID", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

/** Tanggal & jam singkat untuk struk: "11/12/26 19.39". */
export function fmtShort(d: Date): string {
  return d.toLocaleString("id-ID", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");
}

/** Tanggal & jam panjang untuk laporan: "13 Des 2026, 10:08". */
export function fmtLong(d: Date): string {
  const date = d.toLocaleDateString("id-ID", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, "");
  const time = d.toLocaleTimeString("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).replace(".", ":");
  return `${date}, ${time}`;
}
