import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  EyeOff,
  RotateCcw,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import {
  deleteAdminReview,
  moderateAdminReview,
} from "../services/adminService";

function getReviewStatusBadge(status, isReported) {
  if (isReported && status === "published") return "badge badge-pending";
  if (status === "published") return "badge badge-approved";
  if (status === "hidden") return "badge badge-rejected";
  return "badge badge-neutral";
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function AdminReviewsPanel({
  token,
  reviewsData,
  filters,
  onChangeFilters,
  onReload,
  onNotify,
}) {
  const reviews = reviewsData?.reviews || [];
  const summary = reviewsData?.summary || {
    total: 0,
    published: 0,
    hidden: 0,
    reportedCount: 0,
    reportedPublishedCount: 0,
    avgRating: 0,
  };

  const [notesById, setNotesById] = useState({});
  const [acting, setActing] = useState(false);

  const handleModerate = async (review, action) => {
    setActing(true);
    try {
      const moderationNotes = (notesById[review.id] || "").trim();
      const res = await moderateAdminReview(token, review.id, {
        action,
        moderationNotes,
      });
      onNotify("success", res?.message || "Review moderation applied.");
      setNotesById((prev) => ({ ...prev, [review.id]: "" }));
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to moderate review.");
    } finally {
      setActing(false);
    }
  };

  const handleDelete = async (review) => {
    setActing(true);
    try {
      const res = await deleteAdminReview(token, review.id);
      onNotify("success", res?.message || "Review deleted.");
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to delete review.");
    } finally {
      setActing(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Review ID",
      "Status",
      "Reported",
      "Report Reason",
      "Rating",
      "Customer",
      "Customer Email",
      "Vehicle",
      "Vendor",
      "Booking Code",
      "Title",
      "Comment",
      "Moderation Notes",
      "Created At",
    ];
    const rows = reviews.map((r) => [
      r.id,
      r.status,
      r.isReported ? "Yes" : "No",
      r.reportReason || "",
      r.rating,
      r.customer?.fullName || r.customerName || "",
      r.customer?.email || "",
      r.vehicle ? `${r.vehicle.brand} ${r.vehicle.name} (${r.vehicle.city})` : "",
      r.vehicle?.vendorName || "",
      r.booking?.bookingCode || "",
      r.title || "",
      r.comment || "",
      r.moderationNotes || "",
      r.createdAt ? new Date(r.createdAt).toISOString() : "",
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `driveindia-reviews-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      {/* Summary KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Reviews</div>
          <div className="kpi-value">{summary.total || 0}</div>
          <div className="kpi-sub">Platform average: {summary.avgRating || 0} ★</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Reported Awaiting Review</div>
          <div className="kpi-value" style={{ color: "#d97706" }}>
            {summary.reportedPublishedCount || 0}
          </div>
          <div className="kpi-sub">
            {summary.reportedCount || 0} flagged total across platform
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Published Reviews</div>
          <div className="kpi-value" style={{ color: "#059669" }}>
            {summary.published || 0}
          </div>
          <div className="kpi-sub">Visible on vehicle listings</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Hidden by Moderation</div>
          <div className="kpi-value" style={{ color: "#dc2626" }}>
            {summary.hidden || 0}
          </div>
          <div className="kpi-sub">Excluded from vehicle ratings</div>
        </div>
      </div>

      {/* Filters & Quick Queue Shortcuts */}
      <div className="admin-card" style={{ padding: "14px 16px", display: "grid", gap: "10px" }}>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className={`btn ${filters.reported === "reported" ? "btn-primary" : ""}`}
              onClick={() =>
                onChangeFilters((prev) => ({
                  ...prev,
                  reported: "reported",
                  status: "all",
                }))
              }
            >
              <AlertTriangle size={14} />
              <span>Reported Queue ({summary.reportedCount || 0})</span>
            </button>
            <button
              type="button"
              className={`btn ${filters.reported === "all" && filters.status === "all" ? "btn-primary" : ""}`}
              onClick={() =>
                onChangeFilters((prev) => ({
                  ...prev,
                  reported: "all",
                  status: "all",
                  rating: "all",
                }))
              }
            >
              <span>All Reviews ({summary.total || 0})</span>
            </button>
            <button
              type="button"
              className={`btn ${filters.status === "hidden" ? "btn-primary" : ""}`}
              onClick={() =>
                onChangeFilters((prev) => ({
                  ...prev,
                  reported: "all",
                  status: "hidden",
                }))
              }
            >
              <EyeOff size={14} />
              <span>Hidden ({summary.hidden || 0})</span>
            </button>
          </div>

          <button type="button" className="btn" onClick={handleExportCsv} disabled={reviews.length === 0}>
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          <select
            className="admin-input"
            style={{ width: "160px" }}
            value={filters.reported}
            onChange={(e) => onChangeFilters((prev) => ({ ...prev, reported: e.target.value }))}
          >
            <option value="all">Reported: All</option>
            <option value="reported">Reported Only</option>
            <option value="clean">Not Flagged</option>
          </select>

          <select
            className="admin-input"
            style={{ width: "155px" }}
            value={filters.status}
            onChange={(e) => onChangeFilters((prev) => ({ ...prev, status: e.target.value }))}
          >
            <option value="all">Status: All</option>
            <option value="published">Published</option>
            <option value="hidden">Hidden</option>
          </select>

          <select
            className="admin-input"
            style={{ width: "160px" }}
            value={filters.rating}
            onChange={(e) => onChangeFilters((prev) => ({ ...prev, rating: e.target.value }))}
          >
            <option value="all">All Ratings</option>
            <option value="low">Low Ratings (1–2 ★)</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>

          <div style={{ position: "relative", flex: "1 1 240px", minWidth: "220px" }}>
            <Search
              size={14}
              style={{
                position: "absolute",
                left: "11px",
                top: "50%",
                transform: "translateY(-50%)",
                color: "#64748b",
              }}
            />
            <input
              type="text"
              className="admin-input"
              style={{ paddingLeft: "32px" }}
              placeholder="Search comment, report reason, car, vendor, booking..."
              value={filters.search}
              onChange={(e) => onChangeFilters((prev) => ({ ...prev, search: e.target.value }))}
            />
          </div>

          <button
            type="button"
            className="btn"
            onClick={() =>
              onChangeFilters({ status: "all", reported: "all", rating: "all", search: "" })
            }
          >
            Reset
          </button>
        </div>
      </div>

      {/* Reviews List */}
      {reviews.length === 0 ? (
        <div className="admin-card" style={{ textAlign: "center", color: "#64748b", fontSize: "13px" }}>
          No reviews match these moderation filters.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "12px" }}>
          {reviews.map((item) => (
            <article
              key={item.id}
              className="admin-card"
              style={
                item.isReported
                  ? { borderColor: "#f59e0b", background: "#fffbeb" }
                  : undefined
              }
            >
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ flex: "1 1 420px" }}>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        background: "#0f172a",
                        color: "#fbbf24",
                        padding: "3px 9px",
                        borderRadius: "8px",
                        fontWeight: 800,
                        fontSize: "12px",
                      }}
                    >
                      <Star size={12} fill="#fbbf24" />
                      {item.rating}.0
                    </span>
                    <span className={getReviewStatusBadge(item.status, item.isReported)}>
                      {item.status}
                    </span>
                    {item.isReported && (
                      <span className="badge badge-pending">
                        <AlertTriangle size={11} style={{ marginRight: "4px" }} />
                        Reported
                      </span>
                    )}
                    <span className="badge badge-neutral">
                      {item.rentalMode === "with_driver" ? "With Driver" : "Self Drive"}
                    </span>
                    {item.booking?.bookingCode && (
                      <span className="badge badge-neutral">
                        Booking: {item.booking.bookingCode}
                      </span>
                    )}
                  </div>

                  <p style={{ margin: "6px 0 0", fontSize: "13px", color: "#0f172a", fontWeight: 700 }}>
                    {item.customer?.fullName || item.customerName || "Customer"}{" "}
                    <span style={{ fontWeight: 400, color: "#64748b" }}>
                      ({item.customer?.email || "-"}) ·{" "}
                      {item.vehicle
                        ? `${item.vehicle.brand} ${item.vehicle.name} · ${item.vehicle.city} (${item.vehicle.vendorName})`
                        : "Vehicle"}
                    </span>
                  </p>

                  {item.title && (
                    <p style={{ margin: "6px 0 0", fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>
                      {item.title}
                    </p>
                  )}
                  <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#334155", lineHeight: 1.5 }}>
                    {item.comment}
                  </p>

                  {(item.cleanlinessRating || item.driverOrHandoverRating) && (
                    <p style={{ margin: "4px 0 0", fontSize: "11px", color: "#64748b" }}>
                      Cleanliness: {item.cleanlinessRating || "-"}/5 · Driver/Handover:{" "}
                      {item.driverOrHandoverRating || "-"}/5 · Vehicle Avg: {item.vehicle?.rating ?? 0}★ (
                      {item.vehicle?.reviewsCount ?? 0} reviews)
                    </p>
                  )}

                  {item.vendorReply && (
                    <div
                      style={{
                        marginTop: "6px",
                        padding: "8px 10px",
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "8px",
                        fontSize: "12px",
                        color: "#334155",
                      }}
                    >
                      <strong>Vendor Reply:</strong> {item.vendorReply}
                    </div>
                  )}

                  {item.reportReason && (
                    <div
                      style={{
                        marginTop: "8px",
                        padding: "8px 10px",
                        background: "#fef3c7",
                        border: "1px solid #fcd34d",
                        borderRadius: "8px",
                        fontSize: "12px",
                        color: "#92400e",
                      }}
                    >
                      <strong>Report Reason:</strong> {item.reportReason}
                      {item.reporter
                        ? ` · Reported by ${item.reporter.fullName} (${item.reporter.role})`
                        : ""}
                      {item.reportedAt
                        ? ` on ${new Date(item.reportedAt).toLocaleString("en-IN")}`
                        : ""}
                    </div>
                  )}

                  {item.moderationNotes && (
                    <p style={{ margin: "6px 0 0", fontSize: "12px", color: "#1d4ed8" }}>
                      <strong>Moderation Note:</strong> {item.moderationNotes}
                      {item.moderatedAt
                        ? ` (${new Date(item.moderatedAt).toLocaleString("en-IN")})`
                        : ""}
                    </p>
                  )}

                  <p style={{ margin: "6px 0 0", fontSize: "11px", color: "#64748b" }}>
                    Posted {new Date(item.createdAt).toLocaleString("en-IN")}
                  </p>
                </div>

                {/* Moderation Controls */}
                <div style={{ display: "grid", gap: "8px", minWidth: "240px", alignContent: "start" }}>
                  <input
                    type="text"
                    className="admin-input"
                    placeholder="Moderation note (optional)..."
                    value={notesById[item.id] || ""}
                    onChange={(e) =>
                      setNotesById((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                  />

                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {item.isReported && (
                      <button
                        type="button"
                        className="btn btn-success"
                        disabled={acting}
                        onClick={() => handleModerate(item, "dismiss_report")}
                      >
                        <CheckCircle2 size={14} />
                        <span>Dismiss Report</span>
                      </button>
                    )}

                    {item.status === "published" ? (
                      <button
                        type="button"
                        className="btn btn-danger"
                        disabled={acting}
                        onClick={() => handleModerate(item, "hide")}
                      >
                        <EyeOff size={14} />
                        <span>Hide Review</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={acting}
                        onClick={() => handleModerate(item, "restore")}
                      >
                        <RotateCcw size={14} />
                        <span>Restore Public</span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={acting}
                      onClick={() => handleDelete(item)}
                      title="Permanently delete spam review"
                    >
                      <Trash2 size={14} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdminReviewsPanel;
