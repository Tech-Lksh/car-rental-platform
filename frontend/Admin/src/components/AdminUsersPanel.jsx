import { useState } from "react";
import {
  Ban,
  CheckCircle2,
  Eye,
  Search,
  ShieldAlert,
  Unlock,
  X,
} from "lucide-react";
import {
  fetchAdminUserDetails,
  toggleAdminUserBlock,
} from "../services/adminService";

function formatDate(value) {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getRoleBadgeClass(role) {
  if (role === "admin") return "badge badge-approved";
  if (role === "vendor") return "badge badge-pending";
  return "badge badge-neutral";
}

function AdminUsersPanel({
  token,
  usersData,
  filters,
  onChangeFilters,
  onReload,
  onNotify,
}) {
  const users = usersData?.users || [];
  const summary = usersData?.summary || {
    total: 0,
    customers: 0,
    vendors: 0,
    admins: 0,
    active: 0,
    blocked: 0,
    verified: 0,
  };

  const [selectedDetails, setSelectedDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [blockTargetId, setBlockTargetId] = useState("");
  const [blockReason, setBlockReason] = useState("");
  const [acting, setActing] = useState(false);

  const handleViewUser = async (userId) => {
    setDetailsLoading(true);
    try {
      const res = await fetchAdminUserDetails(token, userId);
      setSelectedDetails(res?.data || null);
    } catch (err) {
      onNotify("error", err.message || "Unable to load user details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleConfirmBlock = async (e, targetUser) => {
    e.preventDefault();
    setActing(true);
    try {
      const res = await toggleAdminUserBlock(token, targetUser.id, {
        isBlocked: true,
        reason: blockReason.trim(),
      });
      onNotify("success", res?.message || `${targetUser.fullName} blocked.`);
      setBlockTargetId("");
      setBlockReason("");
      if (selectedDetails?.user?.id === targetUser.id) {
        await handleViewUser(targetUser.id);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to block user.");
    } finally {
      setActing(false);
    }
  };

  const handleUnblockUser = async (targetUser) => {
    if (
      !window.confirm(
        `Unblock ${targetUser.fullName} (${targetUser.email}) so they can sign in again?`
      )
    ) {
      return;
    }
    setActing(true);
    try {
      const res = await toggleAdminUserBlock(token, targetUser.id, {
        isBlocked: false,
        reason: "",
      });
      onNotify("success", res?.message || `${targetUser.fullName} unblocked.`);
      if (selectedDetails?.user?.id === targetUser.id) {
        await handleViewUser(targetUser.id);
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to unblock user.");
    } finally {
      setActing(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      {/* Summary KPIs */}
      <section className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <p className="kpi-label">Total Accounts</p>
          <p className="kpi-value">{summary.total}</p>
          <p className="kpi-sub">
            {summary.verified} verified emails/phones
          </p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Customers</p>
          <p className="kpi-value" style={{ color: "#1d4ed8" }}>
            {summary.customers}
          </p>
          <p className="kpi-sub">Platform renters</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Vendors</p>
          <p className="kpi-value" style={{ color: "#4f46e5" }}>
            {summary.vendors}
          </p>
          <p className="kpi-sub">Fleet partner logins</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Active Accounts</p>
          <p className="kpi-value" style={{ color: "#059669" }}>
            {summary.active}
          </p>
          <p className="kpi-sub">Allowed to sign in &amp; transact</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Blocked / Suspended</p>
          <p className="kpi-value" style={{ color: "#dc2626" }}>
            {summary.blocked}
          </p>
          <p className="kpi-sub">Active sessions revoked</p>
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
              placeholder="Search name, email, phone, city, business..."
            />
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <select
              className="admin-input"
              style={{ width: "160px" }}
              value={filters.role}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, role: e.target.value }))
              }
            >
              <option value="all">All Roles</option>
              <option value="customer">Customers</option>
              <option value="vendor">Vendors</option>
              <option value="admin">Admins</option>
            </select>

            <select
              className="admin-input"
              style={{ width: "170px" }}
              value={filters.status}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, status: e.target.value }))
              }
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="blocked">Blocked Only</option>
              <option value="verified">Verified Only</option>
              <option value="unverified">Unverified Only</option>
            </select>
          </div>
        </div>
      </section>

      {/* Selected User Inspection Panel */}
      {(detailsLoading || selectedDetails) && (
        <section
          className="admin-card"
          style={{ borderColor: "#93c5fd", background: "#f8fafc" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <ShieldAlert size={18} color="#2563eb" />
              <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 800 }}>
                {detailsLoading
                  ? "Loading user profile..."
                  : `User Inspection: ${selectedDetails.user.fullName}`}
              </h2>
            </div>
            <button
              type="button"
              className="btn"
              onClick={() => setSelectedDetails(null)}
            >
              <X size={14} />
              <span>Close</span>
            </button>
          </div>

          {selectedDetails && (
            <div style={{ display: "grid", gap: "14px" }}>
              <div className="two-col">
                <div className="admin-card" style={{ padding: "14px" }}>
                  <h3 style={{ margin: "0 0 8px", fontSize: "13px" }}>
                    Account &amp; Contact Info
                  </h3>
                  <div style={{ display: "grid", gap: "6px", fontSize: "12px" }}>
                    <div>
                      <strong>Role:</strong> {selectedDetails.user.role} ·{" "}
                      <strong>Status:</strong>{" "}
                      {selectedDetails.user.isBlocked ? "BLOCKED" : "Active"}
                    </div>
                    <div>
                      <strong>Email:</strong> {selectedDetails.user.email}
                    </div>
                    <div>
                      <strong>Phone:</strong> {selectedDetails.user.phone}
                    </div>
                    <div>
                      <strong>City / Address:</strong>{" "}
                      {selectedDetails.user.city || "—"}{" "}
                      {selectedDetails.user.address
                        ? `· ${selectedDetails.user.address}`
                        : ""}
                    </div>
                    <div>
                      <strong>Support Tickets:</strong> {selectedDetails.ticketsCount} ·{" "}
                      <strong>Joined:</strong> {formatDate(selectedDetails.user.createdAt)}
                    </div>
                    {selectedDetails.user.isBlocked && (
                      <div className="alert alert-error" style={{ margin: "6px 0 0" }}>
                        Blocked Reason: {selectedDetails.user.blockedReason || "Suspended by Admin"} (since{" "}
                        {formatDate(selectedDetails.user.blockedAt)})
                      </div>
                    )}
                  </div>
                </div>

                <div className="admin-card" style={{ padding: "14px" }}>
                  <h3 style={{ margin: "0 0 8px", fontSize: "13px" }}>
                    {selectedDetails.vendor
                      ? "Linked Vendor Profile"
                      : "Customer KYC & Bookings"}
                  </h3>
                  {selectedDetails.vendor ? (
                    <div style={{ display: "grid", gap: "6px", fontSize: "12px" }}>
                      <div>
                        <strong>Business:</strong> {selectedDetails.vendor.businessName} (
                        {selectedDetails.vendor.registrationType})
                      </div>
                      <div>
                        <strong>Approval Status:</strong>{" "}
                        <span className={getRoleBadgeClass("vendor")}>
                          {selectedDetails.vendor.approvalStatus}
                        </span>
                      </div>
                      <div>
                        <strong>PAN / GST:</strong> {selectedDetails.vendor.panNumber}{" "}
                        {selectedDetails.vendor.gstNumber
                          ? `· ${selectedDetails.vendor.gstNumber}`
                          : ""}
                      </div>
                      <div>
                        <strong>Location:</strong> {selectedDetails.vendor.city},{" "}
                        {selectedDetails.vendor.state}
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "grid", gap: "6px", fontSize: "12px" }}>
                      <div>
                        <strong>KYC Status:</strong>{" "}
                        {selectedDetails.kyc?.status || "Not Submitted"}
                      </div>
                      {selectedDetails.kyc && (
                        <>
                          <div>
                            <strong>ID Type:</strong> {selectedDetails.kyc.identityType} (
                            {selectedDetails.kyc.identityNumberMasked})
                          </div>
                          <div>
                            <strong>DL Expiry:</strong>{" "}
                            {selectedDetails.kyc.dlExpiryDate || "—"}
                          </div>
                        </>
                      )}
                      <div>
                        <strong>Recent Bookings:</strong>{" "}
                        {selectedDetails.recentBookings?.length || 0}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Users Table */}
      <section className="admin-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
          <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 800 }}>
            Platform Users Directory ({users.length})
          </h2>
        </div>

        {users.length === 0 ? (
          <div style={{ textAlign: "center", padding: "30px", color: "#64748b", fontSize: "13px" }}>
            No users match your current search or filter criteria.
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role &amp; Profile</th>
                  <th>City &amp; Joined</th>
                  <th>Activity</th>
                  <th>Account Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isBlockingThis = blockTargetId === u.id;
                  return (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.fullName}</strong>
                        <div style={{ fontSize: "11px", color: "#475569" }}>
                          {u.email}
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>
                          {u.phone}
                        </div>
                      </td>
                      <td>
                        <span className={getRoleBadgeClass(u.role)}>{u.role}</span>
                        {u.vendorProfile ? (
                          <div style={{ fontSize: "11px", color: "#475569", marginTop: "4px" }}>
                            {u.vendorProfile.businessName} ({u.vendorProfile.approvalStatus})
                          </div>
                        ) : u.role === "customer" ? (
                          <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
                            KYC: {String(u.kycStatus || "").replace(/_/g, " ")}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <div>{u.city || "—"}</div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>
                          Joined {formatDate(u.createdAt)}
                        </div>
                      </td>
                      <td>
                        <strong>{u.bookingsCount || 0} bookings</strong>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>
                          ₹{Number(u.totalSpent || 0).toLocaleString("en-IN")} paid
                        </div>
                      </td>
                      <td>
                        {u.isBlocked ? (
                          <div>
                            <span className="badge badge-rejected">Blocked</span>
                            {u.blockedReason && (
                              <div
                                style={{
                                  fontSize: "11px",
                                  color: "#b91c1c",
                                  marginTop: "4px",
                                  maxWidth: "200px",
                                }}
                              >
                                {u.blockedReason}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                            <span className="badge badge-approved">Active</span>
                            {u.verified && (
                              <span className="badge badge-neutral">Verified</span>
                            )}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            onClick={() => handleViewUser(u.id)}
                            className="btn"
                          >
                            <Eye size={13} />
                            <span>View</span>
                          </button>

                          {u.role !== "admin" &&
                            (u.isBlocked ? (
                              <button
                                type="button"
                                disabled={acting}
                                onClick={() => handleUnblockUser(u)}
                                className="btn btn-success"
                              >
                                <Unlock size={13} />
                                <span>Unblock</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={acting}
                                onClick={() => {
                                  setBlockTargetId(isBlockingThis ? "" : u.id);
                                  setBlockReason("");
                                }}
                                className="btn btn-danger"
                              >
                                <Ban size={13} />
                                <span>Block</span>
                              </button>
                            ))}
                        </div>

                        {isBlockingThis && (
                          <form
                            onSubmit={(e) => handleConfirmBlock(e, u)}
                            style={{
                              marginTop: "8px",
                              display: "flex",
                              gap: "6px",
                              justifyContent: "flex-end",
                              alignItems: "center",
                            }}
                          >
                            <input
                              type="text"
                              required
                              minLength={5}
                              className="admin-input"
                              style={{ maxWidth: "240px", height: "32px", fontSize: "12px" }}
                              value={blockReason}
                              onChange={(e) => setBlockReason(e.target.value)}
                              placeholder="Reason for blocking (min 5 chars)"
                            />
                            <button
                              type="submit"
                              disabled={acting}
                              className="btn btn-danger"
                              style={{ padding: "6px 10px" }}
                            >
                              <CheckCircle2 size={13} />
                              <span>Confirm</span>
                            </button>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default AdminUsersPanel;
