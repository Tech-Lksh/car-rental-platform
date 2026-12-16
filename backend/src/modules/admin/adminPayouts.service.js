import crypto from "node:crypto";
import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import { createNotification } from "../notifications/notification.service.js";
import Refund from "../payments/refund.model.js";
import Vendor from "../vendors/vendor.model.js";
import { getVendorEarningsReport } from "../vendors/vendorEarnings.service.js";
import VendorPayout from "../vendors/vendorPayout.model.js";
import { resolveEffectiveCommissionPercent } from "./adminCommission.service.js";

function generatePayoutCode() {
  const now = new Date();
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `PO-${yy}${mm}${dd}-${suffix}`;
}

function generateUtrReference() {
  const ts = Date.now().toString().slice(-8);
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `UTR${ts}${rand}`;
}

async function computeVendorSettlementBalances(config, vendors, allPayouts) {
  const [bookings, refunds] = await Promise.all([
    Booking.find({
      status: { $in: ["confirmed", "ongoing", "completed", "cancelled"] },
    })
      .select(
        "vendorId vendorUserId status paymentStatus pricing tripTimeline vehicleSnapshot"
      )
      .lean(),
    Refund.find().select("bookingId status deductionAmount").lean(),
  ]);

  const refundByBookingId = new Map(
    refunds.map((r) => [r.bookingId.toString(), r])
  );

  const ledgerByVendorId = new Map();
  const vendorByUserId = new Map();
  const vendorByName = new Map();

  for (const v of vendors) {
    const safe = v.toSafeObject();
    const hasBankAccount = Boolean(
      safe.bankName &&
        safe.bankAccountHolderName &&
        safe.bankAccountNumberMasked &&
        safe.bankIfscCode
    );
    const entry = {
      vendorId: safe.id,
      vendorUserId: safe.userId,
      businessName: safe.businessName,
      city: safe.city,
      approvalStatus: safe.approvalStatus,
      hasBankAccount,
      bankSnapshot: {
        bankName: safe.bankName || "",
        bankAccountHolderName: safe.bankAccountHolderName || "",
        bankAccountNumberMasked: safe.bankAccountNumberMasked || "",
        bankIfscCode: safe.bankIfscCode || "",
      },
      settledNetEarnings: 0,
      escrowNetEarnings: 0,
      totalPaidOut: 0,
      totalPendingPayout: 0,
      availableForPayout: 0,
    };
    ledgerByVendorId.set(safe.id, entry);
    if (safe.userId) vendorByUserId.set(safe.userId, safe.id);
    if (safe.businessName) {
      vendorByName.set(safe.businessName.trim().toLowerCase(), safe.id);
    }
  }

  for (const booking of bookings) {
    let vId = booking.vendorId ? booking.vendorId.toString() : "";
    if (!vId && booking.vendorUserId) {
      vId = vendorByUserId.get(booking.vendorUserId.toString()) || "";
    }
    if (!vId && booking.vehicleSnapshot?.vendorName) {
      vId =
        vendorByName.get(
          booking.vehicleSnapshot.vendorName.trim().toLowerCase()
        ) || "";
    }
    const target = ledgerByVendorId.get(vId);
    if (!target) continue;

    const refund = refundByBookingId.get(booking._id.toString()) || null;
    const isCancelled = booking.status === "cancelled";
    const isPaidActive =
      booking.paymentStatus === "paid" &&
      ["confirmed", "ongoing", "completed"].includes(booking.status);

    if (
      !isPaidActive &&
      !(isCancelled && refund && Number(refund.deductionAmount || 0) > 0)
    ) {
      continue;
    }

    const p = booking.pricing || {};
    let grossEarnings = 0;
    let isSettled = false;

    if (isPaidActive) {
      const rentalAfterDiscount = Math.max(
        0,
        Number(p.rentalAmount || 0) - Number(p.discountAmount || 0)
      );
      grossEarnings =
        rentalAfterDiscount +
        Number(p.extraCharges?.differentDropoffFee || 0) +
        Number(p.extraCharges?.addOnsTotal || 0) +
        Number(booking.tripTimeline?.extraChargesDeducted || 0);
      isSettled = booking.status === "completed";
    } else if (isCancelled && refund) {
      grossEarnings = Number(refund.deductionAmount || 0);
      isSettled = true;
    }

    const rate = resolveEffectiveCommissionPercent(config, {
      vendorId: vId,
      category: booking.vehicleSnapshot?.category,
    });
    const commission = Math.round((grossEarnings * rate) / 100);
    const netEarnings = Math.max(0, grossEarnings - commission);

    if (isSettled) {
      target.settledNetEarnings += netEarnings;
    } else {
      target.escrowNetEarnings += netEarnings;
    }
  }

  for (const payout of allPayouts) {
    const vId = payout.vendorId ? payout.vendorId.toString() : "";
    const target = ledgerByVendorId.get(vId);
    if (!target) continue;
    const amt = Number(payout.amount || 0);
    if (payout.status === "settled") {
      target.totalPaidOut += amt;
    } else if (["requested", "processing"].includes(payout.status)) {
      target.totalPendingPayout += amt;
    }
  }

  const vendorBalances = Array.from(ledgerByVendorId.values())
    .map((entry) => ({
      ...entry,
      availableForPayout: Math.max(
        0,
        entry.settledNetEarnings - entry.totalPaidOut - entry.totalPendingPayout
      ),
    }))
    .sort(
      (a, b) =>
        b.availableForPayout - a.availableForPayout ||
        b.settledNetEarnings - a.settledNetEarnings
    );

  return vendorBalances;
}

