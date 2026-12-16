import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Star,
  UserCheck,
  XCircle,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import CancelBookingModal from "../components/CancelBookingModal";
import ReviewModal from "../components/ReviewModal";
import { useAuth } from "../context/useAuth";
import { fetchMyBookings } from "../services/bookingService";
import { fetchMyReviews } from "../services/reviewService";
import { formatINR } from "../utils/formatters";

const STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "upcoming", label: "Upcoming" },
  { id: "ongoing", label: "Ongoing" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

const STATUS_STYLE = {
  pending_payment: "bg-amber-50 text-amber-700 border-amber-200",
  confirmed: "bg-blue-50 text-blue-700 border-blue-200",
  ongoing: "bg-purple-50 text-purple-700 border-purple-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
};

function MyBookingsPage() {
  const { token } = useAuth();
  const location = useLocation();

  const [bookings, setBookings] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    upcoming: 0,
    ongoing: 0,
    completed: 0,
    cancelled: 0,
  });
  const [activeTab, setActiveTab] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [cancelTarget, setCancelTarget] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewedBookingIds, setReviewedBookingIds] = useState([]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      fetchMyBookings(token, activeTab),
      fetchMyReviews(token).catch(() => ({ data: [] })),
    ])
      .then(([res, revRes]) => {
        if (!mounted) return;
        setBookings(res?.data || []);
        if (res?.counts) setCounts(res.counts);
        setReviewedBookingIds((revRes?.data || []).map((r) => r.bookingId));
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load bookings.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, activeTab]);

  const handleTabChange = (tabId) => {
    setLoading(true);
    setActiveTab(tabId);
  };

  const handleCancelled = async (cancelRes) => {
    setCancelTarget(null);
    const refundAmt = cancelRes?.refund?.amount ?? cancelRes?.refundBreakdown?.totalRefundAmount ?? 0;
    setNotice(
      refundAmt > 0
        ? `Booking cancelled. Refund of ${formatINR(refundAmt)} (${cancelRes?.refund?.status || "initiated"}) recorded.`
        : "Booking cancelled and vehicle dates released."
    );
    const refreshed = await fetchMyBookings(token, activeTab);
    setBookings(refreshed?.data || []);
    if (refreshed?.counts) setCounts(refreshed.counts);
  };

  return (
    <>
      <Navbar />

      <main className="flex-1 bg-slate-50 py-10">
        <div className="mx-auto max-w-5xl px-5">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                My Bookings
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Track upcoming, ongoing, completed, and cancelled trips.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                to="/refunds"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:border-blue-600 hover:text-blue-600"
              >
                <RefreshCw size={14} />
                <span>Refund Status</span>
              </Link>
              <Link
                to="/cars"
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Browse Cars
              </Link>
            </div>
          </div>

          <div className="mb-6 flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === tab.id
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {counts[tab.id] ?? 0}
                </span>
              </button>
            ))}
          </div>

          {notice && (
            <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
              <CheckCircle2 size={18} />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading your bookings...
            </div>
          ) : bookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <Car size={36} className="mx-auto mb-3 text-slate-300" />
              <h2 className="text-lg font-bold text-slate-900">
                No {activeTab === "all" ? "" : `${activeTab} `}bookings found
              </h2>
              <p className="mt-1 mb-4 text-sm text-slate-500">
                Ready to hit the road? Pick a verified car and choose Self Drive or With Driver.
              </p>
              <Link
                to="/cars"
                className="inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Find a Car
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {bookings.map((booking) => {
                const canCancel = ["pending_payment", "confirmed"].includes(
                  booking.status
                );
                const badgeStyle =
                  STATUS_STYLE[booking.status] ||
                  "bg-slate-100 text-slate-700 border-slate-200";

                return (
                  <article
                    key={booking.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div>
                        <span className="font-mono text-xs font-bold text-slate-500">
                          {booking.bookingCode}
                        </span>
                        <h2 className="text-lg font-bold text-slate-900">
                          <Link
                            to={`/bookings/${booking.id}`}
                            className="hover:text-blue-600"
                          >
                            {booking.vehicleSnapshot?.brand}{" "}
                            {booking.vehicleSnapshot?.name} (
                            {booking.vehicleSnapshot?.year})
                          </Link>
                        </h2>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                          {booking.rentalMode === "self_drive" ? (
                            <Car size={13} />
                          ) : (
                            <UserCheck size={13} />
                          )}
                          {booking.rentalMode === "self_drive"
                            ? "Self Drive"
                            : "With Driver"}
                        </span>
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-bold capitalize ${badgeStyle}`}
                        >
                          {booking.status.replace("_", " ")}
                        </span>
                      </div>
                    </div>

                    <div className="grid gap-4 text-sm sm:grid-cols-3">
                      <div className="flex items-start gap-2">
                        <Calendar size={16} className="mt-0.5 shrink-0 text-blue-600" />
                        <div>
                          <div className="text-xs text-slate-500">Pickup</div>
                          <div className="font-semibold text-slate-900">
                            {booking.pickupDate} · {booking.pickupTime}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                            <MapPin size={12} />
                            <span>{booking.pickupLocation}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <Clock size={16} className="mt-0.5 shrink-0 text-blue-600" />
                        <div>
                          <div className="text-xs text-slate-500">Return</div>
                          <div className="font-semibold text-slate-900">
                            {booking.returnDate} · {booking.returnTime}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                            <MapPin size={12} />
                            <span>{booking.returnLocation}</span>
                          </div>
                        </div>
                      </div>

                      <div className="sm:text-right">
                        <div className="text-xs text-slate-500">
                          Total ({booking.billableDays} day
                          {booking.billableDays > 1 ? "s" : ""})
                        </div>
                        <div className="text-xl font-extrabold text-slate-900">
                          {formatINR(booking.pricing?.totalPayable)}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Rental: {formatINR(booking.pricing?.rentalAmount ?? booking.pricing?.baseAmount)} ·
                          Extra: {formatINR(booking.pricing?.extraCharges?.totalExtraCharges || 0)} ·
                          Tax: {formatINR(booking.pricing?.taxAmount || 0)} ·
                          Deposit: {formatINR(booking.pricing?.securityDeposit)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5">
                          <ShieldCheck size={14} className="text-blue-600" />
                          <span>
                            {booking.status === "cancelled" && booking.refundAmount > 0
                              ? `Refund: ${formatINR(booking.refundAmount)} (${booking.paymentStatus.replace("_", " ")})`
                              : booking.cancellationPolicySnapshot?.summary ||
                                "Booking policy locked"}
                          </span>
                        </span>
                        {booking.rentalMode === "with_driver" && (
                          <span className="rounded-md bg-purple-50 px-2 py-0.5 font-semibold text-purple-700">
                            {booking.driverAssignmentStatus === "assigned" && booking.driverDetails?.name
                              ? `Driver: ${booking.driverDetails.name} (Verified)`
                              : "Driver verification pending assignment"}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/bookings/${booking.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-800 transition hover:border-blue-600 hover:text-blue-600"
                        >
                          <span>View Details</span>
                          <ExternalLink size={12} />
                        </Link>

                        {booking.status === "pending_payment" && (
                          <Link
                            to={`/checkout/${booking.id}`}
                            className="inline-flex items-center rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white transition hover:bg-blue-700"
                          >
                            Complete Payment
                          </Link>
                        )}

                        {booking.status === "completed" &&
                          !reviewedBookingIds.includes(booking.id) && (
                            <button
                              type="button"
                              onClick={() => setReviewTarget(booking)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-white transition hover:bg-amber-600"
                            >
                              <Star size={13} />
                              <span>Write Review</span>
                            </button>
                          )}

                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(booking)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold text-red-700 transition hover:bg-red-50"
                          >
                            <XCircle size={13} />
                            <span>Cancel Booking</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <CancelBookingModal
        booking={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onCancelled={handleCancelled}
      />
      <ReviewModal
        booking={reviewTarget}
        onClose={() => setReviewTarget(null)}
        onSubmitted={(review) => {
          if (review?.bookingId) {
            setReviewedBookingIds((prev) => [...prev, review.bookingId]);
          }
          setReviewTarget(null);
          setNotice("Thank you! Your review has been published.");
        }}
      />
      <Footer />
    </>
  );
}

export default MyBookingsPage;
