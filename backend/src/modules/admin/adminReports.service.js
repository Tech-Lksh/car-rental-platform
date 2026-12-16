import Booking from "../bookings/booking.model.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import Refund from "../payments/refund.model.js";
import Vendor from "../vendors/vendor.model.js";
import VendorPayout from "../vendors/vendorPayout.model.js";
import { resolveEffectiveCommissionPercent } from "./adminCommission.service.js";

function buildMonthWindow(monthsCount) {
  const now = new Date();
  const buckets = [];
  for (let i = monthsCount - 1; i >= 0; i -= 1) {
    const dt = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)
    );
    const year = dt.getUTCFullYear();
    const mon = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const month = `${year}-${mon}`;
    const label = dt.toLocaleString("en-IN", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    });
    buckets.push({
      month,
      label,
      bookingsCount: 0,
      paidBookingsCount: 0,
      cancelledCount: 0,
      billableDays: 0,
      grossCustomerPaid: 0,
      rentalGross: 0,
      platformCommission: 0,
      platformFees: 0,
      totalPlatformTake: 0,
      gstCollected: 0,
      discountsGranted: 0,
      refundsProcessed: 0,
      netVendorEarnings: 0,
    });
  }
  const windowStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (monthsCount - 1), 1)
  );
  return { buckets, windowStart };
}

