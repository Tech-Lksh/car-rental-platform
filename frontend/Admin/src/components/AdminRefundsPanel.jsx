import { useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  Plus,
  RotateCcw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import {
  approveAdminRefund,
  createAdminRefund,
  fetchAdminRefundDetails,
  processAdminRefund,
  rejectAdminRefund,
} from "../services/adminService";

function getRefundBadgeClass(status) {
  if (status === "processed" || status === "approved") {
    return "badge badge-approved";
  }
  if (status === "rejected" || status === "failed") {
    return "badge badge-rejected";
  }
  if (status === "requested" || status === "processing") {
    return "badge badge-pending";
  }
  return "badge badge-neutral";
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

function AdminRefundsPanel({
  token,
  refundsData,
  filters,
  onChangeFilters,
  onReload,
  onNotify,
}) {
  const refunds = refundsData?.refunds || [];
  const summary = refundsData?.summary || {
    total: 0,
    requested: 0,
    approved: 0,
    processing: 0,
    processed: 0,
    rejected: 0,
    failed: 0,
    pendingCount: 0,
    totalProcessedAmount: 0,
    totalPendingAmount: 0,
  };
  const eligibleBookings = refundsData?.eligibleBookings || [];

  const [selectedDetails, setSelectedDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState({
    bookingId: "",
    amount: "",
    rentalRefundAmount: "",
    depositRefundAmount: "",
    deductionAmount: 0,
    reason: "",
    adminNotes: "",
    initialStatus: "approved",
    gatewayRefundId: "",
  });

  const [approveTargetId, setApproveTargetId] = useState("");
  const [approveForm, setApproveForm] = useState({
    amount: "",
    rentalRefundAmount: "",
    depositRefundAmount: "",
    deductionAmount: 0,
    adminNotes: "",
  });

  const [processTargetId, setProcessTargetId] = useState("");
  const [processForm, setProcessForm] = useState({
    mode: "auto",
    gatewayRefundId: "",
    adminNotes: "",
  });

  const [rejectTargetId, setRejectTargetId] = useState("");
  const [rejectForm, setRejectForm] = useState({
    reason: "",
    markAsFailed: false,
    adminNotes: "",
  });

  const [acting, setActing] = useState(false);

  const handleSelectEligibleBooking = (bookingId) => {
    const match = eligibleBookings.find((b) => b.id === bookingId);
    setCreateForm((prev) => ({
      ...prev,
      bookingId,
      rentalRefundAmount: match ? String(match.rentalSubtotal ?? 0) : "",
      depositRefundAmount: match ? String(match.securityDeposit ?? 0) : "",
      amount: match ? String(match.totalPayable ?? 0) : "",
      deductionAmount: 0,
    }));
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.bookingId) {
      onNotify("error", "Please select a paid booking to create a refund.");
      return;
    }
    setActing(true);
    try {
      const payload = {
        bookingId: createForm.bookingId,
        reason: createForm.reason,
        adminNotes: createForm.adminNotes,
        initialStatus: createForm.initialStatus,
        gatewayRefundId: createForm.gatewayRefundId,
      };
      if (createForm.amount !== "") payload.amount = Number(createForm.amount);
      if (createForm.rentalRefundAmount !== "") {
        payload.rentalRefundAmount = Number(createForm.rentalRefundAmount);
      }
      if (createForm.depositRefundAmount !== "") {
        payload.depositRefundAmount = Number(createForm.depositRefundAmount);
      }
      payload.deductionAmount = Number(createForm.deductionAmount || 0);

      const res = await createAdminRefund(token, payload);
      onNotify("success", res?.message || "Refund record created.");
      setShowCreateForm(false);
      setCreateForm({
        bookingId: "",
        amount: "",
        rentalRefundAmount: "",
        depositRefundAmount: "",
        deductionAmount: 0,
        reason: "",
        adminNotes: "",
        initialStatus: "approved",
        gatewayRefundId: "",
      });
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to create refund record.");
    } finally {
      setActing(false);
    }
  };

  const handleInspectRefund = async (refundId) => {
    setDetailsLoading(true);
    try {
      const res = await fetchAdminRefundDetails(token, refundId);
      setSelectedDetails(res?.data || null);
    } catch (err) {
      onNotify("error", err.message || "Unable to load refund dossier.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const openApprovePanel = (item) => {
    setApproveTargetId(item.id);
    setProcessTargetId("");
    setRejectTargetId("");
    setApproveForm({
      amount: String(item.amount ?? 0),
      rentalRefundAmount: String(item.rentalRefundAmount ?? 0),
      depositRefundAmount: String(item.depositRefundAmount ?? 0),
      deductionAmount: Number(item.deductionAmount ?? 0),
      adminNotes: item.adminNotes || "",
    });
  };

  const openProcessPanel = (item) => {
    setProcessTargetId(item.id);
    setApproveTargetId("");
    setRejectTargetId("");
    setProcessForm({
      mode: "auto",
      gatewayRefundId: item.gatewayRefundId || "",
      adminNotes: item.adminNotes || "",
    });
  };

  const openRejectPanel = (item) => {
    setRejectTargetId(item.id);
    setApproveTargetId("");
    setProcessTargetId("");
    setRejectForm({
      reason: item.failureReason || "",
      markAsFailed: false,
      adminNotes: item.adminNotes || "",
    });
  };

  const handleApproveSubmit = async (e, refundId) => {
    e.preventDefault();
    setActing(true);
    try {
      const res = await approveAdminRefund(token, refundId, {
        amount: Number(approveForm.amount),
        rentalRefundAmount: Number(approveForm.rentalRefundAmount),
        depositRefundAmount: Number(approveForm.depositRefundAmount),
        deductionAmount: Number(approveForm.deductionAmount || 0),
        adminNotes: approveForm.adminNotes,
      });
      onNotify("success", res?.message || "Refund approved.");
      setApproveTargetId("");
      if (selectedDetails?.refund?.id === refundId) {
        await handleInspectRefund(refundId);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to approve refund.");
    } finally {
      setActing(false);
    }
  };

  const handleProcessSubmit = async (e, refundId) => {
    e.preventDefault();
    setActing(true);
    try {
      const res = await processAdminRefund(token, refundId, {
        mode: processForm.mode,
        gatewayRefundId: processForm.gatewayRefundId,
        adminNotes: processForm.adminNotes,
        markProcessed: true,
      });
      onNotify("success", res?.message || "Refund processed.");
      setProcessTargetId("");
      if (selectedDetails?.refund?.id === refundId) {
        await handleInspectRefund(refundId);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to process refund.");
    } finally {
      setActing(false);
    }
  };

  const handleRejectSubmit = async (e, refundId) => {
    e.preventDefault();
    setActing(true);
    try {
      const res = await rejectAdminRefund(token, refundId, rejectForm);
      onNotify("success", res?.message || "Refund status updated.");
      setRejectTargetId("");
      if (selectedDetails?.refund?.id === refundId) {
        await handleInspectRefund(refundId);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to update refund.");
    } finally {
      setActing(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Refund Code",
      "Status",
      "Gateway",
      "Gateway Refund ID",
      "Booking Code",
      "Customer",
      "Customer Email",
      "Vehicle",
      "Refund Amount",
      "Rental Refund",
      "Deposit Refund",
      "Deduction",
      "Reason",
      "Admin Notes",
      "Created At",
      "Processed At",
    ];
    const rows = refunds.map((item) => [
      item.refundCode,
      item.status,
      item.gateway,
      item.gatewayRefundId || "",
      item.booking?.bookingCode || "",
      item.customer?.fullName || "",
      item.customer?.email || "",
      item.booking?.vehicleSnapshot
        ? `${item.booking.vehicleSnapshot.brand} ${item.booking.vehicleSnapshot.name}`
        : "",
      item.amount ?? 0,
      item.rentalRefundAmount ?? 0,
      item.depositRefundAmount ?? 0,
      item.deductionAmount ?? 0,
      item.reason || "",
      item.adminNotes || "",
      item.createdAt ? new Date(item.createdAt).toISOString() : "",
      item.processedAt ? new Date(item.processedAt).toISOString() : "",
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `driveindia-refunds-${new Date().toISOString().slice(0, 10)}.csv`);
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
          <div className="kpi-label">Total Refund Records</div>
          <div className="kpi-value">{summary.total || 0}</div>
          <div className="kpi-sub">All cancellation &amp; manual refunds</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Awaiting Action</div>
          <div className="kpi-value" style={{ color: "#d97706" }}>
            {summary.pendingCount || 0}
          </div>
          <div className="kpi-sub">
            {summary.requested || 0} requested · {summary.approved || 0} approved ·{" "}
            {(summary.processing || 0) + (summary.failed || 0)} processing/failed
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pending Refund Payout</div>
          <div className="kpi-value" style={{ color: "#2563eb" }}>
            {formatINR(summary.totalPendingAmount)}
          </div>
          <div className="kpi-sub">Queued for settlement</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Processed Refunds Total</div>
          <div className="kpi-value" style={{ color: "#059669" }}>
            {formatINR(summary.totalProcessedAmount)}
          </div>
          <div className="kpi-sub">
            {summary.processed || 0} processed · {summary.rejected || 0} rejected
          </div>
        </div>
      </div>

      {/* Filters & Controls */}
      <div className="admin-card" style={{ padding: "14px 16px" }}>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", flex: 1 }}>
            <select
              className="admin-input"
              style={{ width: "165px" }}
              value={filters.status}
              onChange={(e) => onChangeFilters((prev) => ({ ...prev, status: e.target.value }))}
            >
              <option value="all">All Statuses</option>
              <option value="requested">Requested</option>
              <option value="approved">Approved</option>
              <option value="processing">Processing</option>
              <option value="processed">Processed</option>
              <option value="failed">Failed</option>
              <option value="rejected">Rejected</option>
            </select>

            <select
              className="admin-input"
              style={{ width: "150px" }}
              value={filters.gateway}
              onChange={(e) => onChangeFilters((prev) => ({ ...prev, gateway: e.target.value }))}
            >
              <option value="all">All Gateways</option>
              <option value="razorpay">Razorpay</option>
              <option value="sandbox">Sandbox</option>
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
                placeholder="Search refund code, booking code, customer, UTR..."
                value={filters.search}
                onChange={(e) => onChangeFilters((prev) => ({ ...prev, search: e.target.value }))}
              />
            </div>

            <button
              type="button"
              className="btn"
              onClick={() => onChangeFilters({ status: "all", gateway: "all", search: "" })}
            >
              Reset
            </button>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button type="button" className="btn" onClick={handleExportCsv} disabled={refunds.length === 0}>
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowCreateForm((v) => !v)}
            >
              <Plus size={14} />
              <span>{showCreateForm ? "Close Form" : "Issue / Record Refund"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Create / Record Refund Modal-Card */}
      {showCreateForm && (
        <form onSubmit={handleCreateSubmit} className="admin-card" style={{ borderColor: "#93c5fd", background: "#f8fafc" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
                Issue or Record Customer Refund
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#64748b" }}>
                Create a refund request for a paid booking (deposit return, support adjustment, or unrecorded cancellation).
              </p>
            </div>
            <button type="button" className="btn" onClick={() => setShowCreateForm(false)}>
              <X size={14} />
            </button>
          </div>

          <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Select Eligible Paid Booking ({eligibleBookings.length} available)
              </label>
              <select
                required
                className="admin-input"
                value={createForm.bookingId}
                onChange={(e) => handleSelectEligibleBooking(e.target.value)}
              >
                <option value="">-- Choose booking --</option>
                {eligibleBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bookingCode} · {b.customerName} · {b.vehicleTitle} ({b.status} / {b.paymentStatus}) · Paid {formatINR(b.totalPayable)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Rental Refund (₹)
              </label>
              <input
                type="number"
                min="0"
                className="admin-input"
                value={createForm.rentalRefundAmount}
                onChange={(e) => {
                  const rental = Number(e.target.value || 0);
                  const dep = Number(createForm.depositRefundAmount || 0);
                  const ded = Number(createForm.deductionAmount || 0);
                  setCreateForm((p) => ({
                    ...p,
                    rentalRefundAmount: e.target.value,
                    amount: String(Math.max(0, rental + dep - ded)),
                  }));
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Deposit Refund (₹)
              </label>
              <input
                type="number"
                min="0"
                className="admin-input"
                value={createForm.depositRefundAmount}
                onChange={(e) => {
                  const rental = Number(createForm.rentalRefundAmount || 0);
                  const dep = Number(e.target.value || 0);
                  const ded = Number(createForm.deductionAmount || 0);
                  setCreateForm((p) => ({
                    ...p,
                    depositRefundAmount: e.target.value,
                    amount: String(Math.max(0, rental + dep - ded)),
                  }));
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Deduction / Penalty (₹)
              </label>
              <input
                type="number"
                min="0"
                className="admin-input"
                value={createForm.deductionAmount}
                onChange={(e) => {
                  const rental = Number(createForm.rentalRefundAmount || 0);
                  const dep = Number(createForm.depositRefundAmount || 0);
                  const ded = Number(e.target.value || 0);
                  setCreateForm((p) => ({
                    ...p,
                    deductionAmount: e.target.value,
                    amount: String(Math.max(0, rental + dep - ded)),
                  }));
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Total Refund Amount (₹)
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
                Initial Workflow Stage
              </label>
              <select
                className="admin-input"
                value={createForm.initialStatus}
                onChange={(e) => setCreateForm((p) => ({ ...p, initialStatus: e.target.value }))}
              >
                <option value="requested">Requested (Needs Review)</option>
                <option value="approved">Approved (Ready to Process)</option>
                <option value="processed">Process Immediately</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Gateway Refund Ref / UTR (optional)
              </label>
              <input
                type="text"
                className="admin-input"
                placeholder="e.g. rfnd_xxx or UTR..."
                value={createForm.gatewayRefundId}
                onChange={(e) => setCreateForm((p) => ({ ...p, gatewayRefundId: e.target.value }))}
              />
            </div>

            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Customer-Visible Refund Reason *
              </label>
              <input
                type="text"
                required
                minLength={5}
                className="admin-input"
                placeholder="e.g. Support-approved security deposit return after vehicle inspection"
                value={createForm.reason}
                onChange={(e) => setCreateForm((p) => ({ ...p, reason: e.target.value }))}
              />
            </div>

            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Internal Admin Notes (optional)
              </label>
              <input
                type="text"
                className="admin-input"
                placeholder="Ticket reference or audit verification note"
                value={createForm.adminNotes}
                onChange={(e) => setCreateForm((p) => ({ ...p, adminNotes: e.target.value }))}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
            <button type="submit" disabled={acting || eligibleBookings.length === 0} className="btn btn-primary">
              {acting ? "Creating..." : "Save Refund Record"}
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
              <RotateCcw size={16} color="#2563eb" />
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
                {detailsLoading
                  ? "Loading refund dossier..."
                  : `Refund Dossier · ${selectedDetails.refund.refundCode}`}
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
                <div style={{ fontWeight: 800, marginBottom: "6px", color: "#0f172a" }}>Refund &amp; Policy</div>
                <div><strong>Status:</strong> {selectedDetails.refund.status}</div>
                <div><strong>Total Refund:</strong> {formatINR(selectedDetails.refund.amount)}</div>
                <div>
                  <strong>Split:</strong> Rental {formatINR(selectedDetails.refund.rentalRefundAmount)} + Deposit{" "}
                  {formatINR(selectedDetails.refund.depositRefundAmount)}
                </div>
                <div><strong>Deduction:</strong> {formatINR(selectedDetails.refund.deductionAmount)}</div>
                <div>
                  <strong>Policy:</strong>{" "}
                  {selectedDetails.refund.policySnapshotUsed?.summary ||
                    `${selectedDetails.refund.policySnapshotUsed?.freeCancellationHours ?? 24}h free / ${selectedDetails.refund.policySnapshotUsed?.partialRefundPercent ?? 50}% partial`}
                </div>
                {selectedDetails.refund.adminNotes && (
                  <div style={{ marginTop: "4px", color: "#1d4ed8" }}>
                    <strong>Admin Notes:</strong> {selectedDetails.refund.adminNotes}
                  </div>
                )}
              </div>

              <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                <div style={{ fontWeight: 800, marginBottom: "6px", color: "#0f172a" }}>Customer &amp; Booking</div>
                <div><strong>Customer:</strong> {selectedDetails.customer?.fullName || "N/A"}</div>
                <div><strong>Email:</strong> {selectedDetails.customer?.email || "N/A"}</div>
                <div><strong>Phone:</strong> {selectedDetails.customer?.phone || "N/A"}</div>
                <div><strong>Booking:</strong> {selectedDetails.booking?.bookingCode || "N/A"} ({selectedDetails.booking?.status || "-"})</div>
                <div>
                  <strong>Vehicle:</strong>{" "}
                  {selectedDetails.booking?.vehicleSnapshot
                    ? `${selectedDetails.booking.vehicleSnapshot.brand} ${selectedDetails.booking.vehicleSnapshot.name}`
                    : "N/A"}
                </div>
                <div>
                  <strong>Booking Paid:</strong> {formatINR(selectedDetails.booking?.pricing?.totalPayable || 0)} ({selectedDetails.booking?.paymentStatus || "-"})
                </div>
              </div>

              <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                <div style={{ fontWeight: 800, marginBottom: "6px", color: "#0f172a" }}>Gateway &amp; Audit Trail</div>
                <div><strong>Gateway:</strong> {selectedDetails.refund.gateway}</div>
                <div><strong>Gateway Refund ID:</strong> {selectedDetails.refund.gatewayRefundId || "Not assigned"}</div>
                <div><strong>Payment Status:</strong> {selectedDetails.payment?.status || "N/A"}</div>
                <div><strong>Gateway Payment ID:</strong> {selectedDetails.payment?.gatewayPaymentId || "N/A"}</div>
                <div>
                  <strong>Approved At:</strong>{" "}
                  {selectedDetails.refund.approvedAt
                    ? new Date(selectedDetails.refund.approvedAt).toLocaleString("en-IN")
                    : "Pending"}
                </div>
                <div>
                  <strong>Processed At:</strong>{" "}
                  {selectedDetails.refund.processedAt
                    ? new Date(selectedDetails.refund.processedAt).toLocaleString("en-IN")
                    : "Not processed"}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Refunds Queue List */}
      {refunds.length === 0 ? (
        <div className="admin-card" style={{ textAlign: "center", color: "#64748b", fontSize: "13px" }}>
          No refund records match these filters.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "12px" }}>
          {refunds.map((item) => {
            const canApprove = ["requested", "failed", "rejected"].includes(item.status);
            const canProcess = ["requested", "approved", "processing", "failed"].includes(item.status);
            const canReject = item.status !== "processed";

            return (
              <article key={item.id} className="admin-card">
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                  <div style={{ flex: "1 1 380px" }}>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "15px" }}>{item.refundCode}</strong>
                      <span className={getRefundBadgeClass(item.status)}>{item.status}</span>
                      <span className="badge badge-neutral">
                        <CreditCard size={11} style={{ marginRight: "4px" }} />
                        {item.gateway}
                      </span>
                      {item.booking?.bookingCode && (
                        <span className="badge badge-neutral">Booking: {item.booking.bookingCode}</span>
                      )}
                    </div>

                    <p style={{ margin: "6px 0 0", fontSize: "13px", color: "#0f172a", fontWeight: 600 }}>
                      {item.customer?.fullName || "Customer"}{" "}
                      <span style={{ color: "#64748b", fontWeight: 400 }}>
                        ({item.customer?.email || "-"}
                        {item.customer?.phone ? ` · ${item.customer.phone}` : ""})
                      </span>
                    </p>

                    <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#475569" }}>
                      <strong>{formatINR(item.amount)}</strong> refund (Rental{" "}
                      {formatINR(item.rentalRefundAmount)} + Deposit {formatINR(item.depositRefundAmount)}
                      {item.deductionAmount > 0 ? ` − Deduction ${formatINR(item.deductionAmount)}` : ""})
                      {item.booking?.vehicleSnapshot
                        ? ` · ${item.booking.vehicleSnapshot.brand} ${item.booking.vehicleSnapshot.name} (${item.booking.vehicleSnapshot.city})`
                        : ""}
                    </p>

                    {item.reason && (
                      <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#64748b" }}>
                        Reason: {item.reason}
                      </p>
                    )}

                    <p style={{ margin: "4px 0 0", fontSize: "11px", color: "#64748b" }}>
                      Created {new Date(item.createdAt).toLocaleString("en-IN")}
                      {item.gatewayRefundId ? ` · Gateway Ref: ${item.gatewayRefundId}` : ""}
                      {item.processedAt
                        ? ` · Processed ${new Date(item.processedAt).toLocaleString("en-IN")}`
                        : ""}
                    </p>

                    {item.failureReason && (
                      <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#b91c1c" }}>
                        Note / Failure: {item.failureReason}
                      </p>
                    )}
                    {item.adminNotes && (
                      <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#1d4ed8" }}>
                        Admin Note: {item.adminNotes}
                      </p>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "flex-start" }}>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => handleInspectRefund(item.id)}
                    >
                      <Eye size={14} />
                      <span>Inspect</span>
                    </button>

                    {canApprove && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={acting}
                        onClick={() => openApprovePanel(item)}
                      >
                        <CheckCircle2 size={14} />
                        <span>Approve</span>
                      </button>
                    )}

                    {canProcess && (
                      <button
                        type="button"
                        className="btn btn-success"
                        disabled={acting}
                        onClick={() => openProcessPanel(item)}
                      >
                        <CreditCard size={14} />
                        <span>Process Refund</span>
                      </button>
                    )}

                    {canReject && (
                      <button
                        type="button"
                        className="btn btn-danger"
                        disabled={acting}
                        onClick={() => openRejectPanel(item)}
                      >
                        <XCircle size={14} />
                        <span>Reject / Fail</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Approve Panel */}
                {approveTargetId === item.id && (
                  <form
                    onSubmit={(e) => handleApproveSubmit(e, item.id)}
                    style={{
                      marginTop: "12px",
                      paddingTop: "12px",
                      borderTop: "1px dashed #cbd5e1",
                      display: "grid",
                      gap: "8px",
                    }}
                  >
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#1d4ed8" }}>
                      Approve Refund {item.refundCode} (adjust breakdown if needed before processing)
                    </div>
                    <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "3px" }}>
                          Rental Refund (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          className="admin-input"
                          value={approveForm.rentalRefundAmount}
                          onChange={(e) => {
                            const rental = Number(e.target.value || 0);
                            const dep = Number(approveForm.depositRefundAmount || 0);
                            const ded = Number(approveForm.deductionAmount || 0);
                            setApproveForm((p) => ({
                              ...p,
                              rentalRefundAmount: e.target.value,
                              amount: String(Math.max(0, rental + dep - ded)),
                            }));
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "3px" }}>
                          Deposit Refund (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          className="admin-input"
                          value={approveForm.depositRefundAmount}
                          onChange={(e) => {
                            const rental = Number(approveForm.rentalRefundAmount || 0);
                            const dep = Number(e.target.value || 0);
                            const ded = Number(approveForm.deductionAmount || 0);
                            setApproveForm((p) => ({
                              ...p,
                              depositRefundAmount: e.target.value,
                              amount: String(Math.max(0, rental + dep - ded)),
                            }));
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "3px" }}>
                          Deduction (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          className="admin-input"
                          value={approveForm.deductionAmount}
                          onChange={(e) => {
                            const rental = Number(approveForm.rentalRefundAmount || 0);
                            const dep = Number(approveForm.depositRefundAmount || 0);
                            const ded = Number(e.target.value || 0);
                            setApproveForm((p) => ({
                              ...p,
                              deductionAmount: e.target.value,
                              amount: String(Math.max(0, rental + dep - ded)),
                            }));
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "3px" }}>
                          Approved Total (₹)
                        </label>
                        <input
                          type="number"
                          required
                          min="1"
                          className="admin-input"
                          value={approveForm.amount}
                          onChange={(e) => setApproveForm((p) => ({ ...p, amount: e.target.value }))}
                        />
                      </div>
                    </div>
                    <input
                      type="text"
                      className="admin-input"
                      placeholder="Approval verification notes (optional)"
                      value={approveForm.adminNotes}
                      onChange={(e) => setApproveForm((p) => ({ ...p, adminNotes: e.target.value }))}
                    />
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button type="submit" disabled={acting} className="btn btn-primary">
                        {acting ? "Approving..." : "Confirm Approval"}
                      </button>
                      <button type="button" className="btn" onClick={() => setApproveTargetId("")}>
                        Close
                      </button>
                    </div>
                  </form>
                )}

                {/* Inline Process Panel */}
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
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#047857" }}>
                      Process &amp; Settle {formatINR(item.amount)} via {item.gateway}
                    </div>
                    <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                      <select
                        className="admin-input"
                        value={processForm.mode}
                        onChange={(e) => setProcessForm((p) => ({ ...p, mode: e.target.value }))}
                      >
                        <option value="auto">Automatic Gateway / Sandbox Settlement</option>
                        <option value="manual">Manual UTR / Bank / Razorpay Dashboard Ref</option>
                      </select>
                      <input
                        type="text"
                        className="admin-input"
                        placeholder="Gateway Refund ID / UTR (optional)"
                        value={processForm.gatewayRefundId}
                        onChange={(e) =>
                          setProcessForm((p) => ({ ...p, gatewayRefundId: e.target.value }))
                        }
                      />
                    </div>
                    <input
                      type="text"
                      className="admin-input"
                      placeholder="Settlement remarks (optional)"
                      value={processForm.adminNotes}
                      onChange={(e) => setProcessForm((p) => ({ ...p, adminNotes: e.target.value }))}
                    />
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button type="submit" disabled={acting} className="btn btn-success">
                        {acting ? "Processing..." : `Process & Mark Refunded (${formatINR(item.amount)})`}
                      </button>
                      <button type="button" className="btn" onClick={() => setProcessTargetId("")}>
                        Close
                      </button>
                    </div>
                  </form>
                )}

                {/* Inline Reject / Fail Panel */}
                {rejectTargetId === item.id && (
                  <form
                    onSubmit={(e) => handleRejectSubmit(e, item.id)}
                    style={{
                      marginTop: "12px",
                      paddingTop: "12px",
                      borderTop: "1px dashed #cbd5e1",
                      display: "grid",
                      gap: "8px",
                    }}
                  >
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#b91c1c" }}>
                      Reject Refund or Flag Gateway Failure ({item.refundCode})
                    </div>
                    <input
                      type="text"
                      required
                      minLength={5}
                      className="admin-input"
                      placeholder="Reason (minimum 5 characters)..."
                      value={rejectForm.reason}
                      onChange={(e) => setRejectForm((p) => ({ ...p, reason: e.target.value }))}
                    />
                    <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
                      <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "#334155" }}>
                        <input
                          type="checkbox"
                          checked={rejectForm.markAsFailed}
                          onChange={(e) =>
                            setRejectForm((p) => ({ ...p, markAsFailed: e.target.checked }))
                          }
                        />
                        <span>Flag as gateway failure instead of rejecting (keeps booking in refund queue for retry)</span>
                      </label>
                    </div>
                    <input
                      type="text"
                      className="admin-input"
                      placeholder="Internal admin note (optional)"
                      value={rejectForm.adminNotes}
                      onChange={(e) => setRejectForm((p) => ({ ...p, adminNotes: e.target.value }))}
                    />
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button type="submit" disabled={acting} className="btn btn-danger">
                        {acting
                          ? "Updating..."
                          : rejectForm.markAsFailed
                          ? "Mark Failed"
                          : "Confirm Rejection"}
                      </button>
                      <button type="button" className="btn" onClick={() => setRejectTargetId("")}>
                        Close
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default AdminRefundsPanel;
