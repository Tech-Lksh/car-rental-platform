import mongoose from "mongoose";
import { decryptField, encryptField } from "../../utils/crypto.js";

const ENCRYPTED_BOOKING_FIELDS = [
  "pickupLocation",
  "returnLocation",
  "tripNotes",
];

const bookingSchema = new mongoose.Schema(
  {
    bookingCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true,
    },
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
    vehicleSnapshot: {
      brand: { type: String, required: true },
      name: { type: String, required: true },
      year: { type: Number, required: true },
      category: { type: String, required: true },
      city: { type: String, required: true },
      vendorName: { type: String, required: true },
      image: { type: String, default: "" },
    },
    rentalMode: {
      type: String,
      enum: ["self_drive", "with_driver"],
      required: true,
    },
    pickupDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    pickupTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    returnDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    returnTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    pickupLocation: { type: String, required: true },
    returnLocation: { type: String, required: true },
    tripNotes: { type: String, default: "" },
    billableDays: { type: Number, required: true, min: 1 },
    pricing: {
      dailyRate: { type: Number, required: true },
      weekendDays: { type: Number, default: 0 },
      baseAmount: { type: Number, required: true },
      driverAllowance: { type: Number, default: 0 },
      rentalAmount: { type: Number, required: true },
      extraCharges: {
        differentDropoffFee: { type: Number, default: 0 },
        platformFee: { type: Number, default: 0 },
        addOnsTotal: { type: Number, default: 0 },
        selectedAddOns: [
          {
            code: { type: String },
            name: { type: String },
            amount: { type: Number },
          },
        ],
        totalExtraCharges: { type: Number, default: 0 },
      },
      discountAmount: { type: Number, default: 0 },
      couponCode: { type: String, default: "" },
      taxableAmount: { type: Number, default: 0 },
      taxLabel: { type: String, default: "GST" },
      taxPercent: { type: Number, default: 0 },
      taxAmount: { type: Number, default: 0 },
      securityDeposit: { type: Number, required: true },
      rentalSubtotal: { type: Number, required: true },
      totalPayable: { type: Number, required: true },
    },
    extraChargesPolicySnapshot: {
      extraKmCharge: { type: Number, default: 0 },
      lateReturnPenaltyPerHour: { type: Number, default: 0 },
      fuelPolicy: { type: String, default: "" },
      securityDepositPolicy: { type: String, default: "" },
    },
    cancellationPolicySnapshot: {
      freeCancellationHours: { type: Number, default: 24 },
      partialRefundPercent: { type: Number, default: 50 },
      summary: { type: String, default: "" },
    },
    status: {
      type: String,
      enum: [
        "pending_payment",
        "confirmed",
        "ongoing",
        "completed",
        "cancelled",
      ],
      default: "pending_payment",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "refunded", "partial_refund"],
      default: "pending",
    },
    driverAssignmentStatus: {
      type: String,
      enum: ["not_applicable", "pending_vendor_assignment", "assigned"],
      default: "not_applicable",
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
    },
    driverDetails: {
      name: { type: String, default: "" },
      phone: { type: String, default: "" },
      licenseNumber: { type: String, default: "" },
      photo: { type: String, default: "" },
      experienceYears: { type: Number, default: 0 },
      verificationStatus: { type: String, default: "" },
      verifiedAt: { type: Date },
      assignedAt: { type: Date },
    },
    tripTimeline: {
      handoverAt: { type: Date },
      returnedAt: { type: Date },
      depositRefundedAmount: { type: Number, default: 0 },
      extraChargesDeducted: { type: Number, default: 0 },
    },
    coordination: {
      pickupStage: {
        type: String,
        enum: [
          "pending_coordination",
          "coordinator_assigned",
          "ready_for_pickup",
          "handed_over",
          "return_scheduled",
          "returned",
        ],
        default: "pending_coordination",
      },
      pickupCoordinatorName: { type: String, default: "" },
      pickupCoordinatorPhone: { type: String, default: "" },
      pickupInstructions: { type: String, default: "" },
      handoverOtp: { type: String, default: "" },
      odometerStartKm: { type: Number, default: 0 },
      fuelLevelStart: { type: String, default: "" },
      pickupInspectionNotes: { type: String, default: "" },
      returnCoordinatorName: { type: String, default: "" },
      returnCoordinatorPhone: { type: String, default: "" },
      returnInstructions: { type: String, default: "" },
      odometerEndKm: { type: Number, default: 0 },
      fuelLevelEnd: { type: String, default: "" },
      returnInspectionNotes: { type: String, default: "" },
      damageReported: { type: Boolean, default: false },
      lateHours: { type: Number, default: 0 },
      updatedAt: { type: Date },
    },
    vendorDecision: {
      status: {
        type: String,
        enum: ["pending", "accepted", "rejected"],
        default: "pending",
      },
      decidedAt: { type: Date },
      decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      rejectionReason: { type: String, default: "" },
    },
    cancellationReason: { type: String, default: "" },
    refundAmount: { type: Number, default: 0 },
    cancelledAt: { type: Date },
  },
  { timestamps: true }
);

