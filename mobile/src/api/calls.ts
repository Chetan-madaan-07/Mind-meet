import { API_BASE_URL } from "../config";
import { formatApiError } from "./errors";

export type CallRoom = {
  id: string;
  title: string;
  created_by: string;
  status: string;
  created_at: string;
};

export type Invitation = {
  id: string;
  room: CallRoom;
  host: { id: string; email: string; name: string; role: string };
  status: string;
};

export async function createCall(
  token: string,
  invitedUserIds: string[],
  title?: string
): Promise<CallRoom> {
  const res = await fetch(`${API_BASE_URL}/calls`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      invited_user_ids: invitedUserIds,
      title: title ?? "Voice call",
    }),
  });
  if (!res.ok) throw new Error(await formatApiError(res));
  return res.json() as Promise<CallRoom>;
}

export async function fetchIncomingInvitations(token: string): Promise<Invitation[]> {
  const res = await fetch(`${API_BASE_URL}/calls/incoming`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(await formatApiError(res));
  return res.json() as Promise<Invitation[]>;
}

export async function acceptInvitation(token: string, roomId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/calls/${roomId}/accept`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(await formatApiError(res));
}

export async function declineInvitation(token: string, roomId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/calls/${roomId}/decline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(await formatApiError(res));
}
