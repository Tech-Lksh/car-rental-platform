import { useState } from "react";
import {
  CalendarCheck,
  CheckCircle2,
  Download,
  Eye,
  PlayCircle,
  Search,
  X,
  XCircle,
} from "lucide-react";
import {
  cancelAdminBooking,
  completeAdminBooking,
  fetchAdminBookingDetails,
  startAdminBooking,
} from "../services/adminService";

function getStatusBadgeClass(status) {
  if (status === "approved" || status === "completed" || status === "paid") {
    return "badge badge-approved";
  }
  if (
    status === "rejected" ||
    status === "cancelled" ||
    status === "suspended"
  ) {
    return "badge badge-rejected";
  }
  if (
    status === "pending" ||
    status === "pending_payment" ||
    status === "confirmed" ||
    status === "ongoing"
  ) {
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

function AdminBookingsPanel({
  token,
  bookingsData,
  filters,
  onChangeFilters,
  onReload,
  onNotify,
}) {
  const bookings = bookingsData?.bookings || [];
  const summary = bookingsData?.summary || {
    total: 0,
    pendingPayment: 0,
    confirmed: 0,
    ongoing: 0,
    completed: 0,
    cancelled: 0,
    totalPaidVolume: 0,
  };
  const cities = bookingsData?.cities || [];

  const [selectedDetails, setSelectedDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [cancelTargetId, setCancelTargetId] = useState("");
  const [cancelForm, setCancelForm] = useState({
    reason: "",
    refundType: "full",
  });

  const [completeTargetId, setCompleteTargetId] = useState("");
  const [completeForm, setCompleteForm] = useState({
    extraChargesDeducted: 0,
    notes: "",
  });

  const [acting, setActing] = useState(false);

  const handleInspectBooking = async (bookingId) => {
    setDetailsLoading(true);
    try {
      const res = await fetchAdminBookingDetails(token, bookingId);
      setSelectedDetails(res?.data || null);
    } catch (err) {
      onNotify("error", err.message || "Unable to load booking details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleCancelSubmit = async (e, booking) => {
    e.preventDefault();
    setActing(true);
    try {
      const res = await cancelAdminBooking(token, booking.id, {
        reason: cancelForm.reason.trim(),
        refundType: cancelForm.refundType,
      });
      onNotify(
        "success",
        res?.message || `Booking ${booking.bookingCode} cancelled.`
      );
      setCancelTargetId("");
      setCancelForm({ reason: "", refundType: "full" });
      if (selectedDetails?.booking?.id === booking.id) {
        await handleInspectBooking(booking.id);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to cancel booking.");
    } finally {
      setActing(false);
    }
  };

  const handleCompleteSubmit = async (e, booking) => {
    e.preventDefault();
    setActing(true);
    try {
      const res = await completeAdminBooking(token, booking.id, {
        extraChargesDeducted: Number(completeForm.extraChargesDeducted || 0),
        notes: completeForm.notes.trim(),
      });
      onNotify(
        "success",
        res?.message || `Booking ${booking.bookingCode} marked completed.`
      );
      setCompleteTargetId("");
      setCompleteForm({ extraChargesDeducted: 0, notes: "" });
      if (selectedDetails?.booking?.id === booking.id) {
        await handleInspectBooking(booking.id);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to complete booking.");
    } finally {
      setActing(false);
    }
  };

  const handleStartTrip = async (booking) => {
    setActing(true);
    try {
      const res = await startAdminBooking(token, booking.id);
      onNotify("success", res?.message || `Booking ${booking.bookingCode} marked ongoing.`);
      if (selectedDetails?.booking?.id === booking.id) {
        await handleInspectBooking(booking.id);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to mark booking ongoing.");
    } finally {
      setActing(false);
    }
  };

  const handleExportCsv = () => {
    if (bookings.length === 0) return;
    const headers = [
      "Booking Code",
      "Status",
      "Payment Status",
      "Customer",
      "Customer Email",
      "Vehicle",
      "Vendor",
      "City",
      "Mode",
      "Pickup Date",
      "Return Date",
      "Total Payable",
      "Refund Amount",
    ];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...bookings.map((b) =>
        [
          b.bookingCode,
          b.status,
          b.paymentStatus,
          b.customer?.fullName || "",
          b.customer?.email || "",
          `${b.vehicleSnapshot?.brand || ""} ${b.vehicleSnapshot?.name || ""}`.trim(),
          b.vehicleSnapshot?.vendorName || "",
          b.vehicleSnapshot?.city || "",
          b.rentalMode,
          b.pickupDate,
          b.returnDate,
          b.pricing?.totalPayable ?? 0,
          b.refundAmount ?? 0,
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `driveindia-admin-bookings-${filters.status}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      {/* Summary KPIs */}
      <section className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <p className="kpi-label">Total Bookings</p>
          <p className="kpi-value">{summary.total}</p>
          <p className="kpi-sub">
            Paid volume: ₹{Number(summary.totalPaidVolume || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Confirmed / Upcoming</p>
          <p className="kpi-value" style={{ color: "#1d4ed8" }}>{summary.confirmed}</p>
          <p className="kpi-sub">{summary.pendingPayment} awaiting payment</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Ongoing Trips</p>
          <p className="kpi-value" style={{ color: "#b45309" }}>{summary.ongoing}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Completed</p>
          <p className="kpi-value" style={{ color: "#047857" }}>{summary.completed}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Cancelled</p>
          <p className="kpi-value" style={{ color: "#b91c1c" }}>{summary.cancelled}</p>
        </div>
      </section>

      {/* Filter & Export Bar */}
      <section className="admin-card" style={{ padding: "14px 18px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ position: "relative", flex: "1 1 240px", maxWidth: "320px" }}>
            <Search
              size={14}
              color="#64748b"
              style={{ position: "absolute", left: "11px", top: "12px" }}
            />
            <input
              type="text"
              className="admin-input"
              style={{ paddingLeft: "32px" }}
              value={filters.search}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, search: e.target.value }))
              }
              placeholder="Search code, customer, car, plate, vendor..."
            />
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <select
              className="admin-input"
              style={{ width: "155px" }}
              value={filters.status}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, status: e.target.value }))
              }
            >
              <option value="all">All Statuses</option>
              <option value="pending_payment">Pending Payment</option>
              <option value="confirmed">Confirmed</option>
              <option value="ongoing">Ongoing</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>

            <select
              className="admin-input"
              style={{ width: "155px" }}
              value={filters.paymentStatus}
              onChange={(e) =>
                onChangeFilters((prev) => ({
                  ...prev,
                  paymentStatus: e.target.value,
                }))
              }
            >
              <option value="all">All Payments</option>
              <option value="paid">Paid</option>
              <option value="pending">Unpaid</option>
              <option value="refunded">Refunded</option>
              <option value="partial_refund">Partial Refund</option>
            </select>

            <select
              className="admin-input"
              style={{ width: "145px" }}
              value={filters.rentalMode}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, rentalMode: e.target.value }))
              }
            >
              <option value="all">All Modes</option>
              <option value="self_drive">Self Drive</option>
              <option value="with_driver">With Driver</option>
            </select>

            <select
              className="admin-input"
              style={{ width: "135px" }}
              value={filters.city}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, city: e.target.value }))
              }
            >
              <option value="all">All Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={bookings.length === 0}
              onClick={handleExportCsv}
              className="btn"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </section>

      {/* Selected Booking Inspection Panel */}
      {(detailsLoading || selectedDetails) && (
        <section
          className="admin-card"
          style={{ borderColor: "#93c5fd", background: "#f8fafc" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <CalendarCheck size={18} color="#2563eb" />
              <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 800 }}>
                {detailsLoading
                  ? "Loading booking dossier..."
                  : `Booking Dossier: ${selectedDetails.booking.bookingCode}`}
              </h2>
            </div>
            <button
              type="button"
              className="btn"
              onClick={() => setSelectedDetails(null)}
            >
              <X size={14} />
              <span>Close Dossier</span>
            </button>
          </div>

          {selectedDetails && (
            <div className="two-col">
              <div className="admin-card" style={{ padding: "14px" }}>
                <h3 style={{ margin: "0 0 8px", fontSize: "13px" }}>
                  Customer, Trip &amp; Coordination
                </h3>
                <div style={{ display: "grid", gap: "5px", fontSize: "12px" }}>
                  <div>
                    <strong>Customer:</strong>{" "}
                    {selectedDetails.customer?.fullName || "—"} (
                    {selectedDetails.customer?.email || "—"} ·{" "}
                    {selectedDetails.customer?.phone || "—"})
                  </div>
                  <div>
                    <strong>Customer KYC:</strong> {selectedDetails.customerKycStatus}
                  </div>
                  <div>
                    <strong>Schedule:</strong> {selectedDetails.booking.pickupDate}{" "}
                    {selectedDetails.booking.pickupTime} →{" "}
                    {selectedDetails.booking.returnDate}{" "}
                    {selectedDetails.booking.returnTime} (
                    {selectedDetails.booking.billableDays} days)
                  </div>
                  <div>
                    <strong>Pickup / Return:</strong>{" "}
                    {selectedDetails.booking.pickupLocation} →{" "}
                    {selectedDetails.booking.returnLocation}
                  </div>
                  {selectedDetails.booking.driverDetails?.name && (
                    <div>
                      <strong>Chauffeur:</strong>{" "}
                      {selectedDetails.booking.driverDetails.name} (
                      {selectedDetails.booking.driverDetails.phone})
                    </div>
                  )}
                  <div>
                    <strong>Pickup Stage:</strong>{" "}
                    {selectedDetails.booking.coordination?.pickupStage || "pending"}
                    {selectedDetails.booking.coordination?.odometerStartKm !== null &&
                      selectedDetails.booking.coordination?.odometerStartKm !== undefined &&
                      ` · Odo Start: ${selectedDetails.booking.coordination.odometerStartKm} km`}
                    {selectedDetails.booking.coordination?.odometerEndKm !== null &&
                      selectedDetails.booking.coordination?.odometerEndKm !== undefined &&
                      ` · Odo End: ${selectedDetails.booking.coordination.odometerEndKm} km`}
                  </div>
                </div>
              </div>

              <div className="admin-card" style={{ padding: "14px" }}>
                <h3 style={{ margin: "0 0 8px", fontSize: "13px" }}>
                  Pricing, Payment &amp; Settlement
                </h3>
                <div style={{ display: "grid", gap: "5px", fontSize: "12px" }}>
                  <div>
                    <strong>Rental Amount:</strong> ₹
                    {Number(selectedDetails.booking.pricing?.rentalAmount || 0).toLocaleString("en-IN")} ·{" "}
                    <strong>GST:</strong> ₹
                    {Number(selectedDetails.booking.pricing?.taxAmount || 0).toLocaleString("en-IN")} ·{" "}
                    <strong>Deposit:</strong> ₹
                    {Number(selectedDetails.booking.pricing?.securityDeposit || 0).toLocaleString("en-IN")}
                  </div>
                  <div>
                    <strong>Total Payable:</strong> ₹
                    {Number(selectedDetails.booking.pricing?.totalPayable || 0).toLocaleString("en-IN")} (
                    {selectedDetails.booking.paymentStatus})
                  </div>
                  {selectedDetails.payment && (
                    <div>
                      <strong>Gateway Payment:</strong> {selectedDetails.payment.gateway} ·{" "}
                      {selectedDetails.payment.status} (Order:{" "}
                      {selectedDetails.payment.gatewayOrderId})
                    </div>
                  )}
                  {selectedDetails.refund && (
                    <div>
                      <strong>Refund Issued:</strong> {selectedDetails.refund.refundCode} · ₹
                      {Number(selectedDetails.refund.amount || 0).toLocaleString("en-IN")} (
                      {selectedDetails.refund.status})
                    </div>
                  )}
                  {selectedDetails.booking.cancellationReason && (
                    <div className="alert alert-error" style={{ margin: "4px 0 0" }}>
                      Reason: {selectedDetails.booking.cancellationReason}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Bookings List */}
      {bookings.length === 0 ? (
        <div className="admin-card" style={{ textAlign: "center", color: "#64748b", fontSize: "13px" }}>
          No bookings match the selected filters.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "12px" }}>
          {bookings.map((b) => {
            const isCancelling = cancelTargetId === b.id;
            const isCompleting = completeTargetId === b.id;
            const canCancel = !["cancelled", "completed"].includes(b.status);
            const canComplete = ["confirmed", "ongoing"].includes(b.status);

            return (
              <article key={b.id} className="admin-card">
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                  <div>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "15px" }}>{b.bookingCode}</strong>
                      <span className={getStatusBadgeClass(b.status)}>
                        {String(b.status || "").replace(/_/g, " ")}
                      </span>
                      <span className={getStatusBadgeClass(b.paymentStatus)}>
                        Pay: {String(b.paymentStatus || "").replace(/_/g, " ")}
                      </span>
                      <span className="badge badge-neutral">
                        {b.rentalMode === "with_driver" ? "With Driver" : "Self Drive"}
                      </span>
                      {b.vendorDecision?.status && (
                        <span className={getStatusBadgeClass(b.vendorDecision.status === "accepted" ? "approved" : b.vendorDecision.status)}>
                          Vendor: {b.vendorDecision.status}
                        </span>
                      )}
                    </div>
                    <p style={{ margin: "5px 0 0", fontSize: "12px", color: "#334155" }}>
                      <strong>
                        {b.vehicleSnapshot?.brand} {b.vehicleSnapshot?.name}
                      </strong>{" "}
                      ({b.vehicleSnapshot?.registrationNumber || b.vehicleSnapshot?.city}) · Vendor:{" "}
                      <strong>{b.vehicleSnapshot?.vendorName}</strong>
                    </p>
                    <p style={{ margin: "3px 0 0", fontSize: "12px", color: "#64748b" }}>
                      Customer: <strong>{b.customer?.fullName || "—"}</strong> ({b.customer?.phone || b.customer?.email || "—"}) ·{" "}
                      {b.pickupDate} → {b.returnDate} ({b.billableDays}d) · Total:{" "}
                      <strong>₹{Number(b.pricing?.totalPayable || 0).toLocaleString("en-IN")}</strong>
                      {b.refundAmount > 0 ? ` · Refunded: ₹${Number(b.refundAmount).toLocaleString("en-IN")}` : ""}
                    </p>
                  </div>

                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => handleInspectBooking(b.id)}
                      className="btn"
                    >
                      <Eye size={14} />
                      <span>Inspect</span>
                    </button>
                    {b.status === "confirmed" && (
                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => handleStartTrip(b)}
                        className="btn btn-primary"
                      >
                        <PlayCircle size={14} />
                        <span>Start Trip</span>
                      </button>
                    )}
                    {canComplete && (
                      <button
                        type="button"
                        onClick={() => {
                          setCompleteTargetId(isCompleting ? "" : b.id);
                          setCancelTargetId("");
                        }}
                        className="btn btn-success"
                      >
                        <CheckCircle2 size={14} />
                        <span>Complete Trip</span>
                      </button>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelTargetId(isCancelling ? "" : b.id);
                          setCompleteTargetId("");
                        }}
                        className="btn btn-danger"
                      >
                        <XCircle size={14} />
                        <span>Force Cancel</span>
                      </button>
                    )}
                  </div>
                </div>

                {isCancelling && (
                  <form
                    onSubmit={(e) => handleCancelSubmit(e, b)}
                    style={{
                      marginTop: "12px",
                      paddingTop: "12px",
                      borderTop: "1px solid #fecaca",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "8px",
                      alignItems: "center",
                    }}
                  >
                    <select
                      className="admin-input"
                      style={{ width: "200px" }}
                      value={cancelForm.refundType}
                      onChange={(e) =>
                        setCancelForm((p) => ({ ...p, refundType: e.target.value }))
                      }
                    >
                      <option value="full">100% Full Refund</option>
                      <option value="policy">Cancellation Policy Refund</option>
                    </select>
                    <input
                      type="text"
                      required
                      minLength={5}
                      className="admin-input"
                      style={{ flex: "1 1 240px" }}
                      value={cancelForm.reason}
                      onChange={(e) =>
                        setCancelForm((p) => ({ ...p, reason: e.target.value }))
                      }
                      placeholder="Admin cancellation reason (min 5 chars)"
                    />
                    <button type="submit" disabled={acting} className="btn btn-danger">
                      {acting ? "Cancelling..." : "Confirm Cancel & Refund"}
                    </button>
                  </form>
                )}

                {isCompleting && (
                  <form
                    onSubmit={(e) => handleCompleteSubmit(e, b)}
                    style={{
                      marginTop: "12px",
                      paddingTop: "12px",
                      borderTop: "1px solid #a7f3d0",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "8px",
                      alignItems: "center",
                    }}
                  >
                    <input
                      type="number"
                      min={0}
                      max={b.pricing?.securityDeposit ?? undefined}
                      className="admin-input"
                      style={{ width: "190px" }}
                      value={completeForm.extraChargesDeducted}
                      onChange={(e) =>
                        setCompleteForm((p) => ({
                          ...p,
                          extraChargesDeducted: e.target.value,
                        }))
                      }
                      placeholder="Deposit deduction (INR)"
                    />
                    <input
                      type="text"
                      className="admin-input"
                      style={{ flex: "1 1 240px" }}
                      value={completeForm.notes}
                      onChange={(e) =>
                        setCompleteForm((p) => ({ ...p, notes: e.target.value }))
                      }
                      placeholder="Completion note (optional)"
                    />
                    <button type="submit" disabled={acting} className="btn btn-success">
                      {acting ? "Completing..." : "Mark Completed & Release Dates"}
                    </button>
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

export default AdminBookingsPanel;
