import { asyncHandler } from "../../utils/asyncHandler.js";
import * as reviewService from "./review.service.js";

export const createReview = asyncHandler(async (req, res) => {
  const review = await reviewService.createCustomerReview(req.user, req.body);
  res.status(201).json({
    success: true,
    message: "Thank you for your feedback!",
    data: review,
  });
});

export const getVehicleReviews = asyncHandler(async (req, res) => {
  const result = await reviewService.listVehicleReviews(req.params.vehicleId);
  res.status(200).json({
    success: true,
    data: result.reviews,
    summary: result.summary,
  });
});

export const getMyReviews = asyncHandler(async (req, res) => {
  const reviews = await reviewService.listMyReviews(req.user._id);
  res.status(200).json({
    success: true,
    data: reviews,
  });
});

export const reportReview = asyncHandler(async (req, res) => {
  const result = await reviewService.reportVehicleReview(
    req.params.reviewId,
    req.body.reason,
    req.user._id
  );
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const moderateReview = asyncHandler(async (req, res) => {
  const review = await reviewService.moderateVehicleReview(
    req.params.reviewId,
    req.body.status,
    req.user._id
  );
  res.status(200).json({
    success: true,
    message: `Review ${review.status}.`,
    data: review,
  });
});
