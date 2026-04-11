import { API_BASE_URL, API_URL_SETUP_HINT } from "../config";
import { formatApiError } from "./errors";

const TOKEN_KEY = "meetmind_access_token";

export type TokenPayload = { access_token: string; token_type: string };

export type UserMe = {
  id: string;
  email: string;
  name: string;
  plan: string;
  created_at: string;
  role: string;
  manager_id: string | null;
};

function ensureBaseUrl(): string {
  if (!API_BASE_URL) {
    throw new Error(API_URL_SETUP_HINT);
  }
  return API_BASE_URL;
}

async function safeFetch(path: string, init: RequestInit): Promise<Response> {
  const base = ensureBaseUrl();
  const url = `${base}${path}`;
  try {
    return await fetch(url, init);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (
      msg.toLowerCase().includes("network request failed") ||
      e instanceof TypeError
    ) {
      throw new Error(
        `Cannot reach the API at ${base}.\n\n` +
          "• If you use --tunnel, set EXPO_PUBLIC_API_URL to http://<PC_LAN_IP>:8000 in mobile/.env.\n" +
          "• Run the backend with: uvicorn app.main:app --host 0.0.0.0 --port 8000\n" +
          "• Allow port 8000 in Windows Firewall.\n" +
          `(${msg})`
      );
    }
    throw e;
  }
}

export async function registerRequest(
  name: string,
  email: string,
  password: string,
  accountType: "manager" | "employee",
  managerEmail: string | null
): Promise<TokenPayload> {
  const res = await safeFetch("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      email,
      password,
      account_type: accountType,
      manager_email: managerEmail,
    }),
  });
  if (!res.ok) throw new Error(await formatApiError(res));
  return res.json() as Promise<TokenPayload>;
}

export async function loginRequest(email: string, password: string): Promise<TokenPayload> {
  const res = await safeFetch("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(await formatApiError(res));
  return res.json() as Promise<TokenPayload>;
}

export async function meRequest(token: string): Promise<UserMe> {
  const res = await safeFetch("/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(await formatApiError(res));
  return res.json() as Promise<UserMe>;
}

export { TOKEN_KEY };
