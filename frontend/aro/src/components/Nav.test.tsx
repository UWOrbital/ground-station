import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import "@testing-library/jest-dom";
import Nav from "./Nav";
import { useAuth, type AuthState } from "@/contexts/AuthContext";
import { fakeAuthState } from "@/hooks/testUtils";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: vi.fn() }));

/**
 * @brief Render Nav with a mocked auth state.
 * @param auth the auth fields the Nav should see.
 */
const renderNav = (auth: Partial<AuthState>) => {
  vi.mocked(useAuth).mockReturnValue(fakeAuthState(auth));
  render(
    <BrowserRouter>
      <Nav />
    </BrowserRouter>,
  );
};

afterEach(cleanup);

describe("Nav", () => {
  it("renders logo", () => {
    renderNav({ status: "signedOut" });
    expect(screen.getByAltText("orbital-logo")).toBeInTheDocument();
  });

  it("renders public navigation links, Login, and Sign Up when signed out", () => {
    renderNav({ status: "signedOut" });
    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.queryByText("New Request")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Sign Up" })).toHaveAttribute("href", "/sign-up");
    expect(screen.queryByRole("button", { name: "Logout" })).not.toBeInTheDocument();
  });

  it("shows New Request, Profile, and Logout instead of Login/Sign Up when signed in", () => {
    const logout = vi.fn().mockResolvedValue(undefined);
    renderNav({ status: "signedIn", logout });
    expect(screen.getByRole("link", { name: "New Request" })).toHaveAttribute(
      "href",
      "/new-request",
    );
    expect(screen.getByRole("link", { name: "Profile" })).toHaveAttribute(
      "href",
      "/profile/settings",
    );
    const logoutButton = screen.getByRole("button", { name: "Logout" });
    expect(logoutButton).toBeInTheDocument();
    fireEvent.click(logoutButton);
    expect(logout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign Up" })).not.toBeInTheDocument();
  });

  it("shows neither Login/Sign Up nor Logout while the auth check is in flight", () => {
    renderNav({ status: "loading" });
    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign Up" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Logout" })).not.toBeInTheDocument();
  });

  it("shows neither Login/Sign Up nor Logout when the backend can't be reached", () => {
    renderNav({ status: "unavailable" });
    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign Up" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Logout" })).not.toBeInTheDocument();
  });
});
