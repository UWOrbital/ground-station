import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SessionForm from "@/pages/SessionForm";
import { useSaveSession } from "@/hooks/useSessions";
import { ApiError } from "@/lib/apiClient";
import { makeSession } from "@/__tests__/testUtils";
import type { Session } from "@/utils/types";

vi.mock("@/hooks/useSessions", () => ({ useSaveSession: vi.fn() }));

const mutateAsync = vi.fn();

const renderForm = (session: Session | null = null) => {
  const props = { session, onSaved: vi.fn(), onCancel: vi.fn() };
  render(<SessionForm {...props} />);
  return props;
};

const startInput = () => screen.getByLabelText("Start (local time)");
const endInput = () => screen.getByLabelText("End (local time)");

describe("SessionForm", () => {
  beforeEach(() => {
    mutateAsync.mockReset();
    vi.mocked(useSaveSession).mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useSaveSession>);
  });

  it("creates a session from the entered local times", async () => {
    const saved = makeSession({ id: "new" });
    mutateAsync.mockResolvedValue(saved);
    const { onSaved } = renderForm();

    fireEvent.change(startInput(), { target: { value: "2099-01-01T10:00" } });
    fireEvent.change(endInput(), { target: { value: "2099-01-01T10:30" } });
    await userEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(mutateAsync).toHaveBeenCalledWith({
      sessionId: null,
      payload: {
        start_time: new Date("2099-01-01T10:00").toISOString(),
        end_time: new Date("2099-01-01T10:30").toISOString(),
      },
    });
    expect(onSaved).toHaveBeenCalledWith(saved);
  });

  it("prefills an edit and only sends the changed time", async () => {
    // Built from local times so the expected input values don't depend on the test machine's timezone.
    const session = makeSession({
      id: "ses-1",
      start_time: new Date("2099-01-01T10:00:30").toISOString(),
      end_time: new Date("2099-01-01T10:30:00").toISOString(),
    });
    mutateAsync.mockResolvedValue(session);
    renderForm(session);

    expect(startInput()).toHaveValue("2099-01-01T10:00");
    expect(endInput()).toHaveValue("2099-01-01T10:30");
    fireEvent.change(endInput(), { target: { value: "2099-01-01T23:00" } });
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(mutateAsync).toHaveBeenCalledWith({
      sessionId: "ses-1",
      payload: { end_time: new Date("2099-01-01T23:00").toISOString() },
    });
  });

  it("shows the backend error and stays open", async () => {
    mutateAsync.mockRejectedValue(new ApiError(409, "Session overlaps an existing session"));
    const { onSaved } = renderForm(makeSession({ start_time: "2099-01-01T10:00:00Z" }));

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Session overlaps an existing session")).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("shows a generic message for non-API errors", async () => {
    mutateAsync.mockRejectedValue(new TypeError("Failed to fetch"));
    renderForm(makeSession());

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("An unknown error occurred. Please try again."),
    ).toBeInTheDocument();
  });

  it("calls onCancel", async () => {
    const { onCancel } = renderForm();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
  });
});
