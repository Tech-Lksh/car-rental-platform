import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CarFront,
  Download,
  IndianRupee,
  Landmark,
  Percent,
  ShieldCheck,
  TrendingUp,
  Wallet,
  Wrench,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import { fetchVendorEarnings } from "../services/vendorService";

const PERIOD_OPTIONS = [
  { id: "all", label: "All Time" },
  { id: "this_month", label: "This Month" },
  { id: "last_30_days", label: "Last 30 Days" },
  { id: "last_90_days", label: "Last 90 Days" },
  { id: "this_year", label: "This Year" },
];

const SETTLEMENT_TABS = [
  { id: "all", label: "All Transactions" },
  { id: "settled", label: "Settled (Completed)" },
  { id: "escrow", label: "In Escrow (Active Trips)" },
  { id: "cancelled_retained", label: "Cancellation Retained" },
];

const SETTLEMENT_STYLE = {
  settled: "border-emerald-200 bg-emerald-50 text-emerald-700",
  escrow: "border-amber-200 bg-amber-50 text-amber-800",
  cancelled_retained: "border-blue-200 bg-blue-50 text-blue-700",
};

const SETTLEMENT_LABEL = {
  settled: "Settled",
  escrow: "In Escrow",
  cancelled_retained: "Cancellation Fee",
};

