import mongoose from "mongoose";
import { blindIndex, decryptField, encryptField } from "../../utils/crypto.js";

const ENCRYPTED_PAYMENT_FIELDS = [
  "gatewayOrderId",
  "gatewayPaymentId",
  "gatewaySignature",
];

const paymentSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      index: true,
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
    gatewayOrderId: { type: String, required: true },
    gatewayOrderIdHash: { type: String, required: true, unique: true, index: true },
    gatewayPaymentId: { type: String, default: "" },
    gatewaySignature: { type: String, default: "" },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },
    status: {
      type: String,
      enum: ["created", "captured", "failed", "refunded"],
      default: "created",
      index: true,
    },
    failureReason: { type: String, default: "" },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

paymentSchema.pre("validate", function computeOrderHash() {
  if (this.gatewayOrderId && !String(this.gatewayOrderId).startsWith("v1:")) {
    this.gatewayOrderIdHash = blindIndex(this.gatewayOrderId);
  }
});

paymentSchema.pre("save", function encryptPaymentFields() {
  for (const field of ENCRYPTED_PAYMENT_FIELDS) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }
});

paymentSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    bookingId: this.bookingId.toString(),
    userId: this.userId.toString(),
    gateway: this.gateway,
    gatewayOrderId: decryptField(this.gatewayOrderId),
    gatewayPaymentId: decryptField(this.gatewayPaymentId),
    amount: this.amount,
    currency: this.currency,
    status: this.status,
    failureReason: this.failureReason || "",
    paidAt: this.paidAt || null,
    createdAt: this.createdAt,
  };
};

const Payment = mongoose.model("Payment", paymentSchema);
export default Payment;
