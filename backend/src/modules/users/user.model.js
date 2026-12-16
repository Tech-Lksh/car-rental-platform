import mongoose from "mongoose";
import { blindIndex, decryptField, encryptField } from "../../utils/crypto.js";

const ENCRYPTED_PII_FIELDS = [
  "fullName",
  "email",
  "phone",
  "dateOfBirth",
  "gender",
  "city",
  "address",
  "pincode",
  "emergencyContactName",
  "emergencyContactPhone",
  "profilePhoto",
  "blockedReason",
];

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    emailHash: { type: String, required: true, unique: true, index: true },
    phone: { type: String, required: true },
    phoneHash: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["customer", "vendor", "admin"],
      default: "customer",
      index: true,
    },
    dateOfBirth: { type: String, default: "" },
    gender: { type: String, default: "" },
    city: { type: String, default: "" },
    address: { type: String, default: "" },
    pincode: { type: String, default: "" },
    emergencyContactName: { type: String, default: "" },
    emergencyContactPhone: { type: String, default: "" },
    profilePhoto: { type: String, default: "" },
    verified: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false },
    blockedReason: { type: String, default: "" },
    blockedAt: { type: Date, default: null },
    tokenVersion: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

userSchema.pre("validate", function computeBlindIndexes() {
  if (this.email && !String(this.email).startsWith("v1:")) {
    this.emailHash = blindIndex(this.email);
  }
  if (this.phone && !String(this.phone).startsWith("v1:")) {
    this.phoneHash = blindIndex(this.phone);
  }
});

userSchema.pre("save", function encryptSensitiveFields() {
  for (const field of ENCRYPTED_PII_FIELDS) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }
});

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    fullName: decryptField(this.fullName),
    email: decryptField(this.email),
    phone: decryptField(this.phone),
    role: this.role,
    dateOfBirth: decryptField(this.dateOfBirth),
    gender: decryptField(this.gender),
    city: decryptField(this.city),
    address: decryptField(this.address),
    pincode: decryptField(this.pincode),
    emergencyContactName: decryptField(this.emergencyContactName),
    emergencyContactPhone: decryptField(this.emergencyContactPhone),
    profilePhoto: decryptField(this.profilePhoto),
    verified: Boolean(this.verified),
    isBlocked: Boolean(this.isBlocked),
    blockedReason: decryptField(this.blockedReason || ""),
    blockedAt: this.blockedAt || null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const User = mongoose.model("User", userSchema);
export default User;
