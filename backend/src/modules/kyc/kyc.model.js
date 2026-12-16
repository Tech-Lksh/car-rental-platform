import mongoose from "mongoose";
import { blindIndex, decryptField, encryptField } from "../../utils/crypto.js";

const ENCRYPTED_KYC_FIELDS = [
  "identityType",
  "identityNumber",
  "identityFrontImage",
  "identityBackImage",
  "drivingLicenseNumber",
  "dlFullName",
  "dlIssueDate",
  "dlExpiryDate",
  "dlIssuingState",
  "dlFrontImage",
  "dlBackImage",
];

const kycSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    identityType: { type: String, required: true },
    identityNumber: { type: String, required: true },
    identityNumberHash: { type: String, required: true, index: true },
    identityFrontImage: { type: String, required: true },
    identityBackImage: { type: String, default: "" },

    drivingLicenseNumber: { type: String, required: true },
    dlNumberHash: { type: String, required: true, unique: true, index: true },
    dlFullName: { type: String, required: true },
    dlIssueDate: { type: String, required: true },
    dlExpiryDate: { type: String, required: true },
    dlIssuingState: { type: String, required: true },
    dlFrontImage: { type: String, required: true },
    dlBackImage: { type: String, default: "" },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    rejectionReason: { type: String, default: "" },
    submittedAt: { type: Date, default: Date.now },
    reviewedAt: { type: Date },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

kycSchema.pre("validate", function computeKycBlindIndexes() {
  if (this.identityNumber && !String(this.identityNumber).startsWith("v1:")) {
    this.identityNumberHash = blindIndex(
      `${this.identityType}:${this.identityNumber}`
    );
  }
  if (
    this.drivingLicenseNumber &&
    !String(this.drivingLicenseNumber).startsWith("v1:")
  ) {
    this.dlNumberHash = blindIndex(this.drivingLicenseNumber);
  }
});

kycSchema.pre("save", function encryptKycFields() {
  for (const field of ENCRYPTED_KYC_FIELDS) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }
});

kycSchema.methods.toSafeObject = function toSafeObject() {
  const dlExpiryDate = decryptField(this.dlExpiryDate);
  const todayIso = new Date().toISOString().split("T")[0];
  const dlNotExpired = Boolean(dlExpiryDate && dlExpiryDate > todayIso);

  return {
    id: this._id.toString(),
    userId: this.userId.toString(),
    identityType: decryptField(this.identityType),
    identityNumber: decryptField(this.identityNumber),
    identityFrontImage: decryptField(this.identityFrontImage),
    identityBackImage: decryptField(this.identityBackImage),
    drivingLicenseNumber: decryptField(this.drivingLicenseNumber),
    dlFullName: decryptField(this.dlFullName),
    dlIssueDate: decryptField(this.dlIssueDate),
    dlExpiryDate,
    dlIssuingState: decryptField(this.dlIssuingState),
    dlFrontImage: decryptField(this.dlFrontImage),
    dlBackImage: decryptField(this.dlBackImage),
    status: this.status,
    selfDriveEligible: this.status === "approved" && dlNotExpired,
    dlExpired: Boolean(dlExpiryDate && !dlNotExpired),
    rejectionReason: this.rejectionReason || "",
    submittedAt: this.submittedAt,
    reviewedAt: this.reviewedAt || null,
    updatedAt: this.updatedAt,
  };
};

const KycRecord = mongoose.model("KycRecord", kycSchema);
export default KycRecord;
