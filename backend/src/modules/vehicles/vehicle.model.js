import mongoose from "mongoose";

const vehicleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    brand: { type: String, required: true, trim: true },
    year: { type: Number, required: true },
    category: { type: String, required: true, trim: true, index: true },
    fuel: { type: String, required: true, trim: true },
    transmission: { type: String, required: true, trim: true },
    seats: { type: Number, required: true, min: 2, max: 12 },
    ac: { type: Boolean, default: true },
    city: { type: String, required: true, trim: true, index: true },
    pickupPoints: [{ type: String, trim: true }],
    rentalModes: [
      {
        type: String,
        enum: ["self_drive", "with_driver"],
      },
    ],
    dailyPrice: { type: Number, required: true, min: 0 },
    weekendDailyPrice: { type: Number, min: 0 },
    weeklyDailyPrice: { type: Number, min: 0 },
    differentDropoffFee: { type: Number, min: 0 },
    withDriverDailyAddon: { type: Number, default: 0, min: 0 },
    securityDeposit: { type: Number, required: true, min: 0 },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewsCount: { type: Number, default: 0, min: 0 },
    vendorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "VendorBranch",
      index: true,
    },
    vendorName: { type: String, required: true, trim: true },
    registrationNumber: { type: String, default: "", trim: true, uppercase: true },
    verified: { type: Boolean, default: false },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    documentsStatus: {
      type: String,
      enum: ["not_submitted", "pending", "under_review", "approved", "rejected"],
      default: "not_submitted",
      index: true,
    },
    rejectionReason: { type: String, default: "" },
    isActive: { type: Boolean, default: true, index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    featuredTag: { type: String, default: "" },
    accentColor: { type: String, default: "#2563eb" },
    images: [{ type: String }],
    specifications: {
      engine: { type: String, default: "" },
      mileage: { type: String, default: "" },
      bootSpace: { type: String, default: "" },
      fuelTankCapacity: { type: String, default: "" },
      airbags: { type: Number, default: 2 },
      abs: { type: Boolean, default: true },
    },
    features: [{ type: String, trim: true }],
    policies: {
      fuelPolicy: { type: String, default: "" },
      extraKmCharge: { type: Number, default: 0, min: 0 },
      lateReturnPenaltyPerHour: { type: Number, default: 0, min: 0 },
      minDriverAge: { type: Number, default: 21, min: 18 },
      cancellationPolicySummary: { type: String, default: "" },
      securityDepositPolicy: { type: String, default: "" },
      smokingAllowed: { type: Boolean, default: false },
      petsAllowed: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

const Vehicle = mongoose.model("Vehicle", vehicleSchema);
export default Vehicle;
