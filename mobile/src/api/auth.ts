import { API_BASE_URL } from "../config";
import { formatApiError } from "./errors";

export const TOKEN_KEY = "meetmind_access_token";

export type TokenPayload = {
  access_token: string;
  token_type: string;
};

export type UserMe = {
  id: string;
  email: string;
  name: string;
  plan: string;
  created_at: string;
  role: string;
  manager_id: string | null;
};

/**
 * Generic API fetch wrapper
 */
async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const url = `${API_BASE_URL}${path}`;

  try {
    const response = await fetch(url, options);
    return response;
  } catch (error) {
    console.error("API connection error:", error);
    throw new Error(`Cannot connect to server: ${API_BASE_URL}`);
  }
}

/**
 * Register user
 */
export async function registerRequest(
  name: string,
  email: string,
  password: string,
  accountType: "manager" | "employee",
  managerEmail: string | null
): Promise<TokenPayload> {
  const res = await apiFetch("/auth/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name,
      email,
      password,
      account_type: accountType,
      manager_email: managerEmail,
    }),
  });

  if (!res.ok) throw new Error(await formatApiError(res));
  return res.json();
}

/**
 * Login user
 */
export async function loginRequest(
  email: string,
  password: string
): Promise<TokenPayload> {
  const res = await apiFetch("/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) throw new Error(await formatApiError(res));
  return res.json();
}

/**
 * Get current user
 */
export async function meRequest(token: string): Promise<UserMe> {
  const res = await apiFetch("/auth/me", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) throw new Error(await formatApiError(res));
  return res.json();
}