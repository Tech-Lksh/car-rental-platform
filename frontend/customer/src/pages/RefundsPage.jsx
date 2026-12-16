import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Clock, RefreshCw, XCircle } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useAuth } from "../context/useAuth";
import { fetchMyRefunds } from "../services/paymentService";
import { formatINR } from "../utils/formatters";

const REFUND_BADGE = {
  requested: {
    label: "Requested",
    classes: "border-amber-200 bg-amber-50 text-amber-700",
    Icon: Clock,
  },
  approved: {
    label: "Approved",
    classes: "border-indigo-200 bg-indigo-50 text-indigo-700",
    Icon: CheckCircle2,
  },
  processing: {
    label: "Processing",
    classes: "border-blue-200 bg-blue-50 text-blue-700",
    Icon: RefreshCw,
  },
  processed: {
    label: "Processed",
    classes: "border-emerald-200 bg-emerald-50 text-emerald-700",
    Icon: CheckCircle2,
  },
  rejected: {
    label: "Rejected",
    classes: "border-red-200 bg-red-50 text-red-700",
    Icon: XCircle,
  },
  failed: {
    label: "Failed",
    classes: "border-red-200 bg-red-50 text-red-700",
    Icon: XCircle,
  },
};

function RefundsPage() {
  const { token } = useAuth();
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    fetchMyRefunds(token)
      .then((res) => {
        if (mounted) setRefunds(res?.data || []);
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load refunds.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token]);

  return (
    <>
      <Navbar />

      <main className="flex-1 bg-slate-50 py-10">
        <div className="mx-auto max-w-5xl px-5">
          <Link
            to="/bookings"
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-blue-600"
          >
            <ArrowLeft size={14} />
            <span>Back to My Bookings</span>
          </Link>

          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Refund Status
          </h1>
          <p className="mt-1 mb-6 text-sm text-slate-500">
            Track cancellation refunds calculated from each booking&apos;s locked policy snapshot.
          </p>

          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading refund statuses...
            </div>
          ) : refunds.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <h2 className="text-lg font-bold text-slate-900">
                No refunds found
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Refund records for cancelled paid bookings will appear here.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {refunds.map((refund) => {
                const badge = REFUND_BADGE[refund.status] || REFUND_BADGE.requested;
                const BadgeIcon = badge.Icon;

                return (
                  <article
                    key={refund.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                      <div>
                        <span className="font-mono text-xs font-bold text-slate-500">
                          {refund.refundCode} · Booking {refund.bookingCode}
                        </span>
                        <h2 className="text-base font-bold text-slate-900">
                          {refund.vehicleSnapshot
                            ? `${refund.vehicleSnapshot.brand} ${refund.vehicleSnapshot.name}`
                            : "Cancelled Booking"}
                        </h2>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${badge.classes}`}
                      >
                        <BadgeIcon size={13} />
                        <span>{badge.label}</span>
                      </span>
                    </div>

                    <div className="mt-4 grid gap-4 text-xs sm:grid-cols-4">
                      <div>
                        <span className="text-slate-500">Total Refund</span>
                        <div className="mt-0.5 text-lg font-extrabold text-emerald-700">
                          {formatINR(refund.amount)}
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-500">Rental + Deposit</span>
                        <div className="mt-0.5 font-semibold text-slate-900">
                          {formatINR(refund.rentalRefundAmount)} +{" "}
                          {formatINR(refund.depositRefundAmount)}
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-500">Deduction</span>
                        <div className="mt-0.5 font-semibold text-slate-900">
                          {formatINR(refund.deductionAmount)}
                        </div>
                      </div>
                      <div className="sm:text-right">
                        <Link
                          to={`/bookings/${refund.bookingId}`}
                          className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-800 hover:border-blue-600 hover:text-blue-600"
                        >
                          View Booking →
                        </Link>
                      </div>
                    </div>

                    {refund.gatewayRefundId && (
                      <div className="mt-3 font-mono text-[11px] text-slate-500">
                        Gateway Refund ID: {refund.gatewayRefundId}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default RefundsPage;
