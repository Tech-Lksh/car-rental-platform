import mongoose from "mongoose";

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    campaignName: { type: String, default: "", trim: true },
    badge: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    validTill: { type: String, required: true, trim: true },
    theme: {
      type: String,
      enum: ["blue", "emerald", "amber"],
      default: "blue",
    },
    discountType: {
      type: String,
      enum: ["percentage", "flat"],
      required: true,
    },
    discountValue: { type: Number, required: true, min: 0 },
    minOrderAmount: { type: Number, default: 0, min: 0 },
    maxDiscountAmount: { type: Number, default: 0, min: 0 },
    usageLimit: { type: Number, default: 0, min: 0 },
    usedCount: { type: Number, default: 0, min: 0 },
    showOnHome: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true, index: true },
    startsAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

couponSchema.methods.toPublicObject = function toPublicObject() {
  return {
    id: this._id.toString(),
    code: this.code,
    campaignName: this.campaignName || "",
    badge: this.badge,
    title: this.title,
    description: this.description,
    validTill: this.validTill,
    theme: this.theme,
    discountType: this.discountType,
    discountValue: Number(this.discountValue || 0),
    minOrderAmount: Number(this.minOrderAmount || 0),
    maxDiscountAmount: Number(this.maxDiscountAmount || 0),
    usageLimit: Number(this.usageLimit || 0),
    usedCount: Number(this.usedCount || 0),
    showOnHome: this.showOnHome !== false,
    isActive: Boolean(this.isActive),
    startsAt: this.startsAt || null,
    expiresAt: this.expiresAt || null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Coupon = mongoose.model("Coupon", couponSchema);
export default Coupon;
