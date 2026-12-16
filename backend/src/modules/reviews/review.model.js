import mongoose from "mongoose";
import { decryptField, encryptField } from "../../utils/crypto.js";

const ENCRYPTED_REVIEW_FIELDS = [
  "title",
  "comment",
  "customerNameSnapshot",
  "reportReason",
  "vendorReply",
  "moderationNotes",
];

const reviewSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    cleanlinessRating: {
      type: Number,
      min: 1,
      max: 5,
    },
    driverOrHandoverRating: {
      type: Number,
      min: 1,
      max: 5,
    },
    title: { type: String, default: "" },
    comment: { type: String, required: true },
    customerNameSnapshot: { type: String, required: true },
    rentalMode: {
      type: String,
      enum: ["self_drive", "with_driver"],
      required: true,
    },
    status: {
      type: String,
      enum: ["published", "hidden"],
      default: "published",
      index: true,
    },
    isReported: { type: Boolean, default: false, index: true },
    reportReason: { type: String, default: "" },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reportedAt: { type: Date, default: null },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    moderatedAt: { type: Date, default: null },
    moderationNotes: { type: String, default: "" },
    vendorReply: { type: String, default: "" },
    vendorRepliedAt: { type: Date },
  },
  { timestamps: true }
);

reviewSchema.index({ vehicleId: 1, status: 1, createdAt: -1 });

reviewSchema.pre("save", function encryptReviewFields() {
  for (const field of ENCRYPTED_REVIEW_FIELDS) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }
});

reviewSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    bookingId:
      this.bookingId && typeof this.bookingId === "object" && this.bookingId._id
        ? this.bookingId._id.toString()
        : this.bookingId.toString(),
    userId:
      this.userId && typeof this.userId === "object" && this.userId._id
        ? this.userId._id.toString()
        : this.userId.toString(),
    vehicleId:
      this.vehicleId && typeof this.vehicleId === "object" && this.vehicleId._id
        ? this.vehicleId._id.toString()
        : this.vehicleId.toString(),
    rating: this.rating,
    cleanlinessRating: this.cleanlinessRating || null,
    driverOrHandoverRating: this.driverOrHandoverRating || null,
    title: decryptField(this.title),
    comment: decryptField(this.comment),
    customerName: decryptField(this.customerNameSnapshot),
    rentalMode: this.rentalMode,
    status: this.status,
    isReported: Boolean(this.isReported),
    reportReason: decryptField(this.reportReason),
    reportedAt: this.reportedAt || null,
    moderatedAt: this.moderatedAt || null,
    moderationNotes: decryptField(this.moderationNotes),
    vendorReply: decryptField(this.vendorReply),
    vendorRepliedAt: this.vendorRepliedAt || null,
    createdAt: this.createdAt,
  };
};

const Review = mongoose.model("Review", reviewSchema);
export default Review;
