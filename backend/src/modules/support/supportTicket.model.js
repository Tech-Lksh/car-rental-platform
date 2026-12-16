import mongoose from "mongoose";
import { decryptField, encryptField } from "../../utils/crypto.js";

const messageSchema = new mongoose.Schema(
  {
    senderRole: {
      type: String,
      enum: ["customer", "vendor", "admin", "guest"],
      required: true,
    },
    senderName: { type: String, required: true },
    text: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const supportTicketSchema = new mongoose.Schema(
  {
    ticketCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    role: {
      type: String,
      enum: ["customer", "vendor", "guest"],
      default: "customer",
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
    },
    type: {
      type: String,
      enum: ["contact", "complaint", "support_ticket"],
      default: "support_ticket",
      index: true,
    },
    category: { type: String, required: true, trim: true },
    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },
    contactName: { type: String, required: true },
    contactEmail: { type: String, required: true },
    contactPhone: { type: String, default: "" },
    subject: { type: String, required: true },
    description: { type: String, required: true },
    messages: [messageSchema],
    status: {
      type: String,
      enum: ["open", "in_progress", "resolved", "closed"],
      default: "open",
      index: true,
    },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

supportTicketSchema.pre("save", function encryptSupportFields() {
  const fields = [
    "contactName",
    "contactEmail",
    "contactPhone",
    "subject",
    "description",
  ];
  for (const field of fields) {
    if (this[field] !== undefined && this[field] !== null && this[field] !== "") {
      this[field] = encryptField(this[field]);
    }
  }

  if (Array.isArray(this.messages)) {
    for (const msg of this.messages) {
      if (msg.senderName) msg.senderName = encryptField(msg.senderName);
      if (msg.text) msg.text = encryptField(msg.text);
    }
  }
});

supportTicketSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    ticketCode: this.ticketCode,
    userId: this.userId ? this.userId.toString() : null,
    role: this.role,
    bookingId: this.bookingId ? this.bookingId.toString() : null,
    type: this.type,
    category: this.category,
    priority: this.priority,
    contactName: decryptField(this.contactName),
    contactEmail: decryptField(this.contactEmail),
    contactPhone: decryptField(this.contactPhone),
    subject: decryptField(this.subject),
    description: decryptField(this.description),
    messages: (this.messages || []).map((msg) => ({
      senderRole: msg.senderRole,
      senderName: decryptField(msg.senderName),
      text: decryptField(msg.text),
      createdAt: msg.createdAt,
    })),
    status: this.status,
    resolvedAt: this.resolvedAt || null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const SupportTicket = mongoose.model("SupportTicket", supportTicketSchema);
export default SupportTicket;
