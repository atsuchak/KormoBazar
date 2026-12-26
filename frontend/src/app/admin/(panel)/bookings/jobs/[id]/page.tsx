"use client";

import { useParams } from "next/navigation";
import { allOf, bookingColumns, without } from "@/components/admin/columns";
import { DataState } from "@/components/admin/DataState";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { formatBdt, formatDateTime } from "@/components/admin/format";
import { useAdminData } from "@/components/admin/hooks";
import { Details, Fact, PersonLink, Section } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import type { AdminJob } from "@/lib/api";

const APPLICANT_COLUMNS: Column<AdminJob["applicants"][number]>[] = [
  { label: "Worker", cell: (row) => <PersonLink person={row.worker} /> },
  { label: "Status", cell: (row) => <Status value={row.status} /> },
  { label: "Applied", number: true, cell: (row) => formatDateTime(row.createdAt) },
];

const none = { page: 0, onPage: () => {} };

export default function AdminJobPage() {
  const { id } = useParams<{ id: string }>();
  const details = useAdminData<AdminJob>(`jobs/${id}`);
  if (!details.data) return <DataState {...details} />;
  const { booking, ...job } = details.data;

  return (
    <Details
      back={{ href: "/admin/bookings?type=jobs", label: "All job posts" }}
      title={booking.title ?? ""}
      subtitle={`Job post ${booking.id}, ${booking.category}`}
      aside={
        <Section title="Status">
          <p className="px-4 pb-4 text-base font-medium">
            <Status value={booking.status} />
          </p>
        </Section>
      }
    >
      <Section title="Job post">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 pb-4 xl:grid-cols-3">
          <Fact label="Customer">
            <PersonLink person={booking.customer} />
          </Fact>
          <Fact label="Wage per worker">{formatBdt(booking.amount)}</Fact>
          <Fact label="Workers needed">{job.workersNeeded}</Fact>
          <Fact label="From">{formatDateTime(booking.startAt)}</Fact>
          <Fact label="To">{formatDateTime(booking.endAt)}</Fact>
          <Fact label="Posted">{formatDateTime(booking.createdAt)}</Fact>
          <Fact label="Address">{job.address}</Fact>
          <Fact label="Description">{job.description ?? "None"}</Fact>
        </dl>
      </Section>
      <Section title="Applicants">
        <DataTable caption="Applicants" columns={APPLICANT_COLUMNS} list={allOf(job.applicants)} rowKey={(row) => row.worker.id} empty="Nobody has applied" {...none} />
      </Section>
      <Section title="Work from this post">
        <DataTable caption="Work from this post" columns={without(bookingColumns("work"), "Kind", "Work", "Customer", "Created")} list={allOf(job.bookings)} rowKey={(row) => row.id} empty="No work yet" {...none} />
      </Section>
    </Details>
  );
}