export async function getAdminReports(query = {}) {
  const months = Number(query.months || 12);
  const { buckets: monthBuckets, windowStart } = buildMonthWindow(months);
  const bucketMap = new Map(monthBuckets.map((b) => [b.month, b]));

  const dateFilter = {};
  if (query.dateFrom) {
    dateFilter.$gte = new Date(`${query.dateFrom}T00:00:00.000Z`);
  } else {
    dateFilter.$gte = windowStart;
  }
  if (query.dateTo) {
    dateFilter.$lte = new Date(`${query.dateTo}T23:59:59.999Z`);
  }

  const bookingFilter = { createdAt: dateFilter };
  if (query.city && query.city.toLowerCase() !== "all") {
    bookingFilter["vehicleSnapshot.city"] = query.city.trim();
  }
  if (query.category && query.category.toLowerCase() !== "all") {
    bookingFilter["vehicleSnapshot.category"] = query.category.trim();
  }
  if (query.vendorId && query.vendorId !== "all") {
    bookingFilter.vendorId = query.vendorId;
  }
  if (query.rentalMode && query.rentalMode !== "all") {
    bookingFilter.rentalMode = query.rentalMode;
  }
  if (query.status && query.status !== "all") {
    bookingFilter.status = query.status;
  }

  const [config, bookings, allBookingsForOptions, refunds, payouts, vendors] =
    await Promise.all([
      PlatformConfig.findOne({ key: "customer_site" }).lean(),
      Booking.find(bookingFilter).sort({ createdAt: -1 }),
      Booking.find()
        .select("vehicleSnapshot.city vehicleSnapshot.category")
        .lean(),
      Refund.find().select("bookingId amount status deductionAmount").lean(),
      VendorPayout.find({ createdAt: dateFilter })
        .select("vendorId amount status")
        .lean(),
      Vendor.find().select("businessName city approvalStatus").sort({ businessName: 1 }).lean(),
    ]);

  const currency = {
    code: config?.currencyCode || "INR",
    symbol: config?.currencySymbol || "₹",
  };
  const defaultCommissionPercent = Number(config?.vendorCommissionPercent ?? 15);

  const refundByBookingId = new Map(
    refunds.map((r) => [r.bookingId.toString(), r])
  );

  const vendorMetaMap = new Map(
    vendors.map((v) => [
      v._id.toString(),
      {
        vendorId: v._id.toString(),
        businessName: v.businessName,
        city: v.city,
        approvalStatus: v.approvalStatus,
      },
    ])
  );

  const revenueSummary = {
    totalGrossCustomerPaid: 0,
    totalRentalGross: 0,
    totalPlatformCommission: 0,
    totalPlatformFeesCollected: 0,
    totalPlatformTake: 0,
    totalGstCollected: 0,
    totalDiscountsGranted: 0,
    totalSecurityDepositsHeld: 0,
    totalExtraChargesDeducted: 0,
    totalRefundsProcessed: 0,
    totalVendorNetEarnings: 0,
    totalPayoutsSettled: 0,
    totalPayoutsPending: 0,
    effectiveAvgCommissionRate: defaultCommissionPercent,
  };

  const bookingsSummary = {
    totalBookings: bookings.length,
    paidBookings: 0,
    pendingPayment: 0,
    confirmed: 0,
    ongoing: 0,
    completed: 0,
    cancelled: 0,
    cancellationRatePercent: 0,
    totalBillableDays: 0,
    avgBookingDays: 0,
    avgPaidOrderValue: 0,
    selfDriveCount: 0,
    withDriverCount: 0,
  };

  const byCityMap = new Map();
  const byCategoryMap = new Map();
  const byVehicleMap = new Map();
  const byVendorMap = new Map();
  const ledger = [];

  for (const booking of bookings) {
    const safe = booking.toSafeObject();
    const refund = refundByBookingId.get(safe.id) || null;
    const mKey = safe.createdAt
      ? new Date(safe.createdAt).toISOString().slice(0, 7)
      : "";
    const bucket = bucketMap.get(mKey);

    if (safe.status === "pending_payment") bookingsSummary.pendingPayment += 1;
    else if (safe.status === "confirmed") bookingsSummary.confirmed += 1;
    else if (safe.status === "ongoing") bookingsSummary.ongoing += 1;
    else if (safe.status === "completed") bookingsSummary.completed += 1;
    else if (safe.status === "cancelled") bookingsSummary.cancelled += 1;

    if (safe.rentalMode === "with_driver") bookingsSummary.withDriverCount += 1;
    else bookingsSummary.selfDriveCount += 1;

    if (bucket) {
      bucket.bookingsCount += 1;
      if (safe.status === "cancelled") bucket.cancelledCount += 1;
    }

    if (refund && refund.status === "processed") {
      const refAmt = Number(refund.amount || 0);
      revenueSummary.totalRefundsProcessed += refAmt;
      if (bucket) bucket.refundsProcessed += refAmt;
    }

    const isPaidActive =
      safe.paymentStatus === "paid" &&
      ["confirmed", "ongoing", "completed"].includes(safe.status);
    const isRetainedCancelled =
      safe.status === "cancelled" &&
      refund &&
      Number(refund.deductionAmount || 0) > 0;

    if (!isPaidActive && !isRetainedCancelled) {
      continue;
    }

    const p = safe.pricing || {};
    const rentalAmount = Number(p.rentalAmount || 0);
    const discountAmount = Number(p.discountAmount || 0);
    const rentalAfterDiscount = Math.max(0, rentalAmount - discountAmount);
    const dropoffFee = Number(p.extraCharges?.differentDropoffFee || 0);
    const addOnsTotal = Number(p.extraCharges?.addOnsTotal || 0);
    const extraDeducted = Number(safe.tripTimeline?.extraChargesDeducted || 0);
    const platformFee = isPaidActive
      ? Number(p.platformFee ?? p.extraCharges?.platformFee ?? 0)
      : 0;
    const gstAmount = isPaidActive ? Number(p.taxAmount || 0) : 0;
    const customerPaid = isPaidActive ? Number(p.totalPayable || 0) : 0;
    const securityDeposit = isPaidActive ? Number(p.securityDeposit || 0) : 0;
    const billableDays = Number(safe.billableDays || 1);

    const vendorGross = isPaidActive
      ? rentalAfterDiscount + dropoffFee + addOnsTotal + extraDeducted
      : Number(refund.deductionAmount || 0);

    const effectiveRate = resolveEffectiveCommissionPercent(config, {
      vendorId: safe.vendorId,
      category: safe.vehicleSnapshot?.category,
    });
    const commissionAmount = Math.round((vendorGross * effectiveRate) / 100);
    const vendorNet = Math.max(0, vendorGross - commissionAmount);
    const totalPlatformTake = commissionAmount + platformFee;

    if (isPaidActive) {
      bookingsSummary.paidBookings += 1;
      bookingsSummary.totalBillableDays += billableDays;
      revenueSummary.totalGrossCustomerPaid += customerPaid;
      revenueSummary.totalGstCollected += gstAmount;
      revenueSummary.totalDiscountsGranted += discountAmount;
      revenueSummary.totalExtraChargesDeducted += extraDeducted;
      if (["confirmed", "ongoing"].includes(safe.status)) {
        revenueSummary.totalSecurityDepositsHeld += securityDeposit;
      }
    }

    revenueSummary.totalRentalGross += vendorGross;
    revenueSummary.totalPlatformCommission += commissionAmount;
    revenueSummary.totalPlatformFeesCollected += platformFee;
    revenueSummary.totalPlatformTake += totalPlatformTake;
    revenueSummary.totalVendorNetEarnings += vendorNet;

    if (bucket) {
      if (isPaidActive) {
        bucket.paidBookingsCount += 1;
        bucket.billableDays += billableDays;
        bucket.grossCustomerPaid += customerPaid;
        bucket.gstCollected += gstAmount;
        bucket.discountsGranted += discountAmount;
      }
      bucket.rentalGross += vendorGross;
      bucket.platformCommission += commissionAmount;
      bucket.platformFees += platformFee;
      bucket.totalPlatformTake += totalPlatformTake;
      bucket.netVendorEarnings += vendorNet;
    }

    const cityKey = safe.vehicleSnapshot?.city || "Other";
    const cityEntry = byCityMap.get(cityKey) || {
      city: cityKey,
      tripsCount: 0,
      billableDays: 0,
      grossRevenue: 0,
      commissionEarned: 0,
      netVendorShare: 0,
    };
    cityEntry.tripsCount += 1;
    cityEntry.billableDays += billableDays;
    cityEntry.grossRevenue += customerPaid || vendorGross;
    cityEntry.commissionEarned += commissionAmount;
    cityEntry.netVendorShare += vendorNet;
    byCityMap.set(cityKey, cityEntry);

    const catKey = safe.vehicleSnapshot?.category || "Other";
    const catEntry = byCategoryMap.get(catKey) || {
      category: catKey,
      tripsCount: 0,
      billableDays: 0,
      grossRevenue: 0,
      commissionEarned: 0,
      netVendorShare: 0,
    };
    catEntry.tripsCount += 1;
    catEntry.billableDays += billableDays;
    catEntry.grossRevenue += customerPaid || vendorGross;
    catEntry.commissionEarned += commissionAmount;
    catEntry.netVendorShare += vendorNet;
    byCategoryMap.set(catKey, catEntry);

    const vehKey = safe.vehicleId || safe.bookingCode;
    const vehTitle = `${safe.vehicleSnapshot?.brand || ""} ${
      safe.vehicleSnapshot?.name || "Vehicle"
    }`.trim();
    const vehEntry = byVehicleMap.get(vehKey) || {
      vehicleId: safe.vehicleId || vehKey,
      vehicleTitle: vehTitle,
      category: catKey,
      city: cityKey,
      vendorName: safe.vehicleSnapshot?.vendorName || "",
      tripsCount: 0,
      billableDays: 0,
      grossRevenue: 0,
      commissionEarned: 0,
    };
    vehEntry.tripsCount += 1;
    vehEntry.billableDays += billableDays;
    vehEntry.grossRevenue += customerPaid || vendorGross;
    vehEntry.commissionEarned += commissionAmount;
    byVehicleMap.set(vehKey, vehEntry);

    const vIdKey = safe.vendorId || safe.vehicleSnapshot?.vendorName || "unknown";
    const vMeta = vendorMetaMap.get(safe.vendorId || "");
    const vEntry = byVendorMap.get(vIdKey) || {
      vendorId: vIdKey,
      vendorName: vMeta?.businessName || safe.vehicleSnapshot?.vendorName || "Vendor",
      city: vMeta?.city || cityKey,
      tripsCount: 0,
      vendorGross: 0,
      commissionAmount: 0,
      vendorNetEarnings: 0,
      payoutsSettled: 0,
      payoutsPending: 0,
    };
    vEntry.tripsCount += 1;
    vEntry.vendorGross += vendorGross;
    vEntry.commissionAmount += commissionAmount;
    vEntry.vendorNetEarnings += vendorNet;
    byVendorMap.set(vIdKey, vEntry);

    if (ledger.length < 60) {
      ledger.push({
        bookingId: safe.id,
        bookingCode: safe.bookingCode,
        createdAt: safe.createdAt,
        status: safe.status,
        paymentStatus: safe.paymentStatus,
        rentalMode: safe.rentalMode,
        vehicleTitle: vehTitle,
        category: catKey,
        city: cityKey,
        vendorName: vEntry.vendorName,
        billableDays,
        customerPaid,
        vendorGross,
        commissionRatePercent: effectiveRate,
        commissionAmount,
        platformFee,
        gstAmount,
        vendorNet,
      });
    }
  }

  for (const payout of payouts) {
    const amt = Number(payout.amount || 0);
    const vIdKey = payout.vendorId?.toString();
    const vEntry = vIdKey ? byVendorMap.get(vIdKey) : null;
    if (payout.status === "settled") {
      revenueSummary.totalPayoutsSettled += amt;
      if (vEntry) vEntry.payoutsSettled += amt;
    } else if (["requested", "processing"].includes(payout.status)) {
      revenueSummary.totalPayoutsPending += amt;
      if (vEntry) vEntry.payoutsPending += amt;
    }
  }

  revenueSummary.effectiveAvgCommissionRate =
    revenueSummary.totalRentalGross > 0
      ? Number(
          (
            (revenueSummary.totalPlatformCommission /
              revenueSummary.totalRentalGross) *
            100
          ).toFixed(2)
        )
      : defaultCommissionPercent;

  bookingsSummary.cancellationRatePercent =
    bookingsSummary.totalBookings > 0
      ? Number(
          (
            (bookingsSummary.cancelled / bookingsSummary.totalBookings) *
            100
          ).toFixed(1)
        )
      : 0;

  bookingsSummary.avgBookingDays =
    bookingsSummary.paidBookings > 0
      ? Number(
          (
            bookingsSummary.totalBillableDays / bookingsSummary.paidBookings
          ).toFixed(1)
        )
      : 0;

  bookingsSummary.avgPaidOrderValue =
    bookingsSummary.paidBookings > 0
      ? Math.round(
          revenueSummary.totalGrossCustomerPaid / bookingsSummary.paidBookings
        )
      : 0;

  const citiesSet = new Set();
  const categoriesSet = new Set();
  for (const row of allBookingsForOptions) {
    if (row.vehicleSnapshot?.city) citiesSet.add(row.vehicleSnapshot.city);
    if (row.vehicleSnapshot?.category) categoriesSet.add(row.vehicleSnapshot.category);
  }

  return {
    currency,
    defaultCommissionPercent,
    filtersApplied: {
      months,
      dateFrom: query.dateFrom || "",
      dateTo: query.dateTo || "",
      city: query.city || "all",
      category: query.category || "all",
      vendorId: query.vendorId || "all",
      rentalMode: query.rentalMode || "all",
      status: query.status || "all",
    },
    filterOptions: {
      cities: Array.from(citiesSet).sort(),
      categories: Array.from(categoriesSet).sort(),
      vendors: vendors.map((v) => ({
        id: v._id.toString(),
        businessName: v.businessName,
        city: v.city,
      })),
    },
    revenueSummary,
    bookingsSummary,
    monthlyTrend: monthBuckets,
    byCity: Array.from(byCityMap.values()).sort(
      (a, b) => b.grossRevenue - a.grossRevenue || b.tripsCount - a.tripsCount
    ),
    byCategory: Array.from(byCategoryMap.values()).sort(
      (a, b) => b.grossRevenue - a.grossRevenue || b.tripsCount - a.tripsCount
    ),
    mostRentedVehicles: Array.from(byVehicleMap.values())
      .sort((a, b) => b.tripsCount - a.tripsCount || b.grossRevenue - a.grossRevenue)
      .slice(0, 15),
    byVendor: Array.from(byVendorMap.values())
      .map((item) => ({
        ...item,
        effectiveRatePercent:
          item.vendorGross > 0
            ? Number(((item.commissionAmount / item.vendorGross) * 100).toFixed(2))
            : defaultCommissionPercent,
      }))
      .sort(
        (a, b) => b.commissionAmount - a.commissionAmount || b.vendorGross - a.vendorGross
      ),
    ledger,
  };
}
