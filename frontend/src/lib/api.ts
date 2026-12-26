import type { GeoPoint } from "@/lib/location";

export type UserRole = "CUSTOMER" | "WORKER" | "MACHINE_OWNER" | "SERVICE_PROVIDER" | "ADMIN";

export interface SignupPayload {
  fullName: string;
  email: string;
  password: string;
  role: "CUSTOMER" | "WORKER";
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthResponse {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: UserRole;
  profileCompleted: boolean;
  profileCompletionPercentage: number;
  message: string;
}

export interface UserProfileData {
  id: number;
  fullName: string;
  username: string;
  email: string;
  phone: string | null;
  /** Refunds and shares of a cancelled advance go here. */
  bkashNumber: string | null;
  address: string | null;
  profileImageUrl: string | null;
  role: UserRole;
  emailVerified: boolean;
  addressVerified: boolean;
  nidVerified: boolean;
  otpVerified: boolean;
  profileCompleted: boolean;
  location: {
    latitude: number;
    longitude: number;
  } | null;
}

export interface UpdateProfilePayload {
  fullName: string;
  phone: string;
  /** Empty removes it. */
  bkashNumber: string;
  /** Left out when it did not change. */
  username?: string;
}

export interface VerifyLocationPayload {
  address: string;
  latitude: number;
  longitude: number;
}

export interface MarketplaceLaborItem {
  workerId: number;
  /** Names the worker in links. */
  username: string;
  fullName: string;
  skills: WorkCategory[];
  /** Part of town and city. The full address stays private. */
  area: string | null;
  expectedDailyWage: number;
  experienceYears: number;
  online: boolean;
  profileImageUrl: string | null;
  /** Zero without reviews. */
  averageRating: number;
  totalReviews: number;
}

export interface MarketplaceData {
  labors: MarketplaceLaborItem[];
}

export interface WorkerReviewItem {
  id: number;
  reviewerName: string;
  rating: number;
  comment: string | null;
  createdAt: string | null;
}

export interface WorkerProfileData extends MarketplaceLaborItem {
  bio: string | null;
  /** Only the active ones. */
  gigs: Gig[];
  serviceRadiusKm: number;
  memberSince: string | null;
  completedJobsCount: number;
  reviews: WorkerReviewItem[];
}

export interface WorkCategory {
  id: number;
  name: string;
  nameBn: string | null;
  /** Key of the picture. Stays when an admin renames the category. */
  icon: string;
}

export interface CustomerHome {
  profile: {
    fullName: string;
    phone: string | null;
    profileImageUrl: string | null;
    address: string | null;
    location: GeoPoint | null;
  };
  categories: WorkCategory[];
  /** Taka that confirms a booking for a later day. */
  advanceAmount: number;
  /** How long a slot is kept for the payment. */
  holdMinutes: number;
  /** Null unless the account is suspended. */
  suspensionReason: string | null;
}

/** A service a worker offers, as customers see it. */
export interface GigCard extends Pick<Gig, "id" | "category" | "title" | "description" | "price" | "priceUnit"> {
  workerId: number;
  /** Names the worker in links. */
  username: string;
  workerName: string;
  workerImageUrl: string | null;
  online: boolean;
  distanceKm: number | null;
  /** Zero without reviews. */
  averageRating: number;
  totalReviews: number;
}

/** Someone who is online now. The point is rounded, it is not where the worker exactly is. */
export interface MapWorker extends GeoPoint, Omit<MarketplaceLaborItem, "area" | "online" | "averageRating" | "totalReviews"> {
  distanceKm: number;
}

export interface WorkerMapData {
  center: GeoPoint;
  /** How far around the center workers were looked for. */
  radiusKm: number;
  /** Nearest first. */
  workers: MapWorker[];
}

export interface JobPost {
  id: number;
  /** UNFILLED: the start has passed with free places, the customer can give a new time. */
  status: "OPEN" | "PARTIALLY_FILLED" | "FILLED" | "UNFILLED" | "CANCELLED" | "EXPIRED";
  title: string;
  description: string | null;
  category: WorkCategory;
  /** For one worker. */
  wage: number;
  workersNeeded: number;
  workersLeft: number;
  area: string;
  startAt: string;
  endAt: string;
  pendingApplications: number;
  /** Why an admin has hidden it from others, null while it is visible. Only for its owner. */
  hiddenReason: string | null;
}

export interface Applicant {
  applicationId: number;
  status: JobApplication["status"];
  workerId: number;
  /** Names the worker in links. */
  username: string;
  fullName: string;
  profileImageUrl: string | null;
  experienceYears: number;
  distanceKm: number | null;
  /** The booking made by accepting. */
  bookingId: number | null;
}

export interface JobPostDetails {
  job: JobPost;
  applicants: Applicant[];
}

export interface AppNotification {
  id: number;
  type:
    | "BOOKING_REQUESTED"
    | "PRICE_OFFERED"
    | "BOOKING_CONFIRMED"
    | "BOOKING_CANCELLED"
    | "BOOKING_EXPIRED"
    | "APPLICATION_ACCEPTED"
    | "APPLICATION_CONFIRMED"
    | "APPLICATION_REJECTED"
    | "JOB_TIME_CHANGED"
    | "MARKED_NO_SHOW"
    | "WORKER_NO_SHOW"
    | "WORKER_ACCEPTED"
    | "WORKER_BOOKED"
    | "PAYMENT_REVIEW"
    | "PAYMENT_CLOSED"
    | "PAYMENT_NEEDED"
    | "WORKER_DECLINED"
    | "WORKER_SILENT"
    | "NOBODY_FOUND"
    | "HOLD_EXPIRED"
    | "NEW_APPLICATION"
    | "WORKER_CANCELLED"
    | "REPLACEMENT_SEARCH"
    | "WORK_STARTED"
    | "COMPLETION_SUBMITTED"
    | "COMPLETION_REJECTED"
    | "WORK_COMPLETED"
    | "PAYOUT_SENT"
    | "PAYOUT_WAITING"
    | "RENT_REQUESTED"
    | "RENT_ACCEPTED"
    | "RENT_DECLINED"
    | "RENT_EXPIRED"
    | "RENT_CONFIRMED"
    | "RENT_UNPAID"
    | "RENT_CANCELLED"
    | "RENT_HANDOVER"
    | "RENT_HANDOVER_REJECTED"
    | "RENT_STARTED"
    | "RENT_RETURN"
    | "RENT_RETURN_REJECTED"
    | "RENT_RETURN_REMINDER"
    | "RENT_COMPLETED"
    | "RENT_OVERDUE"
    | "RENT_NO_SHOW"
    | "RENT_DAMAGE_REPORTED"
    | "RENT_DAMAGE_DECIDED"
    | "ACCOUNT_WARNING"
    | "ACCOUNT_SUSPENDED"
    | "SUSPENSION_ENDED"
    | "REPORT_CLOSED"
    | "CONTENT_HIDDEN"
    | "CONTENT_SHOWN"
    | "DISPUTE_OPENED"
    | "DISPUTE_DECIDED"
    | "APPEAL_ACCEPTED"
    | "APPEAL_REJECTED"
    | "OWNER_APPEAL_ACCEPTED"
    | "OWNER_APPEAL_REJECTED"
    | "ANNOUNCEMENT";
  /** A name, an area, a job title, an amount in taka or the reason of an admin, depending on the type. */
  subject: string;
  /** The English text of an announcement, whose subject is the Bangla one. Null for the others. */
  subjectEn: string | null;
  linkId: number;
  read: boolean;
  createdAt: string;
}

export interface NotificationList {
  /** Newest first. */
  items: AppNotification[];
  unread: number;
}

/** The phone is null until the customer has confirmed. */
export interface AcceptedWorker {
  id: number;
  username: string;
  fullName: string;
  experienceYears: number;
  distanceKm: number | null;
  phone: string | null;
}

/** What the work costs in the end, in taka. */
export interface Bill {
  price: number;
  /** Charged minutes, without the free ones. */
  extraMinutes: number;
  extraAmount: number;
  /** The part of a paid advance that counts towards the price. */
  advanceCredit: number;
  /** What the customer still gives to the worker. */
  due: number;
}

/**
 * A customer's booking. LIVE asks workers nearby, DIRECT one chosen worker, JOB comes from an accepted application.
 * `secondsLeft` runs for the search while OPEN and for the hold while HELD or AWAITING_PAYMENT.
 */
export interface WorkRequest {
  id: number;
  kind: "LIVE" | "DIRECT" | "JOB";
  status:
    | "OPEN"
    | "REQUESTED"
    | "HELD"
    | "AWAITING_PAYMENT"
    | "CONFIRMED"
    | "COMPLETED"
    | "DECLINED"
    | "CANCELLED"
    | "EXPIRED";
  category: WorkCategory;
  note: string | null;
  offerAmount: number;
  area: string;
  address: string;
  latitude: number;
  longitude: number;
  startAt: string;
  endAt: string;
  secondsLeft: number | null;
  workersAsked: number;
  worker: AcceptedWorker | null;
  /** The customer took the listed price, so the worker was not asked. */
  autoAccepted: boolean;
  /** Taka to pay, only while AWAITING_PAYMENT. */
  advanceAmount: number;
  /** Days in the same state that were booked together and share the advance, this one included. 0 for a single day. */
  sharedDays: number;
  /** Who says that the work is done, while the other side has not answered yet. */
  completionBy: "CUSTOMER" | "WORKER" | null;
  /** The confirmed work can still be cancelled. */
  cancellable: boolean;
  /** The booked time has come and the worker has not started. */
  canReportNoShow: boolean;
  /** The customer can see where the worker is, from an hour before the booked time until the work starts. */
  onTheWay: boolean;
  /** Only when CANCELLED. NO_SHOW: the worker did not come. ADMIN: decided for two sides who did not agree. */
  cancelledBy: "CUSTOMER" | "WORKER" | "NO_SHOW" | "ADMIN" | null;
  /** A new search, because the worker of an earlier request cancelled. */
  replacement: boolean;
  /** The new search that took over from this request. */
  replacedBy: number | null;
  /** Taka of the advance that came back, or would come back by cancelling. Null without a paid advance. */
  refund: number | null;
  /** When the worker started, null before that. */
  startedAt: string | null;
  /** Taka per hour beyond the booked time. */
  extraHourlyRate: number;
  /** Once one side says that the work is done. */
  bill: Bill | null;
  /** ASK: an admin can be asked to decide. ANSWER: the other side has asked. WAITING: an admin decides. */
  help: "ASK" | "ANSWER" | "WAITING" | null;
}

export type WorkRequestPayload = Pick<
  WorkRequest,
  "note" | "offerAmount" | "area" | "address" | "latitude" | "longitude" | "startAt" | "endAt"
> & {
  categoryId: number;
  /** The chosen worker. Without one, online workers nearby are asked. */
  workerId?: number;
  /** The chosen service. Without one, the worker's daily wage is the listed price. */
  gigId?: number;
};

export type JobPostPayload = Omit<WorkRequestPayload, "workerId" | "gigId" | "note" | "offerAmount"> &
  Pick<JobPost, "title" | "description" | "wage" | "workersNeeded">;

/** Someone still has to do something before the booking is made or over. */
export function isActiveRequest({ status }: WorkRequest): boolean {
  return status === "REQUESTED" || hasDeadline(status);
}

/** Not over yet: waiting for someone, or confirmed. */
export function isOngoing(request: WorkRequest): boolean {
  return request.status === "CONFIRMED" || isActiveRequest(request);
}

/** A countdown of minutes is running. */
export function hasDeadline(status: WorkRequest["status"]): boolean {
  return status === "OPEN" || status === "HELD" || status === "AWAITING_PAYMENT";
}

/** For sorting: what the customer has to do within minutes comes first, then the next work. */
export const byUrgency = (a: WorkRequest, b: WorkRequest) =>
  Number(hasDeadline(b.status)) - Number(hasDeadline(a.status)) || Date.parse(a.startAt) - Date.parse(b.startAt);

export interface IncomingRequest {
  id: number;
  category: WorkCategory;
  note: string | null;
  offerAmount: number;
  area: string;
  distanceKm: number;
  startAt: string;
  endAt: string;
  secondsLeft: number;
  windowSeconds: number;
}

/** Address, customer name and phone are null until the customer has confirmed. */
export interface StartPlace {
  latitude: number;
  longitude: number;
  /** The start is only accepted within this distance. */
  radiusMeters: number;
}

export type CancelReason =
  | "CHANGED_PLAN"
  | "WRONG_DETAILS"
  | "TIME_CHANGED"
  | "FOUND_SOMEONE_ELSE"
  | "TAKING_TOO_LONG"
  | "WORKER_LATE"
  | "WORKER_UNREACHABLE"
  | "WORKER_ASKED"
  | "SICK_OR_EMERGENCY"
  | "TOO_FAR"
  | "CANNOT_MAKE_TIME"
  | "OTHER_WORK"
  | "WORK_IS_DIFFERENT"
  | "CUSTOMER_UNREACHABLE"
  | "CUSTOMER_ASKED"
  | "RENT_NOT_NEEDED"
  | "RENT_OTHER_TIME"
  | "FOUND_OTHER_MACHINE"
  | "OWNER_UNREACHABLE"
  | "OWNER_ASKED"
  | "MACHINE_BROKEN"
  | "MACHINE_NEEDED"
  | "RENTER_UNREACHABLE"
  | "RENTER_ASKED"
  | "OTHER";

export interface WorkItem {
  id: number;
  status: "REQUESTED" | "HELD" | "AWAITING_PAYMENT" | "CONFIRMED" | "COMPLETED" | "CANCELLED";
  category: WorkCategory;
  note: string | null;
  offerAmount: number;
  area: string;
  address: string | null;
  customerName: string | null;
  customerPhone: string | null;
  startAt: string;
  endAt: string;
  holdSecondsLeft: number | null;
  /** Who says that the work is done, while the other side has not answered yet. */
  completionBy: "CUSTOMER" | "WORKER" | null;
  /** The confirmed work can still be cancelled. */
  cancellable: boolean;
  /** Where the worker can start the work now. Null when it cannot start now. */
  startPlace: StartPlace | null;
  startedAt: string | null;
  /** Once one side says that the work is done. */
  bill: Bill | null;
  help: WorkRequest["help"];
  cancelledBy: WorkRequest["cancelledBy"];
  /** What the customer called the work in the job post, null without a post. */
  jobTitle: string | null;
}

/** A booking with its customer, for the worker to decide on. */
export interface BookingDetails {
  work: WorkItem;
  customerName: string;
  customerImageUrl: string | null;
  averageRating: number;
  totalReviews: number;
  latitude: number;
  longitude: number;
  /** False while the point only shows the rough area. */
  exact: boolean;
  distanceKm: number | null;
}

/** Something to ask this user about a piece of work. */
export interface PendingReview {
  requestId: number;
  category: WorkCategory;
  otherName: string;
  otherImageUrl: string | null;
  /** True asks for a rating, false asks whether the work is done, since the other side says so. */
  completed: boolean;
  bill: Bill | null;
}

export interface WorkerHome {
  online: boolean;
  /** Has a phone number and at least one kind of work. */
  ready: boolean;
  /** Null unless the account is suspended. */
  suspensionReason: string | null;
  request: IncomingRequest | null;
  current: WorkItem | null;
}

export interface JobItem {
  id: number;
  title: string;
  description: string | null;
  category: WorkCategory;
  wage: number;
  workersNeeded: number;
  area: string;
  distanceKm: number | null;
  startAt: string;
  endAt: string;
  applied: boolean;
  customerImageUrl: string | null;
  /** This worker had the job and cancelled it. Applying again is possible. */
  withdrawn: boolean;
}

/** The point is rounded, it is not the customer's exact address. */
export interface MapJob {
  job: JobItem;
  latitude: number;
  longitude: number;
}

export interface JobMapData {
  center: GeoPoint;
  /** Nearest first. */
  jobs: MapJob[];
  hotZones: { latitude: number; longitude: number; radiusMeters: number; jobCount: number }[];
}

export const PRICE_UNITS = ["HOURLY", "DAILY", "FIXED"] as const;

export interface Gig {
  id: number;
  category: WorkCategory;
  title: string;
  description: string | null;
  price: number;
  priceUnit: (typeof PRICE_UNITS)[number];
  /** False when paused. Customers do not see paused gigs. */
  active: boolean;
  /** Why an admin has hidden it from others, null while it is visible. Only for its owner. */
  hiddenReason: string | null;
}

export type GigPayload = Omit<Gig, "id" | "category" | "hiddenReason"> & { categoryId: number };

export interface JobApplication {
  id: number;
  jobPostId: number;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  title: string;
  description: string | null;
  category: WorkCategory;
  wage: number;
  area: string;
  startAt: string;
  endAt: string;
  customerImageUrl: string | null;
  /** For an accepted application, also after someone else cancelled the booking. */
  bookingId: number | null;
  /** The worker cancelled the booking and may apply again. */
  withdrawn: boolean;
  /** The post still takes workers. */
  open: boolean;
}

export interface WorkList {
  requests: WorkItem[];
  applications: JobApplication[];
}

export const RENT_UNITS = ["DAILY", "HOURLY"] as const;
export const MACHINE_CONDITIONS = ["NEW", "GOOD", "USED"] as const;

export interface Machine {
  id: number;
  category: WorkCategory;
  name: string;
  /** Null for listings from before rentals. */
  condition: (typeof MACHINE_CONDITIONS)[number] | null;
  description: string | null;
  rentUnit: (typeof RENT_UNITS)[number];
  /** For one day or hour, like the operator fee. */
  rate: number;
  /** Null when no operator comes with the machine. */
  operatorFee: number | null;
  area: string | null;
  /** From the saved place of the viewer. */
  distanceKm: number | null;
  ownerName: string;
  /** Ids for `machinePhoto`, the first one is the cover. */
  photos: string[];
  /** Average of its renters, 0 without a rating. */
  rating: number;
  ratings: number;
  mine: boolean;
  /** Only for the owner. */
  place: (GeoPoint & { address: string }) | null;
  /** Why an admin has hidden it from others, null while it is visible. Only for its owner. */
  hiddenReason: string | null;
}

export type MachinePayload = Omit<Machine, "id" | "category" | "condition" | "area" | "distanceKm" | "ownerName" | "rating" | "ratings" | "mine" | "place" | "hiddenReason"> &
  GeoPoint & {
    categoryId: number;
    condition: (typeof MACHINE_CONDITIONS)[number];
    address: string;
  };

export interface MyMachines {
  machines: Machine[];
  categories: WorkCategory[];
  /** How far the machines are shown now. */
  radiusKm: number;
  /** True after too many cancelled rentals. */
  blocked: boolean;
  /** Against the block, null for an owner who is not blocked. An accepted appeal ends the block. */
  appeal: { status: "OPEN" | "REJECTED" | null; decisionReason: string | null } | null;
}

export interface Rental {
  id: number;
  machineId: number;
  machineName: string;
  photo: string | null;
  /** True for the owner of the machine. */
  mine: boolean;
  otherName: string;
  /** Null until the rental is confirmed. */
  otherPhone: string | null;
  startAt: string;
  endAt: string;
  rentUnit: Machine["rentUnit"];
  units: number;
  rate: number;
  /** Null when the renter did not choose an operator. */
  operatorFee: number | null;
  listedPrice: number;
  /** Less than the listed price when the renter made an offer. */
  price: number;
  note: string | null;
  status:
    | "REQUESTED"
    /** The owner agreed, the renter has to pay the deposit. */
    | "AWAITING_PAYMENT"
    | "CONFIRMED"
    /** The owner says that the renter has the machine, the renter has to agree. */
    | "HANDOVER_SUBMITTED"
    | "IN_USE"
    /** The renter says that the machine is back, the owner has to agree. */
    | "RETURN_SUBMITTED"
    /** The owner reported damage, an admin decides. */
    | "DISPUTED"
    | "COMPLETED"
    | "DECLINED"
    | "CANCELLED"
    | "EXPIRED";
  answerBy: string;
  cancellable: boolean;
  area: string | null;
  /** Where to get the machine, null until the rental is confirmed. */
  place: (GeoPoint & { address: string }) | null;
  /** 0 without a rating. */
  otherRating: number;
  otherRatings: number;
  canHandOver: boolean;
  canReportNoShow: boolean;
  handoverPhotos: string[];
  returnPhotos: string[];
  /** Started days or hours after the end, still growing while the machine is out. */
  lateUnits: number;
  lateFee: number;
  lateFine: number;
  /** True when this user has rated the other side. */
  rated: boolean;
  /** When the time to pay the deposit ends or ended. Null when the owner never agreed. */
  payBy: string | null;
  /** Null when the rental ended without one, or is older than deposits. */
  deposit: RentalDeposit | null;
  /** What the renter gets back after cancelling now, null when nothing was paid or for the owner. */
  cancelRefund: number | null;
  /** What the owner reported at the return, null without any. */
  damage: {
    status: "OPEN" | "APPROVED" | "REJECTED";
    text: string | null;
    claimed: number;
    /** Added to the rent, null unless it is approved. */
    approved: number | null;
    decisionReason: string | null;
    /** For a renter who has not said anything yet. */
    canAnswer: boolean;
  } | null;
  /** When the owner said that the machine is overdue and not back. */
  notBackReportedAt: string | null;
}

/** Where the deposit goes, as it looks now until the rental is over. */
export interface RentalDeposit {
  amount: number;
  paid: boolean;
  toOwner: number;
  toRenter: number;
  toKormoBazar: number;
  /** What the renter still pays to the owner by hand. */
  cash: number;
}

export interface ChatMessage {
  id: number;
  mine: boolean;
  body: string;
  createdAt: string;
}

export interface Chat {
  /** The confirmed work request the chat belongs to, or a rental id with a minus. */
  id: number;
  category: WorkCategory;
  /** Null for work. */
  machineName: string | null;
  otherName: string;
  /** When the work or the rental starts. */
  startAt: string;
  lastMessage: ChatMessage | null;
  unread: number;
}

export interface WorkerAccount {
  profile: UserProfileData;
  categories: WorkCategory[];
  skillIds: number[];
  details: { expectedDailyWage: number; experienceYears: number; serviceRadiusKm: number } | null;
}

export interface UpdateWorkerPayload {
  personal: UpdateProfilePayload;
  skillIds: number[];
  expectedDailyWage: number;
  experienceYears: number;
  serviceRadiusKm: number;
}

export interface EmailVerifyResult {
  userId: number;
  email: string;
  message: string;
}

/** Failed response. The status lets screens show the error in the user's language. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Backend validation messages by field name. */
    readonly fieldErrors: Record<string, string> = {}
  ) {
    super(message);
  }
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+$/.test(value.trim());
}

