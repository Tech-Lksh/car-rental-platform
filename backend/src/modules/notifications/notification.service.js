import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import Notification from "./notification.model.js";

export async function createNotification({
  userId,
  category,
  channel = "in_app",
  title,
  message,
  relatedBookingId,
  actionUrl = "",
  reminderKey,
}) {
  if (reminderKey) {
    const existing = await Notification.findOne({ reminderKey }).lean();
    if (existing) return null;
  }

  const doc = await Notification.create({
    userId,
    category,
    channel,
    title,
    message,
    relatedBookingId,
    actionUrl,
    ...(reminderKey ? { reminderKey } : {}),
  });

  return doc.toSafeObject();
}

export async function syncUpcomingPickupReminders(userId) {
  const confirmedBookings = await Booking.find({
    userId,
    status: "confirmed",
  });

  const nowMs = Date.now();
  const twentyFourHoursMs = 24 * 60 * 60 * 1000;

  for (const booking of confirmedBookings) {
    const pickupDt = new Date(`${booking.pickupDate}T${booking.pickupTime}:00`);
    const diffMs = pickupDt.getTime() - nowMs;

    if (!Number.isNaN(diffMs) && diffMs > 0 && diffMs <= twentyFourHoursMs) {
      const safe = booking.toSafeObject();
      const reminderKey = `pickup_24h:${safe.id}`;
      await createNotification({
        userId,
        category: "pickup_reminder",
        title: `Upcoming Pickup Reminder (${safe.bookingCode})`,
        message: `Your ${safe.vehicleSnapshot?.brand} ${safe.vehicleSnapshot?.name} pickup is scheduled for ${safe.pickupDate} at ${safe.pickupTime} from ${safe.pickupLocation}.`,
        relatedBookingId: booking._id,
        actionUrl: `/bookings/${safe.id}`,
        reminderKey,
      });
    }
  }
}

export async function listMyNotifications(userId, category = "all") {
  await syncUpcomingPickupReminders(userId);

  const allDocs = await Notification.find({ userId })
    .sort({ createdAt: -1 })
    .limit(60);

  const safeAll = allDocs.map((item) => item.toSafeObject());
  const unreadCount = safeAll.filter((n) => !n.isRead).length;

  const counts = {
    all: safeAll.length,
    booking: 0,
    payment: 0,
    pickup_reminder: 0,
    refund: 0,
    kyc: 0,
  };

  for (const item of safeAll) {
    if (counts[item.category] !== undefined) {
      counts[item.category] += 1;
    }
  }

  const filtered =
    category && category !== "all"
      ? safeAll.filter((item) => item.category === category)
      : safeAll;

  return {
    notifications: filtered,
    unreadCount,
    counts,
  };
}

export async function markNotificationAsRead(userId, notificationId) {
  const doc = await Notification.findOne({ _id: notificationId, userId });
  if (!doc) {
    throw new AppError("Notification not found", 404, "NOTIFICATION_NOT_FOUND");
  }

  if (!doc.isRead) {
    doc.isRead = true;
    doc.readAt = new Date();
    await doc.save();
  }

  const unreadCount = await Notification.countDocuments({
    userId,
    isRead: false,
  });

  return {
    notification: doc.toSafeObject(),
    unreadCount,
  };
}

export async function markAllNotificationsAsRead(userId) {
  await Notification.updateMany(
    { userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );

  return { unreadCount: 0 };
}
