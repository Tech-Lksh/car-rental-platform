import { AppError } from "../../utils/AppError.js";
import { validateAndNormalizeBase64Image } from "../../utils/imageValidation.js";
import Booking from "../bookings/booking.model.js";
import Category from "../catalog/category.model.js";
import City from "../catalog/city.model.js";
import Location from "../catalog/location.model.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import { createNotification } from "../notifications/notification.service.js";
import Vendor from "../vendors/vendor.model.js";
import VendorBranch from "../vendors/vendorBranch.model.js";
import VendorKyc from "../vendors/vendorKyc.model.js";
import Vehicle from "./vehicle.model.js";
import VehicleAvailability from "./vehicleAvailability.model.js";
import VehicleDocument from "./vehicleDocument.model.js";

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function serializeVehicle(doc) {
  const obj = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    ...obj,
    id: obj._id.toString(),
    vendorId: obj.vendorId ? obj.vendorId.toString() : null,
    vendorUserId: obj.vendorUserId ? obj.vendorUserId.toString() : null,
    branchId: obj.branchId ? obj.branchId.toString() : null,
  };
}

async function resolveActiveCity(cityInput) {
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
  return cityDoc;
}

async function syncPickupPointsToLocation(cityDoc, pickupPoints) {
  const cleaned = Array.from(
    new Set((pickupPoints || []).map((pt) => pt.trim()).filter(Boolean))
  );
  if (cleaned.length === 0) return;

  await Location.findOneAndUpdate(
    { city: cityDoc.name },
    {
      $setOnInsert: {
        cityId: cityDoc._id,
        city: cityDoc.name,
        state: cityDoc.state || "",
        isActive: true,
      },
      $addToSet: {
        pickupPoints: { $each: cleaned },
      },
    },
    { upsert: true }
  );
}

async function getVendorOwnedVehicle(userId, vehicleId) {
  const vendor = await Vendor.findOne({ userId }).lean();
  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const vehicle = await Vehicle.findOne({
    _id: vehicleId,
    $or: [
      { vendorUserId: userId },
      { vendorId: vendor._id },
      { vendorName: vendor.businessName },
    ],
  });

  if (!vehicle) {
    throw new AppError("Car not found in your fleet", 404, "VEHICLE_NOT_FOUND");
  }

  return { vendor, vehicle };
}

export async function getVendorVehicleConfig(userId) {
  const [categories, cities, config, branches, vendor, kycDoc] = await Promise.all([
    Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
    City.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
    VendorBranch.find({ userId, isActive: true }).sort({ isPrimary: -1, createdAt: -1 }),
    Vendor.findOne({ userId }).lean(),
    VendorKyc.findOne({ userId }).select("overallStatus identityStatus businessDocStatus").lean(),
  ]);

  return {
    vendorStatus: {
      approvalStatus: vendor?.approvalStatus || "not_registered",
      kycOverallStatus: kycDoc?.overallStatus || "not_submitted",
      rejectionReason: vendor?.rejectionReason || "",
    },
    currency: {
      code: config?.currencyCode || "INR",
      symbol: config?.currencySymbol || "₹",
    },
    categories: categories.map((c) => c.name),
    fuelTypes: config?.vehicleFuelTypes || [],
    transmissions: config?.vehicleTransmissions || [],
    rentalModes: config?.rentalModes || [],
    cities: cities.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      state: c.state || "",
    })),
    branches: branches.map((b) => {
      const safe = b.toSafeObject();
      return {
        id: safe.id,
        branchName: safe.branchName,
        branchCode: safe.branchCode,
        city: safe.city,
        pickupPoints: safe.pickupPoints || [],
      };
    }),
  };
}

export async function listVendorVehicles(userId, query = {}) {
  const vendor = await Vendor.findOne({ userId }).lean();
  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const ownershipFilter = {
    $or: [
      { vendorUserId: userId },
      { vendorId: vendor._id },
      { vendorName: vendor.businessName },
    ],
  };

  const filter = { ...ownershipFilter };
  if (query.approvalStatus) filter.approvalStatus = query.approvalStatus;
  if (query.isActive !== undefined) filter.isActive = query.isActive;
  if (query.city) filter.city = query.city;
  if (query.category) filter.category = query.category;

  const [vehicles, allOwned] = await Promise.all([
    Vehicle.find(filter).sort({ createdAt: -1 }).lean(),
    Vehicle.find(ownershipFilter)
      .select("approvalStatus isActive")
      .lean(),
  ]);

  return {
    vehicles: vehicles.map(serializeVehicle),
    summary: {
      total: allOwned.length,
      active: allOwned.filter((v) => v.isActive).length,
      inactive: allOwned.filter((v) => !v.isActive).length,
      approved: allOwned.filter((v) => v.approvalStatus === "approved").length,
      pending: allOwned.filter((v) => v.approvalStatus === "pending").length,
      rejected: allOwned.filter((v) => v.approvalStatus === "rejected").length,
    },
  };
}

