import { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  GitBranch,
  MapPin,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  createVendorBranch,
  deleteVendorBranch,
  fetchVendorBranches,
  fetchVendorConfig,
  toggleVendorBranch,
  updateVendorBranch,
} from "../services/vendorService";

const EMPTY_FORM = {
  branchName: "",
  branchCode: "",
  city: "",
  state: "",
  address: "",
  pincode: "",
  landmark: "",
  contactPerson: "",
  contactPhone: "",
  contactEmail: "",
  openTime: "06:00",
  closeTime: "23:00",
  is24Hours: false,
  pickupPointsText: "",
  supportsSelfDrive: true,
  supportsWithDriver: true,
  isPrimary: false,
};

function VendorBranchesPage({ health }) {
  const { token } = useAuth();
  const [branches, setBranches] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    citiesCount: 0,
    cities: [],
  });
  const [config, setConfig] = useState({ cities: [], states: [] });
  const [cityFilter, setCityFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    Promise.all([
      fetchVendorBranches(token, cityFilter ? { city: cityFilter } : undefined),
      fetchVendorConfig(),
    ])
      .then(([branchRes, configRes]) => {
        if (!mounted) return;
        const bData = branchRes?.data || {};
        setBranches(bData.branches || []);
        setSummary(
          bData.summary || {
            total: 0,
            active: 0,
            inactive: 0,
            citiesCount: 0,
            cities: [],
          }
        );
        const cfg = configRes?.data || { cities: [], states: [] };
        setConfig(cfg);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load branches.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, cityFilter]);

  const reloadBranches = async (filterCity = cityFilter) => {
    const res = await fetchVendorBranches(
      token,
      filterCity ? { city: filterCity } : undefined
    );
    const bData = res?.data || {};
    setBranches(bData.branches || []);
    setSummary(
      bData.summary || {
        total: 0,
        active: 0,
        inactive: 0,
        citiesCount: 0,
        cities: [],
      }
    );
  };

  const openCreateForm = () => {
    setEditingId(null);
    setError("");
    setSuccess("");
    setForm({
      ...EMPTY_FORM,
      city: config.cities?.[0]?.name || "",
      state: config.cities?.[0]?.state || config.states?.[0] || "",
    });
    setShowForm(true);
  };

  const openEditForm = (branch) => {
    setEditingId(branch.id);
    setError("");
    setSuccess("");
    setForm({
      branchName: branch.branchName || "",
      branchCode: branch.branchCode || "",
      city: branch.city || "",
      state: branch.state || "",
      address: branch.address || "",
      pincode: branch.pincode || "",
      landmark: branch.landmark || "",
      contactPerson: branch.contactPerson || "",
      contactPhone: branch.contactPhone || "",
      contactEmail: branch.contactEmail || "",
      openTime: branch.operatingHours?.openTime || "06:00",
      closeTime: branch.operatingHours?.closeTime || "23:00",
      is24Hours: Boolean(branch.operatingHours?.is24Hours),
      pickupPointsText: (branch.pickupPoints || []).join(", "),
      supportsSelfDrive: Boolean(branch.supportsSelfDrive),
      supportsWithDriver: Boolean(branch.supportsWithDriver),
      isPrimary: Boolean(branch.isPrimary),
    });
    setShowForm(true);
  };

  const handleCityChange = (selectedCity) => {
    const matched = (config.cities || []).find((c) => c.name === selectedCity);
    setForm((prev) => ({
      ...prev,
      city: selectedCity,
      state: matched?.state || prev.state,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const pickupPoints = form.pickupPointsText
        .split(",")
        .map((pt) => pt.trim())
        .filter(Boolean);

      const payload = {
        branchName: form.branchName.trim(),
        ...(form.branchCode.trim()
          ? { branchCode: form.branchCode.trim().toUpperCase() }
          : {}),
        city: form.city,
        state: form.state,
        address: form.address.trim(),
        pincode: form.pincode.trim(),
        landmark: form.landmark.trim(),
        contactPerson: form.contactPerson.trim(),
        contactPhone: form.contactPhone.trim(),
        contactEmail: form.contactEmail.trim(),
        operatingHours: {
          openTime: form.openTime,
          closeTime: form.closeTime,
          is24Hours: Boolean(form.is24Hours),
        },
        pickupPoints,
        supportsSelfDrive: Boolean(form.supportsSelfDrive),
        supportsWithDriver: Boolean(form.supportsWithDriver),
        isPrimary: Boolean(form.isPrimary),
      };

      if (editingId) {
        await updateVendorBranch(token, editingId, payload);
        setSuccess("Branch updated and pickup locations synced.");
      } else {
        await createVendorBranch(token, payload);
        setSuccess("New rental branch added and pickup locations synced.");
      }
      setShowForm(false);
      setEditingId(null);
      await reloadBranches();
    } catch (err) {
      setError(err.message || "Failed to save branch.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (branchId) => {
    setError("");
    setSuccess("");
    try {
      const res = await toggleVendorBranch(token, branchId);
      setSuccess(res?.message || "Branch status updated.");
      await reloadBranches();
    } catch (err) {
      setError(err.message || "Failed to toggle branch status.");
    }
  };

  const handleDelete = async (branch) => {
    if (!window.confirm(`Delete branch "${branch.branchName}"?`)) return;
    setError("");
    setSuccess("");
    try {
      await deleteVendorBranch(token, branch.id);
      setSuccess(`Deleted branch "${branch.branchName}".`);
      await reloadBranches();
    } catch (err) {
      setError(err.message || "Failed to delete branch.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-7xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <GitBranch size={14} />
              <span>Multi-Location Fleet &amp; Pickup Hubs</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Branch Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage multiple rental locations, pickup counters, operating hours, and branch contacts across cities.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus size={16} />
            <span>Add Rental Branch</span>
          </button>
        </div>

        {/* Summary Strip */}
        <section className="mb-6 grid gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Total Branches</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {summary.total}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Active Locations</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700">
              {summary.active}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Paused Locations</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-700">
              {summary.inactive}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Cities Covered</p>
            <p className="mt-1 text-2xl font-extrabold text-blue-700">
              {summary.citiesCount}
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

        {/* Add / Edit Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mb-8 rounded-2xl border border-blue-200 bg-white p-6 shadow-sm"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingId ? "Edit Rental Branch" : "Create New Rental Branch"}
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
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Branch Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.branchName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, branchName: e.target.value }))
                  }
                  placeholder="Indiranagar 100ft Road Hub"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Branch Code (Optional)
                </label>
                <input
                  type="text"
                  value={form.branchCode}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      branchCode: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Auto-generated if blank"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Operating City *
                </label>
                <select
                  required
                  value={form.city}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                >
                  <option value="">Select City</option>
                  {(config.cities || []).map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  State *
                </label>
                <select
                  required
                  value={form.state}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, state: e.target.value }))
                  }
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                >
                  <option value="">Select State</option>
                  {(config.states || []).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-800">
                  Full Branch Address *
                </label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, address: e.target.value }))
                  }
                  placeholder="Plot 42, 100 Feet Road, Indiranagar"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Pincode *
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={form.pincode}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, pincode: e.target.value }))
                  }
                  placeholder="560038"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Landmark (Optional)
                </label>
                <input
                  type="text"
                  value={form.landmark}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, landmark: e.target.value }))
                  }
                  placeholder="Near Metro Pillar 74"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Branch Manager / Contact *
                </label>
                <input
                  type="text"
                  required
                  value={form.contactPerson}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, contactPerson: e.target.value }))
                  }
                  placeholder="Suresh Nair"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Contact Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={form.contactPhone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, contactPhone: e.target.value }))
                  }
                  placeholder="9876543210"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Branch Email (Optional)
                </label>
                <input
                  type="email"
                  value={form.contactEmail}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, contactEmail: e.target.value }))
                  }
                  placeholder="blr.hub@fleet.in"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Pickup &amp; Drop-off Points (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.pickupPointsText}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, pickupPointsText: e.target.value }))
                  }
                  placeholder="Terminal 1 Counter, Metro Gate 2"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              {!form.is24Hours && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Open Time
                    </label>
                    <input
                      type="time"
                      value={form.openTime}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, openTime: e.target.value }))
                      }
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Close Time
                    </label>
                    <input
                      type="time"
                      value={form.closeTime}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, closeTime: e.target.value }))
                      }
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-5 text-xs font-semibold text-slate-700">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.is24Hours}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, is24Hours: e.target.checked }))
                  }
                />
                <span>Open 24x7</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.supportsSelfDrive}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      supportsSelfDrive: e.target.checked,
                    }))
                  }
                />
                <span>Supports Self Drive</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.supportsWithDriver}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      supportsWithDriver: e.target.checked,
                    }))
                  }
                />
                <span>Supports With Driver</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isPrimary}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, isPrimary: e.target.checked }))
                  }
                />
                <span>Set as Primary Hub</span>
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="h-10 cursor-pointer rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-10 cursor-pointer rounded-xl bg-blue-600 px-5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {saving
                  ? "Saving Branch..."
                  : editingId
                  ? "Update Branch"
                  : "Save Rental Branch"}
              </button>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="br-city-filter" className="text-xs font-semibold text-slate-600">
              Filter by City:
            </label>
            <select
              id="br-city-filter"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600"
            >
              <option value="">All Cities</option>
              {(config.cities || []).map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <span className="text-xs text-slate-500">
            Showing {branches.length} location{branches.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* Branches List */}
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading rental branches...
          </div>
        ) : branches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Building2 size={32} className="mx-auto mb-2 text-slate-400" />
            <h2 className="text-base font-bold text-slate-900">
              No rental branches added yet
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Add your first rental hub or airport counter to publish pickup points for customers.
            </p>
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Plus size={15} />
              <span>Add First Branch</span>
            </button>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {branches.map((branch) => (
              <div
                key={branch.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {branch.branchName}
                        </h3>
                        {branch.isPrimary && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700 ring-1 ring-blue-200">
                            <Star size={10} className="fill-blue-600" />
                            <span>PRIMARY</span>
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-slate-400">
                        Code: {branch.branchCode} · {branch.city}, {branch.state}
                      </p>
                    </div>

                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        branch.isActive
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-amber-200 bg-amber-50 text-amber-700"
                      }`}
                    >
                      {branch.isActive ? "Active" : "Paused"}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2 text-xs text-slate-600">
                    <p className="inline-flex items-start gap-2">
                      <MapPin size={14} className="mt-0.5 shrink-0 text-blue-600" />
                      <span>
                        {branch.address}
                        {branch.landmark ? ` (${branch.landmark})` : ""} — {branch.pincode}
                      </span>
                    </p>
                    <p className="inline-flex items-center gap-2">
                      <Phone size={14} className="shrink-0 text-blue-600" />
                      <span>
                        {branch.contactPerson} · {branch.contactPhone}
                        {branch.contactEmail ? ` · ${branch.contactEmail}` : ""}
                      </span>
                    </p>
                    <p className="inline-flex items-center gap-2">
                      <Clock size={14} className="shrink-0 text-blue-600" />
                      <span>
                        {branch.operatingHours?.is24Hours
                          ? "Open 24x7"
                          : `${branch.operatingHours?.openTime} – ${branch.operatingHours?.closeTime}`}
                      </span>
                    </p>
                  </div>

                  {branch.pickupPoints?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {branch.pickupPoints.map((pt) => (
                        <span
                          key={pt}
                          className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                        >
                          {pt}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex gap-1.5 text-[10px] font-bold uppercase text-slate-500">
                    {branch.supportsSelfDrive && (
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-blue-700">
                        Self Drive
                      </span>
                    )}
                    {branch.supportsWithDriver && (
                      <span className="rounded bg-indigo-50 px-2 py-0.5 text-indigo-700">
                        With Driver
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggle(branch.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-600"
                    >
                      {branch.isActive ? (
                        <>
                          <PauseCircle size={13} />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <PlayCircle size={13} />
                          <span>Activate</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(branch)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-600"
                    >
                      <Edit3 size={13} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(branch)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:border-red-300 hover:bg-red-50"
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default VendorBranchesPage;
