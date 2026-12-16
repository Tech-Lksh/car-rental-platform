import * as maintenanceService from "./vehicleMaintenance.service.js";

export async function getMaintenanceConfig(req, res, next) {
  try {
    const data = await maintenanceService.getVendorMaintenanceConfig(req.user.id);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function listMaintenance(req, res, next) {
  try {
    const data = await maintenanceService.listVendorMaintenance(
      req.user.id,
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function createMaintenance(req, res, next) {
  try {
    const data = await maintenanceService.createVendorMaintenance(
      req.user.id,
      req.body
    );
    return res.status(201).json({
      success: true,
      message: data.availabilityBlockId
        ? "Maintenance job scheduled & dates blocked on vehicle calendar."
        : "Maintenance record logged successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateMaintenance(req, res, next) {
  try {
    const data = await maintenanceService.updateVendorMaintenance(
      req.user.id,
      req.params.maintenanceId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: "Maintenance record updated.",
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateMaintenanceStatus(req, res, next) {
  try {
    const data = await maintenanceService.updateVendorMaintenanceStatus(
      req.user.id,
      req.params.maintenanceId,
      req.body
    );
    const released =
      (data.status === "completed" || data.status === "cancelled") &&
      !data.availabilityBlockId;
    return res.status(200).json({
      success: true,
      message: released
        ? `Maintenance marked ${data.status} and calendar dates released.`
        : `Maintenance status updated to ${data.status}.`,
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteMaintenance(req, res, next) {
  try {
    const data = await maintenanceService.deleteVendorMaintenance(
      req.user.id,
      req.params.maintenanceId
    );
    return res.status(200).json({
      success: true,
      message: "Maintenance record deleted and linked calendar block cleared.",
      data,
    });
  } catch (error) {
    return next(error);
  }
}
