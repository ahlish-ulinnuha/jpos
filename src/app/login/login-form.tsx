"use client";

import { useEffect, useState, useTransition } from "react";
import { loadDefaultOutlet, saveDefaultOutlet } from "@/lib/device-outlet";
import { leaveOutlet, loginWithPin } from "./actions";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"];

export function LoginForm({
  outlets,
  signedIn = false,
  outletLoginLink = false,
}: {
  outlets: { id: string; name: string }[];
  signedIn?: boolean;
  /** Ada outlet lain yang memakai login outlet: tampilkan tautan untuk masuk ke sana. */
  outletLoginLink?: boolean;
}) {
  const [outletId, setOutletId] = useState(outlets[0]?.id ?? "");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [defaultId, setDefaultId] = useState<string | null>(null);

  // Outlet default tablet ini (diatur di Printer & Tablet atau tautan di bawah pilihan outlet).
  useEffect(() => {
    const d = loadDefaultOutlet();
    setDefaultId(d);
    if (d && outlets.some((o) => o.id === d)) setOutletId(d);
  }, [outlets]);

  function press(k: string) {
    if (pending) return;
    setError("");
    if (k === "C") return setPin("");
    if (k === "⌫") return setPin((p) => p.slice(0, -1));
    const next = (pin + k).slice(0, 6);
    setPin(next);
    if (next.length === 6) {
      start(async () => {
        const res = await loginWithPin(outletId, next);
        if (res?.error) {
          setError(res.error);
          setPin("");
        }
      });
    }
  }

  return (
    <div className="pcard">
      <div className="eb">POINT OF SALE</div>
      <h2>Masuk ke Kasir</h2>
      {signedIn ? (
        <div className="outlet-in">
          <b>{outlets[0]?.name}</b>
          <button type="button" onClick={() => void leaveOutlet()}>
            Keluar outlet
          </button>
        </div>
      ) : (
        <select aria-label="Outlet" value={outletId} onChange={(e) => setOutletId(e.target.value)}>
          {outlets.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      )}
      {!signedIn && outlets.length > 1 && outletId !== defaultId && (
        <button
          type="button"
          className="note linkish"
          onClick={() => {
            saveDefaultOutlet(outletId);
            setDefaultId(outletId);
          }}
        >
          Jadikan outlet default di tablet ini
        </button>
      )}
      <div className="lbl">PIN kasir</div>
      <div className="dots" aria-label={`${pin.length} dari 6 angka`}>
        {Array.from({ length: 6 }, (_, k) => (
          <i key={k} className={k < pin.length ? "f" : ""} />
        ))}
      </div>
      <div className="err" role="alert">
        {pending ? "Memeriksa PIN…" : error}
      </div>
      <div className="keys">
        {KEYS.map((k) => (
          <button key={k} type="button" onClick={() => press(k)} aria-label={k === "⌫" ? "Hapus satu angka" : k === "C" ? "Hapus PIN" : k}>
            {k}
          </button>
        ))}
      </div>
      {outletLoginLink && (
        <a className="note" href="/login?outlet=1">
          Masuk outlet lain dengan login outlet
        </a>
      )}
      <a className="note" href="/auth/login">
        Login as Administrator
      </a>
      {outlets.length === 0 && <div className="note">Belum ada outlet. Jalankan seed database terlebih dulu.</div>}
    </div>
  );
}
