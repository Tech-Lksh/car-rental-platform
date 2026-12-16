import bcrypt from "bcryptjs";
import { AppError } from "../../utils/AppError.js";
import { blindIndex } from "../../utils/crypto.js";
import { validateAndNormalizeBase64Image } from "../../utils/imageValidation.js";
import { issueOtpForUser } from "../auth/auth.service.js";
import City from "../catalog/city.model.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import Driver from "../drivers/driver.model.js";
import { createNotification } from "../notifications/notification.service.js";
import Booking from "../bookings/booking.model.js";
import User from "../users/user.model.js";
import Vehicle from "../vehicles/vehicle.model.js";
import Vendor from "./vendor.model.js";
import VendorBranch from "./vendorBranch.model.js";
import VendorKyc from "./vendorKyc.model.js";

const BCRYPT_ROUNDS = 12;

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function resolveActiveCityName(cityInput) {
  const cityDoc = await City.findOne({
    name: { $regex: new RegExp(`^${escapeRegex(cityInput)}$`, "i") },
    isActive: true,
  }).lean();

  if (!cityDoc) {
    throw new AppError(
      "Selected city is not active in platform catalog",
      400,
      "INVALID_CITY"
    );
  }
  return cityDoc.name;
}

export async function getVendorRegistrationConfig() {
  const [config, cities] = await Promise.all([
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
    City.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
  ]);

  return {
    registrationTypes: config?.vendorRegistrationTypes || [],
    companyTypes: config?.vendorCompanyTypes || [],
    states: config?.kycIssuingStates || [],
    cities: cities.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      slug: c.slug,
      state: c.state || "",
    })),
  };
}

export async function registerVendorAccount(payload) {
  const userEmailHash = blindIndex(payload.email);
  const userPhoneHash = blindIndex(payload.phone);

  const existingUser = await User.findOne({
    $or: [{ emailHash: userEmailHash }, { phoneHash: userPhoneHash }],
  }).lean();

  if (existingUser) {
    throw new AppError(
      "An account with this email or mobile number already exists",
      409,
      "DUPLICATE_ACCOUNT"
    );
  }

  const businessEmailHash = blindIndex(payload.businessEmail);
  const businessPhoneHash = blindIndex(payload.businessPhone);
  const panNumberHash = blindIndex(payload.panNumber);
  const gstNumberHash = payload.gstNumber ? blindIndex(payload.gstNumber) : "";

  const vendorDupOr = [
    { businessEmailHash },
    { businessPhoneHash },
    { panNumberHash },
  ];
  if (gstNumberHash) {
    vendorDupOr.push({ gstNumberHash });
  }

  const existingVendor = await Vendor.findOne({ $or: vendorDupOr }).lean();
  if (existingVendor) {
    throw new AppError(
      "A vendor is already registered with this business email, phone, PAN, or GSTIN",
      409,
      "DUPLICATE_VENDOR"
    );
  }

  const canonicalCity = await resolveActiveCityName(payload.city);

  const panCardImage = validateAndNormalizeBase64Image(
    payload.panCardImage,
    "PAN Card document"
  );
  const identityOrBusinessDocImage = validateAndNormalizeBase64Image(
    payload.identityOrBusinessDocImage,
    payload.registrationType === "company"
      ? "Company registration document"
      : "Identity proof document"
  );
  const gstCertificateImage = payload.gstCertificateImage
    ? validateAndNormalizeBase64Image(
        payload.gstCertificateImage,
        "GST Certificate"
      )
    : "";

  const passwordHash = await bcrypt.hash(payload.password, BCRYPT_ROUNDS);
  const user = await User.create({
    fullName: payload.fullName,
    email: payload.email.toLowerCase(),
    emailHash: userEmailHash,
    phone: payload.phone,
    phoneHash: userPhoneHash,
    city: canonicalCity,
    passwordHash,
    role: "vendor",
    verified: false,
  });

  try {
    const vendor = await Vendor.create({
      userId: user._id,
      registrationType: payload.registrationType,
      businessName: payload.businessName,
      legalName: payload.legalName,
      contactPersonName: payload.contactPersonName,
      businessEmail: payload.businessEmail.toLowerCase(),
      businessEmailHash,
      businessPhone: payload.businessPhone,
      businessPhoneHash,
      alternatePhone: payload.alternatePhone || "",
      city: canonicalCity,
      state: payload.state,
      address: payload.address,
      pincode: payload.pincode,
      panNumber: payload.panNumber.toUpperCase(),
      panNumberHash,
      gstNumber: payload.gstNumber ? payload.gstNumber.toUpperCase() : "",
      gstNumberHash,
      companyType:
        payload.registrationType === "company" ? payload.companyType : "",
      companyRegistrationNumber:
        payload.registrationType === "company"
          ? payload.companyRegistrationNumber.toUpperCase()
          : "",
      aadhaarOrIdNumber:
        payload.registrationType === "individual"
          ? payload.aadhaarOrIdNumber
          : "",
      panCardImage,
      identityOrBusinessDocImage,
      gstCertificateImage,
      fleetSizeEstimate: payload.fleetSizeEstimate || 1,
      bankAccountHolderName: payload.bankAccountHolderName || "",
      bankAccountNumber: payload.bankAccountNumber || "",
      bankIfscCode: payload.bankIfscCode
        ? payload.bankIfscCode.toUpperCase()
        : "",
      bankName: payload.bankName || "",
      approvalStatus: "pending",
      submittedAt: new Date(),
    });

    await issueOtpForUser(user, "register");

    return {
      message:
        "Vendor registration submitted. Please verify the 6-digit OTP; admin verification is pending.",
      user: user.toSafeObject(),
      vendor: vendor.toSafeObject(),
    };
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }
}

