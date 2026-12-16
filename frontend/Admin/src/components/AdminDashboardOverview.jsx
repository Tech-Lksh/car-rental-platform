import {
  BarChart3,
  Building2,
  CarFront,
  CheckCircle2,
  Clock,
  IndianRupee,
  MapPin,
  Users,
} from "lucide-react";

function formatMoney(amount, symbol = "₹") {
  return `${symbol}${Number(amount || 0).toLocaleString("en-IN")}`;
}

function getStatusBadgeClass(status) {
  if (status === "approved" || status === "completed") return "badge badge-approved";
  if (status === "rejected" || status === "cancelled" || status === "suspended") {
    return "badge badge-rejected";
  }
  if (status === "pending" || status === "pending_payment" || status === "confirmed") {
    return "badge badge-pending";
  }
  return "badge badge-neutral";
}

function AdminDashboardOverview({
  dashboard,
  months,
  onChangeMonths,
  onNavigateTab,
}) {
  if (!dashboard) {
    return (
      <div className="admin-card" style={{ textAlign: "center", color: "#64748b", fontSize: "13px" }}>
        Loading platform-wide business statistics...
      </div>
    );
  }

  const symbol = dashboard.currency?.symbol || "₹";
  const f = dashboard.financials || {};
  const u = dashboard.users || {};
  const v = dashboard.vendors || {};
  const cars = dashboard.vehicles || {};
  const drv = dashboard.drivers || {};
  const b = dashboard.bookings || {};
  const q = dashboard.moderationQueue || {};
  const trend = dashboard.monthlyTrend || [];
  const topCities = dashboard.topCities || [];
  const topVendors = dashboard.topVendors || [];
  const topCategories = dashboard.topCategories || [];
  const recentBookings = dashboard.recentBookings || [];

  const maxTrendValue = Math.max(
    1,
    ...trend.map((item) => Number(item.grossBookingValue || 0))
  );

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      {/* Range Bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
        <div style={{ fontSize: "13px", fontWeight: 700, color: "#475569" }}>
          Overall Business Snapshot · Platform Commission Rate:{" "}
          <span style={{ color: "#1d4ed8" }}>{dashboard.commissionPercent}%</span>
        </div>
        <div style={{ display: "flex", gap: "6px" }}>
          {[6, 12, 24].map((win) => (
            <button
              key={win}
              type="button"
              onClick={() => onChangeMonths(win)}
              className={`btn ${months === win ? "btn-primary" : ""}`}
            >
              Last {win} Months
            </button>
          ))}
        </div>
      </div>

      {/* Top 5 Executive KPI Cards */}
      <section className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <p className="kpi-label">Marketplace GMV</p>
            <IndianRupee size={16} color="#2563eb" />
          </div>
          <p className="kpi-value">{formatMoney(f.totalGrossCustomerPaid, symbol)}</p>
          <p className="kpi-sub">
            This month: <strong>{formatMoney(f.thisMonthGross, symbol)}</strong>
          </p>
        </div>

        <div className="kpi-card" style={{ borderColor: "#a7f3d0", background: "#f0fdf4" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <p className="kpi-label" style={{ color: "#065f46" }}>Platform Revenue</p>
            <CheckCircle2 size={16} color="#059669" />
          </div>
          <p className="kpi-value" style={{ color: "#064e3b" }}>
            {formatMoney(f.totalPlatformRevenue, symbol)}
          </p>
          <p className="kpi-sub" style={{ color: "#047857" }}>
            Comm: <strong>{formatMoney(f.totalPlatformCommission, symbol)}</strong> · Fees:{" "}
            <strong>{formatMoney(f.totalPlatformFeesCollected, symbol)}</strong>
          </p>
        </div>

        <div className="kpi-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <p className="kpi-label">Bookings Overview</p>
            <Clock size={16} color="#4f46e5" />
          </div>
          <p className="kpi-value">{b.total || 0}</p>
          <p className="kpi-sub">
            {(b.confirmed || 0) + (b.ongoing || 0)} active · {b.completed || 0} completed ·{" "}
            {b.cancelled || 0} cancelled
          </p>
        </div>

        <div className="kpi-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <p className="kpi-label">Users &amp; Vendors</p>
            <Users size={16} color="#0284c7" />
          </div>
          <p className="kpi-value">{u.total || 0} Users</p>
          <p className="kpi-sub">
            {u.customers || 0} customers ·{" "}
            <strong>
              {v.approved || 0}/{v.total || 0}
            </strong>{" "}
            approved vendors
          </p>
        </div>

        <div className="kpi-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <p className="kpi-label">Fleet &amp; Chauffeurs</p>
            <CarFront size={16} color="#d97706" />
          </div>
          <p className="kpi-value">
            {cars.approved || 0}/{cars.total || 0} Cars
          </p>
          <p className="kpi-sub">
            {cars.inMaintenance || 0} in service · {drv.approved || 0}/{drv.total || 0} drivers
          </p>
        </div>
      </section>

      {/* Actionable Moderation & Operations Queue */}
      <section className="admin-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
              Operations &amp; Moderation Backlog ({q.totalActionablePending || 0} Pending)
            </h2>
            <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#64748b" }}>
              Click KYC, Vendor, or Car queues below to jump directly into review workflows.
            </p>
          </div>
        </div>
        <div className="queue-grid">
          <button type="button" onClick={() => onNavigateTab("kyc")} className="queue-pill">
            <span>Vendor KYC Docs</span>
            <span className={q.pendingVendorKyc > 0 ? "badge badge-pending" : "badge badge-approved"}>
              {q.pendingVendorKyc || 0}
            </span>
          </button>
          <button type="button" onClick={() => onNavigateTab("vendors")} className="queue-pill">
            <span>Vendor Approvals</span>
            <span className={q.pendingVendorApprovals > 0 ? "badge badge-pending" : "badge badge-approved"}>
              {q.pendingVendorApprovals || 0}
            </span>
          </button>
          <button type="button" onClick={() => onNavigateTab("cars")} className="queue-pill">
            <span>Car Listings</span>
            <span className={q.pendingCarApprovals > 0 ? "badge badge-pending" : "badge badge-approved"}>
              {q.pendingCarApprovals || 0}
            </span>
          </button>
          <button type="button" onClick={() => onNavigateTab("cars")} className="queue-pill">
            <span>Car RC/Ins Docs</span>
            <span className={q.pendingCarDocs > 0 ? "badge badge-pending" : "badge badge-approved"}>
              {q.pendingCarDocs || 0}
            </span>
          </button>
          <div className="queue-pill" style={{ cursor: "default" }}>
            <span>Customer KYC</span>
            <span className={q.pendingCustomerKyc > 0 ? "badge badge-pending" : "badge badge-neutral"}>
              {q.pendingCustomerKyc || 0}
            </span>
          </div>
          <button type="button" onClick={() => onNavigateTab("drivers")} className="queue-pill">
            <span>Driver Verifications</span>
            <span className={q.pendingDrivers > 0 ? "badge badge-pending" : "badge badge-approved"}>
              {q.pendingDrivers || 0}
            </span>
          </button>
          <button type="button" onClick={() => onNavigateTab("payouts")} className="queue-pill">
            <span>Payout Requests</span>
            <span className={q.pendingPayoutRequests > 0 ? "badge badge-pending" : "badge badge-approved"}>
              {q.pendingPayoutRequests || 0}
            </span>
          </button>
          <button type="button" onClick={() => onNavigateTab("refunds")} className="queue-pill">
            <span>Pending Refunds</span>
            <span className={q.pendingRefunds > 0 ? "badge badge-pending" : "badge badge-approved"}>
              {q.pendingRefunds || 0}
            </span>
          </button>
          <button type="button" onClick={() => onNavigateTab("reviews")} className="queue-pill">
            <span>Reported Reviews</span>
            <span className={q.reportedReviews > 0 ? "badge badge-pending" : "badge badge-approved"}>
              {q.reportedReviews || 0}
            </span>
          </button>
          <div className="queue-pill" style={{ cursor: "default" }}>
            <span>Open Support Tickets</span>
            <span className={q.openSupportTickets > 0 ? "badge badge-pending" : "badge badge-neutral"}>
              {q.openSupportTickets || 0}
            </span>
          </div>
        </div>
      </section>

      {/* Monthly GMV & Platform Commission Trend + Financial Ledger Summary */}
      <section className="two-col">
        <div className="admin-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <BarChart3 size={17} color="#2563eb" />
              <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
                Monthly GMV vs Platform Commission
              </h2>
            </div>
            <div style={{ display: "flex", gap: "10px", fontSize: "11px", fontWeight: 700, color: "#64748b" }}>
              <span>● Blue: GMV</span>
              <span style={{ color: "#059669" }}>● Green: Platform Rev</span>
            </div>
          </div>

          <div
            className="trend-bars"
            style={{
              gridTemplateColumns: `repeat(${Math.max(1, trend.length)}, minmax(38px, 1fr))`,
              overflowX: "auto",
            }}
          >
            {trend.map((item) => {
              const gmvPct = Math.max(
                item.grossBookingValue > 0 ? 10 : 4,
                Math.round((item.grossBookingValue / maxTrendValue) * 100)
              );
              const commPct = Math.max(
                item.platformCommission > 0 ? 8 : 2,
                Math.round((item.platformCommission / maxTrendValue) * 100)
              );
              return (
                <div key={item.month} className="trend-col">
                  <span style={{ fontSize: "10px", fontWeight: 700, color: "#475569" }}>
                    {formatMoney(item.grossBookingValue, symbol)}
                  </span>
                  <div className="trend-well">
                    <div
                      title={`GMV: ${formatMoney(item.grossBookingValue, symbol)} (${item.bookingsCount} bookings)`}
                      style={{
                        width: "12px",
                        height: `${gmvPct}%`,
                        background: "#2563eb",
                        borderRadius: "4px 4px 0 0",
                        opacity: item.grossBookingValue > 0 ? 1 : 0.2,
                      }}
                    />
                    <div
                      title={`Platform Revenue: ${formatMoney(item.platformCommission, symbol)}`}
                      style={{
                        width: "12px",
                        height: `${commPct}%`,
                        background: "#059669",
                        borderRadius: "4px 4px 0 0",
                        opacity: item.platformCommission > 0 ? 1 : 0.2,
                      }}
                    />
                  </div>
                  <span style={{ fontSize: "11px", fontWeight: 700, color: "#334155" }}>
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="admin-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
            <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
              Settlements, Tax &amp; Booking Mix
            </h2>
            <button
              type="button"
              className="btn"
              style={{ padding: "4px 10px", fontSize: "11px" }}
              onClick={() => onNavigateTab("commission")}
            >
              Configure Commission →
            </button>
          </div>
          <div style={{ display: "grid", gap: "8px", fontSize: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#64748b" }}>Vendor Gross Rental Share</span>
              <strong>{formatMoney(f.totalRentalGross, symbol)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#64748b" }}>Vendor Net Earnings (after Comm.)</span>
              <strong style={{ color: "#047857" }}>{formatMoney(f.totalVendorNetEarnings, symbol)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: "#64748b" }}>Vendor Payouts Settled / Pending</span>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <strong>
                  {formatMoney(f.totalPayoutsSettled, symbol)} / {formatMoney(f.totalPayoutsPending, symbol)}
                </strong>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: "3px 8px", fontSize: "11px" }}
                  onClick={() => onNavigateTab("payouts")}
                >
                  Manage Payouts →
                </button>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#64748b" }}>GST Tax Collected</span>
              <strong>{formatMoney(f.totalGstCollected, symbol)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: "#64748b" }}>Customer Refunds Issued</span>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <strong style={{ color: "#dc2626" }}>{formatMoney(f.totalRefundsProcessed, symbol)}</strong>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: "3px 8px", fontSize: "11px" }}
                  onClick={() => onNavigateTab("refunds")}
                >
                  Manage Refunds →
                </button>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #f1f5f9", paddingTop: "8px" }}>
              <span style={{ color: "#64748b" }}>Avg. Paid Booking Value</span>
              <strong>{formatMoney(b.avgBookingValue, symbol)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#64748b" }}>Self Drive vs With Driver Trips</span>
              <strong>
                {b.selfDrive || 0} Self Drive · {b.withDriver || 0} With Driver
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* Top Vendors + Top Cities + Categories */}
      <section className="two-col">
        <div className="admin-card">
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
            <Building2 size={17} color="#2563eb" />
            <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
              Top Vendors Leaderboard
            </h2>
          </div>
          {topVendors.length === 0 ? (
            <p style={{ fontSize: "12px", color: "#64748b" }}>No registered vendors yet.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Vendor</th>
                    <th>Status</th>
                    <th>Cars</th>
                    <th>Trips</th>
                    <th style={{ textAlign: "right" }}>GMV</th>
                  </tr>
                </thead>
                <tbody>
                  {topVendors.map((vendor) => (
                    <tr key={vendor.vendorId}>
                      <td>
                        <strong>{vendor.businessName}</strong>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>{vendor.city}</div>
                      </td>
                      <td>
                        <span className={getStatusBadgeClass(vendor.approvalStatus)}>
                          {vendor.approvalStatus}
                        </span>
                      </td>
                      <td>{vendor.carsCount}</td>
                      <td>{vendor.bookingsCount}</td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>
                        {formatMoney(vendor.grossRevenue, symbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="admin-card">
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
            <MapPin size={17} color="#059669" />
            <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
              City &amp; Category Distribution
            </h2>
          </div>
          {topCities.length === 0 ? (
            <p style={{ fontSize: "12px", color: "#64748b" }}>No active cities yet.</p>
          ) : (
            <div style={{ display: "grid", gap: "8px", marginBottom: "14px" }}>
              {topCities.slice(0, 6).map((c) => (
                <div
                  key={c.city}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "8px 10px",
                    background: "#f8fafc",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                >
                  <div>
                    <strong>{c.city}</strong>
                    <div style={{ fontSize: "11px", color: "#64748b" }}>
                      {c.vehiclesCount} cars · {c.bookingsCount} bookings
                    </div>
                  </div>
                  <strong style={{ color: "#047857" }}>{formatMoney(c.grossRevenue, symbol)}</strong>
                </div>
              ))}
            </div>
          )}

          {topCategories.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {topCategories.map((cat) => (
                <span key={cat.category} className="badge badge-neutral">
                  {cat.category}: {cat.count}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent Platform Bookings */}
      <section className="admin-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
          <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
            Recent Platform Bookings
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab("bookings")}
            className="btn btn-primary"
          >
            Manage All Bookings →
          </button>
        </div>
        {recentBookings.length === 0 ? (
          <p style={{ fontSize: "12px", color: "#64748b" }}>No customer bookings yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Booking Code</th>
                  <th>Vehicle &amp; Vendor</th>
                  <th>City &amp; Dates</th>
                  <th>Mode</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Payable</th>
                </tr>
              </thead>
              <tbody>
                {recentBookings.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.bookingCode}</strong>
                    </td>
                    <td>
                      <strong>{item.vehicleName}</strong>
                      <div style={{ fontSize: "11px", color: "#64748b" }}>{item.vendorName}</div>
                    </td>
                    <td>
                      <div>{item.city}</div>
                      <div style={{ fontSize: "11px", color: "#64748b" }}>
                        {item.pickupDate} → {item.returnDate}
                      </div>
                    </td>
                    <td style={{ textTransform: "capitalize" }}>
                      {String(item.rentalMode || "").replace(/_/g, " ")}
                    </td>
                    <td>
                      <span className={getStatusBadgeClass(item.status)}>
                        {String(item.status || "").replace(/_/g, " ")}
                      </span>
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>
                      {formatMoney(item.totalPayable, symbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default AdminDashboardOverview;
