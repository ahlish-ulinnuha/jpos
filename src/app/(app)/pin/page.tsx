import { requireSession } from "@/lib/auth";
import { Flash, type FlashParams } from "@/components/flash";
import { changeMyPin } from "./actions";

export default async function GantiPinPage({ searchParams }: { searchParams: FlashParams }) {
  const session = await requireSession();
  const sp = await searchParams;
  const pinInput = { type: "password", inputMode: "numeric", pattern: "\\d{6}", maxLength: 6, required: true, placeholder: "6 angka" } as const;
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Ganti PIN</h1>
          <p>PIN login untuk {session.name}</p>
        </div>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <form className="form" style={{ gridTemplateColumns: "1fr", maxWidth: 420 }} action={changeMyPin} autoComplete="off">
        <label>
          PIN lama
          <input name="oldPin" autoComplete="current-password" {...pinInput} />
        </label>
        <label>
          PIN baru
          <input name="pin" autoComplete="new-password" {...pinInput} />
        </label>
        <label>
          Ulangi PIN baru
          <input name="pin2" autoComplete="new-password" {...pinInput} />
        </label>
        <small>Jangan pakai PIN yang mudah ditebak seperti 000000 atau 123456. Lupa PIN? Minta Admin melakukan Reset PIN di menu Akun Kasir.</small>
        <div className="actions">
          <button className="btn primary" type="submit">
            Simpan PIN Baru
          </button>
        </div>
      </form>
    </div>
  );
}
