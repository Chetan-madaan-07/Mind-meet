import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { API_BASE_URL } from "../config";
import { colors } from "../theme";

/**
 * Dev-only: shows which base URL the app uses and lets you ping /health.
 * If this fails, signup/login will fail too — fix IP / firewall / Wi‑Fi first.
 */
export function DevApiStatus() {
  const [testing, setTesting] = useState(false);

  if (!__DEV__) {
    return null;
  }

  async function testConnection() {
    if (!API_BASE_URL) {
      Alert.alert(
        "API URL not set",
        "Add EXPO_PUBLIC_API_URL=http://YOUR_PC_IP:8000 to mobile/.env, then stop Expo and run: npx expo start --clear"
      );
      return;
    }

    const url = `${API_BASE_URL}/health`;
    setTesting(true);
    try {
      const res = await fetch(url, { method: "GET" });
      const body = await res.text();
      Alert.alert(
        res.ok ? "OK — API reachable" : `HTTP ${res.status}`,
        `${url}\n\n${body.slice(0, 300)}`
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert(
        "Cannot reach API",
        `Request: GET ${url}\n\n${msg}\n\n` +
          "Checklist:\n" +
          "1) Phone + PC on same Wi‑Fi (not guest / isolated).\n" +
          "2) PC IP matches .env — run ipconfig, update EXPO_PUBLIC_API_URL.\n" +
          "3) Backend: uvicorn app.main:app --host 0.0.0.0 --port 8000\n" +
          "4) Windows Firewall: allow TCP 8000 inbound.\n" +
          "5) After editing .env: npx expo start --clear (reloads env).\n" +
          "6) Try: npm run start:lan instead of --tunnel."
      );
    } finally {
      setTesting(false);
    }
  }

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Development</Text>
      <Text style={styles.hint}>API base (from env):</Text>
      <Text style={styles.url} selectable>
        {API_BASE_URL || "(missing — set EXPO_PUBLIC_API_URL)"}
      </Text>
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [styles.btn, pressed && styles.btnPressed]}
        onPress={testConnection}
        disabled={testing}
      >
        {testing ? (
          <ActivityIndicator color={colors.text} size="small" />
        ) : (
          <Text style={styles.btnText}>Test API (/health)</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: 28,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  title: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  hint: { color: colors.textMuted, fontSize: 12, marginBottom: 4 },
  url: { color: colors.text, fontSize: 12, marginBottom: 12 },
  btn: {
    alignSelf: "flex-start",
    backgroundColor: colors.surface2,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnPressed: { opacity: 0.85 },
  btnText: { color: colors.primary, fontSize: 14, fontWeight: "600" },
});
