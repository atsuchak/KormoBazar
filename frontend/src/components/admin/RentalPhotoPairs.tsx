"use client";

import { useEffect, useState } from "react";
import { fetchRentalPhoto } from "@/lib/api";

const SIDES = ["Front", "Back", "Side", "Meter or marks"];

/** Each side of the machine at the handover and at the return, next to each other. */
export function RentalPhotoPairs({ rentalId, handover, returned }: { rentalId: number; handover: string[]; returned: string[] }) {
  if (handover.length === 0 && returned.length === 0) {
    return <p className="px-4 pb-4 text-ink-soft">No photos yet</p>;
  }
  return (
    <table className="w-full table-fixed text-left">
      <thead className="text-ink-soft">
        <tr>
          <th scope="col" className="w-24 px-4 py-2 font-medium">
            Side
          </th>
          <th scope="col" className="px-2 py-2 font-medium">
            Handover
          </th>
          <th scope="col" className="py-2 pl-2 pr-4 font-medium">
            Return
          </th>
        </tr>
      </thead>
      <tbody>
        {SIDES.map((side, i) => (
          <tr key={side} className="border-t border-ink/8 align-top">
            <th scope="row" className="px-4 py-3 font-normal">
              {side}
            </th>
            <td className="px-2 py-3">
              <Photo key={handover[i]} rentalId={rentalId} id={handover[i]} label={`${side} at the handover`} />
            </td>
            <td className="py-3 pl-2 pr-4">
              <Photo key={returned[i]} rentalId={rentalId} id={returned[i]} label={`${side} at the return`} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Photo({ rentalId, id, label }: { rentalId: number; id?: string; label: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!id) return;
    let closed = false;
    let made: string | null = null;
    fetchRentalPhoto(rentalId, id, "admin/").then(
      (blob) => {
        if (closed) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      },
      () => !closed && setFailed(true)
    );
    return () => {
      closed = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [rentalId, id]);

  if (!id) return <p className="text-ink-soft">No photo</p>;
  if (failed) return <p role="alert">This photo could not be loaded</p>;
  if (!url) return <p className="text-ink-soft">Loading</p>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      title="Open in full size"
      className="block overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a blob, the image optimizer cannot read it */}
      <img src={url} alt={label} className="aspect-4/3 w-full bg-ink/4 object-contain" />
    </a>
  );
}
