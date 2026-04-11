import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { meRequest } from "../api/auth";
import { getToken } from "../auth/tokenStorage";
import { useVoiceCall } from "../hooks/useVoiceCall";
import { colors } from "../theme";
import type { MainStackParamList } from "../navigation/types";

// RTCView is only needed for video streams.
// For audio-only calls the streams play automatically — no RTCView required.

function VoiceCallSession({
  roomId,
  title,
  token,
  selfId,
  onEnd,
}: {
  roomId: string;
  title: string;
  token: string;
  selfId: string;
  onEnd: () => void;
}) {
  const [muted, setMuted] = useState(false);
  const { localStream, peers, status, error, hangUp } = useVoiceCall(
    roomId,
    token,
    selfId
  );

  useEffect(() => {
    if (!localStream) return;
    const track = localStream.getAudioTracks()[0];
    if (track) track.enabled = !muted;
  }, [muted, localStream]);

  function endCall() {
    hangUp();
    onEnd();
  }

  const participants: { id: string; name: string; isLocal: boolean }[] = [
    { id: selfId, name: "You", isLocal: true },
    ...peers.map((p) => ({ id: p.id, name: p.name, isLocal: false })),
  ];

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.status}>
          {error ? error : status === "connected" ? "Voice connected" : status}
        </Text>
      </View>

      <View style={styles.grid}>
        {participants.slice(0, 6).map((p) => (
          <View key={p.id} style={styles.tile}>
            <View style={styles.tileAvatar}>
              <Text style={styles.tileInitial}>{p.name.slice(0, 1).toUpperCase()}</Text>
            </View>
            <Text style={styles.tileName} numberOfLines={1}>
              {p.name}
            </Text>
            {p.isLocal && muted ? <Text style={styles.mutedLabel}>Muted</Text> : null}
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        <Pressable
          style={[styles.roundBtn, muted && styles.roundBtnDanger]}
          onPress={() => setMuted((m) => !m)}
        >
          <Text style={styles.roundBtnText}>{muted ? "Unmute" : "Mute"}</Text>
        </Pressable>
        <Pressable style={[styles.roundBtn, styles.endBtn]} onPress={endCall}>
          <Text style={styles.endBtnText}>End call</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

export function VoiceCallScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const route = useRoute<RouteProp<MainStackParamList, "VoiceCall">>();
  const { roomId, title } = route.params;
  const [token, setTokenState] = useState<string | null>(null);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const t = await getToken();
        if (!t) {
          setLoadError("No auth token found. Please sign in again.");
          return;
        }
        setTokenState(t);
        const user = await meRequest(t);
        setSelfId(user.id);
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : "Failed to authenticate for call");
      }
    })();
  }, []);

  if (loadError) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{loadError}</Text>
        <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  if (!token || !selfId) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.muted, { marginTop: 16 }]}>Connecting…</Text>
      </View>
    );
  }

  return (
    <VoiceCallSession
      roomId={roomId}
      title={title}
      token={token}
      selfId={selfId}
      onEnd={() => navigation.goBack()}
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0b1224" },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  topBar: { paddingHorizontal: 24, paddingBottom: 16 },
  title: { color: colors.text, fontSize: 22, fontWeight: "700", textAlign: "center" },
  status: { color: colors.textMuted, fontSize: 14, textAlign: "center", marginTop: 8 },
  grid: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    paddingHorizontal: 12,
    gap: 12,
  },
  tile: {
    width: "44%",
    aspectRatio: 0.9,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  tileAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#1e293b",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  tileInitial: { color: colors.text, fontSize: 28, fontWeight: "700" },
  tileName: { color: colors.text, fontSize: 16, fontWeight: "600", textAlign: "center" },
  mutedLabel: { color: colors.danger, fontSize: 12, marginTop: 6 },
  actions: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 20,
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
  roundBtn: {
    backgroundColor: colors.surface2,
    paddingVertical: 16,
    paddingHorizontal: 28,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  roundBtnDanger: { borderColor: colors.danger },
  roundBtnText: { color: colors.text, fontSize: 16, fontWeight: "700" },
  endBtn: { backgroundColor: "#dc2626", borderColor: "#dc2626" },
  endBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  muted: { color: colors.textMuted },
  errorText: { color: colors.danger, fontSize: 16, textAlign: "center", lineHeight: 22, marginBottom: 16 },
  backBtn: { paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12, backgroundColor: colors.surface2 },
  backBtnText: { color: colors.primary, fontSize: 16, fontWeight: "600" },
});
