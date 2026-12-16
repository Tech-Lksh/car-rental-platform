import { encryptedRequest } from "./apiClient";

export function fetchSupportInfo() {
  return encryptedRequest({
    method: "GET",
    path: "/support/info",
  });
}

export function submitPublicContact(payload) {
  return encryptedRequest({
    method: "POST",
    path: "/support/contact",
    data: payload,
  });
}

export function fetchMyTickets(token, status = "all") {
  return encryptedRequest({
    method: "GET",
    path: "/support/tickets/my",
    params: { status },
    token,
  });
}

export function createSupportTicket(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/support/tickets",
    data: payload,
    token,
  });
}

export function replyToSupportTicket(token, ticketId, text) {
  return encryptedRequest({
    method: "POST",
    path: `/support/tickets/${ticketId}/reply`,
    data: { text },
    token,
  });
}