/** First screen after sign in. */
export function homePath(role: UserRole): string {
  if (role === "ADMIN") return "/admin";
  return role === "WORKER" ? "/worker" : "/dashboard";
}

const inAdminPanel = () => window.location.pathname.startsWith("/admin");

/** Sent to the window when the server refuses something because the account is suspended. */
export const SUSPENDED_EVENT = "kormobazar:suspended";

const SESSION_STORAGE_KEY = "kormobazar_session";

// Kept in memory only. After a reload, the HttpOnly refresh cookie provides a new one.
let accessToken: string | null = null;
let pendingRefresh: Promise<void> | null = null;

function refreshAccessToken(): Promise<void> {
  pendingRefresh ??= requestJson<{ accessToken: string }>("/api/auth/refresh", { method: "POST" })
    .then((data) => {
      accessToken = data.accessToken;
    })
    .finally(() => {
      pendingRefresh = null;
    });
  return pendingRefresh;
}

/** For the chat socket, which cannot send headers. `renew` replaces a token the server rejected. */
export async function getAccessToken(renew: boolean): Promise<string> {
  if (renew || !accessToken) await refreshAccessToken();
  return accessToken!;
}

async function requestJson<TResponse>(
  path: string,
  init?: RequestInit,
  authenticated = false
): Promise<TResponse> {
  const send = () =>
    fetch(path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(authenticated ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      cache: "no-store",
    });

  if (authenticated && !accessToken) await refreshAccessToken();
  let res = await send();
  if (authenticated && res.status === 401) {
    await refreshAccessToken();
    res = await send();
  }

  if (path === "/api/auth/refresh" && res.status === 401) {
    clearUserSession();
    window.location.assign(inAdminPanel() ? "/admin/login" : "/login");
  }

  const data = (await res.json().catch(() => null)) as
    | (TResponse & { message?: string; errors?: Record<string, string> })
    | null;

  if (!res.ok) {
    // The text of WorkRequestService.suspended() in the backend.
    if (res.status === 403 && data?.message === "This account is suspended") window.dispatchEvent(new Event(SUSPENDED_EVENT));
    throw new ApiError(data?.message || "Request failed. Please try again.", res.status, data?.errors);
  }

  if (!data) {
    throw new Error("Empty response from server.");
  }

  return data;
}

