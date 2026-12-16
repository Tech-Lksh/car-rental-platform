import Booking from "../bookings/booking.model.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import Driver from "../drivers/driver.model.js";
import KycRecord from "../kyc/kyc.model.js";
import Refund from "../payments/refund.model.js";
import Review from "../reviews/review.model.js";
import SupportTicket from "../support/supportTicket.model.js";
import User from "../users/user.model.js";
import Vehicle from "../vehicles/vehicle.model.js";
import VehicleDocument from "../vehicles/vehicleDocument.model.js";
import VehicleMaintenance from "../vehicles/vehicleMaintenance.model.js";
import Vendor from "../vendors/vendor.model.js";
import VendorKyc from "../vendors/vendorKyc.model.js";
import VendorPayout from "../vendors/vendorPayout.model.js";
import { resolveEffectiveCommissionPercent } from "./adminCommission.service.js";

function buildMonthBuckets(monthsCount) {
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
      grossBookingValue: 0,
      platformCommission: 0,
      netVendorShare: 0,
      bookingsCount: 0,
      newUsersCount: 0,
    });
  }
  return buckets;
}

export async function getAdminDashboardStats(query = {}) {
  const months = Number(query.months || 6);

  const [
    config,
    users,
    vendors,
    vendorKycs,
    customerKycs,
    vehicles,
    vehicleDocs,
    activeMaintenance,
    drivers,
    bookings,
    refunds,
    payouts,
    supportTickets,
    reviews,
  ] = await Promise.all([
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
    User.find().select("role verified isBlocked createdAt").lean(),
    Vendor.find().select("businessName city registrationType approvalStatus isActive"),
    VendorKyc.find().select("overallStatus").lean(),
    KycRecord.find().select("status").lean(),
    Vehicle.find().select("vendorId vendorName category city dailyPrice approvalStatus isActive").lean(),
    VehicleDocument.find().select("overallStatus").lean(),
    VehicleMaintenance.find({ status: { $in: ["scheduled", "in_progress"] } })
      .select("vehicleId")
      .lean(),
    Driver.find().select("verificationStatus isAvailable isActive").lean(),
    Booking.find().sort({ createdAt: -1 }),
    Refund.find().select("amount status").lean(),
    VendorPayout.find().select("amount status").lean(),
    SupportTicket.find().select("status priority").lean(),
    Review.find().select("status isReported").lean(),
  ]);

  const currency = {
    code: config?.currencyCode || "INR",
    symbol: config?.currencySymbol || "₹",
  };
  const commissionPercent = Number(config?.vendorCommissionPercent ?? 15);

  const monthBuckets = buildMonthBuckets(months);
  const bucketMap = new Map(monthBuckets.map((b) => [b.month, b]));
  const currentMonthKey = monthBuckets[monthBuckets.length - 1]?.month || "";

  const userStats = {
    total: users.length,
    customers: 0,
    vendors: 0,
    admins: 0,
    verified: 0,
    blocked: 0,
  };

  for (const u of users) {
    if (u.role === "customer") userStats.customers += 1;
    else if (u.role === "vendor") userStats.vendors += 1;
    else if (u.role === "admin") userStats.admins += 1;
    if (u.verified) userStats.verified += 1;
    if (u.isBlocked) userStats.blocked += 1;

    const uMonth = u.createdAt ? new Date(u.createdAt).toISOString().slice(0, 7) : "";
    if (bucketMap.has(uMonth)) {
      bucketMap.get(uMonth).newUsersCount += 1;
    }
  }

  const vendorStats = {
    total: vendors.length,
    approved: 0,
    pending: 0,
    rejected: 0,
    suspended: 0,
    individual: 0,
    company: 0,
  };
  const vendorPerfMap = new Map();

  for (const v of vendors) {
    const idStr = v._id.toString();
    vendorPerfMap.set(idStr, {
      vendorId: idStr,
      businessName: v.businessName,
      city: v.city,
      approvalStatus: v.approvalStatus,
      carsCount: 0,
      bookingsCount: 0,
      grossRevenue: 0,
    });
    if (v.approvalStatus === "approved") vendorStats.approved += 1;
    else if (v.approvalStatus === "rejected") vendorStats.rejected += 1;
    else if (v.approvalStatus === "suspended") vendorStats.suspended += 1;
    else vendorStats.pending += 1;

    if (v.registrationType === "company") vendorStats.company += 1;
    else vendorStats.individual += 1;
  }

  const maintenanceVehicleIds = new Set(
    activeMaintenance.map((m) => m.vehicleId?.toString()).filter(Boolean)
  );

  const vehicleStats = {
    total: vehicles.length,
    approved: 0,
    pending: 0,
    rejected: 0,
    active: 0,
    inactive: 0,
    inMaintenance: maintenanceVehicleIds.size,
  };

  const categoryCountMap = new Map();
  const cityPerfMap = new Map();

  for (const car of vehicles) {
    if (car.approvalStatus === "approved") vehicleStats.approved += 1;
    else if (car.approvalStatus === "rejected") vehicleStats.rejected += 1;
    else vehicleStats.pending += 1;

    if (car.isActive) vehicleStats.active += 1;
    else vehicleStats.inactive += 1;

    const vId = car.vendorId?.toString();
    if (vId && vendorPerfMap.has(vId)) {
      vendorPerfMap.get(vId).carsCount += 1;
    }

    const cat = car.category || "Other";
    categoryCountMap.set(cat, (categoryCountMap.get(cat) || 0) + 1);

    const ct = car.city || "Other";
    if (!cityPerfMap.has(ct)) {
      cityPerfMap.set(ct, {
        city: ct,
        vehiclesCount: 0,
        bookingsCount: 0,
        grossRevenue: 0,
      });
    }
    cityPerfMap.get(ct).vehiclesCount += 1;
  }

  const driverStats = {
    total: drivers.length,
    approved: drivers.filter((d) => d.verificationStatus === "approved").length,
    pending: drivers.filter((d) => d.verificationStatus === "pending").length,
    rejected: drivers.filter((d) => d.verificationStatus === "rejected").length,
    available: drivers.filter(
      (d) => d.verificationStatus === "approved" && d.isAvailable && d.isActive
    ).length,
  };

  const bookingStats = {
    total: bookings.length,
    pendingPayment: 0,
    confirmed: 0,
    ongoing: 0,
    completed: 0,
    cancelled: 0,
    selfDrive: 0,
    withDriver: 0,
    avgBookingValue: 0,
  };

  const financials = {
    totalGrossCustomerPaid: 0,
    totalRentalGross: 0,
    totalPlatformCommission: 0,
    totalPlatformFeesCollected: 0,
    totalPlatformRevenue: 0,
    totalGstCollected: 0,
    totalVendorNetEarnings: 0,
    thisMonthGross: 0,
    totalRefundsProcessed: 0,
    totalPayoutsSettled: 0,
    totalPayoutsPending: 0,
  };

  let paidActiveCount = 0;

  for (const booking of bookings) {
    if (booking.status === "pending_payment") bookingStats.pendingPayment += 1;
    else if (booking.status === "confirmed") bookingStats.confirmed += 1;
    else if (booking.status === "ongoing") bookingStats.ongoing += 1;
    else if (booking.status === "completed") bookingStats.completed += 1;
    else if (booking.status === "cancelled") bookingStats.cancelled += 1;

    if (booking.rentalMode === "with_driver") bookingStats.withDriver += 1;
    else bookingStats.selfDrive += 1;

    const isPaidActive =
      booking.paymentStatus === "paid" &&
      ["confirmed", "ongoing", "completed"].includes(booking.status);

    if (!isPaidActive) continue;

    paidActiveCount += 1;
    const p = booking.pricing || {};
    const rentalAfterDiscount = Math.max(
      0,
      Number(p.rentalAmount || 0) - Number(p.discountAmount || 0)
    );
    const dropoffFee = Number(p.extraCharges?.differentDropoffFee || 0);
    const addOnsTotal = Number(p.extraCharges?.addOnsTotal || 0);
    const extraDeducted = Number(booking.tripTimeline?.extraChargesDeducted || 0);

    const vendorGross = rentalAfterDiscount + dropoffFee + addOnsTotal + extraDeducted;
    const effectiveCommissionPercent = resolveEffectiveCommissionPercent(config, {
      vendorId: booking.vendorId,
      category: booking.vehicleSnapshot?.category,
    });
    const commission = Math.round((vendorGross * effectiveCommissionPercent) / 100);
    const vendorNet = Math.max(0, vendorGross - commission);
    const platformFee = Number(p.platformFee ?? p.extraCharges?.platformFee ?? 0);
    const gst = Number(p.taxAmount || 0);
    const customerPaid = Number(p.totalPayable || 0);

    financials.totalGrossCustomerPaid += customerPaid;
    financials.totalRentalGross += vendorGross;
    financials.totalPlatformCommission += commission;
    financials.totalPlatformFeesCollected += platformFee;
    financials.totalGstCollected += gst;
    financials.totalVendorNetEarnings += vendorNet;

    const mKey = booking.createdAt
      ? new Date(booking.createdAt).toISOString().slice(0, 7)
      : "";
    if (mKey === currentMonthKey) {
      financials.thisMonthGross += customerPaid;
    }

    const bucket = bucketMap.get(mKey);
    if (bucket) {
      bucket.grossBookingValue += customerPaid;
      bucket.platformCommission += commission + platformFee;
      bucket.netVendorShare += vendorNet;
      bucket.bookingsCount += 1;
    }

    const ct = booking.vehicleSnapshot?.city || "Other";
    if (!cityPerfMap.has(ct)) {
      cityPerfMap.set(ct, {
        city: ct,
        vehiclesCount: 0,
        bookingsCount: 0,
        grossRevenue: 0,
      });
    }
    cityPerfMap.get(ct).bookingsCount += 1;
    cityPerfMap.get(ct).grossRevenue += customerPaid;

    const vId = booking.vendorId?.toString();
    if (vId && vendorPerfMap.has(vId)) {
      const vp = vendorPerfMap.get(vId);
      vp.bookingsCount += 1;
      vp.grossRevenue += customerPaid;
    }
  }

  financials.totalPlatformRevenue =
    financials.totalPlatformCommission + financials.totalPlatformFeesCollected;

  bookingStats.avgBookingValue =
    paidActiveCount > 0
      ? Math.round(financials.totalGrossCustomerPaid / paidActiveCount)
      : 0;

  financials.totalRefundsProcessed = refunds
    .filter((r) => r.status === "processed")
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);

  let pendingPayoutRequests = 0;
  for (const po of payouts) {
    if (po.status === "settled") {
      financials.totalPayoutsSettled += Number(po.amount || 0);
    } else if (po.status === "requested" || po.status === "processing") {
      financials.totalPayoutsPending += Number(po.amount || 0);
      pendingPayoutRequests += 1;
    }
  }

  const moderationQueue = {
    pendingVendorKyc: vendorKycs.filter((k) =>
      ["pending", "under_review"].includes(k.overallStatus)
    ).length,
    pendingVendorApprovals: vendorStats.pending,
    pendingCarApprovals: vehicleStats.pending,
    pendingCarDocs: vehicleDocs.filter((d) =>
      ["pending", "under_review"].includes(d.overallStatus)
    ).length,
    pendingCustomerKyc: customerKycs.filter((k) => k.status === "pending").length,
    pendingDrivers: driverStats.pending,
    pendingPayoutRequests,
    pendingRefunds: refunds.filter((r) =>
      ["requested", "approved", "processing", "failed"].includes(r.status)
    ).length,
    reportedReviews: reviews.filter(
      (r) => r.isReported && r.status === "published"
    ).length,
    openSupportTickets: supportTickets.filter((t) =>
      ["open", "in_progress"].includes(t.status)
    ).length,
  };
  moderationQueue.totalActionablePending =
    moderationQueue.pendingVendorKyc +
    moderationQueue.pendingVendorApprovals +
    moderationQueue.pendingCarApprovals +
    moderationQueue.pendingCarDocs +
    moderationQueue.pendingCustomerKyc +
    moderationQueue.pendingDrivers +
    moderationQueue.pendingPayoutRequests +
    moderationQueue.pendingRefunds +
    moderationQueue.reportedReviews +
    moderationQueue.openSupportTickets;

  const recentBookings = bookings.slice(0, 10).map((b) => {
    const safe = b.toSafeObject();
    return {
      id: safe.id,
      bookingCode: safe.bookingCode,
      vehicleName: `${safe.vehicleSnapshot?.brand || ""} ${
        safe.vehicleSnapshot?.name || ""
      }`.trim(),
      vendorName: safe.vehicleSnapshot?.vendorName || "",
      city: safe.vehicleSnapshot?.city || "",
      rentalMode: safe.rentalMode,
      pickupDate: safe.pickupDate,
      returnDate: safe.returnDate,
      status: safe.status,
      paymentStatus: safe.paymentStatus,
      totalPayable: Number(safe.pricing?.totalPayable || 0),
      createdAt: safe.createdAt,
    };
  });

  const topCategories = Array.from(categoryCountMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const topCities = Array.from(cityPerfMap.values()).sort(
    (a, b) => b.grossRevenue - a.grossRevenue || b.vehiclesCount - a.vehiclesCount
  );

  const topVendors = Array.from(vendorPerfMap.values())
    .sort((a, b) => b.grossRevenue - a.grossRevenue || b.carsCount - a.carsCount)
    .slice(0, 10);

  return {
    currency,
    commissionPercent,
    months,
    financials,
    users: userStats,
    vendors: vendorStats,
    vehicles: vehicleStats,
    drivers: driverStats,
    bookings: bookingStats,
    moderationQueue,
    monthlyTrend: monthBuckets,
    topCategories,
    topCities,
    topVendors,
    recentBookings,
  };
}
