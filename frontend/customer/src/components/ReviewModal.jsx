import { useState } from "react";
import { Star, X } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { submitBookingReview } from "../services/reviewService";

function StarPicker({ label, value, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs font-semibold text-slate-700">{label}</span>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            aria-label={`${label}: ${star} stars`}
            className="cursor-pointer p-0.5 transition hover:scale-110"
          >
            <Star
              size={20}
              fill={star <= value ? "#f59e0b" : "none"}
              color={star <= value ? "#f59e0b" : "#cbd5e1"}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

function ReviewModal({ booking, onClose, onSubmitted }) {
  const { token } = useAuth();
  const [rating, setRating] = useState(5);
  const [cleanlinessRating, setCleanlinessRating] = useState(5);
  const [driverOrHandoverRating, setDriverOrHandoverRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!booking) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (comment.trim().length < 5) {
      setError("Please write at least 5 characters of feedback.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitBookingReview(token, {
        bookingId: booking.id,
        rating,
        cleanlinessRating,
        driverOrHandoverRating,
        title: title.trim(),
        comment: comment.trim(),
      });
      onSubmitted(res?.data);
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
      aria-labelledby="review-modal-title"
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

        <h2 id="review-modal-title" className="text-lg font-bold text-slate-900">
          Rate Your Trip
        </h2>
        <p className="mt-0.5 mb-5 text-xs text-slate-500">
          {booking.vehicleSnapshot?.brand} {booking.vehicleSnapshot?.name} ·{" "}
          {booking.bookingCode}
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <StarPicker
              label="Overall Experience"
              value={rating}
              onChange={setRating}
            />
            <StarPicker
              label="Car Cleanliness"
              value={cleanlinessRating}
              onChange={setCleanlinessRating}
            />
            <StarPicker
              label={
                booking.rentalMode === "with_driver"
                  ? "Driver Service"
                  : "Handover Experience"
              }
              value={driverOrHandoverRating}
              onChange={setDriverOrHandoverRating}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="rev-title" className="text-xs font-semibold text-slate-800">
              Headline (Optional)
            </label>
            <input
              id="rev-title"
              type="text"
              placeholder="e.g. Clean vehicle & smooth trip"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="rev-comment" className="text-xs font-semibold text-slate-800">
              Your Feedback
            </label>
            <textarea
              id="rev-comment"
              rows={3}
              required
              placeholder="Share how the car condition, pickup, and trip experience went..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-blue-600"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 cursor-pointer rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 cursor-pointer rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Review"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ReviewModal;
