// `prisma migrate deploy` dengan beberapa kali coba ulang. Database Neon tertidur setelah beberapa menit
// tidak dipakai, dan sambungan pertama saat bangun bisa gagal sehingga build Vercel ikut gagal.
import { spawnSync } from "node:child_process";

const waits = [0, 5, 10, 20, 30];
for (const [i, wait] of waits.entries()) {
  if (wait) {
    console.log(`migrate deploy gagal, coba lagi dalam ${wait} detik (${i + 1}/${waits.length})`);
    await new Promise((r) => setTimeout(r, wait * 1000));
  }
  const res = spawnSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", shell: process.platform === "win32" });
  if (res.status === 0) process.exit(0);
}
process.exit(1);
