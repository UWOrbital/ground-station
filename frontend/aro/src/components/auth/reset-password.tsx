import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useResetPassword } from "@/hooks/useAuthMutations";
import { ApiError } from "@/lib/apiClient";

/**
 * @brief Page that resets an ARO user's password with the token from the emailed link.
 * @return tsx element of ResetPassword component
 */
function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const emailedToken = searchParams.get("token") ?? "";

  const [token, setToken] = useState(emailedToken);
  const [password, setPassword] = useState("");
  const { mutate, isPending, error } = useResetPassword();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutate(
      { token, password },
      {
        onSuccess: () => navigate("/login"),
      },
    );
  }

  const errorMessage = error && (
    <p role="alert" className="text-red-600">
      {error instanceof ApiError ? error.message : "Unable to reset password. Please try again."}
    </p>
  );

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4">
      <div className="w-full max-w-xl bg-white text-black rounded-lg p-6 pt-6">
        <div className="flex flex-col gap-y-1 mb-8">
          <h1 className="text-lg font-medium text-center">Reset your password</h1>
          <p className="text-gray-500 text-center">
            Enter the reset token from your email and the new password you want.
          </p>
        </div>
        <form className="space-y-6" onSubmit={handleSubmit} aria-busy={isPending}>
          <div>
            <label htmlFor="token" className="block mb-1">
              Reset token
            </label>
            <input
              type="text"
              id="token"
              name="token"
              required
              value={token}
              onChange={(event) => setToken(event.target.value)}
              disabled={isPending}
              className="w-full text-gray-600 px-4 py-2 rounded-lg border border-gray-600"
              placeholder="Enter the reset token"
            />
          </div>
          <div>
            <label htmlFor="password" className="block mb-1">
              New password
            </label>
            <input
              type="password"
              id="password"
              name="password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={isPending}
              className="w-full text-gray-600 px-4 py-2 rounded-lg border border-gray-600"
              placeholder="Enter new password"
            />
          </div>
          {errorMessage}
          <button
            type="submit"
            disabled={isPending}
            className="w-full bg-black text-white py-2 rounded-lg hover:bg-gray-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isPending ? "Resetting…" : "Reset password"}
          </button>
        </form>
        <footer className="text-center mt-5 mb-5">
          <Link to="/forgot-password" className="underline">
            Need a new token? Request another
          </Link>
        </footer>
      </div>
    </div>
  );
}

export default ResetPassword;
