import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bell, CalendarCheck, CarFront, Heart, LogOut, Menu, ShieldCheck, User, UserPlus, X } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { useNotifications } from "../context/useNotifications";
import { useWishlist } from "../context/useWishlist";

function Navbar({ health }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname, hash } = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const { wishlistCount } = useWishlist();
  const isOnline = health?.server === "running";

  const isHomeActive =
    pathname === "/" && hash !== "#featured-cars" && hash !== "#offers";
  const isCarsActive =
    pathname.startsWith("/cars") || pathname.startsWith("/search");
  const isFeaturedActive = pathname === "/" && hash === "#featured-cars";
  const isOffersActive = pathname === "/" && hash === "#offers";
  const isSupportActive = pathname.startsWith("/support");
  const isNotificationsActive = pathname.startsWith("/notifications");
  const isWishlistActive = pathname.startsWith("/wishlist");
  const isBookingsActive =
    pathname.startsWith("/bookings") ||
    pathname.startsWith("/book/") ||
    pathname.startsWith("/checkout/") ||
    pathname.startsWith("/refunds");
  const isKycActive = pathname.startsWith("/kyc");
  const isProfileActive = pathname.startsWith("/profile");
  const isLoginActive = pathname.startsWith("/login");
  const isRegisterActive = pathname.startsWith("/register");

  const desktopNavClass = (active) =>
    `relative rounded-lg px-3 py-1.5 transition ${
      active
        ? "bg-blue-50 font-bold text-blue-700 ring-1 ring-blue-200/80 after:absolute after:right-2 after:-bottom-[19px] after:left-2 after:h-0.5 after:rounded-full after:bg-blue-600"
        : "text-slate-600 hover:bg-slate-50 hover:text-blue-600"
    }`;

  const mobileNavClass = (active, tone = "blue") =>
    `rounded-lg px-3 py-2 transition ${
      active
        ? tone === "rose"
          ? "bg-rose-50 font-bold text-rose-700 ring-1 ring-rose-200"
          : "bg-blue-50 font-bold text-blue-700 ring-1 ring-blue-200"
        : tone === "rose"
        ? "text-rose-600 hover:bg-rose-50"
        : "text-slate-700 hover:bg-slate-50 hover:text-blue-600"
    }`;

  const handleHashNav = (targetHash) => {
    setMobileOpen(false);
    if (pathname === "/") {
      const target = document.getElementById(targetHash);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-5 px-5">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-xl font-semibold tracking-tight text-slate-900"
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white shadow-sm">
            <CarFront size={20} />
          </span>
          <span>
            Drive<strong className="font-bold text-blue-600">India</strong>
          </span>
        </Link>

        <nav className="hidden items-center gap-2 text-sm font-semibold md:flex">
          <Link
            to="/"
            aria-current={isHomeActive ? "page" : undefined}
            className={desktopNavClass(isHomeActive)}
          >
            Home
          </Link>
          <Link
            to="/cars"
            aria-current={isCarsActive ? "page" : undefined}
            className={desktopNavClass(isCarsActive)}
          >
            Cars
          </Link>
          <Link
            to="/#featured-cars"
            onClick={() => handleHashNav("featured-cars")}
            aria-current={isFeaturedActive ? "page" : undefined}
            className={desktopNavClass(isFeaturedActive)}
          >
            Featured Cars
          </Link>
          <Link
            to="/#offers"
            onClick={() => handleHashNav("offers")}
            aria-current={isOffersActive ? "page" : undefined}
            className={desktopNavClass(isOffersActive)}
          >
            Offers
          </Link>
          <Link
            to="/support"
            aria-current={isSupportActive ? "page" : undefined}
            className={desktopNavClass(isSupportActive)}
          >
            Support
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          {health && (
            <div
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold sm:inline-flex ${
                isOnline
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-amber-200 bg-amber-50 text-amber-700"
              }`}
              title={`Backend: ${health.server} | Database: ${health.database}`}
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              <span>{isOnline ? "API Online" : "API Offline"}</span>
            </div>
          )}

          {isAuthenticated ? (
            <div className="flex items-center gap-2">
              <Link
                to="/notifications"
                aria-label="Notifications"
                aria-current={isNotificationsActive ? "page" : undefined}
                title="Notifications"
                className={`relative grid h-9 w-9 place-items-center rounded-xl border transition ${
                  isNotificationsActive
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm ring-2 ring-blue-600/20"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <Bell size={16} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Link>
              <Link
                to="/wishlist"
                aria-current={isWishlistActive ? "page" : undefined}
                className={`hidden items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:inline-flex ${
                  isWishlistActive
                    ? "border-rose-600 bg-rose-600 text-white shadow-sm ring-2 ring-rose-500/20"
                    : "border-slate-200 bg-white text-slate-800 hover:border-rose-300 hover:text-rose-600"
                }`}
                title="Favourite Cars"
              >
                <Heart
                  size={15}
                  className={isWishlistActive ? "text-white" : "text-rose-500"}
                />
                <span>Wishlist</span>
                {wishlistCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      isWishlistActive
                        ? "bg-white/20 text-white"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {wishlistCount}
                  </span>
                )}
              </Link>
              <Link
                to="/bookings"
                aria-current={isBookingsActive ? "page" : undefined}
                className={`hidden items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:inline-flex ${
                  isBookingsActive
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm ring-2 ring-blue-600/20"
                    : "border-slate-200 bg-white text-slate-800 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <CalendarCheck
                  size={15}
                  className={isBookingsActive ? "text-white" : "text-blue-600"}
                />
                <span>Bookings</span>
              </Link>
              <Link
                to="/kyc"
                aria-current={isKycActive ? "page" : undefined}
                className={`hidden items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:inline-flex ${
                  isKycActive
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm ring-2 ring-blue-600/20"
                    : "border-slate-200 bg-white text-slate-800 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <ShieldCheck
                  size={15}
                  className={isKycActive ? "text-white" : "text-blue-600"}
                />
                <span>KYC</span>
              </Link>
              <Link
                to="/profile"
                aria-current={isProfileActive ? "page" : undefined}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  isProfileActive
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm ring-2 ring-blue-600/20"
                    : "border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                {user.profilePhoto ? (
                  <img
                    src={user.profilePhoto}
                    alt={user.fullName}
                    className={`h-6 w-6 rounded-full object-cover ${
                      isProfileActive ? "ring-2 ring-white/70" : ""
                    }`}
                  />
                ) : (
                  <User
                    size={15}
                    className={isProfileActive ? "text-white" : "text-blue-600"}
                  />
                )}
                <span>{user.fullName}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-red-300 hover:text-red-600"
              >
                <LogOut size={15} />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <>
              <Link
                to="/login"
                aria-current={isLoginActive ? "page" : undefined}
                className={`hidden items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold transition sm:inline-flex ${
                  isLoginActive
                    ? "border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/15"
                    : "border-slate-200 bg-white text-slate-800 hover:border-blue-600 hover:text-blue-600"
                }`}
              >
                <User size={16} />
                <span>Login</span>
              </Link>

              <Link
                to="/register"
                aria-current={isRegisterActive ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition ${
                  isRegisterActive
                    ? "bg-blue-700 ring-2 ring-blue-600/30"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                <UserPlus size={16} />
                <span>Register</span>
              </Link>
            </>
          )}

          <button
            type="button"
            className="inline-flex rounded-xl border border-slate-200 bg-white p-2 text-slate-800 md:hidden"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="flex flex-col gap-1.5 border-t border-slate-200 bg-white px-5 py-4 text-sm font-semibold text-slate-700 md:hidden">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            aria-current={isHomeActive ? "page" : undefined}
            className={mobileNavClass(isHomeActive)}
          >
            Home
          </Link>
          <Link
            to="/cars"
            onClick={() => setMobileOpen(false)}
            aria-current={isCarsActive ? "page" : undefined}
            className={mobileNavClass(isCarsActive)}
          >
            Cars
          </Link>
          <Link
            to="/#featured-cars"
            onClick={() => handleHashNav("featured-cars")}
            aria-current={isFeaturedActive ? "page" : undefined}
            className={mobileNavClass(isFeaturedActive)}
          >
            Featured Cars
          </Link>
          <Link
            to="/#offers"
            onClick={() => handleHashNav("offers")}
            aria-current={isOffersActive ? "page" : undefined}
            className={mobileNavClass(isOffersActive)}
          >
            Offers
          </Link>
          <Link
            to="/support"
            onClick={() => setMobileOpen(false)}
            aria-current={isSupportActive ? "page" : undefined}
            className={mobileNavClass(isSupportActive)}
          >
            Support
          </Link>
          {isAuthenticated ? (
            <>
              <Link
                to="/notifications"
                onClick={() => setMobileOpen(false)}
                aria-current={isNotificationsActive ? "page" : undefined}
                className={mobileNavClass(isNotificationsActive)}
              >
                Notifications ({unreadCount})
              </Link>
              <Link
                to="/wishlist"
                onClick={() => setMobileOpen(false)}
                aria-current={isWishlistActive ? "page" : undefined}
                className={mobileNavClass(isWishlistActive, "rose")}
              >
                Wishlist ({wishlistCount})
              </Link>
              <Link
                to="/bookings"
                onClick={() => setMobileOpen(false)}
                aria-current={isBookingsActive ? "page" : undefined}
                className={mobileNavClass(isBookingsActive)}
              >
                My Bookings
              </Link>
              <Link
                to="/profile"
                onClick={() => setMobileOpen(false)}
                aria-current={isProfileActive ? "page" : undefined}
                className={mobileNavClass(isProfileActive)}
              >
                My Profile
              </Link>
              <Link
                to="/kyc"
                onClick={() => setMobileOpen(false)}
                aria-current={isKycActive ? "page" : undefined}
                className={mobileNavClass(isKycActive)}
              >
                KYC &amp; Driving Licence
              </Link>
            </>
          ) : (
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              aria-current={isLoginActive ? "page" : undefined}
              className={mobileNavClass(isLoginActive)}
            >
              Login
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}

export default Navbar;
