import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Calendar,
  CarFront,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  Gauge,
  IndianRupee,
  Phone,
  PlayCircle,
  Plus,
  Trash2,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  createVehicleMaintenance,
  deleteVehicleMaintenance,
  fetchVehicleMaintenance,
  updateVehicleMaintenance,
  updateVehicleMaintenanceStatus,
} from "../services/vendorService";

const STATUS_TABS = [
  { id: "all", label: "All Records" },
  { id: "scheduled", label: "Scheduled" },
  { id: "in_progress", label: "In Workshop" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

const STATUS_BADGE = {
  scheduled: "border-blue-200 bg-blue-50 text-blue-700",
  in_progress: "border-amber-200 bg-amber-50 text-amber-800",
  completed: "border-emerald-200 bg-emerald-50 text-emerald-700",
  cancelled: "border-slate-200 bg-slate-100 text-slate-600",
};

const PRIORITY_BADGE = {
  low: "border-slate-200 bg-slate-50 text-slate-600",
  medium: "border-blue-200 bg-blue-50 text-blue-700",
  high: "border-amber-200 bg-amber-50 text-amber-800",
  critical: "border-red-200 bg-red-50 text-red-700",
};

function todayIsoDate() {
  return new Date().toISOString().split("T")[0];
}

function formatMoney(amount, symbol = "₹") {
  return `${symbol}${Number(amount || 0).toLocaleString("en-IN")}`;
}

function VendorMaintenancePage({ health }) {
  const { vehicleId: routeVehicleId } = useParams();
  const { token } = useAuth();

  const [records, setRecords] = useState([]);
  const [fleetVehicles, setFleetVehicles] = useState([]);
  const [maintenanceTypes, setMaintenanceTypes] = useState([]);
  const [priorities, setPriorities] = useState([]);
  const [currency, setCurrency] = useState({ code: "INR", symbol: "₹" });
  const [summary, setSummary] = useState({
    totalJobs: 0,
    scheduledCount: 0,
    inProgressCount: 0,
    completedCount: 0,
    cancelledCount: 0,
    activeBlockedCount: 0,
    totalSpend: 0,
    upcomingDueCount: 0,
  });

  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [vehicleFilter, setVehicleFilter] = useState(routeVehicleId || "all");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({});

  const [completeTargetId, setCompleteTargetId] = useState("");
  const [completeForm, setCompleteForm] = useState({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    fetchVehicleMaintenance(token, {
      status: statusFilter,
      priority: priorityFilter,
      vehicleId: vehicleFilter,
    })
      .then((res) => {
        if (!mounted || !res?.data) return;
        setRecords(res.data.records || []);
        setFleetVehicles(res.data.fleetVehicles || []);
        setMaintenanceTypes(res.data.maintenanceTypes || []);
        setPriorities(res.data.maintenancePriorities || []);
        if (res.data.currency) setCurrency(res.data.currency);
        if (res.data.summary) setSummary(res.data.summary);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load vehicle maintenance logs.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, statusFilter, priorityFilter, vehicleFilter]);

  const reloadLogs = async () => {
    const res = await fetchVehicleMaintenance(token, {
      status: statusFilter,
      priority: priorityFilter,
      vehicleId: vehicleFilter,
    });
    if (res?.data) {
      setRecords(res.data.records || []);
      setFleetVehicles(res.data.fleetVehicles || []);
      setMaintenanceTypes(res.data.maintenanceTypes || []);
      setPriorities(res.data.maintenancePriorities || []);
      if (res.data.currency) setCurrency(res.data.currency);
      if (res.data.summary) setSummary(res.data.summary);
    }
  };

  const openCreateForm = () => {
    setError("");
    setSuccess("");
    const today = todayIsoDate();
    const defaultVehicle =
      (vehicleFilter !== "all" && vehicleFilter) || fleetVehicles[0]?.id || "";
    setEditingId(null);
    setForm({
      vehicleId: defaultVehicle,
      serviceTitle: "",
      maintenanceType: maintenanceTypes[0] || "",
      priority: priorities[1] || priorities[0] || "medium",
      status: "scheduled",
      scheduledDate: today,
      expectedEndDate: today,
      odometerKm: "",
      nextServiceDueKm: "",
      nextServiceDueDate: "",
      estimatedCost: "",
      actualCost: "",
      blockVehicleDates: true,
      workshopName: "",
      workshopContactPhone: "",
      invoiceReference: "",
      partsText: "",
      notes: "",
    });
    setShowForm(true);
  };

  const openEditForm = (item) => {
    setError("");
    setSuccess("");
    setEditingId(item.id);
    setForm({
      vehicleId: item.vehicleId || "",
      serviceTitle: item.serviceTitle || "",
      maintenanceType: item.maintenanceType || maintenanceTypes[0] || "",
      priority: item.priority || "medium",
      status: item.status || "scheduled",
      scheduledDate: item.scheduledDate || "",
      expectedEndDate: item.expectedEndDate || "",
      odometerKm: item.odometerKm || "",
      nextServiceDueKm: item.nextServiceDueKm || "",
      nextServiceDueDate: item.nextServiceDueDate || "",
      estimatedCost: item.estimatedCost || "",
      actualCost: item.actualCost || "",
      blockVehicleDates: Boolean(item.blockVehicleDates),
      workshopName: item.workshopName || "",
      workshopContactPhone: item.workshopContactPhone || "",
      invoiceReference: item.invoiceReference || "",
      partsText: (item.partsReplaced || []).join(", "),
      notes: item.notes || "",
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const partsReplaced = String(form.partsText || "")
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);

      const basePayload = {
        serviceTitle: String(form.serviceTitle || "").trim(),
        maintenanceType: form.maintenanceType,
        priority: form.priority,
        scheduledDate: form.scheduledDate,
        expectedEndDate: form.expectedEndDate,
        odometerKm: Number(form.odometerKm || 0),
        nextServiceDueKm: Number(form.nextServiceDueKm || 0),
        nextServiceDueDate: String(form.nextServiceDueDate || "").trim(),
        estimatedCost: Number(form.estimatedCost || 0),
        actualCost: Number(form.actualCost || 0),
        blockVehicleDates: Boolean(form.blockVehicleDates),
        workshopName: String(form.workshopName || "").trim(),
        workshopContactPhone: String(form.workshopContactPhone || "").trim(),
        invoiceReference: String(form.invoiceReference || "").trim(),
        notes: String(form.notes || "").trim(),
        partsReplaced,
      };

      let res;
      if (editingId) {
        res = await updateVehicleMaintenance(token, editingId, basePayload);
      } else {
        res = await createVehicleMaintenance(token, {
          ...basePayload,
          vehicleId: form.vehicleId,
          status: form.status === "in_progress" ? "in_progress" : "scheduled",
        });
      }

      setSuccess(res?.message || "Maintenance job saved.");
      setShowForm(false);
      setEditingId(null);
      await reloadLogs();
    } catch (err) {
      setError(err.message || "Unable to save maintenance record.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (item, nextStatus) => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await updateVehicleMaintenanceStatus(token, item.id, {
        status: nextStatus,
      });
      setSuccess(res?.message || `Status updated to ${nextStatus}.`);
      await reloadLogs();
    } catch (err) {
      setError(err.message || "Unable to update maintenance status.");
    } finally {
      setSaving(false);
    }
  };

  const openCompletePanel = (item) => {
    setError("");
    setSuccess("");
    setCompleteTargetId(item.id);
    setCompleteForm({
      completedDate: todayIsoDate(),
      actualCost: item.actualCost || item.estimatedCost || "",
      odometerKm: item.odometerKm || "",
      nextServiceDueKm: item.nextServiceDueKm || "",
      nextServiceDueDate: item.nextServiceDueDate || "",
      invoiceReference: item.invoiceReference || "",
      partsText: (item.partsReplaced || []).join(", "),
      notes: item.notes || "",
    });
  };

  const handleCompleteSubmit = async (e, maintenanceId) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const partsReplaced = String(completeForm.partsText || "")
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);

      const res = await updateVehicleMaintenanceStatus(token, maintenanceId, {
        status: "completed",
        completedDate: completeForm.completedDate || todayIsoDate(),
        actualCost: Number(completeForm.actualCost || 0),
        odometerKm: Number(completeForm.odometerKm || 0),
        nextServiceDueKm: Number(completeForm.nextServiceDueKm || 0),
        nextServiceDueDate: String(completeForm.nextServiceDueDate || "").trim(),
        invoiceReference: String(completeForm.invoiceReference || "").trim(),
        notes: String(completeForm.notes || "").trim(),
        partsReplaced,
      });
      setSuccess(res?.message || "Maintenance marked completed.");
      setCompleteTargetId("");
      await reloadLogs();
    } catch (err) {
      setError(err.message || "Unable to complete maintenance record.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (
      !window.confirm(
        `Delete "${item.serviceTitle}"? Any linked maintenance calendar block will also be removed.`
      )
    ) {
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await deleteVehicleMaintenance(token, item.id);
      setSuccess(res?.message || "Maintenance record deleted.");
      await reloadLogs();
    } catch (err) {
      setError(err.message || "Unable to delete maintenance record.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-7xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <Wrench size={14} />
              <span>Fleet Servicing, Workshop Logs &amp; Calendar Lock</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Vehicle Maintenance &amp; Servicing
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Schedule periodic service, track workshop expenses &amp; parts, set service due reminders, and automatically lock vehicle booking dates during repairs.
            </p>
          </div>

          <button
            type="button"
            disabled={fleetVehicles.length === 0}
            onClick={openCreateForm}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={16} />
            <span>Schedule Servicing</span>
          </button>
        </div>

        {/* KPI Cards */}
        <section className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "Scheduled", value: summary.scheduledCount, tone: "text-blue-700" },
            { label: "In Workshop", value: summary.inProgressCount, tone: "text-amber-700" },
            { label: "Calendar Blocked", value: summary.activeBlockedCount, tone: "text-indigo-700" },
            { label: "Completed Jobs", value: summary.completedCount, tone: "text-emerald-700" },
            {
              label: "Total Service Spend",
              value: formatMoney(summary.totalSpend, currency.symbol),
              tone: "text-slate-900",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
              <p className={`mt-1 text-2xl font-extrabold ${stat.tone}`}>{stat.value}</p>
            </div>
          ))}
        </section>

        {summary.upcomingDueCount > 0 && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
            <AlertTriangle size={15} className="shrink-0" />
            <span>
              {summary.upcomingDueCount} vehicle service due reminder
              {summary.upcomingDueCount > 1 ? "s" : ""} coming up within the next 14 days.
            </span>
          </div>
        )}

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

        {/* Schedule / Edit Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mb-8 rounded-2xl border border-blue-200 bg-white p-6 shadow-sm"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingId ? "Edit Maintenance Job" : "Schedule Vehicle Servicing / Maintenance"}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {!editingId && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-800">Vehicle *</label>
                  <select
                    required
                    value={form.vehicleId}
                    onChange={(e) => setForm((p) => ({ ...p, vehicleId: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                  >
                    <option value="">Select fleet car</option>
                    {fleetVehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.brand} {v.name} ({v.year})
                        {v.registrationNumber ? ` · ${v.registrationNumber}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Service Title *</label>
                <input
                  type="text"
                  required
                  value={form.serviceTitle}
                  onChange={(e) => setForm((p) => ({ ...p, serviceTitle: e.target.value }))}
                  placeholder="20,000 km Major Service"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Maintenance Type *</label>
                <select
                  required
                  value={form.maintenanceType}
                  onChange={(e) => setForm((p) => ({ ...p, maintenanceType: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                >
                  <option value="">Select type</option>
                  {maintenanceTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Priority *</label>
                <select
                  required
                  value={form.priority}
                  onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm capitalize outline-none focus:border-blue-600"
                >
                  {priorities.map((pr) => (
                    <option key={pr} value={pr}>
                      {pr}
                    </option>
                  ))}
                </select>
              </div>

              {!editingId && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-800">Initial Stage</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                  >
                    <option value="scheduled">Scheduled (Upcoming)</option>
                    <option value="in_progress">In Workshop Now</option>
                  </select>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Service Start Date *
                </label>
                <input
                  type="date"
                  required
                  value={form.scheduledDate}
                  onChange={(e) => setForm((p) => ({ ...p, scheduledDate: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Expected Ready Date *
                </label>
                <input
                  type="date"
                  required
                  min={form.scheduledDate || undefined}
                  value={form.expectedEndDate}
                  onChange={(e) => setForm((p) => ({ ...p, expectedEndDate: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Current Odometer (km)</label>
                <input
                  type="number"
                  min={0}
                  value={form.odometerKm}
                  onChange={(e) => setForm((p) => ({ ...p, odometerKm: e.target.value }))}
                  placeholder="24500"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Estimated Cost ({currency.symbol})
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.estimatedCost}
                  onChange={(e) => setForm((p) => ({ ...p, estimatedCost: e.target.value }))}
                  placeholder="4500"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Workshop / Service Center
                </label>
                <input
                  type="text"
                  value={form.workshopName}
                  onChange={(e) => setForm((p) => ({ ...p, workshopName: e.target.value }))}
                  placeholder="Bosch Car Service Hub"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Workshop Phone (10-digit)
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={form.workshopContactPhone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, workshopContactPhone: e.target.value }))
                  }
                  placeholder="9876543210"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Next Service Due (km)</label>
                <input
                  type="number"
                  min={0}
                  value={form.nextServiceDueKm}
                  onChange={(e) => setForm((p) => ({ ...p, nextServiceDueKm: e.target.value }))}
                  placeholder="34500"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Next Service Due Date</label>
                <input
                  type="date"
                  value={form.nextServiceDueDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, nextServiceDueDate: e.target.value }))
                  }
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Invoice / Job Card Ref</label>
                <input
                  type="text"
                  value={form.invoiceReference}
                  onChange={(e) => setForm((p) => ({ ...p, invoiceReference: e.target.value }))}
                  placeholder="INV-SVC-2026-014"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-800">
                  Parts Replaced / Checklist (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.partsText}
                  onChange={(e) => setForm((p) => ({ ...p, partsText: e.target.value }))}
                  placeholder="Engine Oil 5W30, Oil Filter, Air Filter, Cabin AC Filter"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
                <label className="text-xs font-semibold text-slate-800">Workshop Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Check front left suspension rattle & top up coolant..."
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={Boolean(form.blockVehicleDates)}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, blockVehicleDates: e.target.checked }))
                  }
                  className="h-4 w-4 rounded accent-blue-600"
                />
                <span>
                  Automatically mark dates as <strong className="text-blue-700">Maintenance</strong> on the Car Availability Calendar (prevents customer bookings)
                </span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="cursor-pointer rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Schedule Maintenance"}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <section className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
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

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
            >
              <option value="all">All Fleet Vehicles</option>
              {fleetVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.brand} {v.name} {v.registrationNumber ? `(${v.registrationNumber})` : ""}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold capitalize text-slate-700 outline-none focus:border-blue-600"
            >
              <option value="all">All Priorities</option>
              {priorities.map((pr) => (
                <option key={pr} value={pr}>
                  {pr} Priority
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Records List */}
        {loading ? (
          <div className="grid gap-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : records.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <Wrench size={34} className="mx-auto text-slate-300" />
            <h2 className="mt-3 text-base font-bold text-slate-800">
              No maintenance jobs found
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
              {fleetVehicles.length === 0
                ? "Add a vehicle in Car Management first to schedule servicing and workshop logs."
                : "Schedule a periodic service, tyre check, or repair job to track expenses and block calendar dates."}
            </p>
            {fleetVehicles.length > 0 && (
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Plus size={15} />
                <span>Schedule First Service</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4">
            {records.map((item) => {
              const vehicle = item.vehicle;
              const isCompleting = completeTargetId === item.id;

              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                            STATUS_BADGE[item.status] || STATUS_BADGE.scheduled
                          }`}
                        >
                          {item.status.replace("_", " ")}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                            PRIORITY_BADGE[item.priority] || PRIORITY_BADGE.medium
                          }`}
                        >
                          {item.priority}
                        </span>
                        {item.availabilityBlockId && (
                          <Link
                            to={`/cars/${item.vehicleId}/availability`}
                            className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                          >
                            <Calendar size={11} />
                            <span>Calendar Locked</span>
                          </Link>
                        )}
                      </div>

                      <h3 className="mt-2 text-base font-extrabold text-slate-900">
                        {item.serviceTitle}
                      </h3>
                      <p className="text-xs font-semibold text-blue-700">
                        {item.maintenanceType}
                      </p>

                      {vehicle && (
                        <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                          <CarFront size={13} className="text-slate-400" />
                          <span>
                            {vehicle.brand} {vehicle.name} ({vehicle.year})
                            {vehicle.registrationNumber
                              ? ` · ${vehicle.registrationNumber}`
                              : ""}
                            {vehicle.city ? ` · ${vehicle.city}` : ""}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="text-right text-xs">
                      <p className="font-semibold text-slate-500">
                        {item.status === "completed" ? "Final Service Cost" : "Estimated Cost"}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-0.5 text-lg font-extrabold text-slate-900">
                        <IndianRupee size={15} className="text-slate-500" />
                        <span>
                          {Number(
                            item.status === "completed"
                              ? item.actualCost || item.estimatedCost
                              : item.estimatedCost
                          ).toLocaleString("en-IN")}
                        </span>
                      </p>
                      {item.invoiceReference && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                          <FileText size={11} />
                          <span>Ref: {item.invoiceReference}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="flex items-center gap-2">
                      <Clock size={14} className="shrink-0 text-blue-600" />
                      <div>
                        <p className="text-[11px] font-semibold text-slate-400">
                          Service Window
                        </p>
                        <p className="font-bold text-slate-800">
                          {item.scheduledDate} → {item.expectedEndDate}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Gauge size={14} className="shrink-0 text-emerald-600" />
                      <div>
                        <p className="text-[11px] font-semibold text-slate-400">Odometer</p>
                        <p className="font-bold text-slate-800">
                          {item.odometerKm ? `${item.odometerKm.toLocaleString("en-IN")} km` : "—"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Wrench size={14} className="shrink-0 text-amber-600" />
                      <div>
                        <p className="text-[11px] font-semibold text-slate-400">Workshop</p>
                        <p className="font-bold text-slate-800">
                          {item.workshopName || "In-house Garage"}
                        </p>
                        {item.workshopContactPhone && (
                          <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                            <Phone size={10} />
                            <span>{item.workshopContactPhone}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Calendar size={14} className="shrink-0 text-indigo-600" />
                      <div>
                        <p className="text-[11px] font-semibold text-slate-400">
                          Next Service Due
                        </p>
                        <p className="font-bold text-slate-800">
                          {item.nextServiceDueDate || "Not set"}
                          {item.nextServiceDueKm
                            ? ` · ${item.nextServiceDueKm.toLocaleString("en-IN")} km`
                            : ""}
                        </p>
                      </div>
                    </div>
                  </div>

                  {item.partsReplaced?.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Parts / Items:
                      </span>
                      {item.partsReplaced.map((part) => (
                        <span
                          key={part}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                        >
                          {part}
                        </span>
                      ))}
                    </div>
                  )}

                  {item.notes && (
                    <p className="mt-2.5 text-xs text-slate-600">
                      <strong className="font-semibold text-slate-800">Notes:</strong>{" "}
                      {item.notes}
                    </p>
                  )}

                  {/* Inline Completion Settlement Bar */}
                  {isCompleting && (
                    <form
                      onSubmit={(e) => handleCompleteSubmit(e, item.id)}
                      className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <h4 className="text-xs font-extrabold text-emerald-900">
                          Complete Servicing &amp; Release Vehicle Calendar Block
                        </h4>
                        <button
                          type="button"
                          onClick={() => setCompleteTargetId("")}
                          className="cursor-pointer text-xs font-semibold text-slate-500 hover:text-slate-800"
                        >
                          Close
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <label className="text-[11px] font-semibold text-slate-700">
                            Completed Date
                          </label>
                          <input
                            type="date"
                            required
                            value={completeForm.completedDate}
                            onChange={(e) =>
                              setCompleteForm((p) => ({
                                ...p,
                                completedDate: e.target.value,
                              }))
                            }
                            className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-emerald-600"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-700">
                            Final Invoice Cost ({currency.symbol})
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={completeForm.actualCost}
                            onChange={(e) =>
                              setCompleteForm((p) => ({ ...p, actualCost: e.target.value }))
                            }
                            className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-emerald-600"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-700">
                            Odometer at Release (km)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={completeForm.odometerKm}
                            onChange={(e) =>
                              setCompleteForm((p) => ({ ...p, odometerKm: e.target.value }))
                            }
                            className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-emerald-600"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-700">
                            Invoice Reference
                          </label>
                          <input
                            type="text"
                            value={completeForm.invoiceReference}
                            onChange={(e) =>
                              setCompleteForm((p) => ({
                                ...p,
                                invoiceReference: e.target.value,
                              }))
                            }
                            placeholder="INV-2026-889"
                            className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-emerald-600"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-700">
                            Next Due Date
                          </label>
                          <input
                            type="date"
                            value={completeForm.nextServiceDueDate}
                            onChange={(e) =>
                              setCompleteForm((p) => ({
                                ...p,
                                nextServiceDueDate: e.target.value,
                              }))
                            }
                            className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-emerald-600"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-700">
                            Next Due Odometer (km)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={completeForm.nextServiceDueKm}
                            onChange={(e) =>
                              setCompleteForm((p) => ({
                                ...p,
                                nextServiceDueKm: e.target.value,
                              }))
                            }
                            className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-emerald-600"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Parts Replaced (comma-separated)
                          </label>
                          <input
                            type="text"
                            value={completeForm.partsText}
                            onChange={(e) =>
                              setCompleteForm((p) => ({ ...p, partsText: e.target.value }))
                            }
                            className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-emerald-600"
                          />
                        </div>
                      </div>
                      <div className="mt-3 flex justify-end gap-2">
                        <button
                          type="submit"
                          disabled={saving}
                          className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {saving ? "Completing..." : "Mark Completed & Release Car"}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Footer Actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.status === "scheduled" && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleQuickStatus(item, "in_progress")}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                        >
                          <PlayCircle size={13} />
                          <span>Start Workshop Job</span>
                        </button>
                      )}

                      {(item.status === "scheduled" || item.status === "in_progress") && (
                        <>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => openCompletePanel(item)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 size={13} />
                            <span>Complete &amp; Release Car</span>
                          </button>

                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleQuickStatus(item, "cancelled")}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-red-300 hover:text-red-600"
                          >
                            <XCircle size={13} />
                            <span>Cancel Job</span>
                          </button>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-600"
                      >
                        <Edit3 size={13} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDelete(item)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:border-red-300 hover:bg-red-50"
                      >
                        <Trash2 size={13} />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default VendorMaintenancePage;
