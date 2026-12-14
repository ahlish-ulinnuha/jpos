/**
 * Pembaca .xlsx kecil untuk browser: ambil sheet pertama sebagai tabel teks. Cukup untuk file ekspor majoo
 * (teks dan angka, tanpa rumus). Tanpa pustaka tambahan: file zip dibuka dengan DecompressionStream.
 */

type ZipEntry = { name: string; method: number; size: number; offset: number };

function zipEntries(buf: ArrayBuffer): ZipEntry[] {
  const v = new DataView(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("File bukan .xlsx");
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out: ZipEntry[] = [];
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error("File .xlsx rusak");
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const offset = v.getUint32(p + 42, true);
    out.push({ name: dec.decode(new Uint8Array(buf, p + 46, nameLen)), method, size, offset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function readEntry(buf: ArrayBuffer, e: ZipEntry): Promise<string> {
  const v = new DataView(buf);
  const start = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true);
  const data = new Uint8Array(buf, start, e.size);
  if (e.method === 0) return new TextDecoder().decode(data);
  if (e.method !== 8) throw new Error("Format kompresi .xlsx tidak didukung");
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Response(stream).text();
}

const colIndex = (ref: string) => {
  const letters = ref.match(/^[A-Z]+/)?.[0] ?? "A";
  return [...letters].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
};

const textOf = (el: Element) =>
  Array.from(el.getElementsByTagName("t"))
    .map((t) => t.textContent ?? "")
    .join("");

/** Sheet pertama sebagai baris-baris teks. */
export async function readXlsx(buf: ArrayBuffer): Promise<string[][]> {
  const entries = zipEntries(buf);
  const find = (name: string) => entries.find((e) => e.name === name);
  const parse = (xml: string) => new DOMParser().parseFromString(xml, "application/xml");

  const ssEntry = find("xl/sharedStrings.xml");
  const shared = ssEntry ? Array.from(parse(await readEntry(buf, ssEntry)).getElementsByTagName("si")).map(textOf) : [];
  const sheet =
    find("xl/worksheets/sheet1.xml") ??
    entries.filter((e) => /^xl\/worksheets\/[^/]+\.xml$/.test(e.name)).sort((a, b) => a.name.localeCompare(b.name))[0];
  if (!sheet) throw new Error("Sheet tidak ditemukan di file");

  const doc = parse(await readEntry(buf, sheet));
  return Array.from(doc.getElementsByTagName("row")).map((row) => {
    const cells: string[] = [];
    for (const c of Array.from(row.getElementsByTagName("c"))) {
      const t = c.getAttribute("t");
      const raw = c.getElementsByTagName("v")[0]?.textContent ?? "";
      const val = t === "s" ? (shared[Number(raw)] ?? "") : t === "inlineStr" ? textOf(c) : raw;
      const ref = c.getAttribute("r");
      cells[ref ? colIndex(ref) : cells.length] = val;
    }
    return Array.from(cells, (x) => x ?? "");
  });
}
