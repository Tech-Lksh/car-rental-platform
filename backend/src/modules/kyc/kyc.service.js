import { AppError } from "../../utils/AppError.js";
import { blindIndex } from "../../utils/crypto.js";
import { validateAndNormalizeBase64Image } from "../../utils/imageValidation.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import { createNotification } from "../notifications/notification.service.js";
import KycRecord from "./kyc.model.js";

function normalizeDocumentImage(input, existingValue, label, required = false) {
  if (input && typeof input === "object" && input.dataBase64) {
    return validateAndNormalizeBase64Image(input, label);
  }
  if (typeof input === "string" && input.startsWith("data:image/")) {
    const match = input.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
    if (!match) {
      throw new AppError(`Invalid ${label.toLowerCase()} format`, 400, "INVALID_IMAGE");
    }
    return validateAndNormalizeBase64Image(
      { mimeType: match[1], dataBase64: match[2] },
      label
    );
  }
  if (existingValue) {
    return existingValue;
  }
  if (required) {
    throw new AppError(`${label} is required`, 400, "IMAGE_REQUIRED");
  }
  return "";
}

export async function getCustomerKyc(userId) {
  const [record, config] = await Promise.all([
    KycRecord.findOne({ userId }),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  const kycConfig = {
    identityTypes: config?.kycIdentityTypes || [],
    issuingStates: config?.kycIssuingStates || [],
  };

  if (!record) {
    return {
      kyc: {
        status: "not_submitted",
        selfDriveEligible: false,
        dlExpired: false,
      },
      config: kycConfig,
    };
  }

  return {
    kyc: record.toSafeObject(),
    config: kycConfig,
  };
}

export async function submitCustomerKyc(userId, payload) {
  const todayIso = new Date().toISOString().split("T")[0];
  if (payload.dlExpiryDate <= todayIso) {
    throw new AppError(
      "Driving licence expiry date must be in the future",
      400,
      "DL_EXPIRED"
    );
  }
  if (payload.dlIssueDate >= payload.dlExpiryDate) {
    throw new AppError(
      "Driving licence issue date must be earlier than expiry date",
      400,
      "INVALID_DL_DATES"
    );
  }

  const normalizedDl = payload.drivingLicenseNumber.toUpperCase().replace(/\s+/g, "");
  const dlNumberHash = blindIndex(normalizedDl);

  const duplicateDl = await KycRecord.findOne({
    dlNumberHash,
    userId: { $ne: userId },
  });
  if (duplicateDl) {
    throw new AppError(
      "This driving licence number is already registered with another account",
      409,
      "DUPLICATE_DL"
    );
  }

  const existing = await KycRecord.findOne({ userId });
  const existingSafe = existing ? existing.toSafeObject() : null;

  const identityFrontImage = normalizeDocumentImage(
    payload.identityFrontImage,
    existingSafe?.identityFrontImage,
    "Identity front image",
    true
  );
  const identityBackImage = normalizeDocumentImage(
    payload.identityBackImage,
    existingSafe?.identityBackImage,
    "Identity back image",
    false
  );
  const dlFrontImage = normalizeDocumentImage(
    payload.dlFrontImage,
    existingSafe?.dlFrontImage,
    "Driving licence front image",
    true
  );
  const dlBackImage = normalizeDocumentImage(
    payload.dlBackImage,
    existingSafe?.dlBackImage,
    "Driving licence back image",
    false
  );

  const kycData = {
    userId,
    identityType: payload.identityType,
    identityNumber: payload.identityNumber.toUpperCase(),
    identityNumberHash: blindIndex(
      `${payload.identityType}:${payload.identityNumber}`
    ),
    identityFrontImage,
    identityBackImage,
    drivingLicenseNumber: normalizedDl,
    dlNumberHash,
    dlFullName: payload.dlFullName,
    dlIssueDate: payload.dlIssueDate,
    dlExpiryDate: payload.dlExpiryDate,
    dlIssuingState: payload.dlIssuingState,
    dlFrontImage,
    dlBackImage,
    status: "pending",
    rejectionReason: "",
    submittedAt: new Date(),
    reviewedAt: undefined,
    reviewedBy: undefined,
  };

  let saved;
  if (existing) {
    Object.assign(existing, kycData);
    saved = await existing.save();
  } else {
    saved = await KycRecord.create(kycData);
  }

  return saved.toSafeObject();
}

export async function listKycSubmissions(statusFilter) {
  const query = statusFilter ? { status: statusFilter } : {};
  const records = await KycRecord.find(query).sort({ submittedAt: -1 }).limit(100);
  return records.map((record) => record.toSafeObject());
}

export async function reviewCustomerKyc(kycId, adminId, { status, rejectionReason }) {
  if (status === "rejected" && !rejectionReason) {
    throw new AppError(
      "Rejection reason is required when rejecting KYC",
      400,
      "REJECTION_REASON_REQUIRED"
    );
  }

  const record = await KycRecord.findById(kycId);
  if (!record) {
    throw new AppError("KYC submission not found", 404, "KYC_NOT_FOUND");
  }

  record.status = status;
  record.rejectionReason = status === "rejected" ? rejectionReason : "";
  record.reviewedAt = new Date();
  record.reviewedBy = adminId;
  await record.save();

  await createNotification({
    userId: record.userId,
    category: "kyc",
    title: status === "approved" ? "KYC & Driving Licence Approved" : "KYC Verification Rejected",
    message:
      status === "approved"
        ? "Your identity and driving licence are verified. Self Drive bookings are now unlocked."
        : `KYC was rejected: ${record.rejectionReason}`,
    actionUrl: "/kyc",
  }).catch(() => {});

  return record.toSafeObject();
}
