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

import { meRequest, registerRequest } from "../api/auth";
import { setToken } from "../auth/tokenStorage";
import { DevApiStatus } from "../components/DevApiStatus";
import { FormField } from "../components/FormField";
import { PrimaryButton } from "../components/PrimaryButton";
import { colors } from "../theme";
import type { AuthStackParamList } from "../navigation/types";
import type { UserMe } from "../api/auth";

type Props = NativeStackScreenProps<AuthStackParamList, "Signup"> & {
  onAuthed: (user: UserMe) => void;
};

export function SignupScreen({ navigation, onAuthed }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountType, setAccountType] = useState<"manager" | "employee">("employee");
  const [managerEmail, setManagerEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const { access_token } = await registerRequest(
        name.trim(),
        email.trim(),
        password,
        accountType,
        accountType === "employee" ? managerEmail.trim() || null : null
      );
      await setToken(access_token);
      const user = await meRequest(access_token);
      onAuthed(user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create account");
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
            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.sub}>8+ characters for your password</Text>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Text style={styles.sectionLabel}>Account type</Text>
          <View style={styles.row}>
            <Pressable
              style={[styles.chip, accountType === "manager" && styles.chipOn]}
              onPress={() => setAccountType("manager")}
            >
              <Text style={[styles.chipText, accountType === "manager" && styles.chipTextOn]}>
                Manager
              </Text>
            </Pressable>
            <Pressable
              style={[styles.chip, accountType === "employee" && styles.chipOn]}
              onPress={() => setAccountType("employee")}
            >
              <Text style={[styles.chipText, accountType === "employee" && styles.chipTextOn]}>
                Employee
              </Text>
            </Pressable>
          </View>
          {accountType === "employee" ? (
            <FormField
              label="Manager's email"
              keyboardType="email-address"
              autoCapitalize="none"
              value={managerEmail}
              onChangeText={setManagerEmail}
              placeholder="your.manager@company.com"
            />
          ) : null}

          <FormField label="Name" value={name} onChangeText={setName} autoComplete="name" />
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
            autoComplete="new-password"
            value={password}
            onChangeText={setPassword}
          />

          <PrimaryButton title="Sign up" onPress={submit} loading={loading} />

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <Pressable onPress={() => navigation.navigate("Login")} hitSlop={8}>
              <Text style={styles.link}>Sign in</Text>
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
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 13,
    marginBottom: 10,
    fontWeight: "600",
  },
  row: { flexDirection: "row", gap: 10, marginBottom: 16 },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface2,
  },
  chipOn: {
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  chipText: { color: colors.textMuted, fontSize: 15, fontWeight: "600" },
  chipTextOn: { color: colors.primary },
});
