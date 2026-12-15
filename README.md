# JPOS · Jagoan Point of Sale

Aplikasi kasir berbasis web untuk **Seblak Jagoan**, dipakai di tablet Android (mode landscape) dan bisa dipasang seperti aplikasi (PWA).

## Fitur yang sudah ada

- Login dengan PIN 6 angka per staf. Owner bisa mengaktifkan **login outlet** (menu Outlet): tablet baru masuk sekali dengan username + password outlet, baru kasir masuk dengan PIN. Owner juga mengubah nama outlet, nama usaha, tagline, dan alamat di menu Outlet.
- **Multi outlet** (menu Outlet): Owner menambah outlet dan pindah antar outlet. Transaksi, shift, akun kasir, stok, dan laporan terpisah per outlet; produk, harga, kategori, dan pelanggan dipakai bersama. Owner bisa masuk di semua outlet, kasir hanya di outletnya.
- **Tampil Produk**: sembunyikan produk yang sedang habis dari layar Kasir per outlet, lalu tampilkan lagi. Owner selalu bisa; Kasir hanya bila diizinkan Owner di Pengaturan.
- Layar **Kasir**: kategori, grid produk, cari (minimal 3 huruf), scan barcode (scanner mengetik SKU lalu Enter), keranjang, Jenis Order (Dine In, Take Away, Grab Food, Shopee Food, GoFood, DO, Pickup), nama pembeli (wajib diisi sebelum Simpan atau Bayar), pilihan **Kuah**, **Rasa**, dan **Level pedas** (termasuk level tulis sendiri). Level 1–3 gratis; Level 4 ke atas otomatis menambah item **Level++** (Rp 1.000, Level 5 = 2x, dst; harga diubah di Produk). Transaksi hanya bisa dilakukan setelah **Buka Kasir**.
- **Simpan** order dan buka lagi dari **Daftar Order** (nomor invoice `SBJ<kode outlet><kode kasir><unix timestamp>`, contoh `SBJGGK11797079238`). Order tersimpan yang sedang dibuka di satu tablet dikunci 10 menit agar tidak diubah dari tablet lain.
- **Multi kasir**: Owner mengelola akun kasir (nama, kode 2 huruf/angka seperti K1, PIN unik) di **Akun Kasir**. Semua kasir memakai satu shift (Buka Kasir sekali); tablet terkunci kembali ke layar PIN setelah tidak dipakai (default 5 menit, diatur di Pengaturan). Tutup Kasir menampilkan rekap per kasir.
- **Pembayaran**: Tunai (uang pas & pecahan cepat, nominal lain, kembalian), Nontunai (EDC), Transfer, QRIS, Komplimen, split payment, catatan. Harga selalu dihitung ulang di server.
- **Struk 58mm** (32 kolom, item ditulis `2x Nama Produk` dengan total di kanan) dicetak langsung ke printer Bluetooth RPP02 (Web Bluetooth), atau lewat aplikasi **RawBT** sebagai cadangan. Bisa cetak otomatis setelah bayar. Kepala dan kaki struk, serta kategori yang dicetak di bagian sendiri (misal Minuman), diatur Owner di **Pengaturan**.
- Data awal dari aplikasi kasir lama: 12 kategori + 392 produk + pilihan kuah & level pedas (`prisma/data/`).

- **Produk** & **Kategori** (khusus Owner): cari, tambah, ubah harga jual/modal, tampil di menu, favorit, dan **foto produk** (diperkecil otomatis di tablet, disimpan di database, tampil di layar Kasir). Kasir juga bisa mengatur foto lewat menu **Foto Produk** (hanya foto, tanpa akses harga).
- **Inventori** (khusus Owner): pilih produk yang dipantau, stok masuk, penyesuaian hasil hitung dengan alasan, riwayat stok, tanda stok menipis.

- **Buka/Tutup Kasir**: modal awal, uang seharusnya di laci (modal + tunai setelah kembalian), hasil hitung, selisih, riwayat. Tutup kasir dicegah bila masih ada order di Daftar Order (kecuali dicentang).
- **Penjualan**: daftar transaksi per tanggal, cari nomor/pelanggan, detail, cetak ulang struk, batalkan transaksi dengan alasan (khusus Owner, stok yang dipantau dikembalikan).
- **Laporan** (khusus Owner): penjualan, transaksi, rata-rata, item terjual, laba kotor (dari produk yang punya harga modal), per metode bayar, per jenis order, per jam, produk terlaris, unduh CSV.

