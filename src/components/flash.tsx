export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (error) return <div className="flash bad" role="alert">{error}</div>;
  if (ok) return <div className="flash ok" role="status">{ok}</div>;
  return null;
}

export type FlashParams = Promise<{ ok?: string; error?: string; [k: string]: string | undefined }>;
