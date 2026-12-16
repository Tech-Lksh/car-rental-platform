import mongoose from "mongoose";

const platformConfigSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    currencyCode: { type: String, default: "INR" },
    currencySymbol: { type: String, default: "₹" },
    taxLabel: { type: String, default: "GST" },
    taxPercent: { type: Number, default: 0, min: 0, max: 100 },
    platformFee: { type: Number, default: 0, min: 0 },
    vendorCommissionPercent: { type: Number, default: 15, min: 0, max: 100 },
    categoryCommissionRates: [
      {
        category: { type: String, required: true, trim: true },
        commissionPercent: { type: Number, required: true, min: 0, max: 100 },
      },
    ],
    vendorCommissionOverrides: [
      {
        vendorId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Vendor",
          required: true,
        },
        vendorName: { type: String, default: "", trim: true },
        commissionPercent: { type: Number, required: true, min: 0, max: 100 },
        note: { type: String, default: "", trim: true },
      },
    ],
    commissionHistory: [
      {
        vendorCommissionPercent: { type: Number, required: true },
        platformFee: { type: Number, default: 0 },
        taxPercent: { type: Number, default: 0 },
        note: { type: String, default: "" },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        updatedByName: { type: String, default: "" },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
    minimumPayoutAmount: { type: Number, default: 500, min: 0 },
    payoutSettlementDays: { type: Number, default: 2, min: 1 },
    payoutMethods: [{ type: String, trim: true }],
    differentDropoffFee: { type: Number, default: 0, min: 0 },
    addOns: [
      {
        code: { type: String, required: true, trim: true },
        name: { type: String, required: true, trim: true },
        description: { type: String, default: "" },
        pricePerDay: { type: Number, default: 0, min: 0 },
        flatPrice: { type: Number, default: 0, min: 0 },
      },
    ],
    cancellationPolicy: {
      freeCancellationHours: { type: Number, default: 24 },
      partialRefundPercent: { type: Number, default: 50 },
      summary: { type: String, default: "" },
    },
    rentalModes: [
      {
        id: { type: String, required: true },
        label: { type: String, required: true },
        hint: { type: String, default: "" },
      },
    ],
    genders: [{ type: String, trim: true }],
    kycIdentityTypes: [{ type: String, trim: true }],
    kycIssuingStates: [{ type: String, trim: true }],
    vendorRegistrationTypes: [
      {
        id: { type: String, required: true, trim: true },
        label: { type: String, required: true, trim: true },
        description: { type: String, default: "" },
        requiredDocs: [{ type: String, trim: true }],
      },
    ],
    vendorCompanyTypes: [{ type: String, trim: true }],
    vendorIdentityDocTypes: [{ type: String, trim: true }],
    vendorBusinessDocTypes: [{ type: String, trim: true }],
    vehicleFuelTypes: [{ type: String, trim: true }],
    vehicleTransmissions: [{ type: String, trim: true }],
    vehicleInsuranceTypes: [{ type: String, trim: true }],
    vehiclePermitTypes: [{ type: String, trim: true }],
    driverLanguages: [{ type: String, trim: true }],
    fuelLevelOptions: [{ type: String, trim: true }],
    maintenanceTypes: [{ type: String, trim: true }],
    maintenancePriorities: [{ type: String, trim: true }],
    rentalModeHighlights: [
      {
        title: { type: String, required: true },
        description: { type: String, required: true },
        iconKey: { type: String, default: "car" },
      },
    ],
    supportInfo: {
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
      hours: { type: String, default: "" },
      address: { type: String, default: "" },
      ticketCategories: [{ type: String, trim: true }],
      faqs: [
        {
          question: { type: String, required: true },
          answer: { type: String, required: true },
        },
      ],
      vendorEmail: { type: String, default: "" },
      vendorPhone: { type: String, default: "" },
      vendorHours: { type: String, default: "" },
      vendorTicketCategories: [{ type: String, trim: true }],
      vendorFaqs: [
        {
          question: { type: String, required: true },
          answer: { type: String, required: true },
        },
      ],
    },
  },
  { timestamps: true }
);

const PlatformConfig = mongoose.model("PlatformConfig", platformConfigSchema);
export default PlatformConfig;
