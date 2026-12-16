import { useState } from "react";
import {
  Download,
  Edit3,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  Tag,
  TicketPercent,
  Trash2,
  X,
} from "lucide-react";
import {
  createAdminCoupon,
  deleteAdminCoupon,
  toggleAdminCouponStatus,
  updateAdminCoupon,
} from "../services/adminService";

function getCampaignBadgeClass(status) {
  if (status === "active") return "badge badge-approved";
  if (status === "expired") return "badge badge-rejected";
  if (status === "scheduled" || status === "inactive") return "badge badge-pending";
  return "badge badge-neutral";
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toDateInputValue(isoDate) {
  if (!isoDate) return "";
  try {
    return new Date(isoDate).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

function emptyCouponForm() {
  return {
    code: "",
    campaignName: "",
    badge: "",
    title: "",
    description: "",
    validTill: "",
    theme: "blue",
    discountType: "percentage",
    discountValue: 15,
    minOrderAmount: 0,
    maxDiscountAmount: 0,
    usageLimit: 0,
    startsAt: "",
    expiresAt: "",
    showOnHome: true,
    isActive: true,
  };
}

function AdminCouponsPanel({
  token,
  couponsData,
  filters,
  onChangeFilters,
  onReload,
  onNotify,
}) {
  const coupons = couponsData?.coupons || [];
  const summary = couponsData?.summary || {
    total: 0,
    active: 0,
    inactive: 0,
    expired: 0,
    scheduled: 0,
    totalRedemptions: 0,
    totalDiscountGiven: 0,
  };

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState(emptyCouponForm);
  const [acting, setActing] = useState(false);

  const openCreateForm = () => {
    setEditingId("");
    setForm(emptyCouponForm());
    setShowForm(true);
  };

  const openEditForm = (item) => {
    setEditingId(item.id);
    setForm({
      code: item.code || "",
      campaignName: item.campaignName || "",
      badge: item.badge || "",
      title: item.title || "",
      description: item.description || "",
      validTill: item.validTill || "",
      theme: item.theme || "blue",
      discountType: item.discountType || "percentage",
      discountValue: item.discountValue ?? 15,
      minOrderAmount: item.minOrderAmount ?? 0,
      maxDiscountAmount: item.maxDiscountAmount ?? 0,
      usageLimit: item.usageLimit ?? 0,
      startsAt: toDateInputValue(item.startsAt),
      expiresAt: toDateInputValue(item.expiresAt),
      showOnHome: item.showOnHome !== false,
      isActive: Boolean(item.isActive),
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setActing(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        campaignName: form.campaignName.trim(),
        badge: form.badge.trim(),
        title: form.title.trim(),
        description: form.description.trim(),
        validTill: form.validTill.trim(),
        theme: form.theme,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrderAmount: Number(form.minOrderAmount || 0),
        maxDiscountAmount: Number(form.maxDiscountAmount || 0),
        usageLimit: Number(form.usageLimit || 0),
        startsAt: form.startsAt ? `${form.startsAt}T00:00:00.000Z` : null,
        expiresAt: form.expiresAt ? `${form.expiresAt}T23:59:59.999Z` : null,
        showOnHome: Boolean(form.showOnHome),
        isActive: Boolean(form.isActive),
      };

      const res = editingId
        ? await updateAdminCoupon(token, editingId, payload)
        : await createAdminCoupon(token, payload);

      onNotify(
        "success",
        res?.message || (editingId ? "Coupon updated." : "Coupon created.")
      );
      setShowForm(false);
      setEditingId("");
      setForm(emptyCouponForm());
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to save coupon.");
    } finally {
      setActing(false);
    }
  };

  const handleToggleStatus = async (item) => {
    setActing(true);
    try {
      const res = await toggleAdminCouponStatus(token, item.id, {
        isActive: !item.isActive,
      });
      onNotify("success", res?.message || "Coupon status updated.");
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to update coupon status.");
    } finally {
      setActing(false);
    }
  };

  const handleDelete = async (item) => {
    setActing(true);
    try {
      const res = await deleteAdminCoupon(token, item.id);
      onNotify("success", res?.message || "Coupon deleted.");
      if (editingId === item.id) {
        setShowForm(false);
        setEditingId("");
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to delete coupon.");
    } finally {
      setActing(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Code",
      "Campaign Name",
      "Status",
      "Discount Type",
      "Discount Value",
      "Max Cap",
      "Min Order",
      "Used Count",
      "Usage Limit",
      "Discount Granted",
      "Booking Revenue",
      "Show On Home",
      "Valid Till",
      "Expires At",
    ];
    const rows = coupons.map((c) => [
      c.code,
      c.campaignName || "",
      c.campaignStatus,
      c.discountType,
      c.discountValue,
      c.maxDiscountAmount || 0,
      c.minOrderAmount || 0,
      c.analytics?.redemptions ?? c.usedCount ?? 0,
      c.usageLimit || "Unlimited",
      c.analytics?.totalDiscountGranted || 0,
      c.analytics?.grossBookingRevenue || 0,
      c.showOnHome ? "Yes" : "No",
      c.validTill || "",
      c.expiresAt ? new Date(c.expiresAt).toISOString() : "",
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `driveindia-coupons-${new Date().toISOString().slice(0, 10)}.csv`);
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
          <div className="kpi-label">Total Campaigns</div>
          <div className="kpi-value">{summary.total || 0}</div>
          <div className="kpi-sub">
            {summary.active || 0} active · {summary.scheduled || 0} scheduled
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Inactive / Expired</div>
          <div className="kpi-value" style={{ color: "#d97706" }}>
            {(summary.inactive || 0) + (summary.expired || 0)}
          </div>
          <div className="kpi-sub">
            {summary.inactive || 0} paused · {summary.expired || 0} expired
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Redemptions</div>
          <div className="kpi-value" style={{ color: "#2563eb" }}>
            {summary.totalRedemptions || 0}
          </div>
          <div className="kpi-sub">Across non-cancelled bookings</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Discount Granted</div>
          <div className="kpi-value" style={{ color: "#059669" }}>
            ₹{Number(summary.totalDiscountGiven || 0).toLocaleString("en-IN")}
          </div>
          <div className="kpi-sub">Promotional savings applied</div>
        </div>
      </div>

      {/* Filters & Actions */}
      <div className="admin-card" style={{ padding: "14px 16px" }}>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", flex: 1 }}>
            <select
              className="admin-input"
              style={{ width: "160px" }}
              value={filters.status}
              onChange={(e) => onChangeFilters((prev) => ({ ...prev, status: e.target.value }))}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="scheduled">Scheduled</option>
              <option value="inactive">Paused</option>
              <option value="expired">Expired</option>
            </select>

            <select
              className="admin-input"
              style={{ width: "155px" }}
              value={filters.discountType}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, discountType: e.target.value }))
              }
            >
              <option value="all">All Types</option>
              <option value="percentage">Percentage (%)</option>
              <option value="flat">Flat Amount (₹)</option>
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
                placeholder="Search code, campaign name, badge, title..."
                value={filters.search}
                onChange={(e) => onChangeFilters((prev) => ({ ...prev, search: e.target.value }))}
              />
            </div>

            <button
              type="button"
              className="btn"
              onClick={() => onChangeFilters({ status: "all", discountType: "all", search: "" })}
            >
              Reset
            </button>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button type="button" className="btn" onClick={handleExportCsv} disabled={coupons.length === 0}>
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => (showForm ? setShowForm(false) : openCreateForm())}
            >
              <Plus size={14} />
              <span>{showForm ? "Close Form" : "Create Campaign Coupon"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit Coupon Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="admin-card" style={{ borderColor: "#93c5fd", background: "#f8fafc" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <TicketPercent size={17} color="#2563eb" />
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
                {editingId ? `Edit Coupon (${form.code})` : "Create Discount Coupon & Campaign"}
              </h3>
            </div>
            <button type="button" className="btn" onClick={() => setShowForm(false)}>
              <X size={14} />
            </button>
          </div>

          <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Promo Code *
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={30}
                className="admin-input"
                placeholder="e.g. SUMMER20"
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Campaign Name
              </label>
              <input
                type="text"
                maxLength={100}
                className="admin-input"
                placeholder="e.g. Summer Roadtrip 2026"
                value={form.campaignName}
                onChange={(e) => setForm((p) => ({ ...p, campaignName: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Display Badge *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={40}
                className="admin-input"
                placeholder="e.g. SAVE 20%"
                value={form.badge}
                onChange={(e) => setForm((p) => ({ ...p, badge: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Card Theme
              </label>
              <select
                className="admin-input"
                value={form.theme}
                onChange={(e) => setForm((p) => ({ ...p, theme: e.target.value }))}
              >
                <option value="blue">Blue Accent</option>
                <option value="emerald">Emerald Accent</option>
                <option value="amber">Amber Accent</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Discount Type *
              </label>
              <select
                className="admin-input"
                value={form.discountType}
                onChange={(e) => setForm((p) => ({ ...p, discountType: e.target.value }))}
              >
                <option value="percentage">Percentage (%)</option>
                <option value="flat">Flat Amount (₹)</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Discount Value ({form.discountType === "percentage" ? "%" : "₹"}) *
              </label>
              <input
                type="number"
                required
                min="1"
                max={form.discountType === "percentage" ? 90 : undefined}
                className="admin-input"
                value={form.discountValue}
                onChange={(e) => setForm((p) => ({ ...p, discountValue: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Max Discount Cap (₹, 0 = none)
              </label>
              <input
                type="number"
                min="0"
                className="admin-input"
                value={form.maxDiscountAmount}
                onChange={(e) => setForm((p) => ({ ...p, maxDiscountAmount: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Min Rental Subtotal (₹, 0 = none)
              </label>
              <input
                type="number"
                min="0"
                className="admin-input"
                value={form.minOrderAmount}
                onChange={(e) => setForm((p) => ({ ...p, minOrderAmount: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Usage Limit (0 = unlimited)
              </label>
              <input
                type="number"
                min="0"
                className="admin-input"
                value={form.usageLimit}
                onChange={(e) => setForm((p) => ({ ...p, usageLimit: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Campaign Start Date
              </label>
              <input
                type="date"
                className="admin-input"
                value={form.startsAt}
                onChange={(e) => setForm((p) => ({ ...p, startsAt: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Campaign Expiry Date
              </label>
              <input
                type="date"
                className="admin-input"
                value={form.expiresAt}
                onChange={(e) => setForm((p) => ({ ...p, expiresAt: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Valid Till Label (optional)
              </label>
              <input
                type="text"
                maxLength={60}
                className="admin-input"
                placeholder="e.g. Valid till 31 Dec 2026"
                value={form.validTill}
                onChange={(e) => setForm((p) => ({ ...p, validTill: e.target.value }))}
              />
            </div>

            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Offer Title *
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                className="admin-input"
                placeholder="e.g. Flat 20% Off on Weekend Self-Drive Trips"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              />
            </div>

            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Offer Description *
              </label>
              <input
                type="text"
                required
                minLength={5}
                maxLength={400}
                className="admin-input"
                placeholder="Customer-facing campaign terms and eligible rental details..."
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginTop: "12px", fontSize: "12px" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <input
                type="checkbox"
                checked={form.showOnHome}
                onChange={(e) => setForm((p) => ({ ...p, showOnHome: e.target.checked }))}
              />
              <span>Feature on Customer Homepage Offers section</span>
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              />
              <span>Active for customer checkout</span>
            </label>
          </div>

          <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
            <button type="submit" disabled={acting} className="btn btn-primary">
              {acting ? "Saving..." : editingId ? "Update Coupon" : "Create Campaign Coupon"}
            </button>
            <button type="button" className="btn" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Coupons List */}
      {coupons.length === 0 ? (
        <div className="admin-card" style={{ textAlign: "center", color: "#64748b", fontSize: "13px" }}>
          No discount coupons or campaigns match these filters.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "12px" }}>
          {coupons.map((item) => (
            <article key={item.id} className="admin-card">
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ flex: "1 1 400px" }}>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        background: "#0f172a",
                        color: "#ffffff",
                        padding: "3px 10px",
                        borderRadius: "8px",
                        fontFamily: "monospace",
                        fontWeight: 800,
                        fontSize: "13px",
                      }}
                    >
                      <Tag size={12} />
                      {item.code}
                    </span>
                    <span className={getCampaignBadgeClass(item.campaignStatus)}>
                      {item.campaignStatus}
                    </span>
                    <span className="badge badge-neutral">{item.badge}</span>
                    <span className="badge badge-neutral">
                      {item.showOnHome ? "Homepage Banner" : "Checkout Code Only"}
                    </span>
                  </div>

                  <p style={{ margin: "6px 0 0", fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>
                    {item.title}
                    {item.campaignName ? (
                      <span style={{ fontSize: "12px", fontWeight: 500, color: "#2563eb", marginLeft: "8px" }}>
                        [{item.campaignName}]
                      </span>
                    ) : null}
                  </p>

                  <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#475569" }}>
                    {item.description}
                  </p>

                  <p style={{ margin: "6px 0 0", fontSize: "12px", color: "#334155" }}>
                    Discount:{" "}
                    <strong>
                      {item.discountType === "percentage"
                        ? `${item.discountValue}%${item.maxDiscountAmount > 0 ? ` (up to ₹${item.maxDiscountAmount})` : ""}`
                        : `Flat ₹${item.discountValue}`}
                    </strong>
                    {item.minOrderAmount > 0 ? ` · Min Rental: ₹${item.minOrderAmount}` : ""}
                    {` · Redemptions: ${item.analytics?.redemptions ?? item.usedCount ?? 0}${
                      item.usageLimit > 0 ? ` / ${item.usageLimit}` : " (unlimited)"
                    }`}
                    {` · Discount Granted: ₹${Number(item.analytics?.totalDiscountGranted || 0).toLocaleString("en-IN")}`}
                  </p>

                  <p style={{ margin: "4px 0 0", fontSize: "11px", color: "#64748b" }}>
                    {item.validTill}
                    {item.startsAt ? ` · Starts ${new Date(item.startsAt).toLocaleDateString("en-IN")}` : ""}
                    {item.expiresAt ? ` · Expires ${new Date(item.expiresAt).toLocaleDateString("en-IN")}` : ""}
                  </p>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "flex-start" }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => openEditForm(item)}
                  >
                    <Edit3 size={14} />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    className={`btn ${item.isActive ? "" : "btn-success"}`}
                    disabled={acting}
                    onClick={() => handleToggleStatus(item)}
                  >
                    {item.isActive ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                    <span>{item.isActive ? "Pause" : "Activate"}</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={acting}
                    onClick={() => handleDelete(item)}
                  >
                    <Trash2 size={14} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdminCouponsPanel;
