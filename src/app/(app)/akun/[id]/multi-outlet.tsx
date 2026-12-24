/** Pilihan kasir satu outlet atau multi outlet. Bagian ini disembunyikan CSS bila peran Admin dipilih. */
export function MultiOutlet({ home, others, isNew }: { home: string; others: { id: string; name: string; checked: boolean }[]; isNew: boolean }) {
  const multi = others.some((o) => o.checked);
  return (
    <fieldset className="full kasir-only">
      <legend className="ptitle">Outlet kasir</legend>
      <label className="check">
        <input type="radio" name="outletMode" value="single" defaultChecked={!multi} /> Satu outlet saja ({home})
      </label>
      <label className="check">
        <input type="radio" name="outletMode" value="multi" defaultChecked={multi} /> Multi outlet
      </label>
      <div className="multi-outlets">
        <label className="check">
          <input type="checkbox" checked disabled /> {home} (outlet asal)
        </label>
        {others.map((o) => (
          <label className="check" key={o.id}>
            <input type="checkbox" name="extraOutlet" value={o.id} defaultChecked={o.checked} /> {o.name}
          </label>
        ))}
        <div className="note" style={{ textAlign: "left" }}>
          Kasir bisa login dengan PIN yang sama di outlet yang dicentang. Penjualan dan shift tercatat di outlet tempat ia login.
          {!isNew && " Saat menambah outlet, isi PIN baru supaya PIN dipastikan tidak sama dengan kasir di outlet itu."}
        </div>
      </div>
    </fieldset>
  );
}
