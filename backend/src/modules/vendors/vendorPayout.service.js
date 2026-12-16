import crypto from "node:crypto";
import { AppError } from "../../utils/AppError.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import { createNotification } from "../notifications/notification.service.js";
import Vendor from "./vendor.model.js";
import { getVendorEarningsReport } from "./vendorEarnings.service.js";
import VendorPayout from "./vendorPayout.model.js";

function buildBankAccountSummary(safeVendor) {
  const hasBankAccount = Boolean(
    safeVendor.bankName &&
      safeVendor.bankAccountHolderName &&
      safeVendor.bankAccountNumberMasked &&
      safeVendor.bankIfscCode
  );

  return {
    hasBankAccount,
    businessName: safeVendor.businessName,
    bankName: safeVendor.bankName || "",
    bankAccountHolderName: safeVendor.bankAccountHolderName || "",
    bankAccountNumberMasked: safeVendor.bankAccountNumberMasked || "",
    bankIfscCode: safeVendor.bankIfscCode || "",
  };
}

function generatePayoutCode() {
  const now = new Date();
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `PO-${yy}${mm}${dd}-${suffix}`;
}

export async function getVendorPayoutsOverview(userId, query = {}) {
  const [vendor, config, earningsReport, allPayouts] = await Promise.all([
    Vendor.findOne({ userId }),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
    getVendorEarningsReport(userId, {
      period: "all",
      settlement: "all",
      vehicleId: "all",
    }),
    VendorPayout.find({ vendorUserId: userId }).sort({
      requestedAt: -1,
      createdAt: -1,
    }),
  ]);

  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const safeVendor = vendor.toSafeObject();
  const bankAccount = buildBankAccountSummary(safeVendor);

  const settledNetEarnings = Number(
    earningsReport.summary?.settledNetEarnings || 0
  );
  const escrowNetEarnings = Number(
    earningsReport.summary?.escrowNetEarnings || 0
  );

  let totalPaidOut = 0;
  let totalPendingPayout = 0;
  let settledCount = 0;
  let pendingCount = 0;

  for (const payout of allPayouts) {
    const amt = Number(payout.amount || 0);
    if (payout.status === "settled") {
      totalPaidOut += amt;
      settledCount += 1;
    } else if (payout.status === "requested" || payout.status === "processing") {
      totalPendingPayout += amt;
      pendingCount += 1;
    }
  }

  const availableForPayout = Math.max(
    0,
    settledNetEarnings - totalPaidOut - totalPendingPayout
  );

  const statusFilter = query.status || "all";
  const filtered =
    statusFilter === "all"
      ? allPayouts
      : allPayouts.filter((p) => p.status === statusFilter);

  return {
    currency: {
      code: config?.currencyCode || "INR",
      symbol: config?.currencySymbol || "₹",
    },
    minimumPayoutAmount: Number(config?.minimumPayoutAmount ?? 500),
    payoutSettlementDays: Number(config?.payoutSettlementDays ?? 2),
    payoutMethods: config?.payoutMethods || [],
    summary: {
      settledNetEarnings,
      escrowNetEarnings,
      totalPaidOut,
      totalPendingPayout,
      availableForPayout,
      settledCount,
      pendingCount,
      totalRequestsCount: allPayouts.length,
    },
    bankAccount,
    payouts: filtered.map((p) => p.toSafeObject()),
  };
}

export async function updateVendorBankAccount(userId, payload) {
  const vendor = await Vendor.findOne({ userId });
  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const incomingAcct = String(payload.bankAccountNumber || "").trim();
  if (!incomingAcct && !vendor.bankAccountNumber) {
    throw new AppError(
      "Please enter a 9 to 18 digit bank account number",
      400,
      "BANK_ACCOUNT_NUMBER_REQUIRED"
    );
  }

  vendor.bankAccountHolderName = payload.bankAccountHolderName;
  vendor.bankName = payload.bankName;
  vendor.bankIfscCode = payload.bankIfscCode.toUpperCase();
  if (incomingAcct) {
    vendor.bankAccountNumber = incomingAcct;
  }

  await vendor.save();
  const safeVendor = vendor.toSafeObject();
  return buildBankAccountSummary(safeVendor);
}

