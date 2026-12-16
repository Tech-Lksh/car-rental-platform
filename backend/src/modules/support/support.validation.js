import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const publicContactSchema = z.object({
  contactName: z.string().trim().min(2, "Name is required").max(100),
  contactEmail: z.string().trim().email("Valid email address is required"),
  contactPhone: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || /^[6-9]\d{9}$/.test(val),
      "Enter a valid 10-digit mobile number"
    )
    .optional()
    .default(""),
  category: z.string().trim().min(2, "Category is required").max(80),
  subject: z.string().trim().min(3, "Subject is required").max(150),
  description: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters")
    .max(1500),
});

export const createTicketSchema = z.object({
  type: z.enum(["contact", "complaint", "support_ticket"]).default("support_ticket"),
  category: z.string().trim().min(2, "Category is required").max(80),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  bookingId: z
    .string()
    .trim()
    .refine((val) => val === "" || objectIdRegex.test(val), "Invalid booking ID")
    .optional()
    .default(""),
  subject: z.string().trim().min(3, "Subject is required").max(150),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(1500),
});

export const ticketParamSchema = z.object({
  ticketId: z.string().regex(objectIdRegex, "Invalid ticket ID"),
});

export const replyTicketSchema = z.object({
  text: z
    .string()
    .trim()
    .min(2, "Reply message cannot be empty")
    .max(1000),
});

export const adminUpdateTicketSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "closed"]),
  replyText: z.string().trim().max(1000).optional().default(""),
});
