"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/toast";
import { loadDefaultOutlet, saveDefaultOutlet } from "@/lib/device-outlet";

/** Pilih outlet yang langsung muncul di layar login PIN tablet ini. */
export function DefaultOutlet({ outlets }: { outlets: { id: string; name: string }[] }) {
  const toast = useToast();
  const [value, setValue] = useState<string | null>(null);
  useEffect(() => setValue(loadDefaultOutlet() ?? ""), []);
  if (value === null) return null;
  return (
    <div className="form" style={{ gridTemplateColumns: "1fr", marginBottom: 18 }}>
      <label>
        Outlet default saat login
        <select
          value={outlets.some((o) => o.id === value) ? value : ""}
          onChange={(e) => {
            setValue(e.target.value);
            saveDefaultOutlet(e.target.value || null);
            toast(e.target.value ? `Login tablet ini langsung ke ${outlets.find((o) => o.id === e.target.value)?.name}` : "Outlet default dihapus");
          }}
        >
          <option value="">Tidak ada (outlet pertama)</option>
          {outlets.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <small>Outlet ini langsung terpilih di layar PIN tablet ini, jadi kasir tinggal mengetik PIN. Outlet lain tetap bisa dipilih manual.</small>
      </label>
    </div>
  );
}
