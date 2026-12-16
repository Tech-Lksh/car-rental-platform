import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  HelpCircle,
  LifeBuoy,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useAuth } from "../context/useAuth";
import { useNotifications } from "../context/useNotifications";
import { fetchMyBookings } from "../services/bookingService";
import {
  createSupportTicket,
  fetchMyTickets,
  fetchSupportInfo,
  replyToSupportTicket,
  submitPublicContact,
} from "../services/supportService";

const TICKET_STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "in_progress", label: "In Progress" },
  { id: "resolved", label: "Resolved" },
  { id: "closed", label: "Closed" },
];

const STATUS_BADGE = {
  open: "border-blue-200 bg-blue-50 text-blue-700",
  in_progress: "border-amber-200 bg-amber-50 text-amber-700",
  resolved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  closed: "border-slate-200 bg-slate-100 text-slate-600",
};

function SupportPage() {
  const { isAuthenticated, token, user } = useAuth();
  const { refreshUnreadCount } = useNotifications();

  const [sectionTab, setSectionTab] = useState(
    isAuthenticated ? "tickets" : "contact"
  );
  const [supportInfo, setSupportInfo] = useState({
    email: "",
    phone: "",
    hours: "",
    address: "",
    ticketCategories: [],
    faqs: [],
  });

  const [bookings, setBookings] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    open: 0,
    in_progress: 0,
    resolved: 0,
    closed: 0,
  });
  const [statusFilter, setStatusFilter] = useState("all");
  const [loadingTickets, setLoadingTickets] = useState(isAuthenticated);
  const [expandedTicketId, setExpandedTicketId] = useState("");
  const [replyTexts, setReplyTexts] = useState({});

  const [contactForm, setContactForm] = useState({
    contactName: user?.fullName || "",
    contactEmail: user?.email || "",
    contactPhone: user?.phone || "",
    category: "",
    subject: "",
    description: "",
  });

  const [ticketForm, setTicketForm] = useState({
    type: "support_ticket",
    category: "",
    priority: "medium",
    bookingId: "",
    subject: "",
    description: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let mounted = true;
    fetchSupportInfo()
      .then((res) => {
        if (mounted && res?.data) setSupportInfo(res.data);
      })
      .catch(() => {});

    if (isAuthenticated && token) {
      fetchMyBookings(token, "all")
        .then((res) => {
          if (mounted) setBookings(res?.data || []);
        })
        .catch(() => {});
    }

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, token]);

  useEffect(() => {
    if (!isAuthenticated || !token) return undefined;
    let mounted = true;
    fetchMyTickets(token, statusFilter)
      .then((res) => {
        if (!mounted) return;
        setTickets(res?.data || []);
        if (res?.counts) setCounts(res.counts);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingTickets(false);
      });

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, token, statusFilter]);

  const handleContactSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await submitPublicContact(contactForm);
      setSuccess(res?.message || "Your message has been sent.");
      setContactForm((prev) => ({
        ...prev,
        category: "",
        subject: "",
        description: "",
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTicketSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await createSupportTicket(token, ticketForm);
      setSuccess(res?.message || "Support ticket created.");
      setTicketForm({
        type: "support_ticket",
        category: "",
        priority: "medium",
        bookingId: "",
        subject: "",
        description: "",
      });
      const refreshed = await fetchMyTickets(token, statusFilter);
      setTickets(refreshed?.data || []);
      if (refreshed?.counts) setCounts(refreshed.counts);
      refreshUnreadCount();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplySubmit = async (ticketId) => {
    const text = (replyTexts[ticketId] || "").trim();
    if (text.length < 2) return;
    setError("");
    try {
      const res = await replyToSupportTicket(token, ticketId, text);
      setTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? res.data : t))
      );
      setReplyTexts((prev) => ({ ...prev, [ticketId]: "" }));
    } catch (err) {
      setError(err.message);
    }
  };

  const hasContactDetails =
    supportInfo.email || supportInfo.phone || supportInfo.hours || supportInfo.address;

  return (
    <>
      <Navbar />

      <main className="flex-1 bg-slate-50 py-10">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Help &amp; Support Center
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Contact our support team, log complaints, and track your support tickets.
              </p>
            </div>

            <div className="flex rounded-xl bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => setSectionTab("tickets")}
                className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  sectionTab === "tickets"
                    ? "bg-white text-blue-600 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                Complaints &amp; Tickets
              </button>
              <button
                type="button"
                onClick={() => setSectionTab("contact")}
                className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  sectionTab === "contact"
                    ? "bg-white text-blue-600 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                Contact Us
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
              <CheckCircle2 size={18} />
              <span>{success}</span>
            </div>
          )}

          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            {/* Left / Main Area */}
            <div className="flex flex-col gap-6 lg:col-span-8">
              {sectionTab === "contact" ? (
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-5 flex items-center gap-2 border-b border-slate-100 pb-4">
                    <Mail size={18} className="text-blue-600" />
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Contact Support
                      </h2>
                      <p className="text-xs text-slate-500">
                        All inquiries are encrypted and stored securely.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleContactSubmit} className="flex flex-col gap-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="c-name" className="text-xs font-semibold text-slate-800">
                          Your Name
                        </label>
                        <input
                          id="c-name"
                          type="text"
                          required
                          value={contactForm.contactName}
                          onChange={(e) =>
                            setContactForm((p) => ({ ...p, contactName: e.target.value }))
                          }
                          className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="c-email" className="text-xs font-semibold text-slate-800">
                          Email Address
                        </label>
                        <input
                          id="c-email"
                          type="email"
                          required
                          value={contactForm.contactEmail}
                          onChange={(e) =>
                            setContactForm((p) => ({ ...p, contactEmail: e.target.value }))
                          }
                          className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="c-phone" className="text-xs font-semibold text-slate-800">
                          Mobile Number (Optional)
                        </label>
                        <input
                          id="c-phone"
                          type="tel"
                          maxLength={10}
                          value={contactForm.contactPhone}
                          onChange={(e) =>
                            setContactForm((p) => ({
                              ...p,
                              contactPhone: e.target.value.replace(/\D/g, ""),
                            }))
                          }
                          className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="c-cat" className="text-xs font-semibold text-slate-800">
                          Topic / Category
                        </label>
                        {supportInfo.ticketCategories.length > 0 ? (
                          <select
                            id="c-cat"
                            required
                            value={contactForm.category}
                            onChange={(e) =>
                              setContactForm((p) => ({ ...p, category: e.target.value }))
                            }
                            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                          >
                            <option value="">Select category</option>
                            {supportInfo.ticketCategories.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            id="c-cat"
                            type="text"
                            required
                            placeholder="e.g. Booking Inquiry"
                            value={contactForm.category}
                            onChange={(e) =>
                              setContactForm((p) => ({ ...p, category: e.target.value }))
                            }
                            className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                          />
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="c-sub" className="text-xs font-semibold text-slate-800">
                        Subject
                      </label>
                      <input
                        id="c-sub"
                        type="text"
                        required
                        value={contactForm.subject}
                        onChange={(e) =>
                          setContactForm((p) => ({ ...p, subject: e.target.value }))
                        }
                        className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="c-desc" className="text-xs font-semibold text-slate-800">
                        Message
                      </label>
                      <textarea
                        id="c-desc"
                        rows={4}
                        required
                        value={contactForm.description}
                        onChange={(e) =>
                          setContactForm((p) => ({ ...p, description: e.target.value }))
                        }
                        className="rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-blue-600"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      <Send size={15} />
                      <span>{submitting ? "Sending..." : "Send Message"}</span>
                    </button>
                  </form>
                </section>
              ) : !isAuthenticated ? (
                <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                  <AlertCircle size={32} className="mx-auto mb-3 text-blue-600" />
                  <h2 className="text-lg font-bold text-slate-900">
                    Sign in to raise &amp; track complaints
                  </h2>
                  <p className="mt-1 mb-5 text-sm text-slate-500">
                    Or switch to the Contact Us tab to send a general inquiry.
                  </p>
                  <Link
                    to="/login"
                    state={{ from: "/support" }}
                    className="inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Sign In
                  </Link>
                </section>
              ) : (
                <>
                  {/* Create Support Ticket / Complaint */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="mb-5 flex items-center gap-2 border-b border-slate-100 pb-4">
                      <LifeBuoy size={18} className="text-blue-600" />
                      <div>
                        <h2 className="text-lg font-bold text-slate-900">
                          Raise a Support Ticket or Complaint
                        </h2>
                        <p className="text-xs text-slate-500">
                          Link your booking if the issue is related to a specific trip.
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleTicketSubmit} className="flex flex-col gap-4">
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="t-type" className="text-xs font-semibold text-slate-800">
                            Type
                          </label>
                          <select
                            id="t-type"
                            value={ticketForm.type}
                            onChange={(e) =>
                              setTicketForm((p) => ({ ...p, type: e.target.value }))
                            }
                            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                          >
                            <option value="support_ticket">Support Ticket</option>
                            <option value="complaint">Complaint</option>
                          </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="t-cat" className="text-xs font-semibold text-slate-800">
                            Category
                          </label>
                          {supportInfo.ticketCategories.length > 0 ? (
                            <select
                              id="t-cat"
                              required
                              value={ticketForm.category}
                              onChange={(e) =>
                                setTicketForm((p) => ({ ...p, category: e.target.value }))
                              }
                              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                            >
                              <option value="">Select category</option>
                              {supportInfo.ticketCategories.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              id="t-cat"
                              type="text"
                              required
                              placeholder="e.g. Refund / Vehicle Condition"
                              value={ticketForm.category}
                              onChange={(e) =>
                                setTicketForm((p) => ({ ...p, category: e.target.value }))
                              }
                              className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                            />
                          )}
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="t-prio" className="text-xs font-semibold text-slate-800">
                            Priority
                          </label>
                          <select
                            id="t-prio"
                            value={ticketForm.priority}
                            onChange={(e) =>
                              setTicketForm((p) => ({ ...p, priority: e.target.value }))
                            }
                            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                          </select>
                        </div>
                      </div>

                      {bookings.length > 0 && (
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="t-booking" className="text-xs font-semibold text-slate-800">
                            Related Booking (Optional)
                          </label>
                          <select
                            id="t-booking"
                            value={ticketForm.bookingId}
                            onChange={(e) =>
                              setTicketForm((p) => ({ ...p, bookingId: e.target.value }))
                            }
                            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                          >
                            <option value="">Not linked to a booking</option>
                            {bookings.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.bookingCode} — {b.vehicleSnapshot?.brand}{" "}
                                {b.vehicleSnapshot?.name} ({b.pickupDate})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="t-sub" className="text-xs font-semibold text-slate-800">
                          Subject
                        </label>
                        <input
                          id="t-sub"
                          type="text"
                          required
                          placeholder="Brief summary of your issue"
                          value={ticketForm.subject}
                          onChange={(e) =>
                            setTicketForm((p) => ({ ...p, subject: e.target.value }))
                          }
                          className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="t-desc" className="text-xs font-semibold text-slate-800">
                          Description
                        </label>
                        <textarea
                          id="t-desc"
                          rows={3}
                          required
                          placeholder="Provide full details so our team can resolve this quickly..."
                          value={ticketForm.description}
                          onChange={(e) =>
                            setTicketForm((p) => ({ ...p, description: e.target.value }))
                          }
                          className="rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-blue-600"
                        />
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                        >
                          <Send size={15} />
                          <span>{submitting ? "Submitting..." : "Submit Ticket"}</span>
                        </button>
                      </div>
                    </form>
                  </section>

                  {/* My Tickets List */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-lg font-bold text-slate-900">
                        My Support Tickets &amp; Complaints
                      </h2>

                      <div className="flex flex-wrap gap-1.5">
                        {TICKET_STATUS_TABS.map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setLoadingTickets(true);
                              setStatusFilter(tab.id);
                            }}
                            className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                              statusFilter === tab.id
                                ? "border-slate-900 bg-slate-900 text-white"
                                : "border-slate-200 bg-white text-slate-600"
                            }`}
                          >
                            {tab.label} ({counts[tab.id] ?? 0})
                          </button>
                        ))}
                      </div>
                    </div>

                    {loadingTickets ? (
                      <p className="py-6 text-center text-sm text-slate-500">
                        Loading tickets...
                      </p>
                    ) : tickets.length === 0 ? (
                      <p className="py-6 text-center text-sm text-slate-500">
                        No support tickets or complaints found.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {tickets.map((t) => {
                          const isExpanded = expandedTicketId === t.id;
                          return (
                            <article
                              key={t.id}
                              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <span className="font-mono text-xs font-bold text-slate-500">
                                    {t.ticketCode} · {t.category} ·{" "}
                                    <span className="uppercase">{t.priority}</span>
                                  </span>
                                  <h3 className="mt-0.5 text-sm font-bold text-slate-900">
                                    {t.subject}
                                  </h3>
                                </div>

                                <div className="flex items-center gap-2">
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                                      STATUS_BADGE[t.status] || STATUS_BADGE.open
                                    }`}
                                  >
                                    {t.status.replace("_", " ")}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedTicketId(isExpanded ? "" : t.id)
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-600"
                                  >
                                    <MessageSquare size={12} />
                                    <span>
                                      {isExpanded ? "Hide" : `Thread (${t.messages.length})`}
                                    </span>
                                  </button>
                                </div>
                              </div>

                              {isExpanded && (
                                <div className="mt-3 border-t border-slate-200 pt-3">
                                  <div className="flex flex-col gap-2">
                                    {t.messages.map((m, idx) => (
                                      <div
                                        key={`${t.id}-msg-${idx}`}
                                        className={`rounded-lg p-3 text-xs ${
                                          m.senderRole === "admin"
                                            ? "border border-blue-200 bg-blue-50 text-blue-950"
                                            : "border border-slate-200 bg-white text-slate-700"
                                        }`}
                                      >
                                        <div className="mb-1 flex justify-between font-bold">
                                          <span>
                                            {m.senderName} ({m.senderRole})
                                          </span>
                                          <span className="font-normal text-slate-400">
                                            {new Date(m.createdAt).toLocaleString("en-IN")}
                                          </span>
                                        </div>
                                        <p>{m.text}</p>
                                      </div>
                                    ))}
                                  </div>

                                  <div className="mt-3 flex gap-2">
                                    <input
                                      type="text"
                                      placeholder="Write a follow-up reply..."
                                      value={replyTexts[t.id] || ""}
                                      onChange={(e) =>
                                        setReplyTexts((prev) => ({
                                          ...prev,
                                          [t.id]: e.target.value,
                                        }))
                                      }
                                      className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-600"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleReplySubmit(t.id)}
                                      className="cursor-pointer rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700"
                                    >
                                      Reply
                                    </button>
                                  </div>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>

            {/* Right Column: Support Contact Info & FAQs from MongoDB */}
            <aside className="flex flex-col gap-5 lg:col-span-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="mb-4 text-base font-bold text-slate-900">
                  Direct Support Channels
                </h2>
                {hasContactDetails ? (
                  <ul className="flex flex-col gap-3 text-xs text-slate-600">
                    {supportInfo.email && (
                      <li className="flex items-center gap-2.5">
                        <Mail size={15} className="text-blue-600" />
                        <span>{supportInfo.email}</span>
                      </li>
                    )}
                    {supportInfo.phone && (
                      <li className="flex items-center gap-2.5">
                        <Phone size={15} className="text-blue-600" />
                        <span>{supportInfo.phone}</span>
                      </li>
                    )}
                    {supportInfo.hours && (
                      <li className="flex items-center gap-2.5">
                        <Clock size={15} className="text-blue-600" />
                        <span>{supportInfo.hours}</span>
                      </li>
                    )}
                    {supportInfo.address && (
                      <li className="flex items-start gap-2.5">
                        <MapPin size={15} className="mt-0.5 shrink-0 text-blue-600" />
                        <span>{supportInfo.address}</span>
                      </li>
                    )}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">
                    Use the ticket or contact form to reach our support team directly.
                  </p>
                )}
              </div>

              {supportInfo.faqs?.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 flex items-center gap-2">
                    <HelpCircle size={17} className="text-blue-600" />
                    <h2 className="text-base font-bold text-slate-900">
                      Frequently Asked Questions
                    </h2>
                  </div>
                  <div className="flex flex-col gap-3">
                    {supportInfo.faqs.map((faq) => (
                      <div key={faq.question} className="border-b border-slate-100 pb-3 last:border-none last:pb-0">
                        <h3 className="text-xs font-bold text-slate-900">
                          {faq.question}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600">{faq.answer}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}

export default SupportPage;