bookingSchema.pre("save", function encryptBookingFields() {
  for (const field of ENCRYPTED_BOOKING_FIELDS) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }
  if (this.driverDetails) {
    if (this.driverDetails.name) {
      this.driverDetails.name = encryptField(this.driverDetails.name);
    }
    if (this.driverDetails.phone) {
      this.driverDetails.phone = encryptField(this.driverDetails.phone);
    }
    if (this.driverDetails.licenseNumber) {
      this.driverDetails.licenseNumber = encryptField(
        this.driverDetails.licenseNumber
      );
    }
    if (this.driverDetails.photo) {
      this.driverDetails.photo = encryptField(this.driverDetails.photo);
    }
  }
  if (this.coordination) {
    const coordEncrypted = [
      "pickupCoordinatorName",
      "pickupCoordinatorPhone",
      "pickupInstructions",
      "handoverOtp",
      "pickupInspectionNotes",
      "returnCoordinatorName",
      "returnCoordinatorPhone",
      "returnInstructions",
      "returnInspectionNotes",
    ];
    for (const field of coordEncrypted) {
      if (this.coordination[field]) {
        this.coordination[field] = encryptField(this.coordination[field]);
      }
    }
  }
});

function resolveLifecycleBucket(status) {
  if (status === "ongoing") return "ongoing";
  if (status === "completed") return "completed";
  if (status === "cancelled") return "cancelled";
  return "upcoming";
}

bookingSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    bookingCode: this.bookingCode,
    userId: this.userId.toString(),
    vehicleId: this.vehicleId.toString(),
    vehicleSnapshot: this.vehicleSnapshot,
    rentalMode: this.rentalMode,
    pickupDate: this.pickupDate,
    pickupTime: this.pickupTime,
    returnDate: this.returnDate,
    returnTime: this.returnTime,
    pickupLocation: decryptField(this.pickupLocation),
    returnLocation: decryptField(this.returnLocation),
    tripNotes: decryptField(this.tripNotes),
    billableDays: this.billableDays,
    pricing: this.pricing,
    extraChargesPolicySnapshot: this.extraChargesPolicySnapshot,
    cancellationPolicySnapshot: this.cancellationPolicySnapshot,
    status: this.status,
    lifecycleBucket: resolveLifecycleBucket(this.status),
    paymentStatus: this.paymentStatus,
    driverAssignmentStatus: this.driverAssignmentStatus,
    driverId: this.driverId ? this.driverId.toString() : null,
    driverDetails: this.driverDetails
      ? {
          name: decryptField(this.driverDetails.name),
          phone: decryptField(this.driverDetails.phone),
          licenseNumber: decryptField(this.driverDetails.licenseNumber),
          photo: decryptField(this.driverDetails.photo),
          experienceYears: this.driverDetails.experienceYears || 0,
          verificationStatus: this.driverDetails.verificationStatus || "",
          verifiedAt: this.driverDetails.verifiedAt || null,
          assignedAt: this.driverDetails.assignedAt || null,
        }
      : null,
    tripTimeline: this.tripTimeline || null,
    coordination: this.coordination
      ? {
          pickupStage:
            this.coordination.pickupStage || "pending_coordination",
          pickupCoordinatorName: decryptField(
            this.coordination.pickupCoordinatorName
          ),
          pickupCoordinatorPhone: decryptField(
            this.coordination.pickupCoordinatorPhone
          ),
          pickupInstructions: decryptField(this.coordination.pickupInstructions),
          handoverOtp: decryptField(this.coordination.handoverOtp),
          odometerStartKm: this.coordination.odometerStartKm || 0,
          fuelLevelStart: this.coordination.fuelLevelStart || "",
          pickupInspectionNotes: decryptField(
            this.coordination.pickupInspectionNotes
          ),
          returnCoordinatorName: decryptField(
            this.coordination.returnCoordinatorName
          ),
          returnCoordinatorPhone: decryptField(
            this.coordination.returnCoordinatorPhone
          ),
          returnInstructions: decryptField(this.coordination.returnInstructions),
          odometerEndKm: this.coordination.odometerEndKm || 0,
          fuelLevelEnd: this.coordination.fuelLevelEnd || "",
          returnInspectionNotes: decryptField(
            this.coordination.returnInspectionNotes
          ),
          damageReported: Boolean(this.coordination.damageReported),
          lateHours: this.coordination.lateHours || 0,
          updatedAt: this.coordination.updatedAt || null,
        }
      : {
          pickupStage: "pending_coordination",
          pickupCoordinatorName: "",
          pickupCoordinatorPhone: "",
          pickupInstructions: "",
          handoverOtp: "",
          odometerStartKm: 0,
          fuelLevelStart: "",
          pickupInspectionNotes: "",
          returnCoordinatorName: "",
          returnCoordinatorPhone: "",
          returnInstructions: "",
          odometerEndKm: 0,
          fuelLevelEnd: "",
          returnInspectionNotes: "",
          damageReported: false,
          lateHours: 0,
          updatedAt: null,
        },
    vendorDecision: {
      status: this.vendorDecision?.status || "pending",
      decidedAt: this.vendorDecision?.decidedAt || null,
      rejectionReason: this.vendorDecision?.rejectionReason || "",
    },
    cancellationReason: this.cancellationReason || "",
    refundAmount: this.refundAmount || 0,
    cancelledAt: this.cancelledAt || null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Booking = mongoose.model("Booking", bookingSchema);
export default Booking;
