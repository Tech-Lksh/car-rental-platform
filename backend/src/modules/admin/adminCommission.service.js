import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import Category from "../catalog/category.model.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import Vendor from "../vendors/vendor.model.js";

export function resolveEffectiveCommissionPercent(
  config,
  { vendorId = null, category = "" } = {}
) {
  const basePercent = Number(config?.vendorCommissionPercent ?? 15);
  const vendorIdStr = vendorId ? vendorId.toString() : "";

  if (vendorIdStr && Array.isArray(config?.vendorCommissionOverrides)) {
    const vendorMatch = config.vendorCommissionOverrides.find(
      (item) => item.vendorId && item.vendorId.toString() === vendorIdStr
    );
    if (vendorMatch && vendorMatch.commissionPercent !== undefined) {
      return Number(vendorMatch.commissionPercent);
    }
  }

  const normalizedCategory = String(category || "").trim().toLowerCase();
  if (normalizedCategory && Array.isArray(config?.categoryCommissionRates)) {
    const catMatch = config.categoryCommissionRates.find(
      (item) => String(item.category || "").trim().toLowerCase() === normalizedCategory
    );
    if (catMatch && catMatch.commissionPercent !== undefined) {
      return Number(catMatch.commissionPercent);
    }
  }

  return basePercent;
}

async function getOrCreatePlatformConfig() {
  let config = await PlatformConfig.findOne({ key: "customer_site" });
  if (!config) {
    config = await PlatformConfig.create({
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
    });
  }
  return config;
}

function serializeCommissionConfig(config) {
  return {
    key: config.key,
    currencyCode: config.currencyCode || "INR",
    currencySymbol: config.currencySymbol || "₹",
    vendorCommissionPercent: Number(config.vendorCommissionPercent ?? 15),
    platformFee: Number(config.platformFee ?? 0),
    taxLabel: config.taxLabel || "GST",
    taxPercent: Number(config.taxPercent ?? 0),
    differentDropoffFee: Number(config.differentDropoffFee ?? 0),
    minimumPayoutAmount: Number(config.minimumPayoutAmount ?? 500),
    payoutSettlementDays: Number(config.payoutSettlementDays ?? 2),
    payoutMethods: config.payoutMethods || ["IMPS", "NEFT", "RTGS"],
    categoryCommissionRates: (config.categoryCommissionRates || [])
      .map((item) => ({
        category: item.category,
        commissionPercent: Number(item.commissionPercent),
      }))
      .sort((a, b) => a.category.localeCompare(b.category)),
    vendorCommissionOverrides: (config.vendorCommissionOverrides || []).map(
      (item) => ({
        vendorId: item.vendorId ? item.vendorId.toString() : "",
        vendorName: item.vendorName || "",
        commissionPercent: Number(item.commissionPercent),
        note: item.note || "",
      })
    ),
    commissionHistory: [...(config.commissionHistory || [])]
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 25)
      .map((entry) => ({
        vendorCommissionPercent: Number(entry.vendorCommissionPercent),
        platformFee: Number(entry.platformFee ?? 0),
        taxPercent: Number(entry.taxPercent ?? 0),
        note: entry.note || "",
        updatedBy: entry.updatedBy ? entry.updatedBy.toString() : null,
        updatedByName: entry.updatedByName || "Admin",
        updatedAt: entry.updatedAt,
      })),
    updatedAt: config.updatedAt,
  };
}

export async function getCommissionConfigForAdmin() {
  const [config, categories, vendors, paidBookings] = await Promise.all([
    getOrCreatePlatformConfig(),
    Category.find().select("name isActive").sort({ sortOrder: 1, name: 1 }).lean(),
    Vendor.find({ approvalStatus: { $in: ["approved", "pending"] } })
      .select("businessName city approvalStatus")
      .sort({ businessName: 1 })
      .lean(),
    Booking.find({
      paymentStatus: "paid",
      status: { $in: ["confirmed", "ongoing", "completed"] },
    })
      .select("vendorId vehicleSnapshot.category pricing")
      .lean(),
  ]);

  let grossSum = 0;
  let commissionSum = 0;

  for (const b of paidBookings) {
    const p = b.pricing || {};
    const rentalAfterDiscount = Math.max(
      0,
      Number(p.rentalAmount || 0) - Number(p.discountAmount || 0)
    );
    const gross =
      rentalAfterDiscount +
      Number(p.extraCharges?.differentDropoffFee || 0) +
      Number(p.extraCharges?.addOnsTotal || 0);
    const rate = resolveEffectiveCommissionPercent(config, {
      vendorId: b.vendorId,
      category: b.vehicleSnapshot?.category,
    });
    grossSum += gross;
    commissionSum += Math.round((gross * rate) / 100);
  }

  return {
    config: serializeCommissionConfig(config),
    categories: categories.map((c) => ({
      name: c.name,
      isActive: Boolean(c.isActive),
    })),
    vendors: vendors.map((v) => ({
      id: v._id.toString(),
      businessName: v.businessName,
      city: v.city,
      approvalStatus: v.approvalStatus,
    })),
    metrics: {
      paidBookingsCount: paidBookings.length,
      totalVendorGross: grossSum,
      totalPlatformCommission: commissionSum,
      effectiveAverageRate:
        grossSum > 0
          ? Number(((commissionSum / grossSum) * 100).toFixed(2))
          : Number(config.vendorCommissionPercent ?? 15),
    },
  };
}

