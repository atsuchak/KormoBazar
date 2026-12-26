"use client";

import { useEffect, useRef, useState } from "react";
import { formatDateTime } from "@/components/admin/format";
import { SECONDARY } from "@/components/admin/styles";
import { fetchRentalPhoto } from "@/lib/api";

const SIDES = ["Front", "Back", "Side", "Meter or marks"];
const ZOOM = [1, 2, 4];

interface RentalPhotoPairsProps {
  rentalId: number;
  handover: string[];
  returned: string[];
  /** When the server got them. */
  handoverAt: string | null;
  returnedAt: string | null;
}

/** Each side of the machine at the handover and at the return, next to each other. A click opens the pair large. */
export function RentalPhotoPairs({ rentalId, handover, returned, handoverAt, returnedAt }: RentalPhotoPairsProps) {
  const [open, setOpen] = useState<number | null>(null);
  if (handover.length === 0 && returned.length === 0) {
    return <p className="px-4 pb-4 text-ink-soft">No photos yet</p>;
  }
  const stages = [
    { name: "Handover", ids: handover, at: handoverAt },
    { name: "Return", ids: returned, at: returnedAt },
  ];
  return (
    <>
      <table className="w-full table-fixed text-left">
        <thead className="text-ink-soft">
          <tr>
            <th scope="col" className="w-24 px-4 py-2 align-top font-medium">
              Side
            </th>
            {stages.map(({ name, at }) => (
              <th key={name} scope="col" className="px-2 py-2 align-top font-medium last:pr-4">
                {name}
                {at && <span className="block font-normal tabular-nums">{formatDateTime(at)}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SIDES.map((side, i) => (
            <tr key={side} className="border-t border-ink/8 align-top">
              <th scope="row" className="px-4 py-3 font-normal">
                {side}
              </th>
              {stages.map(({ name, ids }) => (
                <td key={name} className="px-2 py-3 last:pr-4">
                  {ids[i] ? (
                    <button
                      type="button"
                      onClick={() => setOpen(i)}
                      aria-label={`${side}, ${name.toLowerCase()}, open the pair large`}
                      className="block w-full overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    >
                      <Photo rentalId={rentalId} id={ids[i]} alt="" className="aspect-4/3 w-full bg-ink/4 object-contain" />
                    </button>
                  ) : (
                    <p className="text-ink-soft">No photo</p>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {open !== null && (
        <PairDialog title={SIDES[open]} onClose={() => setOpen(null)}>
          {(zoom) =>
            stages.map(({ name, ids, at }) => (
              <figure key={name} className="flex min-h-0 min-w-0 flex-col">
                <figcaption className="pb-2">
                  {name}
                  {at && <span className="tabular-nums text-ink-soft">, {formatDateTime(at)}</span>}
                </figcaption>
                <div tabIndex={0} aria-label={`${name}, scroll to move the photo`} role="group" className="min-h-0 flex-1 overflow-auto rounded-lg bg-ink/4">
                  {ids[open] ? (
                    <div style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
                      <Photo rentalId={rentalId} id={ids[open]} alt={`${SIDES[open]} at the ${name.toLowerCase()}`} className="h-full w-full object-contain" />
                    </div>
                  ) : (
                    <p className="p-4 text-ink-soft">No photo</p>
                  )}
                </div>
              </figure>
            ))
          }
        </PairDialog>
      )}
    </>
  );
}

function PairDialog({ title, onClose, children }: { title: string; onClose: () => void; children: (zoom: number) => React.ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => dialogRef.current?.showModal(), []);
  return (
    <dialog ref={dialogRef} aria-label={title} onClose={onClose} className="m-auto h-[94vh] w-[96vw] max-w-none rounded-xl bg-white text-sm text-ink backdrop:bg-ink/60">
      <div className="flex h-full flex-col gap-3 p-4">
        <div className="flex items-center gap-2">
          <h2 className="mr-auto text-base font-medium">{title}</h2>
          {ZOOM.map((step) => (
            <button key={step} type="button" aria-pressed={zoom === step} onClick={() => setZoom(step)} className={`${SECONDARY} ${zoom === step ? "border-emerald-700! text-emerald-800!" : ""}`}>
              {step * 100}%
            </button>
          ))}
          <button type="button" onClick={() => dialogRef.current?.close()} className={SECONDARY}>
            Close
          </button>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-4">{children(zoom)}</div>
      </div>
    </dialog>
  );
}

function Photo({ rentalId, id, alt, className }: { rentalId: number; id: string; alt: string; className: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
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

  if (failed) return <span role="alert">This photo could not be loaded</span>;
  if (!url) return <span className="text-ink-soft">Loading</span>;
  // eslint-disable-next-line @next/next/no-img-element -- a blob, the image optimizer cannot read it
  return <img src={url} alt={alt} className={className} />;
}
