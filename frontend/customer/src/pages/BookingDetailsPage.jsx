import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Phone,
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
import { fetchBookingDetails } from "../services/bookingService";
import {
  fetchBookingPayments,
  fetchBookingRefund,
} from "../services/paymentService";
import { fetchMyReviews } from "../services/reviewService";
import { formatINR } from "../utils/formatters";

const TIMELINE_STEPS = [
  { key: "pending_payment", label: "Booked" },
  { key: "confirmed", label: "Confirmed" },
  { key: "ongoing", label: "Ongoing" },
  { key: "completed", label: "Completed" },
];

function getStepIndex(status) {
  const idx = TIMELINE_STEPS.findIndex((s) => s.key === status);
  return idx === -1 ? 0 : idx;
}

function BookingDetailsPage() {
  const { bookingId } = useParams();
  const { token } = useAuth();

  const [booking, setBooking] = useState(null);
  const [payments, setPayments] = useState([]);
  const [refund, setRefund] = useState(null);
  const [existingReview, setExistingReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);

  useEffect(() => {
    if (!bookingId || !token) return undefined;
    let mounted = true;

    Promise.all([
      fetchBookingDetails(token, bookingId),
      fetchBookingPayments(token, bookingId).catch(() => ({ data: [] })),
      fetchBookingRefund(token, bookingId).catch(() => ({ data: null })),
      fetchMyReviews(token).catch(() => ({ data: [] })),
    ])
      .then(([bRes, pRes, rRes, revRes]) => {
        if (!mounted) return;
        setBooking(bRes?.data || null);
        setPayments(pRes?.data || []);
        setRefund(rRes?.data || null);
        const matchedRev = (revRes?.data || []).find(
          (r) => r.bookingId === bookingId
        );
        setExistingReview(matchedRev || null);
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load booking details.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [bookingId, token]);

  const handleCancelled = (cancelRes) => {
    setShowCancelModal(false);
    if (cancelRes?.data) {
      setBooking(cancelRes.data);
    }
    if (cancelRes?.refund) {
      setRefund(cancelRes.refund);
    }
    setNotice("Booking cancelled and vehicle availability released.");
  };

  const canCancel =
    booking && ["pending_payment", "confirmed"].includes(booking.status);
  const activeStepIdx = booking ? getStepIndex(booking.status) : 0;
  const capturedPayment = payments.find((p) => p.status === "captured");
  const extraCharges = booking?.pricing?.extraCharges;

  return (
    <>
      <Navbar />

      <main className="flex-1 bg-slate-50 py-10">
        <div className="mx-auto max-w-5xl px-5">
          <Link
            to="/bookings"
            className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-blue-600"
          >
            <ArrowLeft size={14} />
            <span>Back to My Bookings</span>
          </Link>

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading booking details...
            </div>
          ) : !booking ? (
            <div className="rounded-2xl border border-red-200 bg-white p-8 text-center text-sm text-red-700">
              {error || "Booking not found."}
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {notice && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                  <CheckCircle2 size={18} />
                  <span>{notice}</span>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  {error}
                </div>
              )}

              {/* Header + Lifecycle Stepper */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <span className="font-mono text-xs font-bold text-slate-500">
                      {booking.bookingCode}
                    </span>
                    <h1 className="mt-1 text-2xl font-bold text-slate-900">
                      {booking.vehicleSnapshot?.brand}{" "}
                      {booking.vehicleSnapshot?.name} (
                      {booking.vehicleSnapshot?.year})
                    </h1>
                    <p className="mt-1 text-xs text-slate-500">
                      {booking.vehicleSnapshot?.city} · Operated by{" "}
                      <strong className="text-slate-700">
                        {booking.vehicleSnapshot?.vendorName}
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                      {booking.rentalMode === "self_drive" ? (
                        <Car size={14} />
                      ) : (
                        <UserCheck size={14} />
                      )}
                      <span>
                        {booking.rentalMode === "self_drive"
                          ? "Self Drive"
                          : "With Driver"}
                      </span>
                    </span>
                    <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-bold capitalize text-white">
                      {booking.status.replace("_", " ")}
                    </span>
                  </div>
                </div>

                {booking.status === "cancelled" ? (
                  <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
                    <div className="font-bold">Booking Cancelled</div>
                    <p className="mt-1">
                      Reason: {booking.cancellationReason || "Cancelled"} ·
                      Refund Amount:{" "}
                      <strong>{formatINR(booking.refundAmount || 0)}</strong>
                    </p>
                  </div>
                ) : (
                  <div className="mt-5 grid grid-cols-4 gap-2">
                    {TIMELINE_STEPS.map((step, index) => {
                      const reached = index <= activeStepIdx;
                      return (
                        <div key={step.key} className="flex flex-col gap-1.5">
                          <div
                            className={`h-2 rounded-full ${
                              reached ? "bg-blue-600" : "bg-slate-200"
                            }`}
                          />
                          <span
                            className={`text-xs font-semibold ${
                              reached ? "text-blue-700" : "text-slate-400"
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Schedule + Driver + Refund */}
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="flex flex-col gap-6 lg:col-span-7">
                  <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h2 className="mb-4 text-base font-bold text-slate-900">
                      Trip Schedule &amp; Locations
                    </h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl bg-slate-50 p-4">
                        <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase">
                          <Calendar size={13} className="text-blue-600" />
                          <span>Pickup</span>
                        </div>
                        <div className="text-sm font-bold text-slate-900">
                          {booking.pickupDate} at {booking.pickupTime}
                        </div>
                        <div className="mt-1 flex items-start gap-1.5 text-xs text-slate-600">
                          <MapPin size={13} className="mt-0.5 shrink-0 text-slate-400" />
                          <span>{booking.pickupLocation}</span>
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-4">
                        <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase">
                          <Clock size={13} className="text-blue-600" />
                          <span>Return</span>
                        </div>
                        <div className="text-sm font-bold text-slate-900">
                          {booking.returnDate} at {booking.returnTime}
                        </div>
                        <div className="mt-1 flex items-start gap-1.5 text-xs text-slate-600">
                          <MapPin size={13} className="mt-0.5 shrink-0 text-slate-400" />
                          <span>{booking.returnLocation}</span>
                        </div>
                      </div>
                    </div>

                    {booking.tripNotes && (
                      <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-600">
                        <strong className="text-slate-800">Trip Notes:</strong>{" "}
                        {booking.tripNotes}
                      </div>
                    )}
                  </section>

                  {refund && (
                    <section className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                          <RefreshCw size={18} className="text-emerald-600" />
                          <span>Refund Status</span>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold capitalize text-emerald-700 ring-1 ring-emerald-200">
                          {refund.status}
                        </span>
                      </div>

                      <div className="grid gap-3 text-xs sm:grid-cols-3">
                        <div>
                          <span className="text-slate-500">Refund Ref</span>
                          <div className="mt-0.5 font-mono font-bold text-slate-900">
                            {refund.refundCode}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-500">Refund Amount</span>
                          <div className="mt-0.5 text-sm font-extrabold text-emerald-700">
                            {formatINR(refund.amount)}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-500">Deduction</span>
                          <div className="mt-0.5 font-semibold text-slate-900">
                            {formatINR(refund.deductionAmount)}
                          </div>
                        </div>
                      </div>

                      {refund.gatewayRefundId && (
                        <div className="mt-3 font-mono text-[11px] text-slate-500">
                          Gateway Refund ID: {refund.gatewayRefundId}
                        </div>
                      )}
                    </section>
                  )}

                  {booking.rentalMode === "with_driver" ? (
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-slate-900">
                          Vendor-Provided Driver &amp; Verification
                        </h2>
                        {booking.driverAssignmentStatus === "assigned" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                            <BadgeCheck size={14} />
                            Admin Verified Driver
                          </span>
                        )}
                      </div>

                      {booking.driverAssignmentStatus === "assigned" &&
                      booking.driverDetails?.name ? (
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm">
                          <div className="flex items-center gap-3">
                            {booking.driverDetails.photo ? (
                              <img
                                src={booking.driverDetails.photo}
                                alt={booking.driverDetails.name}
                                className="h-12 w-12 rounded-full border border-emerald-200 object-cover"
                              />
                            ) : (
                              <div className="grid h-12 w-12 place-items-center rounded-full bg-emerald-600 text-sm font-bold text-white">
                                {booking.driverDetails.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-slate-900">
                                {booking.driverDetails.name}
                              </div>
                              <div className="text-xs text-slate-600">
                                Verified DL: {booking.driverDetails.licenseNumber}
                                {booking.driverDetails.experienceYears > 0 && (
                                  <> · {booking.driverDetails.experienceYears} yrs exp.</>
                                )}
                              </div>
                            </div>
                          </div>
                          {booking.driverDetails.phone && (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                              <Phone size={14} />
                              {booking.driverDetails.phone}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-purple-200 bg-purple-50/70 p-4 text-xs text-purple-950">
                          <div className="mb-2 font-bold">
                            Driver Verification &amp; Assignment Workflow
                          </div>
                          <ol className="flex flex-col gap-1 text-purple-900">
                            <li>1. Vendor submits driver&apos;s Driving Licence &amp; ID proof</li>
                            <li>2. Admin verifies driver credentials</li>
                            <li>3. Verified driver is assigned to your trip before pickup</li>
                          </ol>
                        </div>
                      )}
                    </section>
                  ) : (
                    <section className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                          <BadgeCheck size={17} className="text-blue-600" />
                          <span>Self Drive Driving Licence Verification</span>
                        </div>
                        <Link
                          to="/kyc"
                          className="text-xs font-semibold text-blue-600 hover:underline"
                        >
                          View KYC Status →
                        </Link>
                      </div>
                      <p className="mt-2 text-xs text-slate-600">
                        Valid approved Driving Licence verification is mandatory for Self Drive booking and pickup handover.
                      </p>
                    </section>
                  )}

                  {booking.cancellationPolicySnapshot?.summary && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <div className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900">
                        <ShieldCheck size={16} className="text-blue-600" />
                        <span>Locked Cancellation Policy</span>
                      </div>
                      <p className="text-xs text-slate-600">
                        {booking.cancellationPolicySnapshot.summary}
                      </p>
                    </section>
                  )}
                </div>

                {/* Right Column: Pricing & Actions */}
                <aside className="flex flex-col gap-5 lg:col-span-5">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
                      <CreditCard size={18} className="text-blue-600" />
                      <h2 className="text-base font-bold text-slate-900">
                        Payment &amp; Pricing
                      </h2>
                    </div>

                    <div className="flex flex-col gap-2 text-sm">
                      <div className="flex justify-between text-slate-600">
                        <span>Rental ({booking.billableDays}d)</span>
                        <span className="font-semibold text-slate-900">
                          {formatINR(
                            booking.pricing?.rentalAmount ??
                              booking.pricing?.baseAmount
                          )}
                        </span>
                      </div>

                      {extraCharges?.totalExtraCharges > 0 && (
                        <div className="flex justify-between text-slate-600">
                          <span>Extra Charges</span>
                          <span className="font-semibold text-slate-900">
                            {formatINR(extraCharges.totalExtraCharges)}
                          </span>
                        </div>
                      )}

                      {booking.pricing?.discountAmount > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>Discount ({booking.pricing.couponCode})</span>
                          <span className="font-semibold">
                            −{formatINR(booking.pricing.discountAmount)}
                          </span>
                        </div>
                      )}

                      <div className="flex justify-between text-slate-600">
                        <span>
                          {booking.pricing?.taxLabel || "GST"} (
                          {booking.pricing?.taxPercent || 0}%)
                        </span>
                        <span className="font-semibold text-slate-900">
                          {formatINR(booking.pricing?.taxAmount)}
                        </span>
                      </div>

                      <div className="flex justify-between text-slate-600">
                        <span>Refundable Deposit</span>
                        <span className="font-semibold text-slate-900">
                          {formatINR(booking.pricing?.securityDeposit)}
                        </span>
                      </div>

                      <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-extrabold text-slate-900">
                        <span>Total</span>
                        <span>{formatINR(booking.pricing?.totalPayable)}</span>
                      </div>
                    </div>

                    {capturedPayment && (
                      <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900">
                        <div className="font-bold">Payment Captured</div>
                        <div className="mt-1 font-mono">
                          ID: {capturedPayment.gatewayPaymentId}
                        </div>
                      </div>
                    )}

                    <div className="mt-5 flex flex-col gap-2.5">
                      {booking.status === "pending_payment" && (
                        <Link
                          to={`/checkout/${booking.id}`}
                          className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
                        >
                          Complete Payment
                        </Link>
                      )}

                      {booking.status === "completed" && !existingReview && (
                        <button
                          type="button"
                          onClick={() => setShowReviewModal(true)}
                          className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-500 text-sm font-semibold text-white hover:bg-amber-600"
                        >
                          <Star size={16} />
                          <span>Rate &amp; Review Trip</span>
                        </button>
                      )}

                      {existingReview && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                          <div className="mb-1 flex items-center justify-between font-bold">
                            <span>Your Review</span>
                            <span>★ {existingReview.rating}/5</span>
                          </div>
                          {existingReview.title && (
                            <div className="font-semibold">{existingReview.title}</div>
                          )}
                          <p className="mt-0.5 text-amber-900">{existingReview.comment}</p>
                        </div>
                      )}

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => setShowCancelModal(true)}
                          className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          <XCircle size={14} />
                          <span>Cancel Booking &amp; View Refund</span>
                        </button>
                      )}
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          )}
        </div>
      </main>

      {showCancelModal && (
        <CancelBookingModal
          booking={booking}
          onClose={() => setShowCancelModal(false)}
          onCancelled={handleCancelled}
        />
      )}
      {showReviewModal && (
        <ReviewModal
          booking={booking}
          onClose={() => setShowReviewModal(false)}
          onSubmitted={(review) => {
            setShowReviewModal(false);
            setExistingReview(review);
            setNotice("Thank you! Your review has been published.");
          }}
        />
      )}
      <Footer />
    </>
  );
}

export default BookingDetailsPage;
