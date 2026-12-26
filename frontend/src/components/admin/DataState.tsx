"use client";

import { LINK } from "@/components/admin/styles";

const ERRORS: Record<number, string> = {
  400: "One of the filters is not valid",
  403: "Your account has no access to this page",
  404: "This does not exist",
};

/** What a screen shows while it has no data: loading, no permission or an error. */
export function DataState({ errorStatus, reload }: { errorStatus: number | null; reload: () => void }) {
  if (errorStatus === null) {
    return (
      <p role="status" className="px-4 py-12 text-center text-sm text-ink-soft">
        Loading
      </p>
    );
  }
  return (
    <div role="alert" className="px-4 py-12 text-center text-sm">
      <p>{ERRORS[errorStatus] ?? "This could not be loaded"}</p>
      {!ERRORS[errorStatus] && (
        <button type="button" onClick={reload} className={`mt-2 ${LINK}`}>
          Try again
        </button>
      )}
    </div>
  );
}
