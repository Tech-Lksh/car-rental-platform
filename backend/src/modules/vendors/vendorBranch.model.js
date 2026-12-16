import mongoose from "mongoose";
import { decryptField, encryptField } from "../../utils/crypto.js";

const ENCRYPTED_BRANCH_FIELDS = [
  "address",
  "pincode",
  "landmark",
  "contactPerson",
  "contactPhone",
  "contactEmail",
];

const vendorBranchSchema = new mongoose.Schema(
  {
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    branchName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    branchCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 24,
    },
    cityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "City",
      index: true,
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
    address: { type: String, required: true },
    pincode: { type: String, required: true },
    landmark: { type: String, default: "" },
    contactPerson: { type: String, required: true },
    contactPhone: { type: String, required: true },
    contactEmail: { type: String, default: "" },
    operatingHours: {
      openTime: { type: String, default: "06:00" },
      closeTime: { type: String, default: "23:00" },
      is24Hours: { type: Boolean, default: false },
    },
    pickupPoints: [{ type: String, trim: true }],
    supportsSelfDrive: { type: Boolean, default: true },
    supportsWithDriver: { type: Boolean, default: true },
    isPrimary: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

vendorBranchSchema.index({ vendorId: 1, branchCode: 1 }, { unique: true });

vendorBranchSchema.pre("save", function encryptBranchFields() {
  for (const field of ENCRYPTED_BRANCH_FIELDS) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }
});

vendorBranchSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    vendorId: this.vendorId.toString(),
    userId: this.userId.toString(),
    branchName: this.branchName,
    branchCode: this.branchCode,
    cityId: this.cityId ? this.cityId.toString() : null,
    city: this.city,
    state: this.state,
    address: decryptField(this.address),
    pincode: decryptField(this.pincode),
    landmark: decryptField(this.landmark),
    contactPerson: decryptField(this.contactPerson),
    contactPhone: decryptField(this.contactPhone),
    contactEmail: decryptField(this.contactEmail),
    operatingHours: {
      openTime: this.operatingHours?.openTime || "06:00",
      closeTime: this.operatingHours?.closeTime || "23:00",
      is24Hours: Boolean(this.operatingHours?.is24Hours),
    },
    pickupPoints: this.pickupPoints || [],
    supportsSelfDrive: Boolean(this.supportsSelfDrive),
    supportsWithDriver: Boolean(this.supportsWithDriver),
    isPrimary: Boolean(this.isPrimary),
    isActive: Boolean(this.isActive),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const VendorBranch = mongoose.model("VendorBranch", vendorBranchSchema);
export default VendorBranch;
