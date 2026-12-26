"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError, fetchAdmin } from "@/lib/api";

/** Sent after a decision, so the counts in the sidebar are loaded again. */
export const ADMIN_DECIDED_EVENT = "admin-decided";

interface Loaded<T> {
  path: string;
  data: T | null;
  /** 0 when the server could not be reached. */
  errorStatus: number | null;
}

export interface AdminData<T> {
  /** The last answer. Stays while the next one loads, so a table does not flicker. */
  data: T | null;
  loading: boolean;
  errorStatus: number | null;
  reload: () => void;
}

/** Loads from /api/admin/ and again whenever `path` changes. */
export function useAdminData<T>(path: string): AdminData<T> {
  const [state, setState] = useState<Loaded<T>>({ path: "", data: null, errorStatus: null });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let current = true;
    fetchAdmin<T>(path).then(
      (data) => {
        if (current) setState({ path, data, errorStatus: null });
      },
      (err) => {
        if (current) setState({ path, data: null, errorStatus: err instanceof ApiError ? err.status : 0 });
      }
    );
    return () => {
      current = false;
    };
  }, [path, round]);

  const reload = useCallback(() => setRound((count) => count + 1), []);
  return { data: state.data, loading: state.path !== path, errorStatus: state.errorStatus, reload };
}

/** Tells the sidebar that a case was closed. */
export const caseDecided = () => window.dispatchEvent(new Event(ADMIN_DECIDED_EVENT));

/** Filters, sorting and page live in the URL, so reload, back and shared links work. */
export function useUrlFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  /** Empty values are removed. Every change except a new page starts at the first page again. */
  const change = (changes: Record<string, string>, typing = false) => {
    // Read at the last moment, since typing is delayed and another filter may have changed meanwhile.
    const next = new URLSearchParams(window.location.search);
    if (!("page" in changes)) next.delete("page");
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    const url = next.size ? `${pathname}?${next}` : pathname;
    if (typing) router.replace(url, { scroll: false });
    else router.push(url, { scroll: false });
  };

  /** The named filters as a query for the backend. */
  const pick = (...names: string[]) => {
    const query = new URLSearchParams();
    for (const name of names) {
      const value = params.get(name);
      if (value) query.set(name, value);
    }
    return query;
  };

  return { params, change, pick };
}
