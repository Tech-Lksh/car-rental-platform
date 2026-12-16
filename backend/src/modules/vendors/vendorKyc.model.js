import mongoose from "mongoose";
import { blindIndex, decryptField, encryptField } from "../../utils/crypto.js";

const ENCRYPTED_VENDOR_KYC_FIELDS = [
  "identityDocType",
  "identityDocNumber",
  "identityFrontImage",
  "identityBackImage",
  "panNumber",
  "panCardImage",
  "selfieOrLivePhoto",
  "businessDocType",
  "businessDocNumber",
  "businessDocImage",
  "gstNumber",
  "gstCertificateImage",
  "addressProofType",
  "addressProofImage",
];

const vendorKycSchema = new mongoose.Schema(
  {
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    registrationType: {
      type: String,
      enum: ["individual", "company"],
      required: true,
      index: true,
    },
    identityDocType: { type: String, required: true },
    identityDocNumber: { type: String, required: true },
    identityDocNumberHash: { type: String, required: true, index: true },
    identityFrontImage: { type: String, required: true },
    identityBackImage: { type: String, default: "" },
    panNumber: { type: String, required: true },
    panNumberHash: { type: String, required: true, index: true },
    panCardImage: { type: String, required: true },
    selfieOrLivePhoto: { type: String, default: "" },
    identityStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    identityRemarks: { type: String, default: "" },

    businessDocType: { type: String, default: "" },
    businessDocNumber: { type: String, default: "" },
    businessDocImage: { type: String, default: "" },
    gstNumber: { type: String, default: "" },
    gstCertificateImage: { type: String, default: "" },
    addressProofType: { type: String, default: "" },
    addressProofImage: { type: String, default: "" },
    businessDocStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "not_applicable"],
      default: "pending",
      index: true,
    },
    businessRemarks: { type: String, default: "" },

    overallStatus: {
      type: String,
      enum: ["pending", "under_review", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    rejectionReason: { type: String, default: "" },
    submittedAt: { type: Date, default: Date.now },
    reviewedAt: { type: Date },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

vendorKycSchema.pre("validate", function computeVendorKycHashes() {
  if (
    this.identityDocNumber &&
    !String(this.identityDocNumber).startsWith("v1:")
  ) {
    const typePrefix =
      this.identityDocType && !String(this.identityDocType).startsWith("v1:")
        ? this.identityDocType
        : "ID";
    this.identityDocNumberHash = blindIndex(
      `${typePrefix}:${this.identityDocNumber}`
    );
  }
  if (this.panNumber && !String(this.panNumber).startsWith("v1:")) {
    this.panNumberHash = blindIndex(this.panNumber);
  }
});

vendorKycSchema.pre("save", function encryptVendorKycFields() {
  for (const field of ENCRYPTED_VENDOR_KYC_FIELDS) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }
});

vendorKycSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    vendorId: this.vendorId.toString(),
    userId: this.userId.toString(),
    registrationType: this.registrationType,
    identityDocType: decryptField(this.identityDocType),
    identityDocNumber: decryptField(this.identityDocNumber),
    identityFrontImage: decryptField(this.identityFrontImage),
    identityBackImage: decryptField(this.identityBackImage),
    panNumber: decryptField(this.panNumber),
    panCardImage: decryptField(this.panCardImage),
    selfieOrLivePhoto: decryptField(this.selfieOrLivePhoto),
    identityStatus: this.identityStatus,
    identityRemarks: this.identityRemarks || "",
    businessDocType: decryptField(this.businessDocType),
    businessDocNumber: decryptField(this.businessDocNumber),
    businessDocImage: decryptField(this.businessDocImage),
    gstNumber: decryptField(this.gstNumber),
    gstCertificateImage: decryptField(this.gstCertificateImage),
    addressProofType: decryptField(this.addressProofType),
    addressProofImage: decryptField(this.addressProofImage),
    businessDocStatus: this.businessDocStatus,
    businessRemarks: this.businessRemarks || "",
    overallStatus: this.overallStatus,
    rejectionReason: this.rejectionReason || "",
    submittedAt: this.submittedAt,
    reviewedAt: this.reviewedAt || null,
    updatedAt: this.updatedAt,
  };
};

const VendorKyc = mongoose.model("VendorKyc", vendorKycSchema);
export default VendorKyc;
