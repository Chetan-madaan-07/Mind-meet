// src/config.ts

/**
 * Production API base URL
 */
export const API_BASE_URL = "https://mind-meet.onrender.com";

/**
 * WebSocket base URL (auto converts http → ws, https → wss)
 */
export const WS_BASE_URL = API_BASE_URL.replace(/^https/, "wss").replace(/^http/, "ws");

/**
 * Helper: Get full API endpoint
 */
export const getApiUrl = (path: string) => {
  return `${API_BASE_URL}${path}`;
};

/**
 * Helper: Get full WebSocket endpoint
 */
export const getWsUrl = (path: string) => {
  return `${WS_BASE_URL}${path}`;
};

// Debug log (only in development)
if (__DEV__) {
  console.log("[MeetMind] API_BASE_URL =", API_BASE_URL);
  console.log("[MeetMind] WS_BASE_URL =", WS_BASE_URL);
}