import mongoose from "mongoose";
import { decryptField, encryptField } from "../../utils/crypto.js";

const ENCRYPTED_REFUND_FIELDS = ["gatewayRefundId", "reason", "adminNotes"];

const refundSchema = new mongoose.Schema(
  {
    refundCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true,
      index: true,
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    gateway: {
      type: String,
      enum: ["razorpay", "sandbox"],
      required: true,
    },
    gatewayRefundId: { type: String, default: "" },
    amount: { type: Number, required: true, min: 0 },
    rentalRefundAmount: { type: Number, default: 0, min: 0 },
    depositRefundAmount: { type: Number, default: 0, min: 0 },
    deductionAmount: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "INR" },
    policySnapshotUsed: {
      freeCancellationHours: { type: Number, default: 24 },
      partialRefundPercent: { type: Number, default: 50 },
      summary: { type: String, default: "" },
    },
    reason: { type: String, default: "" },
    adminNotes: { type: String, default: "" },
    status: {
      type: String,
      enum: ["requested", "approved", "processing", "processed", "rejected", "failed"],
      default: "requested",
      index: true,
    },
    failureReason: { type: String, default: "" },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    approvedAt: { type: Date, default: null },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    processedAt: { type: Date },
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    rejectedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

refundSchema.pre("save", function encryptRefundFields() {
  for (const field of ENCRYPTED_REFUND_FIELDS) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }
});

refundSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    refundCode: this.refundCode,
    bookingId:
      this.bookingId && typeof this.bookingId === "object" && this.bookingId._id
        ? this.bookingId._id.toString()
        : this.bookingId.toString(),
    paymentId:
      this.paymentId && typeof this.paymentId === "object" && this.paymentId._id
        ? this.paymentId._id.toString()
        : this.paymentId
        ? this.paymentId.toString()
        : null,
    userId:
      this.userId && typeof this.userId === "object" && this.userId._id
        ? this.userId._id.toString()
        : this.userId.toString(),
    gateway: this.gateway,
    gatewayRefundId: decryptField(this.gatewayRefundId),
    amount: this.amount,
    rentalRefundAmount: this.rentalRefundAmount,
    depositRefundAmount: this.depositRefundAmount,
    deductionAmount: this.deductionAmount,
    currency: this.currency,
    policySnapshotUsed: this.policySnapshotUsed,
    reason: decryptField(this.reason),
    adminNotes: decryptField(this.adminNotes),
    status: this.status,
    failureReason: this.failureReason || "",
    approvedBy: this.approvedBy ? this.approvedBy.toString() : null,
    approvedAt: this.approvedAt || null,
    processedBy: this.processedBy ? this.processedBy.toString() : null,
    processedAt: this.processedAt || null,
    rejectedBy: this.rejectedBy ? this.rejectedBy.toString() : null,
    rejectedAt: this.rejectedAt || null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Refund = mongoose.model("Refund", refundSchema);
export default Refund;
