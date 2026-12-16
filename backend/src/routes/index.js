import express from "express";
import { handleSecurityHandshake } from "../middleware/transportEncryption.js";
import adminRoutes from "../modules/admin/admin.routes.js";
import authRoutes from "../modules/auth/auth.routes.js";
import bookingRoutes from "../modules/bookings/booking.routes.js";
import catalogRoutes from "../modules/catalog/catalog.routes.js";
import driverRoutes from "../modules/drivers/driver.routes.js";
import kycRoutes from "../modules/kyc/kyc.routes.js";
import notificationRoutes from "../modules/notifications/notification.routes.js";
import paymentRoutes from "../modules/payments/payment.routes.js";
import reviewRoutes from "../modules/reviews/review.routes.js";
import supportRoutes from "../modules/support/support.routes.js";
import userRoutes from "../modules/users/user.routes.js";
import vehicleRoutes from "../modules/vehicles/vehicle.routes.js";
import vendorRoutes from "../modules/vendors/vendor.routes.js";
import healthRoutes from "./health.routes.js";

const router = express.Router();

router.use("/health", healthRoutes);
router.post("/security/handshake", handleSecurityHandshake);
router.use("/admin", adminRoutes);
router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/vendors", vendorRoutes);
router.use("/vehicles", vehicleRoutes);
router.use("/kyc", kycRoutes);
router.use("/catalog", catalogRoutes);
router.use("/bookings", bookingRoutes);
router.use("/payments", paymentRoutes);
router.use("/reviews", reviewRoutes);
router.use("/notifications", notificationRoutes);
router.use("/support", supportRoutes);
router.use("/drivers", driverRoutes);

export default router;
