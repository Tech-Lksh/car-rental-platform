import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarCheck,
  CarFront,
  CheckCircle2,
  Clock,
  Edit3,
  FileCheck2,
  IndianRupee,
  Landmark,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Star,
  User,
  Users,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  fetchMyVendorProfile,
  fetchVendorConfig,
  fetchVendorDashboard,
  updateMyVendorProfile,
} from "../services/vendorService";

const STATUS_STYLES = {
  pending: {
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    label: "Pending Admin Verification",
    Icon: Clock,
  },
  approved: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    label: "Verified Vendor Partner",
    Icon: CheckCircle2,
  },
  rejected: {
    badge: "bg-red-50 text-red-700 border-red-200",
    label: "Verification Rejected",
    Icon: AlertTriangle,
  },
  suspended: {
    badge: "bg-slate-100 text-slate-700 border-slate-300",
    label: "Account Suspended",
    Icon: AlertTriangle,
  },
};

function formatMoney(amount, symbol = "₹") {
  const num = Number(amount || 0);
  return `${symbol}${num.toLocaleString("en-IN")}`;
}

function VendorDashboardPage({ health }) {
  const { token } = useAuth();
  const [vendor, setVendor] = useState(null);
  const [summary, setSummary] = useState(null);
  const [cities, setCities] = useState([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    Promise.all([
      fetchVendorDashboard(token),
      fetchMyVendorProfile(token),
      fetchVendorConfig(),
    ])
      .then(([dashRes, profileRes, configRes]) => {
        if (!mounted) return;
        setSummary(dashRes?.data || null);
        const v = profileRes?.data || null;
        setVendor(v);
        setCities(configRes?.data?.cities || []);
        if (v) {
          setEditForm({
            businessName: v.businessName || "",
            contactPersonName: v.contactPersonName || "",
            city: v.city || "",
            address: v.address || "",
            pincode: v.pincode || "",
            fleetSizeEstimate: v.fleetSizeEstimate || 1,
            bankAccountHolderName: v.bankAccountHolderName || "",
            bankName: v.bankName || "",
            bankIfscCode: v.bankIfscCode || "",
          });
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load vendor dashboard.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token]);

  const handleRefresh = async () => {
    if (!token) return;
    setRefreshing(true);
    setError("");
    try {
      const [dashRes, profileRes] = await Promise.all([
        fetchVendorDashboard(token),
        fetchMyVendorProfile(token),
      ]);
      setSummary(dashRes?.data || null);
      setVendor(profileRes?.data || null);
    } catch (err) {
      setError(err.message || "Unable to refresh dashboard.");
    } finally {
      setRefreshing(false);
    }
  };

  const handleSaveUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await updateMyVendorProfile(token, {
        ...editForm,
        fleetSizeEstimate: Number(editForm.fleetSizeEstimate || 1),
      });
      setVendor(res?.data);
      const dashRes = await fetchVendorDashboard(token);
      setSummary(dashRes?.data || null);
      setSuccess(
        res?.data?.approvalStatus === "pending"
          ? "Registration details updated and queued for admin verification."
          : "Vendor profile updated successfully."
      );
      setEditing(false);
    } catch (err) {
      setError(err.message || "Failed to update vendor profile.");
    } finally {
      setSaving(false);
    }
  };

  const statusMeta =
    STATUS_STYLES[vendor?.approvalStatus] || STATUS_STYLES.pending;
  const StatusIcon = statusMeta.Icon;

  const currencySymbol = summary?.currency?.symbol || "₹";
  const revenue = summary?.revenue || {
    totalRentalRevenue: 0,
    totalGrossCollected: 0,
    completedRevenue: 0,
    activeEscrowRevenue: 0,
    thisMonthRevenue: 0,
    refundedAmount: 0,
    monthlyTrend: [],
  };
  const bookings = summary?.bookings || {
    total: 0,
    pendingPayment: 0,
    confirmed: 0,
    ongoing: 0,
    completed: 0,
    cancelled: 0,
    selfDrive: 0,
    withDriver: 0,
    awaitingDriverAssignment: 0,
  };
  const fleet = summary?.fleet || {
    totalVehicles: 0,
    approvedVehicles: 0,
    pendingVehicles: 0,
    rejectedVehicles: 0,
    activeVehicles: 0,
    inactiveVehicles: 0,
    currentlyBookedVehicles: 0,
    availableVehicles: 0,
    drivers: { total: 0, approved: 0, pending: 0, available: 0 },
    rating: { average: 0, reviewsCount: 0 },
    byCategory: [],
    vehicles: [],
  };
  const recentBookings = summary?.recentBookings || [];

  const maxTrendRevenue = Math.max(
    1,
    ...(revenue.monthlyTrend || []).map((item) => Number(item.revenue || 0))
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-7xl px-5 py-8">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading vendor revenue, bookings, and fleet summary...
          </div>
        ) : !vendor ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
            No vendor registration profile linked to this account yet.
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* Top Header */}
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase text-blue-700 ring-1 ring-blue-200">
                    {vendor.registrationType === "company" ? (
                      <Building2 size={13} />
                    ) : (
                      <User size={13} />
                    )}
                    <span>{vendor.registrationType} Vendor</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.badge}`}
                  >
                    <StatusIcon size={13} />
                    <span>{statusMeta.label}</span>
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    KYC: {String(summary?.vendor?.kycOverallStatus || "pending").replace(/_/g, " ")}
                  </span>
                </div>
                <h1 className="text-2xl font-extrabold text-slate-900">
                  {vendor.businessName}
                </h1>
                <p className="mt-0.5 text-sm text-slate-500">
                  {vendor.legalName} · {vendor.city}, {vendor.state}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-600 hover:text-blue-600 disabled:opacity-60"
                >
                  <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
                  <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
                </button>
                <Link
                  to="/kyc"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
                >
                  <ShieldCheck size={14} />
                  <span>KYC &amp; Documents</span>
                </Link>
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:text-blue-600"
                >
                  <User size={14} />
                  <span>Profile Management</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("profile");
                    setEditing((prev) => !prev);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:text-blue-600"
                >
                  <Edit3 size={14} />
                  <span>{editing ? "Close Editor" : "Edit Profile"}</span>
                </button>
              </div>
            </section>

            {vendor.rejectionReason && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
                <strong>Admin Review Note:</strong> {vendor.rejectionReason}
              </div>
            )}

            {/* 7-Step Vendor & Car Approval Pipeline */}
            {(() => {
              const kycStatus = summary?.vendor?.kycOverallStatus || "not_submitted";
              const vendorApproved = vendor.approvalStatus === "approved";
              const kycSubmitted = kycStatus !== "not_submitted";
              const docsVerified = kycStatus === "approved";
              const hasCars = fleet.totalVehicles > 0;
              const hasApprovedCars = fleet.approvedVehicles > 0;
              const isLive = vendorApproved && fleet.approvedVehicles > 0 && fleet.activeVehicles > 0;

              const pipelineSteps = [
                { num: 1, title: "Registered", done: true },
                { num: 2, title: "KYC Submitted", done: kycSubmitted, to: "/kyc" },
                { num: 3, title: "Docs Verified", done: docsVerified },
                { num: 4, title: "Vendor Approved", done: vendorApproved },
                { num: 5, title: "Add Cars", done: hasCars, to: vendorApproved ? "/cars" : undefined },
                { num: 6, title: "Car Moderated", done: hasApprovedCars },
                { num: 7, title: "Searchable Live", done: isLive },
              ];

              return (
                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Marketplace Onboarding &amp; Listing Approval Workflow
                    </span>
                    {!vendorApproved && (
                      <Link
                        to="/kyc"
                        className="text-xs font-bold text-blue-600 hover:underline"
                      >
                        {kycSubmitted ? "View KYC Status →" : "Submit KYC Documents →"}
                      </Link>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-4 lg:grid-cols-7">
                    {pipelineSteps.map((step) => {
                      const content = (
                        <div
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                            step.done
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-slate-200 bg-slate-50 text-slate-600"
                          }`}
                        >
                          <span
                            className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-extrabold ${
                              step.done
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {step.done ? "✓" : step.num}
                          </span>
                          <span className="truncate">{step.title}</span>
                        </div>
                      );
                      return step.to ? (
                        <Link key={step.num} to={step.to}>
                          {content}
                        </Link>
                      ) : (
                        <div key={step.num}>{content}</div>
                      );
                    })}
                  </div>
                </section>
              );
            })()}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
                {success}
              </div>
            )}

            {/* Sub-Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
              <button
                type="button"
                onClick={() => setActiveTab("overview")}
                className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === "overview"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-blue-600"
                }`}
              >
                Revenue, Bookings &amp; Fleet Overview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("profile")}
                className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === "profile"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-blue-600"
                }`}
              >
                Registration &amp; Bank Profile
              </button>
            </div>

            {activeTab === "overview" ? (
              <div className="flex flex-col gap-6">
                {/* 4 KPI Cards */}
                <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">
                        Total Rental Revenue
                      </span>
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                        <IndianRupee size={16} />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {formatMoney(revenue.totalRentalRevenue, currencySymbol)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      This month: <strong className="text-slate-700">{formatMoney(revenue.thisMonthRevenue, currencySymbol)}</strong>{" "}
                      ·{" "}
                      <Link to="/earnings" className="font-semibold text-blue-600 hover:underline">
                        Commission &amp; Net →
                      </Link>
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">
                        Total Bookings
                      </span>
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-600">
                        <CalendarCheck size={16} />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {bookings.total}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {bookings.confirmed + bookings.ongoing} active · {bookings.completed} completed
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">
                        Fleet Summary
                      </span>
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                        <CarFront size={16} />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {fleet.totalVehicles} Cars
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {fleet.availableVehicles} available · {fleet.currentlyBookedVehicles} on trip
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">
                        Drivers &amp; Fleet Rating
                      </span>
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber-50 text-amber-600">
                        <Users size={16} />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {fleet.drivers.approved}/{fleet.drivers.total} Drivers
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
                      <Star size={12} className="fill-amber-400 text-amber-500" />
                      <span>
                        {fleet.rating.average || "—"} ({fleet.rating.reviewsCount} reviews)
                      </span>
                    </p>
                  </div>
                </section>

                {/* Revenue Breakdown & Bookings Status */}
                <section className="grid gap-6 lg:grid-cols-12">
                  {/* 6-Month Revenue Trend */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <BarChart3 size={18} className="text-blue-600" />
                        <h2 className="text-base font-bold text-slate-900">
                          Revenue Analytics (Last 6 Months)
                        </h2>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span>
                          Gross Collected: <strong className="text-slate-800">{formatMoney(revenue.totalGrossCollected, currencySymbol)}</strong>
                        </span>
                        <Link to="/analytics" className="font-semibold text-blue-600 hover:underline">
                          Full Analytics →
                        </Link>
                      </div>
                    </div>

                    <div className="grid grid-cols-6 items-end gap-3 pt-4" style={{ minHeight: "170px" }}>
                      {(revenue.monthlyTrend || []).map((bucket) => {
                        const pct = Math.max(
                          6,
                          Math.round((Number(bucket.revenue || 0) / maxTrendRevenue) * 100)
                        );
                        return (
                          <div key={bucket.month} className="flex flex-col items-center gap-1.5">
                            <span className="text-[10px] font-semibold text-slate-500">
                              {formatMoney(bucket.revenue, currencySymbol)}
                            </span>
                            <div className="flex h-28 w-full items-end justify-center rounded-lg bg-slate-50 p-1">
                              <div
                                className="w-full rounded-md bg-blue-600 transition-all"
                                style={{ height: `${bucket.revenue > 0 ? pct : 6}%`, opacity: bucket.revenue > 0 ? 1 : 0.2 }}
                                title={`${bucket.label}: ${formatMoney(bucket.revenue, currencySymbol)} (${bucket.bookingsCount} bookings)`}
                              />
                            </div>
                            <span className="text-[11px] font-bold text-slate-700">
                              {bucket.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 text-xs">
                      <div>
                        <p className="text-slate-400">Completed Trips</p>
                        <p className="font-bold text-emerald-700">
                          {formatMoney(revenue.completedRevenue, currencySymbol)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Active / Upcoming</p>
                        <p className="font-bold text-blue-700">
                          {formatMoney(revenue.activeEscrowRevenue, currencySymbol)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Refunds Issued</p>
                        <p className="font-bold text-rose-700">
                          {formatMoney(revenue.refundedAmount, currencySymbol)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Bookings & Driver Assignment Breakdown */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
                    <h2 className="mb-4 text-base font-bold text-slate-900">
                      Bookings Breakdown
                    </h2>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-blue-50 p-3">
                        <p className="text-slate-500">Confirmed (Upcoming)</p>
                        <p className="mt-1 text-lg font-extrabold text-blue-700">
                          {bookings.confirmed}
                        </p>
                      </div>
                      <div className="rounded-xl bg-indigo-50 p-3">
                        <p className="text-slate-500">Ongoing Trips</p>
                        <p className="mt-1 text-lg font-extrabold text-indigo-700">
                          {bookings.ongoing}
                        </p>
                      </div>
                      <div className="rounded-xl bg-emerald-50 p-3">
                        <p className="text-slate-500">Completed</p>
                        <p className="mt-1 text-lg font-extrabold text-emerald-700">
                          {bookings.completed}
                        </p>
                      </div>
                      <div className="rounded-xl bg-rose-50 p-3">
                        <p className="text-slate-500">Cancelled</p>
                        <p className="mt-1 text-lg font-extrabold text-rose-700">
                          {bookings.cancelled}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Self Drive Bookings</span>
                        <span className="font-bold text-slate-900">{bookings.selfDrive}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">With Driver Bookings</span>
                        <span className="font-bold text-slate-900">{bookings.withDriver}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Pending Payment</span>
                        <span className="font-bold text-amber-700">{bookings.pendingPayment}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Awaiting Chauffeur Assignment</span>
                        <span
                          className={`font-bold ${
                            bookings.awaitingDriverAssignment > 0
                              ? "text-amber-700"
                              : "text-emerald-700"
                          }`}
                        >
                          {bookings.awaitingDriverAssignment}
                        </span>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Fleet Summary & Vehicles List */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Fleet Summary
                      </h2>
                      <p className="text-xs text-slate-500">
                        Approved: {fleet.approvedVehicles} · Pending Review: {fleet.pendingVehicles} · Rejected: {fleet.rejectedVehicles} · Inactive: {fleet.inactiveVehicles}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {fleet.byCategory.map((cat) => (
                        <span
                          key={cat.category}
                          className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          {cat.category}: {cat.total} ({cat.approved} live)
                        </span>
                      ))}
                    </div>
                  </div>

                  {fleet.vehicles.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                      No cars listed under this vendor yet. Listed fleet vehicles will appear here with approval, city, and pricing status.
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {fleet.vehicles.map((car) => (
                        <div
                          key={car.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-slate-900">
                              {car.brand} {car.name} ({car.year})
                            </p>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                car.approvalStatus === "approved"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : car.approvalStatus === "rejected"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-amber-100 text-amber-700"
                              }`}
                            >
                              {car.approvalStatus}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {car.category} · {car.city}
                          </p>
                          <div className="mt-3 flex items-center justify-between text-xs">
                            <span className="font-bold text-blue-700">
                              {formatMoney(car.dailyPrice, currencySymbol)} / day
                            </span>
                            <span className="text-slate-500">
                              {car.isActive ? "Active" : "Inactive"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Recent Bookings Table */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="mb-4 text-base font-bold text-slate-900">
                    Recent Bookings
                  </h2>
                  {recentBookings.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                      No bookings received yet. Bookings made by customers for your fleet will appear here.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="pb-2 font-semibold">Booking</th>
                            <th className="pb-2 font-semibold">Car &amp; Mode</th>
                            <th className="pb-2 font-semibold">Schedule &amp; Pickup</th>
                            <th className="pb-2 font-semibold">Amount</th>
                            <th className="pb-2 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {recentBookings.map((b) => (
                            <tr key={b.id}>
                              <td className="py-3 pr-3 font-bold text-slate-900">
                                {b.bookingCode}
                              </td>
                              <td className="py-3 pr-3">
                                <p className="font-semibold text-slate-800">{b.vehicleName}</p>
                                <p className="text-[11px] text-slate-500">
                                  {b.rentalMode === "with_driver" ? "With Driver" : "Self Drive"}
                                </p>
                              </td>
                              <td className="py-3 pr-3 text-slate-600">
                                <p>
                                  {b.pickupDate} → {b.returnDate}
                                </p>
                                <p className="text-[11px] text-slate-400">{b.pickupLocation}</p>
                              </td>
                              <td className="py-3 pr-3 font-bold text-slate-900">
                                {formatMoney(b.rentalSubtotal, currencySymbol)}
                              </td>
                              <td className="py-3">
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                                  {b.status.replace(/_/g, " ")}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                {editing && (
                  <form
                    onSubmit={handleSaveUpdate}
                    className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm"
                  >
                    <h2 className="mb-4 text-base font-bold text-slate-900">
                      Update Registration Profile
                    </h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-slate-700">
                          Business / Fleet Name
                        </label>
                        <input
                          type="text"
                          required
                          value={editForm.businessName || ""}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, businessName: e.target.value }))
                          }
                          className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-slate-700">
                          Contact Person
                        </label>
                        <input
                          type="text"
                          required
                          value={editForm.contactPersonName || ""}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, contactPersonName: e.target.value }))
                          }
                          className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-slate-700">
                          Operating City
                        </label>
                        <select
                          value={editForm.city || ""}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, city: e.target.value }))
                          }
                          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                        >
                          {cities.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-slate-700">
                          Fleet Size Estimate
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={editForm.fleetSizeEstimate || 1}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, fleetSizeEstimate: e.target.value }))
                          }
                          className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5 sm:col-span-2">
                        <label className="text-xs font-semibold text-slate-700">
                          Office / Hub Address
                        </label>
                        <input
                          type="text"
                          required
                          value={editForm.address || ""}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, address: e.target.value }))
                          }
                          className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>
                    <div className="mt-4 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="h-10 cursor-pointer rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="h-10 cursor-pointer rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                      >
                        {saving ? "Saving..." : "Save Changes"}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid gap-6 md:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                      <MapPin size={16} className="text-blue-600" />
                      <span>Contact &amp; Location</span>
                    </div>
                    <dl className="flex flex-col gap-2 text-xs">
                      <div>
                        <dt className="text-slate-400">Primary Contact</dt>
                        <dd className="font-semibold text-slate-800">{vendor.contactPersonName}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Business Email</dt>
                        <dd className="font-semibold text-slate-800">{vendor.businessEmail}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Business Phone</dt>
                        <dd className="font-semibold text-slate-800">{vendor.businessPhone}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Address</dt>
                        <dd className="font-semibold text-slate-800">
                          {vendor.address}, {vendor.city} - {vendor.pincode}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                      <FileCheck2 size={16} className="text-blue-600" />
                      <span>KYC &amp; Tax Identifiers</span>
                    </div>
                    <dl className="flex flex-col gap-2 text-xs">
                      <div>
                        <dt className="text-slate-400">PAN Number</dt>
                        <dd className="font-semibold text-slate-800">{vendor.panNumber}</dd>
                      </div>
                      {vendor.registrationType === "company" ? (
                        <>
                          <div>
                            <dt className="text-slate-400">Entity Type</dt>
                            <dd className="font-semibold text-slate-800">{vendor.companyType}</dd>
                          </div>
                          <div>
                            <dt className="text-slate-400">CIN / Reg. Number</dt>
                            <dd className="font-semibold text-slate-800">
                              {vendor.companyRegistrationNumber}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-slate-400">GSTIN</dt>
                            <dd className="font-semibold text-slate-800">
                              {vendor.gstNumber || "Not Provided"}
                            </dd>
                          </div>
                        </>
                      ) : (
                        <div>
                          <dt className="text-slate-400">Aadhaar / Govt ID</dt>
                          <dd className="font-semibold text-slate-800">
                            {vendor.aadhaarOrIdNumber}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Landmark size={16} className="text-blue-600" />
                      <span>Fleet &amp; Bank Settlement</span>
                    </div>
                    <dl className="flex flex-col gap-2 text-xs">
                      <div>
                        <dt className="text-slate-400">Estimated Fleet Size</dt>
                        <dd className="font-semibold text-slate-800">
                          {vendor.fleetSizeEstimate} vehicles
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Bank Name</dt>
                        <dd className="font-semibold text-slate-800">
                          {vendor.bankName || "Not added yet"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Account Number</dt>
                        <dd className="font-semibold text-slate-800">
                          {vendor.bankAccountNumberMasked || "Not added yet"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">IFSC Code</dt>
                        <dd className="font-semibold text-slate-800">
                          {vendor.bankIfscCode || "—"}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default VendorDashboardPage;
