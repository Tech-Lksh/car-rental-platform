import { useEffect, useState } from "react";
import { AlertTriangle, ShieldCheck, X } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { cancelBooking, fetchCancellationPreview } from "../services/bookingService";
import { formatINR } from "../utils/formatters";

function CancelBookingModal({ booking, onClose, onCancelled }) {
  const { token } = useAuth();
  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!booking?.id || !token) return undefined;
    let mounted = true;
    fetchCancellationPreview(token, booking.id)
      .then((res) => {
        if (mounted) setPreview(res?.data || null);
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load refund preview.");
      })
      .finally(() => {
        if (mounted) setLoadingPreview(false);
      });

    return () => {
      mounted = false;
    };
  }, [booking?.id, token]);

  if (!booking) return null;

  const handleConfirm = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await cancelBooking(
        token,
        booking.id,
        reason.trim() || "Cancelled by customer"
      );
      onCancelled(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-100"
        >
          <X size={16} />
        </button>

        <div className="mb-4 flex items-center gap-2.5">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-red-50 text-red-600">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h2 id="cancel-modal-title" className="text-lg font-bold text-slate-900">
              Cancel Booking
            </h2>
            <p className="font-mono text-xs text-slate-500">
              {booking.bookingCode}
            </p>
          </div>
        </div>

        {loadingPreview ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Calculating refund from locked policy snapshot...
          </p>
        ) : (
          <form onSubmit={handleConfirm} className="flex flex-col gap-4">
            {preview && (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div className="mb-2 inline-flex items-center gap-1.5 font-bold text-slate-800">
                    <ShieldCheck size={14} className="text-blue-600" />
                    <span>Locked Policy Snapshot</span>
                  </div>
                  <p className="text-slate-600">
                    {preview.policySnapshot?.summary ||
                      `Free cancellation up to ${preview.policySnapshot?.freeCancellationHours ?? 24}h before pickup.`}
                  </p>
                </div>

                {preview.isPaid ? (
                  <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-4 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>Amount Paid</span>
                      <span className="font-semibold text-slate-900">
                        {formatINR(preview.paidAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Rental Refund</span>
                      <span className="font-semibold text-slate-900">
                        {formatINR(preview.rentalRefundAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Security Deposit Refund</span>
                      <span className="font-semibold text-slate-900">
                        {formatINR(preview.depositRefundAmount)}
                      </span>
                    </div>
                    {preview.deductionAmount > 0 && (
                      <div className="flex justify-between text-red-600">
                        <span>Cancellation Deduction</span>
                        <span className="font-semibold">
                          −{formatINR(preview.deductionAmount)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-emerald-700">
                      <span>Total Refundable</span>
                      <span>{formatINR(preview.totalRefundAmount)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                    No online payment was captured for this booking, so no refund is required.
                  </div>
                )}
              </>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="modal-cancel-reason"
                className="text-xs font-semibold text-slate-800"
              >
                Reason for Cancellation (Optional)
              </label>
              <input
                id="modal-cancel-reason"
                type="text"
                placeholder="e.g. Change in travel schedule"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 cursor-pointer rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Keep Booking
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 cursor-pointer rounded-xl bg-red-600 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {submitting ? "Cancelling..." : "Confirm Cancellation"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default CancelBookingModal;
