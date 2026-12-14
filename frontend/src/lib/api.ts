export type UserRole = "CUSTOMER" | "WORKER" | "MACHINE_OWNER" | "SERVICE_PROVIDER";

export interface SignupPayload {
  fullName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: UserRole;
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

export interface ProfileChecklistItem {
  key:
    | "full_name"
    | "email"
    | "email_verified"
    | "phone"
    | "address_verified"
    | "nid_verified";
  weight: number;
  completed: boolean;
}

export interface CustomerDashboardData {
  profile: {
    id: number;
    fullName: string;
    username: string;
    email: string;
    phone: string | null;
    address: string | null;
    profileImageUrl: string | null;
    role: UserRole;
    profileCompleted: boolean;
    completionPercentage: number;
    checklist: ProfileChecklistItem[];
  };
  stats: {
    activeBookingsCount: number;
    completedJobsCount: number;
    totalPostsCount: number;
    escrowHeldAmount: number;
    unreadNotificationsCount: number;
    availableWorkersCount: number;
    availableMachinesCount: number;
    availableServicesCount: number;
  };
  recentBookings: Array<{
    id: number;
    bookingType: "LABOR" | "MACHINERY" | "SERVICE";
    jobAddress: string;
    notes: string | null;
    totalAmount: number;
    status: string;
    startAt: string | null;
    endAt: string | null;
    createdAt: string | null;
  }>;
  marketplacePreview: {
    workers: Array<{
      workerId: number;
      fullName: string;
      address: string | null;
      skills: string;
      expectedDailyWage: number;
      experienceYears: number;
      serviceRadiusKm: number;
      availabilityStatus: string;
      nidVerified: boolean;
    }>;
    machines: Array<{
      id: number;
      name: string;
      categoryName: string;
      ownerName: string;
      hourlyRate: number | null;
      dailyRate: number | null;
      weeklyRate: number | null;
      operatorIncluded: boolean;
      deliveryAvailable: boolean;
      status: string;
    }>;
    services: Array<{
      id: number;
      title: string;
      categoryName: string;
      providerName: string;
      basePrice: number;
      priceUnit: string;
      availabilityStatus: string;
    }>;
  };
}

export interface UserProfileData {
  id: number;
  fullName: string;
  username: string;
  email: string;
  phone: string | null;
  address: string | null;
  profileImageUrl: string | null;
  role: UserRole;
  emailVerified: boolean;
  addressVerified: boolean;
  nidVerified: boolean;
  otpVerified: boolean;
  profileCompleted: boolean;
  completionPercentage: number;
  checklist: ProfileChecklistItem[];
  location: {
    latitude: number;
    longitude: number;
  } | null;
}

export interface UpdateProfilePayload {
  fullName: string;
  phone: string;
}

export interface VerifyLocationPayload {
  address: string;
  latitude: number;
  longitude: number;
}

export interface EmailVerifyResult {
  userId: number;
  email: string;
  message: string;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://localhost:8080";

const SESSION_STORAGE_KEY = "kormobazar_session";

async function requestJson<TResponse>(path: string, init?: RequestInit): Promise<TResponse> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const data = (await res.json().catch(() => null)) as
    | (TResponse & { message?: string })
    | null;

  if (!res.ok) {
    throw new Error(data?.message || "Request failed. Please try again.");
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

export function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  return requestJson<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchCustomerDashboard(userId: number): Promise<CustomerDashboardData> {
  return requestJson<CustomerDashboardData>(`/api/customer/dashboard?userId=${userId}`, {
    method: "GET",
  });
}

export function fetchUserProfile(userId: number): Promise<UserProfileData> {
  return requestJson<UserProfileData>(`/api/profile?userId=${userId}`, {
    method: "GET",
  });
}

export function updateUserProfile(
  userId: number,
  payload: UpdateProfilePayload
): Promise<UserProfileData> {
  return requestJson<UserProfileData>(`/api/profile?userId=${userId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function verifyUserLocation(
  userId: number,
  payload: VerifyLocationPayload
): Promise<UserProfileData> {
  return requestJson<UserProfileData>(`/api/profile/location?userId=${userId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function sendEmailVerificationLink(userId: number): Promise<{ message: string }> {
  return requestJson<{ message: string }>(
    `/api/profile/send-verification-email?userId=${userId}`,
    { method: "POST" }
  );
}

export function verifyEmailByToken(token: string): Promise<EmailVerifyResult> {
  return requestJson<EmailVerifyResult>(
    `/api/profile/verify-email?token=${encodeURIComponent(token)}`,
    { method: "POST" }
  );
}

export function updateUserAvatar(
  userId: number,
  imageDataUrl: string | null
): Promise<UserProfileData> {
  return requestJson<UserProfileData>(`/api/profile/avatar?userId=${userId}`, {
    method: "PUT",
    body: JSON.stringify({ imageDataUrl }),
  });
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

export function clearUserSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SESSION_STORAGE_KEY);
}