function formatMoney(amount, symbol = "₹") {
  const num = Number(amount || 0);
  const absFormatted = Math.abs(num).toLocaleString("en-IN");
  return num < 0 ? `-${symbol}${absFormatted}` : `${symbol}${absFormatted}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function VendorEarningsPage({ health }) {
  const { token } = useAuth();

  const [report, setReport] = useState(null);
  const [period, setPeriod] = useState("all");
  const [settlement, setSettlement] = useState("all");
  const [vehicleId, setVehicleId] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    fetchVendorEarnings(token, { period, settlement, vehicleId })
      .then((res) => {
        if (!mounted || !res?.data) return;
        setReport(res.data);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load earnings breakdown.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, period, settlement, vehicleId]);

  const currencySymbol = report?.currency?.symbol || "₹";
  const commissionPercent = report?.commissionPercent ?? 15;
  const summary = report?.summary || {
    totalBookingsCount: 0,
    grossEarnings: 0,
    totalCommission: 0,
    netEarnings: 0,
    settledNetEarnings: 0,
    escrowNetEarnings: 0,
    cancellationRetainedNet: 0,
    maintenanceSpend: 0,
    netAfterMaintenance: 0,
    totalCustomerCollected: 0,
    totalTaxCollected: 0,
    totalPlatformFeesCollected: 0,
    totalSecurityDepositHeld: 0,
    totalExtraChargesDeducted: 0,
    totalRefundsProcessed: 0,
  };
  const monthlyTrend = report?.monthlyTrend || [];
  const byVehicle = report?.byVehicle || [];
  const fleetVehicles = report?.fleetVehicles || [];
  const bankAccount = report?.bankAccount || {};
  const ledger = report?.ledger || [];

  const maxMonthlyGross = Math.max(
    1,
    ...monthlyTrend.map((m) => Number(m.grossEarnings || 0))
  );

  const handleExportCsv = () => {
    if (ledger.length === 0) return;
    const headers = [
      "Booking Code",
      "Vehicle",
      "Pickup Date",
      "Return Date",
      "Mode",
      "Booking Status",
      "Settlement State",
      "Customer Total Payable",
      "Gross Earnings",
      "Commission %",
      "Commission Deducted",
      "Net Earnings",
      "GST Collected",
      "Platform Fee",
      "Extra Charges Retained",
    ];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...ledger.map((row) =>
        [
          row.bookingCode,
          row.vehicleName,
          row.pickupDate,
          row.returnDate,
          row.rentalMode === "with_driver" ? "With Driver" : "Self Drive",
          row.bookingStatus,
          row.settlementState,
          row.customerTotalPayable,
          row.grossEarnings,
          row.commissionPercent,
          row.commissionAmount,
          row.netEarnings,
          row.taxAmount,
          row.platformFee,
          row.extraChargesDeducted,
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `driveindia-earnings-${period}-${settlement}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-7xl px-5 py-10">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <Wallet size={14} />
              <span>Revenue Settlement &amp; Commission Statement</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Vendor Earnings &amp; Payouts
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Transparent view of gross booking earnings,{" "}
              <strong className="text-slate-700">{commissionPercent}%</strong>{" "}
              platform commission, net take-home payout, escrow balance, and operational margin.
            </p>
          </div>

          <button
            type="button"
            disabled={ledger.length === 0}
            onClick={handleExportCsv}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm transition hover:border-blue-600 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={15} />
            <span>Export Ledger CSV</span>
          </button>
        </div>

        {/* Filter Bar */}
        <section className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  period === opt.id
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
            >
              <option value="all">All Fleet Cars</option>
              {fleetVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.brand} {v.name}
                  {v.registrationNumber ? ` (${v.registrationNumber})` : ""}
                </option>
              ))}
            </select>

            <select
              value={settlement}
              onChange={(e) => setSettlement(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
            >
              {SETTLEMENT_TABS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {loading && !report ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* 4 Primary KPI Cards */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    Gross Earnings
                  </span>
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-600">
                    <TrendingUp size={16} />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-slate-900">
                  {formatMoney(summary.grossEarnings, currencySymbol)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Across <strong className="text-slate-700">{summary.totalBookingsCount}</strong>{" "}
                  settled/active bookings (excl. GST &amp; deposit)
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    Platform Commission ({commissionPercent}%)
                  </span>
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber-50 text-amber-700">
                    <Percent size={16} />
                  </span>
                </div>
                <p className="mt-2 flex items-center gap-1 text-2xl font-extrabold text-amber-700">
                  <ArrowDownRight size={18} />
                  <span>{formatMoney(summary.totalCommission, currencySymbol)}</span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Deducted on booking gross share
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-800">
                    Net Vendor Earnings
                  </span>
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                    <ArrowUpRight size={16} />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-emerald-900">
                  {formatMoney(summary.netEarnings, currencySymbol)}
                </p>
                <p className="mt-1 text-xs text-emerald-800">
                  Settled:{" "}
                  <strong>{formatMoney(summary.settledNetEarnings, currencySymbol)}</strong>{" "}
                  · Escrow:{" "}
                  <strong>{formatMoney(summary.escrowNetEarnings, currencySymbol)}</strong>
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    Net After Maintenance
                  </span>
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Wrench size={16} />
                  </span>
                </div>
                <p
                  className={`mt-2 text-2xl font-extrabold ${
                    summary.netAfterMaintenance >= 0 ? "text-slate-900" : "text-red-600"
                  }`}
                >
                  {formatMoney(summary.netAfterMaintenance, currencySymbol)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Workshop spend:{" "}
                  <Link
                    to="/maintenance"
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    {formatMoney(summary.maintenanceSpend, currencySymbol)}
                  </Link>
                </p>
              </div>
            </section>

            {/* Analytics Row: Monthly Trend & Bank / Tax Summary */}
            <section className="grid gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BarChart3 size={18} className="text-blue-600" />
                    <h2 className="text-base font-bold text-slate-900">
                      6-Month Gross vs Net Earnings Trend
                    </h2>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-blue-200" />
                      Gross
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
                      Net Take-Home
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-6 items-end gap-3 pt-4">
                  {monthlyTrend.map((bucket) => {
                    const grossPct = Math.max(
                      bucket.grossEarnings > 0 ? 12 : 4,
                      Math.round((bucket.grossEarnings / maxMonthlyGross) * 100)
                    );
                    const netPct = Math.max(
                      bucket.netEarnings > 0 ? 8 : 2,
                      Math.round((bucket.netEarnings / maxMonthlyGross) * 100)
                    );
                    return (
                      <div
                        key={bucket.month}
                        className="flex flex-col items-center gap-1.5"
                      >
                        <span className="text-[10px] font-bold text-slate-700">
                          {formatMoney(bucket.netEarnings, currencySymbol)}
                        </span>
                        <div className="flex h-36 w-full items-end justify-center gap-1 rounded-xl bg-slate-50 p-2">
                          <div
                            title={`Gross: ${formatMoney(bucket.grossEarnings, currencySymbol)}`}
                            className="w-3.5 rounded-t-md bg-blue-200 transition-all"
                            style={{ height: `${grossPct}%` }}
                          />
                          <div
                            title={`Net: ${formatMoney(bucket.netEarnings, currencySymbol)}`}
                            className="w-3.5 rounded-t-md bg-emerald-600 transition-all"
                            style={{ height: `${netPct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500">
                          {bucket.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Settlement Bank Account & Tax/Deposit Transparency */}
              <div className="flex flex-col gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Landmark size={16} className="text-blue-600" />
                      <span>Payout Bank Account</span>
                    </div>
                    <Link
                      to="/payouts"
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Manage Payouts
                    </Link>
                  </div>
                  {bankAccount.bankAccountNumberMasked ? (
                    <dl className="flex flex-col gap-1.5 text-xs">
                      <div className="flex justify-between">
                        <dt className="text-slate-400">Bank</dt>
                        <dd className="font-semibold text-slate-800">
                          {bankAccount.bankName || "—"}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-400">Account</dt>
                        <dd className="font-semibold text-slate-800">
                          {bankAccount.bankAccountNumberMasked}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-400">IFSC</dt>
                        <dd className="font-semibold text-slate-800">
                          {bankAccount.bankIfscCode || "—"}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="text-xs text-amber-700">
                      Add your bank details in{" "}
                      <Link to="/payouts" className="font-bold underline">
                        Payouts &amp; Bank Account
                      </Link>{" "}
                      to receive automated payouts.
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <ShieldCheck size={16} className="text-emerald-600" />
                    <span>Pass-Through &amp; Adjustments</span>
                  </div>
                  <dl className="flex flex-col gap-2 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Customer Paid Total</dt>
                      <dd className="font-bold text-slate-800">
                        {formatMoney(summary.totalCustomerCollected, currencySymbol)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">GST Collected (Tax)</dt>
                      <dd className="font-semibold text-slate-700">
                        {formatMoney(summary.totalTaxCollected, currencySymbol)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Booking Platform Fee</dt>
                      <dd className="font-semibold text-slate-700">
                        {formatMoney(summary.totalPlatformFeesCollected, currencySymbol)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Damage / Late Deductions Kept</dt>
                      <dd className="font-semibold text-emerald-700">
                        {formatMoney(summary.totalExtraChargesDeducted, currencySymbol)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-slate-100 pt-2">
                      <dt className="text-slate-500">Refunds Issued</dt>
                      <dd className="font-semibold text-red-600">
                        {formatMoney(summary.totalRefundsProcessed, currencySymbol)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </section>

            {/* Earnings by Vehicle */}
            {byVehicle.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2">
                  <CarFront size={18} className="text-blue-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Vehicle-Wise Earnings Breakdown
                  </h2>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {byVehicle.map((v) => (
                    <div
                      key={v.vehicleId || v.vehicleName}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {v.vehicleName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {v.category}
                            {v.registrationNumber ? ` · ${v.registrationNumber}` : ""} ·{" "}
                            {v.tripsCount} trip{v.tripsCount === 1 ? "" : "s"}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-0.5 text-sm font-extrabold text-emerald-700">
                          <IndianRupee size={13} />
                          <span>{Number(v.netEarnings || 0).toLocaleString("en-IN")}</span>
                        </span>
                      </div>
                      <div className="mt-3 flex justify-between border-t border-slate-200/70 pt-2 text-[11px] text-slate-600">
                        <span>
                          Gross:{" "}
                          <strong className="text-slate-800">
                            {formatMoney(v.grossEarnings, currencySymbol)}
                          </strong>
                        </span>
                        <span>
                          Commission:{" "}
                          <strong className="text-amber-700">
                            -{formatMoney(v.commissionAmount, currencySymbol)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Booking Settlement Ledger Table */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Booking Commission &amp; Settlement Ledger
                  </h2>
                  <p className="text-xs text-slate-500">
                    Line-by-line gross fare, {commissionPercent}% commission deduction, and net payout for every booking.
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                  {ledger.length} Record{ledger.length === 1 ? "" : "s"}
                </span>
              </div>

              {ledger.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-xs text-slate-500">
                  No paid or settled bookings match the selected filters yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="pb-3 pr-3 font-semibold">Booking</th>
                        <th className="pb-3 pr-3 font-semibold">Vehicle &amp; Trip Dates</th>
                        <th className="pb-3 pr-3 font-semibold">Settlement</th>
                        <th className="pb-3 pr-3 text-right font-semibold">Customer Paid</th>
                        <th className="pb-3 pr-3 text-right font-semibold">Gross Earnings</th>
                        <th className="pb-3 pr-3 text-right font-semibold">
                          Commission ({commissionPercent}%)
                        </th>
                        <th className="pb-3 text-right font-semibold">Net Earnings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ledger.map((row) => (
                        <tr key={row.bookingId} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-3">
                            <p className="font-bold text-slate-900">{row.bookingCode}</p>
                            <p className="text-[11px] uppercase text-slate-400">
                              {row.bookingStatus.replace(/_/g, " ")}
                            </p>
                          </td>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-slate-800">{row.vehicleName}</p>
                            <p className="text-[11px] text-slate-500">
                              {row.pickupDate} → {row.returnDate} ({row.billableDays}d)
                            </p>
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                SETTLEMENT_STYLE[row.settlementState] || SETTLEMENT_STYLE.escrow
                              }`}
                            >
                              {SETTLEMENT_LABEL[row.settlementState] || row.settlementState}
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-right font-semibold text-slate-600">
                            {formatMoney(row.customerTotalPayable, currencySymbol)}
                          </td>
                          <td className="py-3 pr-3 text-right font-bold text-slate-900">
                            {formatMoney(row.grossEarnings, currencySymbol)}
                            {row.extraChargesDeducted > 0 && (
                              <span className="block text-[10px] font-semibold text-emerald-600">
                                incl. +{formatMoney(row.extraChargesDeducted, currencySymbol)} extra
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-3 text-right font-bold text-amber-700">
                            -{formatMoney(row.commissionAmount, currencySymbol)}
                          </td>
                          <td className="py-3 text-right font-extrabold text-emerald-700">
                            {formatMoney(row.netEarnings, currencySymbol)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default VendorEarningsPage;
