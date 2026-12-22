/** Angka singkat untuk sumbu grafik: 150 rb, 1,2 jt. */
export function shortRp(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (v >= 1_000) return `${(v / 1_000).toLocaleString("id-ID", { maximumFractionDigits: 0 })} rb`;
  return String(v);
}

export function niceMax(max: number): number {
  if (max <= 0) return 100_000;
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  return step * 4;
}

/** Garis halus tanpa melewati titik data (monotone cubic), agar tidak pernah turun di bawah 0. */
export function smoothPath(pts: [number, number][]): string {
  if (pts.length < 2) return "";
  const n = pts.length;
  const d = pts.slice(1).map(([x, y], i) => (y - pts[i][1]) / (x - pts[i][0]));
  const m = pts.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  let out = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const h = (x1 - x0) / 3;
    out += `C${(x0 + h).toFixed(1)},${(y0 + m[i] * h).toFixed(1)} ${(x1 - h).toFixed(1)},${(y1 - m[i + 1] * h).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return out;
}

/** Grafik garis penjualan periode ini dibanding periode sebelumnya. */
export function LineChart({
  labels,
  current,
  previous,
  every = 1,
  upTo = labels.length,
}: {
  labels: string[];
  current: number[];
  previous: number[];
  every?: number;
  /** Jumlah titik periode ini yang sudah lewat; sisanya (waktu yang belum terjadi) tidak digambar. */
  upTo?: number;
}) {
  const W = 1000;
  const H = 280;
  const L = 64;
  const R = 28;
  const T = 12;
  const B = 30;
  const max = niceMax(Math.max(...current, ...previous));
  const x = (i: number) => L + (labels.length > 1 ? (i / (labels.length - 1)) * (W - L - R) : 0);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const line = (vals: number[], n = labels.length) => smoothPath(labels.slice(0, n).map((_, i) => [x(i), y(vals[i] ?? 0)]));
  return (
    <svg className="lchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Grafik penjualan">
      {[0, 1, 2, 3, 4].map((k) => {
        const v = (max / 4) * k;
        return (
          <g key={k}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end">
              {shortRp(v)}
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
      <path d={line(previous)} className="prev" />
      <path d={line(current, upTo)} className="cur" />
      {labels.map((l, i) => (
        <circle key={i} cx={x(i)} cy={y(current[i] ?? 0)} r={current[i] && i < upTo ? 3.5 : 0} className="dot">
          <title>{`${l}: Rp ${(current[i] ?? 0).toLocaleString("id-ID")} (sebelumnya Rp ${(previous[i] ?? 0).toLocaleString("id-ID")})`}</title>
        </circle>
      ))}
    </svg>
  );
}