export async function requestVendorPayout(userId, payload) {
  const [vendor, config, earningsReport, existingPayouts] = await Promise.all([
    Vendor.findOne({ userId }),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
    getVendorEarningsReport(userId, {
      period: "all",
      settlement: "all",
      vehicleId: "all",
    }),
    VendorPayout.find({
      vendorUserId: userId,
      status: { $in: ["requested", "processing", "settled"] },
    })
      .select("amount status")
      .lean(),
  ]);

  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  if (["suspended", "rejected"].includes(vendor.approvalStatus)) {
    throw new AppError(
      "Your vendor account is not eligible for payouts while suspended or rejected",
      403,
      "ACCOUNT_NOT_ELIGIBLE"
    );
  }

  const safeVendor = vendor.toSafeObject();
  const bankAccount = buildBankAccountSummary(safeVendor);
  if (!bankAccount.hasBankAccount) {
    throw new AppError(
      "Please save your complete bank account details (holder name, bank name, account number, and IFSC) before requesting a payout",
      400,
      "BANK_ACCOUNT_INCOMPLETE"
    );
  }

  const allowedMethods = config?.payoutMethods || [];
  if (
    allowedMethods.length > 0 &&
    !allowedMethods.includes(payload.transferMethod)
  ) {
    throw new AppError(
      "Selected payout transfer method is not supported",
      400,
      "INVALID_PAYOUT_METHOD"
    );
  }

  const settledNetEarnings = Number(
    earningsReport.summary?.settledNetEarnings || 0
  );
  const committedTotal = existingPayouts.reduce(
    (sum, p) => sum + Number(p.amount || 0),
    0
  );
  const availableForPayout = Math.max(0, settledNetEarnings - committedTotal);
  const minPayout = Number(config?.minimumPayoutAmount ?? 500);
  const requestedAmount = Math.round(Number(payload.amount || 0));

  if (requestedAmount < minPayout) {
    throw new AppError(
      `Minimum withdrawal amount is ${config?.currencySymbol || "₹"}${minPayout}`,
      400,
      "BELOW_MINIMUM_PAYOUT"
    );
  }

  if (requestedAmount > availableForPayout) {
    throw new AppError(
      `Requested amount exceeds available withdrawable balance (${config?.currencySymbol || "₹"}${availableForPayout})`,
      400,
      "INSUFFICIENT_WITHDRAWABLE_BALANCE"
    );
  }

  const payout = await VendorPayout.create({
    payoutCode: generatePayoutCode(),
    vendorUserId: userId,
    vendorId: vendor._id,
    amount: requestedAmount,
    currency: config?.currencyCode || "INR",
    transferMethod: payload.transferMethod,
    status: "requested",
    notes: payload.notes || "",
    bankSnapshot: {
      bankName: bankAccount.bankName,
      bankAccountHolderName: bankAccount.bankAccountHolderName,
      bankAccountNumberMasked: bankAccount.bankAccountNumberMasked,
      bankIfscCode: bankAccount.bankIfscCode,
    },
    requestedAt: new Date(),
  });

  await createNotification({
    userId,
    category: "payment",
    title: `Payout Request Submitted (${payout.payoutCode})`,
    message: `Withdrawal request for ${config?.currencySymbol || "₹"}${requestedAmount.toLocaleString("en-IN")} via ${payload.transferMethod} to ${bankAccount.bankName} (${bankAccount.bankAccountNumberMasked}) is queued for settlement.`,
    actionUrl: "/payouts",
  });

  return payout.toSafeObject();
}

export async function cancelVendorPayout(userId, payoutId) {
  const payout = await VendorPayout.findOne({
    _id: payoutId,
    vendorUserId: userId,
  });

  if (!payout) {
    throw new AppError("Payout request not found", 404, "PAYOUT_NOT_FOUND");
  }

  if (payout.status !== "requested") {
    throw new AppError(
      "Only payouts in 'requested' status can be cancelled",
      409,
      "PAYOUT_NOT_CANCELLABLE"
    );
  }

  payout.status = "cancelled";
  await payout.save();
  return payout.toSafeObject();
}

export async function processVendorPayoutAdmin(adminUserId, payoutId, payload) {
  const payout = await VendorPayout.findById(payoutId);
  if (!payout) {
    throw new AppError("Payout request not found", 404, "PAYOUT_NOT_FOUND");
  }

  payout.status = payload.status;
  payout.processedBy = adminUserId;
  if (payload.utrReference !== undefined) {
    payout.utrReference = payload.utrReference;
  }
  if (payload.status === "failed" && payload.failureReason !== undefined) {
    payout.failureReason = payload.failureReason;
  }
  if (payload.status === "settled" || payload.status === "failed") {
    payout.processedAt = new Date();
  }

  await payout.save();
  return payout.toSafeObject();
}