- **Pelanggan**: daftar pelanggan dan saldo poin, cari nama/nomor HP, tambah/ubah (poin hanya Owner), impor dari file ekspor Data Pelanggan majoo (.xlsx). Di kasir, pelanggan terdaftar bisa dipilih atau didaftarkan; poin bertambah sesuai Pengaturan (Rp sekian = 1 poin), tercetak di struk, dan ditarik lagi bila transaksi dibatalkan. Data pelanggan tidak disimpan di repo.

Berikutnya (v2): tukar poin, promo, kupon, deposit, absensi, pengaturan outlet.

## Printer struk (RPP02)

Pengaturan ada di menu **Printer** dan disimpan per tablet.

- **Langsung (Bluetooth)**: di Chrome Android, nyalakan Bluetooth dan Lokasi, buka menu Printer, tekan **Hubungkan Printer** dan pilih RPP02, lalu **Tes Cetak**. Cara ini memakai Bluetooth Low Energy, jadi printer harus mendukung BLE. Bila Chrome lupa izinnya setelah dimuat ulang, tekan **Hubungkan Printer** di layar struk.
- **Lewat RawBT** (cadangan untuk printer Bluetooth klasik): pasang RawBT dari Play Store, pilih printer di RawBT, lalu pilih mode RawBT di menu Printer.
- **Cetak otomatis**: struk dan/atau cetakan dapur langsung tercetak setelah bayar, bisa dinyalakan/dimatikan di menu Printer.

## Pasang online (Vercel + Neon)

1. Buat database di [Neon](https://neon.tech), region **Singapore**, lalu salin connection string yang **tanpa** `-pooler`.
2. Import repo ini di [Vercel](https://vercel.com/new) dan isi Environment Variables: `DATABASE_URL` (dari Neon), `AUTH_SECRET` (string acak panjang), `SEED_OWNER_PIN`, `SEED_KASIR_PIN`.
3. Deploy. Script `vercel-build` otomatis menjalankan migrasi, mengisi data awal hanya bila database masih kosong, lalu build. Region server diatur ke Singapura di `vercel.json`.

## Teknologi

Next.js 15 (App Router) + TypeScript, PostgreSQL + Prisma, sesi login dengan cookie bertanda tangan (`jose`), font Nunito Sans & Fira Sans yang disimpan lokal (tetap tampil tanpa internet). Tes dengan Vitest.

## Menjalankan di komputer

Butuh Node.js 22 dan PostgreSQL 16 (atau Docker).

```bash
cp .env.example .env          # lalu isi AUTH_SECRET dengan string acak panjang
docker compose up -d          # menjalankan PostgreSQL lokal (lewati jika sudah punya)
npm install
npm run db:migrate            # membuat tabel
npm run db:seed               # mengisi outlet, akun, kategori, produk
npm run dev                   # buka http://localhost:3000
```

Akun awal dari seed (ganti PIN-nya lewat `.env` sebelum seed):

| Akun    | Peran | PIN awal |
| ------- | ----- | -------- |
| Owner   | Owner | `123456` |
| Kasir 1 | Kasir | `111111` |

Buka dari tablet di jaringan yang sama: `npm run build && npm start`, lalu akses `http://<ip-komputer>:3000`.

## Perintah lain

| Perintah            | Kegunaan                         |
| ------------------- | -------------------------------- |
| `npm test`          | Menjalankan unit test            |
| `npm run lint`      | Memeriksa gaya kode              |
| `npm run typecheck` | Memeriksa tipe TypeScript        |
| `npm run db:deploy` | Menjalankan migrasi di produksi  |

## Struktur

```
prisma/schema.prisma   skema database (outlet, user, kategori, produk, shift, penjualan, pembayaran, stok)
prisma/seed.ts         pengisian data awal dari prisma/data/*.csv
src/app/login          halaman login PIN
src/app/(app)/kasir    layar kasir
src/lib                format rupiah, keranjang, sesi, parser CSV
tests/                 unit test
```