export async function updateCommissionConfigByAdmin(adminUser, payload) {
  const config = await getOrCreatePlatformConfig();

  config.vendorCommissionPercent = Number(payload.vendorCommissionPercent);
  config.platformFee = Number(payload.platformFee);
  config.taxLabel = payload.taxLabel || "GST";
  config.taxPercent = Number(payload.taxPercent);
  config.differentDropoffFee = Number(payload.differentDropoffFee);
  config.minimumPayoutAmount = Number(payload.minimumPayoutAmount);
  config.payoutSettlementDays = Number(payload.payoutSettlementDays);

  config.commissionHistory = config.commissionHistory || [];
  config.commissionHistory.push({
    vendorCommissionPercent: config.vendorCommissionPercent,
    platformFee: config.platformFee,
    taxPercent: config.taxPercent,
    note: payload.note || "Updated global commission and fee policy",
    updatedBy: adminUser?._id || null,
    updatedByName: adminUser?.fullName || "Admin",
    updatedAt: new Date(),
  });
  if (config.commissionHistory.length > 50) {
    config.commissionHistory = config.commissionHistory.slice(-50);
  }

  await config.save();
  return serializeCommissionConfig(config);
}

export async function upsertCategoryCommissionOverride(payload) {
  const config = await getOrCreatePlatformConfig();
  const categoryName = payload.category.trim();
  const normalized = categoryName.toLowerCase();

  const existingList = config.categoryCommissionRates || [];
  const idx = existingList.findIndex(
    (item) => String(item.category || "").trim().toLowerCase() === normalized
  );

  if (idx >= 0) {
    existingList[idx].category = categoryName;
    existingList[idx].commissionPercent = Number(payload.commissionPercent);
  } else {
    existingList.push({
      category: categoryName,
      commissionPercent: Number(payload.commissionPercent),
    });
  }

  config.categoryCommissionRates = existingList;
  await config.save();
  return serializeCommissionConfig(config);
}

export async function removeCategoryCommissionOverride(category) {
  const config = await getOrCreatePlatformConfig();
  const normalized = decodeURIComponent(String(category || "")).trim().toLowerCase();

  config.categoryCommissionRates = (config.categoryCommissionRates || []).filter(
    (item) => String(item.category || "").trim().toLowerCase() !== normalized
  );

  await config.save();
  return serializeCommissionConfig(config);
}

export async function upsertVendorCommissionOverride(payload) {
  const [config, vendor] = await Promise.all([
    getOrCreatePlatformConfig(),
    Vendor.findById(payload.vendorId).select("businessName"),
  ]);

  if (!vendor) {
    throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
  }

  const list = config.vendorCommissionOverrides || [];
  const idx = list.findIndex(
    (item) => item.vendorId && item.vendorId.toString() === vendor._id.toString()
  );

  if (idx >= 0) {
    list[idx].vendorName = vendor.businessName;
    list[idx].commissionPercent = Number(payload.commissionPercent);
    list[idx].note = payload.note || "";
  } else {
    list.push({
      vendorId: vendor._id,
      vendorName: vendor.businessName,
      commissionPercent: Number(payload.commissionPercent),
      note: payload.note || "",
    });
  }

  config.vendorCommissionOverrides = list;
  await config.save();
  return serializeCommissionConfig(config);
}

export async function removeVendorCommissionOverride(vendorId) {
  const config = await getOrCreatePlatformConfig();
  config.vendorCommissionOverrides = (config.vendorCommissionOverrides || []).filter(
    (item) => item.vendorId && item.vendorId.toString() !== vendorId
  );

  await config.save();
  return serializeCommissionConfig(config);
}
