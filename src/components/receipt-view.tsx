import { BIG, BOLD } from "@/lib/receipt";

/** Pratinjau teks struk; baris bertanda BOLD tampil tebal seperti hasil cetak. `logo` tampil di atas. */
export function ReceiptView({ text, logo }: { text: string; logo?: { png: string; width: number } | null }) {
  return (
    <div className="rcpt">
      {logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="rcpt-logo" src={logo.png} alt="Logo struk" style={{ width: `calc(${logo.width / 384} * 32ch)` }} />
      )}
      {text.split("\n").map((line, i) => (
        <div key={i}>{line.startsWith(BIG) ? <b className="big">{line.slice(BIG.length).trim()}</b> : line.startsWith(BOLD) ? <b>{line.slice(BOLD.length)}</b> : line || " "}</div>
      ))}
    </div>
  );
}
