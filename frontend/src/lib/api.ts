import type { GeoPoint } from "@/lib/location";

export type UserRole = "CUSTOMER" | "WORKER" | "MACHINE_OWNER" | "SERVICE_PROVIDER";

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
}

export interface VerifyLocationPayload {
  address: string;
  latitude: number;
  longitude: number;
}

export interface MarketplaceLaborItem {
  workerId: number;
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

export interface MarketplaceEquipmentItem {
  id: number;
  name: string;
  categoryName: string;
  description: string | null;
  ownerName: string;
  ownerArea: string | null;
  hourlyRate: number | null;
  dailyRate: number | null;
  weeklyRate: number | null;
  operatorIncluded: boolean;
  deliveryAvailable: boolean;
  status: string;
}

export interface MarketplaceData {
  labors: MarketplaceLaborItem[];
  equipment: MarketplaceEquipmentItem[];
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
}

/** A service a worker offers, as customers see it. */
export interface GigCard extends Pick<Gig, "id" | "category" | "title" | "description" | "price" | "priceUnit"> {
  workerId: number;
  workerName: string;
  workerImageUrl: string | null;
  online: boolean;
  distanceKm: number | null;
  /** Zero without reviews. */
  averageRating: number;
  totalReviews: number;
}

/** The point is rounded, it is not where the worker exactly is. */
export interface MapWorker extends GeoPoint, Omit<MarketplaceLaborItem, "area" | "averageRating" | "totalReviews"> {
  distanceKm: number;
}

export interface WorkerMapData {
  center: GeoPoint;
  /** Nearest first. */
  workers: MapWorker[];
}

export interface JobPost {
  id: number;
  status: "OPEN" | "PARTIALLY_FILLED" | "FILLED" | "CANCELLED" | "EXPIRED";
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
}

export interface Applicant {
  applicationId: number;
  status: JobApplication["status"];
  workerId: number;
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
    | "WORKER_ACCEPTED"
    | "WORKER_BOOKED"
    | "PAYMENT_REVIEW"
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
    | "PAYOUT_WAITING";
  /** A name, an area, a job title or an amount in taka, depending on the type. */
  subject: string;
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
  advanceAmount: number | null;
  /** Who says that the work is done, while the other side has not answered yet. */
  completionBy: "CUSTOMER" | "WORKER" | null;
  /** The confirmed work can still be cancelled. */
  cancellable: boolean;
  /** Only when CANCELLED. */
  cancelledBy: "CUSTOMER" | "WORKER" | null;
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

/** A countdown of minutes is running. */
export function hasDeadline(status: WorkRequest["status"]): boolean {
  return status === "OPEN" || status === "HELD" || status === "AWAITING_PAYMENT";
}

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
  | "OTHER";

export interface WorkItem {
  id: number;
  status: "REQUESTED" | "HELD" | "AWAITING_PAYMENT" | "CONFIRMED" | "COMPLETED";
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

export interface WorkerOverview {
  upcomingWork: number;
  pendingApplications: number;
  activeGigs: number;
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
}

export type GigPayload = Omit<Gig, "id" | "category"> & { categoryId: number };

export interface JobApplication {
  id: number;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  title: string;
  category: WorkCategory;
  wage: number;
  area: string;
  startAt: string;
  endAt: string;
}

export interface WorkList {
  requests: WorkItem[];
  applications: JobApplication[];
}

export interface ChatMessage {
  id: number;
  mine: boolean;
  body: string;
  createdAt: string;
}

export interface Chat {
  /** The confirmed work request the chat belongs to. */
  id: number;
  category: WorkCategory;
  otherName: string;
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
  return role === "WORKER" ? "/worker" : "/dashboard";
}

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
    window.location.assign("/login");
  }

  const data = (await res.json().catch(() => null)) as
    | (TResponse & { message?: string; errors?: Record<string, string> })
    | null;

  if (!res.ok) {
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

/** Succeeds for unknown emails too, so nobody can find out who has an account. */
export async function requestPasswordReset(email: string): Promise<void> {
  await requestJson("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
}

/** `token` comes from the emailed link. */
export async function resetPassword(token: string, password: string): Promise<void> {
  await requestJson("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) });
}

/** Signs out and opens the main page. */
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
  window.location.replace("/");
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

export async function changeWorkRequest(id: number, action: "confirm" | "complete" | "not-complete"): Promise<void> {
  await requestJson(`/api/customer/work-requests/${id}/${action}`, { method: "POST" }, true);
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

export function fetchWorkerProfile(workerId: number): Promise<WorkerProfileData> {
  return requestJson<WorkerProfileData>(`/api/marketplace/workers/${workerId}`, undefined, true);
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

export function fetchJobs(page: number): Promise<{ items: JobItem[]; hasMore: boolean }> {
  return requestJson<{ items: JobItem[]; hasMore: boolean }>(`/api/worker/jobs?page=${page}`, undefined, true);
}

/** Without a point, the backend uses the worker's online or saved location. */
export function fetchJobMap(point: GeoPoint | null): Promise<JobMapData> {
  return requestJson<JobMapData>(`/api/worker/jobs/map${pointQuery(point)}`, undefined, true);
}

/** Rounded to about 100 m, exact enough for a map and kinder in server logs. */
function pointQuery(point: GeoPoint | null): string {
  return point ? `?latitude=${point.latitude.toFixed(3)}&longitude=${point.longitude.toFixed(3)}` : "";
}

export function fetchWorkerOverview(): Promise<WorkerOverview> {
  return requestJson<WorkerOverview>("/api/worker/overview", undefined, true);
}

export function fetchGigs(): Promise<Gig[]> {
  return requestJson<Gig[]>("/api/worker/gigs", undefined, true);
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

export function fetchChats(): Promise<Chat[]> {
  return requestJson<Chat[]>("/api/chats", undefined, true);
}

/** The latest messages, or the ones before `beforeId`. Oldest first. */
export function fetchMessages(chatId: number, beforeId?: number): Promise<{ items: ChatMessage[]; hasMore: boolean }> {
  const query = beforeId ? `?before=${beforeId}` : "";
  return requestJson<{ items: ChatMessage[]; hasMore: boolean }>(`/api/chats/${chatId}/messages${query}`, undefined, true);
}

export function sendMessage(chatId: number, body: string): Promise<ChatMessage> {
  return requestJson<ChatMessage>(`/api/chats/${chatId}/messages`, {
    method: "POST",
    body: JSON.stringify({ body }),
  }, true);
}

/** Returns the chats with their new unread counts. */
export function markChatRead(chatId: number): Promise<Chat[]> {
  return requestJson<Chat[]>(`/api/chats/${chatId}/read`, { method: "POST" }, true);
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
