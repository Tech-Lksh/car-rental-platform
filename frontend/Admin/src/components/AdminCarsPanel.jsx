import { useState } from "react";
import {
  CarFront,
  CheckCircle2,
  Eye,
  FileCheck2,
  PauseCircle,
  PlayCircle,
  Search,
  X,
  XCircle,
} from "lucide-react";
import {
  fetchAdminVehicleDetails,
  reviewAdminVehicleDocs,
  toggleAdminVehicleStatus,
  verifyAdminVehicle,
} from "../services/adminService";

function getStatusBadgeClass(status) {
  if (status === "approved") return "badge badge-approved";
  if (status === "rejected" || status === "suspended") return "badge badge-rejected";
  if (status === "pending" || status === "under_review") return "badge badge-pending";
  return "badge badge-neutral";
}

function AdminCarsPanel({
  token,
  vehicles,
  filters,
  onChangeFilters,
  onReload,
  onNotify,
}) {
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [reasonById, setReasonById] = useState({});
  const [acting, setActing] = useState(false);

  const counts = {
    total: vehicles.length,
    pending: vehicles.filter((c) => c.approvalStatus === "pending").length,
    approved: vehicles.filter((c) => c.approvalStatus === "approved").length,
    rejected: vehicles.filter((c) => c.approvalStatus === "rejected").length,
    deactivated: vehicles.filter((c) => !c.isActive).length,
  };

  const handleInspectVehicle = async (vehicleId) => {
    setDetailsLoading(true);
    try {
      const res = await fetchAdminVehicleDetails(token, vehicleId);
      setSelectedDetails(res?.data || null);
    } catch (err) {
      onNotify("error", err.message || "Unable to load vehicle listing dossier.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleVerifyCar = async (car, approvalStatus) => {
    const reason = (reasonById[car.id] || "").trim();
    if (approvalStatus === "rejected" && reason.length < 5) {
      onNotify(
        "error",
        "Please enter at least 5 characters explaining why this listing is rejected."
      );
      return;
    }

    setActing(true);
    try {
      await verifyAdminVehicle(token, car.id, {
        approvalStatus,
        rejectionReason: approvalStatus === "approved" ? "" : reason,
      });
      onNotify(
        "success",
        approvalStatus === "approved"
          ? `${car.brand} ${car.name} approved and live for search!`
          : `${car.brand} ${car.name} listing rejected.`
      );
      setReasonById((p) => ({ ...p, [car.id]: "" }));
      if (selectedDetails?.vehicle?.id === car.id) {
        await handleInspectVehicle(car.id);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to moderate car listing.");
    } finally {
      setActing(false);
    }
  };

  const handleToggleActive = async (car, nextActive) => {
    const reason = (reasonById[car.id] || "").trim();
    if (!nextActive && reason.length < 5) {
      onNotify(
        "error",
        "Please enter at least 5 characters explaining why this listing is being deactivated."
      );
      return;
    }
    if (
      !nextActive &&
      !window.confirm(
        `Deactivate ${car.brand} ${car.name}? It will be hidden immediately from public search.`
      )
    ) {
      return;
    }

    setActing(true);
    try {
      const res = await toggleAdminVehicleStatus(token, car.id, {
        isActive: nextActive,
        reason: nextActive ? "" : reason,
      });
      onNotify(
        "success",
        res?.message ||
          `${car.brand} ${car.name} ${nextActive ? "activated" : "deactivated"}.`
      );
      setReasonById((p) => ({ ...p, [car.id]: "" }));
      if (selectedDetails?.vehicle?.id === car.id) {
        await handleInspectVehicle(car.id);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to change listing active state.");
    } finally {
      setActing(false);
    }
  };

  const handleVerifyCarDocs = async (car) => {
    setActing(true);
    try {
      await reviewAdminVehicleDocs(token, car.id, {
        rcStatus: "approved",
        insuranceStatus: "approved",
        permitStatus:
          car.documentsSummary?.permitStatus &&
          car.documentsSummary.permitStatus !== "not_applicable"
            ? "approved"
            : "not_applicable",
        overallStatus: "approved",
        rejectionReason: "",
      });
      onNotify(
        "success",
        `Verified RC & insurance documents for ${car.brand} ${car.name}.`
      );
      if (selectedDetails?.vehicle?.id === car.id) {
        await handleInspectVehicle(car.id);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to verify vehicle documents.");
    } finally {
      setActing(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      {/* Summary KPIs */}
      <section className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <p className="kpi-label">Filtered Listings</p>
          <p className="kpi-value">{counts.total}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Pending Review</p>
          <p className="kpi-value" style={{ color: "#b45309" }}>{counts.pending}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Approved Listings</p>
          <p className="kpi-value" style={{ color: "#047857" }}>{counts.approved}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Rejected</p>
          <p className="kpi-value" style={{ color: "#b91c1c" }}>{counts.rejected}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Deactivated</p>
          <p className="kpi-value" style={{ color: "#475569" }}>{counts.deactivated}</p>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="admin-card" style={{ padding: "14px 18px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ position: "relative", flex: "1 1 260px", maxWidth: "380px" }}>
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
              placeholder="Search car brand, model, plate, vendor, city..."
            />
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <select
              className="admin-input"
              style={{ width: "175px" }}
              value={filters.approvalStatus}
              onChange={(e) =>
                onChangeFilters((prev) => ({
                  ...prev,
                  approvalStatus: e.target.value,
                }))
              }
            >
              <option value="">All Approval States</option>
              <option value="pending">Pending Moderation</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>

            <select
              className="admin-input"
              style={{ width: "165px" }}
              value={filters.isActive}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, isActive: e.target.value }))
              }
            >
              <option value="">Active &amp; Deactivated</option>
              <option value="true">Active Only</option>
              <option value="false">Deactivated Only</option>
            </select>
          </div>
        </div>
      </section>

      {/* Selected Listing Dossier */}
      {(detailsLoading || selectedDetails) && (
        <section
          className="admin-card"
          style={{ borderColor: "#93c5fd", background: "#f8fafc" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <CarFront size={18} color="#2563eb" />
              <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 800 }}>
                {detailsLoading
                  ? "Loading listing details..."
                  : `Listing Inspection: ${selectedDetails.vehicle.brand} ${selectedDetails.vehicle.name} (${selectedDetails.vehicle.year})`}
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
            <div style={{ display: "grid", gap: "14px" }}>
              <div className="two-col">
                <div className="admin-card" style={{ padding: "14px" }}>
                  <h3 style={{ margin: "0 0 8px", fontSize: "13px" }}>
                    Specifications &amp; Rates
                  </h3>
                  <div style={{ display: "grid", gap: "5px", fontSize: "12px" }}>
                    <div>
                      <strong>Category / Fuel:</strong> {selectedDetails.vehicle.category} ·{" "}
                      {selectedDetails.vehicle.fuel} · {selectedDetails.vehicle.transmission} ·{" "}
                      {selectedDetails.vehicle.seats} seats
                    </div>
                    <div>
                      <strong>City / Plate:</strong> {selectedDetails.vehicle.city} ·{" "}
                      {selectedDetails.vehicle.registrationNumber || "Not set"}
                    </div>
                    <div>
                      <strong>Pricing:</strong> ₹{Number(selectedDetails.vehicle.dailyPrice || 0).toLocaleString("en-IN")}/day · Security Deposit: ₹{Number(selectedDetails.vehicle.securityDeposit || 0).toLocaleString("en-IN")}
                    </div>
                    <div>
                      <strong>Modes:</strong>{" "}
                      {(selectedDetails.vehicle.rentalModes || []).join(", ")}
                    </div>
                    <div>
                      <strong>Vendor:</strong> {selectedDetails.vendor?.businessName || selectedDetails.vehicle.vendorName} (
                      {selectedDetails.vendor?.approvalStatus || "—"}) · Active bookings:{" "}
                      {selectedDetails.stats?.activeBookingsCount || 0}
                    </div>
                  </div>
                </div>

                <div className="admin-card" style={{ padding: "14px" }}>
                  <h3 style={{ margin: "0 0 8px", fontSize: "13px" }}>
                    RC, Insurance &amp; Permit Documents
                  </h3>
                  {selectedDetails.documents ? (
                    <div style={{ display: "grid", gap: "5px", fontSize: "12px" }}>
                      <div>
                        <strong>Overall Docs Status:</strong>{" "}
                        <span className={getStatusBadgeClass(selectedDetails.documents.overallStatus)}>
                          {selectedDetails.documents.overallStatus}
                        </span>
                      </div>
                      <div>
                        <strong>RC No:</strong> {selectedDetails.documents.rcNumber} (Exp:{" "}
                        {selectedDetails.documents.rcExpiryDate || "N/A"})
                      </div>
                      <div>
                        <strong>Insurance:</strong> {selectedDetails.documents.insuranceProvider} ·{" "}
                        {selectedDetails.documents.insurancePolicyNumber} (Exp:{" "}
                        {selectedDetails.documents.insuranceExpiryDate})
                      </div>
                      {selectedDetails.documents.permitType && (
                        <div>
                          <strong>Permit:</strong> {selectedDetails.documents.permitType} ·{" "}
                          {selectedDetails.documents.permitNumber}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p style={{ margin: 0, fontSize: "12px", color: "#64748b" }}>
                      Vendor has not uploaded RC/Insurance compliance documents for this vehicle yet.
                    </p>
                  )}
                </div>
              </div>

              {selectedDetails.documents && (
                <div className="doc-grid" style={{ marginTop: 0 }}>
                  {selectedDetails.documents.rcFrontImage && (
                    <div className="doc-preview">
                      <div style={{ fontSize: "11px", fontWeight: 700 }}>RC Front</div>
                      <img src={selectedDetails.documents.rcFrontImage} alt="RC Front" />
                    </div>
                  )}
                  {selectedDetails.documents.insuranceDocImage && (
                    <div className="doc-preview">
                      <div style={{ fontSize: "11px", fontWeight: 700 }}>Insurance Policy</div>
                      <img src={selectedDetails.documents.insuranceDocImage} alt="Insurance" />
                    </div>
                  )}
                  {selectedDetails.documents.permitDocImage && (
                    <div className="doc-preview">
                      <div style={{ fontSize: "11px", fontWeight: 700 }}>Commercial Permit</div>
                      <img src={selectedDetails.documents.permitDocImage} alt="Permit" />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Vehicles List */}
      {vehicles.length === 0 ? (
        <div className="admin-card" style={{ textAlign: "center", color: "#64748b", fontSize: "13px" }}>
          No vehicle listings match these filters.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "14px" }}>
          {vehicles.map((car) => (
            <article key={car.id} className="admin-card">
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                <div>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                    <strong style={{ fontSize: "16px" }}>
                      {car.brand} {car.name} ({car.year})
                    </strong>
                    <span className={getStatusBadgeClass(car.approvalStatus)}>
                      Listing: {car.approvalStatus}
                    </span>
                    <span className={car.isActive ? "badge badge-approved" : "badge badge-rejected"}>
                      {car.isActive ? "Active" : "Deactivated"}
                    </span>
                    <span className={getStatusBadgeClass(car.vendorInfo?.approvalStatus || "approved")}>
                      Vendor: {car.vendorInfo?.approvalStatus || "approved"}
                    </span>
                    <span className={getStatusBadgeClass(car.documentsSummary?.overallStatus || car.documentsStatus || "not_submitted")}>
                      Docs: {String(car.documentsSummary?.overallStatus || car.documentsStatus || "not_submitted").replace(/_/g, " ")}
                    </span>
                  </div>
                  <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#475569" }}>
                    Vendor: <strong>{car.vendorName}</strong> · {car.category} · {car.city} ·{" "}
                    {car.fuel} / {car.transmission} · {car.registrationNumber || "No plate"} · ₹
                    {Number(car.dailyPrice || 0).toLocaleString("en-IN")}/day
                  </p>
                  {car.rejectionReason && (
                    <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#b91c1c" }}>
                      Rejection Note: {car.rejectionReason}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleInspectVehicle(car.id)}
                  className="btn"
                  style={{ height: "34px" }}
                >
                  <Eye size={14} />
                  <span>Inspect / Docs</span>
                </button>
              </div>

              {Array.isArray(car.images) && car.images.length > 0 && (
                <div style={{ display: "flex", gap: "8px", overflowX: "auto", marginTop: "10px" }}>
                  {car.images.slice(0, 4).map((src, idx) => (
                    <img
                      key={`${car.id}-img-${idx}`}
                      src={src}
                      alt={`${car.brand} ${car.name}`}
                      style={{
                        width: "110px",
                        height: "72px",
                        objectFit: "cover",
                        borderRadius: "8px",
                        border: "1px solid #e2e8f0",
                      }}
                    />
                  ))}
                </div>
              )}

              <div style={{ marginTop: "14px", display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", justifyContent: "space-between", borderTop: "1px solid #f1f5f9", paddingTop: "12px" }}>
                <input
                  type="text"
                  className="admin-input"
                  style={{ maxWidth: "360px" }}
                  value={reasonById[car.id] || ""}
                  onChange={(e) => setReasonById((p) => ({ ...p, [car.id]: e.target.value }))}
                  placeholder="Reason if rejecting or deactivating listing (min 5 chars)"
                />

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {car.documentsSummary && car.documentsSummary.overallStatus !== "approved" && (
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => handleVerifyCarDocs(car)}
                      className="btn btn-primary"
                    >
                      <FileCheck2 size={14} />
                      <span>Approve Docs</span>
                    </button>
                  )}

                  {car.approvalStatus !== "approved" && (
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => handleVerifyCar(car, "approved")}
                      className="btn btn-success"
                    >
                      <CheckCircle2 size={14} />
                      <span>Approve Listing</span>
                    </button>
                  )}

                  {car.approvalStatus !== "rejected" && (
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => handleVerifyCar(car, "rejected")}
                      className="btn btn-danger"
                    >
                      <XCircle size={14} />
                      <span>Reject Listing</span>
                    </button>
                  )}

                  {car.isActive ? (
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => handleToggleActive(car, false)}
                      className="btn"
                      style={{ borderColor: "#fda4af", color: "#be123c" }}
                    >
                      <PauseCircle size={14} />
                      <span>Deactivate</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => handleToggleActive(car, true)}
                      className="btn"
                      style={{ borderColor: "#86efac", color: "#15803d" }}
                    >
                      <PlayCircle size={14} />
                      <span>Reactivate</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdminCarsPanel;
