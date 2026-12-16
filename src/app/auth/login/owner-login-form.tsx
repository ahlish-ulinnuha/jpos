"use client";

import { useActionState, useState } from "react";
import { loginOwnerEmail, type LoginState } from "@/app/login/actions";

export function OwnerLoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginOwnerEmail, {});
  // Dikendalikan sendiri agar email tidak ikut terhapus saat kata sandi salah.
  const [email, setEmail] = useState("");
  const [show, setShow] = useState(false);
  const [forgot, setForgot] = useState(false);
  return (
    <form className="pcard outlet-login owner-login" action={action}>
      <div className="eb">LOGIN ADMINISTRATOR</div>
      <h2>Masuk</h2>
      <label className="lbl" htmlFor="email">
        Email
      </label>
      <input id="email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" autoCapitalize="none" autoComplete="email" required />
      <label className="lbl" htmlFor="password">
        Kata Sandi
      </label>
      <div className="pw">
        <input id="password" name="password" type={show ? "text" : "password"} placeholder="Kata sandi" autoComplete="current-password" required />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} aria-pressed={show}>
          {show ? (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A10 10 0 0112 5c5 0 9 4.5 10 7-.4 1-1.3 2.4-2.6 3.7M6.1 6.1C4 7.5 2.6 9.6 2 12c1 2.5 5 7 10 7 1.6 0 3-.4 4.3-1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
      <button type="button" className="forgot" onClick={() => setForgot((v) => !v)}>
        Lupa kata sandi?
      </button>
      {forgot && <p className="hint">Masuk dengan PIN Owner di layar kasir, lalu buka menu Akun untuk mengganti kata sandi.</p>}
      <div className="err" role="alert">
        {pending ? "Memeriksa…" : state.error}
      </div>
      <button className="btn primary" disabled={pending}>
        Masuk
      </button>
      <a className="note" href="/login">
        Masuk dengan PIN kasir
      </a>
    </form>
  );
}
