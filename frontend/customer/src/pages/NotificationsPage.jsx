import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Calendar,
  CheckCheck,
  Clock,
  CreditCard,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useAuth } from "../context/useAuth";
import { useNotifications } from "../context/useNotifications";
import {
  fetchMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notificationService";

const CATEGORY_TABS = [
  { id: "all", label: "All" },
  { id: "booking", label: "Booking" },
  { id: "payment", label: "Payment" },
  { id: "pickup_reminder", label: "Pickup Reminders" },
  { id: "refund", label: "Refunds" },
  { id: "kyc", label: "KYC" },
];

const CATEGORY_STYLE = {
  booking: { Icon: Calendar, color: "bg-blue-50 text-blue-600" },
  payment: { Icon: CreditCard, color: "bg-emerald-50 text-emerald-600" },
  pickup_reminder: { Icon: Clock, color: "bg-amber-50 text-amber-600" },
  refund: { Icon: RefreshCw, color: "bg-purple-50 text-purple-600" },
  kyc: { Icon: ShieldCheck, color: "bg-slate-100 text-slate-700" },
};

function NotificationsPage() {
  const { token } = useAuth();
  const { setUnreadCount } = useNotifications();

  const [notifications, setNotifications] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    booking: 0,
    payment: 0,
    pickup_reminder: 0,
    refund: 0,
    kyc: 0,
  });
  const [activeTab, setActiveTab] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetchMyNotifications(token, activeTab)
      .then((res) => {
        if (!mounted) return;
        setNotifications(res?.data || []);
        if (res?.counts) setCounts(res.counts);
        if (typeof res?.unreadCount === "number") {
          setUnreadCount(res.unreadCount);
        }
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load notifications.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, activeTab, setUnreadCount]);

  const handleTabChange = (tabId) => {
    setLoading(true);
    setActiveTab(tabId);
  };

  const handleMarkRead = async (id) => {
    try {
      const res = await markNotificationRead(token, id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      if (typeof res?.unreadCount === "number") {
        setUnreadCount(res.unreadCount);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead(token);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(err.message);
    } finally {
      setMarkingAll(false);
    }
  };

  const hasUnread = notifications.some((n) => !n.isRead);

  return (
    <>
      <Navbar />

      <main className="flex-1 bg-slate-50 py-10">
        <div className="mx-auto max-w-4xl px-5">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Notifications
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Booking updates, payment confirmations, refund alerts, and pickup reminders.
              </p>
            </div>

            {hasUnread && (
              <button
                type="button"
                disabled={markingAll}
                onClick={handleMarkAllRead}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:text-blue-600 disabled:opacity-60"
              >
                <CheckCheck size={15} />
                <span>{markingAll ? "Updating..." : "Mark all as read"}</span>
              </button>
            )}
          </div>

          <div className="mb-6 flex flex-wrap gap-2">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-600"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === tab.id
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {counts[tab.id] ?? 0}
                </span>
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <Bell size={36} className="mx-auto mb-3 text-slate-300" />
              <h2 className="text-lg font-bold text-slate-900">
                No notifications yet
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Your booking, payment, and pickup reminder alerts will appear here.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {notifications.map((item) => {
                const style =
                  CATEGORY_STYLE[item.category] || CATEGORY_STYLE.booking;
                const Icon = style.Icon;

                return (
                  <article
                    key={item.id}
                    className={`flex flex-wrap items-start justify-between gap-4 rounded-2xl border p-4 shadow-xs transition ${
                      item.isRead
                        ? "border-slate-200 bg-white"
                        : "border-blue-200 bg-blue-50/40"
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${style.color}`}
                      >
                        <Icon size={18} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-sm font-bold text-slate-900">
                            {item.title}
                          </h2>
                          {!item.isRead && (
                            <span className="h-2 w-2 rounded-full bg-blue-600" />
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {item.message}
                        </p>
                        <span className="mt-1.5 inline-block text-[11px] text-slate-400">
                          {new Date(item.createdAt).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(item.id)}
                          className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-600"
                        >
                          Mark read
                        </button>
                      )}
                      {item.actionUrl && (
                        <Link
                          to={item.actionUrl}
                          onClick={() => {
                            if (!item.isRead) handleMarkRead(item.id);
                          }}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                        >
                          Open
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default NotificationsPage;
