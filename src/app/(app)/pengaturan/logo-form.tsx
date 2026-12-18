"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useToast } from "@/components/toast";
import { LOGO_MAX_HEIGHT, LOGO_SIZES, rasterize, toBase64, type ReceiptLogoView } from "@/lib/logo";
import { deleteReceiptLogo, saveReceiptLogo } from "./actions";

/**
 * Unggah logo struk: gambar diperkecil ke lebar pilihan, diubah jadi hitam-putih di browser, lalu disimpan.
 * Pratinjau menampilkan hasil hitam-putih persis seperti yang akan dicetak printer.
 */
export function LogoForm({ current }: { current: ReceiptLogoView | null }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [width, setWidth] = useState(current?.width ?? 240);
  const [threshold, setThreshold] = useState(160);
  const [dither, setDither] = useState(false);
  const [result, setResult] = useState<ReceiptLogoView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const router = useRouter();

  function pick(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Pilih file gambar (PNG atau JPG)");
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => setImg(el);
    el.onerror = () => setError("Gambar tidak bisa dibaca");
    el.src = url;
  }

  // Hitung ulang hasil hitam-putih setiap kali gambar atau pilihan berubah.
  useEffect(() => {
    if (!img) return setResult(null);
    const w = width;
    const h = Math.max(1, Math.min(LOGO_MAX_HEIGHT, Math.round((img.naturalHeight / img.naturalWidth) * w)));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const bits = rasterize(ctx.getImageData(0, 0, w, h).data, w, h, threshold, dither);
    // Gambar pratinjau dari titik hitam-putih.
    const out = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const on = bits[(i / w | 0) * (w / 8) + ((i % w) >> 3)] & (0x80 >> (i % w & 7));
      out.data.set(on ? [0, 0, 0, 255] : [255, 255, 255, 255], i * 4);
    }
    ctx.putImageData(out, 0, 0);
    setResult({ width: w, height: h, bits: toBase64(bits), png: canvas.toDataURL("image/png") });
  }, [img, width, threshold, dither]);

  function save() {
    if (!result) return;
    start(async () => {
      const res = await saveReceiptLogo(result);
      if (!res.ok) return setError(res.error);
      toast("Logo struk disimpan");
      setImg(null);
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    });
  }

  function remove() {
    if (!window.confirm("Hapus logo dari struk?")) return;
    start(async () => {
      await deleteReceiptLogo();
      toast("Logo struk dihapus");
      router.refresh();
    });
  }

  const shown = result ?? current;
  return (
    <div className="form logo-form">
      <div className="full">
        <b>Logo struk</b>
        <small>
          Dicetak hitam-putih di atas struk (tidak di cetakan dapur). Pakai logo dengan latar putih atau transparan supaya hasilnya
          bersih.
        </small>
      </div>
      <label className="full">
        {current ? "Ganti logo" : "Pilih gambar logo"}
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {img && (
        <>
          <label>
            Ukuran
            <select value={width} onChange={(e) => setWidth(Number(e.target.value))}>
              {LOGO_SIZES.map((s) => (
                <option key={s.width} value={s.width}>
                  {s.label} ({Math.round((s.width / 384) * 48)} mm)
                </option>
              ))}
            </select>
          </label>
          <label>
            Ketebalan
            <input type="range" min={40} max={240} step={5} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
            <small>Geser ke kanan bila logo terlalu tipis, ke kiri bila terlalu hitam.</small>
          </label>
          <label className="check full">
            <input type="checkbox" checked={dither} onChange={(e) => setDither(e.target.checked)} /> Mode foto (gradasi diganti titik-titik)
          </label>
        </>
      )}
      {error && (
        <div className="flash bad full" role="alert">
          {error}
        </div>
      )}
      {shown && (
        <div className="full logo-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shown.png} alt="Pratinjau logo struk" style={{ width: shown.width / 2 }} />
          <small>{result ? "Pratinjau hasil cetak (belum disimpan)" : "Logo yang dipakai sekarang"}</small>
        </div>
      )}
      <div className="actions full">
        {current && !result && (
          <button type="button" className="btn ghost" onClick={remove} disabled={busy} style={{ color: "#b42318" }}>
            Hapus Logo
          </button>
        )}
        {result && (
          <button type="button" className="btn primary" onClick={save} disabled={busy}>
            {busy ? "Menyimpan…" : "Simpan Logo"}
          </button>
        )}
      </div>
    </div>
  );
}
