import mongoose from "mongoose";
import { decryptField, encryptField } from "../../utils/crypto.js";

const ENCRYPTED_NOTIFICATION_FIELDS = ["title", "message"];

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: ["booking", "payment", "pickup_reminder", "refund", "kyc", "support"],
      required: true,
      index: true,
    },
    channel: {
      type: String,
      enum: ["in_app", "email", "sms"],
      default: "in_app",
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    relatedBookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
    },
    actionUrl: { type: String, default: "" },
    reminderKey: { type: String, sparse: true, unique: true },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

notificationSchema.pre("save", function encryptNotificationFields() {
  for (const field of ENCRYPTED_NOTIFICATION_FIELDS) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }
});

notificationSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    userId: this.userId.toString(),
    category: this.category,
    channel: this.channel,
    title: decryptField(this.title),
    message: decryptField(this.message),
    relatedBookingId: this.relatedBookingId
      ? this.relatedBookingId.toString()
      : null,
    actionUrl: this.actionUrl || "",
    isRead: this.isRead,
    readAt: this.readAt || null,
    createdAt: this.createdAt,
  };
};

const Notification = mongoose.model("Notification", notificationSchema);
export default Notification;
