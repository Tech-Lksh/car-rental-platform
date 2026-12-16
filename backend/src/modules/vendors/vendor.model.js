import mongoose from "mongoose";
import { blindIndex, decryptField, encryptField } from "../../utils/crypto.js";

const ENCRYPTED_VENDOR_FIELDS = [
  "legalName",
  "contactPersonName",
  "businessEmail",
  "businessPhone",
  "alternatePhone",
  "address",
  "pincode",
  "panNumber",
  "gstNumber",
  "companyRegistrationNumber",
  "aadhaarOrIdNumber",
  "panCardImage",
  "identityOrBusinessDocImage",
  "gstCertificateImage",
  "bankAccountHolderName",
  "bankAccountNumber",
  "bankIfscCode",
  "bankName",
];

const vendorSchema = new mongoose.Schema(
  {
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
    businessName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    legalName: {
      type: String,
      required: true,
    },
    contactPersonName: {
      type: String,
      required: true,
    },
    businessEmail: {
      type: String,
      required: true,
    },
    businessEmailHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    businessPhone: {
      type: String,
      required: true,
    },
    businessPhoneHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    alternatePhone: {
      type: String,
      default: "",
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    address: {
      type: String,
      required: true,
    },
    pincode: {
      type: String,
      required: true,
    },
    panNumber: {
      type: String,
      required: true,
    },
    panNumberHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    gstNumber: {
      type: String,
      default: "",
    },
    gstNumberHash: {
      type: String,
      default: "",
      index: true,
    },
    companyType: {
      type: String,
      default: "",
      trim: true,
    },
    companyRegistrationNumber: {
      type: String,
      default: "",
    },
    aadhaarOrIdNumber: {
      type: String,
      default: "",
    },
    panCardImage: {
      type: String,
      required: true,
    },
    identityOrBusinessDocImage: {
      type: String,
      required: true,
    },
    gstCertificateImage: {
      type: String,
      default: "",
    },
    fleetSizeEstimate: {
      type: Number,
      default: 1,
      min: 1,
    },
    bankAccountHolderName: {
      type: String,
      default: "",
    },
    bankAccountNumber: {
      type: String,
      default: "",
    },
    bankIfscCode: {
      type: String,
      default: "",
    },
    bankName: {
      type: String,
      default: "",
    },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "suspended"],
      default: "pending",
      index: true,
    },
    rejectionReason: {
      type: String,
      default: "",
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    reviewedAt: {
      type: Date,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

vendorSchema.pre("validate", function computeVendorBlindIndexes() {
  if (this.businessEmail && !String(this.businessEmail).startsWith("v1:")) {
    this.businessEmailHash = blindIndex(this.businessEmail);
  }
  if (this.businessPhone && !String(this.businessPhone).startsWith("v1:")) {
    this.businessPhoneHash = blindIndex(this.businessPhone);
  }
  if (this.panNumber && !String(this.panNumber).startsWith("v1:")) {
    this.panNumberHash = blindIndex(this.panNumber);
  }
  if (this.gstNumber && !String(this.gstNumber).startsWith("v1:")) {
    this.gstNumberHash = blindIndex(this.gstNumber);
  }
});

vendorSchema.pre("save", function encryptVendorSensitiveFields() {
  for (const field of ENCRYPTED_VENDOR_FIELDS) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }
});

vendorSchema.methods.toSafeObject = function toSafeObject() {
  const bankAcct = decryptField(this.bankAccountNumber);
  const aadhaar = decryptField(this.aadhaarOrIdNumber);

  return {
    id: this._id.toString(),
    userId: this.userId ? this.userId.toString() : null,
    registrationType: this.registrationType,
    businessName: this.businessName,
    legalName: decryptField(this.legalName),
    contactPersonName: decryptField(this.contactPersonName),
    businessEmail: decryptField(this.businessEmail),
    businessPhone: decryptField(this.businessPhone),
    alternatePhone: decryptField(this.alternatePhone),
    city: this.city,
    state: this.state,
    address: decryptField(this.address),
    pincode: decryptField(this.pincode),
    panNumber: decryptField(this.panNumber),
    gstNumber: decryptField(this.gstNumber),
    companyType: this.companyType || "",
    companyRegistrationNumber: decryptField(this.companyRegistrationNumber),
    aadhaarOrIdNumber: aadhaar
      ? `${"*".repeat(Math.max(0, aadhaar.length - 4))}${aadhaar.slice(-4)}`
      : "",
    hasPanCardImage: Boolean(this.panCardImage),
    hasIdentityOrBusinessDocImage: Boolean(this.identityOrBusinessDocImage),
    hasGstCertificateImage: Boolean(this.gstCertificateImage),
    panCardImage: decryptField(this.panCardImage),
    identityOrBusinessDocImage: decryptField(this.identityOrBusinessDocImage),
    gstCertificateImage: decryptField(this.gstCertificateImage),
    fleetSizeEstimate: this.fleetSizeEstimate ?? 1,
    bankAccountHolderName: decryptField(this.bankAccountHolderName),
    bankAccountNumberMasked: bankAcct
      ? `${"*".repeat(Math.max(0, bankAcct.length - 4))}${bankAcct.slice(-4)}`
      : "",
    bankIfscCode: decryptField(this.bankIfscCode),
    bankName: decryptField(this.bankName),
    approvalStatus: this.approvalStatus,
    rejectionReason: this.rejectionReason || "",
    submittedAt: this.submittedAt,
    reviewedAt: this.reviewedAt || null,
    isActive: Boolean(this.isActive),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Vendor = mongoose.model("Vendor", vendorSchema);
export default Vendor;