export function signupUser(payload: SignupPayload): Promise<AuthResponse> {
  return requestJson<AuthResponse>("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  const data = await requestJson<{ accessToken: string; user: AuthResponse }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  accessToken = data.accessToken;
  return data.user;
}

/** A visitor without an account wants a call. */
export async function askForCall(phone: string, question: string): Promise<void> {
  await requestJson("/api/contact-requests", { method: "POST", body: JSON.stringify({ phone, question }) });
}

/** Succeeds for every address, only an admin gets a code. */
export async function requestAdminCode(email: string): Promise<void> {
  await requestJson("/api/auth/admin/code", { method: "POST", body: JSON.stringify({ email }) });
}

export async function loginAdmin(email: string, code: string): Promise<AuthResponse> {
  const data = await requestJson<{ accessToken: string; user: AuthResponse }>("/api/auth/admin/login", {
    method: "POST",
    body: JSON.stringify({ email, code }),
  });
  accessToken = data.accessToken;
  return data.user;
}

/** Reads from the admin panel, `path` comes after /api/admin/. */
export function fetchAdmin<T>(path: string): Promise<T> {
  return requestJson<T>(`/api/admin/${path}`, undefined, true);
}

export type AdminUserAction = "warn" | "suspend" | "unsuspend" | "notes";

/** Every action is kept in the audit log together with its reason. */
export async function changeUserAsAdmin(id: number, action: AdminUserAction, reason: string): Promise<void> {
  await requestJson(`/api/admin/users/${id}/${action}`, { method: "POST", body: JSON.stringify({ reason }) }, true);
}

/** Decides about a payment in review. A second decision is refused with 409. */
export async function decidePayment(id: number, action: "refund" | "close", reason: string): Promise<void> {
  await requestJson(`/api/admin/payments/${id}/${action}`, { method: "POST", body: JSON.stringify({ reason }) }, true);
}

/** Succeeds for unknown emails too, so nobody can find out who has an account. */
export async function requestPasswordReset(email: string): Promise<void> {
  await requestJson("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
}

/** `token` comes from the emailed link. */
export async function resetPassword(token: string, password: string): Promise<void> {
  await requestJson("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) });
}

/** Removes the account for good. Sign out with {@link leaveAccount} afterwards. */
export async function deleteAccount(): Promise<void> {
  await requestJson("/api/profile", { method: "DELETE" }, true);
}

/** Decisions of an admin about reports, disputes, appeals, content and categories. `path` comes after /api/admin/. */
export function postAdmin<T>(path: string, body: Record<string, unknown> = {}): Promise<T> {
  return requestJson<T>(`/api/admin/${path}`, { method: "POST", body: JSON.stringify(body) }, true);
}

/** The rows of a list as a CSV file. `path` comes after /api/admin/export/. */
export async function exportAsAdmin(path: string): Promise<Blob> {
  const load = async (renew: boolean) =>
    fetch(`/api/admin/export/${path}`, { method: "POST", headers: { Authorization: `Bearer ${await getAccessToken(renew)}` } });
  let res = await load(false);
  if (res.status === 401) res = await load(true);
  if (!res.ok) throw new ApiError("The export did not work", res.status);
  return res.blob();
}

/** Signs out and opens the main page, or the sign-in of the admin panel. */
export async function leaveAccount(): Promise<void> {
  clearUserSession();
  // The next person on this phone must not get this account's news. The server forgets the address at its next push.
  await navigator.serviceWorker
    ?.getRegistration("/")
    .then((registration) => registration?.pushManager?.getSubscription())
    .then((subscription) => subscription?.unsubscribe())
    .catch(() => undefined);
  // Local logout still succeeds when the server is unreachable. Keepalive lets it finish after the page is gone.
  void fetch("/api/auth/logout", { method: "POST", keepalive: true }).catch(() => undefined);
  // Next.js keeps visited pages mounted, so only a full load clears this account's data and the login form.
  window.location.replace(inAdminPanel() ? "/admin/login" : "/");
}

export function fetchCustomerHome(): Promise<CustomerHome> {
  return requestJson<CustomerHome>("/api/customer/dashboard", undefined, true);
}

export function fetchWorkRequests(): Promise<WorkRequest[]> {
  return requestJson<WorkRequest[]>("/api/customer/work-requests", undefined, true);
}

export function createWorkRequest(payload: WorkRequestPayload): Promise<{ id: number }> {
  return requestJson<{ id: number }>("/api/customer/work-requests", {
    method: "POST",
    body: JSON.stringify(payload),
  }, true);
}

/** The same work on more days, for as long as on the first. Books all or none, with one advance. */
export function createWorkDays(work: WorkRequestPayload, otherStarts: string[]): Promise<{ id: number }> {
  return requestJson<{ id: number }>("/api/customer/work-requests/days", {
    method: "POST",
    body: JSON.stringify({ work, otherStarts }),
  }, true);
}

export async function changeWorkRequest(id: number, action: "confirm" | "complete" | "not-complete" | "no-show"): Promise<void> {
  await requestJson(`/api/customer/work-requests/${id}/${action}`, { method: "POST" }, true);
}

/** Everything is null while the worker has not shared a location. */
export interface WorkerLocation {
  latitude: number | null;
  longitude: number | null;
  secondsAgo: number | null;
}

// A request that hangs on a bad connection must not hold up the next one.
const LOCATION_TIMEOUT_MS = 8_000;

export function fetchWorkerLocation(id: number): Promise<WorkerLocation> {
  return requestJson<WorkerLocation>(
    `/api/customer/work-requests/${id}/worker-location`,
    { signal: AbortSignal.timeout(LOCATION_TIMEOUT_MS) },
    true
  );
}

export async function shareWorkerLocation(id: number, { latitude, longitude }: GeoPoint): Promise<void> {
  await requestJson(
    `/api/worker/bookings/${id}/location`,
    { method: "POST", body: JSON.stringify({ latitude, longitude }), signal: AbortSignal.timeout(LOCATION_TIMEOUT_MS) },
    true
  );
}

/** The note is needed with the reason OTHER. */
export async function cancelWorkRequest(id: number, reason: CancelReason, note?: string): Promise<void> {
  await requestJson(`/api/customer/work-requests/${id}/cancel`, {
    method: "POST",
    body: JSON.stringify({ reason, note }),
  }, true);
}

export function fetchNearbyGigs(category: number | null, page: number): Promise<{ items: GigCard[]; hasMore: boolean }> {
  const filter = category ? `&category=${category}` : "";
  return requestJson<{ items: GigCard[]; hasMore: boolean }>(`/api/customer/gigs?page=${page}${filter}`, undefined, true);
}

/** Without a point, the backend uses the saved home location. */
export function fetchWorkerMap(point: GeoPoint | null): Promise<WorkerMapData> {
  return requestJson<WorkerMapData>(`/api/customer/workers/map${pointQuery(point)}`, undefined, true);
}

export function fetchJobPosts(): Promise<JobPost[]> {
  return requestJson<JobPost[]>("/api/customer/jobs", undefined, true);
}

export function fetchJobPost(id: number): Promise<JobPostDetails> {
  return requestJson<JobPostDetails>(`/api/customer/jobs/${id}`, undefined, true);
}

export function createJobPost(payload: JobPostPayload): Promise<JobPost> {
  return requestJson<JobPost>("/api/customer/jobs", { method: "POST", body: JSON.stringify(payload) }, true);
}

export function cancelJobPost(id: number): Promise<JobPostDetails> {
  return requestJson<JobPostDetails>(`/api/customer/jobs/${id}/cancel`, { method: "POST" }, true);
}

/** The work stays equally long. Only for an UNFILLED post. */
export function rescheduleJobPost(id: number, startAt: string): Promise<JobPostDetails> {
  return requestJson<JobPostDetails>(
    `/api/customer/jobs/${id}/reschedule`,
    { method: "POST", body: JSON.stringify({ startAt }) },
    true
  );
}

export function answerApplication(
  jobId: number,
  applicationId: number,
  answer: "accept" | "reject"
): Promise<JobPostDetails> {
  return requestJson<JobPostDetails>(
    `/api/customer/jobs/${jobId}/applications/${applicationId}/${answer}`,
    { method: "POST" },
    true
  );
}

/** Taken time of a worker from now on, without who booked it. */
export interface BusyTime {
  startAt: string;
  endAt: string;
}

export function fetchBusyTimes(workerId: number): Promise<BusyTime[]> {
  return requestJson<BusyTime[]>(`/api/marketplace/workers/${workerId}/busy`, undefined, true);
}

/** Returns the address of the SSLCommerz page where the advance is paid. */
export function startPayment(requestId: number): Promise<{ url: string }> {
  return requestJson<{ url: string }>(`/api/customer/work-requests/${requestId}/pay`, { method: "POST" }, true);
}

/** The same for the deposit of a rental. */
export function startDeposit(rentalId: number): Promise<{ url: string }> {
  return requestJson<{ url: string }>(`/api/rentals/${rentalId}/pay`, { method: "POST" }, true);
}

export function fetchNotifications(): Promise<NotificationList> {
  return requestJson<NotificationList>("/api/notifications", undefined, true);
}

export function markNotificationsRead(upToId: number): Promise<NotificationList> {
  return requestJson<NotificationList>(`/api/notifications/read?upTo=${upToId}`, { method: "POST" }, true);
}

export function fetchMarketplace(query?: string): Promise<MarketplaceData> {
  const qs = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
  return requestJson<MarketplaceData>(`/api/marketplace${qs}`, {
    method: "GET",
  });
}

export function fetchWorkerProfile(username: string): Promise<WorkerProfileData> {
  return requestJson<WorkerProfileData>(`/api/marketplace/workers/${encodeURIComponent(username)}`, undefined, true);
}

export function fetchUserProfile(): Promise<UserProfileData> {
  return requestJson<UserProfileData>("/api/profile", {
    method: "GET",
  }, true);
}

export function updateUserProfile(
  payload: UpdateProfilePayload
): Promise<UserProfileData> {
  return requestJson<UserProfileData>("/api/profile", {
    method: "PUT",
    body: JSON.stringify(payload),
  }, true);
}

export function verifyUserLocation(
  payload: VerifyLocationPayload
): Promise<UserProfileData> {
  return requestJson<UserProfileData>("/api/profile/location", {
    method: "PUT",
    body: JSON.stringify(payload),
  }, true);
}

export function sendEmailVerificationLink(): Promise<{ message: string }> {
  return requestJson<{ message: string }>(
    "/api/profile/send-verification-email",
    { method: "POST" },
    true
  );
}

export function verifyEmailByToken(token: string): Promise<EmailVerifyResult> {
  return requestJson<EmailVerifyResult>(
    `/api/profile/verify-email?token=${encodeURIComponent(token)}`,
    { method: "POST" }
  );
}

export function updateUserAvatar(
  imageDataUrl: string | null
): Promise<UserProfileData> {
  return requestJson<UserProfileData>("/api/profile/avatar", {
    method: "PUT",
    body: JSON.stringify({ imageDataUrl }),
  }, true);
}

export function fetchWorkerHome(): Promise<WorkerHome> {
  return requestJson<WorkerHome>("/api/worker/home", undefined, true);
}

/** Without a point, the backend uses the saved profile location. */
export function setWorkerPresence(
  online: boolean,
  point?: { latitude: number; longitude: number }
): Promise<WorkerHome> {
  return requestJson<WorkerHome>("/api/worker/presence", {
    method: "PUT",
    body: JSON.stringify({ online, ...point }),
  }, true);
}

export function answerWorkRequest(id: number, answer: "accept" | "decline"): Promise<WorkerHome> {
  return requestJson<WorkerHome>(`/api/worker/requests/${id}/${answer}`, { method: "POST" }, true);
}

/** Answers a booking a customer made directly with this worker. */
export function answerBooking(id: number, answer: "accept" | "decline"): Promise<WorkList> {
  return requestJson<WorkList>(`/api/worker/bookings/${id}/${answer}`, { method: "POST" }, true);
}

/** The worker is at the place of work, so the booked time runs from now. */
export function startWork(id: number, { latitude, longitude }: GeoPoint): Promise<WorkList> {
  return requestJson<WorkList>(`/api/worker/bookings/${id}/start`, {
    method: "POST",
    body: JSON.stringify({ latitude, longitude }),
  }, true);
}

/** The worker gives up confirmed work. The note is needed with the reason OTHER. */
export function cancelBooking(id: number, reason: CancelReason, note?: string): Promise<WorkList> {
  return requestJson<WorkList>(`/api/worker/bookings/${id}/cancel`, {
    method: "POST",
    body: JSON.stringify({ reason, note }),
  }, true);
}

/** The worker says whether the work is done. It is over once the customer says so too. */
export function answerCompletion(id: number, answer: "complete" | "not-complete"): Promise<WorkList> {
  return requestJson<WorkList>(`/api/worker/bookings/${id}/${answer}`, { method: "POST" }, true);
}

export function fetchBooking(id: number): Promise<BookingDetails> {
  return requestJson<BookingDetails>(`/api/worker/bookings/${id}`, undefined, true);
}

export function fetchPendingReviews(): Promise<PendingReview[]> {
  return requestJson<PendingReview[]>("/api/reviews/pending", undefined, true);
}

export async function sendReview(review: { requestId: number; rating: number; comment: string | null }): Promise<void> {
  await requestJson("/api/reviews", { method: "POST", body: JSON.stringify(review) }, true);
}

/** The key is empty while the server has web push off. */
export function fetchPushKey(): Promise<{ publicKey: string }> {
  return requestJson<{ publicKey: string }>("/api/push/key", undefined, true);
}

export async function subscribePush(browser: { endpoint: string; p256dh: string; auth: string; lang: string }): Promise<void> {
  await requestJson("/api/push/subscribe", { method: "POST", body: JSON.stringify(browser) }, true);
}

export async function unsubscribePush(endpoint: string): Promise<void> {
  await requestJson("/api/push/unsubscribe", { method: "POST", body: JSON.stringify({ endpoint }) }, true);
}

export function fetchWorkerAccount(): Promise<WorkerAccount> {
  return requestJson<WorkerAccount>("/api/worker/profile", undefined, true);
}

export function updateWorkerAccount(payload: UpdateWorkerPayload): Promise<WorkerAccount> {
  return requestJson<WorkerAccount>("/api/worker/profile", {
    method: "PUT",
    body: JSON.stringify(payload),
  }, true);
}

/** A null category means all kinds of work. `hideApplied` also puts the latest posts first. */
export function fetchJobs(
  page: number,
  category: number | null = null,
  hideApplied = false
): Promise<{ items: JobItem[]; hasMore: boolean }> {
  const query = `page=${page}${category ? `&category=${category}` : ""}${hideApplied ? "&hideApplied=true" : ""}`;
  return requestJson<{ items: JobItem[]; hasMore: boolean }>(`/api/worker/jobs?${query}`, undefined, true);
}

/** Without a point, the backend uses the worker's online or saved location. */
export function fetchJobMap(point: GeoPoint | null): Promise<JobMapData> {
  return requestJson<JobMapData>(`/api/worker/jobs/map${pointQuery(point)}`, undefined, true);
}

/** Rounded to about 100 m, exact enough for a map and kinder in server logs. */
function pointQuery(point: GeoPoint | null): string {
  return point ? `?latitude=${point.latitude.toFixed(3)}&longitude=${point.longitude.toFixed(3)}` : "";
}

export function fetchGigs(): Promise<Gig[]> {
  return requestJson<Gig[]>("/api/worker/gigs", undefined, true);
}

export async function deleteGig(id: number): Promise<void> {
  await requestJson(`/api/worker/gigs/${id}`, { method: "DELETE" }, true);
}

/** Updates the gig when an id is given, otherwise posts a new one. */
export function saveGig(payload: GigPayload, id?: number): Promise<Gig> {
  return requestJson<Gig>(id ? `/api/worker/gigs/${id}` : "/api/worker/gigs", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(payload),
  }, true);
}

export function applyToJob(id: number): Promise<WorkList> {
  return requestJson<WorkList>(`/api/worker/jobs/${id}/apply`, { method: "POST" }, true);
}

export function fetchWork(): Promise<WorkList> {
  return requestJson<WorkList>("/api/worker/work", undefined, true);
}

export function machinePhoto(id: string): string {
  return `/api/machines/photos/${id}`;
}

/** Signed-in users get the machines near their saved place, guests the newest ones. */
export function fetchMachines(
  query: string,
  category: number | null,
  page: number
): Promise<{ items: Machine[]; hasMore: boolean; categories: WorkCategory[] }> {
  const params = new URLSearchParams({ page: String(page) });
  if (query) params.set("q", query);
  if (category) params.set("category", String(category));
  return requestJson(`/api/machines?${params}`, undefined, getUserSession() !== null);
}

export function fetchMachine(id: number): Promise<Machine> {
  return requestJson<Machine>(`/api/machines/${id}`, undefined, true);
}

export function fetchMachineBusyTimes(id: number): Promise<BusyTime[]> {
  return requestJson<BusyTime[]>(`/api/machines/${id}/busy`, undefined, true);
}

export function fetchMyMachines(): Promise<MyMachines> {
  return requestJson<MyMachines>("/api/machines/mine", undefined, true);
}

/** Updates the machine when an id is given, otherwise posts a new one. New photos are data URLs, kept ones ids. */
export function saveMachine(payload: MachinePayload, id?: number): Promise<Machine> {
  return requestJson<Machine>(id ? `/api/machines/${id}` : "/api/machines", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(payload),
  }, true);
}

export async function deleteMachine(id: number): Promise<void> {
  await requestJson(`/api/machines/${id}`, { method: "DELETE" }, true);
}

export function rentMachine(
  id: number,
  payload: { startAt: string; units: number; withOperator: boolean; price: number; note: string | null }
): Promise<Rental> {
  return requestJson<Rental>(`/api/machines/${id}/rentals`, { method: "POST", body: JSON.stringify(payload) }, true);
}

/** As renter and as owner. Open ones first, then the newest. */
export function fetchRentals(): Promise<Rental[]> {
  return requestJson<Rental[]>("/api/rentals", undefined, true);
}

export function fetchRental(id: number): Promise<Rental> {
  return requestJson<Rental>(`/api/rentals/${id}`, undefined, true);
}

export function answerRental(id: number, answer: "accept" | "decline"): Promise<Rental> {
  return requestJson<Rental>(`/api/rentals/${id}/${answer}`, { method: "POST" }, true);
}

/** Four new photos from the camera, as JPEG data URLs. */
export function sendRentalPhotos(id: number, step: "handover" | "return", photos: string[]): Promise<Rental> {
  return requestJson<Rental>(`/api/rentals/${id}/${step}`, { method: "POST", body: JSON.stringify({ photos }) }, true);
}

export function answerRentalStep(id: number, step: "handover" | "return", answer: "confirm" | "reject"): Promise<Rental> {
  return requestJson<Rental>(`/api/rentals/${id}/${step}/${answer}`, { method: "POST" }, true);
}

/** From the owner, when the machine is overdue. */
export function reportNotBack(id: number): Promise<Rental> {
  return requestJson<Rental>(`/api/rentals/${id}/not-back`, { method: "POST" }, true);
}

export function reportRentalNoShow(id: number): Promise<Rental> {
  return requestJson<Rental>(`/api/rentals/${id}/no-show`, { method: "POST" }, true);
}

/** Instead of confirming the return. An admin decides about it. */
export function reportDamage(id: number, text: string, amount: number): Promise<Rental> {
  return requestJson<Rental>(`/api/rentals/${id}/damage`, { method: "POST", body: JSON.stringify({ text, amount }) }, true);
}

/** What the renter says about the damage, once. */
export function answerDamage(id: number, text: string): Promise<Rental> {
  return requestJson<Rental>(`/api/rentals/${id}/damage/statement`, { method: "POST", body: JSON.stringify({ text }) }, true);
}

/** Of an owner who may no longer rent out machines, once for each block. */
export function appealAgainstBlock(text: string): Promise<MyMachines> {
  return requestJson<MyMachines>("/api/owner-appeals", { method: "POST", body: JSON.stringify({ text }) }, true);
}

export function rateRental(id: number, rating: number): Promise<Rental> {
  return requestJson<Rental>(`/api/rentals/${id}/rating`, { method: "POST", body: JSON.stringify({ rating }) }, true);
}

/** Only the two sides of the rental may see these, and admins in their own area. */
export async function fetchRentalPhoto(rentalId: number, photoId: string, area: "" | "admin/" = ""): Promise<Blob> {
  const load = async (renew: boolean) =>
    fetch(`/api/${area}rentals/${rentalId}/photos/${photoId}`, {
      headers: { Authorization: `Bearer ${await getAccessToken(renew)}` },
      cache: "no-store",
    });
  let res = await load(false);
  if (res.status === 401) res = await load(true);
  if (!res.ok) throw new ApiError("Could not load the photo.", res.status);
  return res.blob();
}

export function cancelRental(id: number, reason: CancelReason, note?: string): Promise<Rental> {
  return requestJson<Rental>(`/api/rentals/${id}/cancel`, {
    method: "POST",
    body: JSON.stringify({ reason, note }),
  }, true);
}

export function fetchChats(): Promise<Chat[]> {
  return requestJson<Chat[]>("/api/chats", undefined, true);
}

export interface MessagePage {
  /** Oldest first. */
  items: ChatMessage[];
  hasMore: boolean;
  otherName: string;
  /** Leads to the public profile of the other side. Null for customers and hidden workers. */
  workerUsername: string | null;
  /** False once the work or the rental is over, then the messages can only be read. */
  open: boolean;
}

/** The latest messages, or the ones before `beforeId`. */
export function fetchMessages(chatId: number, beforeId?: number): Promise<MessagePage> {
  const query = beforeId ? `?before=${beforeId}` : "";
  return requestJson<MessagePage>(`/api/chats/${chatId}/messages${query}`, undefined, true);
}

export function sendMessage(chatId: number, body: string): Promise<ChatMessage> {
  return requestJson<ChatMessage>(`/api/chats/${chatId}/messages`, {
    method: "POST",
    body: JSON.stringify({ body }),
  }, true);
}

/** Removes a chat from the own side only. Returns the chats that are left. */
export function deleteChat(chatId: number): Promise<Chat[]> {
  return requestJson<Chat[]>(`/api/chats/${chatId}`, { method: "DELETE" }, true);
}

/** Returns the chats with their new unread counts. */
export function markChatRead(chatId: number): Promise<Chat[]> {
  return requestJson<Chat[]>(`/api/chats/${chatId}/read`, { method: "POST" }, true);
}

export async function sendReport(report: { target: ReportTarget; targetId: number; reason: ReportReason; note: string | null }): Promise<void> {
  await requestJson("/api/reports", { method: "POST", body: JSON.stringify(report) }, true);
}

/** Asks an admin whether the work is done, or answers when the other side has asked. */
export async function askForHelp(requestId: number, text: string): Promise<void> {
  await requestJson(`/api/work-requests/${requestId}/dispute`, { method: "POST", body: JSON.stringify({ text }) }, true);
}

/** 404 when this user was not marked as a no-show there. */
export function fetchAppeal(of: AppealCase, id: number): Promise<MyAppeal> {
  return requestJson<MyAppeal>(`/api/appeals?${of}=${id}`, undefined, true);
}

export function sendAppeal(of: AppealCase, id: number, text: string): Promise<MyAppeal> {
  return requestJson<MyAppeal>("/api/appeals", { method: "POST", body: JSON.stringify({ [of]: id, text }) }, true);
}

export function saveUserSession(user: AuthResponse): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
}

