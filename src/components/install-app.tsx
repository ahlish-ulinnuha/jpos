"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isIos() {
  const ua = navigator.userAgent;
  // iPadOS 13+ melapor sebagai Mac, jadi dicek juga lewat layar sentuh.
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

/** Tombol "Pasang Aplikasi": prompt bawaan di Android/Chrome, petunjuk langkah di iPhone/iPad. */
export function InstallApp({ className }: { className?: string }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios" | "manual">("hidden");
  const [help, setHelp] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (isStandalone()) return;
    setMode(isIos() ? "ios" : "manual");
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
      setMode("prompt");
    };
    const onInstalled = () => setMode("hidden");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (mode === "hidden") return null;

  const click = async () => {
    if (mode === "prompt" && prompt) {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      setPrompt(null);
      if (outcome === "accepted") setMode("hidden");
      else setMode("manual");
      return;
    }
    setHelp(true);
  };

  return (
    <>
      <button type="button" className={className} onClick={click}>
        ⤓ Pasang Aplikasi
      </button>
      {help &&
        createPortal(
          <div className="ov" style={{ zIndex: 30 }} onClick={() => setHelp(false)}>
            <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Pasang JPOS">
              <div className="sh">
                <button aria-label="Tutup" style={{ fontSize: 20 }} onClick={() => setHelp(false)}>
                  ✕
                </button>
                <h3>Pasang JPOS di layar utama</h3>
              </div>
              <div className="sb install-help">
                {mode === "ios" ? (
                  <ol>
                    <li>
                      Buka halaman ini dengan <b>Safari</b>.
                    </li>
                    <li>
                      Tekan tombol <b>Bagikan</b> (kotak dengan panah ke atas).
                    </li>
                    <li>
                      Pilih <b>Tambahkan ke Layar Utama</b>, lalu tekan <b>Tambah</b>.
                    </li>
                    <li>Buka JPOS dari ikon baru di layar utama.</li>
                  </ol>
                ) : (
                  <ol>
                    <li>
                      Buka halaman ini dengan <b>Chrome</b>.
                    </li>
                    <li>
                      Tekan menu <b>⋮</b> di kanan atas.
                    </li>
                    <li>
                      Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>, lalu tekan <b>Instal</b>.
                    </li>
                    <li>Buka JPOS dari ikon baru di layar utama.</li>
                  </ol>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
