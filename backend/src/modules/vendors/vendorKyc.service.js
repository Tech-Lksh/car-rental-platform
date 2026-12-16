import { AppError } from "../../utils/AppError.js";
import { blindIndex } from "../../utils/crypto.js";
import { validateAndNormalizeBase64Image } from "../../utils/imageValidation.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import { createNotification } from "../notifications/notification.service.js";
import User from "../users/user.model.js";
import Vendor from "./vendor.model.js";
import VendorKyc from "./vendorKyc.model.js";

function validateOptionalImage(imageInput, label) {
  if (!imageInput) return "";
  return validateAndNormalizeBase64Image(imageInput, label);
}

export async function getMyVendorKyc(userId) {
  const [vendor, kycDoc, config] = await Promise.all([
    Vendor.findOne({ userId }),
    VendorKyc.findOne({ userId }),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const safeVendor = vendor.toSafeObject();

  return {
    kyc: kycDoc ? kycDoc.toSafeObject() : null,
    vendorSummary: {
      vendorId: safeVendor.id,
      registrationType: safeVendor.registrationType,
      businessName: safeVendor.businessName,
      legalName: safeVendor.legalName,
      approvalStatus: safeVendor.approvalStatus,
      panNumber: safeVendor.panNumber,
      gstNumber: safeVendor.gstNumber,
      companyRegistrationNumber: safeVendor.companyRegistrationNumber,
      hasRegistrationPanCard: safeVendor.hasPanCardImage,
      hasRegistrationBusinessOrIdDoc: safeVendor.hasIdentityOrBusinessDocImage,
      hasRegistrationGstDoc: safeVendor.hasGstCertificateImage,
    },
    config: {
      identityDocTypes: config?.vendorIdentityDocTypes || [],
      businessDocTypes: config?.vendorBusinessDocTypes || [],
    },
  };
}

export async function submitMyVendorKyc(userId, payload) {
  const vendor = await Vendor.findOne({ userId });
  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const existingKyc = await VendorKyc.findOne({ userId });
  const safeVendor = vendor.toSafeObject();
  const safeExistingKyc = existingKyc ? existingKyc.toSafeObject() : null;

  const panCardImage = payload.panCardImage
    ? validateAndNormalizeBase64Image(payload.panCardImage, "PAN Card")
    : safeExistingKyc?.panCardImage || safeVendor.panCardImage;

  const identityFrontImage = payload.identityFrontImage
    ? validateAndNormalizeBase64Image(
        payload.identityFrontImage,
        "Identity document front"
      )
    : safeExistingKyc?.identityFrontImage ||
      (vendor.registrationType === "individual"
        ? safeVendor.identityOrBusinessDocImage
        : "");

  if (!panCardImage) {
    throw new AppError("PAN Card document image is required", 400, "PAN_IMAGE_REQUIRED");
  }
  if (!identityFrontImage) {
    throw new AppError(
      "Identity document front image is required",
      400,
      "IDENTITY_IMAGE_REQUIRED"
    );
  }

  const identityBackImage = payload.identityBackImage
    ? validateAndNormalizeBase64Image(
        payload.identityBackImage,
        "Identity document back"
      )
    : safeExistingKyc?.identityBackImage || "";

  const selfieOrLivePhoto = payload.selfieOrLivePhoto
    ? validateAndNormalizeBase64Image(
        payload.selfieOrLivePhoto,
        "Authorized person photo"
      )
    : safeExistingKyc?.selfieOrLivePhoto || "";

  const businessDocImage = payload.businessDocImage
    ? validateAndNormalizeBase64Image(
        payload.businessDocImage,
        "Business registration document"
      )
    : safeExistingKyc?.businessDocImage ||
      (vendor.registrationType === "company"
        ? safeVendor.identityOrBusinessDocImage
        : "");

  if (vendor.registrationType === "company") {
    if (!payload.businessDocType || !payload.businessDocNumber) {
      throw new AppError(
        "Business document type and number are required for Company vendors",
        400,
        "BUSINESS_DOC_REQUIRED"
      );
    }
    if (!businessDocImage) {
      throw new AppError(
        "Business registration document image is required for Company vendors",
        400,
        "BUSINESS_IMAGE_REQUIRED"
      );
    }
  }

  const gstCertificateImage = payload.gstCertificateImage
    ? validateOptionalImage(payload.gstCertificateImage, "GST Certificate")
    : safeExistingKyc?.gstCertificateImage || safeVendor.gstCertificateImage || "";

  const addressProofImage = payload.addressProofImage
    ? validateOptionalImage(payload.addressProofImage, "Address proof")
    : safeExistingKyc?.addressProofImage || "";

  if (gstCertificateImage && !payload.gstNumber) {
    throw new AppError(
      "GSTIN is required when uploading a GST certificate",
      400,
      "GST_NUMBER_REQUIRED"
    );
  }

  const panNumber = payload.panNumber.toUpperCase();
  const panConflict = await Vendor.findOne({
    _id: { $ne: vendor._id },
    panNumberHash: blindIndex(panNumber),
  }).lean();
  if (panConflict) {
    throw new AppError(
      "PAN number is already registered with another vendor",
      409,
      "DUPLICATE_PAN"
    );
  }

  const hasBusinessDocs = Boolean(
    payload.businessDocType || payload.businessDocNumber || businessDocImage
  );

  const kycFields = {
    vendorId: vendor._id,
    userId: vendor.userId,
    registrationType: vendor.registrationType,
    identityDocType: payload.identityDocType,
    identityDocNumber: payload.identityDocNumber,
    identityFrontImage,
    identityBackImage,
    panNumber,
    panCardImage,
    selfieOrLivePhoto,
    identityStatus: "pending",
    identityRemarks: "",

    businessDocType: payload.businessDocType || "",
    businessDocNumber: payload.businessDocNumber || "",
    businessDocImage,
    gstNumber: payload.gstNumber ? payload.gstNumber.toUpperCase() : "",
    gstCertificateImage,
    addressProofType: payload.addressProofType || "",
    addressProofImage,
    businessDocStatus:
      vendor.registrationType === "company" || hasBusinessDocs
        ? "pending"
        : "not_applicable",
    businessRemarks: "",

    overallStatus: "pending",
    rejectionReason: "",
    submittedAt: new Date(),
  };

  let savedKyc;
  if (existingKyc) {
    Object.assign(existingKyc, kycFields);
    savedKyc = await existingKyc.save();
  } else {
    savedKyc = await VendorKyc.create(kycFields);
  }

  vendor.panNumber = panNumber;
  vendor.panCardImage = panCardImage;
  if (payload.gstNumber !== undefined) {
    vendor.gstNumber = payload.gstNumber ? payload.gstNumber.toUpperCase() : "";
    if (!payload.gstNumber) vendor.gstNumberHash = "";
  }
  if (gstCertificateImage) {
    vendor.gstCertificateImage = gstCertificateImage;
  }
  if (vendor.registrationType === "company" && businessDocImage) {
    vendor.identityOrBusinessDocImage = businessDocImage;
  } else if (vendor.registrationType === "individual" && identityFrontImage) {
    vendor.identityOrBusinessDocImage = identityFrontImage;
  }
  if (vendor.approvalStatus === "rejected") {
    vendor.approvalStatus = "pending";
    vendor.rejectionReason = "";
  }
  await vendor.save();

  return savedKyc.toSafeObject();
}

export async function listVendorKycForAdmin(query = {}) {
  const filter = {};
  if (query.overallStatus) filter.overallStatus = query.overallStatus;
  if (query.registrationType) filter.registrationType = query.registrationType;

  const docs = await VendorKyc.find(filter)
    .populate("vendorId", "businessName city state registrationType approvalStatus")
    .sort({ submittedAt: -1 });

  return docs.map((doc) => {
    const safe = doc.toSafeObject();
    const vendorDoc =
      doc.vendorId && typeof doc.vendorId === "object" && doc.vendorId.businessName
        ? {
            id: doc.vendorId._id.toString(),
            businessName: doc.vendorId.businessName,
            city: doc.vendorId.city,
            state: doc.vendorId.state,
            approvalStatus: doc.vendorId.approvalStatus,
          }
        : null;
    return {
      ...safe,
      vendor: vendorDoc,
    };
  });
}

export async function reviewVendorKycByAdmin(
  vendorId,
  adminUserId,
  {
    identityStatus,
    businessDocStatus,
    overallStatus,
    identityRemarks,
    businessRemarks,
    rejectionReason,
    approveVendor = false,
  }
) {
  const kycDoc = await VendorKyc.findOne({ vendorId });
  if (!kycDoc) {
    throw new AppError(
      "Vendor KYC submission not found",
      404,
      "VENDOR_KYC_NOT_FOUND"
    );
  }

  kycDoc.identityStatus = identityStatus;
  kycDoc.businessDocStatus = businessDocStatus;
  kycDoc.overallStatus = overallStatus;
  kycDoc.identityRemarks = identityRemarks || "";
  kycDoc.businessRemarks = businessRemarks || "";
  kycDoc.rejectionReason =
    overallStatus === "rejected" ? rejectionReason || "" : "";
  kycDoc.reviewedAt = new Date();
  kycDoc.reviewedBy = adminUserId;
  await kycDoc.save();

  const vendor = await Vendor.findById(vendorId);
  if (vendor) {
    if (overallStatus === "approved" && approveVendor) {
      vendor.approvalStatus = "approved";
      vendor.rejectionReason = "";
      vendor.reviewedAt = new Date();
      vendor.reviewedBy = adminUserId;
      await vendor.save();
      await User.updateOne({ _id: vendor.userId }, { $set: { verified: true } });
    } else if (overallStatus === "rejected") {
      vendor.approvalStatus = "rejected";
      vendor.rejectionReason = rejectionReason || "";
      vendor.reviewedAt = new Date();
      vendor.reviewedBy = adminUserId;
      await vendor.save();
    }
  }

  await createNotification({
    userId: kycDoc.userId,
    category: "kyc",
    title:
      overallStatus === "approved" && approveVendor
        ? "KYC Verified & Vendor Approved"
        : overallStatus === "approved"
        ? "Vendor Documents Verified"
        : overallStatus === "rejected"
        ? "Vendor KYC Action Required"
        : "Vendor KYC Under Review",
    message:
      overallStatus === "approved" && approveVendor
        ? "Your Identity and Business KYC documents are verified and your vendor account is now approved to add cars."
        : overallStatus === "approved"
        ? "Your Identity and Business KYC documents are verified. Final Admin vendor approval is now queued."
        : overallStatus === "rejected"
        ? `Your KYC requires re-submission: ${rejectionReason}`
        : "Your Vendor KYC documents are currently under review.",
    actionUrl: "/kyc",
  });

  return kycDoc.toSafeObject();
}
