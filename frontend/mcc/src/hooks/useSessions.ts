import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { API_BASE_URL, jsonHeaders, parseOrThrow } from "@/lib/apiClient";
import type { Session } from "@/utils/types";

interface SessionsResponse {
  data: Session[];
}

interface SessionResponse {
  data: Session;
}

export interface SessionWindow {
  start_time?: string;
  end_time?: string;
}

/**
 * @brief Fetch comms sessions whose start time falls within a range.
 * @param startAfter only include sessions starting at or after this time.
 * @param startBefore only include sessions starting at or before this time.
 * @param limit maximum number of sessions to return.
 * @return list of sessions in the range.
 */
async function fetchSessionsInRange(
  startAfter: Date,
  startBefore: Date,
  limit: number,
): Promise<Session[]> {
  const params = new URLSearchParams({
    start_after: startAfter.toISOString(),
    start_before: startBefore.toISOString(),
    limit: String(limit),
  });
  const res = await fetch(`${API_BASE_URL}/sessions/?${params}`, {
    credentials: "include",
    headers: jsonHeaders(),
  });
  const json = await parseOrThrow<SessionsResponse>(res);
  return json.data;
}

const SESSIONS_POLL_INTERVAL_MS = 10_000;

/**
 * @brief React Query hook fetching comms sessions within a start-time range.
 * @param startAfter only include sessions starting at or after this time.
 * @param startBefore only include sessions starting at or before this time.
 * @param limit maximum number of sessions to return (defaults to 100).
 * @return useQuery result object with the list of sessions.
 */
export const useSessionsInRange = (startAfter: Date, startBefore: Date, limit: number = 100) => {
  return useQuery({
    queryKey: ["sessions", startAfter.toISOString(), startBefore.toISOString(), limit],
    queryFn: () => fetchSessionsInRange(startAfter, startBefore, limit),
    refetchInterval: SESSIONS_POLL_INTERVAL_MS,
  });
};

/**
 * @brief Create a manual session, or move an existing one.
 * @param sessionId id of the session to update, or null to create a new one.
 * @param payload ISO start/end times; omitted fields are unchanged on update.
 * @return the created or updated session.
 */
async function saveSession(sessionId: string | null, payload: SessionWindow): Promise<Session> {
  const res = await fetch(`${API_BASE_URL}/sessions/${sessionId ?? ""}`, {
    method: sessionId ? "PATCH" : "POST",
    credentials: "include",
    headers: jsonHeaders(),
    body: JSON.stringify(payload),
  });
  const json = await parseOrThrow<SessionResponse>(res);
  return json.data;
}

/**
 * @brief React Query mutation hook that creates or updates a manual session.
 *
 * On success it invalidates all session lists so dropdowns refresh.
 *
 * @return useMutation result object; call mutateAsync with the session id (null to create) and payload.
 */
export const useSaveSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, payload }: { sessionId: string | null; payload: SessionWindow }) =>
      saveSession(sessionId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });
};
