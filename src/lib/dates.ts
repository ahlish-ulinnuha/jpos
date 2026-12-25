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

/** Lama waktu singkat: "45 menit", "5 jam 12 menit", "2 hari 3 jam". */
export function fmtDuration(ms: number): string {
  const min = Math.max(0, Math.floor(ms / 60_000));
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (d) return `${d} hari${h ? ` ${h} jam` : ""}`;
  if (h) return `${h} jam${m ? ` ${m} menit` : ""}`;
  return `${m} menit`;
}

/** "baru saja" atau "12 menit lalu". */
export function fmtAgo(ms: number): string {
  return ms < 60_000 ? "baru saja" : `${fmtDuration(ms)} lalu`;
}

/** Nomor panggil ke-`seq` hari ini, berputar 1..max (max 0 = tanpa batas). */
export function callNumberFor(seq: number, max: number): number {
  return max > 0 ? ((seq - 1) % max) + 1 : seq;
}
