import { Link, useLocation } from "react-router-dom";
import { BarChart3, Building2, Calendar, CalendarCheck, Camera, CarFront, FileText, GitBranch, IndianRupee, Landmark, LayoutDashboard, LifeBuoy, LogIn, LogOut, Navigation, ShieldCheck, User, UserCheck, UserPlus, Wallet, Wrench } from "lucide-react";
import { useAuth } from "../context/useAuth";

function VendorNavbar({ health }) {
  const { pathname } = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const isOnline = health?.server === "running";

  const isDashboard = pathname === "/" || pathname.startsWith("/dashboard");
  const isCars =
    pathname.startsWith("/cars") &&
    !pathname.includes("/documents") &&
    !pathname.includes("/photos") &&
    !pathname.includes("/availability") &&
    !pathname.includes("/pricing");
  const isCarDocs =
    pathname.startsWith("/documents") || pathname.includes("/documents");
  const isCarPhotos =
    pathname.startsWith("/photos") || pathname.includes("/photos");
  const isAvailability =
    pathname.startsWith("/availability") || pathname.includes("/availability");
  const isMaintenance =
    pathname.startsWith("/maintenance") || pathname.includes("/maintenance");
  const isPricing =
    pathname.startsWith("/pricing") || pathname.includes("/pricing");
  const isDrivers = pathname.startsWith("/drivers");
  const isBookings = pathname.startsWith("/bookings");
  const isPickups = pathname.startsWith("/pickups");
  const isEarnings = pathname.startsWith("/earnings");
  const isPayouts = pathname.startsWith("/payouts");
  const isAnalytics = pathname.startsWith("/analytics");
  const isBranches = pathname.startsWith("/branches");
  const isSupport = pathname.startsWith("/support");
  const isKyc = pathname.startsWith("/kyc");
  const isProfile = pathname.startsWith("/profile");
  const isRegister = pathname.startsWith("/register");
  const isLogin = pathname.startsWith("/login");

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5">
        <Link
          to={isAuthenticated ? "/dashboard" : "/register"}
          className="inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight text-slate-900"
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white shadow-sm">
            <CarFront size={20} />
          </span>
          <span>
            Drive<strong className="font-bold text-blue-600">India</strong>{" "}
            <span className="ml-1 rounded-md bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700 ring-1 ring-blue-200">
              Vendor
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-2.5">
          {health && (
            <div
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold sm:inline-flex ${
                isOnline
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-amber-200 bg-amber-50 text-amber-700"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              <span>{isOnline ? "API Online" : "API Offline"}</span>
            </div>
          )}

          {isAuthenticated && user?.role === "vendor" ? (
            <>
              <Link
                to="/dashboard"
                aria-current={isDashboard ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isDashboard
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <LayoutDashboard size={15} />
                <span>Dashboard</span>
              </Link>
              <Link
                to="/cars"
                aria-current={isCars ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isCars
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <CarFront size={15} />
                <span>Cars</span>
              </Link>
              <Link
                to="/documents"
                aria-current={isCarDocs ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isCarDocs
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <FileText size={15} />
                <span>Car Docs</span>
              </Link>
              <Link
                to="/photos"
                aria-current={isCarPhotos ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isCarPhotos
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <Camera size={15} />
                <span>Car Photos</span>
              </Link>
              <Link
                to="/availability"
                aria-current={isAvailability ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isAvailability
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <Calendar size={15} />
                <span>Availability</span>
              </Link>
              <Link
                to="/maintenance"
                aria-current={isMaintenance ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isMaintenance
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <Wrench size={15} />
                <span>Maintenance</span>
              </Link>
              <Link
                to="/pricing"
                aria-current={isPricing ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isPricing
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <IndianRupee size={15} />
                <span>Pricing</span>
              </Link>
              <Link
                to="/drivers"
                aria-current={isDrivers ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isDrivers
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <UserCheck size={15} />
                <span>Drivers</span>
              </Link>
              <Link
                to="/bookings"
                aria-current={isBookings ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isBookings
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <CalendarCheck size={15} />
                <span>Bookings</span>
              </Link>
              <Link
                to="/pickups"
                aria-current={isPickups ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isPickups
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <Navigation size={15} />
                <span>Pickups</span>
              </Link>
              <Link
                to="/earnings"
                aria-current={isEarnings ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isEarnings
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <Wallet size={15} />
                <span>Earnings</span>
              </Link>
              <Link
                to="/payouts"
                aria-current={isPayouts ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isPayouts
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <Landmark size={15} />
                <span>Payouts</span>
              </Link>
              <Link
                to="/analytics"
                aria-current={isAnalytics ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isAnalytics
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <BarChart3 size={15} />
                <span>Analytics</span>
              </Link>
              <Link
                to="/branches"
                aria-current={isBranches ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isBranches
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <GitBranch size={15} />
                <span>Branches</span>
              </Link>
              <Link
                to="/support"
                aria-current={isSupport ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isSupport
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <LifeBuoy size={15} />
                <span>Support</span>
              </Link>
              <Link
                to="/kyc"
                aria-current={isKyc ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isKyc
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <ShieldCheck size={15} />
                <span>KYC Verification</span>
              </Link>
              <Link
                to="/profile"
                aria-current={isProfile ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isProfile
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <User size={15} />
                <span>Profile</span>
              </Link>
              <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 lg:inline-flex">
                <Building2 size={14} className="text-blue-600" />
                <span>{user.fullName}</span>
              </div>
              <button
                type="button"
                onClick={logout}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-red-300 hover:text-red-600"
              >
                <LogOut size={15} />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                aria-current={isLogin ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  isLogin
                    ? "border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/15"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <LogIn size={15} />
                <span>Vendor Login</span>
              </Link>
              <Link
                to="/register"
                aria-current={isRegister ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition ${
                  isRegister
                    ? "bg-blue-700 ring-2 ring-blue-600/30"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                <UserPlus size={15} />
                <span>Register Fleet</span>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default VendorNavbar;
