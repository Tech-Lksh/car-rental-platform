import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import Review from "../reviews/review.model.js";
import Vehicle from "../vehicles/vehicle.model.js";
import Vendor from "./vendor.model.js";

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
      grossRevenue: 0,
      commissionAmount: 0,
      netRevenue: 0,
      bookingsCount: 0,
      cancelledCount: 0,
      totalDaysRented: 0,
      avgBookingValue: 0,
    });
  }
  const windowStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (monthsCount - 1), 1)
  );
  return { buckets, windowStart };
}

function bookingVendorGross(safeBooking) {
  const pricing = safeBooking.pricing || {};
  const rentalAfterDiscount = Math.max(
    0,
    Number(pricing.rentalAmount || 0) - Number(pricing.discountAmount || 0)
  );
  const dropoffFee = Number(pricing.extraCharges?.differentDropoffFee || 0);
  const addOnsTotal = Number(pricing.extraCharges?.addOnsTotal || 0);
  const extraChargesDeducted = Number(
    safeBooking.tripTimeline?.extraChargesDeducted || 0
  );
  return rentalAfterDiscount + dropoffFee + addOnsTotal + extraChargesDeducted;
}

export async function getVendorAnalytics(userId, query = {}) {
  const months = Number(query.months || 12);
  const cityFilter =
    query.city && query.city.toLowerCase() !== "all" ? query.city.trim() : "";
  const categoryFilter =
    query.category && query.category.toLowerCase() !== "all"
      ? query.category.trim()
      : "";
  const rentalModeFilter =
    query.rentalMode && query.rentalMode !== "all" ? query.rentalMode : "";

  const [vendor, config] = await Promise.all([
    Vendor.findOne({ userId }).lean(),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const commissionPercent = Number(config?.vendorCommissionPercent ?? 15);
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

  const availableCities = Array.from(
    new Set(vehicles.map((v) => v.city).filter(Boolean))
  ).sort();
  const availableCategories = Array.from(
    new Set(vehicles.map((v) => v.category).filter(Boolean))
  ).sort();

  const filteredVehicles = vehicles.filter((v) => {
    if (cityFilter && (v.city || "").toLowerCase() !== cityFilter.toLowerCase()) {
      return false;
    }
    if (
      categoryFilter &&
      (v.category || "").toLowerCase() !== categoryFilter.toLowerCase()
    ) {
      return false;
    }
    return true;
  });

  const allVehicleIds = vehicles.map((v) => v._id);
  const vehicleById = new Map(vehicles.map((v) => [v._id.toString(), v]));

  const { buckets, windowStart } = buildMonthWindow(months);
  const monthBucketMap = new Map(buckets.map((b) => [b.month, b]));

  const bookingOr = [
    { vendorUserId: userId },
    { vendorId: vendor._id },
    { "vehicleSnapshot.vendorName": vendor.businessName },
  ];
  if (allVehicleIds.length > 0) {
    bookingOr.push({ vehicleId: { $in: allVehicleIds } });
  }

  const bookingFilter = {
    $or: bookingOr,
    createdAt: { $gte: windowStart },
    status: { $in: ["confirmed", "ongoing", "completed", "cancelled"] },
  };
  if (rentalModeFilter) {
    bookingFilter.rentalMode = rentalModeFilter;
  }

  const [bookings, reviews] = await Promise.all([
    Booking.find(bookingFilter).sort({ createdAt: 1 }),
    allVehicleIds.length > 0
      ? Review.find({
          vehicleId: { $in: allVehicleIds },
          status: "published",
        })
          .select("vehicleId rating")
          .lean()
      : [],
  ]);

  const reviewStatsByVehicle = new Map();
  for (const rev of reviews) {
    const vId = rev.vehicleId?.toString();
    if (!vId) continue;
    const entry = reviewStatsByVehicle.get(vId) || { sum: 0, count: 0 };
    entry.sum += Number(rev.rating || 0);
    entry.count += 1;
    reviewStatsByVehicle.set(vId, entry);
  }

  const carStatsMap = new Map();
  for (const v of filteredVehicles) {
    const vId = v._id.toString();
    const rev = reviewStatsByVehicle.get(vId);
    const avgRating =
      rev && rev.count > 0
        ? Number((rev.sum / rev.count).toFixed(1))
        : Number(v.rating || 0);
    carStatsMap.set(vId, {
      vehicleId: vId,
      brand: v.brand,
      name: v.name,
      year: v.year,
      category: v.category,
      city: v.city,
      registrationNumber: v.registrationNumber || "",
      dailyPrice: Number(v.dailyPrice || 0),
      isActive: Boolean(v.isActive),
      approvalStatus: v.approvalStatus,
      bookingsCount: 0,
      completedTripsCount: 0,
      cancelledTripsCount: 0,
      totalDaysRented: 0,
      grossRevenue: 0,
      commissionAmount: 0,
      netRevenue: 0,
      avgRating,
      reviewsCount: rev ? rev.count : Number(v.reviewsCount || 0),
      utilizationPercent: 0,
      shareOfBookingsPercent: 0,
    });
  }

  const categoryMap = new Map();
  for (const v of filteredVehicles) {
    const cat = v.category || "Other";
    if (!categoryMap.has(cat)) {
      categoryMap.set(cat, {
        category: cat,
        vehiclesCount: 0,
        bookingsCount: 0,
        totalDaysRented: 0,
        grossRevenue: 0,
        netRevenue: 0,
        sharePercent: 0,
      });
    }
    categoryMap.get(cat).vehiclesCount += 1;
  }

  const cityMap = new Map();
  const modeTotals = {
    selfDrive: { bookingsCount: 0, totalDaysRented: 0, grossRevenue: 0, sharePercent: 0 },
    withDriver: { bookingsCount: 0, totalDaysRented: 0, grossRevenue: 0, sharePercent: 0 },
  };

  let totalBookings = 0;
  let totalDaysRented = 0;
  let totalGrossRevenue = 0;
  let totalCommission = 0;
  let totalNetRevenue = 0;
  const windowCapacityDays = Math.max(1, months * 30);

  for (const booking of bookings) {
    const safe = booking.toSafeObject();
    const vId = safe.vehicleId || safe.vehicleSnapshot?.id || "";
    const vehicleDoc = vehicleById.get(vId);
    const snapCity = safe.vehicleSnapshot?.city || vehicleDoc?.city || "";
    const snapCat = safe.vehicleSnapshot?.category || vehicleDoc?.category || "Other";

    if (cityFilter && snapCity.toLowerCase() !== cityFilter.toLowerCase()) {
      continue;
    }
    if (categoryFilter && snapCat.toLowerCase() !== categoryFilter.toLowerCase()) {
      continue;
    }

    const monthKey = safe.createdAt
      ? new Date(safe.createdAt).toISOString().slice(0, 7)
      : "";
    const monthBucket = monthBucketMap.get(monthKey);

    if (safe.status === "cancelled") {
      if (monthBucket) monthBucket.cancelledCount += 1;
      if (carStatsMap.has(vId)) {
        carStatsMap.get(vId).cancelledTripsCount += 1;
      }
      continue;
    }

    if (safe.paymentStatus !== "paid") {
      continue;
    }

    const gross = bookingVendorGross(safe);
    const commission = Math.round((gross * commissionPercent) / 100);
    const net = Math.max(0, gross - commission);
    const days = Number(safe.billableDays || 1);

    totalBookings += 1;
    totalDaysRented += days;
    totalGrossRevenue += gross;
    totalCommission += commission;
    totalNetRevenue += net;

    if (monthBucket) {
      monthBucket.grossRevenue += gross;
      monthBucket.commissionAmount += commission;
      monthBucket.netRevenue += net;
      monthBucket.bookingsCount += 1;
      monthBucket.totalDaysRented += days;
    }

    if (!carStatsMap.has(vId)) {
      carStatsMap.set(vId, {
        vehicleId: vId,
        brand: safe.vehicleSnapshot?.brand || "",
        name: safe.vehicleSnapshot?.name || "Vehicle",
        year: safe.vehicleSnapshot?.year || "",
        category: snapCat,
        city: snapCity,
        registrationNumber: safe.vehicleSnapshot?.registrationNumber || "",
        dailyPrice: Number(safe.pricing?.dailyRate || 0),
        isActive: true,
        approvalStatus: "approved",
        bookingsCount: 0,
        completedTripsCount: 0,
        cancelledTripsCount: 0,
        totalDaysRented: 0,
        grossRevenue: 0,
        commissionAmount: 0,
        netRevenue: 0,
        avgRating: 0,
        reviewsCount: 0,
        utilizationPercent: 0,
        shareOfBookingsPercent: 0,
      });
    }

    const carEntry = carStatsMap.get(vId);
    carEntry.bookingsCount += 1;
    if (safe.status === "completed") carEntry.completedTripsCount += 1;
    carEntry.totalDaysRented += days;
    carEntry.grossRevenue += gross;
    carEntry.commissionAmount += commission;
    carEntry.netRevenue += net;

    if (!categoryMap.has(snapCat)) {
      categoryMap.set(snapCat, {
        category: snapCat,
        vehiclesCount: 0,
        bookingsCount: 0,
        totalDaysRented: 0,
        grossRevenue: 0,
        netRevenue: 0,
        sharePercent: 0,
      });
    }
    const catEntry = categoryMap.get(snapCat);
    catEntry.bookingsCount += 1;
    catEntry.totalDaysRented += days;
    catEntry.grossRevenue += gross;
    catEntry.netRevenue += net;

    const cityKey = snapCity || "Other";
    const cityEntry = cityMap.get(cityKey) || {
      city: cityKey,
      bookingsCount: 0,
      totalDaysRented: 0,
      grossRevenue: 0,
      netRevenue: 0,
    };
    cityEntry.bookingsCount += 1;
    cityEntry.totalDaysRented += days;
    cityEntry.grossRevenue += gross;
    cityEntry.netRevenue += net;
    cityMap.set(cityKey, cityEntry);

    if (safe.rentalMode === "with_driver") {
      modeTotals.withDriver.bookingsCount += 1;
      modeTotals.withDriver.totalDaysRented += days;
      modeTotals.withDriver.grossRevenue += gross;
    } else {
      modeTotals.selfDrive.bookingsCount += 1;
      modeTotals.selfDrive.totalDaysRented += days;
      modeTotals.selfDrive.grossRevenue += gross;
    }
  }

  for (const b of buckets) {
    b.avgBookingValue =
      b.bookingsCount > 0 ? Math.round(b.grossRevenue / b.bookingsCount) : 0;
  }

  const currentMonthBucket = buckets[buckets.length - 1] || { grossRevenue: 0 };
  const previousMonthBucket = buckets[buckets.length - 2] || { grossRevenue: 0 };
  const revenueGrowthPercent =
    previousMonthBucket.grossRevenue > 0
      ? Number(
          (
            ((currentMonthBucket.grossRevenue - previousMonthBucket.grossRevenue) /
              previousMonthBucket.grossRevenue) *
            100
          ).toFixed(1)
        )
      : currentMonthBucket.grossRevenue > 0
      ? 100
      : 0;

  let peakMonth = null;
  for (const b of buckets) {
    if (!peakMonth || b.grossRevenue > peakMonth.grossRevenue) {
      peakMonth = {
        month: b.month,
        label: b.label,
        grossRevenue: b.grossRevenue,
        bookingsCount: b.bookingsCount,
      };
    }
  }

  const mostRentedCars = Array.from(carStatsMap.values())
    .map((car) => ({
      ...car,
      utilizationPercent: Math.min(
        100,
        Math.round((car.totalDaysRented / windowCapacityDays) * 100)
      ),
      shareOfBookingsPercent:
        totalBookings > 0
          ? Number(((car.bookingsCount / totalBookings) * 100).toFixed(1))
          : 0,
    }))
    .sort(
      (a, b) =>
        b.bookingsCount - a.bookingsCount ||
        b.totalDaysRented - a.totalDaysRented ||
        b.grossRevenue - a.grossRevenue
    );

  const byCategory = Array.from(categoryMap.values())
    .map((cat) => ({
      ...cat,
      sharePercent:
        totalGrossRevenue > 0
          ? Number(((cat.grossRevenue / totalGrossRevenue) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.grossRevenue - a.grossRevenue);

  const byCity = Array.from(cityMap.values()).sort(
    (a, b) => b.grossRevenue - a.grossRevenue
  );

  modeTotals.selfDrive.sharePercent =
    totalBookings > 0
      ? Number(((modeTotals.selfDrive.bookingsCount / totalBookings) * 100).toFixed(1))
      : 0;
  modeTotals.withDriver.sharePercent =
    totalBookings > 0
      ? Number(((modeTotals.withDriver.bookingsCount / totalBookings) * 100).toFixed(1))
      : 0;

  return {
    currency,
    commissionPercent,
    filters: {
      months,
      city: cityFilter || "all",
      category: categoryFilter || "all",
      rentalMode: rentalModeFilter || "all",
    },
    filterOptions: {
      cities: availableCities,
      categories: availableCategories,
    },
    summary: {
      fleetSize: filteredVehicles.length,
      totalBookings,
      totalDaysRented,
      totalGrossRevenue,
      totalCommission,
      totalNetRevenue,
      avgBookingValue:
        totalBookings > 0 ? Math.round(totalGrossRevenue / totalBookings) : 0,
      avgTripDays:
        totalBookings > 0
          ? Number((totalDaysRented / totalBookings).toFixed(1))
          : 0,
      currentMonthRevenue: currentMonthBucket.grossRevenue,
      previousMonthRevenue: previousMonthBucket.grossRevenue,
      revenueGrowthPercent,
      peakMonth,
      topCar: mostRentedCars.find((c) => c.bookingsCount > 0) || mostRentedCars[0] || null,
    },
    monthlyRevenue: buckets,
    mostRentedCars,
    byCategory,
    byCity,
    byRentalMode: modeTotals,
  };
}
