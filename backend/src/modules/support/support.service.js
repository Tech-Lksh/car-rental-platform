import crypto from "node:crypto";
import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import { createNotification } from "../notifications/notification.service.js";
import Vehicle from "../vehicles/vehicle.model.js";
import Vendor from "../vendors/vendor.model.js";
import SupportTicket from "./supportTicket.model.js";

function generateTicketCode() {
  return `TKT-${Date.now().toString().slice(-6)}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;
}

export async function getSupportInfo() {
  const config = await PlatformConfig.findOne({ key: "customer_site" }).lean();
  const support = config?.supportInfo || {};

  return {
    email: support.email || "",
    phone: support.phone || "",
    hours: support.hours || "",
    address: support.address || "",
    ticketCategories: support.ticketCategories || [],
    faqs: support.faqs || [],
  };
}

async function getVendorBookingOwnershipFilter(userId) {
  const vendor = await Vendor.findOne({ userId }).lean();
  if (!vendor) {
    return null;
  }

  const vehicles = await Vehicle.find({
    $or: [
      { vendorUserId: userId },
      { vendorId: vendor._id },
      { vendorName: vendor.businessName },
    ],
  })
    .select("_id")
    .lean();

  const vehicleIds = vehicles.map((v) => v._id);
  const ownershipOr = [
    { vendorUserId: userId },
    { vendorId: vendor._id },
    { "vehicleSnapshot.vendorName": vendor.businessName },
  ];
  if (vehicleIds.length > 0) {
    ownershipOr.push({ vehicleId: { $in: vehicleIds } });
  }
  return ownershipOr;
}

export async function getVendorSupportOverview(userId) {
  const [config, ownershipOr] = await Promise.all([
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
    getVendorBookingOwnershipFilter(userId),
  ]);

  const support = config?.supportInfo || {};
  const recentBookings = ownershipOr
    ? await Booking.find({ $or: ownershipOr })
        .select("bookingCode vehicleSnapshot pickupDate status")
        .sort({ createdAt: -1 })
        .limit(20)
        .lean()
    : [];

  return {
    email: support.vendorEmail || support.email || "",
    phone: support.vendorPhone || support.phone || "",
    hours: support.vendorHours || support.hours || "",
    address: support.address || "",
    ticketCategories:
      support.vendorTicketCategories?.length > 0
        ? support.vendorTicketCategories
        : support.ticketCategories || [],
    faqs:
      support.vendorFaqs?.length > 0
        ? support.vendorFaqs
        : support.faqs || [],
    recentBookings: recentBookings.map((b) => ({
      id: b._id.toString(),
      bookingCode: b.bookingCode,
      vehicleName: `${b.vehicleSnapshot?.brand || ""} ${
        b.vehicleSnapshot?.name || ""
      }`.trim(),
      pickupDate: b.pickupDate,
      status: b.status,
    })),
  };
}

export async function submitPublicContact(payload) {
  const ticket = await SupportTicket.create({
    ticketCode: generateTicketCode(),
    role: "guest",
    type: "contact",
    category: payload.category,
    priority: "medium",
    contactName: payload.contactName,
    contactEmail: payload.contactEmail,
    contactPhone: payload.contactPhone || "",
    subject: payload.subject,
    description: payload.description,
    messages: [
      {
        senderRole: "guest",
        senderName: payload.contactName,
        text: payload.description,
      },
    ],
    status: "open",
  });

  return ticket.toSafeObject();
}

export async function createCustomerTicket(user, payload) {
  let validBookingId;
  if (payload.bookingId) {
    let booking = null;
    if (user.role === "vendor") {
      const ownershipOr = await getVendorBookingOwnershipFilter(user._id);
      if (ownershipOr) {
        booking = await Booking.findOne({
          _id: payload.bookingId,
          $or: ownershipOr,
        }).lean();
      }
    } else {
      booking = await Booking.findOne({
        _id: payload.bookingId,
        userId: user._id,
      }).lean();
    }
    if (!booking) {
      throw new AppError("Selected booking not found", 404, "BOOKING_NOT_FOUND");
    }
    validBookingId = booking._id;
  }

  const safeUser = user.toSafeObject();
  const ticketCode = generateTicketCode();

  const ticket = await SupportTicket.create({
    ticketCode,
    userId: user._id,
    role: user.role || "customer",
    ...(validBookingId ? { bookingId: validBookingId } : {}),
    type: payload.type,
    category: payload.category,
    priority: payload.priority,
    contactName: safeUser.fullName,
    contactEmail: safeUser.email,
    contactPhone: safeUser.phone,
    subject: payload.subject,
    description: payload.description,
    messages: [
      {
        senderRole: user.role || "customer",
        senderName: safeUser.fullName,
        text: payload.description,
      },
    ],
    status: "open",
  });

  await createNotification({
    userId: user._id,
    category: "support",
    title: `Support Ticket Created (${ticketCode})`,
    message: `Your ${payload.type === "complaint" ? "complaint" : "support ticket"} "${payload.subject}" has been logged.`,
    ...(validBookingId ? { relatedBookingId: validBookingId } : {}),
    actionUrl: "/support",
  }).catch(() => {});

  return ticket.toSafeObject();
}

export async function listCustomerTickets(userId, statusFilter = "all") {
  const allDocs = await SupportTicket.find({ userId })
    .populate("bookingId", "bookingCode pickupDate status")
    .sort({ createdAt: -1 });
  const safeAll = allDocs.map((item) => {
    const safe = item.toSafeObject();
    const linkedBooking =
      item.bookingId && typeof item.bookingId === "object" && item.bookingId.bookingCode
        ? {
            id: item.bookingId._id.toString(),
            bookingCode: item.bookingId.bookingCode,
            pickupDate: item.bookingId.pickupDate,
            status: item.bookingId.status,
          }
        : null;
    return {
      ...safe,
      bookingId: linkedBooking ? linkedBooking.id : safe.bookingId,
      booking: linkedBooking,
    };
  });

  const counts = {
    all: safeAll.length,
    open: 0,
    in_progress: 0,
    resolved: 0,
    closed: 0,
  };

  for (const t of safeAll) {
    if (counts[t.status] !== undefined) {
      counts[t.status] += 1;
    }
  }

  const filtered =
    statusFilter && statusFilter !== "all"
      ? safeAll.filter((t) => t.status === statusFilter)
      : safeAll;

  return { tickets: filtered, counts };
}

export async function addCustomerTicketReply(user, ticketId, text) {
  const ticket = await SupportTicket.findOne({ _id: ticketId, userId: user._id });
  if (!ticket) {
    throw new AppError("Support ticket not found", 404, "TICKET_NOT_FOUND");
  }

  const safeUser = user.toSafeObject();
  ticket.messages.push({
    senderRole: user.role || "customer",
    senderName: safeUser.fullName,
    text,
    createdAt: new Date(),
  });

  if (ticket.status === "resolved" || ticket.status === "closed") {
    ticket.status = "open";
  }

  await ticket.save();
  return ticket.toSafeObject();
}

export async function closeUserTicket(userId, ticketId) {
  const ticket = await SupportTicket.findOne({ _id: ticketId, userId });
  if (!ticket) {
    throw new AppError("Support ticket not found", 404, "TICKET_NOT_FOUND");
  }
  ticket.status = "closed";
  if (!ticket.resolvedAt) {
    ticket.resolvedAt = new Date();
  }
  await ticket.save();
  return ticket.toSafeObject();
}

export async function updateTicketByAdmin(adminUser, ticketId, { status, replyText }) {
  const ticket = await SupportTicket.findById(ticketId);
  if (!ticket) {
    throw new AppError("Support ticket not found", 404, "TICKET_NOT_FOUND");
  }

  ticket.status = status;
  if (status === "resolved" || status === "closed") {
    ticket.resolvedAt = new Date();
  }

  if (replyText) {
    const safeAdmin = adminUser.toSafeObject();
    ticket.messages.push({
      senderRole: "admin",
      senderName: safeAdmin.fullName,
      text: replyText,
      createdAt: new Date(),
    });
  }

  await ticket.save();

  if (ticket.userId) {
    await createNotification({
      userId: ticket.userId,
      category: "support",
      title: `Support Ticket Updated (${ticket.ticketCode})`,
      message: `Ticket status changed to "${status.replace("_", " ")}".`,
      actionUrl: "/support",
    }).catch(() => {});
  }

  return ticket.toSafeObject();
}
