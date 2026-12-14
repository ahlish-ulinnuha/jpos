"use client";

import { useRef, useState } from "react";

const MAX_SIDE = 480;

/** Perkecil foto di tablet (maks 480px, JPEG) sebelum dikirim, supaya cepat dan hemat kuota. */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function PhotoField({ current }: { current: string | null }) {
  const [preview, setPreview] = useState<string | null>(current);
  const [data, setData] = useState("");
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      const url = await shrink(file);
      setData(url);
      setPreview(url);
      setRemoved(false);
    } catch {
      setError("Foto tidak bisa dibaca, coba foto lain");
    }
  }

  return (
    <div className="full photo-field">
      <span className="lbl">Foto produk</span>
      <div className="photo-row">
        <div className="photo-box">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview ? <img src={preview} alt="Foto produk" /> : <span>Belum ada foto</span>}
        </div>
        <div className="photo-acts">
          <button type="button" className="btn ghost" onClick={() => input.current?.click()}>
            {preview ? "Ganti foto" : "Pilih / ambil foto"}
          </button>
          {preview && (
            <button
              type="button"
              className="btn ghost"
              style={{ color: "#b42318" }}
              onClick={() => {
                setPreview(null);
                setData("");
                setRemoved(!!current);
                if (input.current) input.current.value = "";
              }}
            >
              Hapus foto
            </button>
          )}
          <small>Foto tampil di layar Kasir. Otomatis diperkecil, jadi foto dari kamera tablet langsung bisa dipakai.</small>
          {error && <small style={{ color: "#b42318" }}>{error}</small>}
        </div>
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      <input type="hidden" name="photo" value={data} />
      <input type="hidden" name="photoRemove" value={removed ? "1" : ""} />
    </div>
  );
}
