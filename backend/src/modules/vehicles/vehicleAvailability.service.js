import { AppError } from "../../utils/AppError.js";
import Vendor from "../vendors/vendor.model.js";
import Vehicle from "./vehicle.model.js";
import VehicleAvailability from "./vehicleAvailability.model.js";

async function findOwnedCar(userId, vehicleId) {
  const vendor = await Vendor.findOne({ userId }).lean();
  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const vehicle = await Vehicle.findOne({
    _id: vehicleId,
    $or: [
      { vendorUserId: userId },
      { vendorId: vendor._id },
      { vendorName: vendor.businessName },
    ],
  }).lean();

  if (!vehicle) {
    throw new AppError("Car not found in your fleet", 404, "VEHICLE_NOT_FOUND");
  }

  return vehicle;
}

function getMonthRange(monthInput) {
  const now = new Date();
  const fallbackMonth = `${now.getUTCFullYear()}-${String(
    now.getUTCMonth() + 1
  ).padStart(2, "0")}`;
  const month = monthInput || fallbackMonth;
  const [yearStr, monStr] = month.split("-");
  const year = Number(yearStr);
  const monIndex = Number(monStr) - 1;
  const daysCount = new Date(Date.UTC(year, monIndex + 1, 0)).getUTCDate();
  const monthStart = `${month}-01`;
  const monthEnd = `${month}-${String(daysCount).padStart(2, "0")}`;
  return { month, monthStart, monthEnd, daysCount };
}

function serializeBlock(block) {
  const bookingInfo =
    block.bookingId &&
    typeof block.bookingId === "object" &&
    block.bookingId.bookingCode
      ? {
          id: block.bookingId._id.toString(),
          bookingCode: block.bookingId.bookingCode,
          status: block.bookingId.status,
          rentalMode: block.bookingId.rentalMode,
        }
      : null;

  return {
    id: block._id.toString(),
    vehicleId: block.vehicleId.toString(),
    startDate: block.startDate,
    endDate: block.endDate,
    status: block.status,
    reason: block.reason || "",
    booking: bookingInfo,
    isBookingBlock: block.status === "booked",
    isActive: Boolean(block.isActive),
    createdAt: block.createdAt,
  };
}

export async function getVendorCarAvailability(userId, vehicleId, query = {}) {
  const vehicle = await findOwnedCar(userId, vehicleId);
  const { month, monthStart, monthEnd, daysCount } = getMonthRange(query.month);
  const todayIso = new Date().toISOString().split("T")[0];

  const [monthBlocks, upcomingBlocks] = await Promise.all([
    VehicleAvailability.find({
      vehicleId: vehicle._id,
      isActive: true,
      startDate: { $lte: monthEnd },
      endDate: { $gte: monthStart },
    })
      .populate("bookingId", "bookingCode status rentalMode")
      .sort({ startDate: 1 })
      .lean(),
    VehicleAvailability.find({
      vehicleId: vehicle._id,
      isActive: true,
      endDate: { $gte: todayIso },
    })
      .populate("bookingId", "bookingCode status rentalMode")
      .sort({ startDate: 1 })
      .lean(),
  ]);

  const days = [];
  let availableCount = 0;
  let bookedCount = 0;
  let blockedCount = 0;
  let maintenanceCount = 0;

  for (let dayNum = 1; dayNum <= daysCount; dayNum += 1) {
    const dateIso = `${month}-${String(dayNum).padStart(2, "0")}`;
    const matching = monthBlocks.filter(
      (b) => b.startDate <= dateIso && b.endDate >= dateIso
    );
    const chosen =
      matching.find((b) => b.status === "booked") ||
      matching.find((b) => b.status === "maintenance") ||
      matching[0] ||
      null;

    const state = chosen ? chosen.status : "available";
    if (state === "booked") bookedCount += 1;
    else if (state === "maintenance") maintenanceCount += 1;
    else if (state === "blocked") blockedCount += 1;
    else availableCount += 1;

    days.push({
      date: dateIso,
      day: dayNum,
      state,
      blockId: chosen ? chosen._id.toString() : null,
      reason: chosen?.reason || "",
      bookingCode: chosen?.bookingId?.bookingCode || "",
    });
  }

  return {
    vehicle: {
      id: vehicle._id.toString(),
      brand: vehicle.brand,
      name: vehicle.name,
      year: vehicle.year,
      category: vehicle.category,
      city: vehicle.city,
      registrationNumber: vehicle.registrationNumber || "",
      isActive: Boolean(vehicle.isActive),
    },
    month,
    days,
    upcomingBlocks: upcomingBlocks.map(serializeBlock),
    summary: {
      totalDays: daysCount,
      availableDays: availableCount,
      bookedDays: bookedCount,
      blockedDays: blockedCount,
      maintenanceDays: maintenanceCount,
    },
  };
}

export async function blockVendorCarDates(
  userId,
  vehicleId,
  { startDate, endDate, status, reason }
) {
  const vehicle = await findOwnedCar(userId, vehicleId);
  const todayIso = new Date().toISOString().split("T")[0];

  if (startDate < todayIso) {
    throw new AppError(
      "Start date cannot be in the past",
      400,
      "PAST_DATE_NOT_ALLOWED"
    );
  }

  const overlapping = await VehicleAvailability.find({
    vehicleId: vehicle._id,
    isActive: true,
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  }).lean();

  const bookedConflict = overlapping.find((b) => b.status === "booked");
  if (bookedConflict) {
    throw new AppError(
      `Car already has a customer booking between ${bookedConflict.startDate} and ${bookedConflict.endDate}.`,
      409,
      "DATE_ALREADY_BOOKED"
    );
  }

  if (overlapping.length > 0) {
    const first = overlapping[0];
    throw new AppError(
      `Dates overlap with an existing ${first.status} window (${first.startDate} to ${first.endDate}). Unblock it first to modify.`,
      409,
      "OVERLAPPING_AVAILABILITY_BLOCK"
    );
  }

  const block = await VehicleAvailability.create({
    vehicleId: vehicle._id,
    startDate,
    endDate,
    status: status || "blocked",
    reason: reason || "",
    isActive: true,
  });

  return serializeBlock(block.toObject());
}

export async function unblockVendorCarDates(userId, vehicleId, blockId) {
  const vehicle = await findOwnedCar(userId, vehicleId);

  const block = await VehicleAvailability.findOne({
    _id: blockId,
    vehicleId: vehicle._id,
  });

  if (!block) {
    throw new AppError(
      "Availability block not found",
      404,
      "AVAILABILITY_BLOCK_NOT_FOUND"
    );
  }

  if (block.status === "booked") {
    throw new AppError(
      "Customer booking blocks cannot be manually unblocked.",
      403,
      "CANNOT_UNBLOCK_BOOKING"
    );
  }

  await VehicleAvailability.deleteOne({ _id: block._id });
  return { deletedId: blockId };
}
