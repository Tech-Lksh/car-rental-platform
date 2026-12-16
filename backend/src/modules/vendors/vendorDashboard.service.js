import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import Driver from "../drivers/driver.model.js";
import Refund from "../payments/refund.model.js";
import Review from "../reviews/review.model.js";
import Vehicle from "../vehicles/vehicle.model.js";
import Vendor from "./vendor.model.js";
import VendorKyc from "./vendorKyc.model.js";

function buildLastSixMonthsBuckets() {
  const now = new Date();
  const buckets = [];
  for (let i = 5; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const year = dt.getUTCFullYear();
    const monthNum = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const key = `${year}-${monthNum}`;
    const label = dt.toLocaleString("en-IN", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    });
    buckets.push({ month: key, label, revenue: 0, bookingsCount: 0 });
  }
  return buckets;
}

export async function getVendorDashboardSummary(userId) {
  const [vendor, kyc, config, drivers] = await Promise.all([
    Vendor.findOne({ userId }),
    VendorKyc.findOne({ userId }),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
    Driver.find({ vendorUserId: userId, isActive: true }).lean(),
  ]);

  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const vehicles = await Vehicle.find({
    $or: [
      { vendorUserId: userId },
      { vendorId: vendor._id },
      { vendorName: vendor.businessName },
    ],
  })
    .sort({ createdAt: -1 })
    .lean();

  const vehicleIds = vehicles.map((v) => v._id);

  const bookingFilterOr = [
    { vendorUserId: userId },
    { vendorId: vendor._id },
    { "vehicleSnapshot.vendorName": vendor.businessName },
  ];
  if (vehicleIds.length > 0) {
    bookingFilterOr.push({ vehicleId: { $in: vehicleIds } });
  }

  const bookings = await Booking.find({ $or: bookingFilterOr }).sort({
    createdAt: -1,
  });

  const bookingIds = bookings.map((b) => b._id);

  const [refunds, reviews] = await Promise.all([
    bookingIds.length > 0
      ? Refund.find({ bookingId: { $in: bookingIds } }).lean()
      : [],
    vehicleIds.length > 0
      ? Review.find({
          vehicleId: { $in: vehicleIds },
          status: "published",
        }).lean()
      : [],
  ]);

  const monthBuckets = buildLastSixMonthsBuckets();
  const bucketMap = new Map(monthBuckets.map((b) => [b.month, b]));
  const currentMonthKey = monthBuckets[monthBuckets.length - 1]?.month;

  let totalRentalRevenue = 0;
  let totalGrossCollected = 0;
  let completedRevenue = 0;
  let activeEscrowRevenue = 0;
  let thisMonthRevenue = 0;

  const bookingCounts = {
    total: bookings.length,
    pendingPayment: 0,
    confirmed: 0,
    ongoing: 0,
    completed: 0,
    cancelled: 0,
    selfDrive: 0,
    withDriver: 0,
    awaitingDriverAssignment: 0,
  };

  const activeBookedVehicleIds = new Set();

  for (const booking of bookings) {
    if (booking.status === "pending_payment") bookingCounts.pendingPayment += 1;
    if (booking.status === "confirmed") bookingCounts.confirmed += 1;
    if (booking.status === "ongoing") bookingCounts.ongoing += 1;
    if (booking.status === "completed") bookingCounts.completed += 1;
    if (booking.status === "cancelled") bookingCounts.cancelled += 1;

    if (booking.rentalMode === "self_drive") bookingCounts.selfDrive += 1;
    if (booking.rentalMode === "with_driver") bookingCounts.withDriver += 1;

    if (
      ["confirmed", "ongoing"].includes(booking.status) &&
      booking.rentalMode === "with_driver" &&
      booking.driverAssignmentStatus !== "assigned"
    ) {
      bookingCounts.awaitingDriverAssignment += 1;
    }

    if (["confirmed", "ongoing"].includes(booking.status) && booking.vehicleId) {
      activeBookedVehicleIds.add(booking.vehicleId.toString());
    }

    const isPaidActive =
      booking.paymentStatus === "paid" &&
      ["confirmed", "ongoing", "completed"].includes(booking.status);

    if (isPaidActive) {
      const subtotal = Number(booking.pricing?.rentalSubtotal ?? 0);
      const totalPayable = Number(booking.pricing?.totalPayable ?? 0);
      totalRentalRevenue += subtotal;
      totalGrossCollected += totalPayable;

      if (booking.status === "completed") {
        completedRevenue += subtotal;
      } else {
        activeEscrowRevenue += subtotal;
      }

      const monthKey = booking.createdAt
        ? new Date(booking.createdAt).toISOString().slice(0, 7)
        : "";
      if (monthKey === currentMonthKey) {
        thisMonthRevenue += subtotal;
      }
      const bucket = bucketMap.get(monthKey);
      if (bucket) {
        bucket.revenue += subtotal;
        bucket.bookingsCount += 1;
      }
    }
  }

  const refundedAmount = refunds
    .filter((r) => r.status !== "failed")
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);

  const categoryMap = new Map();
  let approvedVehicles = 0;
  let pendingVehicles = 0;
  let rejectedVehicles = 0;
  let activeVehicles = 0;
  let inactiveVehicles = 0;
  let featuredVehicles = 0;
  let availableApprovedVehicles = 0;

  for (const v of vehicles) {
    if (v.approvalStatus === "approved") approvedVehicles += 1;
    else if (v.approvalStatus === "rejected") rejectedVehicles += 1;
    else pendingVehicles += 1;

    if (v.isActive) activeVehicles += 1;
    else inactiveVehicles += 1;

    if (v.isFeatured) featuredVehicles += 1;

    if (
      v.approvalStatus === "approved" &&
      v.isActive &&
      !activeBookedVehicleIds.has(v._id.toString())
    ) {
      availableApprovedVehicles += 1;
    }

    const catKey = v.category || "Other";
    const entry = categoryMap.get(catKey) || {
      category: catKey,
      total: 0,
      approved: 0,
    };
    entry.total += 1;
    if (v.approvalStatus === "approved" && v.isActive) {
      entry.approved += 1;
    }
    categoryMap.set(catKey, entry);
  }

  const driverStats = {
    total: drivers.length,
    approved: drivers.filter((d) => d.verificationStatus === "approved").length,
    pending: drivers.filter((d) => d.verificationStatus === "pending").length,
    rejected: drivers.filter((d) => d.verificationStatus === "rejected").length,
    available: drivers.filter(
      (d) => d.verificationStatus === "approved" && d.isAvailable
    ).length,
  };

  const totalReviews = reviews.length;
  const averageRating =
    totalReviews > 0
      ? Number(
          (
            reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) /
            totalReviews
          ).toFixed(1)
        )
      : vehicles.length > 0
      ? Number(
          (
            vehicles.reduce((sum, v) => sum + Number(v.rating || 0), 0) /
            vehicles.length
          ).toFixed(1)
        )
      : 0;

  const recentBookings = bookings.slice(0, 8).map((booking) => {
    const safe = booking.toSafeObject();
    return {
      id: safe.id,
      bookingCode: safe.bookingCode,
      vehicleName: `${safe.vehicleSnapshot?.brand || ""} ${
        safe.vehicleSnapshot?.name || ""
      }`.trim(),
      category: safe.vehicleSnapshot?.category || "",
      city: safe.vehicleSnapshot?.city || "",
      rentalMode: safe.rentalMode,
      pickupDate: safe.pickupDate,
      pickupTime: safe.pickupTime,
      returnDate: safe.returnDate,
      returnTime: safe.returnTime,
      pickupLocation: safe.pickupLocation,
      status: safe.status,
      paymentStatus: safe.paymentStatus,
      driverAssignmentStatus: safe.driverAssignmentStatus,
      rentalSubtotal: safe.pricing?.rentalSubtotal ?? 0,
      totalPayable: safe.pricing?.totalPayable ?? 0,
      createdAt: safe.createdAt,
    };
  });

  const safeVendor = vendor.toSafeObject();
  const safeKyc = kyc ? kyc.toSafeObject() : null;

  return {
    currency: {
      code: config?.currencyCode || "INR",
      symbol: config?.currencySymbol || "₹",
    },
    vendor: {
      id: safeVendor.id,
      businessName: safeVendor.businessName,
      registrationType: safeVendor.registrationType,
      approvalStatus: safeVendor.approvalStatus,
      city: safeVendor.city,
      state: safeVendor.state,
      kycOverallStatus: safeKyc?.overallStatus || "not_submitted",
      identityStatus: safeKyc?.identityStatus || "pending",
      businessDocStatus:
        safeKyc?.businessDocStatus ||
        (safeVendor.registrationType === "company" ? "pending" : "not_applicable"),
    },
    revenue: {
      totalRentalRevenue,
      totalGrossCollected,
      completedRevenue,
      activeEscrowRevenue,
      thisMonthRevenue,
      refundedAmount,
      monthlyTrend: monthBuckets,
    },
    bookings: bookingCounts,
    recentBookings,
    fleet: {
      totalVehicles: vehicles.length,
      approvedVehicles,
      pendingVehicles,
      rejectedVehicles,
      activeVehicles,
      inactiveVehicles,
      featuredVehicles,
      currentlyBookedVehicles: activeBookedVehicleIds.size,
      availableVehicles: availableApprovedVehicles,
      drivers: driverStats,
      rating: {
        average: averageRating,
        reviewsCount: totalReviews,
      },
      byCategory: Array.from(categoryMap.values()),
      vehicles: vehicles.slice(0, 12).map((v) => ({
        id: v._id.toString(),
        brand: v.brand,
        name: v.name,
        year: v.year,
        category: v.category,
        city: v.city,
        dailyPrice: v.dailyPrice,
        approvalStatus: v.approvalStatus,
        isActive: Boolean(v.isActive),
        rating: v.rating || 0,
        reviewsCount: v.reviewsCount || 0,
        rentalModes: v.rentalModes || [],
      })),
    },
  };
}
