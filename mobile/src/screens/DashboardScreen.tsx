import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { acceptInvitation, createCall, declineInvitation, fetchIncomingInvitations } from "../api/calls";
import type { Invitation } from "../api/calls";
import { fetchTeamMembers } from "../api/team";
import type { TeamMember } from "../api/team";
import type { UserMe } from "../api/auth";
import { PrimaryButton } from "../components/PrimaryButton";
import { colors } from "../theme";
import type { MainStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<MainStackParamList, "Dashboard"> & {
  user: UserMe;
  token: string;
  onSignOut: () => void;
};

export function DashboardScreen({ navigation, user, token, onSignOut }: Props) {
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [incoming, setIncoming] = useState<Invitation[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      if (user.role === "manager") {
        setTeam(await fetchTeamMembers(token));
      } else {
        setIncoming(await fetchIncomingInvitations(token));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, user.role]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (user.role !== "employee") return;
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load, user.role]);

  function toggle(id: string) {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function startCall() {
    setStarting(true);
    setError(null);
    try {
      const room = await createCall(token, Array.from(selected), "Team voice call");
      navigation.navigate("VoiceCall", { roomId: room.id, title: room.title });
      setSelected(new Set());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start call");
    } finally {
      setStarting(false);
    }
  }

  async function joinInvite(inv: Invitation) {
    try {
      await acceptInvitation(token, inv.room.id);
      navigation.navigate("VoiceCall", {
        roomId: inv.room.id,
        title: inv.room.title,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not join");
    }
  }

  async function declineInvite(roomId: string) {
    try {
      await declineInvitation(token, roomId);
      await load();
    } catch {
      /* ignore */
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.primary} />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello,</Text>
            <Text style={styles.name}>{user.name}</Text>
            <View style={styles.badgeRow}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{user.role === "manager" ? "Manager" : "Team member"}</Text>
              </View>
            </View>
          </View>
          <Pressable onPress={onSignOut} style={styles.signOut} hitSlop={12}>
            <Text style={styles.signOutText}>Sign out</Text>
          </Pressable>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
        ) : user.role === "manager" ? (
          <>
            <Text style={styles.sectionTitle}>Your team</Text>
            <Text style={styles.sectionSub}>Select people to invite, then start a voice call.</Text>
            <FlatList
              data={team}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
              renderItem={({ item }) => {
                const on = selected.has(item.id);
                return (
                  <Pressable
                    style={[styles.memberRow, on && styles.memberRowOn]}
                    onPress={() => toggle(item.id)}
                  >
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{item.name.slice(0, 1).toUpperCase()}</Text>
                    </View>
                    <View style={styles.memberMeta}>
                      <Text style={styles.memberName}>{item.name}</Text>
                      <Text style={styles.memberEmail}>{item.email}</Text>
                    </View>
                    <View style={[styles.check, on && styles.checkOn]}>
                      {on ? <Text style={styles.checkMark}>✓</Text> : null}
                    </View>
                  </Pressable>
                );
              }}
              ListEmptyComponent={
                <Text style={styles.empty}>No employees yet. Ask teammates to register as employees with your email as manager.</Text>
              }
            />
            <PrimaryButton
              title={starting ? "Starting…" : "Start voice call"}
              onPress={startCall}
              loading={starting}
            />
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Incoming calls</Text>
            <Text style={styles.sectionSub}>Your manager can invite you to a voice room.</Text>
            {incoming.map((inv) => (
              <View key={inv.id} style={styles.inviteCard}>
                <View style={styles.inviteRow}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{inv.host.name.slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <View style={styles.memberMeta}>
                    <Text style={styles.memberName}>{inv.host.name}</Text>
                    <Text style={styles.inviteTitle}>{inv.room.title}</Text>
                  </View>
                </View>
                <View style={styles.inviteActions}>
                  <Pressable style={styles.declineBtn} onPress={() => declineInvite(inv.room.id)}>
                    <Text style={styles.declineText}>Decline</Text>
                  </Pressable>
                  <Pressable style={styles.joinBtn} onPress={() => joinInvite(inv)}>
                    <Text style={styles.joinText}>Join call</Text>
                  </Pressable>
                </View>
              </View>
            ))}
            {incoming.length === 0 ? (
              <Text style={styles.empty}>No incoming calls. Pull to refresh.</Text>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 20, paddingBottom: 32 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 24,
  },
  greeting: { color: colors.textMuted, fontSize: 15 },
  name: { color: colors.text, fontSize: 26, fontWeight: "700", marginTop: 4 },
  badgeRow: { flexDirection: "row", marginTop: 10 },
  badge: {
    backgroundColor: colors.surface2,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badgeText: { color: colors.primary, fontSize: 12, fontWeight: "700" },
  signOut: { paddingVertical: 8, paddingHorizontal: 4 },
  signOutText: { color: colors.textMuted, fontSize: 15 },
  sectionTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 6,
  },
  sectionSub: { color: colors.textMuted, fontSize: 14, marginBottom: 16, lineHeight: 20 },
  error: { color: colors.danger, marginBottom: 12, fontSize: 14 },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  memberRowOn: { borderColor: colors.primary },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.text, fontSize: 20, fontWeight: "700" },
  memberMeta: { flex: 1, marginLeft: 12 },
  memberName: { color: colors.text, fontSize: 17, fontWeight: "600" },
  memberEmail: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  checkMark: { color: "#fff", fontSize: 14, fontWeight: "600" },
  empty: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: 8 },
  inviteCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inviteRow: { flexDirection: "row", alignItems: "center" },
  inviteTitle: { color: colors.textMuted, fontSize: 14, marginTop: 4 },
  inviteActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 16,
  },
  declineBtn: { paddingVertical: 10, paddingHorizontal: 16 },
  declineText: { color: colors.textMuted, fontSize: 16, fontWeight: "600" },
  joinBtn: {
    backgroundColor: "#22c55e",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    minWidth: 120,
    alignItems: "center",
  },
  joinText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
