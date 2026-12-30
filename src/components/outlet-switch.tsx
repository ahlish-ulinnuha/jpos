"use client";

import { usePathname } from "next/navigation";
import { useTransition } from "react";
import { switchOutletHeader } from "@/app/(app)/switch-outlet-action";
import { useToast } from "./toast";

/** Pilihan outlet di header, hanya tampil bila akun bisa membuka lebih dari satu outlet. */
export function OutletSwitch({ current, outlets }: { current: string; outlets: { id: string; name: string }[] }) {
  const path = usePathname();
  const toast = useToast();
  const [pending, start] = useTransition();
  if (outlets.length < 2) return null;
  return (
    <select
      className="outlet-switch"
      aria-label="Ganti outlet"
      value={current}
      disabled={pending}
      onChange={(e) => {
        const id = e.target.value;
        start(async () => {
          const res = await switchOutletHeader(id, path);
          if (res?.error) toast(res.error);
        });
      }}
    >
      {outlets.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </select>
  );
}
