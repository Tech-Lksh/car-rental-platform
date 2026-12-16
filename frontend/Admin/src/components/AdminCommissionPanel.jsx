import { useState } from "react";
import {
  Building2,
  Calculator,
  Clock,
  Layers,
  Percent,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import {
  deleteAdminCategoryCommission,
  deleteAdminVendorCommission,
  updateAdminCommissionConfig,
  upsertAdminCategoryCommission,
  upsertAdminVendorCommission,
} from "../services/adminService";

function buildFormFromConfig(config) {
  return {
    vendorCommissionPercent: Number(config?.vendorCommissionPercent ?? 15),
    platformFee: Number(config?.platformFee ?? 99),
    taxLabel: config?.taxLabel || "GST",
    taxPercent: Number(config?.taxPercent ?? 18),
    differentDropoffFee: Number(config?.differentDropoffFee ?? 350),
    minimumPayoutAmount: Number(config?.minimumPayoutAmount ?? 500),
    payoutSettlementDays: Number(config?.payoutSettlementDays ?? 2),
    note: "",
  };
}

function formatMoney(amount, symbol = "₹") {
  return `${symbol}${Number(amount || 0).toLocaleString("en-IN")}`;
}

function AdminCommissionPanel({ token, commissionData, onReload, onNotify }) {
  const config = commissionData?.config || {};
  const categories = commissionData?.categories || [];
  const vendors = commissionData?.vendors || [];
  const metrics = commissionData?.metrics || {
    paidBookingsCount: 0,
    totalVendorGross: 0,
    totalPlatformCommission: 0,
    effectiveAverageRate: 15,
  };
  const symbol = config.currencySymbol || "₹";

  const [formDraft, setFormDraft] = useState(null);
  const form = formDraft || buildFormFromConfig(config);

  const [sampleRental, setSampleRental] = useState(5000);
  const [sampleCategory, setSampleCategory] = useState("");
  const [sampleVendorId, setSampleVendorId] = useState("");

  const [catOverrideForm, setCatOverrideForm] = useState({
    category: "",
    commissionPercent: 15,
  });
  const [vendorOverrideForm, setVendorOverrideForm] = useState({
    vendorId: "",
    commissionPercent: 12,
    note: "",
  });

  const [acting, setActing] = useState(false);

  const updateFormField = (field, value) => {
    setFormDraft((prev) => ({
      ...(prev || buildFormFromConfig(config)),
      [field]: value,
    }));
  };

  // Compute simulated commission rate respecting vendor > category > draft global rate
  const resolvedSimRate = (() => {
    if (sampleVendorId) {
      const vMatch = (config.vendorCommissionOverrides || []).find(
        (v) => v.vendorId === sampleVendorId
      );
      if (vMatch) return Number(vMatch.commissionPercent);
    }
    if (sampleCategory) {
      const cMatch = (config.categoryCommissionRates || []).find(
        (c) => c.category.toLowerCase() === sampleCategory.toLowerCase()
      );
      if (cMatch) return Number(cMatch.commissionPercent);
    }
    return Number(form.vendorCommissionPercent || 0);
  })();

  const simRental = Math.max(0, Number(sampleRental || 0));
  const simPlatformFee = Math.max(0, Number(form.platformFee || 0));
  const simTaxPercent = Math.max(0, Number(form.taxPercent || 0));
  const simTaxAmount = Math.round(((simRental + simPlatformFee) * simTaxPercent) / 100);
  const simCustomerRentalTotal = simRental + simPlatformFee + simTaxAmount;
  const simCommission = Math.round((simRental * resolvedSimRate) / 100);
  const simVendorNet = Math.max(0, simRental - simCommission);
  const simTotalPlatformTake = simCommission + simPlatformFee;

  const handleSaveGlobal = async (e) => {
    e.preventDefault();
    setActing(true);
    try {
      const res = await updateAdminCommissionConfig(token, {
        vendorCommissionPercent: Number(form.vendorCommissionPercent),
        platformFee: Number(form.platformFee),
        taxLabel: form.taxLabel || "GST",
        taxPercent: Number(form.taxPercent),
        differentDropoffFee: Number(form.differentDropoffFee),
        minimumPayoutAmount: Number(form.minimumPayoutAmount),
        payoutSettlementDays: Number(form.payoutSettlementDays),
        note: form.note,
      });
      setFormDraft(null);
      onNotify("success", res?.message || "Platform commission configuration saved.");
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to save commission configuration.");
    } finally {
      setActing(false);
    }
  };

  const handleSaveCategoryOverride = async (e) => {
    e.preventDefault();
    if (!catOverrideForm.category.trim()) {
      onNotify("error", "Select or enter a category name.");
      return;
    }
    setActing(true);
    try {
      const res = await upsertAdminCategoryCommission(token, {
        category: catOverrideForm.category.trim(),
        commissionPercent: Number(catOverrideForm.commissionPercent),
      });
      onNotify("success", res?.message || "Category commission override saved.");
      setCatOverrideForm({ category: "", commissionPercent: 15 });
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to save category override.");
    } finally {
      setActing(false);
    }
  };

  const handleDeleteCategoryOverride = async (category) => {
    setActing(true);
    try {
      const res = await deleteAdminCategoryCommission(token, category);
      onNotify("success", res?.message || "Category commission override removed.");
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to remove category override.");
    } finally {
      setActing(false);
    }
  };

  const handleSaveVendorOverride = async (e) => {
    e.preventDefault();
    if (!vendorOverrideForm.vendorId) {
      onNotify("error", "Please select a vendor.");
      return;
    }
    setActing(true);
    try {
      const res = await upsertAdminVendorCommission(token, {
        vendorId: vendorOverrideForm.vendorId,
        commissionPercent: Number(vendorOverrideForm.commissionPercent),
        note: vendorOverrideForm.note,
      });
      onNotify("success", res?.message || "Vendor commission override saved.");
      setVendorOverrideForm({ vendorId: "", commissionPercent: 12, note: "" });
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to save vendor override.");
    } finally {
      setActing(false);
    }
  };

  const handleDeleteVendorOverride = async (vendorId) => {
    setActing(true);
    try {
      const res = await deleteAdminVendorCommission(token, vendorId);
      onNotify("success", res?.message || "Vendor commission override removed.");
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to remove vendor override.");
    } finally {
      setActing(false);
    }
  };

  const categoryOverrides = config.categoryCommissionRates || [];
  const vendorOverrides = config.vendorCommissionOverrides || [];
  const history = config.commissionHistory || [];

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      {/* Top KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Default Vendor Commission</div>
          <div className="kpi-value" style={{ color: "#2563eb" }}>
            {Number(config.vendorCommissionPercent ?? 15)}%
          </div>
          <div className="kpi-sub">Effective avg rate: {metrics.effectiveAverageRate}%</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Booking Platform Fee</div>
          <div className="kpi-value">{formatMoney(config.platformFee, symbol)}</div>
          <div className="kpi-sub">
            {config.taxLabel || "GST"}: {Number(config.taxPercent ?? 18)}% · Drop-off:{" "}
            {formatMoney(config.differentDropoffFee, symbol)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Overrides</div>
          <div className="kpi-value">
            {categoryOverrides.length + vendorOverrides.length}
          </div>
          <div className="kpi-sub">
            {categoryOverrides.length} category · {vendorOverrides.length} vendor custom rates
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Commission Earned (Paid Trips)</div>
          <div className="kpi-value" style={{ color: "#059669" }}>
            {formatMoney(metrics.totalPlatformCommission, symbol)}
          </div>
          <div className="kpi-sub">
            Across {metrics.paidBookingsCount || 0} active/completed paid trips
          </div>
        </div>
      </div>

      {/* Global Settings + Live Revenue Simulator */}
      <section className="two-col">
        <form onSubmit={handleSaveGlobal} className="admin-card" style={{ display: "grid", gap: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Percent size={17} color="#2563eb" />
              <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
                Global Commission &amp; Fee Policy
              </h2>
            </div>
            {formDraft && (
              <button type="button" className="btn" onClick={() => setFormDraft(null)}>
                Discard Edits
              </button>
            )}
          </div>

          <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))" }}>
            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Vendor Commission (%) *
              </label>
              <input
                type="number"
                required
                min="0"
                max="50"
                step="0.5"
                className="admin-input"
                value={form.vendorCommissionPercent}
                onChange={(e) => updateFormField("vendorCommissionPercent", e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Platform Fee ({symbol}) *
              </label>
              <input
                type="number"
                required
                min="0"
                max="10000"
                className="admin-input"
                value={form.platformFee}
                onChange={(e) => updateFormField("platformFee", e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Tax Label
              </label>
              <input
                type="text"
                required
                maxLength={20}
                className="admin-input"
                value={form.taxLabel}
                onChange={(e) => updateFormField("taxLabel", e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Tax Rate (%) *
              </label>
              <input
                type="number"
                required
                min="0"
                max="50"
                step="0.5"
                className="admin-input"
                value={form.taxPercent}
                onChange={(e) => updateFormField("taxPercent", e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Default Drop-off Fee ({symbol})
              </label>
              <input
                type="number"
                required
                min="0"
                max="50000"
                className="admin-input"
                value={form.differentDropoffFee}
                onChange={(e) => updateFormField("differentDropoffFee", e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Min Vendor Payout ({symbol})
              </label>
              <input
                type="number"
                required
                min="0"
                max="100000"
                className="admin-input"
                value={form.minimumPayoutAmount}
                onChange={(e) => updateFormField("minimumPayoutAmount", e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Payout SLA (Business Days)
              </label>
              <input
                type="number"
                required
                min="1"
                max="60"
                className="admin-input"
                value={form.payoutSettlementDays}
                onChange={(e) => updateFormField("payoutSettlementDays", e.target.value)}
              />
            </div>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
              Audit Change Note (optional)
            </label>
            <input
              type="text"
              className="admin-input"
              placeholder="e.g. Festive season commission adjustment from 15% to 12%"
              value={form.note}
              onChange={(e) => updateFormField("note", e.target.value)}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
            <span style={{ fontSize: "11px", color: "#64748b" }}>
              Updates live checkout platform fee &amp; vendor earnings/payout commission immediately.
            </span>
            <button type="submit" disabled={acting} className="btn btn-primary">
              <Save size={14} />
              <span>{acting ? "Saving..." : "Save Commission Settings"}</span>
            </button>
          </div>
        </form>

        {/* Live Commission & Split Simulator */}
        <div className="admin-card" style={{ display: "grid", gap: "12px", alignContent: "start" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Calculator size={17} color="#059669" />
            <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
              Live Payout &amp; Split Simulator
            </h2>
          </div>

          <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Sample Rental Subtotal ({symbol})
              </label>
              <input
                type="number"
                min="0"
                className="admin-input"
                value={sampleRental}
                onChange={(e) => setSampleRental(e.target.value)}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Test Category Rate
              </label>
              <select
                className="admin-input"
                value={sampleCategory}
                onChange={(e) => setSampleCategory(e.target.value)}
              >
                <option value="">Global Default ({form.vendorCommissionPercent}%)</option>
                {categoryOverrides.map((c) => (
                  <option key={c.category} value={c.category}>
                    {c.category} ({c.commissionPercent}%)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Test Vendor Override
              </label>
              <select
                className="admin-input"
                value={sampleVendorId}
                onChange={(e) => setSampleVendorId(e.target.value)}
              >
                <option value="">None</option>
                {vendorOverrides.map((v) => (
                  <option key={v.vendorId} value={v.vendorId}>
                    {v.vendorName} ({v.commissionPercent}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "12px", display: "grid", gap: "7px", fontSize: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#64748b" }}>Applied Vendor Commission Rate</span>
              <strong style={{ color: "#2563eb" }}>{resolvedSimRate}%</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#64748b" }}>Customer Pays (Rental + {symbol}{simPlatformFee} Fee + {simTaxPercent}% {form.taxLabel})</span>
              <strong>{formatMoney(simCustomerRentalTotal, symbol)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #e2e8f0", paddingTop: "7px" }}>
              <span style={{ color: "#64748b" }}>Platform Commission Deducted ({resolvedSimRate}% of Rental)</span>
              <strong style={{ color: "#1d4ed8" }}>{formatMoney(simCommission, symbol)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#64748b" }}>Total Platform Revenue (Commission + Platform Fee)</span>
              <strong style={{ color: "#2563eb" }}>{formatMoney(simTotalPlatformTake, symbol)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #e2e8f0", paddingTop: "7px" }}>
              <span style={{ color: "#334155", fontWeight: 700 }}>Net Vendor Payout Share</span>
              <strong style={{ color: "#059669", fontSize: "14px" }}>{formatMoney(simVendorNet, symbol)}</strong>
            </div>
          </div>
        </div>
      </section>

      {/* Granular Overrides: Category & Vendor */}
      <section className="two-col">
        {/* Category Overrides */}
        <div className="admin-card" style={{ display: "grid", gap: "12px", alignContent: "start" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Layers size={17} color="#2563eb" />
            <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
              Category Commission Overrides
            </h2>
          </div>

          <form onSubmit={handleSaveCategoryOverride} style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <select
              className="admin-input"
              style={{ flex: "1 1 160px" }}
              value={catOverrideForm.category}
              onChange={(e) => setCatOverrideForm((p) => ({ ...p, category: e.target.value }))}
            >
              <option value="">Select category...</option>
              {categories.map((cat) => (
                <option key={cat.name} value={cat.name}>
                  {cat.name} {!cat.isActive ? "(inactive)" : ""}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              max="50"
              step="0.5"
              required
              className="admin-input"
              style={{ width: "100px" }}
              placeholder="%"
              value={catOverrideForm.commissionPercent}
              onChange={(e) =>
                setCatOverrideForm((p) => ({ ...p, commissionPercent: e.target.value }))
              }
            />
            <button type="submit" disabled={acting} className="btn btn-primary">
              <Plus size={14} />
              <span>Set Rate</span>
            </button>
          </form>

          {categoryOverrides.length === 0 ? (
            <p style={{ margin: 0, fontSize: "12px", color: "#64748b" }}>
              No category overrides configured. All categories use the global {config.vendorCommissionPercent ?? 15}% rate.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "6px" }}>
              {categoryOverrides.map((item) => (
                <div
                  key={item.category}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "8px 10px",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                >
                  <div>
                    <strong>{item.category}</strong> ·{" "}
                    <span className="badge badge-approved">{item.commissionPercent}% commission</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={acting}
                    onClick={() => handleDeleteCategoryOverride(item.category)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Vendor Overrides */}
        <div className="admin-card" style={{ display: "grid", gap: "12px", alignContent: "start" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Building2 size={17} color="#059669" />
            <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
              Vendor Partner Commission Overrides
            </h2>
          </div>

          <form onSubmit={handleSaveVendorOverride} style={{ display: "grid", gap: "8px" }}>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <select
                className="admin-input"
                style={{ flex: "1 1 180px" }}
                value={vendorOverrideForm.vendorId}
                onChange={(e) =>
                  setVendorOverrideForm((p) => ({ ...p, vendorId: e.target.value }))
                }
              >
                <option value="">Select vendor partner...</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.businessName} ({v.city} · {v.approvalStatus})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                required
                className="admin-input"
                style={{ width: "100px" }}
                placeholder="%"
                value={vendorOverrideForm.commissionPercent}
                onChange={(e) =>
                  setVendorOverrideForm((p) => ({ ...p, commissionPercent: e.target.value }))
                }
              />
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                type="text"
                className="admin-input"
                placeholder="Partner agreement note (optional)"
                value={vendorOverrideForm.note}
                onChange={(e) =>
                  setVendorOverrideForm((p) => ({ ...p, note: e.target.value }))
                }
              />
              <button type="submit" disabled={acting} className="btn btn-primary">
                <Plus size={14} />
                <span>Assign Rate</span>
              </button>
            </div>
          </form>

          {vendorOverrides.length === 0 ? (
            <p style={{ margin: 0, fontSize: "12px", color: "#64748b" }}>
              No vendor-specific overrides configured. Vendor overrides take priority over category &amp; global rates.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "6px" }}>
              {vendorOverrides.map((item) => (
                <div
                  key={item.vendorId}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "8px 10px",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                >
                  <div>
                    <strong>{item.vendorName || item.vendorId}</strong> ·{" "}
                    <span className="badge badge-approved">{item.commissionPercent}%</span>
                    {item.note && (
                      <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                        {item.note}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={acting}
                    onClick={() => handleDeleteVendorOverride(item.vendorId)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Commission Policy Change History */}
      <div className="admin-card">
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
          <Clock size={16} color="#475569" />
          <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
            Commission &amp; Fee Audit History
          </h2>
        </div>

        {history.length === 0 ? (
          <p style={{ margin: 0, fontSize: "12px", color: "#64748b" }}>
            No commission updates recorded yet. Save changes above to log an audit entry.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Updated At</th>
                  <th>Admin</th>
                  <th>Commission %</th>
                  <th>Platform Fee</th>
                  <th>Tax %</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {history.map((entry, idx) => (
                  <tr key={`${entry.updatedAt}-${idx}`}>
                    <td>{new Date(entry.updatedAt).toLocaleString("en-IN")}</td>
                    <td>{entry.updatedByName || "Admin"}</td>
                    <td><strong>{entry.vendorCommissionPercent}%</strong></td>
                    <td>{formatMoney(entry.platformFee, symbol)}</td>
                    <td>{entry.taxPercent}%</td>
                    <td>{entry.note || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminCommissionPanel;
