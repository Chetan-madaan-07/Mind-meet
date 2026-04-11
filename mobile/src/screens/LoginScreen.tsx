import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { loginRequest, meRequest } from "../api/auth";
import { setToken } from "../auth/tokenStorage";
import { DevApiStatus } from "../components/DevApiStatus";
import { FormField } from "../components/FormField";
import { PrimaryButton } from "../components/PrimaryButton";
import { colors } from "../theme";
import type { AuthStackParamList } from "../navigation/types";
import type { UserMe } from "../api/auth";

type Props = NativeStackScreenProps<AuthStackParamList, "Login"> & {
  onAuthed: (user: UserMe) => void;
};

export function LoginScreen({ navigation, onAuthed }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const { access_token } = await loginRequest(email.trim(), password);
      await setToken(access_token);
      const user = await meRequest(access_token);
      onAuthed(user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.brand}>MeetMind</Text>
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.sub}>Sign in to continue</Text>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <FormField
            label="Email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />
          <FormField
            label="Password"
            secureTextEntry
            autoComplete="password"
            value={password}
            onChangeText={setPassword}
          />

          <PrimaryButton title="Sign in" onPress={submit} loading={loading} />

          <View style={styles.footer}>
            <Text style={styles.footerText}>New here?</Text>
            <Pressable onPress={() => navigation.navigate("Signup")} hitSlop={8}>
              <Text style={styles.link}>Create an account</Text>
            </Pressable>
          </View>

          <DevApiStatus />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 32 },
  header: { marginBottom: 28 },
  brand: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 12,
  },
  title: { color: colors.text, fontSize: 28, fontWeight: "700" },
  sub: { color: colors.textMuted, fontSize: 16, marginTop: 8 },
  error: {
    color: colors.danger,
    marginBottom: 12,
    fontSize: 14,
    lineHeight: 20,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 24,
  },
  footerText: { color: colors.textMuted, fontSize: 15 },
  link: { color: colors.primary, fontSize: 15, fontWeight: "600" },
});
