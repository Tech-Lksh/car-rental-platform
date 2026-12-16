import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import Coupon from "../catalog/coupon.model.js";

function parseOptionalDate(value, label) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(`Invalid ${label} date`, 400, "INVALID_DATE");
  }
  return parsed;
}

function resolveCampaignStatus(coupon, now = new Date()) {
  if (!coupon.isActive) return "inactive";
  if (coupon.expiresAt && new Date(coupon.expiresAt) <= now) return "expired";
  if (coupon.startsAt && new Date(coupon.startsAt) > now) return "scheduled";
  return "active";
}

function buildValidTillLabel(validTill, expiresAt) {
  if (validTill && String(validTill).trim()) {
    return String(validTill).trim();
  }
  if (expiresAt) {
    return `Valid till ${new Date(expiresAt).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })}`;
  }
  return "Ongoing campaign";
}

function serializeCoupon(coupon, usageStats = null) {
  const base =
    typeof coupon.toPublicObject === "function"
      ? coupon.toPublicObject()
      : {
          id: coupon._id.toString(),
          code: coupon.code,
          campaignName: coupon.campaignName || "",
          badge: coupon.badge,
          title: coupon.title,
          description: coupon.description,
          validTill: coupon.validTill,
          theme: coupon.theme || "blue",
          discountType: coupon.discountType,
          discountValue: Number(coupon.discountValue || 0),
          minOrderAmount: Number(coupon.minOrderAmount || 0),
          maxDiscountAmount: Number(coupon.maxDiscountAmount || 0),
          usageLimit: Number(coupon.usageLimit || 0),
          usedCount: Number(coupon.usedCount || 0),
          showOnHome: coupon.showOnHome !== false,
          isActive: Boolean(coupon.isActive),
          startsAt: coupon.startsAt || null,
          expiresAt: coupon.expiresAt || null,
          createdAt: coupon.createdAt,
          updatedAt: coupon.updatedAt,
        };

  const bookingsUsedCount = usageStats?.redemptions ?? 0;
  return {
    ...base,
    usedCount: Math.max(base.usedCount, bookingsUsedCount),
    campaignStatus: resolveCampaignStatus(base),
    analytics: {
      redemptions: Math.max(base.usedCount, bookingsUsedCount),
      totalDiscountGranted: usageStats?.totalDiscountGranted ?? 0,
      grossBookingRevenue: usageStats?.grossBookingRevenue ?? 0,
    },
  };
}

