import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import KycRecord from "../kyc/kyc.model.js";
import SupportTicket from "../support/supportTicket.model.js";
import User from "../users/user.model.js";
import Vendor from "../vendors/vendor.model.js";

export async function listUsersForAdmin(query = {}) {
  const [users, kycs, vendors, bookingAgg] = await Promise.all([
    User.find().sort({ createdAt: -1 }),
    KycRecord.find().select("userId status").lean(),
    Vendor.find().select("userId businessName approvalStatus registrationType isActive").lean(),
    Booking.aggregate([
      {
        $group: {
          _id: "$userId",
          bookingsCount: { $sum: 1 },
          totalSpent: {
            $sum: {
              $cond: [
                { $eq: ["$paymentStatus", "paid"] },
                { $ifNull: ["$pricing.totalPayable", 0] },
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const kycByUser = new Map(kycs.map((k) => [k.userId.toString(), k.status]));
  const vendorByUser = new Map(
    vendors.map((v) => [
      v.userId.toString(),
      {
        id: v._id.toString(),
        businessName: v.businessName,
        approvalStatus: v.approvalStatus,
        registrationType: v.registrationType,
        isActive: Boolean(v.isActive),
      },
    ])
  );
  const bookingStatsByUser = new Map(
    bookingAgg.map((b) => [
      b._id?.toString(),
      {
        bookingsCount: b.bookingsCount || 0,
        totalSpent: b.totalSpent || 0,
      },
    ])
  );

  const summary = {
    total: 0,
    customers: 0,
    vendors: 0,
    admins: 0,
    active: 0,
    blocked: 0,
    verified: 0,
  };

  const enriched = users.map((u) => {
    const safe = u.toSafeObject();
    summary.total += 1;
    if (safe.role === "customer") summary.customers += 1;
    else if (safe.role === "vendor") summary.vendors += 1;
    else if (safe.role === "admin") summary.admins += 1;
    if (safe.isBlocked) summary.blocked += 1;
    else summary.active += 1;
    if (safe.verified) summary.verified += 1;

    const bStats = bookingStatsByUser.get(safe.id) || {
      bookingsCount: 0,
      totalSpent: 0,
    };

    return {
      ...safe,
      kycStatus: kycByUser.get(safe.id) || "not_submitted",
      vendorProfile: vendorByUser.get(safe.id) || null,
      bookingsCount: bStats.bookingsCount,
      totalSpent: bStats.totalSpent,
    };
  });

  const roleFilter = query.role || "all";
  const statusFilter = query.status || "all";
  const searchLower = String(query.search || "").trim().toLowerCase();

  const filtered = enriched.filter((item) => {
    if (roleFilter !== "all" && item.role !== roleFilter) return false;
    if (statusFilter === "active" && item.isBlocked) return false;
    if (statusFilter === "blocked" && !item.isBlocked) return false;
    if (statusFilter === "verified" && !item.verified) return false;
    if (statusFilter === "unverified" && item.verified) return false;

    if (searchLower) {
      const haystack = [
        item.fullName,
        item.email,
        item.phone,
        item.city,
        item.vendorProfile?.businessName || "",
        item.id,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(searchLower)) return false;
    }
    return true;
  });

  return { users: filtered, summary };
}

export async function getUserDetailsForAdmin(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("User account not found", 404, "USER_NOT_FOUND");
  }

  const [kycDoc, vendorDoc, recentBookings, ticketsCount] = await Promise.all([
    KycRecord.findOne({ userId: user._id }),
    Vendor.findOne({ userId: user._id }),
    Booking.find({ userId: user._id }).sort({ createdAt: -1 }).limit(10),
    SupportTicket.countDocuments({ userId: user._id }),
  ]);

  return {
    user: user.toSafeObject(),
    kyc: kycDoc ? kycDoc.toSafeObject() : null,
    vendor: vendorDoc ? vendorDoc.toSafeObject() : null,
    ticketsCount,
    recentBookings: recentBookings.map((b) => {
      const safe = b.toSafeObject();
      return {
        id: safe.id,
        bookingCode: safe.bookingCode,
        vehicleName: `${safe.vehicleSnapshot?.brand || ""} ${
          safe.vehicleSnapshot?.name || ""
        }`.trim(),
        pickupDate: safe.pickupDate,
        returnDate: safe.returnDate,
        status: safe.status,
        paymentStatus: safe.paymentStatus,
        totalPayable: Number(safe.pricing?.totalPayable || 0),
      };
    }),
  };
}

export async function toggleUserBlockByAdmin(
  adminUserId,
  targetUserId,
  { isBlocked, reason }
) {
  if (adminUserId.toString() === targetUserId.toString()) {
    throw new AppError(
      "You cannot block your own administrator account",
      400,
      "CANNOT_BLOCK_SELF"
    );
  }

  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError("User account not found", 404, "USER_NOT_FOUND");
  }

  if (user.role === "admin") {
    throw new AppError(
      "Administrator accounts cannot be blocked here",
      403,
      "CANNOT_BLOCK_ADMIN"
    );
  }

  if (isBlocked) {
    user.isBlocked = true;
    user.blockedReason = reason || "Suspended by Administrator";
    user.blockedAt = new Date();
    user.tokenVersion += 1;
  } else {
    user.isBlocked = false;
    user.blockedReason = "";
    user.blockedAt = null;
  }

  await user.save();

  if (user.role === "vendor") {
    const vendor = await Vendor.findOne({ userId: user._id });
    if (vendor) {
      if (isBlocked) {
        vendor.isActive = false;
        await vendor.save();
      } else if (vendor.approvalStatus === "approved") {
        vendor.isActive = true;
        await vendor.save();
      }
    }
  }

  return user.toSafeObject();
}
