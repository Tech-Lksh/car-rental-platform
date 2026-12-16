import mongoose from "mongoose";
import { blindIndex, decryptField, encryptField } from "../../utils/crypto.js";

const ENCRYPTED_VEHICLE_DOC_FIELDS = [
  "rcNumber",
  "rcOwnerName",
  "rcIssueDate",
  "rcExpiryDate",
  "rcFrontImage",
  "rcBackImage",
  "insuranceProvider",
  "insurancePolicyNumber",
  "insuranceType",
  "insuranceStartDate",
  "insuranceExpiryDate",
  "insuranceDocImage",
  "permitType",
  "permitNumber",
  "permitExpiryDate",
  "permitDocImage",
  "pucNumber",
  "pucExpiryDate",
  "pucDocImage",
];

const vehicleDocumentSchema = new mongoose.Schema(
  {
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      unique: true,
      index: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },
    vendorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    rcNumber: { type: String, required: true },
    rcNumberHash: { type: String, required: true, index: true },
    rcOwnerName: { type: String, required: true },
    rcIssueDate: { type: String, required: true },
    rcExpiryDate: { type: String, required: true },
    rcFrontImage: { type: String, required: true },
    rcBackImage: { type: String, default: "" },
    rcStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    rcRemarks: { type: String, default: "" },

    insuranceProvider: { type: String, required: true },
    insurancePolicyNumber: { type: String, required: true },
    insurancePolicyHash: { type: String, required: true, index: true },
    insuranceType: { type: String, required: true },
    insuranceStartDate: { type: String, required: true },
    insuranceExpiryDate: { type: String, required: true },
    insuranceDocImage: { type: String, required: true },
    insuranceStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    insuranceRemarks: { type: String, default: "" },

    permitType: { type: String, default: "" },
    permitNumber: { type: String, default: "" },
    permitExpiryDate: { type: String, default: "" },
    permitDocImage: { type: String, default: "" },
    pucNumber: { type: String, default: "" },
    pucExpiryDate: { type: String, default: "" },
    pucDocImage: { type: String, default: "" },
    permitStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "not_applicable"],
      default: "pending",
    },
    permitRemarks: { type: String, default: "" },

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

vehicleDocumentSchema.pre("validate", function computeVehicleDocHashes() {
  if (this.rcNumber && !String(this.rcNumber).startsWith("v1:")) {
    const normalizedRc = String(this.rcNumber).trim().toUpperCase().replace(/\s+/g, "");
    this.rcNumberHash = blindIndex(normalizedRc);
  }
  if (
    this.insurancePolicyNumber &&
    !String(this.insurancePolicyNumber).startsWith("v1:")
  ) {
    this.insurancePolicyHash = blindIndex(
      String(this.insurancePolicyNumber).trim().toUpperCase()
    );
  }
});

vehicleDocumentSchema.pre("save", function encryptVehicleDocFields() {
  for (const field of ENCRYPTED_VEHICLE_DOC_FIELDS) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }
});

vehicleDocumentSchema.methods.toSafeObject = function toSafeObject() {
  const todayIso = new Date().toISOString().split("T")[0];
  const rcExpiryDate = decryptField(this.rcExpiryDate);
  const insuranceExpiryDate = decryptField(this.insuranceExpiryDate);
  const permitExpiryDate = decryptField(this.permitExpiryDate);
  const pucExpiryDate = decryptField(this.pucExpiryDate);

  const rcExpired = Boolean(rcExpiryDate && rcExpiryDate < todayIso);
  const insuranceExpired = Boolean(
    insuranceExpiryDate && insuranceExpiryDate < todayIso
  );
  const permitExpired = Boolean(
    permitExpiryDate && permitExpiryDate < todayIso
  );
  const pucExpired = Boolean(pucExpiryDate && pucExpiryDate < todayIso);

  return {
    id: this._id.toString(),
    vehicleId: this.vehicleId.toString(),
    vendorId: this.vendorId.toString(),
    vendorUserId: this.vendorUserId.toString(),
    rcNumber: decryptField(this.rcNumber),
    rcOwnerName: decryptField(this.rcOwnerName),
    rcIssueDate: decryptField(this.rcIssueDate),
    rcExpiryDate,
    rcFrontImage: decryptField(this.rcFrontImage),
    rcBackImage: decryptField(this.rcBackImage),
    rcStatus: this.rcStatus,
    rcRemarks: this.rcRemarks || "",
    rcExpired,

    insuranceProvider: decryptField(this.insuranceProvider),
    insurancePolicyNumber: decryptField(this.insurancePolicyNumber),
    insuranceType: decryptField(this.insuranceType),
    insuranceStartDate: decryptField(this.insuranceStartDate),
    insuranceExpiryDate,
    insuranceDocImage: decryptField(this.insuranceDocImage),
    insuranceStatus: this.insuranceStatus,
    insuranceRemarks: this.insuranceRemarks || "",
    insuranceExpired,

    permitType: decryptField(this.permitType),
    permitNumber: decryptField(this.permitNumber),
    permitExpiryDate,
    permitDocImage: decryptField(this.permitDocImage),
    pucNumber: decryptField(this.pucNumber),
    pucExpiryDate,
    pucDocImage: decryptField(this.pucDocImage),
    permitStatus: this.permitStatus,
    permitRemarks: this.permitRemarks || "",
    permitExpired,
    pucExpired,

    overallStatus: this.overallStatus,
    complianceReady:
      this.overallStatus === "approved" &&
      !rcExpired &&
      !insuranceExpired &&
      !permitExpired,
    rejectionReason: this.rejectionReason || "",
    submittedAt: this.submittedAt,
    reviewedAt: this.reviewedAt || null,
    updatedAt: this.updatedAt,
  };
};

const VehicleDocument = mongoose.model("VehicleDocument", vehicleDocumentSchema);
export default VehicleDocument;
