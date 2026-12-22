"use client";

import { useState } from "react";
import { niceMax, shortRp, smoothPath } from "./line-chart";

export const SERIES_COLORS = ["#3fbf9b", "#ee7b30", "#3b82f6", "#6d32d6", "#e3c21c", "#d6336c", "#0f766e", "#8a5a44"];

/** Grafik garis beberapa produk sekaligus; legenda di bawah bisa menyembunyikan garis (tombol ×). */
export function MultiLineChart({
  labels,
  series,
  money = true,
}: {
  labels: string[];
  series: { name: string; values: number[] }[];
  /** true = sumbu Rupiah, false = jumlah. */
  money?: boolean;
}) {
  const [hidden, setHidden] = useState<string[]>([]);
  const shown = series.map((s, i) => ({ ...s, color: SERIES_COLORS[i % SERIES_COLORS.length] })).filter((s) => !hidden.includes(s.name));
  const W = 1000;
  const H = 300;
  const L = 72;
  const R = 28;
  const T = 14;
  const B = 32;
  const max = money ? niceMax(Math.max(0, ...shown.flatMap((s) => s.values))) : Math.max(4, Math.ceil(Math.max(0, ...shown.flatMap((s) => s.values)) / 4) * 4);
  const one = labels.length === 1;
  const x = (i: number) => (one ? (L + W - R) / 2 : L + (i / Math.max(1, labels.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const every = Math.max(1, Math.ceil(labels.length / 12));
  const fmt = (v: number) => (money ? (v ? `Rp ${shortRp(v)}` : "0") : v.toLocaleString("id-ID"));
  return (
    <div className="mchart">
      <svg className="lchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Grafik penjualan produk">
        {[0, 1, 2, 3, 4].map((k) => {
          const v = (max / 4) * k;
          return (
            <g key={k}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" />
              <text x={L - 8} y={y(v) + 4} textAnchor="end">
                {fmt(v)}
              </text>
            </g>
          );
        })}
        {labels.map((l, i) =>
          i % every === 0 ? (
            <text key={i} x={x(i)} y={H - 8} textAnchor="middle">
              {l}
            </text>
          ) : null,
        )}
        {shown.map((s) => (
          <g key={s.name}>
            {!one && <path d={smoothPath(s.values.map((v, i) => [x(i), y(v)]))} style={{ stroke: s.color }} />}
            {s.values.map((v, i) =>
              one || v ? (
                <circle key={i} cx={x(i)} cy={y(v)} r={5} fill="#fff" stroke={s.color} strokeWidth={3}>
                  <title>{`${s.name} · ${labels[i]}: ${money ? `Rp ${v.toLocaleString("id-ID")}` : `${v.toLocaleString("id-ID")} terjual`}`}</title>
                </circle>
              ) : null,
            )}
          </g>
        ))}
      </svg>
      {series.length > 0 && (
        <div className="mlegend">
          {series.map((s, i) => {
            const off = hidden.includes(s.name);
            return (
              <button
                key={s.name}
                type="button"
                className={off ? "off" : ""}
                onClick={() => setHidden((h) => (off ? h.filter((n) => n !== s.name) : [...h, s.name]))}
                title={off ? "Tampilkan" : "Sembunyikan"}
              >
                <i style={{ background: SERIES_COLORS[i % SERIES_COLORS.length] }} />
                <span title={s.name}>{s.name}</span>
                <b aria-hidden>{off ? "+" : "×"}</b>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
