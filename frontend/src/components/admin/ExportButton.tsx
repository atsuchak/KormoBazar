"use client";

import { useState } from "react";
import { errorText } from "@/components/admin/format";
import { SECONDARY } from "@/components/admin/styles";
import { exportAsAdmin } from "@/lib/api";

/** Saves everything that fits the filters as CSV, not only the page on the screen. */
export function ExportButton({ path }: { path: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const url = URL.createObjectURL(await exportAsAdmin(path));
      const link = document.createElement("a");
      link.href = url;
      link.download = `kormobazar-${path.split("?")[0]}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  };

  return (
    <>
      <button type="button" disabled={busy} onClick={() => void save()} className={SECONDARY}>
        {busy ? "Exporting" : "Export CSV"}
      </button>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </>
  );
}
