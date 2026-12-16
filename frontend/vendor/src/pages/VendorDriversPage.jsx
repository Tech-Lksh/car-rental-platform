import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Edit3,
  FileCheck2,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  createVendorDriver,
  deleteVendorDriver,
  fetchVendorDriverConfig,
  fetchVendorDrivers,
  readFileAsImagePayload,
  toggleVendorDriverAvailability,
  updateVendorDriver,
} from "../services/vendorService";

const TODAY_ISO = new Date().toISOString().split("T")[0];

const EMPTY_DRIVER_FORM = {
  fullName: "",
  phone: "",
  licenseNumber: "",
  licenseExpiryDate: "",
  issuingState: "",
  address: "",
  experienceYears: 2,
  languages: ["Hindi", "English"],
};

const VERIFY_BADGE = {
  approved: {
    cls: "border-emerald-200 bg-emerald-50 text-emerald-700",
    label: "Admin Verified",
    Icon: BadgeCheck,
  },
  pending: {
    cls: "border-amber-200 bg-amber-50 text-amber-700",
    label: "Pending Verification",
    Icon: Clock,
  },
  rejected: {
    cls: "border-red-200 bg-red-50 text-red-700",
    label: "Rejected",
    Icon: AlertTriangle,
  },
};

function VendorDriversPage({ health }) {
  const { token } = useAuth();
  const [drivers, setDrivers] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    approved: 0,
    pending: 0,
    rejected: 0,
    available: 0,
  });
  const [config, setConfig] = useState({
    issuingStates: [],
    languages: [],
  });
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingDriver, setEditingDriver] = useState(null);
  const [form, setForm] = useState(EMPTY_DRIVER_FORM);
  const [uploads, setUploads] = useState({});
  const [fileLabels, setFileLabels] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    Promise.all([
      fetchVendorDrivers(token, statusFilter),
      fetchVendorDriverConfig(token),
    ])
      .then(([listRes, cfgRes]) => {
        if (!mounted) return;
        setDrivers(listRes?.data || []);
        if (listRes?.meta?.summary) {
          setSummary(listRes.meta.summary);
        }
        if (cfgRes?.data) {
          setConfig(cfgRes.data);
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load drivers.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, statusFilter]);

  const reloadDrivers = async (filter = statusFilter) => {
    const res = await fetchVendorDrivers(token, filter);
    setDrivers(res?.data || []);
    if (res?.meta?.summary) {
      setSummary(res.meta.summary);
    }
  };

  const openAddForm = () => {
    setEditingDriver(null);
    setError("");
    setSuccess("");
    setForm({
      ...EMPTY_DRIVER_FORM,
      issuingState: config.issuingStates?.[0] || "",
      languages: config.languages?.slice(0, 2) || [],
    });
    setUploads({});
    setFileLabels({});
    setShowForm(true);
  };

  const openEditForm = (driver) => {
    setEditingDriver(driver);
    setError("");
    setSuccess("");
    setForm({
      fullName: driver.fullName || "",
      phone: driver.phone || "",
      licenseNumber: driver.licenseNumber || "",
      licenseExpiryDate: driver.licenseExpiryDate || "",
      issuingState: driver.issuingState || "",
      address: driver.address || "",
      experienceYears: driver.experienceYears ?? 1,
      languages: driver.languages || [],
    });
    setUploads({});
    setFileLabels({});
    setShowForm(true);
  };

  const toggleLanguage = (lang) => {
    setForm((prev) => {
      const exists = prev.languages.includes(lang);
      return {
        ...prev,
        languages: exists
          ? prev.languages.filter((l) => l !== lang)
          : [...prev.languages, lang],
      };
    });
  };

  const handleFilePick = async (field, event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const payload = await readFileAsImagePayload(file);
      setUploads((prev) => ({ ...prev, [field]: payload }));
      setFileLabels((prev) => ({ ...prev, [field]: file.name }));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!editingDriver) {
      if (!uploads.licenseFrontImage) {
        setError("Driving Licence front image is required.");
        return;
      }
      if (!uploads.aadhaarOrIdImage) {
        setError("Aadhaar / Government ID proof image is required.");
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        licenseNumber: form.licenseNumber.trim().toUpperCase(),
        licenseExpiryDate: form.licenseExpiryDate,
        issuingState: form.issuingState,
        address: form.address.trim(),
        experienceYears: Number(form.experienceYears || 0),
        languages: form.languages,
        ...uploads,
      };

      if (editingDriver) {
        await updateVendorDriver(token, editingDriver.id, payload);
        setSuccess("Driver details updated successfully.");
      } else {
        await createVendorDriver(token, payload);
        setSuccess(
          "Driver added and submitted for admin verification before trip assignment."
        );
      }

      setShowForm(false);
      setEditingDriver(null);
      await reloadDrivers();
    } catch (err) {
      setError(err.message || "Failed to save driver.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (driverId) => {
    setError("");
    setSuccess("");
    try {
      const res = await toggleVendorDriverAvailability(token, driverId);
      setSuccess(res?.message || "Driver availability updated.");
      await reloadDrivers();
    } catch (err) {
      setError(err.message || "Unable to update driver availability.");
    }
  };

  const handleDelete = async (driver) => {
    if (!window.confirm(`Remove driver "${driver.fullName}" from your roster?`)) {
      return;
    }
    setError("");
    setSuccess("");
    try {
      await deleteVendorDriver(token, driver.id);
      setSuccess(`Removed ${driver.fullName} from your driver roster.`);
      await reloadDrivers();
    } catch (err) {
      setError(err.message || "Unable to delete driver.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-7xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <UserCheck size={14} />
              <span>Chauffeur Roster &amp; Admin DL Verification</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Driver Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Add chauffeurs with encrypted DL &amp; Aadhaar/ID verification documents, track admin approval, and manage trip availability for With Driver bookings.
            </p>
          </div>

          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus size={16} />
            <span>Add Driver</span>
          </button>
        </div>

        {/* KPI Summary Strip */}
        <section className="mb-6 grid gap-3 sm:grid-cols-5">
          {[
            { label: "Total Drivers", value: summary.total, tone: "text-slate-900" },
            { label: "Admin Verified", value: summary.approved, tone: "text-emerald-700" },
            { label: "Pending Review", value: summary.pending, tone: "text-amber-700" },
            { label: "Available Now", value: summary.available, tone: "text-blue-700" },
            { label: "Rejected", value: summary.rejected, tone: "text-red-700" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
              <p className={`mt-1 text-2xl font-extrabold ${stat.tone}`}>
                {stat.value}
              </p>
            </div>
          ))}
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

        {/* Add / Edit Driver Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mb-8 rounded-2xl border border-blue-200 bg-white p-6 shadow-sm"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingDriver
                  ? `Edit Driver — ${editingDriver.fullName}`
                  : "Register New Driver"}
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
                  Driver Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, fullName: e.target.value }))
                  }
                  placeholder="Ramesh Kumar"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, phone: e.target.value }))
                  }
                  placeholder="9876543210"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Experience (Years) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={60}
                  value={form.experienceYears}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, experienceYears: e.target.value }))
                  }
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Driving Licence Number *
                </label>
                <input
                  type="text"
                  required
                  value={form.licenseNumber}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      licenseNumber: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="KA0120190012345"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  DL Expiry Date *
                </label>
                <input
                  type="date"
                  required
                  min={TODAY_ISO}
                  value={form.licenseExpiryDate}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      licenseExpiryDate: e.target.value,
                    }))
                  }
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  DL Issuing State *
                </label>
                <select
                  required
                  value={form.issuingState}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, issuingState: e.target.value }))
                  }
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                >
                  <option value="">Select State</option>
                  {(config.issuingStates || []).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
                <label className="text-xs font-semibold text-slate-800">
                  Residential Address (Optional)
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, address: e.target.value }))
                  }
                  placeholder="Street, Locality, City"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>
            </div>

            {/* Languages */}
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold text-slate-800">
                Spoken Languages
              </p>
              <div className="flex flex-wrap gap-2">
                {(config.languages || []).map((lang) => {
                  const active = form.languages.includes(lang);
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => toggleLanguage(lang)}
                      className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        active
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-400"
                      }`}
                    >
                      {lang}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Encrypted Photo & Document Uploads */}
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  key: "photo",
                  label: "Driver Photo (Optional)",
                  existing: Boolean(editingDriver?.photo),
                },
                {
                  key: "licenseFrontImage",
                  label: editingDriver
                    ? "DL Front Image"
                    : "DL Front Image *",
                  existing: Boolean(editingDriver?.licenseFrontImage),
                },
                {
                  key: "licenseBackImage",
                  label: "DL Back Image (Optional)",
                  existing: Boolean(editingDriver?.licenseBackImage),
                },
                {
                  key: "aadhaarOrIdImage",
                  label: editingDriver
                    ? "Aadhaar / ID Proof"
                    : "Aadhaar / ID Proof *",
                  existing: Boolean(editingDriver?.aadhaarOrIdImage),
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-blue-500 hover:bg-blue-50/40"
                >
                  <Upload size={16} className="mb-1 text-blue-600" />
                  <span className="text-xs font-bold text-slate-800">
                    {item.label}
                  </span>
                  <span className="mt-1 text-[11px] text-slate-500">
                    {fileLabels[item.key] ||
                      (item.existing
                        ? "Already uploaded (click to replace)"
                        : "JPG, PNG, WebP (Max 2MB)")}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleFilePick(item.key, e)}
                  />
                </label>
              ))}
            </div>

            <div className="mt-6 flex justify-end gap-2">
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
                  ? "Encrypting & Saving..."
                  : editingDriver
                  ? "Save Driver Changes"
                  : "Submit Driver for Verification"}
              </button>
            </div>
          </form>
        )}

        {/* Filter Tabs */}
        <div className="mb-5 flex flex-wrap gap-2">
          {[
            { id: "all", label: "All Drivers" },
            { id: "approved", label: "Verified" },
            { id: "pending", label: "Pending Review" },
            { id: "rejected", label: "Rejected" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
                statusFilter === tab.id
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-blue-600"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Driver Roster Grid */}
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading encrypted driver roster...
          </div>
        ) : drivers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Users size={34} className="mx-auto mb-2 text-slate-400" />
            <h2 className="text-base font-bold text-slate-900">
              No drivers registered yet
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Add verified chauffeurs so you can assign them to With Driver customer bookings.
            </p>
            <button
              type="button"
              onClick={openAddForm}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Plus size={15} />
              <span>Add First Driver</span>
            </button>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {drivers.map((driver) => {
              const badge =
                VERIFY_BADGE[driver.verificationStatus] || VERIFY_BADGE.pending;
              const BadgeIcon = badge.Icon;
              return (
                <div
                  key={driver.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {driver.photo ? (
                          <img
                            src={driver.photo}
                            alt={driver.fullName}
                            className="h-12 w-12 rounded-full border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="grid h-12 w-12 place-items-center rounded-full bg-blue-50 text-blue-600">
                            <UserCheck size={20} />
                          </div>
                        )}
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
                            {driver.fullName}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {driver.experienceYears} yrs exp · {driver.issuingState}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          driver.isAvailable
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
                        }`}
                      >
                        {driver.isAvailable ? "Available" : "Unavailable"}
                      </span>
                    </div>

                    <div className="mb-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}
                      >
                        <BadgeIcon size={12} />
                        <span>{badge.label}</span>
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5 text-xs text-slate-600">
                      <p className="inline-flex items-center gap-2">
                        <Phone size={13} className="text-blue-600" />
                        <span>{driver.phone}</span>
                      </p>
                      <p className="inline-flex items-center gap-2">
                        <FileCheck2 size={13} className="text-blue-600" />
                        <span>
                          DL: <strong className="text-slate-800">{driver.licenseNumber}</strong> · Exp:{" "}
                          <span
                            className={
                              driver.licenseValid
                                ? "text-emerald-700 font-semibold"
                                : "text-red-600 font-semibold"
                            }
                          >
                            {driver.licenseExpiryDate}
                          </span>
                        </span>
                      </p>
                    </div>

                    {driver.languages?.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {driver.languages.map((lang) => (
                          <span
                            key={lang}
                            className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                          >
                            {lang}
                          </span>
                        ))}
                      </div>
                    )}

                    {driver.rejectionReason && (
                      <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                        Rejection reason: {driver.rejectionReason}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => handleToggleAvailability(driver.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-600"
                    >
                      {driver.isAvailable ? (
                        <>
                          <PauseCircle size={13} />
                          <span>Set Unavailable</span>
                        </>
                      ) : (
                        <>
                          <PlayCircle size={13} />
                          <span>Set Available</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditForm(driver)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-600"
                      >
                        <Edit3 size={13} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(driver)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:border-red-300 hover:bg-red-50"
                      >
                        <Trash2 size={13} />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default VendorDriversPage;
