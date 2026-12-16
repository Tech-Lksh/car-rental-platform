import { AppError } from "../../utils/AppError.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import Vendor from "../vendors/vendor.model.js";
import Vehicle from "./vehicle.model.js";

function serializePricingItem(v) {
  const dailyPrice = Number(v.dailyPrice || 0);
  const weekendDailyPrice = Number(v.weekendDailyPrice || 0);
  const weeklyDailyPrice = Number(v.weeklyDailyPrice || 0);
  const effectiveWeekend = weekendDailyPrice > 0 ? weekendDailyPrice : dailyPrice;
  const effectiveWeekly = weeklyDailyPrice > 0 ? weeklyDailyPrice : dailyPrice;

  const weeklySavingsPercent =
    dailyPrice > 0 && weeklyDailyPrice > 0 && weeklyDailyPrice < dailyPrice
      ? Math.round(((dailyPrice - weeklyDailyPrice) / dailyPrice) * 100)
      : 0;

  return {
    id: v._id.toString(),
    brand: v.brand,
    name: v.name,
    year: v.year,
    category: v.category,
    city: v.city,
    registrationNumber: v.registrationNumber || "",
    rentalModes: v.rentalModes || [],
    isActive: Boolean(v.isActive),
    approvalStatus: v.approvalStatus,
    dailyPrice,
    weekendDailyPrice,
    weeklyDailyPrice,
    withDriverDailyAddon: Number(v.withDriverDailyAddon || 0),
    differentDropoffFee: Number(v.differentDropoffFee || 0),
    securityDeposit: Number(v.securityDeposit || 0),
    extraKmCharge: Number(v.policies?.extraKmCharge || 0),
    lateReturnPenaltyPerHour: Number(v.policies?.lateReturnPenaltyPerHour || 0),
    preview: {
      oneDayWeekday: dailyPrice,
      twoDayWeekend: effectiveWeekend * 2,
      sevenDayWeekly: effectiveWeekly * 7,
      weeklySavingsPercent,
    },
  };
}

async function getVendorOwnershipFilter(userId) {
  const vendor = await Vendor.findOne({ userId }).lean();
  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }
  return {
    vendor,
    ownershipFilter: {
      $or: [
        { vendorUserId: userId },
        { vendorId: vendor._id },
        { vendorName: vendor.businessName },
      ],
    },
  };
}

export async function listVendorFleetPricing(userId) {
  const [{ ownershipFilter }, config] = await Promise.all([
    getVendorOwnershipFilter(userId),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  const vehicles = await Vehicle.find(ownershipFilter)
    .sort({ createdAt: -1 })
    .lean();

  return {
    currency: {
      code: config?.currencyCode || "INR",
      symbol: config?.currencySymbol || "₹",
    },
    platformDefaults: {
      taxLabel: config?.taxLabel || "GST",
      taxPercent: Number(config?.taxPercent ?? 18),
      platformFee: Number(config?.platformFee ?? 0),
      differentDropoffFee: Number(config?.differentDropoffFee ?? 0),
    },
    vehicles: vehicles.map(serializePricingItem),
  };
}

export async function updateVendorCarPricing(userId, vehicleId, payload) {
  const { ownershipFilter } = await getVendorOwnershipFilter(userId);

  const vehicle = await Vehicle.findOne({
    _id: vehicleId,
    ...ownershipFilter,
  });

  if (!vehicle) {
    throw new AppError("Car not found in your fleet", 404, "VEHICLE_NOT_FOUND");
  }

  vehicle.dailyPrice = payload.dailyPrice;
  vehicle.weekendDailyPrice = payload.weekendDailyPrice;
  vehicle.weeklyDailyPrice = payload.weeklyDailyPrice;
  vehicle.withDriverDailyAddon = payload.withDriverDailyAddon;
  vehicle.differentDropoffFee = payload.differentDropoffFee;
  vehicle.securityDeposit = payload.securityDeposit;
  vehicle.policies = {
    ...(vehicle.policies?.toObject
      ? vehicle.policies.toObject()
      : vehicle.policies),
    extraKmCharge: payload.extraKmCharge,
    lateReturnPenaltyPerHour: payload.lateReturnPenaltyPerHour,
  };

  await vehicle.save();
  return serializePricingItem(vehicle.toObject());
}

export async function bulkUpdateVendorFleetPricing(
  userId,
  { vehicleIds, targetField, percentChange }
) {
  const { ownershipFilter } = await getVendorOwnershipFilter(userId);

  const vehicles = await Vehicle.find({
    _id: { $in: vehicleIds },
    ...ownershipFilter,
  });

  if (vehicles.length === 0) {
    throw new AppError(
      "No matching cars found in your fleet",
      404,
      "VEHICLE_NOT_FOUND"
    );
  }

  const multiplier = 1 + percentChange / 100;
  const updated = [];

  for (const car of vehicles) {
    const baseSource =
      Number(car[targetField] || 0) > 0
        ? Number(car[targetField])
        : Number(car.dailyPrice || 0);
    const nextPrice = Math.max(100, Math.round(baseSource * multiplier));
    car[targetField] = nextPrice;
    await car.save();
    updated.push(serializePricingItem(car.toObject()));
  }

  return updated;
}
