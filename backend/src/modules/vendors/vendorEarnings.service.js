import { AppError } from "../../utils/AppError.js";
import { resolveEffectiveCommissionPercent } from "../admin/adminCommission.service.js";
import Booking from "../bookings/booking.model.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import Refund from "../payments/refund.model.js";
import Vehicle from "../vehicles/vehicle.model.js";
import VehicleMaintenance from "../vehicles/vehicleMaintenance.model.js";
import Vendor from "./vendor.model.js";

function getPeriodCutoffDate(period) {
  const now = new Date();
  if (period === "this_month") {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  }
  if (period === "last_30_days") {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
  if (period === "last_90_days") {
    return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  }
  if (period === "this_year") {
    return new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  }
  return null;
}

function buildSixMonthTrendBuckets() {
  const now = new Date();
  const buckets = [];
  for (let i = 5; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const year = dt.getUTCFullYear();
    const monthNum = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const month = `${year}-${monthNum}`;
    const label = dt.toLocaleString("en-IN", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    });
    buckets.push({
      month,
      label,
      grossEarnings: 0,
      commissionAmount: 0,
      netEarnings: 0,
      bookingsCount: 0,
    });
  }
  return buckets;
}

export async function getVendorEarningsReport(userId, query = {}) {
  const [vendor, config] = await Promise.all([
    Vendor.findOne({ userId }),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const commissionPercent = resolveEffectiveCommissionPercent(config, {
    vendorId: vendor._id,
  });
  const currency = {
    code: config?.currencyCode || "INR",
    symbol: config?.currencySymbol || "₹",
  };

  const vehicles = await Vehicle.find({
    $or: [
      { vendorUserId: userId },
      { vendorId: vendor._id },
      { vendorName: vendor.businessName },
    ],
  })
    .sort({ brand: 1, name: 1 })
    .lean();

  const vehicleIds = vehicles.map((v) => v._id);
  const bookingOr = [
    { vendorUserId: userId },
    { vendorId: vendor._id },
    { "vehicleSnapshot.vendorName": vendor.businessName },
  ];
  if (vehicleIds.length > 0) {
    bookingOr.push({ vehicleId: { $in: vehicleIds } });
  }

  const periodCutoff = getPeriodCutoffDate(query.period || "all");
  const bookingQuery = {
    $or: bookingOr,
    status: { $in: ["confirmed", "ongoing", "completed", "cancelled"] },
  };
  if (periodCutoff) {
    bookingQuery.createdAt = { $gte: periodCutoff };
  }
  if (query.vehicleId && query.vehicleId !== "all") {
    bookingQuery.vehicleId = query.vehicleId;
  }

  const bookings = await Booking.find(bookingQuery).sort({ createdAt: -1 });
  const bookingIds = bookings.map((b) => b._id);

  const maintenanceQuery = {
    vendorUserId: userId,
    status: "completed",
  };
  if (query.vehicleId && query.vehicleId !== "all") {
    maintenanceQuery.vehicleId = query.vehicleId;
  }

  const [refunds, completedMaintenance] = await Promise.all([
    bookingIds.length > 0
      ? Refund.find({ bookingId: { $in: bookingIds } }).lean()
      : [],
    VehicleMaintenance.find(maintenanceQuery)
      .select("actualCost estimatedCost completedDate scheduledDate")
      .lean(),
  ]);

  const refundByBookingId = new Map(
    refunds.map((r) => [r.bookingId.toString(), r])
  );

  const trendBuckets = buildSixMonthTrendBuckets();
  const trendMap = new Map(trendBuckets.map((b) => [b.month, b]));
  const vehicleEarningsMap = new Map();

  let totalGrossEarnings = 0;
  let totalCommission = 0;
  let totalNetEarnings = 0;
  let settledNetEarnings = 0;
  let escrowNetEarnings = 0;
  let cancellationRetainedNet = 0;
  let totalCustomerCollected = 0;
  let totalTaxCollected = 0;
  let totalPlatformFeesCollected = 0;
  let totalSecurityDepositHeld = 0;
  let totalExtraChargesDeducted = 0;
  let totalRefundsProcessed = 0;

  const allLedgerRows = [];

  for (const booking of bookings) {
    const safe = booking.toSafeObject();
    const refund = refundByBookingId.get(safe.id) || null;
    const isCancelled = safe.status === "cancelled";
    const isPaidActive =
      safe.paymentStatus === "paid" &&
      ["confirmed", "ongoing", "completed"].includes(safe.status);

    if (refund && refund.status !== "failed") {
      totalRefundsProcessed += Number(refund.amount || 0);
    }

    if (!isPaidActive && !(isCancelled && refund && Number(refund.deductionAmount || 0) > 0)) {
      continue;
    }

    const pricing = safe.pricing || {};
    const rentalAfterDiscount = Math.max(
      0,
      Number(pricing.rentalAmount || 0) - Number(pricing.discountAmount || 0)
    );
    const dropoffFee = Number(pricing.extraCharges?.differentDropoffFee || 0);
    const addOnsTotal = Number(pricing.extraCharges?.addOnsTotal || 0);
    const platformFee = Number(pricing.platformFee ?? pricing.extraCharges?.platformFee ?? 0);
    const taxAmount = Number(pricing.taxAmount || 0);
    const securityDeposit = Number(pricing.securityDeposit || 0);
    const customerTotalPayable = Number(pricing.totalPayable || 0);
    const extraChargesDeducted = Number(
      safe.tripTimeline?.extraChargesDeducted || 0
    );

    let grossEarnings = 0;
    let settlementState = "escrow";

    if (isPaidActive) {
      grossEarnings =
        rentalAfterDiscount + dropoffFee + addOnsTotal + extraChargesDeducted;
      settlementState = safe.status === "completed" ? "settled" : "escrow";
    } else if (isCancelled && refund) {
      grossEarnings = Number(refund.deductionAmount || 0);
      settlementState = "cancelled_retained";
    }

    const effectiveCommissionPercent = resolveEffectiveCommissionPercent(config, {
      vendorId: vendor._id,
      category: safe.vehicleSnapshot?.category,
    });
    const commissionAmount = Math.round(
      (grossEarnings * effectiveCommissionPercent) / 100
    );
    const netEarnings = Math.max(0, grossEarnings - commissionAmount);

    totalGrossEarnings += grossEarnings;
    totalCommission += commissionAmount;
    totalNetEarnings += netEarnings;

    if (settlementState === "settled") {
      settledNetEarnings += netEarnings;
    } else if (settlementState === "escrow") {
      escrowNetEarnings += netEarnings;
      totalSecurityDepositHeld += securityDeposit;
    } else if (settlementState === "cancelled_retained") {
      cancellationRetainedNet += netEarnings;
      settledNetEarnings += netEarnings;
    }

    if (isPaidActive) {
      totalCustomerCollected += customerTotalPayable;
      totalTaxCollected += taxAmount;
      totalPlatformFeesCollected += platformFee;
      totalExtraChargesDeducted += extraChargesDeducted;
    }

    const settledAt =
      safe.tripTimeline?.returnedAt ||
      (refund?.processedAt ? refund.processedAt : null) ||
      safe.createdAt;

    const monthKey = safe.createdAt
      ? new Date(safe.createdAt).toISOString().slice(0, 7)
      : "";
    const trendEntry = trendMap.get(monthKey);
    if (trendEntry) {
      trendEntry.grossEarnings += grossEarnings;
      trendEntry.commissionAmount += commissionAmount;
      trendEntry.netEarnings += netEarnings;
      trendEntry.bookingsCount += 1;
    }

    const vId = safe.vehicleId || safe.vehicleSnapshot?.id || safe.bookingCode;
    const vName = `${safe.vehicleSnapshot?.brand || ""} ${
      safe.vehicleSnapshot?.name || "Vehicle"
    }`.trim();
    const existingVehicle = vehicleEarningsMap.get(vId) || {
      vehicleId: safe.vehicleId || "",
      vehicleName: vName,
      category: safe.vehicleSnapshot?.category || "",
      registrationNumber: safe.vehicleSnapshot?.registrationNumber || "",
      tripsCount: 0,
      grossEarnings: 0,
      commissionAmount: 0,
      netEarnings: 0,
    };
    existingVehicle.tripsCount += 1;
    existingVehicle.grossEarnings += grossEarnings;
    existingVehicle.commissionAmount += commissionAmount;
    existingVehicle.netEarnings += netEarnings;
    vehicleEarningsMap.set(vId, existingVehicle);

    allLedgerRows.push({
      bookingId: safe.id,
      bookingCode: safe.bookingCode,
      vehicleId: safe.vehicleId || "",
      vehicleName: vName,
      category: safe.vehicleSnapshot?.category || "",
      city: safe.vehicleSnapshot?.city || "",
      rentalMode: safe.rentalMode,
      pickupDate: safe.pickupDate,
      returnDate: safe.returnDate,
      billableDays: safe.billableDays,
      bookingStatus: safe.status,
      paymentStatus: safe.paymentStatus,
      settlementState,
      customerTotalPayable,
      rentalAmount: Number(pricing.rentalAmount || 0),
      discountAmount: Number(pricing.discountAmount || 0),
      extraChargesDeducted,
      platformFee,
      taxAmount,
      securityDeposit,
      depositRefunded: Number(safe.tripTimeline?.depositRefundedAmount || 0),
      grossEarnings,
      commissionPercent: effectiveCommissionPercent,
      commissionAmount,
      netEarnings,
      settledAt,
      createdAt: safe.createdAt,
    });
  }

  const maintenanceSpend = completedMaintenance.reduce((sum, item) => {
    const dtStr = item.completedDate || item.scheduledDate || "";
    if (periodCutoff && dtStr && new Date(`${dtStr}T00:00:00Z`) < periodCutoff) {
      return sum;
    }
    return sum + Number(item.actualCost || item.estimatedCost || 0);
  }, 0);

  const netAfterMaintenance = totalNetEarnings - maintenanceSpend;

  const filteredLedger =
    query.settlement && query.settlement !== "all"
      ? allLedgerRows.filter((row) => row.settlementState === query.settlement)
      : allLedgerRows;

  const safeVendor = vendor.toSafeObject();

  return {
    currency,
    commissionPercent,
    filters: {
      period: query.period || "all",
      settlement: query.settlement || "all",
      vehicleId: query.vehicleId || "all",
    },
    summary: {
      totalBookingsCount: allLedgerRows.length,
      grossEarnings: totalGrossEarnings,
      totalCommission,
      netEarnings: totalNetEarnings,
      settledNetEarnings,
      escrowNetEarnings,
      cancellationRetainedNet,
      maintenanceSpend,
      netAfterMaintenance,
      totalCustomerCollected,
      totalTaxCollected,
      totalPlatformFeesCollected,
      totalSecurityDepositHeld,
      totalExtraChargesDeducted,
      totalRefundsProcessed,
    },
    monthlyTrend: trendBuckets,
    byVehicle: Array.from(vehicleEarningsMap.values()).sort(
      (a, b) => b.netEarnings - a.netEarnings
    ),
    fleetVehicles: vehicles.map((v) => ({
      id: v._id.toString(),
      brand: v.brand,
      name: v.name,
      year: v.year,
      registrationNumber: v.registrationNumber || "",
    })),
    bankAccount: {
      businessName: safeVendor.businessName,
      bankName: safeVendor.bankName || "",
      bankAccountHolderName: safeVendor.bankAccountHolderName || "",
      bankAccountNumberMasked: safeVendor.bankAccountNumberMasked || "",
      bankIfscCode: safeVendor.bankIfscCode || "",
    },
    ledger: filteredLedger,
  };
}
