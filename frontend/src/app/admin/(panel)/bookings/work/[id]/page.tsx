"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { allOf, PAYMENT_COLUMNS, PAYOUT_COLUMNS, without, WORK_KINDS } from "@/components/admin/columns";
import { DataState } from "@/components/admin/DataState";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { formatBdt, formatDateTime } from "@/components/admin/format";
import { useAdminData } from "@/components/admin/hooks";
import { SandboxNotice } from "@/components/admin/SandboxNotice";
import { Details, Fact, PersonLink, Section } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { LINK } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/Timeline";
import type { AdminWork } from "@/lib/api";

type Asked = AdminWork["askedWorkers"][number];

const ASKED_COLUMNS: Column<Asked>[] = [
  { label: "Worker", cell: (row) => <PersonLink person={row.worker} /> },
  { label: "Answer", cell: (row) => <Status value={row.status} /> },
  { label: "Distance", number: true, cell: (row) => `${row.distanceKm} km` },
  { label: "Asked", number: true, cell: (row) => <span className="whitespace-normal xl:whitespace-nowrap">{formatDateTime(row.sentAt)}</span> },
  { label: "Answered", number: true, cell: (row) => (row.respondedAt ? formatDateTime(row.respondedAt) : "No answer") },
];

const none = { page: 0, onPage: () => {} };

export default function AdminWorkPage() {
  const { id } = useParams<{ id: string }>();
  const details = useAdminData<AdminWork>(`work/${id}`);
  if (!details.data) return <DataState {...details} />;
  const { booking, bill, ...work } = details.data;
  const related = [
    { label: "Replaces", href: work.replacesId && `/admin/bookings/work/${work.replacesId}`, text: `Work ${work.replacesId}` },
    { label: "Replaced by", href: work.replacedById && `/admin/bookings/work/${work.replacedById}`, text: `Work ${work.replacedById}` },
    { label: "Job post", href: work.jobPostId && `/admin/bookings/jobs/${work.jobPostId}`, text: `Job post ${work.jobPostId}` },
  ].filter(({ href }) => href);

  return (
    <Details
      back={{ href: "/admin/bookings", label: "All work" }}
      title={`${booking.category}, ${booking.area}`}
      subtitle={`Work ${booking.id}, ${booking.kind ? WORK_KINDS[booking.kind].toLowerCase() : ""}`}
      aside={
        <>
          <Section title="Status">
            <p className="px-4 pb-4 text-base font-medium">
              <Status value={booking.status} />
            </p>
          </Section>
          {related.length > 0 && (
            <Section title="Belongs to">
              <dl className="flex flex-col gap-3 px-4 pb-4">
                {related.map(({ label, href, text }) => (
                  <Fact key={label} label={label}>
                    <Link href={String(href)} className={LINK}>
                      {text}
                    </Link>
                  </Fact>
                ))}
              </dl>
            </Section>
          )}
        </>
      }
    >
      <Section title="Work">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 pb-4 xl:grid-cols-3">
          <Fact label="Customer">
            <PersonLink person={booking.customer} />
          </Fact>
          <Fact label="Worker">
            <PersonLink person={booking.provider} />
          </Fact>
          <Fact label="Address">{work.address}</Fact>
          <Fact label="Booked from">{formatDateTime(booking.startAt)}</Fact>
          <Fact label="Booked to">{formatDateTime(booking.endAt)}</Fact>
          <Fact label="Note">{work.note ?? "None"}</Fact>
          <Fact label="Started">{work.workStartedAt ? formatDateTime(work.workStartedAt) : "Not started"}</Fact>
          <Fact label="Completed">{work.completedAt ? formatDateTime(work.completedAt) : "Not completed"}</Fact>
        </dl>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-ink/10 px-4 py-4 xl:grid-cols-4">
          <Fact label="Agreed price">{formatBdt(booking.amount)}</Fact>
          <Fact label="Extra time">{bill ? `${bill.extraMinutes} minutes, ${formatBdt(bill.extraAmount)}` : "Not billed"}</Fact>
          <Fact label="Covered by the advance">{bill ? formatBdt(bill.advanceCredit) : "Not billed"}</Fact>
          <Fact label="Customer pays the worker">{bill ? formatBdt(bill.due) : "Not billed"}</Fact>
        </dl>
      </Section>
      <Section title="Timeline">
        <Timeline createdAt={booking.createdAt} changes={work.timeline} />
      </Section>
      {booking.kind === "LIVE" && (
        <Section title="Asked workers">
          <DataTable caption="Asked workers" columns={ASKED_COLUMNS} list={allOf(work.askedWorkers)} rowKey={(row) => row.worker.id} empty="Nobody was asked" {...none} />
        </Section>
      )}
      <Section title="Payments">
        <DataTable caption="Payments" columns={without(PAYMENT_COLUMNS, "Booking", "Customer")} list={allOf(work.payments)} rowKey={(row) => row.id} empty="No online payment" {...none} />
      </Section>
      {work.payouts.length > 0 && (
        <Section title="Payouts">
          <SandboxNotice />
          <DataTable caption="Payouts" columns={without(PAYOUT_COLUMNS, "Booking", "Created")} list={allOf(work.payouts)} rowKey={(row) => row.id} empty="" {...none} />
        </Section>
      )}
    </Details>
  );
}
