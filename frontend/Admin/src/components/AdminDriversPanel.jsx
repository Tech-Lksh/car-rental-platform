import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  PauseCircle,
  PlayCircle,
  Search,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import {
  fetchAdminDriverDetails,
  toggleAdminDriverStatus,
  verifyAdminDriver,
} from "../services/adminService";

function getDriverVerifyBadge(status) {
  if (status === "approved") return "badge badge-approved";
  if (status === "rejected") return "badge badge-rejected";
  if (status === "pending") return "badge badge-pending";
  return "badge badge-neutral";
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function AdminDriversPanel({
  token,
  driversData,
  filters,
  onChangeFilters,
  onReload,
  onNotify,
}) {
  const drivers = driversData?.drivers || [];
  const summary = driversData?.summary || {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    active: 0,
    inactive: 0,
    available: 0,
    expiredLicenseCount: 0,
  };

  const [selectedDetails, setSelectedDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [rejectTargetId, setRejectTargetId] = useState("");
  const [rejectReason, setRejectReason] = useState("");

  const [acting, setActing] = useState(false);

  const handleInspectDriver = async (driverId) => {
    setDetailsLoading(true);
    try {
      const res = await fetchAdminDriverDetails(token, driverId);
      setSelectedDetails(res?.data || null);
    } catch (err) {
      onNotify("error", err.message || "Unable to load driver dossier.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleApproveDriver = async (driver) => {
    setActing(true);
    try {
      const res = await verifyAdminDriver(token, driver.id, {
        status: "approved",
        rejectionReason: "",
      });
      onNotify("success", res?.message || `Driver ${driver.fullName} approved.`);
      if (selectedDetails?.driver?.id === driver.id) {
        await handleInspectDriver(driver.id);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to approve driver.");
    } finally {
      setActing(false);
    }
  };

  const handleRejectSubmit = async (e, driver) => {
    e.preventDefault();
    if (rejectReason.trim().length < 5) {
      onNotify("error", "Please enter a rejection reason (min 5 characters).");
      return;
    }
    setActing(true);
    try {
      const res = await verifyAdminDriver(token, driver.id, {
        status: "rejected",
        rejectionReason: rejectReason.trim(),
      });
      onNotify("success", res?.message || `Driver ${driver.fullName} rejected.`);
      setRejectTargetId("");
      setRejectReason("");
      if (selectedDetails?.driver?.id === driver.id) {
        await handleInspectDriver(driver.id);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to reject driver.");
    } finally {
      setActing(false);
    }
  };

  const handleToggleActive = async (driver) => {
    setActing(true);
    try {
      const nextActive = !driver.isActive;
      const res = await toggleAdminDriverStatus(token, driver.id, {
        isActive: nextActive,
        reason: nextActive ? "" : "Suspended by Admin review",
      });
      onNotify(
        "success",
        res?.message || `Driver ${driver.fullName} updated.`
      );
      if (selectedDetails?.driver?.id === driver.id) {
        await handleInspectDriver(driver.id);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to update driver status.");
    } finally {
      setActing(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Driver Name",
      "Phone",
      "Verification Status",
      "Account Active",
      "Available",
      "DL Number",
      "DL Expiry",
      "DL Valid",
      "Issuing State",
      "Experience Years",
      "Languages",
      "Vendor Business",
      "Vendor City",
      "Total Assigned Trips",
      "Completed Trips",
    ];
    const rows = drivers.map((d) => [
      d.fullName,
      d.phone,
      d.verificationStatus,
      d.isActive ? "Active" : "Suspended",
      d.isAvailable ? "Yes" : "No",
      d.licenseNumber,
      d.licenseExpiryDate,
      d.licenseValid ? "Valid" : "Expired",
      d.issuingState,
      d.experienceYears,
      (d.languages || []).join(" | "),
      d.vendorProfile?.businessName || d.vendorName || "",
      d.vendorProfile?.city || "",
      d.tripStats?.totalTrips ?? 0,
      d.tripStats?.completedTrips ?? 0,
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `driveindia-drivers-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      {/* Summary KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Registered Drivers</div>
          <div className="kpi-value">{summary.total || 0}</div>
          <div className="kpi-sub">
            {summary.active || 0} active · {summary.inactive || 0} suspended
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pending Verification</div>
          <div className="kpi-value" style={{ color: "#d97706" }}>
            {summary.pending || 0}
          </div>
          <div className="kpi-sub">DL &amp; ID proof review queue</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Approved &amp; Available</div>
          <div className="kpi-value" style={{ color: "#059669" }}>
            {summary.approved || 0}
          </div>
          <div className="kpi-sub">{summary.available || 0} currently ready for dispatch</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Expired DL / Rejected</div>
          <div className="kpi-value" style={{ color: "#dc2626" }}>
            {(summary.expiredLicenseCount || 0) + (summary.rejected || 0)}
          </div>
          <div className="kpi-sub">
            {summary.expiredLicenseCount || 0} expired DL · {summary.rejected || 0} rejected
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="admin-card" style={{ padding: "14px 16px" }}>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", flex: 1 }}>
            <select
              className="admin-input"
              style={{ width: "165px" }}
              value={filters.verificationStatus}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, verificationStatus: e.target.value }))
              }
            >
              <option value="all">Verification: All</option>
              <option value="pending">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>

            <select
              className="admin-input"
              style={{ width: "150px" }}
              value={filters.activeState}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, activeState: e.target.value }))
              }
            >
              <option value="all">State: All</option>
              <option value="active">Active</option>
              <option value="inactive">Suspended</option>
            </select>

            <select
              className="admin-input"
              style={{ width: "155px" }}
              value={filters.licenseState}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, licenseState: e.target.value }))
              }
            >
              <option value="all">Licence: All</option>
              <option value="valid">Valid DL</option>
              <option value="expired">Expired DL</option>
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
                placeholder="Search driver name, DL number, phone, vendor..."
                value={filters.search}
                onChange={(e) =>
                  onChangeFilters((prev) => ({ ...prev, search: e.target.value }))
                }
              />
            </div>

            <button
              type="button"
              className="btn"
              onClick={() =>
                onChangeFilters({
                  verificationStatus: "all",
                  activeState: "all",
                  licenseState: "all",
                  search: "",
                })
              }
            >
              Reset
            </button>
          </div>

          <button type="button" className="btn" onClick={handleExportCsv} disabled={drivers.length === 0}>
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Inspect Dossier Drawer */}
      {(detailsLoading || selectedDetails) && (
        <div className="admin-card" style={{ borderColor: "#bfdbfe", background: "#f8fafc" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <UserCheck size={17} color="#2563eb" />
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
                {detailsLoading
                  ? "Loading driver verification dossier..."
                  : `Driver Dossier · ${selectedDetails.driver.fullName}`}
              </h3>
            </div>
            <button type="button" className="btn" onClick={() => setSelectedDetails(null)}>
              <X size={14} />
              <span>Close</span>
            </button>
          </div>

          {!detailsLoading && selectedDetails && (
            <div style={{ display: "grid", gap: "14px" }}>
              <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", fontSize: "12px" }}>
                <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                  <div style={{ fontWeight: 800, marginBottom: "6px" }}>Driver &amp; Licence Details</div>
                  <div><strong>Name:</strong> {selectedDetails.driver.fullName}</div>
                  <div><strong>Phone:</strong> {selectedDetails.driver.phone}</div>
                  <div><strong>DL Number:</strong> {selectedDetails.driver.licenseNumber}</div>
                  <div>
                    <strong>DL Expiry:</strong> {selectedDetails.driver.licenseExpiryDate} (
                    {selectedDetails.driver.licenseValid ? "Valid" : "EXPIRED"})
                  </div>
                  <div><strong>Issuing State:</strong> {selectedDetails.driver.issuingState}</div>
                  <div><strong>Address:</strong> {selectedDetails.driver.address || "Not provided"}</div>
                </div>

                <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                  <div style={{ fontWeight: 800, marginBottom: "6px" }}>Vendor Partner &amp; Experience</div>
                  <div><strong>Vendor:</strong> {selectedDetails.vendorProfile?.businessName || selectedDetails.driver.vendorName || "N/A"}</div>
                  <div><strong>City:</strong> {selectedDetails.vendorProfile?.city || "-"}</div>
                  <div><strong>Contact:</strong> {selectedDetails.vendorUser?.fullName || "-"} ({selectedDetails.vendorUser?.email || "-"})</div>
                  <div><strong>Experience:</strong> {selectedDetails.driver.experienceYears} years</div>
                  <div><strong>Languages:</strong> {(selectedDetails.driver.languages || []).join(", ") || "None listed"}</div>
                  <div><strong>Verified At:</strong> {selectedDetails.driver.verifiedAt ? new Date(selectedDetails.driver.verifiedAt).toLocaleString("en-IN") : "Not yet verified"}</div>
                </div>

                <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                  <div style={{ fontWeight: 800, marginBottom: "6px" }}>Recent Assigned Trips ({selectedDetails.assignedBookings?.length || 0})</div>
                  {(selectedDetails.assignedBookings || []).length === 0 ? (
                    <div style={{ color: "#64748b" }}>No With-Driver trips assigned yet.</div>
                  ) : (
                    <div style={{ display: "grid", gap: "5px" }}>
                      {selectedDetails.assignedBookings.slice(0, 5).map((b) => (
                        <div key={b.id} style={{ display: "flex", justifyContent: "space-between", gap: "6px" }}>
                          <span>
                            <strong>{b.bookingCode}</strong> · {b.vehicleTitle}
                          </span>
                          <span className="badge badge-neutral">{b.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="doc-grid">
                {selectedDetails.driver.photo && (
                  <div className="doc-preview">
                    <div style={{ fontSize: "11px", fontWeight: 700 }}>Driver Photo</div>
                    <img src={selectedDetails.driver.photo} alt="Driver Photo" />
                  </div>
                )}
                {selectedDetails.driver.licenseFrontImage && (
                  <div className="doc-preview">
                    <div style={{ fontSize: "11px", fontWeight: 700 }}>Driving Licence Front</div>
                    <img src={selectedDetails.driver.licenseFrontImage} alt="DL Front" />
                  </div>
                )}
                {selectedDetails.driver.licenseBackImage && (
                  <div className="doc-preview">
                    <div style={{ fontSize: "11px", fontWeight: 700 }}>Driving Licence Back</div>
                    <img src={selectedDetails.driver.licenseBackImage} alt="DL Back" />
                  </div>
                )}
                {selectedDetails.driver.aadhaarOrIdImage && (
                  <div className="doc-preview">
                    <div style={{ fontSize: "11px", fontWeight: 700 }}>Aadhaar / ID Proof</div>
                    <img src={selectedDetails.driver.aadhaarOrIdImage} alt="Driver ID Proof" />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Driver List */}
      {drivers.length === 0 ? (
        <div className="admin-card" style={{ textAlign: "center", color: "#64748b", fontSize: "13px" }}>
          No driver records match these filters.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "12px" }}>
          {drivers.map((item) => (
            <article key={item.id} className="admin-card">
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ display: "flex", gap: "12px", flex: "1 1 420px" }}>
                  {item.photo ? (
                    <img
                      src={item.photo}
                      alt={item.fullName}
                      style={{
                        width: "56px",
                        height: "56px",
                        borderRadius: "12px",
                        objectFit: "cover",
                        border: "1px solid #e2e8f0",
                        flexShrink: 0,
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: "56px",
                        height: "56px",
                        borderRadius: "12px",
                        background: "#f1f5f9",
                        border: "1px solid #e2e8f0",
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                      }}
                    >
                      <UserCheck size={22} color="#64748b" />
                    </div>
                  )}

                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "15px" }}>{item.fullName}</strong>
                      <span className={getDriverVerifyBadge(item.verificationStatus)}>
                        {item.verificationStatus}
                      </span>
                      <span className={item.isActive ? "badge badge-approved" : "badge badge-rejected"}>
                        {item.isActive ? "Active" : "Suspended"}
                      </span>
                      <span className={item.licenseValid ? "badge badge-neutral" : "badge badge-rejected"}>
                        {!item.licenseValid && <AlertTriangle size={11} style={{ marginRight: "4px" }} />}
                        {item.licenseValid ? `DL Valid till ${item.licenseExpiryDate}` : `DL Expired (${item.licenseExpiryDate})`}
                      </span>
                    </div>

                    <p style={{ margin: "5px 0 0", fontSize: "12px", color: "#334155" }}>
                      DL: <strong>{item.licenseNumber}</strong> ({item.issuingState}) · Phone: {item.phone} ·{" "}
                      {item.experienceYears} yrs exp.
                      {(item.languages || []).length > 0 ? ` · Languages: ${item.languages.join(", ")}` : ""}
                    </p>

                    <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#64748b" }}>
                      Vendor: <strong>{item.vendorProfile?.businessName || item.vendorName || "Vendor"}</strong>
                      {item.vendorProfile?.city ? ` (${item.vendorProfile.city})` : ""} · Trips:{" "}
                      {item.tripStats?.totalTrips ?? 0} total ({item.tripStats?.activeTrips ?? 0} active,{" "}
                      {item.tripStats?.completedTrips ?? 0} completed)
                    </p>

                    {item.rejectionReason && (
                      <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#b91c1c" }}>
                        Rejection Reason: {item.rejectionReason}
                      </p>
                    )}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "flex-start" }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleInspectDriver(item.id)}
                  >
                    <Eye size={14} />
                    <span>Inspect Docs</span>
                  </button>

                  {item.verificationStatus !== "approved" && (
                    <button
                      type="button"
                      className="btn btn-success"
                      disabled={acting || !item.licenseValid}
                      onClick={() => handleApproveDriver(item)}
                      title={!item.licenseValid ? "Cannot approve driver with expired DL" : ""}
                    >
                      <CheckCircle2 size={14} />
                      <span>Verify &amp; Approve</span>
                    </button>
                  )}

                  {item.verificationStatus !== "rejected" && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={acting}
                      onClick={() => {
                        setRejectTargetId(item.id);
                        setRejectReason("");
                      }}
                    >
                      <XCircle size={14} />
                      <span>Reject</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className={`btn ${item.isActive ? "" : "btn-primary"}`}
                    disabled={acting}
                    onClick={() => handleToggleActive(item)}
                  >
                    {item.isActive ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                    <span>{item.isActive ? "Suspend" : "Reactivate"}</span>
                  </button>
                </div>
              </div>

              {/* Inline Reject Form */}
              {rejectTargetId === item.id && (
                <form
                  onSubmit={(e) => handleRejectSubmit(e, item)}
                  style={{
                    marginTop: "12px",
                    paddingTop: "12px",
                    borderTop: "1px dashed #cbd5e1",
                    display: "flex",
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <input
                    type="text"
                    required
                    minLength={5}
                    className="admin-input"
                    style={{ flex: "1 1 280px" }}
                    placeholder="Rejection reason (e.g. Unclear licence photo or ID mismatch, min 5 chars)..."
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                  />
                  <button type="submit" disabled={acting} className="btn btn-danger">
                    {acting ? "Rejecting..." : "Confirm Rejection"}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setRejectTargetId("");
                      setRejectReason("");
                    }}
                  >
                    Cancel
                  </button>
                </form>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdminDriversPanel;
