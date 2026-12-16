import mongoose from "mongoose";
import { blindIndex, decryptField, encryptField } from "../../utils/crypto.js";

const ENCRYPTED_DRIVER_FIELDS = [
  "fullName",
  "phone",
  "licenseNumber",
  "licenseExpiryDate",
  "issuingState",
  "address",
  "photo",
  "licenseFrontImage",
  "licenseBackImage",
  "aadhaarOrIdImage",
];

const driverSchema = new mongoose.Schema(
  {
    vendorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    vendorName: { type: String, default: "", trim: true },
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    phoneHash: { type: String, required: true, index: true },
    licenseNumber: { type: String, required: true },
    licenseNumberHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    licenseExpiryDate: { type: String, required: true },
    issuingState: { type: String, required: true },
    address: { type: String, default: "" },
    experienceYears: { type: Number, default: 1, min: 0, max: 60 },
    languages: [{ type: String, trim: true }],
    photo: { type: String, default: "" },
    licenseFrontImage: { type: String, required: true },
    licenseBackImage: { type: String, default: "" },
    aadhaarOrIdImage: { type: String, required: true },
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    rejectionReason: { type: String, default: "" },
    verifiedAt: { type: Date },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    isAvailable: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

driverSchema.pre("validate", function computeDriverHashes() {
  if (this.phone && !String(this.phone).startsWith("v1:")) {
    this.phoneHash = blindIndex(this.phone);
  }
  if (this.licenseNumber && !String(this.licenseNumber).startsWith("v1:")) {
    const normalized = String(this.licenseNumber)
      .trim()
      .toUpperCase()
      .replace(/\s+/g, "");
    this.licenseNumberHash = blindIndex(normalized);
  }
});

driverSchema.pre("save", function encryptDriverFields() {
  for (const field of ENCRYPTED_DRIVER_FIELDS) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }
});

driverSchema.methods.toSafeObject = function toSafeObject() {
  const licenseExpiryDate = decryptField(this.licenseExpiryDate);
  const todayIso = new Date().toISOString().split("T")[0];
  const licenseValid = Boolean(licenseExpiryDate && licenseExpiryDate > todayIso);

  return {
    id: this._id.toString(),
    vendorUserId: this.vendorUserId.toString(),
    vendorName: this.vendorName || "",
    fullName: decryptField(this.fullName),
    phone: decryptField(this.phone),
    licenseNumber: decryptField(this.licenseNumber),
    licenseExpiryDate,
    licenseValid,
    issuingState: decryptField(this.issuingState),
    address: decryptField(this.address),
    experienceYears: this.experienceYears,
    languages: this.languages || [],
    photo: decryptField(this.photo),
    licenseFrontImage: decryptField(this.licenseFrontImage),
    licenseBackImage: decryptField(this.licenseBackImage),
    aadhaarOrIdImage: decryptField(this.aadhaarOrIdImage),
    verificationStatus: this.verificationStatus,
    rejectionReason: this.rejectionReason || "",
    verifiedAt: this.verifiedAt || null,
    isAvailable: this.isAvailable,
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

const Driver = mongoose.model("Driver", driverSchema);
export default Driver;
