import { API_BASE_URL } from "../config";
import { formatApiError } from "./errors";

export type TeamMember = {
  id: string;
  email: string;
  name: string;
  role: string;
};

export async function fetchTeamMembers(token: string): Promise<TeamMember[]> {
  const res = await fetch(`${API_BASE_URL}/team/members`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(await formatApiError(res));
  return res.json() as Promise<TeamMember[]>;
}
