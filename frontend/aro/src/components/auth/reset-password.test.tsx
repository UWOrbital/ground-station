import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ResetPassword from "./reset-password";
import { ApiError } from "@/lib/apiClient";
import { useResetPassword } from "@/hooks/useAuthMutations";

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: vi.fn(),
  };
});

vi.mock("@/hooks/useAuthMutations", () => ({
  useResetPassword: vi.fn(),
}));

function renderResetPassword(initialEntry = "/reset-password?token=abc123") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <ResetPassword />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ResetPassword", () => {
  const mockMutate = vi.fn();
  const mockNavigate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useNavigate).mockReturnValue(mockNavigate);
    vi.mocked(useResetPassword).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
      error: null,
    } as unknown as ReturnType<typeof useResetPassword>);
  });

  it("renders the form with the token prefilled from the URL", () => {
    renderResetPassword();
    expect(screen.getByRole("heading", { name: /reset your password/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/reset token/i)).toHaveValue("abc123");
    expect(screen.getByLabelText(/new password/i)).toHaveValue("");
  });

  it("calls mutate with the URL token and new password on submit", async () => {
    const user = userEvent.setup();
    renderResetPassword();
    await user.type(screen.getByLabelText(/new password/i), "S3curePass!");
    await user.click(screen.getByRole("button", { name: /reset password/i }));
    expect(mockMutate).toHaveBeenCalledWith(
      { token: "abc123", password: "S3curePass!" },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it("submits an edited token when the user changes it", async () => {
    const user = userEvent.setup();
    renderResetPassword();
    const tokenInput = screen.getByLabelText(/reset token/i);
    await user.clear(tokenInput);
    await user.type(tokenInput, "manually-entered");
    await user.type(screen.getByLabelText(/new password/i), "newpass");
    await user.click(screen.getByRole("button", { name: /reset password/i }));
    expect(mockMutate).toHaveBeenCalledWith(
      { token: "manually-entered", password: "newpass" },
      expect.any(Object),
    );
  });

  it("shows the API error message for an invalid or expired token", () => {
    vi.mocked(useResetPassword).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
      error: new ApiError(400, "Reset password bad token"),
    } as unknown as ReturnType<typeof useResetPassword>);
    renderResetPassword();
    expect(screen.getByRole("alert")).toHaveTextContent("Reset password bad token");
  });

  it("shows a generic error message for unexpected errors", () => {
    vi.mocked(useResetPassword).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
      error: new Error("Network failure"),
    } as unknown as ReturnType<typeof useResetPassword>);
    renderResetPassword();
    expect(screen.getByRole("alert")).toHaveTextContent(/unable to reset password/i);
  });

  it("navigates to /login on success", async () => {
    const user = userEvent.setup();
    vi.mocked(useResetPassword).mockReturnValue({
      mutate: (_vars: unknown, opts: { onSuccess?: () => void }) => opts?.onSuccess?.(),
      isPending: false,
      error: null,
    } as unknown as ReturnType<typeof useResetPassword>);
    renderResetPassword();
    await user.type(screen.getByLabelText(/new password/i), "newpass");
    await user.click(screen.getByRole("button", { name: /reset password/i }));
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/login"));
  });

  it("disables the button and shows pending text while submitting", () => {
    vi.mocked(useResetPassword).mockReturnValue({
      mutate: mockMutate,
      isPending: true,
      error: null,
    } as unknown as ReturnType<typeof useResetPassword>);
    renderResetPassword();
    const button = screen.getByRole("button", { name: /resetting/i });
    expect(button).toBeDisabled();
  });
});
