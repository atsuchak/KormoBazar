import { formatDateTime, words } from "@/components/admin/format";
import { PersonLink } from "@/components/admin/Section";
import type { AdminStatusChange } from "@/lib/api";

/** Every status with the time, who set it and why. */
export function Timeline({ createdAt, changes }: { createdAt: string; changes: AdminStatusChange[] }) {
  // A rental logs its own start, work does not.
  const first = changes[0]?.fromStatus === null;
  return (
    <ol className="divide-y divide-ink/8 border-t border-ink/10">
      {!first && <Entry time={createdAt} status="Created" />}
      {changes.map((change, i) => (
        <Entry key={i} time={change.createdAt} status={words(change.toStatus)}>
          <p className="text-ink-soft">{change.actor ? <PersonLink person={change.actor} /> : "Automatic"}</p>
          {change.cancelReason && (
            <p className="[overflow-wrap:anywhere]">
              Reason: {words(change.cancelReason)}
              {change.cancelNote && `, "${change.cancelNote}"`}
            </p>
          )}
        </Entry>
      ))}
    </ol>
  );
}

function Entry({ time, status, children }: { time: string; status: string; children?: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[160px_minmax(0,1fr)] gap-x-4 px-4 py-2.5 leading-5">
      <time dateTime={time} className="tabular-nums text-ink-soft">
        {formatDateTime(time)}
      </time>
      <div>
        <p className="font-medium">{status}</p>
        {children}
      </div>
    </li>
  );
}
