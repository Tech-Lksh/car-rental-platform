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
  Lock,
  MapPin,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import CarIllustration from "../components/CarIllustration";
import { useAuth } from "../context/useAuth";
import { useNotifications } from "../context/useNotifications";
import { fetchBookingDetails } from "../services/bookingService";
import {
  createPaymentOrder,
  fetchBookingPayments,
  recordPaymentFailure,
  verifyPayment,
} from "../services/paymentService";
import { formatINR } from "../utils/formatters";

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function CheckoutPage() {
  const { bookingId } = useParams();
  const { token, user } = useAuth();
  const { refreshUnreadCount } = useNotifications();

  const [booking, setBooking] = useState(null);
  const [payments, setPayments] = useState([]);
  const [sandboxOrder, setSandboxOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (!bookingId || !token) return undefined;
    let mounted = true;

    Promise.all([
      fetchBookingDetails(token, bookingId),
      fetchBookingPayments(token, bookingId).catch(() => ({ data: [] })),
    ])
      .then(([bookingRes, paymentsRes]) => {
        if (!mounted) return;
        setBooking(bookingRes?.data || null);
        setPayments(paymentsRes?.data || []);
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load checkout summary.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [bookingId, token]);

  const handleStartPayment = async () => {
    if (!booking) return;
    setError("");
    setSuccessMessage("");
    setProcessing(true);

    try {
      const orderRes = await createPaymentOrder(token, booking.id);
      const order = orderRes?.data;

      if (order.gateway === "sandbox") {
        setSandboxOrder(order);
        setProcessing(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        throw new Error("Could not load Razorpay Checkout SDK.");
      }

      const options = {
        key: order.keyId,
        amount: order.amountInPaise,
        currency: order.currency,
        name: "DriveIndia Car Rentals",
        description: `Booking ${booking.bookingCode}`,
        order_id: order.orderId,
        prefill: {
          name: user?.fullName || "",
          email: user?.email || "",
          contact: user?.phone || "",
        },
        theme: { color: "#2563eb" },
        handler: async (rzpResponse) => {
          try {
            const verifyRes = await verifyPayment(token, {
              bookingId: booking.id,
              ...rzpResponse,
            });
            setBooking(verifyRes.data.booking);
            setPayments((prev) => [verifyRes.data.payment, ...prev]);
            setSuccessMessage("Payment verified and booking confirmed!");
            refreshUnreadCount();
          } catch (verifyErr) {
            setError(verifyErr.message);
          } finally {
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: async () => {
            await recordPaymentFailure(token, {
              bookingId: booking.id,
              gatewayOrderId: order.orderId,
              reason: "Checkout closed by user",
            }).catch(() => {});
            setProcessing(false);
          },
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.open();
    } catch (err) {
      setError(err.message);
      setProcessing(false);
    }
  };

  const handleConfirmSandboxPayment = async () => {
    if (!sandboxOrder || !booking) return;
    setError("");
    setProcessing(true);
    try {
      const verifyRes = await verifyPayment(token, {
        bookingId: booking.id,
        ...sandboxOrder.sandboxPayload,
      });
      setBooking(verifyRes.data.booking);
      setPayments((prev) => [verifyRes.data.payment, ...prev]);
      setSandboxOrder(null);
      setSuccessMessage("Payment verified and booking confirmed!");
      refreshUnreadCount();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessing(false);
    }
  };

  const handleCancelSandboxPayment = async () => {
    if (!sandboxOrder || !booking) return;
    setProcessing(true);
    try {
      await recordPaymentFailure(token, {
        bookingId: booking.id,
        gatewayOrderId: sandboxOrder.orderId,
        reason: "Payment cancelled in sandbox",
      });
      setSandboxOrder(null);
      setError("Payment was cancelled. You can retry anytime.");
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessing(false);
    }
  };

  const isPaid = booking?.paymentStatus === "paid";
  const capturedPayment = payments.find((p) => p.status === "captured");
  const extraCharges = booking?.pricing?.extraCharges;

  return (
    <>
      <Navbar />

      <main className="flex-1 bg-slate-50 py-10">
        <div className="mx-auto max-w-6xl px-5">
          <Link
            to="/bookings"
            className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-blue-600"
          >
            <ArrowLeft size={14} />
            <span>Back to My Bookings</span>
          </Link>

          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Checkout &amp; Payment
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Review your complete booking summary and pay securely via Razorpay.
              </p>
            </div>
            {booking && (
              <span className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs font-bold text-slate-700">
                Ref: {booking.bookingCode}
              </span>
            )}
          </div>

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading checkout summary...
            </div>
          ) : !booking ? (
            <div className="rounded-2xl border border-red-200 bg-white p-8 text-center text-sm text-red-700">
              {error || "Booking not found."}
            </div>
          ) : (
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              {/* Left Column: Booking Summary */}
              <div className="flex flex-col gap-6 lg:col-span-7">
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-24 shrink-0 overflow-hidden rounded-xl border border-slate-100">
                        {booking.vehicleSnapshot?.image ? (
                          <img
                            src={booking.vehicleSnapshot.image}
                            alt={booking.vehicleSnapshot.name}
                            className="h-16 w-full object-cover"
                          />
                        ) : (
                          <CarIllustration
                            category={booking.vehicleSnapshot?.category}
                          />
                        )}
                      </div>
                      <div>
                        <span className="text-xs font-bold tracking-wider text-blue-600 uppercase">
                          {booking.vehicleSnapshot?.year} ·{" "}
                          {booking.vehicleSnapshot?.category}
                        </span>
                        <h2 className="text-lg font-bold text-slate-900">
                          {booking.vehicleSnapshot?.brand}{" "}
                          {booking.vehicleSnapshot?.name}
                        </h2>
                        <p className="text-xs text-slate-500">
                          {booking.vehicleSnapshot?.city} ·{" "}
                          {booking.vehicleSnapshot?.vendorName}
                        </p>
                      </div>
                    </div>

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
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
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

                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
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
                    <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-600">
                      <strong className="text-slate-800">Trip Notes:</strong>{" "}
                      {booking.tripNotes}
                    </div>
                  )}
                </section>

                {/* Price Summary */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="mb-4 text-base font-bold text-slate-900">
                    Price Summary ({booking.billableDays} day
                    {booking.billableDays > 1 ? "s" : ""})
                  </h2>

                  <div className="flex flex-col gap-2.5 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>
                        Base Rental ({booking.billableDays}d ×{" "}
                        {formatINR(booking.pricing?.dailyRate)})
                      </span>
                      <span className="font-semibold text-slate-900">
                        {formatINR(booking.pricing?.baseAmount)}
                      </span>
                    </div>

                    {booking.pricing?.driverAllowance > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>Driver Allowance</span>
                        <span className="font-semibold text-slate-900">
                          {formatINR(booking.pricing.driverAllowance)}
                        </span>
                      </div>
                    )}

                    {booking.pricing?.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Coupon ({booking.pricing.couponCode})</span>
                        <span className="font-semibold">
                          −{formatINR(booking.pricing.discountAmount)}
                        </span>
                      </div>
                    )}

                    {extraCharges?.totalExtraCharges > 0 && (
                      <>
                        {extraCharges.differentDropoffFee > 0 && (
                          <div className="flex justify-between text-slate-600">
                            <span>Different Drop-off Fee</span>
                            <span className="font-semibold text-slate-900">
                              {formatINR(extraCharges.differentDropoffFee)}
                            </span>
                          </div>
                        )}
                        {extraCharges.platformFee > 0 && (
                          <div className="flex justify-between text-slate-600">
                            <span>Platform Service Fee</span>
                            <span className="font-semibold text-slate-900">
                              {formatINR(extraCharges.platformFee)}
                            </span>
                          </div>
                        )}
                        {(extraCharges.selectedAddOns || []).map((item) => (
                          <div
                            key={item.code}
                            className="flex justify-between text-slate-600"
                          >
                            <span>{item.name}</span>
                            <span className="font-semibold text-slate-900">
                              {formatINR(item.amount)}
                            </span>
                          </div>
                        ))}
                      </>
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
                      <span>Refundable Security Deposit</span>
                      <span className="font-semibold text-slate-900">
                        {formatINR(booking.pricing?.securityDeposit)}
                      </span>
                    </div>

                    <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-slate-900">
                      <span>Total Payable</span>
                      <span>{formatINR(booking.pricing?.totalPayable)}</span>
                    </div>
                  </div>
                </section>
              </div>

              {/* Right Column: Payment Box */}
              <aside className="lg:sticky lg:top-24 lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-900/5">
                  {successMessage && (
                    <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 size={16} />
                      <span>{successMessage}</span>
                    </div>
                  )}

                  {error && (
                    <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                      {error}
                    </div>
                  )}

                  {isPaid ? (
                    <div className="flex flex-col items-center gap-3 py-4 text-center">
                      <div className="grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                        <BadgeCheck size={30} />
                      </div>
                      <h2 className="text-xl font-bold text-slate-900">
                        Booking Confirmed!
                      </h2>
                      <p className="text-xs text-slate-500">
                        Payment of{" "}
                        <strong className="text-slate-900">
                          {formatINR(booking.pricing?.totalPayable)}
                        </strong>{" "}
                        has been verified and captured.
                      </p>

                      {capturedPayment && (
                        <div className="w-full rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-left text-xs text-slate-600">
                          <div className="flex justify-between py-1">
                            <span>Payment ID:</span>
                            <strong className="font-mono text-slate-900">
                              {capturedPayment.gatewayPaymentId}
                            </strong>
                          </div>
                          <div className="flex justify-between py-1">
                            <span>Gateway:</span>
                            <strong className="uppercase text-slate-900">
                              {capturedPayment.gateway}
                            </strong>
                          </div>
                        </div>
                      )}

                      <Link
                        to="/bookings"
                        className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
                      >
                        Go to My Bookings
                      </Link>
                    </div>
                  ) : booking.status === "cancelled" ? (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">
                      This booking has been cancelled and cannot be paid.
                    </div>
                  ) : sandboxOrder ? (
                    <div className="flex flex-col gap-4">
                      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900">
                        <div className="mb-1 font-bold">
                          Development Payment Sandbox
                        </div>
                        <p>
                          Razorpay API keys are not set in backend `.env` yet.
                          Confirm below to test signature verification and booking confirmation.
                        </p>
                        <div className="mt-2 font-mono text-[11px]">
                          Order: {sandboxOrder.orderId}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={processing}
                        onClick={handleConfirmSandboxPayment}
                        className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <CheckCircle2 size={16} />
                        <span>
                          {processing
                            ? "Verifying..."
                            : `Confirm Test Payment (${formatINR(booking.pricing?.totalPayable)})`}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={processing}
                        onClick={handleCancelSandboxPayment}
                        className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Cancel Payment
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                      <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                        <CreditCard size={18} className="text-blue-600" />
                        <h2 className="text-base font-bold text-slate-900">
                          Secure Payment
                        </h2>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-4">
                        <div className="text-xs text-slate-500">Amount Due</div>
                        <div className="text-3xl font-extrabold text-slate-900">
                          {formatINR(booking.pricing?.totalPayable)}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">
                          Includes refundable deposit of{" "}
                          {formatINR(booking.pricing?.securityDeposit)}
                        </div>
                      </div>

                      <ul className="flex flex-col gap-2 text-xs text-slate-600">
                        <li className="flex items-center gap-2">
                          <Lock size={14} className="text-emerald-600" />
                          <span>HMAC-SHA256 verified payment signature</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <ShieldCheck size={14} className="text-emerald-600" />
                          <span>
                            {booking.cancellationPolicySnapshot?.summary ||
                              "Locked cancellation policy snapshot"}
                          </span>
                        </li>
                      </ul>

                      <button
                        type="button"
                        disabled={processing}
                        onClick={handleStartPayment}
                        className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Lock size={16} />
                        <span>
                          {processing
                            ? "Initializing Payment..."
                            : `Pay ${formatINR(booking.pricing?.totalPayable)}`}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default CheckoutPage;