export function getUserSession(): AuthResponse | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthResponse;
  } catch {
    return null;
  }
}

function clearUserSession(): void {
  accessToken = null;
  if (typeof window === "undefined") return;
  localStorage.removeItem(SESSION_STORAGE_KEY);
}

export const REPORT_REASONS = ["FRAUD", "ABUSE", "FALSE_INFORMATION", "UNSAFE", "SPAM", "OTHER"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportTarget = "USER" | "REVIEW" | "CHAT" | "GIG" | "JOB_POST" | "MACHINE";

/** Which kind of id an appeal is about. */
export type AppealCase = "requestId" | "rentalId";

export interface MyAppeal {
  title: string;
  startAt: string;
  /** Null without an appeal. */
  status: "OPEN" | "ACCEPTED" | "REJECTED" | null;
  decisionReason: string | null;
  canAppeal: boolean;
}

export interface AdminPage<T> {
  items: T[];
  total: number;
  pageSize: number;
}

/** DELETED is an account its owner has removed. */
export type AdminUserStatus = "ACTIVE" | "SUSPENDED" | "DELETED";

export interface AdminUserRow {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: UserRole;
  status: AdminUserStatus;
  rating: number | null;
  joinedAt: string;
}

export interface AdminUser {
  user: AdminUserRow;
  phone: string | null;
  /** Masked. */
  bkashNumber: string | null;
  address: string | null;
  emailVerified: boolean;
  suspendedAt: string | null;
  suspensionReason: string | null;
  reviews: number;
  rentalRating: number | null;
  rentalReviews: number;
  completedWork: number;
  completedRentals: number;
  cancellations: number;
  noShows: number;
}

export interface AdminRecord {
  id: number;
  title: string;
  role: string | null;
  otherName: string | null;
  status: string;
  amount: number | null;
  createdAt: string;
}

/** A user as far as a list needs to know. */
export interface AdminPerson {
  id: number;
  name: string;
}

/** One line of work, a job post or a rental. */
export interface AdminBooking {
  id: number;
  /** How the work was booked, null for the others. */
  kind: "LIVE" | "DIRECT" | "JOB" | null;
  /** Of a job post, or the name of a machine. */
  title: string | null;
  category: string;
  area: string | null;
  /** The renter of a rental. */
  customer: AdminPerson;
  /** The worker or the owner of the machine, null while nobody has taken it. */
  provider: AdminPerson | null;
  status: string;
  /** Agreed price, or the wage of a job post. */
  amount: number;
  startAt: string;
  endAt: string;
  createdAt: string;
}

export interface AdminStatusChange {
  fromStatus: string | null;
  toStatus: string;
  /** Null when a timer did it. */
  actor: AdminPerson | null;
  cancelReason: string | null;
  cancelNote: string | null;
  createdAt: string;
}

export interface AdminPayment {
  id: number;
  /** Null for the deposit of a rental, then rentalId is set. */
  requestId: number | null;
  rentalId: number | null;
  payer: AdminPerson;
  status: "INITIATED" | "PAID" | "NEEDS_REVIEW" | "FAILED" | "REFUNDED" | "CLOSED";
  /** What the app asked for. */
  amount: number;
  /** What arrived, null when it is not known. */
  gatewayAmount: number | null;
  /** When the money arrived, or when the payment was started. */
  date: string;
}

export interface AdminPayout {
  id: number;
  paymentId: number;
  requestId: number | null;
  rentalId: number | null;
  user: AdminPerson;
  /** True when it goes back to the payer. */
  refund: boolean;
  status: "WAITING_FOR_BKASH" | "RECORDED";
  amount: number;
  /** Masked. */
  bkashNumber: string | null;
  createdAt: string;
  recordedAt: string | null;
}

export interface AdminWork {
  booking: AdminBooking;
  address: string;
  note: string | null;
  workStartedAt: string | null;
  completedAt: string | null;
  /** Null until one side says that the work is done. */
  bill: Bill | null;
  jobPostId: number | null;
  /** The cancelled work this one is the replacement of. */
  replacesId: number | null;
  replacedById: number | null;
  timeline: AdminStatusChange[];
  askedWorkers: { worker: AdminPerson; distanceKm: number; status: string; sentAt: string; respondedAt: string | null }[];
  payments: AdminPayment[];
  payouts: AdminPayout[];
}

export interface AdminJob {
  booking: AdminBooking;
  address: string;
  description: string | null;
  workersNeeded: number;
  applicants: { worker: AdminPerson; status: string; createdAt: string }[];
  bookings: AdminBooking[];
}

export interface AdminRental {
  booking: AdminBooking;
  address: string | null;
  /** As the owner sees it. */
  rental: Rental;
  timeline: AdminStatusChange[];
  payments: AdminPayment[];
  payouts: AdminPayout[];
  /** When the server got the photos, null without any. */
  handoverPhotosAt: string | null;
  returnPhotosAt: string | null;
}

export interface AdminPaymentDetails {
  payment: AdminPayment;
  currency: string;
  tranId: string;
  createdAt: string;
  valId: string | null;
  bankTranId: string | null;
  method: string | null;
  gatewayCurrency: string | null;
  gatewayRisky: boolean | null;
  /** True when the amount to send back is known. */
  refundable: boolean;
  payouts: AdminPayout[];
}

/** Of the money that arrived in the period. The other four add up to `received`. */
export interface AdminPaymentTotals {
  received: number;
  refunded: number;
  paidToWorkers: number;
  /** Advances of work that is not finished yet. */
  held: number;
  kept: number;
}

export interface AuditEntry {
  id: number;
  adminName: string;
  action:
    | "WARN"
    | "SUSPEND"
    | "END_SUSPENSION"
    | "NOTE"
    | "ADMIN_ACCESS"
    | "REFUND_PAYMENT"
    | "CLOSE_PAYMENT"
    | "CLOSE_REPORT"
    | "READ_CHAT"
    | "HIDE_CONTENT"
    | "SHOW_CONTENT"
    | "DECIDE_DISPUTE"
    | "DECIDE_APPEAL"
    | "ADD_CATEGORY"
    | "EDIT_CATEGORY"
    | "CHANGE_SETTINGS"
    | "SEND_ANNOUNCEMENT"
    | "CHECK_HINT"
    | "EXPORT_DATA"
    | "DECIDE_DAMAGE"
    | "DECIDE_OWNER_APPEAL"
    | "REMIND_RENTER"
    | "CALL_VISITOR";
  targetType: string;
  targetId: number;
  targetName: string | null;
  reason: string;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  createdAt: string;
}

/** Cases that wait for an admin. */
export interface AdminCounts {
  paymentsToReview: number;
  reports: number;
  disputes: number;
  appeals: number;
  damageClaims: number;
  ownerAppeals: number;
  notBack: number;
  contactRequests: number;
}

/** A visitor of the landing page who wants a call. */
export interface AdminContactRequest {
  id: number;
  phone: string;
  question: string | null;
  createdAt: string;
  /** Null while nobody has called, like the two below. */
  calledBy: string | null;
  calledAt: string | null;
  note: string | null;
}

export interface AdminReport {
  id: number;
  target: ReportTarget;
  /** A chat has the id of its work, or of its rental with a minus. */
  targetId: number;
  reason: ReportReason;
  /** Null when the account is gone, like the reporter. */
  reported: AdminPerson | null;
  reporter: AdminPerson | null;
  status: "OPEN" | "DISMISSED" | "HIDDEN" | "WARNED" | "SUSPENDED";
  /** Open reports about the same thing. */
  sameTarget: number;
  createdAt: string;
}

/** Copy of what was reported. Which values it has depends on the kind. */
export interface ReportSnapshot {
  name?: string;
  username?: string;
  photo?: string | null;
  title?: string;
  text?: string | null;
  about?: string | null;
  rating?: number;
  price?: number;
  unit?: string;
  category?: string;
  area?: string;
  startAt?: string;
  photos?: string[] | null;
}

export interface AdminReportDetails {
  report: AdminReport;
  note: string | null;
  /** Null for a chat, and when the account is gone. */
  snapshot: ReportSnapshot | null;
  /** Null when it cannot be hidden or no longer exists. */
  targetHidden: boolean | null;
  decisionReason: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  /** Other reports about the same user. */
  others: AdminReport[];
}

export interface AdminDispute {
  id: number;
  requestId: number;
  category: string;
  area: string;
  customer: AdminPerson;
  worker: AdminPerson;
  openedByWorker: boolean;
  status: "OPEN" | "COMPLETED" | "COMPLETED_WITH_EXTRA" | "CUSTOMER_FAULT" | "WORKER_FAULT";
  createdAt: string;
}

export interface AdminDisputeDetails {
  dispute: AdminDispute;
  customerStatement: string | null;
  workerStatement: string | null;
  price: number;
  /** Who said that the work is done. */
  submittedByWorker: boolean;
  submittedAt: string;
  extraMinutes: number;
  extraAmount: number;
  advancePaid: number | null;
  decisionReason: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
}

export interface AdminAppeal {
  id: number;
  requestId: number | null;
  rentalId: number | null;
  title: string;
  user: AdminPerson;
  /** The side that reported the no-show. */
  reportedBy: AdminPerson | null;
  statement: string;
  startAt: string;
  reportedAt: string;
  status: "OPEN" | "ACCEPTED" | "REJECTED";
  decisionReason: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface AdminDamageClaim {
  id: number;
  rentalId: number;
  machineName: string;
  owner: AdminPerson;
  renter: AdminPerson;
  claimed: number;
  approved: number | null;
  status: "OPEN" | "APPROVED" | "REJECTED";
  createdAt: string;
}

export interface AdminDamageDetails {
  claim: AdminDamageClaim;
  ownerStatement: string | null;
  renterStatement: string | null;
  decisionReason: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
}

export interface AdminOwnerAppeal {
  id: number;
  user: AdminPerson;
  status: "OPEN" | "ACCEPTED" | "REJECTED";
  createdAt: string;
}

/** A rental the owner gave up. */
export interface AdminBlockCause {
  rentalId: number;
  machineName: string;
  renter: AdminPerson;
  startAt: string;
  /** OWNER_NO_SHOW when the renter reported it. */
  reason: string;
  note: string | null;
  cancelledAt: string;
}

export interface AdminOwnerAppealDetails {
  appeal: AdminOwnerAppeal;
  statement: string;
  decisionReason: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  causes: AdminBlockCause[];
}

/** A machine that should be back by now. */
export interface AdminOverdueRental {
  id: number;
  machineName: string;
  renter: AdminPerson;
  renterPhone: string | null;
  owner: AdminPerson;
  endAt: string;
  /** When the owner reported it, null when that did not happen. */
  notBackReportedAt: string | null;
  /** The next rental of this machine, null without one. */
  next: { id: number; renter: AdminPerson; status: string; startAt: string } | null;
}

export interface AdminContent {
  id: number;
  title: string;
  text: string | null;
  owner: AdminPerson;
  /** Null while it is visible. */
  hiddenReason: string | null;
  hiddenAt: string | null;
  createdAt: string;
}

export interface AdminCategory {
  id: number;
  name: string;
  nameBn: string | null;
  domain: "LABOR" | "MACHINERY";
  active: boolean;
  /** Gigs, job posts and workers, or machines. */
  uses: number;
}

export interface AdminNumbers {
  newUsers: number;
  workRequests: number;
  confirmed: number;
  completed: number;
  cancelled: number;
  rentals: number;
  kept: number;
}

export interface AdminDashboard {
  /** First and last day of the period. */
  from: string;
  to: string;
  open: { kind: "PAYMENTS" | "REPORTS" | "DISPUTES" | "APPEALS" | "DAMAGE" | "OWNER_APPEALS" | "NOT_BACK"; count: number; oldest: string | null }[];
  now: AdminNumbers;
  before: AdminNumbers;
  onlineWorkers: number;
  /** At least the last 7 days. */
  days: { day: string; requests: number; completed: number }[];
  categories: { name: string; count: number }[];
}

/** Demand in a square of about 2 km around the point. */
export interface DemandArea extends GeoPoint {
  area: string;
  requests: number;
  workers: number;
  online: number;
}

/** Live requests of one area and category that ended without a worker. */
export interface FailedSearches {
  area: string;
  category: string;
  total: number;
  failed: number;
  nobodyNearby: number;
  nobodyAccepted: number;
  customerCancelled: number;
  hour: number;
}

export interface AdminHint {
  key: string;
  kind: "SHARED_BKASH" | "CANCELLATIONS" | "MUTUAL_FIVE_STARS";
  users: AdminPerson[];
  count: number;
  latest: string | null;
}

export interface AdminSetting {
  name: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
}

export type AnnouncementAudience = "ALL" | "CUSTOMER" | "WORKER";

export interface AdminAnnouncement {
  id: number;
  adminName: string;
  audience: AnnouncementAudience;
  textBn: string;
  textEn: string;
  push: boolean;
  sent: number;
  createdAt: string;
  /** Null while it is still being sent. */
  finishedAt: string | null;
}
