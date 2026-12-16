import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  HelpCircle,
  LifeBuoy,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  closeSupportTicket,
  createSupportTicket,
  fetchMySupportTickets,
  fetchVendorSupportOverview,
  replyToSupportTicket,
} from "../services/vendorService";

const STATUS_TABS = [
  { id: "all", label: "All Tickets" },
  { id: "open", label: "Open" },
  { id: "in_progress", label: "With Admin" },
  { id: "resolved", label: "Resolved" },
  { id: "closed", label: "Closed" },
];

const STATUS_BADGE = {
  open: "border-blue-200 bg-blue-50 text-blue-700",
  in_progress: "border-amber-200 bg-amber-50 text-amber-800",
  resolved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  closed: "border-slate-200 bg-slate-100 text-slate-600",
};

const PRIORITY_BADGE = {
  low: "border-slate-200 bg-slate-50 text-slate-600",
  medium: "border-blue-200 bg-blue-50 text-blue-700",
  high: "border-red-200 bg-red-50 text-red-700",
};

function formatDateTime(value) {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function VendorSupportPage({ health }) {
  const { token } = useAuth();

  const [overview, setOverview] = useState({
    email: "",
    phone: "",
    hours: "",
    address: "",
    ticketCategories: [],
    faqs: [],
    recentBookings: [],
  });
  const [tickets, setTickets] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    open: 0,
    in_progress: 0,
    resolved: 0,
    closed: 0,
  });

  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState({
    type: "support_ticket",
    category: "",
    priority: "medium",
    bookingId: "",
    subject: "",
    description: "",
  });

  const [expandedTicketId, setExpandedTicketId] = useState("");
  const [replyTextByTicket, setReplyTextByTicket] = useState({});
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    Promise.all([
      fetchVendorSupportOverview(token),
      fetchMySupportTickets(token, statusFilter),
    ])
      .then(([overviewRes, ticketsRes]) => {
        if (!mounted) return;
        const info = overviewRes?.data || {};
        setOverview(info);
        setForm((prev) => ({
          ...prev,
          category: prev.category || info.ticketCategories?.[0] || "",
        }));
        setTickets(ticketsRes?.data || []);
        if (ticketsRes?.counts) setCounts(ticketsRes.counts);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load support desk.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, statusFilter]);

  const reloadTickets = async () => {
    const res = await fetchMySupportTickets(token, statusFilter);
    setTickets(res?.data || []);
    if (res?.counts) setCounts(res.counts);
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await createSupportTicket(token, {
        type: form.type,
        category: form.category || overview.ticketCategories?.[0] || "General Support",
        priority: form.priority,
        bookingId: form.bookingId || "",
        subject: form.subject.trim(),
        description: form.description.trim(),
      });
      setSuccess(
        res?.message || "Support ticket sent to Admin Partner Desk."
      );
      setForm((prev) => ({
        ...prev,
        bookingId: "",
        subject: "",
        description: "",
      }));
      if (res?.data?.id) {
        setExpandedTicketId(res.data.id);
      }
      await reloadTickets();
    } catch (err) {
      setError(err.message || "Failed to submit support ticket.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplySubmit = async (e, ticketId) => {
    e.preventDefault();
    const text = String(replyTextByTicket[ticketId] || "").trim();
    if (!text) return;
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await replyToSupportTicket(token, ticketId, text);
      setReplyTextByTicket((prev) => ({ ...prev, [ticketId]: "" }));
      setSuccess("Reply sent to Admin Support Desk.");
      await reloadTickets();
    } catch (err) {
      setError(err.message || "Unable to send reply.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseTicket = async (ticket) => {
    if (
      !window.confirm(`Mark support ticket ${ticket.ticketCode} as closed?`)
    ) {
      return;
    }
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await closeSupportTicket(token, ticket.id);
      setSuccess(res?.message || `Ticket ${ticket.ticketCode} closed.`);
      await reloadTickets();
    } catch (err) {
      setError(err.message || "Unable to close ticket.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-7xl px-5 py-10">
        {/* Header */}
        <div className="mb-6">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
            <LifeBuoy size={14} />
            <span>Partner Helpdesk &amp; Admin Escalations</span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Support &amp; Contact Admin
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Reach the DriveIndia Partner Operations team for KYC reviews, payouts, booking disputes, vehicle approvals, or technical assistance.
          </p>
        </div>

        {/* Summary KPI Strip */}
        <section className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Total Tickets", value: counts.all, tone: "text-slate-900" },
            { label: "Open Queue", value: counts.open, tone: "text-blue-700" },
            { label: "With Admin", value: counts.in_progress, tone: "text-amber-700" },
            {
              label: "Resolved / Closed",
              value: counts.resolved + counts.closed,
              tone: "text-emerald-700",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
              <p className={`mt-1 text-2xl font-extrabold ${stat.tone}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </section>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 inline-flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
            <CheckCircle2 size={15} />
            <span>{success}</span>
          </div>
        )}

        {/* Top Grid: Contact Admin Form + Direct Desk Details & FAQs */}
        <section className="mb-8 grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateTicket}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Contact Admin Operations Desk
                </h2>
                <p className="text-xs text-slate-500">
                  Submit a ticket or booking escalation directly to platform admins.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                <Lock size={11} />
                <span>E2E Encrypted</span>
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Request Type *
                </label>
                <select
                  value={form.type}
                  onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                >
                  <option value="support_ticket">Partner Support Ticket</option>
                  <option value="complaint">Dispute / Escalation</option>
                  <option value="contact">General Admin Inquiry</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Category *
                </label>
                <select
                  required
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                >
                  <option value="">Select category</option>
                  {(overview.ticketCategories || []).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Priority
                </label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm capitalize outline-none focus:border-blue-600"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High (Urgent)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Related Booking (optional)
                </label>
                <select
                  value={form.bookingId}
                  onChange={(e) => setForm((p) => ({ ...p, bookingId: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                >
                  <option value="">No specific booking</option>
                  {(overview.recentBookings || []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bookingCode} · {b.vehicleName} ({b.pickupDate})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-800">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={150}
                  value={form.subject}
                  onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
                  placeholder="Brief summary of your request (e.g., Expedite RC document verification)"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-800">
                  Message to Admin *
                </label>
                <textarea
                  required
                  minLength={10}
                  maxLength={1500}
                  rows={4}
                  value={form.description}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Provide full details, registration plate numbers, payout codes, or customer issue notes..."
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
              >
                <Send size={14} />
                <span>{submitting ? "Sending..." : "Send Ticket to Admin"}</span>
              </button>
            </div>
          </form>

          {/* Right Column: Direct Partner Desk & FAQs */}
          <div className="flex flex-col gap-5 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck size={17} className="text-blue-600" />
                <span>Partner Operations Desk</span>
              </div>
              <dl className="flex flex-col gap-2.5 text-xs text-slate-600">
                {overview.email && (
                  <div className="flex items-center gap-2">
                    <Mail size={14} className="shrink-0 text-blue-600" />
                    <a
                      href={`mailto:${overview.email}`}
                      className="font-semibold text-slate-800 hover:text-blue-600 hover:underline"
                    >
                      {overview.email}
                    </a>
                  </div>
                )}
                {overview.phone && (
                  <div className="flex items-center gap-2">
                    <Phone size={14} className="shrink-0 text-emerald-600" />
                    <span className="font-semibold text-slate-800">
                      {overview.phone}
                    </span>
                  </div>
                )}
                {overview.hours && (
                  <div className="flex items-center gap-2">
                    <Clock size={14} className="shrink-0 text-amber-600" />
                    <span>{overview.hours}</span>
                  </div>
                )}
                {overview.address && (
                  <div className="flex items-start gap-2">
                    <MapPin size={14} className="mt-0.5 shrink-0 text-slate-500" />
                    <span>{overview.address}</span>
                  </div>
                )}
              </dl>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                <HelpCircle size={17} className="text-blue-600" />
                <span>Partner Quick Answers</span>
              </div>
              {(overview.faqs || []).length === 0 ? (
                <p className="text-xs text-slate-500">No FAQs published yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {overview.faqs.map((faq, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={faq.question} className="py-2.5 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                          className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-bold text-slate-800 hover:text-blue-600"
                        >
                          <span>{faq.question}</span>
                          {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                        {isOpen && (
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                            {faq.answer}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* My Tickets & Admin Replies */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                My Support Tickets &amp; Admin Replies
              </h2>
              <p className="text-xs text-slate-500">
                View conversation history and follow up directly with platform administrators.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    statusFilter === tab.id
                      ? "bg-blue-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
          ) : tickets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 py-12 text-center">
              <MessageSquare size={30} className="mx-auto text-slate-300" />
              <p className="mt-2 text-xs font-semibold text-slate-700">
                No support tickets in this view
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Use the form above anytime you need help from our admin team.
              </p>
            </div>
          ) : (
            <div className="grid gap-3">
              {tickets.map((t) => {
                const isExpanded = expandedTicketId === t.id;
                return (
                  <article
                    key={t.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-slate-900">
                            {t.ticketCode}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                              STATUS_BADGE[t.status] || STATUS_BADGE.open
                            }`}
                          >
                            {t.status.replace("_", " ")}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                              PRIORITY_BADGE[t.priority] || PRIORITY_BADGE.medium
                            }`}
                          >
                            {t.priority}
                          </span>
                          <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                            {t.category}
                          </span>
                          {t.booking?.bookingCode && (
                            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                              Booking: {t.booking.bookingCode}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-sm font-bold text-slate-900">
                          {t.subject}
                        </h3>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Logged {formatDateTime(t.createdAt)} · {t.messages?.length || 1} message
                          {(t.messages?.length || 1) === 1 ? "" : "s"}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {t.status !== "closed" && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleCloseTicket(t)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:border-slate-300 hover:text-slate-900"
                          >
                            <XCircle size={12} />
                            <span>Close</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTicketId(isExpanded ? "" : t.id)
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50"
                        >
                          <MessageSquare size={13} />
                          <span>{isExpanded ? "Hide Thread" : "Open Thread"}</span>
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 border-t border-slate-200 pt-4">
                        <div className="flex flex-col gap-2.5">
                          {(t.messages || []).map((msg, idx) => {
                            const isAdmin = msg.senderRole === "admin";
                            return (
                              <div
                                key={`${t.id}-msg-${idx}`}
                                className={`rounded-xl border p-3 text-xs ${
                                  isAdmin
                                    ? "border-blue-200 bg-blue-50/70"
                                    : "border-slate-200 bg-white"
                                }`}
                              >
                                <div className="mb-1 flex items-center justify-between text-[11px]">
                                  <span
                                    className={`font-bold ${
                                      isAdmin ? "text-blue-800" : "text-slate-800"
                                    }`}
                                  >
                                    {msg.senderName}{" "}
                                    <span className="ml-1 uppercase opacity-70">
                                      ({msg.senderRole})
                                    </span>
                                  </span>
                                  <span className="text-slate-400">
                                    {formatDateTime(msg.createdAt)}
                                  </span>
                                </div>
                                <p className="whitespace-pre-line text-slate-700">
                                  {msg.text}
                                </p>
                              </div>
                            );
                          })}
                        </div>

                        <form
                          onSubmit={(e) => handleReplySubmit(e, t.id)}
                          className="mt-3 flex flex-wrap gap-2"
                        >
                          <input
                            type="text"
                            required
                            minLength={2}
                            maxLength={1000}
                            value={replyTextByTicket[t.id] || ""}
                            onChange={(e) =>
                              setReplyTextByTicket((prev) => ({
                                ...prev,
                                [t.id]: e.target.value,
                              }))
                            }
                            placeholder={
                              t.status === "closed"
                                ? "Reply to reopen this ticket..."
                                : "Write a follow-up message to Admin..."
                            }
                            className="h-9 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-600"
                          />
                          <button
                            type="submit"
                            disabled={submitting}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                          >
                            <Send size={13} />
                            <span>Send Reply</span>
                          </button>
                        </form>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default VendorSupportPage;
