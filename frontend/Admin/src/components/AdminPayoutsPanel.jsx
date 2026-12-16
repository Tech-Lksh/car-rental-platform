import { useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Landmark,
  Plus,
  Search,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import {
  createAdminPayout,
  fetchAdminPayoutDetails,
  processAdminPayout,
} from "../services/adminService";

function getPayoutBadgeClass(status) {
  if (status === "settled") return "badge badge-approved";
  if (status === "failed" || status === "cancelled") return "badge badge-rejected";
  if (status === "requested" || status === "processing") return "badge badge-pending";
  return "badge badge-neutral";
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatMoney(amount, symbol = "₹") {
  return `${symbol}${Number(amount || 0).toLocaleString("en-IN")}`;
}

function AdminPayoutsPanel({
  token,
  payoutsData,
  filters,
  onChangeFilters,
  onReload,
  onNotify,
}) {
  const symbol = payoutsData?.currency?.symbol || "₹";
  const payouts = payoutsData?.payouts || [];
  const summary = payoutsData?.summary || {
    total: 0,
    requested: 0,
    processing: 0,
    settled: 0,
    failed: 0,
    cancelled: 0,
    pendingCount: 0,
    totalPendingAmount: 0,
    totalSettledAmount: 0,
    totalAvailableToSettle: 0,
  };
  const methods = payoutsData?.methods || ["IMPS", "NEFT", "RTGS"];
  const vendorBalances = payoutsData?.vendorBalances || [];

  const [viewMode, setViewMode] = useState("requests");
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState({
    vendorId: "",
    amount: "",
    transferMethod: methods[0] || "IMPS",
    initialStatus: "settled",
    utrReference: "",
    notes: "",
  });

  const [processTargetId, setProcessTargetId] = useState("");
  const [processForm, setProcessForm] = useState({
    status: "settled",
    utrReference: "",
    failureReason: "",
    notes: "",
  });

  const [acting, setActing] = useState(false);

  const eligibleVendorsForCreate = vendorBalances.filter(
    (v) => v.availableForPayout > 0 && v.hasBankAccount
  );

  const handleSelectVendorForPayout = (vendorId) => {
    const match = vendorBalances.find((v) => v.vendorId === vendorId);
    setShowCreateForm(true);
    setCreateForm((prev) => ({
      ...prev,
      vendorId,
      amount: match ? String(match.availableForPayout) : "",
    }));
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.vendorId) {
      onNotify("error", "Please select a vendor partner.");
      return;
    }
    setActing(true);
    try {
      const res = await createAdminPayout(token, {
        vendorId: createForm.vendorId,
        amount: Number(createForm.amount),
        transferMethod: createForm.transferMethod,
        initialStatus: createForm.initialStatus,
        utrReference: createForm.utrReference,
        notes: createForm.notes,
      });
      onNotify("success", res?.message || "Vendor payout recorded.");
      setShowCreateForm(false);
      setCreateForm({
        vendorId: "",
        amount: "",
        transferMethod: methods[0] || "IMPS",
        initialStatus: "settled",
        utrReference: "",
        notes: "",
      });
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to create payout.");
    } finally {
      setActing(false);
    }
  };

  const handleInspectPayout = async (payoutId) => {
    setDetailsLoading(true);
    try {
      const res = await fetchAdminPayoutDetails(token, payoutId);
      setSelectedDetails(res?.data || null);
    } catch (err) {
      onNotify("error", err.message || "Unable to load payout dossier.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const openProcessPanel = (item, defaultStatus) => {
    setProcessTargetId(item.id);
    setProcessForm({
      status: defaultStatus,
      utrReference: item.utrReference || "",
      failureReason: item.failureReason || "",
      notes: item.notes || "",
    });
  };

  const handleProcessSubmit = async (e, payoutId) => {
    e.preventDefault();
    setActing(true);
    try {
      const res = await processAdminPayout(token, payoutId, processForm);
      onNotify("success", res?.message || "Payout status updated.");
      setProcessTargetId("");
      if (selectedDetails?.payout?.id === payoutId) {
        await handleInspectPayout(payoutId);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to update payout status.");
    } finally {
      setActing(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Payout Code",
      "Status",
      "Vendor Business",
      "Vendor City",
      "Vendor Contact",
      "Amount",
      "Method",
      "UTR Reference",
      "Bank Name",
      "Account Holder",
      "Masked Account",
      "IFSC",
      "Requested At",
      "Processed At",
      "Notes",
    ];
    const rows = payouts.map((item) => [
      item.payoutCode,
      item.status,
      item.vendor?.businessName || "",
      item.vendor?.city || "",
      item.vendorUser?.email || "",
      item.amount ?? 0,
      item.transferMethod || "",
      item.utrReference || "",
      item.bankSnapshot?.bankName || "",
      item.bankSnapshot?.bankAccountHolderName || "",
      item.bankSnapshot?.bankAccountNumberMasked || "",
      item.bankSnapshot?.bankIfscCode || "",
      item.requestedAt ? new Date(item.requestedAt).toISOString() : "",
      item.processedAt ? new Date(item.processedAt).toISOString() : "",
      item.notes || item.failureReason || "",
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `driveindia-payouts-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Payout Requests</div>
          <div className="kpi-value">{summary.total || 0}</div>
          <div className="kpi-sub">
            {summary.requested || 0} requested · {summary.processing || 0} processing
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pending Settlement Queue</div>
          <div className="kpi-value" style={{ color: "#d97706" }}>
            {formatMoney(summary.totalPendingAmount, symbol)}
          </div>
          <div className="kpi-sub">
            {summary.pendingCount || 0} requests · SLA {payoutsData?.payoutSettlementDays ?? 2} business days
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Vendor Payouts Settled</div>
          <div className="kpi-value" style={{ color: "#059669" }}>
            {formatMoney(summary.totalSettledAmount, symbol)}
          </div>
          <div className="kpi-sub">
            {summary.settled || 0} settled · {summary.failed || 0} failed
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Unrequested Vendor Balances</div>
          <div className="kpi-value" style={{ color: "#2563eb" }}>
            {formatMoney(summary.totalAvailableToSettle, symbol)}
          </div>
          <div className="kpi-sub">
            {eligibleVendorsForCreate.length} vendors ready for payout
          </div>
        </div>
      </div>

      {/* Mode Switch + Filters Bar */}
      <div className="admin-card" style={{ padding: "14px 16px" }}>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              className={`btn ${viewMode === "requests" ? "btn-primary" : ""}`}
              onClick={() => setViewMode("requests")}
            >
              <Wallet size={14} />
              <span>Payout Requests ({payouts.length})</span>
            </button>
            <button
              type="button"
              className={`btn ${viewMode === "balances" ? "btn-primary" : ""}`}
              onClick={() => setViewMode("balances")}
            >
              <Building2 size={14} />
              <span>Vendor Balances ({vendorBalances.length})</span>
            </button>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button type="button" className="btn" onClick={handleExportCsv} disabled={payouts.length === 0}>
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowCreateForm((v) => !v)}
            >
              <Plus size={14} />
              <span>{showCreateForm ? "Close Form" : "Initiate Vendor Settlement"}</span>
            </button>
          </div>
        </div>

        {viewMode === "requests" && (
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", marginTop: "12px" }}>
            <select
              className="admin-input"
              style={{ width: "165px" }}
              value={filters.status}
              onChange={(e) => onChangeFilters((prev) => ({ ...prev, status: e.target.value }))}
            >
              <option value="all">All Statuses</option>
              <option value="requested">Requested</option>
              <option value="processing">Processing</option>
              <option value="settled">Settled</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>

            <select
              className="admin-input"
              style={{ width: "150px" }}
              value={filters.method}
              onChange={(e) => onChangeFilters((prev) => ({ ...prev, method: e.target.value }))}
            >
              <option value="all">All Methods</option>
              {methods.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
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
                placeholder="Search payout code, UTR, vendor name, IFSC..."
                value={filters.search}
                onChange={(e) => onChangeFilters((prev) => ({ ...prev, search: e.target.value }))}
              />
            </div>

            <button
              type="button"
              className="btn"
              onClick={() => onChangeFilters({ status: "all", method: "all", search: "" })}
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {/* Create / Settle Vendor Payout Form */}
      {showCreateForm && (
        <form onSubmit={handleCreateSubmit} className="admin-card" style={{ borderColor: "#93c5fd", background: "#f8fafc" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
                Initiate or Settle Vendor Payout
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#64748b" }}>
                Disburse withdrawable settled trip earnings directly to a vendor&apos;s verified bank account.
              </p>
            </div>
            <button type="button" className="btn" onClick={() => setShowCreateForm(false)}>
              <X size={14} />
            </button>
          </div>

          <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Select Eligible Vendor ({eligibleVendorsForCreate.length} with available balance &amp; bank details)
              </label>
              <select
                required
                className="admin-input"
                value={createForm.vendorId}
                onChange={(e) => handleSelectVendorForPayout(e.target.value)}
              >
                <option value="">-- Choose vendor partner --</option>
                {vendorBalances.map((v) => (
                  <option
                    key={v.vendorId}
                    value={v.vendorId}
                    disabled={v.availableForPayout <= 0 || !v.hasBankAccount}
                  >
                    {v.businessName} ({v.city}) · Withdrawable: {formatMoney(v.availableForPayout, symbol)}{" "}
                    {!v.hasBankAccount ? "[No Bank Details]" : `[${v.bankSnapshot.bankName} ${v.bankSnapshot.bankAccountNumberMasked}]`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Settlement Amount ({symbol}) *
              </label>
              <input
                type="number"
                required
                min="1"
                className="admin-input"
                value={createForm.amount}
                onChange={(e) => setCreateForm((p) => ({ ...p, amount: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Transfer Rail
              </label>
              <select
                className="admin-input"
                value={createForm.transferMethod}
                onChange={(e) => setCreateForm((p) => ({ ...p, transferMethod: e.target.value }))}
              >
                {methods.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Settlement Stage
              </label>
              <select
                className="admin-input"
                value={createForm.initialStatus}
                onChange={(e) => setCreateForm((p) => ({ ...p, initialStatus: e.target.value }))}
              >
                <option value="processing">Queue as Processing</option>
                <option value="settled">Mark Settled Immediately</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Bank UTR Reference (optional)
              </label>
              <input
                type="text"
                className="admin-input"
                placeholder="Auto-generated if left blank when settled"
                value={createForm.utrReference}
                onChange={(e) => setCreateForm((p) => ({ ...p, utrReference: e.target.value }))}
              />
            </div>

            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Settlement Remarks (optional)
              </label>
              <input
                type="text"
                className="admin-input"
                placeholder="e.g. Weekly batch settlement run"
                value={createForm.notes}
                onChange={(e) => setCreateForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
            <button type="submit" disabled={acting} className="btn btn-primary">
              {acting ? "Saving..." : "Submit Vendor Payout"}
            </button>
            <button type="button" className="btn" onClick={() => setShowCreateForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Inspect Dossier Drawer */}
      {(detailsLoading || selectedDetails) && (
        <div className="admin-card" style={{ borderColor: "#bfdbfe", background: "#f8fafc" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Landmark size={16} color="#2563eb" />
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
                {detailsLoading
                  ? "Loading settlement dossier..."
                  : `Payout Dossier · ${selectedDetails.payout.payoutCode}`}
              </h3>
            </div>
            <button type="button" className="btn" onClick={() => setSelectedDetails(null)}>
              <X size={14} />
              <span>Close</span>
            </button>
          </div>

          {!detailsLoading && selectedDetails && (
            <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", fontSize: "12px" }}>
              <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                <div style={{ fontWeight: 800, marginBottom: "6px" }}>Vendor &amp; Bank Destination</div>
                <div><strong>Business:</strong> {selectedDetails.vendor?.businessName || "N/A"}</div>
                <div><strong>Contact:</strong> {selectedDetails.vendorUser?.fullName || "-"} ({selectedDetails.vendorUser?.email || "-"})</div>
                <div><strong>Bank:</strong> {selectedDetails.payout.bankSnapshot?.bankName || "N/A"}</div>
                <div><strong>Holder:</strong> {selectedDetails.payout.bankSnapshot?.bankAccountHolderName || "N/A"}</div>
                <div>
                  <strong>Account / IFSC:</strong> {selectedDetails.payout.bankSnapshot?.bankAccountNumberMasked || "-"} ·{" "}
                  {selectedDetails.payout.bankSnapshot?.bankIfscCode || "-"}
                </div>
              </div>

              <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                <div style={{ fontWeight: 800, marginBottom: "6px" }}>Vendor Ledger Verification</div>
                {selectedDetails.earningsSummary ? (
                  <>
                    <div><strong>Commission Rate:</strong> {selectedDetails.commissionPercent ?? 15}%</div>
                    <div><strong>Settled Net Earnings:</strong> {formatMoney(selectedDetails.earningsSummary.settledNetEarnings, symbol)}</div>
                    <div><strong>In Escrow (Upcoming):</strong> {formatMoney(selectedDetails.earningsSummary.escrowNetEarnings, symbol)}</div>
                    <div><strong>Total Commission Deducted:</strong> {formatMoney(selectedDetails.earningsSummary.totalCommission, symbol)}</div>
                    <div><strong>Total Completed Trips:</strong> {selectedDetails.earningsSummary.totalBookingsCount}</div>
                  </>
                ) : (
                  <div style={{ color: "#64748b" }}>Earnings ledger unavailable.</div>
                )}
              </div>

              <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                <div style={{ fontWeight: 800, marginBottom: "6px" }}>Transfer &amp; Audit Details</div>
                <div><strong>Status:</strong> {selectedDetails.payout.status}</div>
                <div><strong>Amount:</strong> {formatMoney(selectedDetails.payout.amount, symbol)} ({selectedDetails.payout.transferMethod})</div>
                <div><strong>UTR Reference:</strong> {selectedDetails.payout.utrReference || "Not assigned"}</div>
                <div>
                  <strong>Requested At:</strong>{" "}
                  {new Date(selectedDetails.payout.requestedAt).toLocaleString("en-IN")}
                </div>
                <div>
                  <strong>Processed At:</strong>{" "}
                  {selectedDetails.payout.processedAt
                    ? new Date(selectedDetails.payout.processedAt).toLocaleString("en-IN")
                    : "Pending"}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Requests Queue View */}
      {viewMode === "requests" ? (
        payouts.length === 0 ? (
          <div className="admin-card" style={{ textAlign: "center", color: "#64748b", fontSize: "13px" }}>
            No vendor payout requests match these filters.
          </div>
        ) : (
          <div style={{ display: "grid", gap: "12px" }}>
            {payouts.map((item) => {
              const canMarkProcessing = ["requested", "failed"].includes(item.status);
              const canSettle = ["requested", "processing", "failed"].includes(item.status);
              const canFail = ["requested", "processing"].includes(item.status);

              return (
                <article key={item.id} className="admin-card">
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                    <div style={{ flex: "1 1 380px" }}>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                        <strong style={{ fontSize: "15px" }}>{item.payoutCode}</strong>
                        <span className={getPayoutBadgeClass(item.status)}>{item.status}</span>
                        <span className="badge badge-neutral">{item.transferMethod}</span>
                        {item.utrReference && (
                          <span className="badge badge-approved">UTR: {item.utrReference}</span>
                        )}
                      </div>

                      <p style={{ margin: "6px 0 0", fontSize: "13px", color: "#0f172a", fontWeight: 700 }}>
                        {formatMoney(item.amount, symbol)} → {item.vendor?.businessName || "Vendor"}{" "}
                        <span style={{ fontWeight: 400, color: "#64748b" }}>
                          ({item.vendor?.city || "-"} · {item.vendorUser?.email || "-"})
                        </span>
                      </p>

                      <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#475569" }}>
                        Bank: {item.bankSnapshot?.bankName || "N/A"} · Account:{" "}
                        {item.bankSnapshot?.bankAccountNumberMasked || "-"} · IFSC:{" "}
                        {item.bankSnapshot?.bankIfscCode || "-"} ({item.bankSnapshot?.bankAccountHolderName || "-"})
                      </p>

                      <p style={{ margin: "4px 0 0", fontSize: "11px", color: "#64748b" }}>
                        Requested {new Date(item.requestedAt).toLocaleString("en-IN")}
                        {item.processedAt
                          ? ` · Processed ${new Date(item.processedAt).toLocaleString("en-IN")}`
                          : ""}
                      </p>

                      {item.notes && (
                        <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#475569" }}>
                          Notes: {item.notes}
                        </p>
                      )}
                      {item.failureReason && (
                        <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#b91c1c" }}>
                          Failure Reason: {item.failureReason}
                        </p>
                      )}
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "flex-start" }}>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => handleInspectPayout(item.id)}
                      >
                        <Eye size={14} />
                        <span>Inspect</span>
                      </button>

                      {canMarkProcessing && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={acting}
                          onClick={() => openProcessPanel(item, "processing")}
                        >
                          <Clock size={14} />
                          <span>Mark Processing</span>
                        </button>
                      )}

                      {canSettle && (
                        <button
                          type="button"
                          className="btn btn-success"
                          disabled={acting}
                          onClick={() => openProcessPanel(item, "settled")}
                        >
                          <CheckCircle2 size={14} />
                          <span>Settle Payout</span>
                        </button>
                      )}

                      {canFail && (
                        <button
                          type="button"
                          className="btn btn-danger"
                          disabled={acting}
                          onClick={() => openProcessPanel(item, "failed")}
                        >
                          <XCircle size={14} />
                          <span>Mark Failed</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {processTargetId === item.id && (
                    <form
                      onSubmit={(e) => handleProcessSubmit(e, item.id)}
                      style={{
                        marginTop: "12px",
                        paddingTop: "12px",
                        borderTop: "1px dashed #cbd5e1",
                        display: "grid",
                        gap: "8px",
                      }}
                    >
                      <div style={{ fontSize: "12px", fontWeight: 700, color: "#0f172a" }}>
                        Update Payout {item.payoutCode} ({formatMoney(item.amount, symbol)})
                      </div>
                      <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                        <select
                          className="admin-input"
                          value={processForm.status}
                          onChange={(e) => setProcessForm((p) => ({ ...p, status: e.target.value }))}
                        >
                          <option value="processing">Processing (Bank Transfer Queued)</option>
                          <option value="settled">Settled (Funds Disbursed)</option>
                          <option value="failed">Failed (Return Funds to Vendor Balance)</option>
                        </select>

                        {processForm.status !== "failed" && (
                          <input
                            type="text"
                            className="admin-input"
                            placeholder="Bank UTR Reference (auto-generated on settle if blank)"
                            value={processForm.utrReference}
                            onChange={(e) =>
                              setProcessForm((p) => ({ ...p, utrReference: e.target.value }))
                            }
                          />
                        )}
                      </div>

                      {processForm.status === "failed" && (
                        <input
                          type="text"
                          required
                          minLength={5}
                          className="admin-input"
                          placeholder="Failure reason (minimum 5 characters, e.g. IFSC mismatch)..."
                          value={processForm.failureReason}
                          onChange={(e) =>
                            setProcessForm((p) => ({ ...p, failureReason: e.target.value }))
                          }
                        />
                      )}

                      <input
                        type="text"
                        className="admin-input"
                        placeholder="Settlement / audit notes (optional)"
                        value={processForm.notes}
                        onChange={(e) => setProcessForm((p) => ({ ...p, notes: e.target.value }))}
                      />

                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          type="submit"
                          disabled={acting}
                          className={`btn ${
                            processForm.status === "settled"
                              ? "btn-success"
                              : processForm.status === "failed"
                              ? "btn-danger"
                              : "btn-primary"
                          }`}
                        >
                          {acting ? "Updating..." : `Confirm ${processForm.status}`}
                        </button>
                        <button type="button" className="btn" onClick={() => setProcessTargetId("")}>
                          Close
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* Vendor Settlement Balances Table */
        <div className="admin-card">
          <h2 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: 800 }}>
            Vendor Settlement Balances &amp; Bank Readiness
          </h2>
          {vendorBalances.length === 0 ? (
            <p style={{ fontSize: "12px", color: "#64748b" }}>No vendors registered yet.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Vendor</th>
                    <th>Bank Account</th>
                    <th style={{ textAlign: "right" }}>Settled Net</th>
                    <th style={{ textAlign: "right" }}>In Escrow</th>
                    <th style={{ textAlign: "right" }}>Paid Out</th>
                    <th style={{ textAlign: "right" }}>Pending</th>
                    <th style={{ textAlign: "right" }}>Withdrawable</th>
                    <th style={{ textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {vendorBalances.map((v) => (
                    <tr key={v.vendorId}>
                      <td>
                        <strong>{v.businessName}</strong>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>
                          {v.city} · {v.approvalStatus}
                        </div>
                      </td>
                      <td>
                        {v.hasBankAccount ? (
                          <span style={{ fontSize: "12px", color: "#047857" }}>
                            {v.bankSnapshot.bankName} ({v.bankSnapshot.bankAccountNumberMasked})
                          </span>
                        ) : (
                          <span className="badge badge-rejected">Missing Bank Info</span>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>{formatMoney(v.settledNetEarnings, symbol)}</td>
                      <td style={{ textAlign: "right", color: "#64748b" }}>
                        {formatMoney(v.escrowNetEarnings, symbol)}
                      </td>
                      <td style={{ textAlign: "right" }}>{formatMoney(v.totalPaidOut, symbol)}</td>
                      <td style={{ textAlign: "right", color: "#d97706" }}>
                        {formatMoney(v.totalPendingPayout, symbol)}
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 800, color: "#2563eb" }}>
                        {formatMoney(v.availableForPayout, symbol)}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          className="btn btn-success"
                          disabled={v.availableForPayout <= 0 || !v.hasBankAccount}
                          onClick={() => handleSelectVendorForPayout(v.vendorId)}
                        >
                          Settle Balance
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AdminPayoutsPanel;
