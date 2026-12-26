import { useCallback, useEffect, useState } from "react";
import { fetchMachines, type Machine, type WorkCategory } from "@/lib/api";

const MAX_PAGES = 10;

interface MachineList {
  /** The search these machines belong to. */
  key: string;
  page: number;
  items: Machine[];
  hasMore: boolean;
  categories: WorkCategory[];
}

/**
 * Machines for rent, page by page. Loads nothing while `enabled` is false. `all` gives them only once every page is there.
 * shortcut: `all` sorts the nearest 200 in the browser, move the order to the backend when there are more machines.
 */
export function useMachines(enabled: boolean, query: string, kind: number | null, all = false) {
  const [list, setList] = useState<MachineList | null>(null);
  const [failed, setFailed] = useState(false);
  const key = `${kind ?? ""}/${query}`;

  const load = useCallback(
    (page: number) => {
      fetchMachines(query, kind, page)
        .then((data) => {
          setFailed(false);
          setList((prev) => {
            const kept = page > 0 && prev?.key === key ? prev.items : [];
            // New machines can shift pages, so drop the ones that are already listed.
            const added = data.items.filter(({ id }) => !kept.some((old) => old.id === id));
            return { ...data, key, page, items: [...kept, ...added] };
          });
        })
        .catch(() => setFailed(true));
    },
    [key, query, kind]
  );
  useEffect(() => {
    if (enabled) load(0);
  }, [enabled, load]);

  // A slow answer for another search must not show under this one.
  const shown = list?.key === key ? list : null;
  const waiting = all && shown !== null && shown.hasMore && shown.page + 1 < MAX_PAGES;
  useEffect(() => {
    if (enabled && waiting && shown && !failed) load(shown.page + 1);
  }, [enabled, waiting, shown, failed, load]);

  return {
    items: waiting ? undefined : shown?.items,
    hasMore: shown?.hasMore ?? false,
    categories: list?.categories ?? [],
    failed,
    loadMore: () => load(shown ? shown.page + 1 : 0),
  };
}
