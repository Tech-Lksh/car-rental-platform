import { AppError } from "../../utils/AppError.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import Vendor from "../vendors/vendor.model.js";
import Vehicle from "./vehicle.model.js";
import VehicleAvailability from "./vehicleAvailability.model.js";
import VehicleMaintenance from "./vehicleMaintenance.model.js";

async function findVendorAndFleet(userId) {
  const vendor = await Vendor.findOne({ userId }).lean();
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
    .sort({ brand: 1, name: 1 })
    .lean();

  return { vendor, vehicles };
}

async function verifyOwnedVehicle(userId, vendor, vehicleId) {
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

async function syncMaintenanceAvailabilityBlock({
  vehicleId,
  existingBlockId,
  shouldBlock,
  startDate,
  endDate,
  serviceTitle,
  maintenanceType,
}) {
  if (!shouldBlock) {
    if (existingBlockId) {
      await VehicleAvailability.deleteOne({ _id: existingBlockId });
    }
    return null;
  }

  const overlapQuery = {
    vehicleId,
    isActive: true,
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  };
  if (existingBlockId) {
    overlapQuery._id = { $ne: existingBlockId };
  }

  const overlapping = await VehicleAvailability.find(overlapQuery).lean();
  const bookedConflict = overlapping.find((b) => b.status === "booked");
  if (bookedConflict) {
    throw new AppError(
      `Car has a confirmed customer booking between ${bookedConflict.startDate} and ${bookedConflict.endDate}. Choose non-overlapping dates or uncheck calendar blocking.`,
      409,
      "DATE_ALREADY_BOOKED"
    );
  }

  if (overlapping.length > 0) {
    const first = overlapping[0];
    throw new AppError(
      `Dates overlap with an existing ${first.status} window (${first.startDate} to ${first.endDate}).`,
      409,
      "OVERLAPPING_AVAILABILITY_BLOCK"
    );
  }

  const reason = `Service: ${serviceTitle} (${maintenanceType})`.slice(0, 190);

  if (existingBlockId) {
    const updated = await VehicleAvailability.findByIdAndUpdate(
      existingBlockId,
      {
        startDate,
        endDate,
        status: "maintenance",
        reason,
        isActive: true,
      },
      { new: true }
    );
    if (updated) {
      return updated._id;
    }
  }

  const created = await VehicleAvailability.create({
    vehicleId,
    startDate,
    endDate,
    status: "maintenance",
    reason,
    isActive: true,
  });
  return created._id;
}

function validateDynamicOptions(config, payload) {
  const allowedTypes = config?.maintenanceTypes || [];
  if (
    payload.maintenanceType &&
    allowedTypes.length > 0 &&
    !allowedTypes.includes(payload.maintenanceType)
  ) {
    throw new AppError(
      "Selected maintenance type is not configured in platform catalog",
      400,
      "INVALID_MAINTENANCE_TYPE"
    );
  }

  const allowedPriorities = config?.maintenancePriorities || [];
  if (
    payload.priority &&
    allowedPriorities.length > 0 &&
    !allowedPriorities.includes(payload.priority)
  ) {
    throw new AppError(
      "Selected maintenance priority is invalid",
      400,
      "INVALID_MAINTENANCE_PRIORITY"
    );
  }
}

export async function getVendorMaintenanceConfig(userId) {
  const [{ vehicles }, config] = await Promise.all([
    findVendorAndFleet(userId),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  return {
    currency: {
      code: config?.currencyCode || "INR",
      symbol: config?.currencySymbol || "₹",
    },
    maintenanceTypes: config?.maintenanceTypes || [],
    maintenancePriorities: config?.maintenancePriorities || [],
    fleetVehicles: vehicles.map((v) => ({
      id: v._id.toString(),
      brand: v.brand,
      name: v.name,
      year: v.year,
      category: v.category,
      city: v.city,
      registrationNumber: v.registrationNumber || "",
      isActive: Boolean(v.isActive),
    })),
  };
}

export async function listVendorMaintenance(userId, query = {}) {
  const [{ vendor, vehicles }, config] = await Promise.all([
    findVendorAndFleet(userId),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  const baseFilter = { vendorUserId: vendor.userId };
  const filter = { ...baseFilter };

  if (query.status && query.status !== "all") {
    filter.status = query.status;
  }
  if (query.priority && query.priority !== "all") {
    filter.priority = query.priority;
  }
  if (query.vehicleId && query.vehicleId !== "all") {
    filter.vehicleId = query.vehicleId;
  }

  const [records, allRecords] = await Promise.all([
    VehicleMaintenance.find(filter)
      .populate("vehicleId", "brand name year category city registrationNumber isActive")
      .sort({ scheduledDate: -1, createdAt: -1 }),
    VehicleMaintenance.find(baseFilter)
      .select("status actualCost estimatedCost nextServiceDueDate availabilityBlockId")
      .lean(),
  ]);

  const todayIso = new Date().toISOString().split("T")[0];
  const plus14Iso = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0];

  const summary = {
    totalJobs: allRecords.length,
    scheduledCount: 0,
    inProgressCount: 0,
    completedCount: 0,
    cancelledCount: 0,
    activeBlockedCount: 0,
    totalSpend: 0,
    upcomingDueCount: 0,
  };

  for (const item of allRecords) {
    if (item.status === "scheduled") summary.scheduledCount += 1;
    if (item.status === "in_progress") summary.inProgressCount += 1;
    if (item.status === "completed") {
      summary.completedCount += 1;
      summary.totalSpend += Number(item.actualCost || item.estimatedCost || 0);
    }
    if (item.status === "cancelled") summary.cancelledCount += 1;
    if (
      item.availabilityBlockId &&
      (item.status === "scheduled" || item.status === "in_progress")
    ) {
      summary.activeBlockedCount += 1;
    }
    if (
      item.status === "completed" &&
      item.nextServiceDueDate &&
      item.nextServiceDueDate >= todayIso &&
      item.nextServiceDueDate <= plus14Iso
    ) {
      summary.upcomingDueCount += 1;
    }
  }

  return {
    currency: {
      code: config?.currencyCode || "INR",
      symbol: config?.currencySymbol || "₹",
    },
    maintenanceTypes: config?.maintenanceTypes || [],
    maintenancePriorities: config?.maintenancePriorities || [],
    fleetVehicles: vehicles.map((v) => ({
      id: v._id.toString(),
      brand: v.brand,
      name: v.name,
      year: v.year,
      category: v.category,
      city: v.city,
      registrationNumber: v.registrationNumber || "",
      isActive: Boolean(v.isActive),
    })),
    records: records.map((r) => r.toSafeObject()),
    summary,
  };
}

export async function createVendorMaintenance(userId, payload) {
  const [{ vendor }, config] = await Promise.all([
    findVendorAndFleet(userId),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  const vehicle = await verifyOwnedVehicle(userId, vendor, payload.vehicleId);
  validateDynamicOptions(config, payload);

  const shouldBlock = Boolean(payload.blockVehicleDates);
  const blockId = await syncMaintenanceAvailabilityBlock({
    vehicleId: vehicle._id,
    existingBlockId: null,
    shouldBlock,
    startDate: payload.scheduledDate,
    endDate: payload.expectedEndDate,
    serviceTitle: payload.serviceTitle,
    maintenanceType: payload.maintenanceType,
  });

  const created = await VehicleMaintenance.create({
    vehicleId: vehicle._id,
    vendorUserId: userId,
    vendorId: vendor._id,
    availabilityBlockId: blockId,
    serviceTitle: payload.serviceTitle,
    maintenanceType: payload.maintenanceType,
    priority: payload.priority || "medium",
    status: payload.status || "scheduled",
    scheduledDate: payload.scheduledDate,
    expectedEndDate: payload.expectedEndDate,
    odometerKm: Number(payload.odometerKm || 0),
    nextServiceDueKm: Number(payload.nextServiceDueKm || 0),
    nextServiceDueDate: payload.nextServiceDueDate || "",
    estimatedCost: Number(payload.estimatedCost || 0),
    actualCost: Number(payload.actualCost || 0),
    blockVehicleDates: shouldBlock,
    workshopName: payload.workshopName || "",
    workshopContactPhone: payload.workshopContactPhone || "",
    invoiceReference: payload.invoiceReference || "",
    notes: payload.notes || "",
    partsReplaced: payload.partsReplaced || [],
  });

  await created.populate(
    "vehicleId",
    "brand name year category city registrationNumber isActive"
  );
  return created.toSafeObject();
}

export async function updateVendorMaintenance(userId, maintenanceId, payload) {
  const [record, config] = await Promise.all([
    VehicleMaintenance.findOne({ _id: maintenanceId, vendorUserId: userId }),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  if (!record) {
    throw new AppError(
      "Maintenance record not found in your fleet",
      404,
      "MAINTENANCE_NOT_FOUND"
    );
  }

  validateDynamicOptions(config, payload);

  const nextStart = payload.scheduledDate ?? record.scheduledDate;
  const nextEnd = payload.expectedEndDate ?? record.expectedEndDate;
  if (nextEnd < nextStart) {
    throw new AppError(
      "Expected end date must be on or after scheduled start date",
      400,
      "INVALID_DATE_RANGE"
    );
  }

  const nextTitle = payload.serviceTitle ?? record.serviceTitle;
  const nextType = payload.maintenanceType ?? record.maintenanceType;
  const nextBlockPreference =
    payload.blockVehicleDates !== undefined
      ? Boolean(payload.blockVehicleDates)
      : Boolean(record.blockVehicleDates);

  const isActiveMaintenance =
    record.status === "scheduled" || record.status === "in_progress";

  const syncedBlockId = await syncMaintenanceAvailabilityBlock({
    vehicleId: record.vehicleId,
    existingBlockId: record.availabilityBlockId,
    shouldBlock: isActiveMaintenance && nextBlockPreference,
    startDate: nextStart,
    endDate: nextEnd,
    serviceTitle: nextTitle,
    maintenanceType: nextType,
  });

  record.serviceTitle = nextTitle;
  record.maintenanceType = nextType;
  if (payload.priority !== undefined) record.priority = payload.priority;
  record.scheduledDate = nextStart;
  record.expectedEndDate = nextEnd;
  if (payload.odometerKm !== undefined) record.odometerKm = Number(payload.odometerKm);
  if (payload.nextServiceDueKm !== undefined) {
    record.nextServiceDueKm = Number(payload.nextServiceDueKm);
  }
  if (payload.nextServiceDueDate !== undefined) {
    record.nextServiceDueDate = payload.nextServiceDueDate;
  }
  if (payload.estimatedCost !== undefined) {
    record.estimatedCost = Number(payload.estimatedCost);
  }
  if (payload.actualCost !== undefined) record.actualCost = Number(payload.actualCost);
  record.blockVehicleDates = nextBlockPreference;
  record.availabilityBlockId = syncedBlockId;

  if (payload.workshopName !== undefined) record.workshopName = payload.workshopName;
  if (payload.workshopContactPhone !== undefined) {
    record.workshopContactPhone = payload.workshopContactPhone;
  }
  if (payload.invoiceReference !== undefined) {
    record.invoiceReference = payload.invoiceReference;
  }
  if (payload.notes !== undefined) record.notes = payload.notes;
  if (payload.partsReplaced !== undefined) record.partsReplaced = payload.partsReplaced;

  await record.save();
  await record.populate(
    "vehicleId",
    "brand name year category city registrationNumber isActive"
  );
  return record.toSafeObject();
}

export async function updateVendorMaintenanceStatus(
  userId,
  maintenanceId,
  payload
) {
  const record = await VehicleMaintenance.findOne({
    _id: maintenanceId,
    vendorUserId: userId,
  });

  if (!record) {
    throw new AppError(
      "Maintenance record not found in your fleet",
      404,
      "MAINTENANCE_NOT_FOUND"
    );
  }

  const nextStatus = payload.status;
  const shouldKeepBlock =
    (nextStatus === "scheduled" || nextStatus === "in_progress") &&
    Boolean(record.blockVehicleDates);

  const syncedBlockId = await syncMaintenanceAvailabilityBlock({
    vehicleId: record.vehicleId,
    existingBlockId: record.availabilityBlockId,
    shouldBlock: shouldKeepBlock,
    startDate: record.scheduledDate,
    endDate: record.expectedEndDate,
    serviceTitle: record.serviceTitle,
    maintenanceType: record.maintenanceType,
  });

  record.status = nextStatus;
  record.availabilityBlockId = syncedBlockId;

  if (nextStatus === "completed") {
    record.completedDate =
      payload.completedDate || new Date().toISOString().split("T")[0];
    if (payload.actualCost !== undefined) {
      record.actualCost = Number(payload.actualCost);
    } else if (!record.actualCost && record.estimatedCost) {
      record.actualCost = record.estimatedCost;
    }
  } else if (nextStatus === "scheduled" || nextStatus === "in_progress") {
    record.completedDate = "";
  }

  if (payload.odometerKm !== undefined) record.odometerKm = Number(payload.odometerKm);
  if (payload.nextServiceDueKm !== undefined) {
    record.nextServiceDueKm = Number(payload.nextServiceDueKm);
  }
  if (payload.nextServiceDueDate !== undefined) {
    record.nextServiceDueDate = payload.nextServiceDueDate;
  }
  if (payload.invoiceReference !== undefined) {
    record.invoiceReference = payload.invoiceReference;
  }
  if (payload.notes !== undefined) record.notes = payload.notes;
  if (payload.partsReplaced !== undefined) record.partsReplaced = payload.partsReplaced;

  await record.save();
  await record.populate(
    "vehicleId",
    "brand name year category city registrationNumber isActive"
  );
  return record.toSafeObject();
}

export async function deleteVendorMaintenance(userId, maintenanceId) {
  const record = await VehicleMaintenance.findOne({
    _id: maintenanceId,
    vendorUserId: userId,
  });

  if (!record) {
    throw new AppError(
      "Maintenance record not found in your fleet",
      404,
      "MAINTENANCE_NOT_FOUND"
    );
  }

  if (record.availabilityBlockId) {
    await VehicleAvailability.deleteOne({ _id: record.availabilityBlockId });
  }

  await VehicleMaintenance.deleteOne({ _id: record._id });
  return { deletedId: maintenanceId };
}
