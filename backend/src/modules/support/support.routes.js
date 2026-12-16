import express from "express";
import { z } from "zod";
import { authorizeRoles, protect } from "../../middleware/auth.js";
import { authRateLimiter } from "../../middleware/rateLimiter.js";
import { validateRequest } from "../../middleware/validate.js";
import * as supportController from "./support.controller.js";
import {
  adminUpdateTicketSchema,
  createTicketSchema,
  publicContactSchema,
  replyTicketSchema,
  ticketParamSchema,
} from "./support.validation.js";

const router = express.Router();

router.get("/info", supportController.getSupportInfo);

router.post(
  "/contact",
  authRateLimiter,
  validateRequest({ body: publicContactSchema }),
  supportController.submitContact
);

router.use(protect);

router.get(
  "/vendor/overview",
  authorizeRoles("vendor"),
  supportController.getVendorOverview
);

router.get(
  "/tickets/my",
  validateRequest({
    query: z.object({
      status: z
        .enum(["all", "open", "in_progress", "resolved", "closed"])
        .optional()
        .default("all"),
    }),
  }),
  supportController.getMyTickets
);

router.post(
  "/tickets",
  validateRequest({ body: createTicketSchema }),
  supportController.createTicket
);

router.post(
  "/tickets/:ticketId/reply",
  validateRequest({
    params: ticketParamSchema,
    body: replyTicketSchema,
  }),
  supportController.replyToTicket
);

router.patch(
  "/tickets/:ticketId/close",
  validateRequest({
    params: ticketParamSchema,
  }),
  supportController.closeTicket
);

router.patch(
  "/admin/tickets/:ticketId",
  authorizeRoles("admin"),
  validateRequest({
    params: ticketParamSchema,
    body: adminUpdateTicketSchema,
  }),
  supportController.adminUpdateTicket
);

export default router;