export async function createVendorVehicle(userId, payload) {
  const vendor = await Vendor.findOne({ userId }).lean();
  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }
  if (vendor.approvalStatus !== "approved") {
    throw new AppError(
      `Only admin-approved vendors can add cars. Complete KYC verification and wait for vendor approval (current status: "${vendor.approvalStatus}").`,
      403,
      "VENDOR_NOT_APPROVED"
    );
  }

  let branchDoc = null;
  if (payload.branchId) {
    branchDoc = await VendorBranch.findOne({
      _id: payload.branchId,
      userId,
    }).lean();
    if (!branchDoc) {
      throw new AppError(
        "Selected branch does not belong to your account",
        404,
        "BRANCH_NOT_FOUND"
      );
    }
  }

  const cityDoc = await resolveActiveCity(branchDoc?.city || payload.city);

  const normalizedUploads = (payload.imageFiles || []).map((img, idx) =>
    validateAndNormalizeBase64Image(img, `Car image #${idx + 1}`)
  );
  const images = [...(payload.images || []), ...normalizedUploads].slice(0, 8);

  const pickupPoints = Array.from(
    new Set(
      (payload.pickupPoints?.length
        ? payload.pickupPoints
        : branchDoc?.pickupPoints?.length
        ? branchDoc.pickupPoints
        : [cityDoc.name]
      )
        .map((pt) => pt.trim())
        .filter(Boolean)
    )
  );

  const vehicle = await Vehicle.create({
    name: payload.name,
    brand: payload.brand,
    year: payload.year,
    category: payload.category,
    fuel: payload.fuel,
    transmission: payload.transmission,
    seats: payload.seats,
    ac: payload.ac ?? true,
    registrationNumber: payload.registrationNumber || "",
    vendorUserId: userId,
    vendorId: vendor._id,
    ...(branchDoc ? { branchId: branchDoc._id } : {}),
    vendorName: vendor.businessName,
    city: cityDoc.name,
    pickupPoints,
    rentalModes: Array.from(new Set(payload.rentalModes)),
    dailyPrice: payload.dailyPrice,
    weekendDailyPrice: payload.weekendDailyPrice,
    weeklyDailyPrice: payload.weeklyDailyPrice,
    differentDropoffFee: payload.differentDropoffFee,
    withDriverDailyAddon: payload.withDriverDailyAddon ?? 0,
    securityDeposit: payload.securityDeposit ?? 0,
    images,
    specifications: payload.specifications || {},
    features: payload.features || [],
    policies: payload.policies || {},
    verified: vendor.approvalStatus === "approved",
    approvalStatus: "pending",
    isActive: payload.isActive ?? true,
  });

  await syncPickupPointsToLocation(cityDoc, pickupPoints);

  return serializeVehicle(vehicle);
}

export async function updateVendorVehicle(userId, vehicleId, payload) {
  const { vehicle } = await getVendorOwnedVehicle(userId, vehicleId);

  let branchDoc = null;
  if (payload.branchId) {
    branchDoc = await VendorBranch.findOne({
      _id: payload.branchId,
      userId,
    }).lean();
    if (!branchDoc) {
      throw new AppError(
        "Selected branch does not belong to your account",
        404,
        "BRANCH_NOT_FOUND"
      );
    }
    vehicle.branchId = branchDoc._id;
  } else if (payload.branchId === "") {
    vehicle.branchId = undefined;
  }

  let resolvedCityDoc = null;
  const requestedCity = branchDoc?.city || payload.city;
  if (requestedCity) {
    resolvedCityDoc = await resolveActiveCity(requestedCity);
    vehicle.city = resolvedCityDoc.name;
  }

  const directFields = [
    "name",
    "brand",
    "year",
    "category",
    "fuel",
    "transmission",
    "seats",
    "ac",
    "registrationNumber",
    "dailyPrice",
    "weekendDailyPrice",
    "weeklyDailyPrice",
    "differentDropoffFee",
    "withDriverDailyAddon",
    "securityDeposit",
    "features",
    "isActive",
  ];
  for (const field of directFields) {
    if (payload[field] !== undefined) {
      vehicle[field] = payload[field];
    }
  }

  if (payload.rentalModes) {
    vehicle.rentalModes = Array.from(new Set(payload.rentalModes));
  }

  if (payload.pickupPoints !== undefined) {
    vehicle.pickupPoints = Array.from(
      new Set(payload.pickupPoints.map((pt) => pt.trim()).filter(Boolean))
    );
  }

  if (payload.specifications) {
    vehicle.specifications = {
      ...(vehicle.specifications?.toObject
        ? vehicle.specifications.toObject()
        : vehicle.specifications),
      ...payload.specifications,
    };
  }

  if (payload.policies) {
    vehicle.policies = {
      ...(vehicle.policies?.toObject
        ? vehicle.policies.toObject()
        : vehicle.policies),
      ...payload.policies,
    };
  }

  if (payload.images !== undefined || payload.imageFiles?.length) {
    const baseImages =
      payload.images !== undefined ? payload.images : vehicle.images || [];
    const uploaded = (payload.imageFiles || []).map((img, idx) =>
      validateAndNormalizeBase64Image(img, `Car image #${idx + 1}`)
    );
    vehicle.images = [...baseImages, ...uploaded].slice(0, 8);
  }

  if (vehicle.approvalStatus === "rejected") {
    vehicle.approvalStatus = "pending";
    vehicle.rejectionReason = "";
  }

  await vehicle.save();

  if (vehicle.pickupPoints?.length > 0) {
    const cityDoc =
      resolvedCityDoc || (await resolveActiveCity(vehicle.city));
    await syncPickupPointsToLocation(cityDoc, vehicle.pickupPoints);
  }

  return serializeVehicle(vehicle);
}

