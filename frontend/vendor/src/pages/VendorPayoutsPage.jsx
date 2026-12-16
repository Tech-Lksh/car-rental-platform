import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Landmark,
  Lock,
  Save,
  Send,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  cancelVendorPayout,
  fetchVendorPayouts,
  requestVendorPayout,
  updateVendorBankAccount,
} from "../services/vendorService";

const STATUS_TABS = [
  { id: "all", label: "All Payouts" },
  { id: "requested", label: "Requested" },
  { id: "processing", label: "Processing" },
  { id: "settled", label: "Settled" },
  { id: "failed", label: "Failed" },
  { id: "cancelled", label: "Cancelled" },
];

const STATUS_BADGE = {
  requested: "border-blue-200 bg-blue-50 text-blue-700",
  processing: "border-amber-200 bg-amber-50 text-amber-800",
  settled: "border-emerald-200 bg-emerald-50 text-emerald-700",
  failed: "border-red-200 bg-red-50 text-red-700",
  cancelled: "border-slate-200 bg-slate-100 text-slate-600",
};

function formatMoney(amount, symbol = "₹") {
  return `${symbol}${Number(amount || 0).toLocaleString("en-IN")}`;
}

function formatDateTime(value) {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function VendorPayoutsPage({ health }) {
  const { token } = useAuth();

  const [overview, setOverview] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const [withdrawForm, setWithdrawForm] = useState({
    amount: "",
    transferMethod: "",
    notes: "",
  });

  const [editingBank, setEditingBank] = useState(false);
  const [bankForm, setBankForm] = useState({
    bankAccountHolderName: "",
    bankName: "",
    bankAccountNumber: "",
    confirmBankAccountNumber: "",
    bankIfscCode: "",
  });

  const [loading, setLoading] = useState(true);
  const [submittingPayout, setSubmittingPayout] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    fetchVendorPayouts(token, { status: statusFilter })
      .then((res) => {
        if (!mounted || !res?.data) return;
        setOverview(res.data);
        setWithdrawForm((prev) => ({
          ...prev,
          transferMethod: prev.transferMethod || res.data.payoutMethods?.[0] || "IMPS",
        }));
        const b = res.data.bankAccount || {};
        setBankForm((prev) => ({
          ...prev,
          bankAccountHolderName: b.bankAccountHolderName || "",
          bankName: b.bankName || "",
          bankIfscCode: b.bankIfscCode || "",
        }));
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load payouts & bank details.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, statusFilter]);

  const reloadOverview = async () => {
    const res = await fetchVendorPayouts(token, { status: statusFilter });
    if (res?.data) {
      setOverview(res.data);
      const b = res.data.bankAccount || {};
      setBankForm((prev) => ({
        ...prev,
        bankAccountHolderName: b.bankAccountHolderName || "",
        bankName: b.bankName || "",
        bankAccountNumber: "",
        confirmBankAccountNumber: "",
        bankIfscCode: b.bankIfscCode || "",
      }));
    }
  };

  const currencySymbol = overview?.currency?.symbol || "₹";
  const minPayout = overview?.minimumPayoutAmount ?? 500;
  const settlementDays = overview?.payoutSettlementDays ?? 2;
  const payoutMethods = overview?.payoutMethods || [];
  const summary = overview?.summary || {
    settledNetEarnings: 0,
    escrowNetEarnings: 0,
    totalPaidOut: 0,
    totalPendingPayout: 0,
    availableForPayout: 0,
    settledCount: 0,
    pendingCount: 0,
    totalRequestsCount: 0,
  };
  const bankAccount = overview?.bankAccount || {
    hasBankAccount: false,
    bankName: "",
    bankAccountHolderName: "",
    bankAccountNumberMasked: "",
    bankIfscCode: "",
  };
  const payouts = overview?.payouts || [];

  const handleSaveBankAccount = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSavingBank(true);
    try {
      const payload = {
        bankAccountHolderName: bankForm.bankAccountHolderName.trim(),
        bankName: bankForm.bankName.trim(),
        bankIfscCode: bankForm.bankIfscCode.trim().toUpperCase(),
      };
      if (bankForm.bankAccountNumber.trim()) {
        payload.bankAccountNumber = bankForm.bankAccountNumber.trim();
        payload.confirmBankAccountNumber = bankForm.confirmBankAccountNumber.trim();
      }
      const res = await updateVendorBankAccount(token, payload);
      setSuccess(res?.message || "Settlement bank account saved.");
      setEditingBank(false);
      await reloadOverview();
    } catch (err) {
      setError(err.message || "Failed to update bank account.");
    } finally {
      setSavingBank(false);
    }
  };

  const handleRequestPayout = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmittingPayout(true);
    try {
      const res = await requestVendorPayout(token, {
        amount: Number(withdrawForm.amount || 0),
        transferMethod: withdrawForm.transferMethod || payoutMethods[0] || "IMPS",
        notes: withdrawForm.notes.trim(),
      });
      setSuccess(res?.message || "Payout request submitted.");
      setWithdrawForm((prev) => ({ ...prev, amount: "", notes: "" }));
      await reloadOverview();
    } catch (err) {
      setError(err.message || "Unable to submit payout request.");
    } finally {
      setSubmittingPayout(false);
    }
  };

  const handleCancelPayout = async (item) => {
    if (
      !window.confirm(
        `Cancel payout ${item.payoutCode} for ${formatMoney(item.amount, currencySymbol)}? Funds will return to your withdrawable balance.`
      )
    ) {
      return;
    }
    setError("");
    setSuccess("");
    setSubmittingPayout(true);
    try {
      const res = await cancelVendorPayout(token, item.id);
      setSuccess(res?.message || "Payout request cancelled.");
      await reloadOverview();
    } catch (err) {
      setError(err.message || "Unable to cancel payout request.");
    } finally {
      setSubmittingPayout(false);
    }
  };

  const handleExportCsv = () => {
    if (payouts.length === 0) return;
    const headers = [
      "Payout Code",
      "Status",
      "Amount",
      "Method",
      "Bank Name",
      "Account Number",
      "IFSC",
      "UTR Reference",
      "Requested At",
      "Processed At",
    ];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...payouts.map((p) =>
        [
          p.payoutCode,
          p.status,
          p.amount,
          p.transferMethod,
          p.bankSnapshot?.bankName || "",
          p.bankSnapshot?.bankAccountNumberMasked || "",
          p.bankSnapshot?.bankIfscCode || "",
          p.utrReference || "",
          p.requestedAt || "",
          p.processedAt || "",
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `driveindia-payouts-${statusFilter}.csv`;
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
              <Landmark size={14} />
              <span>Bank Transfers, Settlement Balance &amp; Withdrawal Ledger</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Payouts &amp; Bank Account
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Withdraw settled net earnings directly to your verified bank account, track transfer UTRs, and manage settlement banking credentials.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/earnings"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:border-blue-600 hover:text-blue-600"
            >
              <Wallet size={15} />
              <span>Earnings Breakdown</span>
            </Link>
            <button
              type="button"
              disabled={payouts.length === 0}
              onClick={handleExportCsv}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm hover:border-blue-600 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={15} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-800">
                Available to Withdraw
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                <ArrowUpRight size={16} />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-emerald-900">
              {formatMoney(summary.availableForPayout, currencySymbol)}
            </p>
            <p className="mt-1 text-xs text-emerald-800">
              From {formatMoney(summary.settledNetEarnings, currencySymbol)} settled net earnings
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                In Escrow (Active Trips)
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <Clock size={16} />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">
              {formatMoney(summary.escrowNetEarnings, currencySymbol)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Unlocks automatically when trips complete
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Pending Payouts ({summary.pendingCount})
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-600">
                <Send size={16} />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-blue-700">
              {formatMoney(summary.totalPendingPayout, currencySymbol)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Standard SLA: {settlementDays} business days
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Total Settled to Bank ({summary.settledCount})
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                <Landmark size={16} />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">
              {formatMoney(summary.totalPaidOut, currencySymbol)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Completed bank transfers
            </p>
          </div>
        </section>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 inline-flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
            <CheckCircle2 size={15} />
            <span>{success}</span>
          </div>
        )}

        {/* Withdraw + Settlement Bank Account Grid */}
        {!loading && (
          <section className="mb-8 grid gap-6 lg:grid-cols-2">
            {/* Left: Request Withdrawal */}
            <form
              onSubmit={handleRequestPayout}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Withdraw to Bank Account
                  </h2>
                  <p className="text-xs text-slate-500">
                    Minimum withdrawal {formatMoney(minPayout, currencySymbol)} · Settled in{" "}
                    {settlementDays} business days
                  </p>
                </div>
                <button
                  type="button"
                  disabled={summary.availableForPayout <= 0}
                  onClick={() =>
                    setWithdrawForm((p) => ({
                      ...p,
                      amount: String(summary.availableForPayout),
                    }))
                  }
                  className="cursor-pointer rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Use Full Balance
                </button>
              </div>

              {!bankAccount.hasBankAccount && (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
                  <AlertTriangle size={15} className="shrink-0" />
                  <span>
                    Save your settlement bank account on the right before requesting a payout.
                  </span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-800">
                    Withdrawal Amount ({currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={minPayout}
                    max={summary.availableForPayout || undefined}
                    value={withdrawForm.amount}
                    onChange={(e) =>
                      setWithdrawForm((p) => ({ ...p, amount: e.target.value }))
                    }
                    placeholder={String(minPayout)}
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-800">
                    Transfer Rail *
                  </label>
                  <select
                    required
                    value={withdrawForm.transferMethod}
                    onChange={(e) =>
                      setWithdrawForm((p) => ({
                        ...p,
                        transferMethod: e.target.value,
                      }))
                    }
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-600"
                  >
                    {payoutMethods.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-800">
                    Settlement Note (optional)
                  </label>
                  <input
                    type="text"
                    value={withdrawForm.notes}
                    onChange={(e) =>
                      setWithdrawForm((p) => ({ ...p, notes: e.target.value }))
                    }
                    placeholder="e.g., Weekly fleet settlement Dec Week 1"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <Lock size={12} className="text-emerald-600" />
                  <span>
                    Destination:{" "}
                    {bankAccount.hasBankAccount
                      ? `${bankAccount.bankName} (${bankAccount.bankAccountNumberMasked})`
                      : "No bank account saved"}
                  </span>
                </span>
                <button
                  type="submit"
                  disabled={
                    submittingPayout ||
                    !bankAccount.hasBankAccount ||
                    summary.availableForPayout < minPayout
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send size={14} />
                  <span>{submittingPayout ? "Submitting..." : "Request Payout"}</span>
                </button>
              </div>
            </form>

            {/* Right: Settlement Bank Account Card / Editor */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 size={18} className="text-blue-600" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Settlement Bank Account
                    </h2>
                    <p className="text-xs text-slate-500">
                      Encrypted at rest with AES-256-GCM
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setEditingBank((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-600"
                >
                  {editingBank ? (
                    <>
                      <X size={14} />
                      <span>Cancel</span>
                    </>
                  ) : (
                    <>
                      <Edit3 size={14} />
                      <span>{bankAccount.hasBankAccount ? "Update Bank" : "Add Bank"}</span>
                    </>
                  )}
                </button>
              </div>

              {!editingBank ? (
                bankAccount.hasBankAccount ? (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                    <dl className="grid gap-3 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-slate-400">Account Holder Name</dt>
                        <dd className="mt-0.5 font-bold text-slate-900">
                          {bankAccount.bankAccountHolderName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Bank Name</dt>
                        <dd className="mt-0.5 font-bold text-slate-900">
                          {bankAccount.bankName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Account Number</dt>
                        <dd className="mt-0.5 font-bold tracking-wider text-slate-900">
                          {bankAccount.bankAccountNumberMasked}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">IFSC Code</dt>
                        <dd className="mt-0.5 font-bold uppercase text-slate-900">
                          {bankAccount.bankIfscCode}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center">
                    <Landmark size={28} className="mx-auto text-slate-300" />
                    <p className="mt-2 text-xs font-semibold text-slate-700">
                      No bank account added yet
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Click &ldquo;Add Bank&rdquo; above to configure where payouts settle.
                    </p>
                  </div>
                )
              ) : (
                <form onSubmit={handleSaveBankAccount} className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Account Holder Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={bankForm.bankAccountHolderName}
                      onChange={(e) =>
                        setBankForm((p) => ({
                          ...p,
                          bankAccountHolderName: e.target.value,
                        }))
                      }
                      placeholder="Fleet Pvt Ltd"
                      className="h-9 rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-slate-700">Bank Name *</label>
                    <input
                      type="text"
                      required
                      value={bankForm.bankName}
                      onChange={(e) =>
                        setBankForm((p) => ({ ...p, bankName: e.target.value }))
                      }
                      placeholder="HDFC Bank"
                      className="h-9 rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Account Number{" "}
                      {bankAccount.hasBankAccount ? "(leave blank to keep)" : "*"}
                    </label>
                    <input
                      type="password"
                      required={!bankAccount.hasBankAccount}
                      value={bankForm.bankAccountNumber}
                      onChange={(e) =>
                        setBankForm((p) => ({
                          ...p,
                          bankAccountNumber: e.target.value,
                        }))
                      }
                      placeholder="9-18 digit account number"
                      className="h-9 rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Confirm Account Number
                    </label>
                    <input
                      type="text"
                      required={Boolean(bankForm.bankAccountNumber.trim())}
                      value={bankForm.confirmBankAccountNumber}
                      onChange={(e) =>
                        setBankForm((p) => ({
                          ...p,
                          confirmBankAccountNumber: e.target.value,
                        }))
                      }
                      placeholder="Re-enter account number"
                      className="h-9 rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1 sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-700">
                      IFSC Code *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={11}
                      value={bankForm.bankIfscCode}
                      onChange={(e) =>
                        setBankForm((p) => ({
                          ...p,
                          bankIfscCode: e.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="HDFC0001234"
                      className="h-9 rounded-xl border border-slate-200 px-3 text-xs uppercase outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex justify-end gap-2 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={savingBank}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      <Save size={14} />
                      <span>{savingBank ? "Saving..." : "Save Bank Account"}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        )}

        {/* Payout History Section */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Payout History</h2>
              <p className="text-xs text-slate-500">
                Audit trail of all bank withdrawals, transfer modes, and UTR settlement references.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    statusFilter === tab.id
                      ? "bg-blue-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
          ) : payouts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 py-12 text-center text-xs text-slate-500">
              No payout transactions found for this filter yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-3 pr-3 font-semibold">Payout Ref</th>
                    <th className="pb-3 pr-3 font-semibold">Bank Destination</th>
                    <th className="pb-3 pr-3 font-semibold">Method &amp; UTR</th>
                    <th className="pb-3 pr-3 font-semibold">Requested / Settled</th>
                    <th className="pb-3 pr-3 text-right font-semibold">Amount</th>
                    <th className="pb-3 pr-3 font-semibold">Status</th>
                    <th className="pb-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payouts.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <p className="font-bold text-slate-900">{item.payoutCode}</p>
                        {item.notes && (
                          <p className="max-w-[180px] truncate text-[11px] text-slate-500">
                            {item.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-800">
                          {item.bankSnapshot?.bankName || "—"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.bankSnapshot?.bankAccountNumberMasked || ""} ·{" "}
                          {item.bankSnapshot?.bankIfscCode || ""}
                        </p>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-800">{item.transferMethod}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.utrReference ? `UTR: ${item.utrReference}` : "Pending UTR"}
                        </p>
                      </td>
                      <td className="py-3 pr-3 text-slate-600">
                        <p>{formatDateTime(item.requestedAt)}</p>
                        {item.processedAt && (
                          <p className="text-[11px] text-emerald-700">
                            Settled: {formatDateTime(item.processedAt)}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-right font-extrabold text-slate-900">
                        {formatMoney(item.amount, currencySymbol)}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            STATUS_BADGE[item.status] || STATUS_BADGE.requested
                          }`}
                        >
                          {item.status}
                        </span>
                        {item.failureReason && (
                          <p className="mt-0.5 text-[10px] text-red-600">
                            {item.failureReason}
                          </p>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        {item.status === "requested" ? (
                          <button
                            type="button"
                            disabled={submittingPayout}
                            onClick={() => handleCancelPayout(item)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:border-red-300 hover:bg-red-50"
                          >
                            <XCircle size={12} />
                            <span>Cancel</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default VendorPayoutsPage;
