"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateTime } from "@/lib/dates";
import { inputClass, buttonPrimary, buttonSecondary } from "@/lib/ui";

type RowError = { rowNumber: number; message: string };
type PreviewResult = {
  validCount: number;
  errors: RowError[];
  sample: { name?: string; loginId?: string; points: number }[];
};
type CommitResult = {
  /** Null when nothing matched — no snapshot was recorded. */
  uploadId: string | null;
  uploadedAt: string | null;
  updatedCount: number;
  unmatched: RowError[];
  parseErrorCount: number;
};

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    return data.error ?? fallback;
  } catch {
    return `${fallback} (HTTP ${res.status})`;
  }
}

export function UploadPointsForm({ auctionId }: { auctionId: string }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState("");
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [result, setResult] = useState<CommitResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePreview(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("mode", "preview");
      const res = await fetch(`/api/auctions/${auctionId}/points/upload`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error(await readErrorMessage(res, "Preview failed"));
      setPreview(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Preview failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirm() {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("mode", "commit");
      formData.set("label", label);
      const res = await fetch(`/api/auctions/${auctionId}/points/upload`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error(await readErrorMessage(res, "Upload failed"));
      setResult(await res.json());
      setPreview(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 px-4 pb-4">
      <form onSubmit={handlePreview} className="flex flex-col gap-3 max-w-xl">
        <label className="flex flex-col gap-1 text-sm">
          Points file (columns: Player or Login ID, and Points)
          <input
            required
            type="file"
            accept=".csv"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setPreview(null);
              setResult(null);
            }}
            className={`text-sm ${inputClass}`}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Label (optional — e.g. &ldquo;After match 3&rdquo;)
          <input
            type="text"
            maxLength={80}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Shown in the upload history and on the standings"
            className={inputClass}
          />
        </label>
        <button type="submit" disabled={loading || !file} className={`${buttonSecondary} self-start`}>
          {loading ? "Parsing…" : "Preview"}
        </button>
      </form>

      {error && <p className="text-sm text-red-600 dark:text-solarized-red">{error}</p>}

      {preview && (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            {preview.validCount} valid row(s) found
            {preview.errors.length > 0 && `, ${preview.errors.length} row(s) skipped due to errors`}
            .
          </p>

          {preview.errors.length > 0 && (
            <ul className="text-sm text-red-600 dark:text-solarized-red flex flex-col gap-1">
              {preview.errors.map((err, i) => (
                <li key={i}>
                  Row {err.rowNumber}: {err.message}
                </li>
              ))}
            </ul>
          )}

          {preview.sample.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="text-left border-b border-black/10 dark:border-solarized-base01/30">
                    <th className="py-2 pr-4 whitespace-nowrap">Player</th>
                    <th className="py-2 pr-4 whitespace-nowrap">Login ID</th>
                    <th className="py-2 pr-4 whitespace-nowrap">Points</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.sample.map((row, i) => (
                    <tr key={i} className="border-b border-black/5 dark:border-solarized-base01/20">
                      <td className="py-2 pr-4 whitespace-nowrap">{row.name ?? "—"}</td>
                      <td className="py-2 pr-4 whitespace-nowrap">{row.loginId ?? "—"}</td>
                      <td className="py-2 pr-4 whitespace-nowrap">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <button
            onClick={handleConfirm}
            disabled={loading || preview.validCount === 0}
            className={`${buttonPrimary} self-start`}
          >
            {loading ? "Uploading…" : `Confirm & apply ${preview.validCount} row(s)`}
          </button>
        </div>
      )}

      {result && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-emerald-600 dark:text-solarized-green">
            {result.uploadedAt
              ? `Saved points upload at ${formatDateTime(result.uploadedAt)} — updated points for ${result.updatedCount} player(s).`
              : "No rows matched a player in this auction — nothing was saved."}
          </p>
          {result.unmatched.length > 0 && (
            <>
              <p className="text-sm text-amber-700 dark:text-solarized-yellow">
                {result.unmatched.length} row(s) didn&apos;t match any player in this auction:
              </p>
              <ul className="text-sm text-black/60 dark:text-solarized-base0 flex flex-col gap-1">
                {result.unmatched.map((err, i) => (
                  <li key={i}>
                    Row {err.rowNumber}: {err.message}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