export async function listPayoutsForAdmin(query = {}) {
  const filter = {};
  if (query.status && query.status !== "all") {
    filter.status = query.status;
  }
  if (query.method && query.method !== "all") {
    filter.transferMethod = query.method;
  }

  const [payouts, allPayouts, vendors, config] = await Promise.all([
    VendorPayout.find(filter)
      .populate("vendorId", "businessName city approvalStatus registrationType")
      .populate("vendorUserId", "fullName email phone")
      .sort({ requestedAt: -1, createdAt: -1 }),
    VendorPayout.find().select("vendorId status amount transferMethod").lean(),
    Vendor.find().sort({ businessName: 1 }),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  const summary = {
    total: allPayouts.length,
    requested: 0,
    processing: 0,
    settled: 0,
    failed: 0,
    cancelled: 0,
    pendingCount: 0,
    totalPendingAmount: 0,
    totalSettledAmount: 0,
    totalAvailableToSettle: 0,
  };
  const methodsSet = new Set(config?.payoutMethods || ["IMPS", "NEFT", "RTGS"]);

  for (const row of allPayouts) {
    const amt = Number(row.amount || 0);
    if (row.transferMethod) methodsSet.add(row.transferMethod);
    if (row.status === "requested") {
      summary.requested += 1;
      summary.pendingCount += 1;
      summary.totalPendingAmount += amt;
    } else if (row.status === "processing") {
      summary.processing += 1;
      summary.pendingCount += 1;
      summary.totalPendingAmount += amt;
    } else if (row.status === "settled") {
      summary.settled += 1;
      summary.totalSettledAmount += amt;
    } else if (row.status === "failed") {
      summary.failed += 1;
    } else if (row.status === "cancelled") {
      summary.cancelled += 1;
    }
  }

  const vendorBalances = await computeVendorSettlementBalances(
    config,
    vendors,
    allPayouts
  );
  summary.totalAvailableToSettle = vendorBalances.reduce(
    (sum, vb) => sum + Number(vb.availableForPayout || 0),
    0
  );

  const serialized = payouts.map((item) => {
    const safe = item.toSafeObject();
    const vendorDoc =
      item.vendorId && typeof item.vendorId === "object"
        ? {
            id: item.vendorId._id?.toString() || safe.vendorId,
            businessName: item.vendorId.businessName || "",
            city: item.vendorId.city || "",
            approvalStatus: item.vendorId.approvalStatus || "",
            registrationType: item.vendorId.registrationType || "",
          }
        : null;
    const vendorUserDoc =
      item.vendorUserId &&
      typeof item.vendorUserId === "object" &&
      typeof item.vendorUserId.toSafeObject === "function"
        ? item.vendorUserId.toSafeObject()
        : null;

    return {
      ...safe,
      vendorId: vendorDoc?.id || safe.vendorId,
      vendorUserId: vendorUserDoc?.id || safe.vendorUserId,
      vendor: vendorDoc,
      vendorUser: vendorUserDoc
        ? {
            id: vendorUserDoc.id,
            fullName: vendorUserDoc.fullName,
            email: vendorUserDoc.email,
            phone: vendorUserDoc.phone,
          }
        : null,
    };
  });

  const searchLower = String(query.search || "").trim().toLowerCase();
  const filtered = searchLower
    ? serialized.filter((item) => {
        const haystack = [
          item.payoutCode,
          item.utrReference,
          item.notes,
          item.transferMethod,
          item.vendor?.businessName,
          item.vendor?.city,
          item.vendorUser?.fullName,
          item.vendorUser?.email,
          item.bankSnapshot?.bankName,
          item.bankSnapshot?.bankIfscCode,
          item.bankSnapshot?.bankAccountNumberMasked,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(searchLower);
      })
    : serialized;

  return {
    currency: {
      code: config?.currencyCode || "INR",
      symbol: config?.currencySymbol || "₹",
    },
    payoutSettlementDays: Number(config?.payoutSettlementDays ?? 2),
    minimumPayoutAmount: Number(config?.minimumPayoutAmount ?? 500),
    methods: Array.from(methodsSet),
    payouts: filtered,
    summary,
    vendorBalances,
  };
}

export async function getPayoutDetailsForAdmin(payoutId) {
  const payout = await VendorPayout.findById(payoutId);
  if (!payout) {
    throw new AppError("Payout request not found", 404, "PAYOUT_NOT_FOUND");
  }

  const [vendor, earningsReport, vendorPayouts] = await Promise.all([
    Vendor.findById(payout.vendorId).populate("userId", "fullName email phone"),
    payout.vendorUserId
      ? getVendorEarningsReport(payout.vendorUserId, {
          period: "all",
          settlement: "all",
          vehicleId: "all",
        }).catch(() => null)
      : null,
    VendorPayout.find({ vendorId: payout.vendorId })
      .sort({ requestedAt: -1 })
      .limit(10),
  ]);

  const safeVendor = vendor ? vendor.toSafeObject() : null;
  const vendorUser =
    vendor?.userId && typeof vendor.userId.toSafeObject === "function"
      ? vendor.userId.toSafeObject()
      : null;

  return {
    payout: payout.toSafeObject(),
    vendor: safeVendor,
    vendorUser,
    earningsSummary: earningsReport?.summary || null,
    commissionPercent: earningsReport?.commissionPercent ?? null,
    recentPayouts: vendorPayouts.map((p) => p.toSafeObject()),
  };
}

export async function createPayoutByAdmin(adminUserId, payload) {
  const [vendor, config, existingPayouts] = await Promise.all([
    Vendor.findById(payload.vendorId),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
    VendorPayout.find({
      vendorId: payload.vendorId,
      status: { $in: ["requested", "processing", "settled"] },
    })
      .select("amount status")
      .lean(),
  ]);

  if (!vendor) {
    throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
  }

  if (["suspended", "rejected"].includes(vendor.approvalStatus)) {
    throw new AppError(
      `Cannot initiate payout for vendor in "${vendor.approvalStatus}" status`,
      400,
      "VENDOR_NOT_ELIGIBLE"
    );
  }

  const safeVendor = vendor.toSafeObject();
  const hasBankAccount = Boolean(
    safeVendor.bankName &&
      safeVendor.bankAccountHolderName &&
      safeVendor.bankAccountNumberMasked &&
      safeVendor.bankIfscCode
  );
  if (!hasBankAccount) {
    throw new AppError(
      `${safeVendor.businessName} has not configured complete bank account details`,
      400,
      "BANK_ACCOUNT_INCOMPLETE"
    );
  }

  const earningsReport = await getVendorEarningsReport(vendor.userId, {
    period: "all",
    settlement: "all",
    vehicleId: "all",
  });
  const settledNetEarnings = Number(
    earningsReport.summary?.settledNetEarnings || 0
  );
  const committedTotal = existingPayouts.reduce(
    (sum, p) => sum + Number(p.amount || 0),
    0
  );
  const availableForPayout = Math.max(0, settledNetEarnings - committedTotal);
  const amount = Math.round(Number(payload.amount || 0));

  if (amount <= 0 || amount > availableForPayout) {
    throw new AppError(
      `Payout amount (${config?.currencySymbol || "₹"}${amount}) exceeds vendor available settled balance (${config?.currencySymbol || "₹"}${availableForPayout})`,
      400,
      "INSUFFICIENT_WITHDRAWABLE_BALANCE"
    );
  }

  const initialStatus = payload.initialStatus || "processing";
  const utrReference =
    payload.utrReference?.trim() ||
    (initialStatus === "settled" ? generateUtrReference() : "");

  const payout = await VendorPayout.create({
    payoutCode: generatePayoutCode(),
    vendorUserId: vendor.userId,
    vendorId: vendor._id,
    amount,
    currency: config?.currencyCode || "INR",
    transferMethod: payload.transferMethod || "IMPS",
    status: initialStatus,
    utrReference,
    notes: payload.notes || "Admin-initiated vendor settlement",
    bankSnapshot: {
      bankName: safeVendor.bankName,
      bankAccountHolderName: safeVendor.bankAccountHolderName,
      bankAccountNumberMasked: safeVendor.bankAccountNumberMasked,
      bankIfscCode: safeVendor.bankIfscCode,
    },
    requestedAt: new Date(),
    processedAt: initialStatus === "settled" ? new Date() : null,
    processedBy: initialStatus === "requested" ? null : adminUserId,
  });

  await createNotification({
    userId: vendor.userId,
    category: "payment",
    title: `Settlement Payout ${initialStatus === "settled" ? "Settled" : "Initiated"} (${payout.payoutCode})`,
    message: `Admin ${
      initialStatus === "settled" ? "settled" : "initiated"
    } a payout of ${config?.currencySymbol || "₹"}${amount.toLocaleString("en-IN")} via ${payout.transferMethod}${
      utrReference ? ` (UTR: ${utrReference})` : ""
    }.`,
    actionUrl: "/payouts",
  }).catch(() => {});

  return payout.toSafeObject();
}

export async function processPayoutByAdmin(adminUserId, payoutId, payload) {
  const payout = await VendorPayout.findById(payoutId);
  if (!payout) {
    throw new AppError("Payout request not found", 404, "PAYOUT_NOT_FOUND");
  }

  if (["settled", "cancelled"].includes(payout.status)) {
    throw new AppError(
      `Payout ${payout.payoutCode} is already "${payout.status}" and cannot be modified`,
      400,
      "PAYOUT_IMMUTABLE"
    );
  }

  const nextStatus = payload.status;
  payout.status = nextStatus;
  payout.processedBy = adminUserId;

  if (payload.notes) {
    payout.notes = payload.notes;
  }

  if (nextStatus === "settled") {
    const existingUtr = payout.toSafeObject().utrReference;
    payout.utrReference =
      String(payload.utrReference || "").trim() ||
      existingUtr ||
      generateUtrReference();
    payout.failureReason = "";
    payout.processedAt = new Date();
  } else if (nextStatus === "processing") {
    if (payload.utrReference) {
      payout.utrReference = String(payload.utrReference).trim();
    }
    payout.failureReason = "";
  } else if (nextStatus === "failed") {
    payout.failureReason = payload.failureReason;
    payout.processedAt = new Date();
  }

  await payout.save();
  const safe = payout.toSafeObject();

  if (payout.vendorUserId) {
    const title =
      nextStatus === "settled"
        ? `Payout Settled (${safe.payoutCode})`
        : nextStatus === "failed"
        ? `Payout Failed (${safe.payoutCode})`
        : `Payout Processing (${safe.payoutCode})`;
    const message =
      nextStatus === "settled"
        ? `Your payout of ${safe.currency === "INR" ? "₹" : ""}${safe.amount.toLocaleString("en-IN")} via ${safe.transferMethod} has been settled${
            safe.utrReference ? ` (UTR: ${safe.utrReference})` : ""
          }.`
        : nextStatus === "failed"
        ? `Your payout ${safe.payoutCode} could not be completed (${safe.failureReason}). Funds have been returned to your withdrawable balance.`
        : `Your payout request ${safe.payoutCode} for ${safe.currency === "INR" ? "₹" : ""}${safe.amount.toLocaleString("en-IN")} is now being processed.`;

    await createNotification({
      userId: payout.vendorUserId,
      category: "payment",
      title,
      message,
      actionUrl: "/payouts",
    }).catch(() => {});
  }

  return safe;
}
