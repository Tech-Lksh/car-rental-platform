import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { RotateCcw, ShieldCheck } from "lucide-react";
import AuthLayout from "../../components/auth/AuthLayout";
import { sendOtp, verifyOtp } from "../../services/authService";
import { useAuth } from "../../context/useAuth";

function OtpVerificationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginSession } = useAuth();

  const state = location.state || {};
  const [identifier, setIdentifier] = useState(state.identifier || "");
  const purpose = state.purpose || "login";

  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const inputRefs = useRef([]);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const handleDigitChange = (index, value) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }

    if (clean.length > 1) {
      const pasted = clean.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      pasted.forEach((char, idx) => {
        next[idx] = char;
      });
      setDigits(next);
      const focusIdx = Math.min(pasted.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, event) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    setError("");
    setStatusMessage("");

    if (!identifier.trim()) {
      setError("Please enter your email or mobile number.");
      return;
    }

    const otp = digits.join("");
    if (otp.length !== 6) {
      setError("Please enter the complete 6-digit OTP.");
      return;
    }

    setLoading(true);
    try {
      const result = await verifyOtp({
        identifier: identifier.trim(),
        otp,
        purpose,
      });
      loginSession(result);
      navigate(state.from || "/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!identifier.trim()) {
      setError("Enter your email or mobile number first to resend OTP.");
      return;
    }
    setError("");
    setStatusMessage("");
    setResending(true);
    try {
      await sendOtp({ identifier: identifier.trim(), purpose });
      setSecondsLeft(30);
      setStatusMessage("A new 6-digit OTP has been sent.");
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title="Two-step OTP verification"
      subtitle="Confirm your identity with the 6-digit one-time password sent to your registered contact."
    >
      <div className="mb-6">
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600">
          <ShieldCheck size={14} />
          <span>{purpose === "register" ? "Verify Account" : "OTP Sign In"}</span>
        </div>
        <h2 className="text-2xl font-bold text-slate-900">Enter 6-Digit OTP</h2>
        <p className="mt-1 text-sm text-slate-500">
          {state.identifier
            ? `Sent to ${state.identifier}`
            : "Enter your email/mobile and the 6-digit code."}
        </p>
      </div>

      {statusMessage && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">
          {statusMessage}
        </div>
      )}

      <form onSubmit={handleVerify} className="flex flex-col gap-5">
        {!state.identifier && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="otp-identifier" className="text-xs font-semibold text-slate-800">
              Email or Mobile Number
            </label>
            <input
              id="otp-identifier"
              type="text"
              placeholder="you@example.com or 9876543210"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
        )}

        <div className="grid grid-cols-6 gap-2 sm:gap-3">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={6}
              aria-label={`OTP digit ${index + 1}`}
              value={digit}
              onChange={(e) => handleDigitChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              className="h-12 rounded-xl border border-slate-200 text-center text-lg font-bold text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          ))}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Verifying..." : "Verify & Continue"}
        </button>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <button
            type="button"
            disabled={secondsLeft > 0 || resending}
            onClick={handleResend}
            className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-blue-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
          >
            <RotateCcw size={13} />
            <span>
              {secondsLeft > 0
                ? `Resend OTP in ${secondsLeft}s`
                : resending
                ? "Sending..."
                : "Resend OTP"}
            </span>
          </button>

          <Link to="/login" className="font-semibold text-slate-700 hover:text-blue-600">
            Back to Login
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}

export default OtpVerificationPage;
