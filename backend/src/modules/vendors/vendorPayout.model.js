import mongoose from "mongoose";
import { decryptField, encryptField } from "../../utils/crypto.js";

const vendorPayoutSchema = new mongoose.Schema(
  {
    payoutCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    vendorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    currency: {
      type: String,
      default: "INR",
      trim: true,
    },
    transferMethod: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["requested", "processing", "settled", "failed", "cancelled"],
      default: "requested",
      index: true,
    },
    utrReference: {
      type: String,
      default: "",
      trim: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
    failureReason: {
      type: String,
      default: "",
      trim: true,
    },
    bankSnapshot: {
      bankName: { type: String, default: "" },
      bankAccountHolderName: { type: String, default: "" },
      bankAccountNumberMasked: { type: String, default: "" },
      bankIfscCode: { type: String, default: "" },
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
    processedAt: {
      type: Date,
      default: null,
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

vendorPayoutSchema.index({ vendorUserId: 1, status: 1, requestedAt: -1 });

vendorPayoutSchema.pre("save", function encryptSensitivePayoutFields() {
  if (this.isModified("utrReference") && this.utrReference) {
    this.utrReference = encryptField(this.utrReference);
  }
  if (this.isModified("notes") && this.notes) {
    this.notes = encryptField(this.notes);
  }
  if (this.bankSnapshot) {
    if (
      this.isModified("bankSnapshot.bankName") &&
      this.bankSnapshot.bankName
    ) {
      this.bankSnapshot.bankName = encryptField(this.bankSnapshot.bankName);
    }
    if (
      this.isModified("bankSnapshot.bankAccountHolderName") &&
      this.bankSnapshot.bankAccountHolderName
    ) {
      this.bankSnapshot.bankAccountHolderName = encryptField(
        this.bankSnapshot.bankAccountHolderName
      );
    }
    if (
      this.isModified("bankSnapshot.bankIfscCode") &&
      this.bankSnapshot.bankIfscCode
    ) {
      this.bankSnapshot.bankIfscCode = encryptField(
        this.bankSnapshot.bankIfscCode
      );
    }
  }
});

vendorPayoutSchema.methods.toSafeObject = function toSafeObject() {
  const snap = this.bankSnapshot || {};
  return {
    id: this._id.toString(),
    payoutCode: this.payoutCode,
    vendorUserId: this.vendorUserId?.toString() || "",
    vendorId: this.vendorId?.toString() || "",
    amount: Number(this.amount || 0),
    currency: this.currency || "INR",
    transferMethod: this.transferMethod || "",
    status: this.status,
    utrReference: decryptField(this.utrReference || ""),
    notes: decryptField(this.notes || ""),
    failureReason: this.failureReason || "",
    bankSnapshot: {
      bankName: decryptField(snap.bankName || ""),
      bankAccountHolderName: decryptField(snap.bankAccountHolderName || ""),
      bankAccountNumberMasked: snap.bankAccountNumberMasked || "",
      bankIfscCode: decryptField(snap.bankIfscCode || ""),
    },
    requestedAt: this.requestedAt || this.createdAt,
    processedAt: this.processedAt || null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const VendorPayout = mongoose.model("VendorPayout", vendorPayoutSchema);
export default VendorPayout;
