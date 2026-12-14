"use client";

import { useActionState, useState } from "react";
import { loginOutlet, type LoginState } from "./actions";

/** Langkah pertama di tablet baru: masuk ke outlet dengan username + password dari Owner. */
export function OutletLoginForm({ canGoBack = false }: { canGoBack?: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginOutlet, {});
  // Dikendalikan sendiri agar username tidak ikut terhapus saat password salah.
  const [username, setUsername] = useState("");
  return (
    <form className="pcard outlet-login" action={action}>
      <div className="eb">LOGIN OUTLET</div>
      <h2>Masuk ke Outlet</h2>
      <p className="hint">Sekali saja di tablet ini. Setelah itu kasir cukup masuk dengan PIN.</p>
      <input name="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username outlet" autoCapitalize="none" autoComplete="username" required />
      <input name="password" type="password" placeholder="Password outlet" autoComplete="current-password" required />
      <div className="err" role="alert">
        {pending ? "Memeriksa…" : state.error}
      </div>
      <button className="btn primary" disabled={pending}>
        Masuk
      </button>
      {canGoBack && (
        <a className="note" href="/login">
          Kembali ke layar PIN
        </a>
      )}
    </form>
  );
}
