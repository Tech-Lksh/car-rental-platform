import { AppError } from "../../utils/AppError.js";
import { blindIndex } from "../../utils/crypto.js";
import { validateAndNormalizeBase64Image } from "../../utils/imageValidation.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import { createNotification } from "../notifications/notification.service.js";
import Vendor from "../vendors/vendor.model.js";
import Vehicle from "./vehicle.model.js";
import VehicleDocument from "./vehicleDocument.model.js";

async function findOwnedVehicle(userId, vehicleId) {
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
  });

  if (!vehicle) {
    throw new AppError("Car not found in your fleet", 404, "VEHICLE_NOT_FOUND");
  }

  return { vendor, vehicle };
}

export async function listVendorFleetDocuments(userId) {
  const vendor = await Vendor.findOne({ userId }).lean();
  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const [vehicles, config] = await Promise.all([
    Vehicle.find({
      $or: [
        { vendorUserId: userId },
        { vendorId: vendor._id },
        { vendorName: vendor.businessName },
      ],
    })
      .sort({ createdAt: -1 })
      .lean(),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  const vehicleIds = vehicles.map((v) => v._id);
  const docs =
    vehicleIds.length > 0
      ? await VehicleDocument.find({ vehicleId: { $in: vehicleIds } })
      : [];

  const docsMap = new Map(
    docs.map((doc) => {
      const safe = doc.toSafeObject();
      return [safe.vehicleId, safe];
    })
  );

  const items = vehicles.map((v) => {
    const id = v._id.toString();
    const doc = docsMap.get(id) || null;
    return {
      vehicle: {
        id,
        brand: v.brand,
        name: v.name,
        year: v.year,
        category: v.category,
        city: v.city,
        registrationNumber: v.registrationNumber || doc?.rcNumber || "",
        approvalStatus: v.approvalStatus,
        documentsStatus: v.documentsStatus || (doc ? doc.overallStatus : "not_submitted"),
        isActive: Boolean(v.isActive),
      },
      documents: doc,
    };
  });

  return {
    items,
    config: {
      insuranceTypes: config?.vehicleInsuranceTypes || [],
      permitTypes: config?.vehiclePermitTypes || [],
    },
  };
}

export async function getVendorVehicleDocuments(userId, vehicleId) {
  const [{ vehicle }, doc, config] = await Promise.all([
    findOwnedVehicle(userId, vehicleId),
    VehicleDocument.findOne({ vehicleId }),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  return {
    vehicle: {
      id: vehicle._id.toString(),
      brand: vehicle.brand,
      name: vehicle.name,
      year: vehicle.year,
      category: vehicle.category,
      city: vehicle.city,
      registrationNumber: vehicle.registrationNumber || "",
      documentsStatus: vehicle.documentsStatus || "not_submitted",
      approvalStatus: vehicle.approvalStatus,
    },
    documents: doc ? doc.toSafeObject() : null,
    config: {
      insuranceTypes: config?.vehicleInsuranceTypes || [],
      permitTypes: config?.vehiclePermitTypes || [],
    },
  };
}

export async function upsertVendorVehicleDocuments(userId, vehicleId, payload) {
  const { vendor, vehicle } = await findOwnedVehicle(userId, vehicleId);
  const existing = await VehicleDocument.findOne({ vehicleId: vehicle._id });
  const safeExisting = existing ? existing.toSafeObject() : null;

  const normalizedRc = payload.rcNumber.trim().toUpperCase().replace(/\s+/g, "");
  const rcNumberHash = blindIndex(normalizedRc);
  const rcConflict = await VehicleDocument.findOne({
    vehicleId: { $ne: vehicle._id },
    rcNumberHash,
  }).lean();
  if (rcConflict) {
    throw new AppError(
      "Another car already has documents registered with this RC number",
      409,
      "DUPLICATE_RC_NUMBER"
    );
  }

  const rcFrontImage = payload.rcFrontImage
    ? validateAndNormalizeBase64Image(payload.rcFrontImage, "RC Front image")
    : safeExisting?.rcFrontImage;
  const insuranceDocImage = payload.insuranceDocImage
    ? validateAndNormalizeBase64Image(
        payload.insuranceDocImage,
        "Insurance document image"
      )
    : safeExisting?.insuranceDocImage;

  if (!rcFrontImage) {
    throw new AppError("RC Front image is required", 400, "RC_IMAGE_REQUIRED");
  }
  if (!insuranceDocImage) {
    throw new AppError(
      "Motor Insurance document image is required",
      400,
      "INSURANCE_IMAGE_REQUIRED"
    );
  }

  const rcBackImage = payload.rcBackImage
    ? validateAndNormalizeBase64Image(payload.rcBackImage, "RC Back image")
    : safeExisting?.rcBackImage || "";
  const permitDocImage = payload.permitDocImage
    ? validateAndNormalizeBase64Image(payload.permitDocImage, "Permit document image")
    : safeExisting?.permitDocImage || "";
  const pucDocImage = payload.pucDocImage
    ? validateAndNormalizeBase64Image(payload.pucDocImage, "PUC certificate image")
    : safeExisting?.pucDocImage || "";

  const hasPermitInfo = Boolean(
    payload.permitType || payload.permitNumber || permitDocImage
  );

  const fields = {
    vehicleId: vehicle._id,
    vendorId: vendor._id,
    vendorUserId: userId,
    rcNumber: normalizedRc,
    rcOwnerName: payload.rcOwnerName,
    rcIssueDate: payload.rcIssueDate,
    rcExpiryDate: payload.rcExpiryDate,
    rcFrontImage,
    rcBackImage,
    rcStatus: "pending",
    rcRemarks: "",

    insuranceProvider: payload.insuranceProvider,
    insurancePolicyNumber: payload.insurancePolicyNumber.toUpperCase(),
    insuranceType: payload.insuranceType,
    insuranceStartDate: payload.insuranceStartDate,
    insuranceExpiryDate: payload.insuranceExpiryDate,
    insuranceDocImage,
    insuranceStatus: "pending",
    insuranceRemarks: "",

    permitType: payload.permitType || "",
    permitNumber: payload.permitNumber ? payload.permitNumber.toUpperCase() : "",
    permitExpiryDate: payload.permitExpiryDate || "",
    permitDocImage,
    pucNumber: payload.pucNumber ? payload.pucNumber.toUpperCase() : "",
    pucExpiryDate: payload.pucExpiryDate || "",
    pucDocImage,
    permitStatus: hasPermitInfo ? "pending" : "not_applicable",
    permitRemarks: "",

    overallStatus: "pending",
    rejectionReason: "",
    submittedAt: new Date(),
  };

  let saved;
  if (existing) {
    Object.assign(existing, fields);
    saved = await existing.save();
  } else {
    saved = await VehicleDocument.create(fields);
  }

  vehicle.documentsStatus = "pending";
  if (!vehicle.registrationNumber) {
    vehicle.registrationNumber = normalizedRc;
  }
  await vehicle.save();

  return saved.toSafeObject();
}

export async function listVehicleDocumentsForAdmin(query = {}) {
  const filter = {};
  if (query.overallStatus) filter.overallStatus = query.overallStatus;

  const docs = await VehicleDocument.find(filter)
    .populate("vehicleId", "brand name year city registrationNumber approvalStatus")
    .sort({ submittedAt: -1 });

  return docs.map((doc) => {
    const safe = doc.toSafeObject();
    const car =
      doc.vehicleId && typeof doc.vehicleId === "object" && doc.vehicleId.name
        ? {
            id: doc.vehicleId._id.toString(),
            brand: doc.vehicleId.brand,
            name: doc.vehicleId.name,
            year: doc.vehicleId.year,
            city: doc.vehicleId.city,
            registrationNumber: doc.vehicleId.registrationNumber || "",
            approvalStatus: doc.vehicleId.approvalStatus,
          }
        : null;
    return {
      ...safe,
      vehicle: car,
    };
  });
}

export async function reviewVehicleDocumentsByAdmin(
  vehicleId,
  adminUserId,
  {
    rcStatus,
    insuranceStatus,
    permitStatus,
    overallStatus,
    rcRemarks,
    insuranceRemarks,
    permitRemarks,
    rejectionReason,
  }
) {
  const doc = await VehicleDocument.findOne({ vehicleId });
  if (!doc) {
    throw new AppError(
      "Vehicle documents submission not found",
      404,
      "VEHICLE_DOCS_NOT_FOUND"
    );
  }

  doc.rcStatus = rcStatus;
  doc.insuranceStatus = insuranceStatus;
  doc.permitStatus = permitStatus;
  doc.overallStatus = overallStatus;
  doc.rcRemarks = rcRemarks || "";
  doc.insuranceRemarks = insuranceRemarks || "";
  doc.permitRemarks = permitRemarks || "";
  doc.rejectionReason =
    overallStatus === "rejected" ? rejectionReason || "" : "";
  doc.reviewedAt = new Date();
  doc.reviewedBy = adminUserId;
  await doc.save();

  const vehicle = await Vehicle.findById(vehicleId);
  if (vehicle) {
    vehicle.documentsStatus = overallStatus;
    await vehicle.save();

    if (vehicle.vendorUserId) {
      await createNotification({
        userId: vehicle.vendorUserId,
        category: "kyc",
        title:
          overallStatus === "approved"
            ? `Car Docs Approved: ${vehicle.brand} ${vehicle.name}`
            : overallStatus === "rejected"
            ? `Car Docs Rejected: ${vehicle.brand} ${vehicle.name}`
            : `Car Docs Under Review: ${vehicle.brand} ${vehicle.name}`,
        message:
          overallStatus === "approved"
            ? `RC, insurance, and permit documents for ${vehicle.brand} ${vehicle.name} are verified.`
            : overallStatus === "rejected"
            ? `Action required on ${vehicle.brand} ${vehicle.name} documents: ${doc.rejectionReason}`
            : `Documents for ${vehicle.brand} ${vehicle.name} are currently under review.`,
        actionUrl: `/cars/${vehicle._id.toString()}/documents`,
      });
    }
  }

  return doc.toSafeObject();
}