export async function listCouponsForAdmin(query = {}) {
  const filter = {};
  if (query.discountType && query.discountType !== "all") {
    filter.discountType = query.discountType;
  }

  const [coupons, allCoupons, couponBookings] = await Promise.all([
    Coupon.find(filter).sort({ createdAt: -1 }),
    Coupon.find().select("isActive startsAt expiresAt usedCount").lean(),
    Booking.find({
      "pricing.couponCode": { $nin: ["", null] },
      status: { $ne: "cancelled" },
    })
      .select("pricing.couponCode pricing.discountAmount pricing.totalPayable")
      .lean(),
  ]);

  const usageMap = new Map();
  let totalDiscountGiven = 0;

  for (const b of couponBookings) {
    const code = String(b.pricing?.couponCode || "").trim().toUpperCase();
    if (!code) continue;
    const discount = Number(b.pricing?.discountAmount || 0);
    const total = Number(b.pricing?.totalPayable || 0);
    totalDiscountGiven += discount;

    const curr = usageMap.get(code) || {
      redemptions: 0,
      totalDiscountGranted: 0,
      grossBookingRevenue: 0,
    };
    curr.redemptions += 1;
    curr.totalDiscountGranted += discount;
    curr.grossBookingRevenue += total;
    usageMap.set(code, curr);
  }

  const now = new Date();
  const summary = {
    total: allCoupons.length,
    active: 0,
    inactive: 0,
    expired: 0,
    scheduled: 0,
    totalRedemptions: couponBookings.length,
    totalDiscountGiven,
  };

  for (const c of allCoupons) {
    const st = resolveCampaignStatus(c, now);
    if (summary[st] !== undefined) summary[st] += 1;
  }

  let serialized = coupons.map((c) => serializeCoupon(c, usageMap.get(c.code)));

  if (query.status && query.status !== "all") {
    serialized = serialized.filter((item) => item.campaignStatus === query.status);
  }

  const searchLower = String(query.search || "").trim().toLowerCase();
  if (searchLower) {
    serialized = serialized.filter((item) => {
      const haystack = [
        item.code,
        item.campaignName,
        item.badge,
        item.title,
        item.description,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(searchLower);
    });
  }

  return {
    coupons: serialized,
    summary,
  };
}

export async function createCouponByAdmin(payload) {
  const code = String(payload.code || "").trim().toUpperCase();
  const existing = await Coupon.findOne({ code }).lean();
  if (existing) {
    throw new AppError(
      `Coupon code "${code}" already exists`,
      409,
      "COUPON_EXISTS"
    );
  }

  const startsAt = parseOptionalDate(payload.startsAt, "campaign start");
  const expiresAt = parseOptionalDate(payload.expiresAt, "campaign expiry");
  if (startsAt && expiresAt && expiresAt <= startsAt) {
    throw new AppError(
      "Campaign expiry date must be after start date",
      400,
      "INVALID_CAMPAIGN_DATES"
    );
  }

  const coupon = await Coupon.create({
    code,
    campaignName: payload.campaignName || "",
    badge: payload.badge,
    title: payload.title,
    description: payload.description,
    validTill: buildValidTillLabel(payload.validTill, expiresAt),
    theme: payload.theme || "blue",
    discountType: payload.discountType,
    discountValue: Number(payload.discountValue),
    minOrderAmount: Number(payload.minOrderAmount || 0),
    maxDiscountAmount: Number(payload.maxDiscountAmount || 0),
    usageLimit: Number(payload.usageLimit || 0),
    showOnHome: payload.showOnHome !== false,
    isActive: payload.isActive !== false,
    startsAt,
    expiresAt,
  });

  return serializeCoupon(coupon);
}

export async function updateCouponByAdmin(couponId, payload) {
  const coupon = await Coupon.findById(couponId);
  if (!coupon) {
    throw new AppError("Coupon not found", 404, "COUPON_NOT_FOUND");
  }

  if (payload.code !== undefined) {
    const nextCode = String(payload.code).trim().toUpperCase();
    if (nextCode !== coupon.code) {
      const duplicate = await Coupon.findOne({
        _id: { $ne: coupon._id },
        code: nextCode,
      }).lean();
      if (duplicate) {
        throw new AppError(
          `Another coupon already uses code "${nextCode}"`,
          409,
          "COUPON_EXISTS"
        );
      }
      coupon.code = nextCode;
    }
  }

  const nextStartsAt =
    payload.startsAt !== undefined
      ? parseOptionalDate(payload.startsAt, "campaign start")
      : coupon.startsAt;
  const nextExpiresAt =
    payload.expiresAt !== undefined
      ? parseOptionalDate(payload.expiresAt, "campaign expiry")
      : coupon.expiresAt;

  if (nextStartsAt && nextExpiresAt && nextExpiresAt <= nextStartsAt) {
    throw new AppError(
      "Campaign expiry date must be after start date",
      400,
      "INVALID_CAMPAIGN_DATES"
    );
  }

  if (payload.campaignName !== undefined) coupon.campaignName = payload.campaignName;
  if (payload.badge !== undefined) coupon.badge = payload.badge;
  if (payload.title !== undefined) coupon.title = payload.title;
  if (payload.description !== undefined) coupon.description = payload.description;
  if (payload.theme !== undefined) coupon.theme = payload.theme;
  if (payload.discountType !== undefined) coupon.discountType = payload.discountType;
  if (payload.discountValue !== undefined) {
    coupon.discountValue = Number(payload.discountValue);
  }
  if (payload.minOrderAmount !== undefined) {
    coupon.minOrderAmount = Number(payload.minOrderAmount);
  }
  if (payload.maxDiscountAmount !== undefined) {
    coupon.maxDiscountAmount = Number(payload.maxDiscountAmount);
  }
  if (payload.usageLimit !== undefined) {
    coupon.usageLimit = Number(payload.usageLimit);
  }
  if (payload.showOnHome !== undefined) {
    coupon.showOnHome = Boolean(payload.showOnHome);
  }
  if (payload.isActive !== undefined) {
    coupon.isActive = Boolean(payload.isActive);
  }

  coupon.startsAt = nextStartsAt;
  coupon.expiresAt = nextExpiresAt;
  if (payload.validTill !== undefined) {
    coupon.validTill = buildValidTillLabel(payload.validTill, nextExpiresAt);
  }

  await coupon.save();
  return serializeCoupon(coupon);
}

export async function toggleCouponStatusByAdmin(couponId, isActive) {
  const coupon = await Coupon.findById(couponId);
  if (!coupon) {
    throw new AppError("Coupon not found", 404, "COUPON_NOT_FOUND");
  }

  coupon.isActive = Boolean(isActive);
  await coupon.save();
  return serializeCoupon(coupon);
}

export async function deleteCouponByAdmin(couponId) {
  const coupon = await Coupon.findByIdAndDelete(couponId);
  if (!coupon) {
    throw new AppError("Coupon not found", 404, "COUPON_NOT_FOUND");
  }
  return { id: coupon._id.toString(), code: coupon.code };
}
