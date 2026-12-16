import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import Driver from "../drivers/driver.model.js";
import { verifyDriverByAdmin as verifyDriverRecord } from "../drivers/driver.service.js";
import { createNotification } from "../notifications/notification.service.js";
import Vendor from "../vendors/vendor.model.js";

export async function listDriversForAdmin(query = {}) {
  const filter = {};
  if (query.verificationStatus && query.verificationStatus !== "all") {
    filter.verificationStatus = query.verificationStatus;
  }
  if (query.activeState === "active") {
    filter.isActive = true;
  } else if (query.activeState === "inactive") {
    filter.isActive = false;
  }

  const [drivers, allDrivers, vendors, bookingAgg] = await Promise.all([
    Driver.find(filter)
      .populate("vendorUserId", "fullName email phone")
      .sort({ createdAt: -1 }),
    Driver.find().select(
      "verificationStatus isActive isAvailable licenseExpiryDate"
    ),
    Vendor.find().select("userId businessName city approvalStatus").lean(),
    Booking.aggregate([
      { $match: { driverId: { $ne: null } } },
      {
        $group: {
          _id: "$driverId",
          totalTrips: { $sum: 1 },
          activeTrips: {
            $sum: {
              $cond: [{ $in: ["$status", ["confirmed", "ongoing"]] }, 1, 0],
            },
          },
          completedTrips: {
            $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const vendorByUserId = new Map(
    vendors.map((v) => [
      v.userId?.toString(),
      {
        id: v._id.toString(),
        businessName: v.businessName,
        city: v.city,
        approvalStatus: v.approvalStatus,
      },
    ])
  );

  const tripStatsByDriverId = new Map(
    bookingAgg.map((b) => [
      b._id.toString(),
      {
        totalTrips: b.totalTrips || 0,
        activeTrips: b.activeTrips || 0,
        completedTrips: b.completedTrips || 0,
      },
    ])
  );

  const summary = {
    total: allDrivers.length,
    pending: 0,
    approved: 0,
    rejected: 0,
    active: 0,
    inactive: 0,
    available: 0,
    expiredLicenseCount: 0,
  };

  for (const row of allDrivers) {
    const safeRow = row.toSafeObject();
    if (safeRow.verificationStatus === "pending") summary.pending += 1;
    else if (safeRow.verificationStatus === "approved") summary.approved += 1;
    else if (safeRow.verificationStatus === "rejected") summary.rejected += 1;

    if (safeRow.isActive) summary.active += 1;
    else summary.inactive += 1;

    if (safeRow.verificationStatus === "approved" && safeRow.isActive && safeRow.isAvailable) {
      summary.available += 1;
    }
    if (!safeRow.licenseValid) summary.expiredLicenseCount += 1;
  }

  let serialized = drivers.map((d) => {
    const safe = d.toSafeObject();
    const vendorUserDoc =
      d.vendorUserId &&
      typeof d.vendorUserId === "object" &&
      typeof d.vendorUserId.toSafeObject === "function"
        ? d.vendorUserId.toSafeObject()
        : null;
    const vendorUserIdStr = vendorUserDoc?.id || safe.vendorUserId;
    const vendorProfile = vendorByUserId.get(vendorUserIdStr) || null;
    const tripStats = tripStatsByDriverId.get(safe.id) || {
      totalTrips: 0,
      activeTrips: 0,
      completedTrips: 0,
    };

    return {
      ...safe,
      vendorUserId: vendorUserIdStr,
      vendorUser: vendorUserDoc
        ? {
            id: vendorUserDoc.id,
            fullName: vendorUserDoc.fullName,
            email: vendorUserDoc.email,
            phone: vendorUserDoc.phone,
          }
        : null,
      vendorProfile,
      tripStats,
    };
  });

  if (query.licenseState === "valid") {
    serialized = serialized.filter((item) => item.licenseValid);
  } else if (query.licenseState === "expired") {
    serialized = serialized.filter((item) => !item.licenseValid);
  }

  const searchLower = String(query.search || "").trim().toLowerCase();
  if (searchLower) {
    serialized = serialized.filter((item) => {
      const haystack = [
        item.fullName,
        item.phone,
        item.licenseNumber,
        item.issuingState,
        item.vendorName,
        item.vendorProfile?.businessName,
        item.vendorProfile?.city,
        item.vendorUser?.fullName,
        item.vendorUser?.email,
        ...(item.languages || []),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(searchLower);
    });
  }

  return {
    drivers: serialized,
    summary,
  };
}

export async function getDriverDetailsForAdmin(driverId) {
  const driver = await Driver.findById(driverId).populate(
    "vendorUserId",
    "fullName email phone"
  );
  if (!driver) {
    throw new AppError("Driver record not found", 404, "DRIVER_NOT_FOUND");
  }

  const safeDriver = driver.toSafeObject();
  const vendorUserDoc =
    driver.vendorUserId &&
    typeof driver.vendorUserId === "object" &&
    typeof driver.vendorUserId.toSafeObject === "function"
      ? driver.vendorUserId.toSafeObject()
      : null;
  const vendorUserIdStr = vendorUserDoc?.id || safeDriver.vendorUserId;

  const [vendorDoc, assignedBookings] = await Promise.all([
    Vendor.findOne({ userId: vendorUserIdStr }),
    Booking.find({ driverId: driver._id })
      .sort({ createdAt: -1 })
      .limit(12),
  ]);

  return {
    driver: safeDriver,
    vendorUser: vendorUserDoc,
    vendorProfile: vendorDoc ? vendorDoc.toSafeObject() : null,
    assignedBookings: assignedBookings.map((b) => {
      const sb = b.toSafeObject();
      return {
        id: sb.id,
        bookingCode: sb.bookingCode,
        status: sb.status,
        pickupDate: sb.pickupDate,
        returnDate: sb.returnDate,
        vehicleTitle: `${sb.vehicleSnapshot?.brand || ""} ${
          sb.vehicleSnapshot?.name || ""
        }`.trim(),
        city: sb.vehicleSnapshot?.city || "",
      };
    }),
  };
}

export async function verifyDriverByAdmin(adminUserId, driverId, payload) {
  return verifyDriverRecord(driverId, adminUserId, payload);
}

export async function toggleDriverStatusByAdmin(
  adminUserId,
  driverId,
  payload
) {
  void adminUserId;
  const driver = await Driver.findById(driverId);
  if (!driver) {
    throw new AppError("Driver record not found", 404, "DRIVER_NOT_FOUND");
  }

  if (payload.isActive !== undefined) {
    driver.isActive = Boolean(payload.isActive);
    if (!driver.isActive) {
      driver.isAvailable = false;
    }
  }
  if (payload.isAvailable !== undefined && driver.isActive) {
    driver.isAvailable = Boolean(payload.isAvailable);
  }

  await driver.save();
  const safe = driver.toSafeObject();

  if (driver.vendorUserId && payload.isActive !== undefined) {
    await createNotification({
      userId: driver.vendorUserId,
      category: "kyc",
      title: `Driver ${safe.isActive ? "Reactivated" : "Suspended"} (${safe.fullName})`,
      message: safe.isActive
        ? `Admin reactivated driver ${safe.fullName}.`
        : `Admin suspended driver ${safe.fullName}${
            payload.reason ? `: ${payload.reason}` : "."
          }`,
      actionUrl: "/drivers",
    }).catch(() => {});
  }

  return safe;
}
