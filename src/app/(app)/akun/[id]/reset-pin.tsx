"use client";

import { useState, useTransition } from "react";
import { resetPin } from "../actions";

/** Tombol Reset PIN: PIN acak baru ditampilkan sekali agar Admin bisa memberikannya ke kasir. */
export function ResetPin({ id, name }: { id: string; name: string }) {
  const [result, setResult] = useState<{ pin?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="panel reset-pin">
      <div>
        <b>Reset PIN</b>
        <small>Untuk kasir yang lupa PIN. Dibuatkan PIN baru 6 angka secara acak; PIN lama langsung tidak berlaku.</small>
      </div>
      {result?.pin ? (
        <div className="reset-pin-out" role="status">
          PIN baru {name}: <b>{result.pin}</b>
          <small>Catat dan berikan ke {name}. PIN ini hanya ditampilkan sekali; kasir bisa menggantinya sendiri di menu Ganti PIN.</small>
        </div>
      ) : (
        <button
          type="button"
          className="btn ghost"
          disabled={pending}
          onClick={() => {
            if (!confirm(`Reset PIN ${name}? PIN lama tidak bisa dipakai lagi.`)) return;
            start(async () => {
              const r = await resetPin(id);
              setResult(r.ok ? { pin: r.pin } : { error: r.error });
            });
          }}
        >
          {pending ? "Membuat PIN…" : "Reset PIN"}
        </button>
      )}
      {result?.error && <div className="flash bad">{result.error}</div>}
    </div>
  );
}
