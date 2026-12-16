import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { KeyRound, ShieldCheck } from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import { sendVendorOtp, verifyVendorOtp } from "../services/vendorService";

function VendorOtpPage({ health }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { loginSession } = useAuth();
  const state = location.state || {};

  const [identifier, setIdentifier] = useState(state.identifier || "");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await verifyVendorOtp({
        identifier: identifier.trim(),
        otp: otp.trim(),
        purpose: state.purpose || "register",
      });
      if (res?.token && res?.user) {
        loginSession(res);
      }
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Invalid OTP code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!identifier.trim()) return;
    setResending(true);
    setError("");
    setInfo("");
    try {
      const res = await sendVendorOtp({
        identifier: identifier.trim(),
        purpose: state.purpose || "register",
      });
      setInfo(res.message || "OTP resent.");
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />
      <main className="mx-auto max-w-md px-5 py-14">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            <ShieldCheck size={14} />
            <span>Vendor Account Verification</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Verify 6-Digit OTP</h1>
          <p className="mt-1 text-xs text-slate-500">
            {state.businessName
              ? `Confirm OTP for ${state.businessName} (${state.registrationType}).`
              : "Enter the 6-digit OTP sent to your registered email/mobile."}
          </p>

          <form onSubmit={handleVerify} className="mt-5 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="v-otp-id" className="text-xs font-semibold text-slate-800">
                Registered Email or Phone
              </label>
              <input
                id="v-otp-id"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="v-otp-code" className="text-xs font-semibold text-slate-800">
                6-Digit OTP
              </label>
              <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-blue-600">
                <KeyRound size={16} className="text-slate-400" />
                <input
                  id="v-otp-code"
                  type="text"
                  required
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  className="w-full bg-transparent text-sm tracking-widest text-slate-900 outline-none"
                />
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {error}
              </p>
            )}
            {info && (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                {info}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="h-11 w-full cursor-pointer rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify & Open Vendor Dashboard"}
            </button>

            <button
              type="button"
              disabled={resending}
              onClick={handleResend}
              className="cursor-pointer text-xs font-semibold text-blue-600 hover:underline"
            >
              {resending ? "Resending OTP..." : "Resend 6-digit OTP"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

export default VendorOtpPage;