export async function toggleVendorVehicleStatus(userId, vehicleId) {
  const { vehicle } = await getVendorOwnedVehicle(userId, vehicleId);
  vehicle.isActive = !vehicle.isActive;
  await vehicle.save();
  return serializeVehicle(vehicle);
}

export async function deleteVendorVehicle(userId, vehicleId) {
  const { vehicle } = await getVendorOwnedVehicle(userId, vehicleId);

  const hasActiveBookings = await Booking.exists({
    vehicleId: vehicle._id,
    status: { $in: ["pending_payment", "confirmed", "ongoing"] },
  });

  if (hasActiveBookings) {
    throw new AppError(
      "Cannot delete a car with active or upcoming bookings. Deactivate it instead.",
      409,
      "VEHICLE_HAS_ACTIVE_BOOKINGS"
    );
  }

  await Promise.all([
    Vehicle.deleteOne({ _id: vehicle._id }),
    VehicleAvailability.deleteMany({ vehicleId: vehicle._id }),
    VehicleDocument.deleteMany({ vehicleId: vehicle._id }),
  ]);

  return { deletedId: vehicle._id.toString() };
}

export async function listVehiclesForAdmin(query = {}) {
  const filter = {};
  if (query.approvalStatus) filter.approvalStatus = query.approvalStatus;
  if (query.city) filter.city = query.city;
  if (query.category) filter.category = query.category;
  if (query.isActive !== undefined) filter.isActive = query.isActive;

  const docs = await Vehicle.find(filter).sort({ createdAt: -1 }).lean();
  const vehicleIds = docs.map((d) => d._id);
  const vendorIds = Array.from(
    new Set(docs.map((d) => d.vendorId).filter(Boolean).map((id) => id.toString()))
  );

  const [vendors, carDocs] = await Promise.all([
    vendorIds.length > 0
      ? Vendor.find({ _id: { $in: vendorIds } })
          .select("businessName city approvalStatus registrationType")
          .lean()
      : [],
    vehicleIds.length > 0
      ? VehicleDocument.find({ vehicleId: { $in: vehicleIds } }).lean()
      : [],
  ]);

  const vendorMap = new Map(vendors.map((v) => [v._id.toString(), v]));
  const docMap = new Map(carDocs.map((d) => [d.vehicleId.toString(), d]));

  const mapped = docs.map((v) => {
    const base = serializeVehicle(v);
    const vInfo = base.vendorId ? vendorMap.get(base.vendorId) : null;
    const dInfo = docMap.get(base.id) || null;
    return {
      ...base,
      vendorInfo: vInfo
        ? {
            id: vInfo._id.toString(),
            businessName: vInfo.businessName,
            city: vInfo.city,
            approvalStatus: vInfo.approvalStatus,
            registrationType: vInfo.registrationType,
          }
        : null,
      documentsSummary: dInfo
        ? {
            overallStatus: dInfo.overallStatus,
            rcStatus: dInfo.rcStatus,
            insuranceStatus: dInfo.insuranceStatus,
            permitStatus: dInfo.permitStatus,
            insuranceExpiryDate: dInfo.insuranceExpiryDate || "",
          }
        : null,
    };
  });

  const searchLower = String(query.search || "").trim().toLowerCase();
  if (!searchLower) return mapped;

  return mapped.filter((item) => {
    const haystack = [
      item.brand,
      item.name,
      item.category,
      item.city,
      item.registrationNumber,
      item.vendorName,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(searchLower);
  });
}

export async function getVehicleDetailsForAdmin(vehicleId) {
  const vehicle = await Vehicle.findById(vehicleId).lean();
  if (!vehicle) {
    throw new AppError("Vehicle not found", 404, "VEHICLE_NOT_FOUND");
  }

  const [vendor, docRecord, activeBookingsCount, upcomingBlocksCount] =
    await Promise.all([
      vehicle.vendorId
        ? Vendor.findById(vehicle.vendorId)
        : Vendor.findOne({ userId: vehicle.vendorUserId }),
      VehicleDocument.findOne({ vehicleId: vehicle._id }),
      Booking.countDocuments({
        vehicleId: vehicle._id,
        status: { $in: ["pending_payment", "confirmed", "ongoing"] },
      }),
      VehicleAvailability.countDocuments({
        vehicleId: vehicle._id,
        isActive: true,
        endDate: { $gte: new Date().toISOString().split("T")[0] },
      }),
    ]);

  return {
    vehicle: serializeVehicle(vehicle),
    vendor: vendor ? vendor.toSafeObject() : null,
    documents: docRecord ? docRecord.toSafeObject() : null,
    stats: {
      activeBookingsCount,
      upcomingBlocksCount,
    },
  };
}

export async function toggleVehicleStatusByAdmin(
  vehicleId,
  adminUserId,
  { isActive, reason }
) {
  void adminUserId;
  const vehicle = await Vehicle.findById(vehicleId);
  if (!vehicle) {
    throw new AppError("Vehicle not found", 404, "VEHICLE_NOT_FOUND");
  }

  if (isActive && vehicle.vendorId) {
    const vendor = await Vendor.findById(vehicle.vendorId)
      .select("approvalStatus businessName")
      .lean();
    if (vendor && vendor.approvalStatus === "suspended") {
      throw new AppError(
        `Cannot activate listing because vendor "${vendor.businessName}" is currently suspended.`,
        400,
        "VENDOR_SUSPENDED"
      );
    }
  }

  vehicle.isActive = Boolean(isActive);
  await vehicle.save();

  if (vehicle.vendorUserId) {
    await createNotification({
      userId: vehicle.vendorUserId,
      category: "kyc",
      title: isActive
        ? `Listing Reactivated: ${vehicle.brand} ${vehicle.name}`
        : `Listing Deactivated by Admin: ${vehicle.brand} ${vehicle.name}`,
      message: isActive
        ? `Your car listing ${vehicle.brand} ${vehicle.name} has been reactivated by Admin.`
        : `Your car listing ${vehicle.brand} ${vehicle.name} was deactivated: ${reason || "Suspended by moderation"}`,
      actionUrl: "/cars",
    });
  }

  return serializeVehicle(vehicle);
}

export async function verifyVehicleByAdmin(
  vehicleId,
  adminUserId,
  { approvalStatus, rejectionReason }
) {
  void adminUserId;
  const vehicle = await Vehicle.findById(vehicleId);
  if (!vehicle) {
    throw new AppError("Vehicle not found", 404, "VEHICLE_NOT_FOUND");
  }

  if (approvalStatus === "approved" && vehicle.vendorId) {
    const vendor = await Vendor.findById(vehicle.vendorId)
      .select("approvalStatus businessName")
      .lean();
    if (!vendor || vendor.approvalStatus !== "approved") {
      throw new AppError(
        `Cannot approve car listing because vendor "${vendor?.businessName || vehicle.vendorName}" is not approved (status: ${vendor?.approvalStatus || "missing"}).`,
        400,
        "VENDOR_NOT_APPROVED"
      );
    }
  }

  vehicle.approvalStatus = approvalStatus;
  vehicle.verified = approvalStatus === "approved";
  vehicle.rejectionReason =
    approvalStatus === "approved" ? "" : rejectionReason || "";
  await vehicle.save();

  if (vehicle.vendorUserId) {
    await createNotification({
      userId: vehicle.vendorUserId,
      category: "kyc",
      title:
        approvalStatus === "approved"
          ? `Car Approved: ${vehicle.brand} ${vehicle.name}`
          : `Car Rejected: ${vehicle.brand} ${vehicle.name}`,
      message:
        approvalStatus === "approved"
          ? `Your vehicle ${vehicle.brand} ${vehicle.name} is now approved and live for customer bookings.`
          : `Your vehicle ${vehicle.brand} ${vehicle.name} was rejected: ${vehicle.rejectionReason}`,
      actionUrl: "/cars",
    });
  }

  return serializeVehicle(vehicle);
}
