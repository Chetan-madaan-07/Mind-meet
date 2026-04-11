import Constants from "expo-constants";
import { Platform } from "react-native";

function trimTrailingSlash(url: string | undefined): string | undefined {
  return url?.replace(/\/$/, "");
}

/** True for e.g. 192.168.1.10 — LAN address of your dev PC. */
function isLanIPv4(host: string): boolean {
  if (host === "127.0.0.1") return false;
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
}

/** Metro is tunneled (ngrok / exp.direct); host is NOT your PC's LAN IP. */
function isTunnelMetroHost(hostUri: string): boolean {
  const h = hostUri.toLowerCase();
  return h.includes("exp.direct") || h.includes("ngrok") || h.includes("ngrok-free");
}

/**
 * Shown when tunnel is on but EXPO_PUBLIC_API_URL is missing — API must target your PC on LAN.
 */
export const API_URL_SETUP_HINT =
  "With expo start --tunnel, Metro uses a cloud URL, but your FastAPI server is still on your PC. " +
  "Add this to mobile/.env (use your PC IPv4 from ipconfig), then restart Expo:\n" +
  "EXPO_PUBLIC_API_URL=http://YOUR_PC_LAN_IP:8000\n\n" +
  "Or use LAN mode instead (same Wi‑Fi, no tunnel): npx expo start --lan";

function resolveBaseUrl(): string {
  const env = trimTrailingSlash(process.env.EXPO_PUBLIC_API_URL);
  if (env) return env;

  const hostUri = Constants.expoConfig?.hostUri ?? "";

  // Tunnel: hostUri like "abc-8081.exp.direct" — cannot derive PC IP; user must set .env
  if (hostUri && isTunnelMetroHost(hostUri)) {
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.warn("[MeetMind]", API_URL_SETUP_HINT);
    }
    return "";
  }

  const host = hostUri.split(":")[0]?.trim();
  if (__DEV__ && host && isLanIPv4(host)) {
    return `http://${host}:8000`;
  }

  if (Platform.OS === "android") {
    return "http://10.0.2.2:8000";
  }
  return "http://127.0.0.1:8000";
}

export const API_BASE_URL = resolveBaseUrl();

/** WebSocket URL for signaling (same host as API). */
export function getWsBaseUrl(): string {
  const base = API_BASE_URL.replace(/\/$/, "");
  if (base.startsWith("https://")) return base.replace(/^https/, "wss");
  return base.replace(/^http/, "ws");
}

if (__DEV__) {
  // eslint-disable-next-line no-console
  console.log("[MeetMind] API_BASE_URL =", API_BASE_URL || "(not set — see tunnel / .env)");
}