export async function getMyVendorProfile(userId) {
  const vendor = await Vendor.findOne({ userId });
  return vendor ? vendor.toSafeObject() : null;
}

export async function updateMyVendorProfile(userId, payload) {
  const vendor = await Vendor.findOne({ userId });
  if (!vendor) {
    throw new AppError(
      "Vendor registration record not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const previousBusinessName = vendor.businessName;

  if (payload.city) {
    vendor.city = await resolveActiveCityName(payload.city);
  }

  const dupChecks = [];
  if (payload.businessEmail) {
    const hash = blindIndex(payload.businessEmail);
    dupChecks.push({ businessEmailHash: hash });
    vendor.businessEmail = payload.businessEmail.toLowerCase();
  }
  if (payload.businessPhone) {
    const hash = blindIndex(payload.businessPhone);
    dupChecks.push({ businessPhoneHash: hash });
    vendor.businessPhone = payload.businessPhone;
  }
  if (payload.panNumber) {
    const hash = blindIndex(payload.panNumber);
    dupChecks.push({ panNumberHash: hash });
    vendor.panNumber = payload.panNumber.toUpperCase();
  }
  if (payload.gstNumber) {
    const hash = blindIndex(payload.gstNumber);
    dupChecks.push({ gstNumberHash: hash });
    vendor.gstNumber = payload.gstNumber.toUpperCase();
  } else if (payload.gstNumber === "") {
    vendor.gstNumber = "";
    vendor.gstNumberHash = "";
  }

  if (dupChecks.length > 0) {
    const conflict = await Vendor.findOne({
      _id: { $ne: vendor._id },
      $or: dupChecks,
    }).lean();
    if (conflict) {
      throw new AppError(
        "Another vendor already uses that business email, phone, PAN, or GSTIN",
        409,
        "DUPLICATE_VENDOR"
      );
    }
  }

  const directFields = [
    "registrationType",
    "businessName",
    "legalName",
    "contactPersonName",
    "alternatePhone",
    "state",
    "address",
    "pincode",
    "companyType",
    "companyRegistrationNumber",
    "aadhaarOrIdNumber",
    "fleetSizeEstimate",
    "bankAccountHolderName",
    "bankName",
  ];
  for (const field of directFields) {
    if (payload[field] !== undefined) {
      vendor[field] = payload[field];
    }
  }
  if (payload.bankAccountNumber) {
    vendor.bankAccountNumber = payload.bankAccountNumber;
  }
  if (payload.bankIfscCode !== undefined) {
    vendor.bankIfscCode = payload.bankIfscCode
      ? payload.bankIfscCode.toUpperCase()
      : "";
  }
  if (payload.panCardImage) {
    vendor.panCardImage = validateAndNormalizeBase64Image(
      payload.panCardImage,
      "PAN Card document"
    );
  }
  if (payload.identityOrBusinessDocImage) {
    vendor.identityOrBusinessDocImage = validateAndNormalizeBase64Image(
      payload.identityOrBusinessDocImage,
      "Identity or Business document"
    );
  }
  if (payload.gstCertificateImage) {
    vendor.gstCertificateImage = validateAndNormalizeBase64Image(
      payload.gstCertificateImage,
      "GST Certificate"
    );
  }

  if (vendor.approvalStatus === "rejected") {
    vendor.approvalStatus = "pending";
    vendor.rejectionReason = "";
    vendor.submittedAt = new Date();
  }

  await vendor.save();

  if (vendor.businessName !== previousBusinessName) {
    await Promise.all([
      Vehicle.updateMany(
        { vendorId: vendor._id },
        { $set: { vendorName: vendor.businessName } }
      ),
      Driver.updateMany(
        { vendorUserId: vendor.userId },
        { $set: { vendorName: vendor.businessName } }
      ),
    ]);
  }
  if (payload.city) {
    await User.updateOne(
      { _id: vendor.userId },
      { $set: { city: vendor.city } }
    );
  }

  return vendor.toSafeObject();
}

export async function listVendorsForAdmin(query = {}) {
  const filter = {};
  if (query.approvalStatus) filter.approvalStatus = query.approvalStatus;
  if (query.registrationType) filter.registrationType = query.registrationType;
  if (query.city) filter.city = query.city;

  const vendors = await Vendor.find(filter).sort({ createdAt: -1 });
  const vendorIds = vendors.map((v) => v._id);

  const [kycDocs, vehicleCounts] = await Promise.all([
    vendorIds.length > 0
      ? VendorKyc.find({ vendorId: { $in: vendorIds } })
          .select("vendorId overallStatus identityStatus businessDocStatus submittedAt reviewedAt rejectionReason")
          .lean()
      : [],
    vendorIds.length > 0
      ? Vehicle.aggregate([
          { $match: { vendorId: { $in: vendorIds } } },
          {
            $group: {
              _id: "$vendorId",
              total: { $sum: 1 },
              approved: {
                $sum: { $cond: [{ $eq: ["$approvalStatus", "approved"] }, 1, 0] },
              },
              pending: {
                $sum: { $cond: [{ $eq: ["$approvalStatus", "pending"] }, 1, 0] },
              },
            },
          },
        ])
      : [],
  ]);

  const kycByVendorId = new Map(
    kycDocs.map((k) => [
      k.vendorId.toString(),
      {
        overallStatus: k.overallStatus,
        identityStatus: k.identityStatus,
        businessDocStatus: k.businessDocStatus,
        submittedAt: k.submittedAt,
        reviewedAt: k.reviewedAt || null,
        rejectionReason: k.rejectionReason || "",
      },
    ])
  );
  const fleetByVendorId = new Map(
    vehicleCounts.map((vc) => [
      vc._id.toString(),
      {
        totalVehicles: vc.total,
        approvedVehicles: vc.approved,
        pendingVehicles: vc.pending,
      },
    ])
  );

  const mapped = vendors.map((v) => {
    const safe = v.toSafeObject();
    return {
      ...safe,
      kycSummary: kycByVendorId.get(safe.id) || {
        overallStatus: "not_submitted",
        identityStatus: "pending",
        businessDocStatus:
          safe.registrationType === "company" ? "pending" : "not_applicable",
        submittedAt: null,
        reviewedAt: null,
        rejectionReason: "",
      },
      fleetSummary: fleetByVendorId.get(safe.id) || {
        totalVehicles: 0,
        approvedVehicles: 0,
        pendingVehicles: 0,
      },
    };
  });

  const searchLower = String(query.search || "").trim().toLowerCase();
  if (!searchLower) return mapped;

  return mapped.filter((item) => {
    const haystack = [
      item.businessName,
      item.legalName,
      item.city,
      item.state,
      item.panNumber,
      item.businessEmail,
      item.businessPhone,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(searchLower);
  });
}

export async function getVendorDetailsForAdmin(vendorId) {
  const vendor = await Vendor.findById(vendorId);
  if (!vendor) {
    throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
  }

  const safeVendor = vendor.toSafeObject();
  const [kycDoc, branchesCount, driversCount, vehicles, bookingsCount] =
    await Promise.all([
      VendorKyc.findOne({ vendorId: vendor._id }),
      VendorBranch.countDocuments({ userId: vendor.userId }),
      Driver.countDocuments({ vendorUserId: vendor.userId }),
      Vehicle.find({
        $or: [
          { vendorId: vendor._id },
          { vendorUserId: vendor.userId },
          { vendorName: vendor.businessName },
        ],
      })
        .select("brand name year category city registrationNumber dailyPrice approvalStatus isActive")
        .sort({ createdAt: -1 })
        .limit(12)
        .lean(),
      Booking.countDocuments({
        $or: [
          { vendorId: vendor._id },
          { vendorUserId: vendor.userId },
          { "vehicleSnapshot.vendorName": vendor.businessName },
        ],
      }),
    ]);

  return {
    vendor: safeVendor,
    kyc: kycDoc ? kycDoc.toSafeObject() : null,
    stats: {
      branchesCount,
      driversCount,
      vehiclesCount: vehicles.length,
      bookingsCount,
    },
    recentVehicles: vehicles.map((v) => ({
      id: v._id.toString(),
      brand: v.brand,
      name: v.name,
      year: v.year,
      category: v.category,
      city: v.city,
      registrationNumber: v.registrationNumber || "",
      dailyPrice: v.dailyPrice,
      approvalStatus: v.approvalStatus,
      isActive: Boolean(v.isActive),
    })),
  };
}

export async function verifyVendorByAdmin(
  vendorId,
  adminUserId,
  { approvalStatus, rejectionReason }
) {
  const vendor = await Vendor.findById(vendorId);
  if (!vendor) {
    throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
  }

  if (approvalStatus === "approved") {
    const kycDoc = await VendorKyc.findOne({ vendorId: vendor._id }).lean();
    if (!kycDoc || kycDoc.overallStatus !== "approved") {
      throw new AppError(
        "Vendor KYC and business documents must be verified and approved before approving the vendor account.",
        400,
        "VENDOR_KYC_NOT_VERIFIED"
      );
    }
  }

  vendor.approvalStatus = approvalStatus;
  vendor.isActive = approvalStatus === "approved";
  vendor.rejectionReason =
    approvalStatus === "approved" ? "" : rejectionReason || "";
  vendor.reviewedAt = new Date();
  vendor.reviewedBy = adminUserId;
  await vendor.save();

  if (approvalStatus === "approved") {
    await User.updateOne({ _id: vendor.userId }, { $set: { verified: true } });
  } else {
    await User.updateOne({ _id: vendor.userId }, { $set: { verified: false } });
  }

  await createNotification({
    userId: vendor.userId,
    category: "kyc",
    title:
      approvalStatus === "approved"
        ? "Vendor Account Approved"
        : `Vendor Account ${approvalStatus}`,
    message:
      approvalStatus === "approved"
        ? `Your ${vendor.registrationType} vendor account for ${vendor.businessName} is approved. You can now add car listings.`
        : `Your vendor account status is ${approvalStatus}: ${vendor.rejectionReason}`,
    actionUrl: approvalStatus === "approved" ? "/cars" : "/support",
  });

  return vendor.toSafeObject();
}
