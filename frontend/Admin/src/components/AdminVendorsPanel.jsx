import { useState } from "react";
import {
  Ban,
  Building2,
  CheckCircle2,
  Eye,
  FileCheck2,
  Landmark,
  Search,
  Unlock,
  X,
  XCircle,
} from "lucide-react";
import {
  fetchAdminVendorDetails,
  reviewAdminVendorKyc,
  verifyAdminVendor,
} from "../services/adminService";

function getStatusBadgeClass(status) {
  if (status === "approved") return "badge badge-approved";
  if (status === "rejected" || status === "suspended") return "badge badge-rejected";
  if (status === "pending" || status === "under_review") return "badge badge-pending";
  return "badge badge-neutral";
}

function AdminVendorsPanel({
  token,
  vendors,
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
    total: vendors.length,
    pending: vendors.filter((v) => v.approvalStatus === "pending").length,
    approved: vendors.filter((v) => v.approvalStatus === "approved").length,
    rejected: vendors.filter((v) => v.approvalStatus === "rejected").length,
    suspended: vendors.filter((v) => v.approvalStatus === "suspended").length,
  };

  const handleInspectVendor = async (vendorId) => {
    setDetailsLoading(true);
    try {
      const res = await fetchAdminVendorDetails(token, vendorId);
      setSelectedDetails(res?.data || null);
    } catch (err) {
      onNotify("error", err.message || "Unable to load vendor dossier.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleVerifyDocsFromDrawer = async (details, approveVendorAlso = false) => {
    const v = details.vendor;
    const kyc = details.kyc;
    if (!kyc) {
      onNotify(
        "error",
        "Vendor has not submitted formal KYC documents on /kyc yet."
      );
      return;
    }
    setActing(true);
    try {
      const businessDocStatus =
        v.registrationType === "company" || kyc.businessDocImage
          ? "approved"
          : "not_applicable";
      await reviewAdminVendorKyc(token, v.id, {
        identityStatus: "approved",
        businessDocStatus,
        overallStatus: "approved",
        rejectionReason: "",
        approveVendor: approveVendorAlso,
      });
      onNotify(
        "success",
        approveVendorAlso
          ? `Verified documents & approved ${v.businessName}!`
          : `Verified KYC & business documents for ${v.businessName}.`
      );
      await handleInspectVendor(v.id);
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to verify vendor documents.");
    } finally {
      setActing(false);
    }
  };

  const handleStatusChange = async (vendorItem, approvalStatus) => {
    const reason = (reasonById[vendorItem.id] || "").trim();
    if (approvalStatus !== "approved" && reason.length < 5) {
      onNotify(
        "error",
        `Please enter at least 5 characters explaining why ${vendorItem.businessName} is ${approvalStatus}.`
      );
      return;
    }
    if (
      approvalStatus === "suspended" &&
      !window.confirm(
        `Suspend ${vendorItem.businessName}? Their cars will immediately be hidden from public search and new listings will be blocked.`
      )
    ) {
      return;
    }

    setActing(true);
    try {
      const res = await verifyAdminVendor(token, vendorItem.id, {
        approvalStatus,
        rejectionReason: approvalStatus === "approved" ? "" : reason,
      });
      onNotify(
        "success",
        res?.message || `${vendorItem.businessName} marked ${approvalStatus}.`
      );
      setReasonById((p) => ({ ...p, [vendorItem.id]: "" }));
      if (selectedDetails?.vendor?.id === vendorItem.id) {
        await handleInspectVendor(vendorItem.id);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to update vendor status.");
    } finally {
      setActing(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      {/* Vendor Summary Strip */}
      <section className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <p className="kpi-label">Filtered Vendors</p>
          <p className="kpi-value">{counts.total}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Pending Approval</p>
          <p className="kpi-value" style={{ color: "#b45309" }}>{counts.pending}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Approved Partners</p>
          <p className="kpi-value" style={{ color: "#047857" }}>{counts.approved}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Rejected</p>
          <p className="kpi-value" style={{ color: "#b91c1c" }}>{counts.rejected}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Suspended</p>
          <p className="kpi-value" style={{ color: "#991b1b" }}>{counts.suspended}</p>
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
              placeholder="Search business, owner, city, PAN, email..."
            />
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <select
              className="admin-input"
              style={{ width: "170px" }}
              value={filters.approvalStatus}
              onChange={(e) =>
                onChangeFilters((prev) => ({
                  ...prev,
                  approvalStatus: e.target.value,
                }))
              }
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending Approval</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="suspended">Suspended</option>
            </select>

            <select
              className="admin-input"
              style={{ width: "170px" }}
              value={filters.registrationType}
              onChange={(e) =>
                onChangeFilters((prev) => ({
                  ...prev,
                  registrationType: e.target.value,
                }))
              }
            >
              <option value="">All Vendor Types</option>
              <option value="individual">Individual Owner</option>
              <option value="company">Company / Fleet</option>
            </select>
          </div>
        </div>
      </section>

      {/* Full Vendor Inspection & Verification Drawer */}
      {(detailsLoading || selectedDetails) && (
        <section
          className="admin-card"
          style={{ borderColor: "#93c5fd", background: "#f8fafc" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Building2 size={18} color="#2563eb" />
              <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 800 }}>
                {detailsLoading
                  ? "Loading vendor verification dossier..."
                  : `Vendor Dossier: ${selectedDetails.vendor.businessName}`}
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
                    Business &amp; Compliance Identifiers
                  </h3>
                  <div style={{ display: "grid", gap: "5px", fontSize: "12px" }}>
                    <div>
                      <strong>Legal Name:</strong> {selectedDetails.vendor.legalName} ({selectedDetails.vendor.registrationType})
                    </div>
                    <div>
                      <strong>Contact:</strong> {selectedDetails.vendor.contactPersonName} · {selectedDetails.vendor.businessEmail} · {selectedDetails.vendor.businessPhone}
                    </div>
                    <div>
                      <strong>Address:</strong> {selectedDetails.vendor.address}, {selectedDetails.vendor.city}, {selectedDetails.vendor.state} - {selectedDetails.vendor.pincode}
                    </div>
                    <div>
                      <strong>PAN:</strong> {selectedDetails.vendor.panNumber}
                      {selectedDetails.vendor.gstNumber
                        ? ` · GSTIN: ${selectedDetails.vendor.gstNumber}`
                        : ""}
                    </div>
                    {selectedDetails.vendor.companyRegistrationNumber && (
                      <div>
                        <strong>Company Reg No.:</strong> {selectedDetails.vendor.companyRegistrationNumber} ({selectedDetails.vendor.companyType})
                      </div>
                    )}
                    <div style={{ marginTop: "4px", display: "flex", alignItems: "center", gap: "6px" }}>
                      <Landmark size={13} color="#2563eb" />
                      <span>
                        <strong>Bank:</strong>{" "}
                        {selectedDetails.vendor.bankName
                          ? `${selectedDetails.vendor.bankName} (${selectedDetails.vendor.bankAccountNumberMasked} · ${selectedDetails.vendor.bankIfscCode})`
                          : "Not added"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="admin-card" style={{ padding: "14px" }}>
                  <h3 style={{ margin: "0 0 8px", fontSize: "13px" }}>
                    Verification &amp; Fleet Metrics
                  </h3>
                  <div style={{ display: "grid", gap: "6px", fontSize: "12px" }}>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <span className={getStatusBadgeClass(selectedDetails.vendor.approvalStatus)}>
                        Vendor: {selectedDetails.vendor.approvalStatus}
                      </span>
                      <span className={getStatusBadgeClass(selectedDetails.kyc?.overallStatus || "not_submitted")}>
                        KYC Docs: {String(selectedDetails.kyc?.overallStatus || "not_submitted").replace(/_/g, " ")}
                      </span>
                    </div>
                    <div>
                      <strong>Operations:</strong> {selectedDetails.stats?.branchesCount || 0} branches ·{" "}
                      {selectedDetails.stats?.vehiclesCount || 0} cars ·{" "}
                      {selectedDetails.stats?.driversCount || 0} drivers ·{" "}
                      {selectedDetails.stats?.bookingsCount || 0} bookings
                    </div>
                    {selectedDetails.vendor.rejectionReason && (
                      <div className="alert alert-error" style={{ margin: "4px 0 0" }}>
                        Status Note: {selectedDetails.vendor.rejectionReason}
                      </div>
                    )}
                    {selectedDetails.kyc &&
                      selectedDetails.kyc.overallStatus !== "approved" && (
                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "6px" }}>
                          <button
                            type="button"
                            disabled={acting}
                            onClick={() => handleVerifyDocsFromDrawer(selectedDetails, false)}
                            className="btn btn-primary"
                          >
                            <FileCheck2 size={13} />
                            <span>Verify KYC Docs</span>
                          </button>
                          <button
                            type="button"
                            disabled={acting}
                            onClick={() => handleVerifyDocsFromDrawer(selectedDetails, true)}
                            className="btn btn-success"
                          >
                            <CheckCircle2 size={13} />
                            <span>Verify Docs &amp; Approve Vendor</span>
                          </button>
                        </div>
                      )}
                  </div>
                </div>
              </div>

              {/* Uploaded Verification Documents Preview */}
              <div className="doc-grid" style={{ marginTop: 0 }}>
                {(selectedDetails.kyc?.panCardImage || selectedDetails.vendor.panCardImage) && (
                  <div className="doc-preview">
                    <div style={{ fontSize: "11px", fontWeight: 700 }}>PAN Card</div>
                    <img
                      src={selectedDetails.kyc?.panCardImage || selectedDetails.vendor.panCardImage}
                      alt="PAN Card"
                    />
                  </div>
                )}
                {(selectedDetails.kyc?.identityFrontImage ||
                  selectedDetails.vendor.identityOrBusinessDocImage) && (
                  <div className="doc-preview">
                    <div style={{ fontSize: "11px", fontWeight: 700 }}>
                      {selectedDetails.kyc?.identityFrontImage ? "KYC Identity Doc" : "Registration Proof"}
                    </div>
                    <img
                      src={
                        selectedDetails.kyc?.identityFrontImage ||
                        selectedDetails.vendor.identityOrBusinessDocImage
                      }
                      alt="Identity Document"
                    />
                  </div>
                )}
                {selectedDetails.kyc?.businessDocImage && (
                  <div className="doc-preview">
                    <div style={{ fontSize: "11px", fontWeight: 700 }}>Business Registration</div>
                    <img src={selectedDetails.kyc.businessDocImage} alt="Business Document" />
                  </div>
                )}
                {(selectedDetails.kyc?.gstCertificateImage ||
                  selectedDetails.vendor.gstCertificateImage) && (
                  <div className="doc-preview">
                    <div style={{ fontSize: "11px", fontWeight: 700 }}>GST Certificate</div>
                    <img
                      src={
                        selectedDetails.kyc?.gstCertificateImage ||
                        selectedDetails.vendor.gstCertificateImage
                      }
                      alt="GST Certificate"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Vendors List */}
      {vendors.length === 0 ? (
        <div className="admin-card" style={{ textAlign: "center", color: "#64748b", fontSize: "13px" }}>
          No registered vendors match the selected filters.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "14px" }}>
          {vendors.map((v) => {
            const kycVerified = v.kycSummary?.overallStatus === "approved";
            return (
              <article key={v.id} className="admin-card">
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
                  <div>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "16px" }}>{v.businessName}</strong>
                      <span className={getStatusBadgeClass(v.approvalStatus)}>
                        Vendor: {v.approvalStatus}
                      </span>
                      <span className={getStatusBadgeClass(v.kycSummary?.overallStatus || "not_submitted")}>
                        KYC Docs: {String(v.kycSummary?.overallStatus || "not_submitted").replace(/_/g, " ")}
                      </span>
                    </div>
                    <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#475569" }}>
                      {v.legalName} · {v.registrationType} · {v.city}, {v.state} · PAN: {v.panNumber}
                      {v.gstNumber ? ` · GSTIN: ${v.gstNumber}` : ""}
                    </p>
                    <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#64748b" }}>
                      Fleet: {v.fleetSummary?.totalVehicles || 0} total ({v.fleetSummary?.approvedVehicles || 0} approved, {v.fleetSummary?.pendingVehicles || 0} pending)
                      {v.rejectionReason ? ` · Note: ${v.rejectionReason}` : ""}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleInspectVendor(v.id)}
                    className="btn"
                    style={{ height: "34px" }}
                  >
                    <Eye size={14} />
                    <span>Inspect / Verify</span>
                  </button>
                </div>

                <div style={{ marginTop: "14px", display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", justifyContent: "space-between", borderTop: "1px solid #f1f5f9", paddingTop: "12px" }}>
                  <input
                    type="text"
                    className="admin-input"
                    style={{ maxWidth: "360px" }}
                    value={reasonById[v.id] || ""}
                    onChange={(e) => setReasonById((p) => ({ ...p, [v.id]: e.target.value }))}
                    placeholder="Reason if rejecting or suspending vendor (min 5 chars)"
                  />

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {v.approvalStatus !== "approved" && (
                      <button
                        type="button"
                        disabled={acting || !kycVerified}
                        title={!kycVerified ? "Verify KYC docs before approving vendor" : ""}
                        onClick={() => handleStatusChange(v, "approved")}
                        className="btn btn-success"
                      >
                        {v.approvalStatus === "suspended" ? (
                          <Unlock size={14} />
                        ) : (
                          <CheckCircle2 size={14} />
                        )}
                        <span>
                          {!kycVerified
                            ? "Verify Docs First"
                            : v.approvalStatus === "suspended"
                            ? "Reactivate & Approve"
                            : "Approve Vendor"}
                        </span>
                      </button>
                    )}

                    {v.approvalStatus === "pending" && (
                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => handleStatusChange(v, "rejected")}
                        className="btn btn-danger"
                      >
                        <XCircle size={14} />
                        <span>Reject Vendor</span>
                      </button>
                    )}

                    {v.approvalStatus === "approved" && (
                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => handleStatusChange(v, "suspended")}
                        className="btn btn-danger"
                      >
                        <Ban size={14} />
                        <span>Suspend Vendor</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default AdminVendorsPanel;
