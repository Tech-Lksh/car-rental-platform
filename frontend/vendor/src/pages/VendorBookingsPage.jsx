import { useEffect, useState } from "react";
import {
  BadgeCheck,
  CalendarCheck,
  Car,
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  Phone,
  Play,
  ShieldCheck,
  User,
  UserCheck,
  XCircle,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  acceptVendorBooking,
  assignVerifiedDriverToBooking,
  completeVendorTrip,
  fetchVendorBookings,
  fetchVendorDrivers,
  rejectVendorBooking,
  startVendorTrip,
} from "../services/vendorService";

const STATUS_TABS = [
  { id: "all", label: "All Bookings" },
  { id: "confirmed", label: "Upcoming / Confirmed" },
  { id: "ongoing", label: "Ongoing Trips" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled / Rejected" },
];

const BOOKING_STATUS_BADGE = {
  pending_payment: "border-amber-200 bg-amber-50 text-amber-700",
  confirmed: "border-blue-200 bg-blue-50 text-blue-700",
  ongoing: "border-indigo-200 bg-indigo-50 text-indigo-700",
  completed: "border-emerald-200 bg-emerald-50 text-emerald-700",
  cancelled: "border-red-200 bg-red-50 text-red-700",
};

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

function VendorBookingsPage({ health }) {
  const { token } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    pendingAccept: 0,
    accepted: 0,
    confirmed: 0,
    ongoing: 0,
    completed: 0,
    cancelled: 0,
    awaitingDriverAssignment: 0,
  });
  const [verifiedDrivers, setVerifiedDrivers] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");
  const [driverSelections, setDriverSelections] = useState({});
  const [rejectingId, setRejectingId] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [completingId, setCompletingId] = useState("");
  const [extraDeduction, setExtraDeduction] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    Promise.all([
      fetchVendorBookings(token, {
        status: statusFilter,
        rentalMode: modeFilter,
      }),
      fetchVendorDrivers(token, "approved"),
    ])
      .then(([bookRes, drvRes]) => {
        if (!mounted) return;
        const bData = bookRes?.data || {};
        setBookings(bData.bookings || []);
        if (bData.summary) setSummary(bData.summary);
        setVerifiedDrivers(drvRes?.data || []);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load bookings.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, statusFilter, modeFilter]);

  const reloadBookings = async () => {
    const res = await fetchVendorBookings(token, {
      status: statusFilter,
      rentalMode: modeFilter,
    });
    const bData = res?.data || {};
    setBookings(bData.bookings || []);
    if (bData.summary) setSummary(bData.summary);
  };

  const handleAccept = async (bookingId) => {
    setBusyId(bookingId);
    setError("");
    setSuccess("");
    try {
      const res = await acceptVendorBooking(token, bookingId);
      setSuccess(res?.message || "Booking accepted.");
      await reloadBookings();
    } catch (err) {
      setError(err.message || "Failed to accept booking.");
    } finally {
      setBusyId("");
    }
  };

  const handleRejectSubmit = async (e, bookingId) => {
    e.preventDefault();
    setBusyId(bookingId);
    setError("");
    setSuccess("");
    try {
      const res = await rejectVendorBooking(
        token,
        bookingId,
        rejectReason.trim()
      );
      setSuccess(
        res?.message || "Booking rejected and full customer refund initiated."
      );
      setRejectingId("");
      setRejectReason("");
      await reloadBookings();
    } catch (err) {
      setError(err.message || "Failed to reject booking.");
    } finally {
      setBusyId("");
    }
  };

  const handleAssignDriver = async (bookingId) => {
    const driverId =
      driverSelections[bookingId] || verifiedDrivers?.[0]?.id || "";
    if (!driverId) {
      setError("No admin-verified drivers available to assign.");
      return;
    }
    setBusyId(bookingId);
    setError("");
    setSuccess("");
    try {
      const res = await assignVerifiedDriverToBooking(token, bookingId, driverId);
      setSuccess(res?.message || "Verified driver assigned to booking.");
      await reloadBookings();
    } catch (err) {
      setError(err.message || "Failed to assign driver.");
    } finally {
      setBusyId("");
    }
  };

  const handleStartTrip = async (bookingId) => {
    setBusyId(bookingId);
    setError("");
    setSuccess("");
    try {
      const res = await startVendorTrip(token, bookingId);
      setSuccess(res?.message || "Trip marked ongoing.");
      await reloadBookings();
    } catch (err) {
      setError(err.message || "Failed to start trip.");
    } finally {
      setBusyId("");
    }
  };

  const handleCompleteSubmit = async (e, bookingId) => {
    e.preventDefault();
    setBusyId(bookingId);
    setError("");
    setSuccess("");
    try {
      const res = await completeVendorTrip(
        token,
        bookingId,
        Number(extraDeduction || 0)
      );
      setSuccess(res?.message || "Trip marked completed.");
      setCompletingId("");
      setExtraDeduction(0);
      await reloadBookings();
    } catch (err) {
      setError(err.message || "Failed to complete trip.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-7xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <CalendarCheck size={14} />
              <span>Reservation Approval, Chauffeur Dispatch &amp; Trip Handover</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Booking Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Accept or reject incoming bookings, assign admin-verified drivers, and manage trip handover &amp; return settlement.
            </p>
          </div>
        </div>

        {/* Summary Strip */}
        <section className="mb-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Total", value: summary.total, tone: "text-slate-900" },
            { label: "Awaiting Accept", value: summary.pendingAccept, tone: "text-amber-700" },
            { label: "Confirmed", value: summary.confirmed, tone: "text-blue-700" },
            { label: "Ongoing", value: summary.ongoing, tone: "text-indigo-700" },
            { label: "Needs Driver", value: summary.awaitingDriverAssignment, tone: "text-rose-700" },
            { label: "Completed", value: summary.completed, tone: "text-emerald-700" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
              <p className={`mt-1 text-2xl font-extrabold ${stat.tone}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </section>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 inline-flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
            <CheckCircle2 size={15} />
            <span>{success}</span>
          </div>
        )}

        {/* Filter Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
                  statusFilter === tab.id
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-blue-600"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600"
          >
            <option value="all">All Rental Modes</option>
            <option value="self_drive">Self Drive</option>
            <option value="with_driver">With Driver</option>
          </select>
        </div>

        {/* Bookings List */}
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading vendor bookings...
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <CalendarCheck size={34} className="mx-auto mb-2 text-slate-400" />
            <h2 className="text-base font-bold text-slate-900">
              No bookings in this view
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Customer reservations for your listed vehicles will appear here for accept/reject and trip management.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {bookings.map((b) => {
              const vendorStatus = b.vendorDecision?.status || "pending";
              const isWithDriver = b.rentalMode === "with_driver";
              const canAccept =
                b.status === "confirmed" &&
                b.paymentStatus === "paid" &&
                vendorStatus === "pending";
              const canReject = ["pending_payment", "confirmed"].includes(
                b.status
              );
              const canStart =
                b.status === "confirmed" &&
                (!isWithDriver || b.driverAssignmentStatus === "assigned");
              const canComplete = b.status === "ongoing";
              const needsDriver =
                isWithDriver &&
                ["confirmed", "ongoing"].includes(b.status) &&
                b.driverAssignmentStatus !== "assigned";
              const isBusy = busyId === b.id;

              return (
                <div
                  key={b.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          {b.bookingCode}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            BOOKING_STATUS_BADGE[b.status] ||
                            BOOKING_STATUS_BADGE.confirmed
                          }`}
                        >
                          {b.status.replace(/_/g, " ")}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                          {isWithDriver ? (
                            <UserCheck size={11} />
                          ) : (
                            <Car size={11} />
                          )}
                          <span>
                            {isWithDriver ? "With Driver" : "Self Drive"}
                          </span>
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            vendorStatus === "accepted"
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : vendorStatus === "rejected"
                              ? "bg-red-50 text-red-700 ring-1 ring-red-200"
                              : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                          }`}
                        >
                          Vendor: {vendorStatus}
                        </span>
                      </div>

                      <h2 className="mt-2 text-lg font-bold text-slate-900">
                        {b.vehicleSnapshot?.brand} {b.vehicleSnapshot?.name} (
                        {b.vehicleSnapshot?.year})
                      </h2>
                      <p className="text-xs text-slate-500">
                        {b.vehicleSnapshot?.category} · {b.vehicleSnapshot?.city} · {b.billableDays} day{b.billableDays === 1 ? "" : "s"}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-slate-400">
                        Total Payable ({b.paymentStatus})
                      </p>
                      <p className="text-xl font-extrabold text-blue-700">
                        {formatINR(b.pricing?.totalPayable)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Rental {formatINR(b.pricing?.rentalSubtotal)} + Deposit{" "}
                        {formatINR(b.pricing?.securityDeposit)}
                      </p>
                    </div>
                  </div>

                  {/* Schedule, Customer & Compliance Grid */}
                  <div className="mt-4 grid gap-4 md:grid-cols-3">
                    <div className="rounded-xl bg-slate-50 p-3.5 text-xs">
                      <p className="mb-1.5 font-bold text-slate-800">
                        Schedule &amp; Locations
                      </p>
                      <p className="inline-flex items-center gap-1.5 text-slate-600">
                        <Clock size={13} className="text-blue-600" />
                        <span>
                          {b.pickupDate} {b.pickupTime} → {b.returnDate}{" "}
                          {b.returnTime}
                        </span>
                      </p>
                      <p className="mt-1 inline-flex items-start gap-1.5 text-slate-600">
                        <MapPin size={13} className="mt-0.5 shrink-0 text-blue-600" />
                        <span>
                          Pickup: {b.pickupLocation}
                          <br />
                          Return: {b.returnLocation}
                        </span>
                      </p>
                      {b.tripNotes && (
                        <p className="mt-1.5 text-[11px] text-slate-500">
                          Notes: {b.tripNotes}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3.5 text-xs">
                      <p className="mb-1.5 font-bold text-slate-800">
                        Customer Details
                      </p>
                      {b.customer ? (
                        <>
                          <p className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                            <User size={13} className="text-blue-600" />
                            <span>{b.customer.fullName}</span>
                          </p>
                          <p className="mt-1 inline-flex items-center gap-1.5 text-slate-600">
                            <Phone size={13} className="text-blue-600" />
                            <span>
                              {b.customer.phone} · {b.customer.email}
                            </span>
                          </p>
                          {!isWithDriver && (
                            <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold">
                              <ShieldCheck
                                size={13}
                                className={
                                  b.customer.selfDriveEligible
                                    ? "text-emerald-600"
                                    : "text-amber-600"
                                }
                              />
                              <span
                                className={
                                  b.customer.selfDriveEligible
                                    ? "text-emerald-700"
                                    : "text-amber-700"
                                }
                              >
                                DL KYC:{" "}
                                {b.customer.selfDriveEligible
                                  ? "Approved & Valid"
                                  : b.customer.selfDriveKycStatus}
                              </span>
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-slate-500">Customer details unavailable</p>
                      )}
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3.5 text-xs">
                      <p className="mb-1.5 font-bold text-slate-800">
                        {isWithDriver
                          ? "Verified Chauffeur Status"
                          : "Handover & Settlement"}
                      </p>
                      {isWithDriver ? (
                        b.driverAssignmentStatus === "assigned" &&
                        b.driverDetails ? (
                          <div className="text-slate-700">
                            <p className="inline-flex items-center gap-1 font-bold text-emerald-700">
                              <BadgeCheck size={14} />
                              <span>{b.driverDetails.name}</span>
                            </p>
                            <p className="mt-1 text-slate-600">
                              {b.driverDetails.phone} · DL:{" "}
                              {b.driverDetails.licenseNumber}
                            </p>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-2">
                            <p className="text-amber-700 font-semibold">
                              Pending Verified Driver Assignment
                            </p>
                            {needsDriver && verifiedDrivers.length > 0 && (
                              <div className="flex gap-1.5">
                                <select
                                  value={
                                    driverSelections[b.id] ||
                                    verifiedDrivers[0]?.id ||
                                    ""
                                  }
                                  onChange={(e) =>
                                    setDriverSelections((p) => ({
                                      ...p,
                                      [b.id]: e.target.value,
                                    }))
                                  }
                                  className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs outline-none focus:border-blue-600"
                                >
                                  {verifiedDrivers.map((drv) => (
                                    <option key={drv.id} value={drv.id}>
                                      {drv.fullName} ({drv.experienceYears}y)
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleAssignDriver(b.id)}
                                  className="h-8 cursor-pointer rounded-lg bg-blue-600 px-3 text-[11px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                                >
                                  Assign
                                </button>
                              </div>
                            )}
                            {needsDriver && verifiedDrivers.length === 0 && (
                              <p className="text-[11px] text-slate-500">
                                Register and get a driver verified under Drivers tab first.
                              </p>
                            )}
                          </div>
                        )
                      ) : (
                        <div className="text-slate-600">
                          <p>
                            Handover:{" "}
                            {b.tripTimeline?.handoverAt
                              ? new Date(
                                  b.tripTimeline.handoverAt
                                ).toLocaleString()
                              : "Pending pickup"}
                          </p>
                          <p className="mt-1">
                            Returned:{" "}
                            {b.tripTimeline?.returnedAt
                              ? new Date(
                                  b.tripTimeline.returnedAt
                                ).toLocaleString()
                              : "Not returned yet"}
                          </p>
                          {b.status === "completed" && (
                            <p className="mt-1 font-semibold text-emerald-700">
                              Deposit Refunded:{" "}
                              {formatINR(b.tripTimeline?.depositRefundedAmount)}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {b.cancellationReason && (
                    <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
                      {b.cancellationReason}
                    </p>
                  )}

                  {/* Reject Inline Box */}
                  {rejectingId === b.id && (
                    <form
                      onSubmit={(e) => handleRejectSubmit(e, b.id)}
                      className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50/70 p-3"
                    >
                      <input
                        type="text"
                        required
                        minLength={5}
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Reason for rejecting booking (customer receives 100% refund)..."
                        className="h-9 flex-1 rounded-lg border border-red-200 bg-white px-3 text-xs outline-none focus:border-red-500"
                      />
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="h-9 cursor-pointer rounded-lg bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        Confirm Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingId("");
                          setRejectReason("");
                        }}
                        className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600"
                      >
                        Cancel
                      </button>
                    </form>
                  )}

                  {/* Complete Trip Inline Box */}
                  {completingId === b.id && (
                    <form
                      onSubmit={(e) => handleCompleteSubmit(e, b.id)}
                      className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3"
                    >
                      <label className="text-xs font-semibold text-slate-800">
                        Extra Charges Deducted from Deposit ({formatINR(b.pricing?.securityDeposit)}):
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={b.pricing?.securityDeposit || 0}
                        value={extraDeduction}
                        onChange={(e) => setExtraDeduction(e.target.value)}
                        className="h-9 w-28 rounded-lg border border-emerald-300 bg-white px-3 text-xs font-bold outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="h-9 cursor-pointer rounded-lg bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Confirm Return &amp; Complete
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCompletingId("");
                          setExtraDeduction(0);
                        }}
                        className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600"
                      >
                        Cancel
                      </button>
                    </form>
                  )}

                  {/* Action Buttons */}
                  <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                    {canAccept && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAccept(b.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 size={14} />
                        <span>Accept Booking</span>
                      </button>
                    )}

                    {canReject && rejectingId !== b.id && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectingId(b.id);
                          setRejectReason("");
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <XCircle size={14} />
                        <span>Reject Booking</span>
                      </button>
                    )}

                    {b.status === "confirmed" && (
                      <button
                        type="button"
                        disabled={isBusy || !canStart}
                        onClick={() => handleStartTrip(b.id)}
                        title={
                          !canStart
                            ? "Assign a verified driver first before starting With Driver trip"
                            : "Mark car handed over and start trip"
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Play size={14} />
                        <span>Start Trip (Handover)</span>
                      </button>
                    )}

                    {canComplete && completingId !== b.id && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setCompletingId(b.id);
                          setExtraDeduction(0);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <Flag size={14} />
                        <span>Complete Trip &amp; Return</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default VendorBookingsPage;
