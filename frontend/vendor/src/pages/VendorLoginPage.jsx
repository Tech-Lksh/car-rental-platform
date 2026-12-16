import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import { loginVendor } from "../services/vendorService";

function VendorLoginPage({ health }) {
  const navigate = useNavigate();
  const { loginSession, expiredNotice, clearExpiredNotice } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await loginVendor({
        identifier: identifier.trim(),
        password,
      });
      if (res?.user?.role !== "vendor") {
        setError("This account is not registered as a vendor partner.");
        return;
      }
      clearExpiredNotice();
      loginSession(res);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Sign in failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />
      <main className="mx-auto grid max-w-5xl items-center gap-10 px-5 py-14 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
            <ShieldCheck size={15} />
            <span>DriveIndia Partner &amp; Fleet Portal</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Manage Your Fleet, Drivers &amp; Bookings
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            Sign in with your registered vendor credentials to check approval status,
            manage Individual or Company KYC details, and access your vendor dashboard.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm lg:col-span-6">
          <h2 className="text-xl font-bold text-slate-900">Vendor Sign In</h2>
          <p className="mt-1 text-sm text-slate-500">
            New partner?{" "}
            <Link to="/register" className="font-semibold text-blue-600 hover:underline">
              Register as Individual or Company
            </Link>
          </p>

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
            {expiredNotice && !error && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
                Your session expired. Please sign in again to continue.
              </p>
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="v-login-id" className="text-xs font-semibold text-slate-800">
                Email or Mobile Number
              </label>
              <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
                <Mail size={16} className="text-slate-400" />
                <input
                  id="v-login-id"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="fleet@company.com or 9876543210"
                  required
                  className="w-full bg-transparent text-sm text-slate-900 outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="v-login-pass" className="text-xs font-semibold text-slate-800">
                Password
              </label>
              <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
                <Lock size={16} className="text-slate-400" />
                <input
                  id="v-login-pass"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className="w-full bg-transparent text-sm text-slate-900 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="cursor-pointer text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 h-11 w-full cursor-pointer rounded-xl bg-blue-600 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign In to Vendor Dashboard"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

export default VendorLoginPage;
