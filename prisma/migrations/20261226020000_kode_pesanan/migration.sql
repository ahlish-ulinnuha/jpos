-- Judul lama "Nomor Group" yang tersimpan di Pengaturan dikembalikan ke bawaan (sekarang "KODE PESANAN").
UPDATE "Outlet" SET "callTitle" = NULL WHERE UPPER(TRIM("callTitle")) = 'NOMOR GROUP';
