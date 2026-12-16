import { asyncHandler } from "../../utils/asyncHandler.js";
import * as notificationService from "./notification.service.js";

export const getMyNotifications = asyncHandler(async (req, res) => {
  const { category } = req.validatedQuery || {};
  const result = await notificationService.listMyNotifications(
    req.user._id,
    category
  );
  res.status(200).json({
    success: true,
    data: result.notifications,
    unreadCount: result.unreadCount,
    counts: result.counts,
  });
});

export const markAsRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markNotificationAsRead(
    req.user._id,
    req.params.notificationId
  );
  res.status(200).json({
    success: true,
    data: result.notification,
    unreadCount: result.unreadCount,
  });
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllNotificationsAsRead(
    req.user._id
  );
  res.status(200).json({
    success: true,
    message: "All notifications marked as read.",
    unreadCount: result.unreadCount,
  });
});
