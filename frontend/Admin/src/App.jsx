import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CalendarCheck,
  CarFront,
  CheckCircle2,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquareWarning,
  Percent,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Tags,
  TicketPercent,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import "./App.css";
import AdminBookingsPanel from "./components/AdminBookingsPanel";
import AdminCarsPanel from "./components/AdminCarsPanel";
import AdminCategoriesPanel from "./components/AdminCategoriesPanel";
import AdminCommissionPanel from "./components/AdminCommissionPanel";
import AdminCouponsPanel from "./components/AdminCouponsPanel";
import AdminDashboardOverview from "./components/AdminDashboardOverview";
import AdminDriversPanel from "./components/AdminDriversPanel";
import AdminLocationsPanel from "./components/AdminLocationsPanel";
import AdminPayoutsPanel from "./components/AdminPayoutsPanel";
import AdminRefundsPanel from "./components/AdminRefundsPanel";
import AdminReviewsPanel from "./components/AdminReviewsPanel";
import AdminUsersPanel from "./components/AdminUsersPanel";
import AdminVendorsPanel from "./components/AdminVendorsPanel";
import {
  fetchAdminBookings,
  fetchAdminCategories,
  fetchAdminCommissionConfig,
  fetchAdminCoupons,
  fetchAdminDashboard,
  fetchAdminDrivers,
  fetchAdminLocations,
  fetchAdminPayouts,
  fetchAdminRefunds,
  fetchAdminReviews,
  fetchAdminUsers,
  fetchAdminVehicles,
  fetchAdminVendorKycList,
  fetchAdminVendors,
  loginAdmin,
  logoutAdmin,
  reviewAdminVendorKyc,
} from "./services/adminService";
import {
  fetchHealthStatus,
  isJwtExpired,
  refreshAuthSession,
  setAuthHandlers,
} from "./services/apiClient";

const STORAGE_KEY = "driveindia_admin_auth_v1";

function loadStoredAdminAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { token: "", user: null };
    const parsed = JSON.parse(raw);
    if (parsed?.user?.role !== "admin") return { token: "", user: null };
    return { token: parsed.token || "", user: parsed.user || null };
  } catch {
    return { token: "", user: null };
  }
}

function getStatusBadgeClass(status) {
  if (status === "approved") return "badge badge-approved";
  if (status === "rejected" || status === "suspended") return "badge badge-rejected";
  if (status === "pending" || status === "under_review") return "badge badge-pending";
  return "badge badge-neutral";
}

