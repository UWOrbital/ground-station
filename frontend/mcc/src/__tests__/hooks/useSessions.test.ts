import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { useSaveSession, useSessionsInRange } from "@/hooks/useSessions";
import { ApiError } from "@/lib/apiClient";
import { createQueryWrapper, makeSession } from "@/__tests__/testUtils";

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("useSessionsInRange", () => {
  it("returns the unwrapped session list and encodes the range in the query string", async () => {
    const sessions = [makeSession({ id: "s1" })];
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: sessions }),
    } as Response);

    const after = new Date("2026-01-01T00:00:00Z");
    const before = new Date("2026-01-02T00:00:00Z");
    const { result } = renderHook(() => useSessionsInRange(after, before, 50), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true), { timeout: 5000 });
    expect(result.current.data).toEqual(sessions);

    const calledUrl = String(fetchSpy.mock.calls[0][0]);
    expect(calledUrl).toContain("start_after=2026-01-01T00%3A00%3A00.000Z");
    expect(calledUrl).toContain("start_before=2026-01-02T00%3A00%3A00.000Z");
    expect(calledUrl).toContain("limit=50");
  }, 15000);

  it("throws an ApiError on a failed response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ detail: "boom" }),
    } as Response);

    // Build the range once: `new Date()` inside the render callback would change the
    // query key on every render, restarting the query so it never settles.
    const now = new Date();
    const { result } = renderHook(() => useSessionsInRange(now, now), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 5000 });
    expect(result.current.error).toBeInstanceOf(ApiError);
    expect((result.current.error as ApiError).status).toBe(500);
  }, 15000);
});

describe("useSaveSession", () => {
  const mockSaved = (session = makeSession({ id: "s1" })) =>
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: session }),
    } as Response);

  it("POSTs a new session and refreshes session lists", async () => {
    const saved = makeSession({ id: "s1" });
    const fetchSpy = mockSaved(saved);
    const invalidate = vi.spyOn(QueryClient.prototype, "invalidateQueries");
    const payload = {
      start_time: "2099-01-01T00:00:00.000Z",
      end_time: "2099-01-01T00:10:00.000Z",
    };
    const { result } = renderHook(() => useSaveSession(), { wrapper: createQueryWrapper() });

    await expect(result.current.mutateAsync({ sessionId: null, payload })).resolves.toEqual(saved);

    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toMatch(/\/sessions\/$/);
    expect(init).toMatchObject({ method: "POST", body: JSON.stringify(payload) });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["sessions"] });
  });

  it("PATCHes an existing session by id", async () => {
    const fetchSpy = mockSaved();
    const payload = { end_time: "2099-01-01T00:20:00.000Z" };
    const { result } = renderHook(() => useSaveSession(), { wrapper: createQueryWrapper() });

    await result.current.mutateAsync({ sessionId: "s1", payload });

    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toMatch(/\/sessions\/s1$/);
    expect(init).toMatchObject({ method: "PATCH", body: JSON.stringify(payload) });
  });

  it("rejects with the backend error message", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ message: "Session overlaps an existing session" }),
    } as Response);
    const { result } = renderHook(() => useSaveSession(), { wrapper: createQueryWrapper() });

    await expect(
      result.current.mutateAsync({ sessionId: null, payload: {} }),
    ).rejects.toMatchObject({
      status: 409,
      message: "Session overlaps an existing session",
    });
  });
});
