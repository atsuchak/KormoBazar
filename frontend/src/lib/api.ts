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
  message: string;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://localhost:8080";

async function postAuth<TPayload>(path: string, payload: TPayload): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => null)) as
    | (AuthResponse & { message?: string })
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
  return postAuth("/api/auth/signup", payload);
}

export function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  return postAuth("/api/auth/login", payload);
}
