import mongoose from "mongoose";
import "../config/env.js";
import connectDB from "../config/database.js";
import Category from "../modules/catalog/category.model.js";
import PlatformConfig from "../modules/catalog/platformConfig.model.js";

const PLATFORM_CONFIG_SEED = {
  key: "customer_site",
  currencyCode: "INR",
  currencySymbol: "₹",
  taxLabel: "GST",
  taxPercent: 18,
  platformFee: 99,
  vendorCommissionPercent: 15,
  minimumPayoutAmount: 500,
  payoutSettlementDays: 2,
  payoutMethods: ["IMPS", "NEFT", "RTGS"],
  differentDropoffFee: 350,
  addOns: [
    {
      code: "zero_dep",
      name: "Zero Depreciation Cover",
      description: "Covers minor body scratches and bumper damage up to ₹15,000.",
      pricePerDay: 249,
      flatPrice: 0,
    },
    {
      code: "child_seat",
      name: "ISOFIX Child Safety Seat",
      description: "Certified forward/rear-facing infant & toddler seat.",
      pricePerDay: 149,
      flatPrice: 0,
    },
    {
      code: "unlimited_km",
      name: "Unlimited Kilometres Pack",
      description: "Drive without daily kilometre cap on intercity & outstation trips.",
      pricePerDay: 399,
      flatPrice: 0,
    },
  ],
  cancellationPolicy: {
    freeCancellationHours: 24,
    partialRefundPercent: 50,
    summary:
      "100% refund if cancelled 24+ hours before pickup. 50% refund within 24 hours of pickup.",
  },
  rentalModes: [
    {
      id: "self_drive",
      label: "Self Drive",
      hint: "Valid Driving Licence KYC approval is compulsory for Self Drive bookings.",
    },
    {
      id: "with_driver",
      label: "With Driver",
      hint: "Includes a vendor-provided, admin-verified chauffeur with verified DL details.",
    },
  ],
  genders: ["Male", "Female", "Other", "Prefer not to say"],
  kycIdentityTypes: ["Aadhaar", "Passport", "Voter ID", "PAN Card"],
  kycIssuingStates: [
    "Andhra Pradesh",
    "Assam",
    "Bihar",
    "Chandigarh",
    "Chhattisgarh",
    "Delhi",
    "Goa",
    "Gujarat",
    "Haryana",
    "Himachal Pradesh",
    "Jharkhand",
    "Karnataka",
    "Kerala",
    "Madhya Pradesh",
    "Maharashtra",
    "Odisha",
    "Punjab",
    "Rajasthan",
    "Tamil Nadu",
    "Telangana",
    "Uttar Pradesh",
    "Uttarakhand",
    "West Bengal",
  ],
  vendorRegistrationTypes: [
    {
      id: "individual",
      label: "Individual Owner",
      description:
        "For independent car owners listing 1 or more personal/commercial vehicles.",
      requiredDocs: ["PAN Card", "Aadhaar / Government ID"],
    },
    {
      id: "company",
      label: "Company / Fleet Agency",
      description:
        "For registered fleet operators, travel agencies, LLPs, and private limited firms.",
      requiredDocs: [
        "Company / Proprietor PAN Card",
        "Certificate of Incorporation / MSME / Shop Act",
        "GST Certificate (if GST registered)",
      ],
    },
  ],
  vendorCompanyTypes: [
    "Sole Proprietorship",
    "Partnership Firm",
    "Limited Liability Partnership (LLP)",
    "Private Limited Company",
    "One Person Company (OPC)",
  ],
  vendorIdentityDocTypes: [
    "Aadhaar Card",
    "Passport",
    "Voter ID",
    "Driving Licence",
  ],
  vendorBusinessDocTypes: [
    "Certificate of Incorporation (COI)",
    "MSME / Udyam Certificate",
    "Shop & Establishment Licence",
    "Partnership Deed",
    "Commercial Fleet Permit",
  ],
  vehicleFuelTypes: ["Petrol", "Diesel", "Electric", "CNG", "Hybrid"],
  vehicleTransmissions: ["Manual", "Automatic", "AMT", "CVT"],
  vehicleInsuranceTypes: [
    "Comprehensive (Zero Dep)",
    "Comprehensive",
    "Commercial Rent-a-Cab Policy",
    "Third Party",
  ],
  vehiclePermitTypes: [
    "All India Tourist Permit (AITP)",
    "State Commercial / Rent-a-Cab Permit",
    "Self-Drive Black-on-Yellow Permit",
    "Fitness & PUC Only",
  ],
  driverLanguages: [
    "Hindi",
    "English",
    "Kannada",
    "Marathi",
    "Tamil",
    "Telugu",
    "Gujarati",
    "Bengali",
    "Punjabi",
    "Malayalam",
  ],
  fuelLevelOptions: [
    "Full (100%)",
    "Three-Quarter (75%)",
    "Half (50%)",
    "Quarter (25%)",
    "Reserve",
  ],
  maintenanceTypes: [
    "Scheduled Periodic Service",
    "Engine Oil & Filter Change",
    "Tyre Replacement & Alignment",
    "Brake Inspection & Pad Replacement",
    "Battery & Electrical Check",
    "AC & Cooling System Service",
    "Bodywork & Dent Repair",
    "PUC & Fitness Inspection",
    "Emergency Breakdown Repair",
    "Interior Detailing & Sanitization",
  ],
  maintenancePriorities: ["low", "medium", "high", "critical"],
  rentalModeHighlights: [
    {
      title: "Self Drive Freedom",
      description:
        "Pick up inspected cars across cities with compulsory Driving Licence verification.",
      iconKey: "car",
    },
    {
      title: "Verified Chauffeurs",
      description:
        "With Driver trips are assigned exclusively to admin-verified vendor drivers.",
      iconKey: "user",
    },
    {
      title: "End-to-End Encrypted",
      description:
        "All KYC, payment, and registration records are AES-256 encrypted at rest and in transit.",
      iconKey: "shield",
    },
  ],
  supportInfo: {
    email: "support@driveindia.in",
    phone: "+91 80 4568 9000",
    hours: "24x7 Roadside & Booking Support",
    address: "Indiranagar 100 Feet Road, Bengaluru, Karnataka 560038",
    ticketCategories: [
      "Booking Issue",
      "Payment & Refund",
      "KYC / Verification",
      "Vehicle Quality",
      "Driver Feedback",
      "Account & Security",
    ],
    faqs: [
      {
        question: "Is Driving Licence verification mandatory for Self Drive?",
        answer:
          "Yes. You must have an approved Driving Licence valid through your booking return date.",
      },
      {
        question: "How are With Driver chauffeurs verified?",
        answer:
          "Vendors upload driver identity and licence documents, which are verified by our admin team before assignment.",
      },
    ],
    vendorEmail: "partners@driveindia.in",
    vendorPhone: "+91 80 4568 9100",
    vendorHours: "Mon-Sun · 8:00 AM to 10:00 PM IST (Priority Fleet Desk)",
    vendorTicketCategories: [
      "Payout & Settlement",
      "KYC / Account Verification",
      "Vehicle Approval & Documents",
      "Driver Verification",
      "Booking / Customer Dispute",
      "Commission & Tax Statement",
      "Technical / Portal Issue",
    ],
    vendorFaqs: [
      {
        question: "How long does Admin KYC & Car Document verification take?",
        answer:
          "Most vendor KYC profiles, vehicle RC/insurance submissions, and driver licences are reviewed within 24 business hours.",
      },
      {
        question: "When do trip earnings move from Escrow to Withdrawable Balance?",
        answer:
          "Net trip earnings stay in escrow while a booking is confirmed or ongoing and become withdrawable immediately once Return Inspection & trip completion is recorded.",
      },
      {
        question: "How do I raise a dispute for late return or vehicle damage?",
        answer:
          "Record exact extra charges during Return Inspection in Pickups, and raise a ticket here under 'Booking / Customer Dispute' with your booking code.",
      },
    ],
  },
};

const INITIAL_CATEGORIES = [
  { name: "Hatchback", slug: "hatchback", sortOrder: 1 },
  { name: "Sedan", slug: "sedan", sortOrder: 2 },
  { name: "SUV", slug: "suv", sortOrder: 3 },
  { name: "MUV", slug: "muv", sortOrder: 4 },
  { name: "EV", slug: "ev", sortOrder: 5 },
  { name: "Luxury", slug: "luxury", sortOrder: 6 },
];

async function run() {
  await connectDB();
  await PlatformConfig.findOneAndUpdate(
    { key: "customer_site" },
    { $set: PLATFORM_CONFIG_SEED },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );
  for (const cat of INITIAL_CATEGORIES) {
    await Category.findOneAndUpdate(
      { slug: cat.slug },
      { $set: { name: cat.name, slug: cat.slug, isActive: true, sortOrder: cat.sortOrder } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );
  }
  console.log("Seeded PlatformConfig + 6 vehicle categories.");
  await mongoose.connection.close();
}

run().catch(async (error) => {
  console.error("Failed to seed PlatformConfig:", error.message);
  await mongoose.connection.close();
  process.exit(1);
});
