import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import Vehicle from "../vehicles/vehicle.model.js";
import Review from "./review.model.js";

export async function recalculateVehicleRating(vehicleId) {
  const stats = await Review.aggregate([
    { $match: { vehicleId, status: "published" } },
    {
      $group: {
        _id: "$vehicleId",
        avgRating: { $avg: "$rating" },
        totalReviews: { $sum: 1 },
      },
    },
  ]);

  const avg = stats[0]?.avgRating
    ? Math.round(stats[0].avgRating * 10) / 10
    : 0;
  const count = stats[0]?.totalReviews || 0;

  await Vehicle.findByIdAndUpdate(vehicleId, {
    rating: avg,
    reviewsCount: count,
  });
}

export async function createCustomerReview(user, payload) {
  const booking = await Booking.findOne({
    _id: payload.bookingId,
    userId: user._id,
  });

  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  if (booking.status !== "completed") {
    throw new AppError(
      "Reviews can only be submitted after trip completion",
      400,
      "BOOKING_NOT_COMPLETED"
    );
  }

  const existing = await Review.findOne({ bookingId: booking._id }).lean();
  if (existing) {
    throw new AppError(
      "You have already submitted a review for this booking",
      409,
      "DUPLICATE_REVIEW"
    );
  }

  const safeUser = user.toSafeObject();

  const review = await Review.create({
    bookingId: booking._id,
    userId: user._id,
    vehicleId: booking.vehicleId,
    rating: payload.rating,
    cleanlinessRating: payload.cleanlinessRating,
    driverOrHandoverRating: payload.driverOrHandoverRating,
    title: payload.title,
    comment: payload.comment,
    customerNameSnapshot: safeUser.fullName,
    rentalMode: booking.rentalMode,
    status: "published",
  });

  await recalculateVehicleRating(booking.vehicleId);

  return review.toSafeObject();
}

export async function listVehicleReviews(vehicleId) {
  const reviews = await Review.find({
    vehicleId,
    status: "published",
  }).sort({ createdAt: -1 });

  const safeReviews = reviews.map((item) => item.toSafeObject());
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;

  for (const r of safeReviews) {
    sum += r.rating;
    if (distribution[r.rating] !== undefined) {
      distribution[r.rating] += 1;
    }
  }

  const total = safeReviews.length;
  const averageRating = total > 0 ? Math.round((sum / total) * 10) / 10 : 0;

  return {
    reviews: safeReviews,
    summary: {
      total,
      averageRating,
      distribution,
    },
  };
}

export async function listMyReviews(userId) {
  const reviews = await Review.find({ userId }).sort({ createdAt: -1 });
  return reviews.map((item) => item.toSafeObject());
}

export async function reportVehicleReview(reviewId, reason, reporterUserId = null) {
  const review = await Review.findById(reviewId);
  if (!review) {
    throw new AppError("Review not found", 404, "REVIEW_NOT_FOUND");
  }

  review.isReported = true;
  review.reportReason = reason;
  if (reporterUserId) {
    review.reportedBy = reporterUserId;
  }
  review.reportedAt = new Date();
  await review.save();

  return { message: "Review reported for admin moderation." };
}

export async function moderateVehicleReview(
  reviewId,
  status,
  adminUserId = null,
  moderationNotes = ""
) {
  const review = await Review.findById(reviewId);
  if (!review) {
    throw new AppError("Review not found", 404, "REVIEW_NOT_FOUND");
  }

  review.status = status;
  if (status === "published") {
    review.isReported = false;
  }
  if (adminUserId) {
    review.moderatedBy = adminUserId;
  }
  review.moderatedAt = new Date();
  if (moderationNotes) {
    review.moderationNotes = moderationNotes;
  }
  await review.save();

  await recalculateVehicleRating(review.vehicleId);

  return review.toSafeObject();
}
