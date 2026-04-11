import { useCallback, useEffect, useRef, useState } from "react";
import {
  MediaStream,
  RTCIceCandidate,
  RTCPeerConnection,
  RTCSessionDescription,
  mediaDevices,
} from "react-native-webrtc";

import { getWsBaseUrl } from "../config";

const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export type PeerProfile = { id: string; name: string; email: string };

type SignalMsg = {
  type: string;
  from_id?: string;
  signal_type?: string;
  sdp?: string;
  candidate?: { candidate: string; sdpMLineIndex: number | null; sdpMid: string | null };
  to_id?: string;
};

function shouldOffer(localId: string, remoteId: string): boolean {
  return localId < remoteId;
}

export function useVoiceCall(roomId: string, token: string, selfId: string) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<{ peerId: string; stream: MediaStream }[]>([]);
  const [peers, setPeers] = useState<PeerProfile[]>([]);
  const [status, setStatus] = useState<string>("connecting");
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidate[]>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const selfIdRef = useRef(selfId);

  // Keep refs in sync with latest values
  useEffect(() => {
    selfIdRef.current = selfId;
  }, [selfId]);

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  const sendSignal = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "signal", ...payload }));
    }
  }, []);

  const addOrReplaceRemote = useCallback((peerId: string, stream: MediaStream) => {
    setRemoteStreams((prev) => {
      const rest = prev.filter((x) => x.peerId !== peerId);
      return [...rest, { peerId, stream }];
    });
  }, []);

  const flushPendingCandidates = useCallback(async (remoteId: string, pc: RTCPeerConnection) => {
    const q = pendingCandidatesRef.current.get(remoteId);
    if (!q?.length) return;
    for (const c of q) {
      try {
        await pc.addIceCandidate(c);
      } catch {
        /* ignore */
      }
    }
    pendingCandidatesRef.current.set(remoteId, []);
  }, []);

  /**
   * Create and configure a new RTCPeerConnection for a remote peer.
   * Returns the new PC. Does NOT create an offer — caller decides.
   */
  const createPC = useCallback(
    (remoteId: string): RTCPeerConnection => {
      const stream = localStreamRef.current;
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcsRef.current.set(remoteId, pc);
      pendingCandidatesRef.current.set(remoteId, []);

      if (stream) {
        stream.getAudioTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
      }

      const pcAny = pc as RTCPeerConnection & {
        ontrack: ((ev: { streams?: MediaStream[] }) => void) | null;
        onicecandidate: ((ev: { candidate: RTCIceCandidate | null }) => void) | null;
      };
      pcAny.ontrack = (ev) => {
        if (ev.streams?.[0]) addOrReplaceRemote(remoteId, ev.streams[0]);
      };
      pcAny.onicecandidate = (ev) => {
        const c = ev.candidate;
        if (c) {
          sendSignal({
            signal_type: "ice",
            to_id: remoteId,
            candidate: {
              candidate: c.candidate,
              sdpMLineIndex: c.sdpMLineIndex ?? null,
              sdpMid: c.sdpMid ?? null,
            },
          });
        }
      };

      return pc;
    },
    [sendSignal, addOrReplaceRemote]
  );

  /**
   * Ensure a PeerConnection exists for the remote peer.
   * If this side should offer (deterministic via ID comparison), sends an offer.
   */
  const ensurePeerConnection = useCallback(
    async (remoteId: string) => {
      const self = selfIdRef.current;
      if (remoteId === self || pcsRef.current.has(remoteId)) return;

      const pc = createPC(remoteId);

      if (shouldOffer(self, remoteId)) {
        try {
          const offer = await pc.createOffer({ offerToReceiveAudio: true });
          await pc.setLocalDescription(offer);
          sendSignal({
            signal_type: "offer",
            to_id: remoteId,
            sdp: offer.sdp ?? undefined,
          });
        } catch (e) {
          setError(e instanceof Error ? e.message : "Offer failed");
        }
      }
    },
    [createPC, sendSignal]
  );

  /**
   * Handle incoming signaling messages (offer / answer / ICE).
   * Stored in a ref so the WebSocket handler always calls the latest version.
   */
  const onSignalRef = useRef<(msg: SignalMsg) => Promise<void>>(async () => {});

  onSignalRef.current = async (msg: SignalMsg) => {
    const from = msg.from_id;
    if (!from || from === selfIdRef.current) return;

    const pcExisting = pcsRef.current.get(from);
    const st = msg.signal_type;

    if (st === "offer" && msg.sdp) {
      // Reuse existing PC or create a new one
      const pc = pcExisting ?? createPC(from);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription({ type: "offer", sdp: msg.sdp }));
        await flushPendingCandidates(from, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal({
          signal_type: "answer",
          to_id: from,
          sdp: answer.sdp ?? undefined,
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Answer failed");
      }
      return;
    }

    if (st === "answer" && msg.sdp && pcExisting) {
      try {
        await pcExisting.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp: msg.sdp }));
        await flushPendingCandidates(from, pcExisting);
      } catch (e) {
        setError(e instanceof Error ? e.message : "setRemote answer failed");
      }
      return;
    }

    if (st === "ice" && msg.candidate) {
      const cand = new RTCIceCandidate(msg.candidate);
      if (!pcExisting) {
        const list = pendingCandidatesRef.current.get(from) ?? [];
        list.push(cand);
        pendingCandidatesRef.current.set(from, list);
        return;
      }
      try {
        await pcExisting.addIceCandidate(cand);
      } catch {
        /* ignore */
      }
    }
  };

  // ---------- Acquire microphone ----------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stream = await mediaDevices.getUserMedia({
          audio: true,
          video: false,
        } as Parameters<typeof mediaDevices.getUserMedia>[0]);
        if (!cancelled) setLocalStream(stream);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Microphone permission denied");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ---------- WebSocket signaling ----------
  // Only depends on roomId and token (stable for the entire call session).
  // localStream is consulted via localStreamRef so we don't re-run this effect.
  useEffect(() => {
    const wsUrl = `${getWsBaseUrl()}/ws/calls/${roomId}?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus("connected");
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data as string) as SignalMsg & {
          peers?: PeerProfile[];
          user?: PeerProfile;
          user_id?: string;
        };
        if (msg.type === "room_state" && msg.peers) {
          setPeers(msg.peers);
          msg.peers.forEach((p) => {
            void ensurePeerConnection(p.id);
          });
        }
        if (msg.type === "peer_joined" && msg.user) {
          setPeers((prev) => {
            if (prev.some((x) => x.id === msg.user!.id)) return prev;
            return [...prev, msg.user!];
          });
          void ensurePeerConnection(msg.user.id);
        }
        if (msg.type === "peer_left" && msg.user_id) {
          const id = msg.user_id;
          setPeers((prev) => prev.filter((p) => p.id !== id));
          const pc = pcsRef.current.get(id);
          if (pc) {
            pc.close();
            pcsRef.current.delete(id);
          }
          setRemoteStreams((prev) => prev.filter((x) => x.peerId !== id));
        }
        if (msg.type === "signal") {
          void onSignalRef.current(msg);
        }
      } catch {
        /* ignore */
      }
    };

    ws.onerror = () => {
      setError("Signaling connection error");
      setStatus("error");
    };

    ws.onclose = () => {
      setStatus("ended");
    };

    return () => {
      ws.close();
      wsRef.current = null;
      pcsRef.current.forEach((pc) => pc.close());
      pcsRef.current.clear();
    };
    // roomId, token, and ensurePeerConnection are stable for a given call session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, token]);

  const hangUp = useCallback(() => {
    wsRef.current?.close();
    pcsRef.current.forEach((pc) => pc.close());
    pcsRef.current.clear();
    localStream?.getTracks().forEach((t) => t.stop());
  }, [localStream]);

  return {
    localStream,
    remoteStreams,
    peers,
    status,
    error,
    hangUp,
  };
}
