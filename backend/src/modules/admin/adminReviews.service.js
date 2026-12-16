import { AppError } from "../../utils/AppError.js";
import { createNotification } from "../notifications/notification.service.js";
import Review from "../reviews/review.model.js";
import { recalculateVehicleRating } from "../reviews/review.service.js";

export async function listReviewsForAdmin(query = {}) {
  const filter = {};
  if (query.status && query.status !== "all") {
    filter.status = query.status;
  }
  if (query.reported === "reported") {
    filter.isReported = true;
  } else if (query.reported === "clean") {
    filter.isReported = false;
  }

  if (query.rating === "low") {
    filter.rating = { $lte: 2 };
  } else if (query.rating && query.rating !== "all") {
    filter.rating = Number(query.rating);
  }

  const [reviews, allSummaryRows] = await Promise.all([
    Review.find(filter)
      .populate("userId", "fullName email phone verified")
      .populate("reportedBy", "fullName email role")
      .populate(
        "vehicleId",
        "brand name year city category vendorName registrationNumber rating reviewsCount"
      )
      .populate("bookingId", "bookingCode rentalMode pickupDate returnDate")
      .sort({ isReported: -1, createdAt: -1 }),
    Review.find().select("status isReported rating").lean(),
  ]);

  const summary = {
    total: allSummaryRows.length,
    published: 0,
    hidden: 0,
    reportedCount: 0,
    reportedPublishedCount: 0,
    avgRating: 0,
  };

  let ratingSum = 0;
  for (const row of allSummaryRows) {
    ratingSum += Number(row.rating || 0);
    if (row.status === "published") summary.published += 1;
    else if (row.status === "hidden") summary.hidden += 1;
    if (row.isReported) {
      summary.reportedCount += 1;
      if (row.status === "published") {
        summary.reportedPublishedCount += 1;
      }
    }
  }
  summary.avgRating =
    allSummaryRows.length > 0
      ? Number((ratingSum / allSummaryRows.length).toFixed(1))
      : 0;

  const serialized = reviews.map((r) => {
    const safe = r.toSafeObject();
    const customerDoc =
      r.userId && typeof r.userId === "object" && typeof r.userId.toSafeObject === "function"
        ? r.userId.toSafeObject()
        : null;
    const reporterDoc =
      r.reportedBy &&
      typeof r.reportedBy === "object" &&
      typeof r.reportedBy.toSafeObject === "function"
        ? r.reportedBy.toSafeObject()
        : null;
    const vehicleDoc =
      r.vehicleId && typeof r.vehicleId === "object"
        ? {
            id: r.vehicleId._id?.toString() || safe.vehicleId,
            brand: r.vehicleId.brand || "",
            name: r.vehicleId.name || "",
            year: r.vehicleId.year || "",
            city: r.vehicleId.city || "",
            category: r.vehicleId.category || "",
            vendorName: r.vehicleId.vendorName || "",
            registrationNumber: r.vehicleId.registrationNumber || "",
            rating: Number(r.vehicleId.rating || 0),
            reviewsCount: Number(r.vehicleId.reviewsCount || 0),
          }
        : null;
    const bookingDoc =
      r.bookingId && typeof r.bookingId === "object"
        ? {
            id: r.bookingId._id?.toString() || safe.bookingId,
            bookingCode: r.bookingId.bookingCode || "",
            rentalMode: r.bookingId.rentalMode || safe.rentalMode,
            pickupDate: r.bookingId.pickupDate || "",
            returnDate: r.bookingId.returnDate || "",
          }
        : null;

    return {
      ...safe,
      customer: customerDoc
        ? {
            id: customerDoc.id,
            fullName: customerDoc.fullName,
            email: customerDoc.email,
            phone: customerDoc.phone,
            verified: Boolean(customerDoc.verified),
          }
        : null,
      reporter: reporterDoc
        ? {
            id: reporterDoc.id,
            fullName: reporterDoc.fullName,
            email: reporterDoc.email,
            role: reporterDoc.role,
          }
        : null,
      vehicle: vehicleDoc,
      booking: bookingDoc,
    };
  });

  const searchLower = String(query.search || "").trim().toLowerCase();
  const filtered = searchLower
    ? serialized.filter((item) => {
        const haystack = [
          item.title,
          item.comment,
          item.customerName,
          item.customer?.fullName,
          item.customer?.email,
          item.reportReason,
          item.moderationNotes,
          item.vehicle?.brand,
          item.vehicle?.name,
          item.vehicle?.city,
          item.vehicle?.vendorName,
          item.booking?.bookingCode,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(searchLower);
      })
    : serialized;

  return {
    reviews: filtered,
    summary,
  };
}

export async function moderateReviewByAdmin(
  adminUserId,
  reviewId,
  { action, moderationNotes = "" }
) {
  const review = await Review.findById(reviewId);
  if (!review) {
    throw new AppError("Review not found", 404, "REVIEW_NOT_FOUND");
  }

  if (action === "hide") {
    review.status = "hidden";
    review.isReported = false;
  } else if (action === "dismiss_report" || action === "restore") {
    review.status = "published";
    review.isReported = false;
  } else {
    throw new AppError("Invalid moderation action", 400, "INVALID_MODERATION_ACTION");
  }

  review.moderatedBy = adminUserId;
  review.moderatedAt = new Date();
  if (moderationNotes) {
    review.moderationNotes = moderationNotes;
  }

  await review.save();
  await recalculateVehicleRating(review.vehicleId);

  if (action === "hide" && review.userId) {
    await createNotification({
      userId: review.userId,
      category: "support",
      title: "Review Hidden by Moderation",
      message: `Your review has been hidden by Admin moderation.${
        moderationNotes ? ` Note: ${moderationNotes}` : ""
      }`,
      relatedBookingId: review.bookingId,
      actionUrl: "/bookings",
    }).catch(() => {});
  }

  return review.toSafeObject();
}

export async function deleteReviewByAdmin(reviewId) {
  const review = await Review.findByIdAndDelete(reviewId);
  if (!review) {
    throw new AppError("Review not found", 404, "REVIEW_NOT_FOUND");
  }

  await recalculateVehicleRating(review.vehicleId);
  return { id: review._id.toString() };
}
