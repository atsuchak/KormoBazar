import Link from "next/link";
import type { Column } from "@/components/admin/DataTable";
import { formatAmount, formatBdt, formatDateTime, words } from "@/components/admin/format";
import type { AdminData } from "@/components/admin/hooks";
import { PersonLink } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { LINK } from "@/components/admin/styles";
import type { AdminBooking, AdminPage, AdminPayment, AdminPayout, AdminReport } from "@/lib/api";

export type BookingType = "work" | "jobs" | "rentals";
export const BOOKING_TYPES: Record<BookingType, string> = { work: "Work", jobs: "Job posts", rentals: "Rentals" };
export const WORK_KINDS = { LIVE: "Live request", DIRECT: "Direct booking", JOB: "From a job post" };

/** In two lines on a narrow screen. */
const time = (iso: string) => <span className="inline-block min-w-22 whitespace-normal xl:whitespace-nowrap">{formatDateTime(iso)}</span>;

export const paidLink = ({ requestId, rentalId }: Pick<AdminPayment, "requestId" | "rentalId">) => (
  <Link href={`/admin/bookings/${rentalId ? "rentals" : "work"}/${rentalId ?? requestId}`} className={`whitespace-nowrap tabular-nums ${LINK}`}>
    {rentalId ? `Rental ${rentalId}` : `Work ${requestId}`}
  </Link>
);

export function bookingColumns(type: BookingType): Column<AdminBooking>[] {
  const link = (row: AdminBooking, text: string | number) => (
    <Link href={`/admin/bookings/${type}/${row.id}`} className={`tabular-nums ${LINK}`}>
      {text}
    </Link>
  );
  return [
    { label: "ID", cell: (row) => link(row, row.id) },
    ...(type === "work"
      ? [
          { label: "Kind", cell: (row: AdminBooking) => <span className="xl:whitespace-nowrap">{row.kind && WORK_KINDS[row.kind]}</span> },
          { label: "Work", cell: (row: AdminBooking) => <p className="min-w-24">{`${row.category}, ${row.area}`}</p> },
        ]
      : [{ label: type === "jobs" ? "Title" : "Machine", cell: (row: AdminBooking) => <p className="min-w-28 [overflow-wrap:anywhere]">{row.title}</p> }]),
    { label: type === "rentals" ? "Renter" : "Customer", cell: (row) => <PersonLink person={row.customer} /> },
    ...(type === "jobs"
      ? []
      : [{ label: type === "work" ? "Worker" : "Owner", cell: (row: AdminBooking) => <PersonLink person={row.provider} /> }]),
    { label: "Status", cell: (row) => <Status value={row.status} /> },
    { label: type === "jobs" ? "Wage" : "Price", sort: "amount", number: true, cell: (row) => formatBdt(row.amount) },
    { label: "Starts", sort: "start", number: true, cell: (row) => time(row.startAt) },
    { label: "Created", sort: "created", number: true, cell: (row) => time(row.createdAt) },
  ];
}

export const PAYMENT_COLUMNS: Column<AdminPayment>[] = [
  {
    label: "Payment",
    cell: (row) => (
      <Link href={`/admin/payments/${row.id}`} className={`tabular-nums ${LINK}`}>
        {row.id}
      </Link>
    ),
  },
  { label: "Booking", cell: (row) => paidLink(row) },
  { label: "Customer", cell: (row) => <PersonLink person={row.payer} /> },
  { label: "Status", cell: (row) => <Status value={row.status} /> },
  { label: "Asked for", sort: "amount", number: true, cell: (row) => formatBdt(row.amount) },
  { label: "Arrived", number: true, cell: (row) => arrived(row) },
  { label: "Date", sort: "date", number: true, cell: (row) => time(row.date) },
];

/** The currency is only on the page of the payment, so an odd one is not shown as taka here. */
function arrived({ status, gatewayAmount }: AdminPayment) {
  if (status === "INITIATED" || status === "FAILED") return "Nothing";
  return gatewayAmount === null ? "Not stored" : formatAmount(gatewayAmount);
}

export const PAYOUT_COLUMNS: Column<AdminPayout>[] = [
  {
    label: "Payment",
    cell: (row) => (
      <Link href={`/admin/payments/${row.paymentId}`} className={`tabular-nums ${LINK}`}>
        {row.paymentId}
      </Link>
    ),
  },
  { label: "Booking", cell: (row) => paidLink(row) },
  { label: "For", cell: (row) => <PersonLink person={row.user} /> },
  { label: "Kind", cell: (row) => <span className="xl:whitespace-nowrap">{row.refund ? "Refund to customer" : row.rentalId ? "Share of owner" : "Share of worker"}</span> },
  { label: "Status", cell: (row) => <Status value={row.status} /> },
  { label: "bKash", cell: (row) => row.bkashNumber ?? "None" },
  { label: "Amount", sort: "amount", number: true, cell: (row) => formatBdt(row.amount) },
  { label: "Created", sort: "date", number: true, cell: (row) => time(row.createdAt) },
];

export const REPORT_TARGETS: Record<AdminReport["target"], string> = {
  USER: "Worker profile",
  REVIEW: "Review",
  CHAT: "Chat",
  GIG: "Gig",
  JOB_POST: "Job post",
  MACHINE: "Machine",
};

export const REPORT_COLUMNS: Column<AdminReport>[] = [
  {
    label: "Report",
    cell: (row) => (
      <Link href={`/admin/reports/${row.id}`} className={`tabular-nums ${LINK}`}>
        {row.id}
      </Link>
    ),
  },
  { label: "About", cell: (row) => REPORT_TARGETS[row.target] },
  { label: "Problem", cell: (row) => words(row.reason) },
  { label: "Reported user", cell: (row) => (row.reported ? <PersonLink person={row.reported} /> : "Deleted account") },
  { label: "Sent by", cell: (row) => (row.reporter ? <PersonLink person={row.reporter} /> : "Deleted account") },
  { label: "Status", cell: (row) => <Status value={row.status} /> },
  { label: "Open reports on it", number: true, cell: (row) => row.sameTarget },
  { label: "Sent", number: true, cell: (row) => time(row.createdAt) },
];

/** Leaves out what the page around the table already says. */
export const without = <T,>(columns: Column<T>[], ...labels: string[]) => columns.filter(({ label }) => !labels.includes(label));

/** A short list that came with a page, in the form a table wants. */
export const allOf = <T,>(items: T[]): AdminData<AdminPage<T>> => ({
  data: { items, total: items.length, pageSize: Math.max(items.length, 1) },
  loading: false,
  errorStatus: null,
  reload: () => {},
});

export const statusOptions = (...values: string[]) => Object.fromEntries(values.map((value) => [value, words(value)]));
