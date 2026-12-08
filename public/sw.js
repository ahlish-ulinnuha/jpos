// Service worker minimal agar JPOS bisa dipasang sebagai aplikasi.
// Tidak menyimpan cache: semua permintaan tetap langsung ke server.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
