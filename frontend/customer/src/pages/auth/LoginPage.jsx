import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Smartphone,
} from "lucide-react";
import AuthLayout from "../../components/auth/AuthLayout";
import { loginWithPassword, sendOtp } from "../../services/authService";
import { useAuth } from "../../context/useAuth";

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginSession, expiredNotice, clearExpiredNotice } = useAuth();

  const [loginMode, setLoginMode] = useState("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const notice =
    location.state?.notice ||
    (expiredNotice
      ? "Your session has expired. Please sign in again to continue."
      : "");
  const redirectTo = location.state?.from || "/";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!identifier.trim()) {
      setError("Please enter your email or mobile number.");
      return;
    }

    if (loginMode === "password" && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      if (loginMode === "password") {
        const result = await loginWithPassword({ identifier, password });
        clearExpiredNotice();
        loginSession(result);
        navigate(redirectTo, { replace: true });
      } else {
        await sendOtp({ identifier, purpose: "login" });
        navigate("/verify-otp", {
          state: {
            identifier: identifier.trim(),
            purpose: "login",
            from: redirectTo,
          },
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back to DriveIndia"
      subtitle="Sign in with your password or verify with a one-time OTP to manage your rentals."
    >
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-slate-900">Customer Login</h2>
        <p className="mt-1 text-sm text-slate-500">
          Don&apos;t have an account?{" "}
          <Link to="/register" className="font-semibold text-blue-600 hover:underline">
            Create one now
          </Link>
        </p>
      </div>

      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {notice}
        </div>
      )}

      <div
        className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1.5"
        role="tablist"
        aria-label="Login Method"
      >
        <button
          type="button"
          role="tab"
          aria-selected={loginMode === "password"}
          onClick={() => {
            setLoginMode("password");
            setError("");
          }}
          className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
            loginMode === "password"
              ? "bg-white text-blue-600 shadow-sm"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <KeyRound size={16} />
          <span>Password</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={loginMode === "otp"}
          onClick={() => {
            setLoginMode("otp");
            setError("");
          }}
          className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
            loginMode === "otp"
              ? "bg-white text-blue-600 shadow-sm"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <Smartphone size={16} />
          <span>OTP Login</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-identifier" className="text-xs font-semibold text-slate-800">
            Email or Mobile Number
          </label>
          <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
            <Mail size={16} className="shrink-0 text-slate-400" />
            <input
              id="login-identifier"
              type="text"
              placeholder="you@example.com or 9876543210"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none"
            />
          </div>
        </div>

        {loginMode === "password" && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="text-xs font-semibold text-slate-800">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Forgot Password?
              </Link>
            </div>
            <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
              <Lock size={16} className="shrink-0 text-slate-400" />
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="cursor-pointer text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-1 inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading
            ? "Please wait..."
            : loginMode === "password"
            ? "Sign In"
            : "Send Login OTP"}
        </button>
      </form>
    </AuthLayout>
  );
}

export default LoginPage;
