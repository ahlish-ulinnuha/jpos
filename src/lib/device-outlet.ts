/** Outlet yang langsung terpilih di layar login PIN, disimpan per tablet (localStorage). */
const KEY = "jpos.defaultOutlet";

export function loadDefaultOutlet(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveDefaultOutlet(id: string | null) {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    // Mode privat atau penyimpanan penuh: abaikan, login tetap bisa memilih outlet manual.
  }
}
