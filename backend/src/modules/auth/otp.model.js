import mongoose from "mongoose";

const otpTokenSchema = new mongoose.Schema(
  {
    identifierHash: { type: String, required: true, index: true },
    purpose: {
      type: String,
      enum: ["register", "login", "reset"],
      required: true,
    },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: true,
  }
);

otpTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpTokenSchema.index({ identifierHash: 1, purpose: 1 });

const OtpToken = mongoose.model("OtpToken", otpTokenSchema);
export default OtpToken;
