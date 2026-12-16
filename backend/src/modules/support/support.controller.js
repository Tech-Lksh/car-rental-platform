import { asyncHandler } from "../../utils/asyncHandler.js";
import * as supportService from "./support.service.js";

export const getSupportInfo = asyncHandler(async (req, res) => {
  const info = await supportService.getSupportInfo();
  res.status(200).json({
    success: true,
    data: info,
  });
});

export const getVendorOverview = asyncHandler(async (req, res) => {
  const data = await supportService.getVendorSupportOverview(req.user._id);
  res.status(200).json({
    success: true,
    data,
  });
});

export const submitContact = asyncHandler(async (req, res) => {
  const ticket = await supportService.submitPublicContact(req.body);
  res.status(201).json({
    success: true,
    message: `Thank you! Reference ${ticket.ticketCode} has been logged.`,
    data: ticket,
  });
});

export const createTicket = asyncHandler(async (req, res) => {
  const ticket = await supportService.createCustomerTicket(req.user, req.body);
  res.status(201).json({
    success: true,
    message: `Ticket ${ticket.ticketCode} created successfully.`,
    data: ticket,
  });
});

export const getMyTickets = asyncHandler(async (req, res) => {
  const { status } = req.validatedQuery || {};
  const result = await supportService.listCustomerTickets(req.user._id, status);
  res.status(200).json({
    success: true,
    data: result.tickets,
    counts: result.counts,
  });
});

export const replyToTicket = asyncHandler(async (req, res) => {
  const ticket = await supportService.addCustomerTicketReply(
    req.user,
    req.params.ticketId,
    req.body.text
  );
  res.status(200).json({
    success: true,
    message: "Reply added.",
    data: ticket,
  });
});

export const closeTicket = asyncHandler(async (req, res) => {
  const ticket = await supportService.closeUserTicket(
    req.user._id,
    req.params.ticketId
  );
  res.status(200).json({
    success: true,
    message: `Ticket ${ticket.ticketCode} marked closed.`,
    data: ticket,
  });
});

export const adminUpdateTicket = asyncHandler(async (req, res) => {
  const ticket = await supportService.updateTicketByAdmin(
    req.user,
    req.params.ticketId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `Ticket ${ticket.ticketCode} updated.`,
    data: ticket,
  });
});
