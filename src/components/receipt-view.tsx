import { BOLD } from "@/lib/receipt";

/** Pratinjau teks struk; baris bertanda BOLD tampil tebal seperti hasil cetak. */
export function ReceiptView({ text }: { text: string }) {
  return (
    <div className="rcpt">
      {text.split("\n").map((line, i) => (
        <div key={i}>{line.startsWith(BOLD) ? <b>{line.slice(BOLD.length)}</b> : line || " "}</div>
      ))}
    </div>
  );
}
