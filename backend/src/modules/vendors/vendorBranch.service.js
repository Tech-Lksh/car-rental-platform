import crypto from "node:crypto";
import { AppError } from "../../utils/AppError.js";
import City from "../catalog/city.model.js";
import Location from "../catalog/location.model.js";
import Vendor from "./vendor.model.js";
import VendorBranch from "./vendorBranch.model.js";

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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

function generateBranchCode(cityName) {
  const prefix = String(cityName || "HUB")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, "X");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `BR-${prefix}-${suffix}`;
}

async function syncBranchPickupPointsToLocation(cityDoc, state, pickupPoints) {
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
        state: state || cityDoc.state || "",
        isActive: true,
      },
      $addToSet: {
        pickupPoints: { $each: cleaned },
      },
    },
    { upsert: true }
  );
}

export async function listVendorBranches(userId, query = {}) {
  const vendor = await Vendor.findOne({ userId }).lean();
  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const filter = { userId };
  if (query.city) filter.city = query.city;
  if (query.isActive !== undefined) filter.isActive = query.isActive;

  const [branches, allVendorBranches] = await Promise.all([
    VendorBranch.find(filter).sort({ isPrimary: -1, createdAt: -1 }),
    VendorBranch.find({ userId }).select("city isActive isPrimary").lean(),
  ]);

  const distinctCities = Array.from(
    new Set(allVendorBranches.map((b) => b.city).filter(Boolean))
  );

  return {
    branches: branches.map((b) => b.toSafeObject()),
    summary: {
      total: allVendorBranches.length,
      active: allVendorBranches.filter((b) => b.isActive).length,
      inactive: allVendorBranches.filter((b) => !b.isActive).length,
      citiesCount: distinctCities.length,
      cities: distinctCities,
    },
  };
}

export async function createVendorBranch(userId, payload) {
  const vendor = await Vendor.findOne({ userId }).lean();
  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const cityDoc = await resolveActiveCity(payload.city);
  const existingCount = await VendorBranch.countDocuments({
    vendorId: vendor._id,
  });

  const branchCode = payload.branchCode || generateBranchCode(cityDoc.name);
  const dupCode = await VendorBranch.findOne({
    vendorId: vendor._id,
    branchCode,
  }).lean();
  if (dupCode) {
    throw new AppError(
      `Branch code ${branchCode} already exists for your account`,
      409,
      "DUPLICATE_BRANCH_CODE"
    );
  }

  const makePrimary = Boolean(payload.isPrimary) || existingCount === 0;
  if (makePrimary) {
    await VendorBranch.updateMany(
      { vendorId: vendor._id, isPrimary: true },
      { $set: { isPrimary: false } }
    );
  }

  const pickupPoints = Array.from(
    new Set(
      (payload.pickupPoints?.length ? payload.pickupPoints : [payload.branchName])
        .map((p) => p.trim())
        .filter(Boolean)
    )
  );

  const branch = await VendorBranch.create({
    vendorId: vendor._id,
    userId,
    branchName: payload.branchName,
    branchCode,
    cityId: cityDoc._id,
    city: cityDoc.name,
    state: payload.state || cityDoc.state || "",
    address: payload.address,
    pincode: payload.pincode,
    landmark: payload.landmark || "",
    contactPerson: payload.contactPerson,
    contactPhone: payload.contactPhone,
    contactEmail: payload.contactEmail ? payload.contactEmail.toLowerCase() : "",
    operatingHours: payload.operatingHours || {
      openTime: "06:00",
      closeTime: "23:00",
      is24Hours: false,
    },
    pickupPoints,
    supportsSelfDrive: payload.supportsSelfDrive ?? true,
    supportsWithDriver: payload.supportsWithDriver ?? true,
    isPrimary: makePrimary,
    isActive: payload.isActive ?? true,
  });

  if (branch.isActive) {
    await syncBranchPickupPointsToLocation(cityDoc, branch.state, pickupPoints);
  }

  return branch.toSafeObject();
}

export async function updateVendorBranch(userId, branchId, payload) {
  const branch = await VendorBranch.findOne({ _id: branchId, userId });
  if (!branch) {
    throw new AppError("Branch not found", 404, "BRANCH_NOT_FOUND");
  }

  if (payload.branchCode && payload.branchCode !== branch.branchCode) {
    const dupCode = await VendorBranch.findOne({
      _id: { $ne: branch._id },
      vendorId: branch.vendorId,
      branchCode: payload.branchCode,
    }).lean();
    if (dupCode) {
      throw new AppError(
        `Branch code ${payload.branchCode} already exists`,
        409,
        "DUPLICATE_BRANCH_CODE"
      );
    }
    branch.branchCode = payload.branchCode;
  }

  let resolvedCityDoc = null;
  if (payload.city) {
    resolvedCityDoc = await resolveActiveCity(payload.city);
    branch.cityId = resolvedCityDoc._id;
    branch.city = resolvedCityDoc.name;
    if (!payload.state && resolvedCityDoc.state) {
      branch.state = resolvedCityDoc.state;
    }
  }

  if (payload.isPrimary === true) {
    await VendorBranch.updateMany(
      { _id: { $ne: branch._id }, vendorId: branch.vendorId, isPrimary: true },
      { $set: { isPrimary: false } }
    );
    branch.isPrimary = true;
  } else if (payload.isPrimary === false) {
    branch.isPrimary = false;
  }

  const fields = [
    "branchName",
    "state",
    "address",
    "pincode",
    "landmark",
    "contactPerson",
    "contactPhone",
    "supportsSelfDrive",
    "supportsWithDriver",
    "isActive",
  ];
  for (const field of fields) {
    if (payload[field] !== undefined) {
      branch[field] = payload[field];
    }
  }
  if (payload.contactEmail !== undefined) {
    branch.contactEmail = payload.contactEmail
      ? payload.contactEmail.toLowerCase()
      : "";
  }
  if (payload.operatingHours !== undefined) {
    branch.operatingHours = payload.operatingHours;
  }
  if (payload.pickupPoints !== undefined) {
    branch.pickupPoints = Array.from(
      new Set(payload.pickupPoints.map((p) => p.trim()).filter(Boolean))
    );
  }

  await branch.save();

  if (branch.isActive && branch.pickupPoints.length > 0) {
    const cityDoc = resolvedCityDoc || (await resolveActiveCity(branch.city));
    await syncBranchPickupPointsToLocation(
      cityDoc,
      branch.state,
      branch.pickupPoints
    );
  }

  return branch.toSafeObject();
}

export async function toggleVendorBranchStatus(userId, branchId) {
  const branch = await VendorBranch.findOne({ _id: branchId, userId });
  if (!branch) {
    throw new AppError("Branch not found", 404, "BRANCH_NOT_FOUND");
  }

  branch.isActive = !branch.isActive;
  await branch.save();
  return branch.toSafeObject();
}

export async function deleteVendorBranch(userId, branchId) {
  const branch = await VendorBranch.findOneAndDelete({ _id: branchId, userId });
  if (!branch) {
    throw new AppError("Branch not found", 404, "BRANCH_NOT_FOUND");
  }

  if (branch.isPrimary) {
    const nextBranch = await VendorBranch.findOne({
      vendorId: branch.vendorId,
    }).sort({ isActive: -1, createdAt: -1 });
    if (nextBranch) {
      nextBranch.isPrimary = true;
      await nextBranch.save();
    }
  }

  return { deletedId: branchId };
}
