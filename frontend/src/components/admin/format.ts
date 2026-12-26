import { ApiError, type AuditEntry } from "@/lib/api";

const money = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, trailingZeroDisplay: "stripIfInteger" });
const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" });
const moment = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });

export const formatAmount = (value: number) => money.format(value);
export const formatBdt = (value: number) => `BDT ${formatAmount(value)}`;
export const formatDate = (iso: string) => day.format(new Date(iso));
export const formatDateTime = (iso: string) => moment.format(new Date(iso));

/** AWAITING_PAYMENT becomes "Awaiting payment". */
export function words(value: string): string {
  const text = value.toLowerCase().replaceAll("_", " ").replace("bkash", "bKash");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const ACTIONS: Record<AuditEntry["action"], string> = {
  WARN: "Warning",
  SUSPEND: "Suspension",
  END_SUSPENSION: "Suspension ended",
  NOTE: "Internal note",
  ADMIN_ACCESS: "Admin access",
  REFUND_PAYMENT: "Payment refunded",
  CLOSE_PAYMENT: "Payment closed",
  CLOSE_REPORT: "Report closed",
  READ_CHAT: "Chat read",
  HIDE_CONTENT: "Content hidden",
  SHOW_CONTENT: "Content shown again",
  DECIDE_DISPUTE: "Dispute decided",
  DECIDE_APPEAL: "Appeal decided",
  ADD_CATEGORY: "Category added",
  EDIT_CATEGORY: "Category changed",
  CHANGE_SETTINGS: "Settings changed",
  SEND_ANNOUNCEMENT: "Announcement sent",
  CHECK_HINT: "Suspicious activity checked",
  EXPORT_DATA: "Data exported",
  DECIDE_DAMAGE: "Damage claim decided",
  DECIDE_OWNER_APPEAL: "Owner appeal decided",
  REMIND_RENTER: "Renter reminded",
  CALL_VISITOR: "Visitor called",
};

/** The backend words its refusals for people, everything else is a connection or server problem. */
export function errorText(err: unknown): string {
  if (err instanceof ApiError && err.status === 429) return "Too many attempts, please wait 15 minutes";
  return err instanceof ApiError && err.status < 500 ? err.message : "The server did not answer, please try again";
}