function App() {
  const initialAuth = loadStoredAdminAuth();
  const [token, setToken] = useState(initialAuth.token);
  const [user, setUser] = useState(initialAuth.user);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [health, setHealth] = useState({ server: "Checking...", database: "Checking..." });
  const [activeTab, setActiveTab] = useState("dashboard");
  const [dashboardMonths, setDashboardMonths] = useState(6);
  const [dashboard, setDashboard] = useState(null);

  const [kycList, setKycList] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [usersData, setUsersData] = useState({ users: [], summary: {} });
  const [categories, setCategories] = useState([]);
  const [bookingsData, setBookingsData] = useState({
    bookings: [],
    summary: {},
    cities: [],
  });
  const [refundsData, setRefundsData] = useState({
    refunds: [],
    summary: {},
    eligibleBookings: [],
  });
  const [commissionData, setCommissionData] = useState({
    config: {},
    categories: [],
    vendors: [],
    metrics: {},
  });
  const [payoutsData, setPayoutsData] = useState({
    currency: { code: "INR", symbol: "₹" },
    payouts: [],
    summary: {},
    vendorBalances: [],
    methods: ["IMPS", "NEFT", "RTGS"],
  });
  const [couponsData, setCouponsData] = useState({
    coupons: [],
    summary: {},
  });
  const [reviewsData, setReviewsData] = useState({
    reviews: [],
    summary: {},
  });
  const [locationsData, setLocationsData] = useState({
    cities: [],
    summary: {},
  });
  const [driversData, setDriversData] = useState({
    drivers: [],
    summary: {},
  });

  const [kycFilter, setKycFilter] = useState("");
  const [vendorFilters, setVendorFilters] = useState({
    approvalStatus: "",
    registrationType: "",
    search: "",
  });
  const [carFilters, setCarFilters] = useState({
    approvalStatus: "",
    isActive: "",
    search: "",
  });
  const [userFilters, setUserFilters] = useState({
    role: "all",
    status: "all",
    search: "",
  });
  const [bookingFilters, setBookingFilters] = useState({
    status: "all",
    paymentStatus: "all",
    rentalMode: "all",
    city: "all",
    search: "",
  });
  const [refundFilters, setRefundFilters] = useState({
    status: "all",
    gateway: "all",
    search: "",
  });
  const [payoutFilters, setPayoutFilters] = useState({
    status: "all",
    method: "all",
    search: "",
  });
  const [couponFilters, setCouponFilters] = useState({
    status: "all",
    discountType: "all",
    search: "",
  });
  const [reviewFilters, setReviewFilters] = useState({
    status: "all",
    reported: "all",
    rating: "all",
    search: "",
  });
  const [locationFilters, setLocationFilters] = useState({
    status: "all",
    search: "",
  });
  const [driverFilters, setDriverFilters] = useState({
    verificationStatus: "all",
    activeState: "all",
    licenseState: "all",
    search: "",
  });
  const [reasonById, setReasonById] = useState({});

  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const persistAuth = useCallback((nextToken, nextUser) => {
    setToken(nextToken);
    setUser(nextUser);
    if (nextToken && nextUser) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: nextToken, user: nextUser }));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await logoutAdmin();
    } catch {
      // Ignore logout network failures
    } finally {
      persistAuth("", null);
    }
  }, [persistAuth]);

  useEffect(() => {
    setAuthHandlers({
      expectedRole: "admin",
      onSessionRefreshed: (res) => persistAuth(res.token, res.user),
      onSessionExpired: () => persistAuth("", null),
    });

    if (token && isJwtExpired(token, 5000)) {
      refreshAuthSession().catch(() => persistAuth("", null));
    }
  }, [persistAuth, token]);

  useEffect(() => {
    fetchHealthStatus()
      .then((res) => {
        const d = res?.data || {};
        setHealth({ server: d.server || "running", database: d.database || "connected" });
      })
      .catch(() => setHealth({ server: "Disconnected", database: "Unavailable" }));
  }, []);

  const loadAllQueues = useCallback(async () => {
    if (!token || user?.role !== "admin") return;
    setLoading(true);
    setError("");
    try {
      const vendorQuery = {};
      if (vendorFilters.approvalStatus) vendorQuery.approvalStatus = vendorFilters.approvalStatus;
      if (vendorFilters.registrationType) vendorQuery.registrationType = vendorFilters.registrationType;
      if (vendorFilters.search.trim()) vendorQuery.search = vendorFilters.search.trim();

      const carQuery = {};
      if (carFilters.approvalStatus) carQuery.approvalStatus = carFilters.approvalStatus;
      if (carFilters.isActive) carQuery.isActive = carFilters.isActive;
      if (carFilters.search.trim()) carQuery.search = carFilters.search.trim();

      const [dashRes, kycRes, vendorRes, carRes, usersRes, catRes, bookingsRes, refundsRes, commRes, payoutsRes, couponsRes, reviewsRes, locationsRes, driversRes] =
        await Promise.all([
          fetchAdminDashboard(token, { months: dashboardMonths }),
          fetchAdminVendorKycList(token, kycFilter ? { overallStatus: kycFilter } : {}),
          fetchAdminVendors(token, vendorQuery),
          fetchAdminVehicles(token, carQuery),
          fetchAdminUsers(token, userFilters),
          fetchAdminCategories(token),
          fetchAdminBookings(token, bookingFilters),
          fetchAdminRefunds(token, refundFilters),
          fetchAdminCommissionConfig(token),
          fetchAdminPayouts(token, payoutFilters),
          fetchAdminCoupons(token, couponFilters),
          fetchAdminReviews(token, reviewFilters),
          fetchAdminLocations(token, locationFilters),
          fetchAdminDrivers(token, driverFilters),
        ]);
      setDashboard(dashRes?.data || null);
      setKycList(kycRes?.data || []);
      setVendors(vendorRes?.data || []);
      setVehicles(carRes?.data || []);
      setUsersData(usersRes?.data || { users: [], summary: {} });
      setCategories(catRes?.data || []);
      setBookingsData(bookingsRes?.data || { bookings: [], summary: {}, cities: [] });
      setRefundsData(refundsRes?.data || { refunds: [], summary: {}, eligibleBookings: [] });
      setCommissionData(commRes?.data || { config: {}, categories: [], vendors: [], metrics: {} });
      setPayoutsData(
        payoutsRes?.data || {
          currency: { code: "INR", symbol: "₹" },
          payouts: [],
          summary: {},
          vendorBalances: [],
          methods: ["IMPS", "NEFT", "RTGS"],
        }
      );
      setCouponsData(couponsRes?.data || { coupons: [], summary: {} });
      setReviewsData(reviewsRes?.data || { reviews: [], summary: {} });
      setLocationsData(locationsRes?.data || { cities: [], summary: {} });
      setDriversData(driversRes?.data || { drivers: [], summary: {} });
    } catch (err) {
      setError(err.message || "Failed to load admin queues.");
    } finally {
      setLoading(false);
    }
  }, [
    token,
    user,
    dashboardMonths,
    kycFilter,
    vendorFilters,
    carFilters,
    userFilters,
    bookingFilters,
    refundFilters,
    payoutFilters,
    couponFilters,
    reviewFilters,
    locationFilters,
    driverFilters,
  ]);

  useEffect(() => {
    if (!token || user?.role !== "admin") return undefined;
    let mounted = true;

    const vendorQuery = {};
    if (vendorFilters.approvalStatus) vendorQuery.approvalStatus = vendorFilters.approvalStatus;
    if (vendorFilters.registrationType) vendorQuery.registrationType = vendorFilters.registrationType;
    if (vendorFilters.search.trim()) vendorQuery.search = vendorFilters.search.trim();

    const carQuery = {};
    if (carFilters.approvalStatus) carQuery.approvalStatus = carFilters.approvalStatus;
    if (carFilters.isActive) carQuery.isActive = carFilters.isActive;
    if (carFilters.search.trim()) carQuery.search = carFilters.search.trim();

    Promise.all([
      fetchAdminDashboard(token, { months: dashboardMonths }),
      fetchAdminVendorKycList(token, kycFilter ? { overallStatus: kycFilter } : {}),
      fetchAdminVendors(token, vendorQuery),
      fetchAdminVehicles(token, carQuery),
      fetchAdminUsers(token, userFilters),
      fetchAdminCategories(token),
      fetchAdminBookings(token, bookingFilters),
      fetchAdminRefunds(token, refundFilters),
      fetchAdminCommissionConfig(token),
      fetchAdminPayouts(token, payoutFilters),
      fetchAdminCoupons(token, couponFilters),
      fetchAdminReviews(token, reviewFilters),
      fetchAdminLocations(token, locationFilters),
      fetchAdminDrivers(token, driverFilters),
    ])
      .then(([dashRes, kycRes, vendorRes, carRes, usersRes, catRes, bookingsRes, refundsRes, commRes, payoutsRes, couponsRes, reviewsRes, locationsRes, driversRes]) => {
        if (!mounted) return;
        setDashboard(dashRes?.data || null);
        setKycList(kycRes?.data || []);
        setVendors(vendorRes?.data || []);
        setVehicles(carRes?.data || []);
        setUsersData(usersRes?.data || { users: [], summary: {} });
        setCategories(catRes?.data || []);
        setBookingsData(bookingsRes?.data || { bookings: [], summary: {}, cities: [] });
        setRefundsData(refundsRes?.data || { refunds: [], summary: {}, eligibleBookings: [] });
        setCommissionData(commRes?.data || { config: {}, categories: [], vendors: [], metrics: {} });
        setPayoutsData(
          payoutsRes?.data || {
            currency: { code: "INR", symbol: "₹" },
            payouts: [],
            summary: {},
            vendorBalances: [],
            methods: ["IMPS", "NEFT", "RTGS"],
          }
        );
        setCouponsData(couponsRes?.data || { coupons: [], summary: {} });
        setReviewsData(reviewsRes?.data || { reviews: [], summary: {} });
        setLocationsData(locationsRes?.data || { cities: [], summary: {} });
        setDriversData(driversRes?.data || { drivers: [], summary: {} });
        setError("");
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Failed to load admin queues.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [
    token,
    user,
    dashboardMonths,
    kycFilter,
    vendorFilters,
    carFilters,
    userFilters,
    bookingFilters,
    refundFilters,
    payoutFilters,
    couponFilters,
    reviewFilters,
    locationFilters,
    driverFilters,
  ]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setAuthLoading(true);
    try {
      const res = await loginAdmin(email.trim(), password);
      if (res?.user?.role !== "admin") {
        throw new Error("Admin privileges are required to sign in here.");
      }
      persistAuth(res.token, res.user);
      setEmail("");
      setPassword("");
    } catch (err) {
      setError(err.message || "Login failed.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyKycDocs = async (item, overallStatus, approveVendor = false) => {
    setError("");
    setSuccess("");
    const rejectionReason = (reasonById[item.vendorId] || "").trim();
    if (overallStatus === "rejected" && rejectionReason.length < 5) {
      setError("Please enter at least 5 characters explaining why documents are rejected.");
      return;
    }
    setActing(true);
    try {
      const businessDocStatus =
        item.registrationType === "company" || item.businessDocImage
          ? overallStatus === "rejected"
            ? "rejected"
            : "approved"
          : "not_applicable";

      await reviewAdminVendorKyc(token, item.vendorId, {
        identityStatus: overallStatus === "rejected" ? "rejected" : "approved",
        businessDocStatus,
        overallStatus,
        rejectionReason: overallStatus === "rejected" ? rejectionReason : "",
        approveVendor,
      });
      setSuccess(
        overallStatus === "approved"
          ? approveVendor
            ? "Documents verified and vendor approved!"
            : "Step 3 complete: Vendor KYC & business documents verified."
          : "KYC documents rejected and vendor notified."
      );
      await loadAllQueues();
    } catch (err) {
      setError(err.message || "Failed to review KYC documents.");
    } finally {
      setActing(false);
    }
  };

  const isAuthenticated = Boolean(token && user?.role === "admin");

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="admin-header-inner">
          <div className="admin-brand">
            <ShieldCheck size={22} color="#2563eb" />
            <span>
              Drive<span style={{ color: "#2563eb" }}>India</span>
            </span>
            <span className="admin-brand-badge">Admin Moderation</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span className="badge badge-neutral">DB: {health.database}</span>
            {isAuthenticated && (
              <>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>
                  {user.fullName}
                </span>
                <button type="button" className="btn" onClick={handleLogout}>
                  <LogOut size={14} />
                  <span>Logout</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="admin-container">
        {!isAuthenticated ? (
          <div className="admin-card" style={{ maxWidth: "440px", margin: "40px auto" }}>
            <h1 style={{ margin: "0 0 6px", fontSize: "20px" }}>
              Admin Moderation Login
            </h1>
            <p style={{ margin: "0 0 18px", fontSize: "13px", color: "#64748b" }}>
              Sign in with your administrator account to verify vendor documents, approve vendors, and moderate car listings.
            </p>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleLogin} style={{ display: "grid", gap: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "5px" }}>
                  Admin Email
                </label>
                <input
                  type="email"
                  required
                  className="admin-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@driveindia.in"
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "5px" }}>
                  Password
                </label>
                <input
                  type="password"
                  required
                  className="admin-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <button type="submit" disabled={authLoading} className="btn btn-primary" style={{ height: "40px" }}>
                {authLoading ? "Signing In..." : "Sign In to Admin Console"}
              </button>
            </form>
          </div>
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "18px" }}>
              <div>
                <h1 style={{ margin: 0, fontSize: "24px", fontWeight: 800 }}>
                  Vendor &amp; Car Listing Approval Workflow
                </h1>
                <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#64748b" }}>
                  Steps 3, 4 &amp; 6 moderation desk — verified vendors add cars, approved cars go live in customer search.
                </p>
              </div>
              <button type="button" onClick={loadAllQueues} disabled={loading} className="btn">
                <RefreshCw size={14} />
                <span>{loading ? "Refreshing..." : "Refresh Queues"}</span>
              </button>
            </div>

            {/* 7-Step Reference Strip */}
            <div className="workflow-strip">
              {[
                "Vendor Registers",
                "Submits KYC & Docs",
                "Admin Verifies Docs",
                "Approve / Reject Vendor",
                "Approved Vendor Adds Cars",
                "Moderate Car Listings",
                "Approved Cars Searchable",
              ].map((label, idx) => (
                <div
                  key={label}
                  className={`workflow-step ${[2, 3, 5].includes(idx) ? "active" : ""}`}
                >
                  <span className="workflow-num">{idx + 1}</span>
                  <span>{label}</span>
                </div>
              ))}
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            <div className="admin-tabs">
              <button
                type="button"
                onClick={() => setActiveTab("dashboard")}
                className={`admin-tab ${activeTab === "dashboard" ? "active" : ""}`}
              >
                <LayoutDashboard size={15} />
                <span>Business Dashboard</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("kyc")}
                className={`admin-tab ${activeTab === "kyc" ? "active" : ""}`}
              >
                <FileCheck2 size={15} />
                <span>Step 3: Verify KYC Docs ({kycList.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("vendors")}
                className={`admin-tab ${activeTab === "vendors" ? "active" : ""}`}
              >
                <Building2 size={15} />
                <span>Vendor Management ({vendors.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("cars")}
                className={`admin-tab ${activeTab === "cars" ? "active" : ""}`}
              >
                <CarFront size={15} />
                <span>Car Management ({vehicles.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("users")}
                className={`admin-tab ${activeTab === "users" ? "active" : ""}`}
              >
                <Users size={15} />
                <span>User Management ({usersData.summary?.total || usersData.users?.length || 0})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("categories")}
                className={`admin-tab ${activeTab === "categories" ? "active" : ""}`}
              >
                <Tags size={15} />
                <span>Categories ({categories.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("bookings")}
                className={`admin-tab ${activeTab === "bookings" ? "active" : ""}`}
              >
                <CalendarCheck size={15} />
                <span>Bookings ({bookingsData.summary?.total || bookingsData.bookings?.length || 0})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("refunds")}
                className={`admin-tab ${activeTab === "refunds" ? "active" : ""}`}
              >
                <RotateCcw size={15} />
                <span>
                  Refunds ({refundsData.summary?.pendingCount ?? refundsData.summary?.total ?? refundsData.refunds?.length ?? 0})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("commission")}
                className={`admin-tab ${activeTab === "commission" ? "active" : ""}`}
              >
                <Percent size={15} />
                <span>
                  Commission ({commissionData.config?.vendorCommissionPercent ?? dashboard?.commissionPercent ?? 15}%)
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("payouts")}
                className={`admin-tab ${activeTab === "payouts" ? "active" : ""}`}
              >
                <Wallet size={15} />
                <span>
                  Payouts ({payoutsData.summary?.pendingCount ?? payoutsData.summary?.total ?? payoutsData.payouts?.length ?? 0})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("coupons")}
                className={`admin-tab ${activeTab === "coupons" ? "active" : ""}`}
              >
                <TicketPercent size={15} />
                <span>
                  Coupons ({couponsData.summary?.active ?? couponsData.coupons?.length ?? 0})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("reviews")}
                className={`admin-tab ${activeTab === "reviews" ? "active" : ""}`}
              >
                <MessageSquareWarning size={15} />
                <span>
                  Reviews ({reviewsData.summary?.reportedPublishedCount ?? reviewsData.summary?.reportedCount ?? reviewsData.reviews?.length ?? 0})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("locations")}
                className={`admin-tab ${activeTab === "locations" ? "active" : ""}`}
              >
                <MapPin size={15} />
                <span>
                  Locations ({locationsData.summary?.activeCities ?? locationsData.cities?.length ?? 0})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("drivers")}
                className={`admin-tab ${activeTab === "drivers" ? "active" : ""}`}
              >
                <UserCheck size={15} />
                <span>
                  Drivers ({driversData.summary?.pending ?? driversData.drivers?.length ?? 0})
                </span>
              </button>
            </div>

            {activeTab === "dashboard" && (
              <AdminDashboardOverview
                dashboard={dashboard}
                months={dashboardMonths}
                onChangeMonths={setDashboardMonths}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === "categories" && (
              <AdminCategoriesPanel
                token={token}
                categories={categories}
                onReload={loadAllQueues}
                onNotify={(kind, msg) => {
                  if (kind === "error") {
                    setError(msg);
                    setSuccess("");
                  } else {
                    setSuccess(msg);
                    setError("");
                  }
                }}
              />
            )}

            {activeTab === "bookings" && (
              <AdminBookingsPanel
                token={token}
                bookingsData={bookingsData}
                filters={bookingFilters}
                onChangeFilters={setBookingFilters}
                onReload={loadAllQueues}
                onNotify={(kind, msg) => {
                  if (kind === "error") {
                    setError(msg);
                    setSuccess("");
                  } else {
                    setSuccess(msg);
                    setError("");
                  }
                }}
              />
            )}

            {activeTab === "refunds" && (
              <AdminRefundsPanel
                token={token}
                refundsData={refundsData}
                filters={refundFilters}
                onChangeFilters={setRefundFilters}
                onReload={loadAllQueues}
                onNotify={(kind, msg) => {
                  if (kind === "error") {
                    setError(msg);
                    setSuccess("");
                  } else {
                    setSuccess(msg);
                    setError("");
                  }
                }}
              />
            )}

            {activeTab === "commission" && (
              <AdminCommissionPanel
                token={token}
                commissionData={commissionData}
                onReload={loadAllQueues}
                onNotify={(kind, msg) => {
                  if (kind === "error") {
                    setError(msg);
                    setSuccess("");
                  } else {
                    setSuccess(msg);
                    setError("");
                  }
                }}
              />
            )}

            {activeTab === "payouts" && (
              <AdminPayoutsPanel
                token={token}
                payoutsData={payoutsData}
                filters={payoutFilters}
                onChangeFilters={setPayoutFilters}
                onReload={loadAllQueues}
                onNotify={(kind, msg) => {
                  if (kind === "error") {
                    setError(msg);
                    setSuccess("");
                  } else {
                    setSuccess(msg);
                    setError("");
                  }
                }}
              />
            )}

            {activeTab === "coupons" && (
              <AdminCouponsPanel
                token={token}
                couponsData={couponsData}
                filters={couponFilters}
                onChangeFilters={setCouponFilters}
                onReload={loadAllQueues}
                onNotify={(kind, msg) => {
                  if (kind === "error") {
                    setError(msg);
                    setSuccess("");
                  } else {
                    setSuccess(msg);
                    setError("");
                  }
                }}
              />
            )}

            {activeTab === "reviews" && (
              <AdminReviewsPanel
                token={token}
                reviewsData={reviewsData}
                filters={reviewFilters}
                onChangeFilters={setReviewFilters}
                onReload={loadAllQueues}
                onNotify={(kind, msg) => {
                  if (kind === "error") {
                    setError(msg);
                    setSuccess("");
                  } else {
                    setSuccess(msg);
                    setError("");
                  }
                }}
              />
            )}

            {activeTab === "locations" && (
              <AdminLocationsPanel
                token={token}
                locationsData={locationsData}
                filters={locationFilters}
                onChangeFilters={setLocationFilters}
                onReload={loadAllQueues}
                onNotify={(kind, msg) => {
                  if (kind === "error") {
                    setError(msg);
                    setSuccess("");
                  } else {
                    setSuccess(msg);
                    setError("");
                  }
                }}
              />
            )}

            {activeTab === "drivers" && (
              <AdminDriversPanel
                token={token}
                driversData={driversData}
                filters={driverFilters}
                onChangeFilters={setDriverFilters}
                onReload={loadAllQueues}
                onNotify={(kind, msg) => {
                  if (kind === "error") {
                    setError(msg);
                    setSuccess("");
                  } else {
                    setSuccess(msg);
                    setError("");
                  }
                }}
              />
            )}

            {activeTab === "users" && (
              <AdminUsersPanel
                token={token}
                usersData={usersData}
                filters={userFilters}
                onChangeFilters={setUserFilters}
                onReload={loadAllQueues}
                onNotify={(kind, msg) => {
                  if (kind === "error") {
                    setError(msg);
                    setSuccess("");
                  } else {
                    setSuccess(msg);
                    setError("");
                  }
                }}
              />
            )}

            {/* STEP 3: VENDOR KYC DOCUMENTS */}
            {activeTab === "kyc" && (
              <div>
                <div style={{ display: "flex", gap: "8px", marginBottom: "14px", alignItems: "center" }}>
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Filter Status:</span>
                  <select className="admin-input" style={{ width: "190px" }} value={kycFilter} onChange={(e) => setKycFilter(e.target.value)}>
                    <option value="">All Submissions</option>
                    <option value="pending">Pending Review</option>
                    <option value="under_review">Under Review</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>

                {kycList.length === 0 ? (
                  <div className="admin-card" style={{ textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                    No KYC document submissions match this filter.
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: "14px" }}>
                    {kycList.map((item) => (
                      <article key={item.id} className="admin-card">
                        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
                          <div>
                            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                              <strong style={{ fontSize: "16px" }}>
                                {item.vendor?.businessName || "Vendor"}
                              </strong>
                              <span className={getStatusBadgeClass(item.overallStatus)}>
                                KYC: {item.overallStatus}
                              </span>
                              <span className={getStatusBadgeClass(item.vendor?.approvalStatus || "pending")}>
                                Vendor: {item.vendor?.approvalStatus || "pending"}
                              </span>
                            </div>
                            <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#475569" }}>
                              Type: <strong>{item.registrationType}</strong> · ID: {item.identityDocType} ({item.identityDocNumber}) · PAN: {item.panNumber}
                              {item.businessDocType ? ` · Business: ${item.businessDocType} (${item.businessDocNumber})` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="doc-grid">
                          {item.panCardImage && (
                            <div className="doc-preview">
                              <div style={{ fontSize: "11px", fontWeight: 700 }}>PAN Card</div>
                              <img src={item.panCardImage} alt="PAN Card" />
                            </div>
                          )}
                          {item.identityFrontImage && (
                            <div className="doc-preview">
                              <div style={{ fontSize: "11px", fontWeight: 700 }}>Identity Front</div>
                              <img src={item.identityFrontImage} alt="Identity Front" />
                            </div>
                          )}
                          {item.businessDocImage && (
                            <div className="doc-preview">
                              <div style={{ fontSize: "11px", fontWeight: 700 }}>Business Registration</div>
                              <img src={item.businessDocImage} alt="Business Doc" />
                            </div>
                          )}
                          {item.gstCertificateImage && (
                            <div className="doc-preview">
                              <div style={{ fontSize: "11px", fontWeight: 700 }}>GST Certificate</div>
                              <img src={item.gstCertificateImage} alt="GST Certificate" />
                            </div>
                          )}
                        </div>

                        <div style={{ marginTop: "14px", display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", justifyContent: "space-between", borderTop: "1px solid #f1f5f9", paddingTop: "12px" }}>
                          <input
                            type="text"
                            className="admin-input"
                            style={{ maxWidth: "360px" }}
                            value={reasonById[item.vendorId] || ""}
                            onChange={(e) => setReasonById((p) => ({ ...p, [item.vendorId]: e.target.value }))}
                            placeholder="Rejection reason (required if rejecting)"
                          />
                          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                            <button
                              type="button"
                              disabled={acting}
                              onClick={() => handleVerifyKycDocs(item, "approved", false)}
                              className="btn btn-primary"
                            >
                              <CheckCircle2 size={14} />
                              <span>Verify Docs Only</span>
                            </button>
                            <button
                              type="button"
                              disabled={acting}
                              onClick={() => handleVerifyKycDocs(item, "approved", true)}
                              className="btn btn-success"
                            >
                              <CheckCircle2 size={14} />
                              <span>Verify Docs &amp; Approve Vendor</span>
                            </button>
                            <button
                              type="button"
                              disabled={acting}
                              onClick={() => handleVerifyKycDocs(item, "rejected", false)}
                              className="btn btn-danger"
                            >
                              <XCircle size={14} />
                              <span>Reject Docs</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* STEP 4: VENDOR MANAGEMENT */}
            {activeTab === "vendors" && (
              <AdminVendorsPanel
                token={token}
                vendors={vendors}
                filters={vendorFilters}
                onChangeFilters={setVendorFilters}
                onReload={loadAllQueues}
                onNotify={(kind, msg) => {
                  if (kind === "error") {
                    setError(msg);
                    setSuccess("");
                  } else {
                    setSuccess(msg);
                    setError("");
                  }
                }}
              />
            )}

            {/* STEP 6: CAR MANAGEMENT */}
            {activeTab === "cars" && (
              <AdminCarsPanel
                token={token}
                vehicles={vehicles}
                filters={carFilters}
                onChangeFilters={setCarFilters}
                onReload={loadAllQueues}
                onNotify={(kind, msg) => {
                  if (kind === "error") {
                    setError(msg);
                    setSuccess("");
                  } else {
                    setSuccess(msg);
                    setError("");
                  }
                }}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
