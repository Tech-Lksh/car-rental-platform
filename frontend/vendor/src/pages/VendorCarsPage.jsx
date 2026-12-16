import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Calendar,
  Camera,
  CarFront,
  CheckCircle2,
  Edit3,
  FileText,
  Fuel,
  IndianRupee,
  MapPin,
  PauseCircle,
  PlayCircle,
  Plus,
  Settings2,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Wrench,
  X,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  createVendorVehicle,
  deleteVendorVehicle,
  fetchVendorVehicleConfig,
  fetchVendorVehicles,
  readFileAsImagePayload,
  toggleVendorVehicle,
  updateVendorVehicle,
} from "../services/vendorService";

const CURRENT_YEAR = new Date().getFullYear();

const EMPTY_CAR_FORM = {
  brand: "",
  name: "",
  year: CURRENT_YEAR,
  category: "",
  fuel: "",
  transmission: "",
  seats: 5,
  ac: true,
  registrationNumber: "",
  branchId: "",
  city: "",
  pickupPointsText: "",
  rentalModes: ["self_drive"],
  dailyPrice: "",
  weekendDailyPrice: "",
  weeklyDailyPrice: "",
  withDriverDailyAddon: 0,
  differentDropoffFee: 0,
  securityDeposit: 5000,
  engine: "",
  mileage: "",
  airbags: 2,
  abs: true,
  featuresText: "",
  fuelPolicy: "Same-to-Same Fuel Level",
  extraKmCharge: 12,
  lateReturnPenaltyPerHour: 250,
  minDriverAge: 21,
  smokingAllowed: false,
  petsAllowed: false,
};

function VendorCarsPage({ health }) {
  const { token } = useAuth();
  const [vehicles, setVehicles] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    approved: 0,
    pending: 0,
    rejected: 0,
  });
  const [config, setConfig] = useState({
    currency: { code: "INR", symbol: "₹" },
    categories: [],
    fuelTypes: [],
    transmissions: [],
    rentalModes: [],
    cities: [],
    branches: [],
  });
  const [filters, setFilters] = useState({
    approvalStatus: "",
    isActive: "",
    city: "",
  });
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_CAR_FORM);
  const [existingImages, setExistingImages] = useState([]);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    const queryParams = {};
    if (filters.approvalStatus) queryParams.approvalStatus = filters.approvalStatus;
    if (filters.isActive) queryParams.isActive = filters.isActive;
    if (filters.city) queryParams.city = filters.city;

    Promise.all([
      fetchVendorVehicles(token, queryParams),
      fetchVendorVehicleConfig(token),
    ])
      .then(([vehRes, cfgRes]) => {
        if (!mounted) return;
        const vData = vehRes?.data || {};
        setVehicles(vData.vehicles || []);
        setSummary(
          vData.summary || {
            total: 0,
            active: 0,
            inactive: 0,
            approved: 0,
            pending: 0,
            rejected: 0,
          }
        );
        if (cfgRes?.data) {
          setConfig(cfgRes.data);
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load cars.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, filters]);

  const reloadCars = async (activeFilters = filters) => {
    const queryParams = {};
    if (activeFilters.approvalStatus) {
      queryParams.approvalStatus = activeFilters.approvalStatus;
    }
    if (activeFilters.isActive) queryParams.isActive = activeFilters.isActive;
    if (activeFilters.city) queryParams.city = activeFilters.city;

    const res = await fetchVendorVehicles(token, queryParams);
    const vData = res?.data || {};
    setVehicles(vData.vehicles || []);
    setSummary(
      vData.summary || {
        total: 0,
        active: 0,
        inactive: 0,
        approved: 0,
        pending: 0,
        rejected: 0,
      }
    );
  };

  const openAddForm = () => {
    setEditingId(null);
    setError("");
    setSuccess("");
    const firstBranch = config.branches?.[0];
    setForm({
      ...EMPTY_CAR_FORM,
      category: config.categories?.[0] || "",
      fuel: config.fuelTypes?.[0] || "",
      transmission: config.transmissions?.[0] || "",
      branchId: firstBranch?.id || "",
      city: firstBranch?.city || config.cities?.[0]?.name || "",
      pickupPointsText: (firstBranch?.pickupPoints || []).join(", "),
      rentalModes: config.rentalModes?.[0]?.id
        ? [config.rentalModes[0].id]
        : ["self_drive"],
    });
    setExistingImages([]);
    setUploadedFiles([]);
    setShowForm(true);
  };

  const openEditForm = (car) => {
    setEditingId(car.id);
    setError("");
    setSuccess("");
    setForm({
      brand: car.brand || "",
      name: car.name || "",
      year: car.year || CURRENT_YEAR,
      category: car.category || "",
      fuel: car.fuel || "",
      transmission: car.transmission || "",
      seats: car.seats || 5,
      ac: Boolean(car.ac),
      registrationNumber: car.registrationNumber || "",
      branchId: car.branchId || "",
      city: car.city || "",
      pickupPointsText: (car.pickupPoints || []).join(", "),
      rentalModes: car.rentalModes?.length ? car.rentalModes : ["self_drive"],
      dailyPrice: car.dailyPrice ?? "",
      weekendDailyPrice: car.weekendDailyPrice ?? "",
      weeklyDailyPrice: car.weeklyDailyPrice ?? "",
      withDriverDailyAddon: car.withDriverDailyAddon ?? 0,
      differentDropoffFee: car.differentDropoffFee ?? 0,
      securityDeposit: car.securityDeposit ?? 0,
      engine: car.specifications?.engine || "",
      mileage: car.specifications?.mileage || "",
      airbags: car.specifications?.airbags ?? 2,
      abs: car.specifications?.abs ?? true,
      featuresText: (car.features || []).join(", "),
      fuelPolicy: car.policies?.fuelPolicy || "",
      extraKmCharge: car.policies?.extraKmCharge ?? 0,
      lateReturnPenaltyPerHour: car.policies?.lateReturnPenaltyPerHour ?? 0,
      minDriverAge: car.policies?.minDriverAge ?? 21,
      smokingAllowed: Boolean(car.policies?.smokingAllowed),
      petsAllowed: Boolean(car.policies?.petsAllowed),
    });
    setExistingImages(car.images || []);
    setUploadedFiles([]);
    setShowForm(true);
  };

  const handleBranchSelect = (branchId) => {
    const branch = (config.branches || []).find((b) => b.id === branchId);
    setForm((prev) => ({
      ...prev,
      branchId,
      ...(branch
        ? {
            city: branch.city,
            pickupPointsText: (branch.pickupPoints || []).join(", "),
          }
        : {}),
    }));
  };

  const toggleRentalMode = (modeId) => {
    setForm((prev) => {
      const exists = prev.rentalModes.includes(modeId);
      const next = exists
        ? prev.rentalModes.filter((m) => m !== modeId)
        : [...prev.rentalModes, modeId];
      return {
        ...prev,
        rentalModes: next.length > 0 ? next : [modeId],
      };
    });
  };

  const handleImagePick = async (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;
    setError("");
    try {
      const payloads = await Promise.all(
        files.slice(0, 6).map(async (f) => ({
          name: f.name,
          payload: await readFileAsImagePayload(f),
        }))
      );
      setUploadedFiles((prev) => [...prev, ...payloads].slice(0, 6));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const pickupPoints = form.pickupPointsText
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
      const features = form.featuresText
        .split(",")
        .map((f) => f.trim())
        .filter(Boolean);

      const payload = {
        brand: form.brand.trim(),
        name: form.name.trim(),
        year: Number(form.year),
        category: form.category,
        fuel: form.fuel,
        transmission: form.transmission,
        seats: Number(form.seats),
        ac: Boolean(form.ac),
        registrationNumber: form.registrationNumber.trim().toUpperCase(),
        branchId: form.branchId || "",
        city: form.city,
        pickupPoints,
        rentalModes: form.rentalModes,
        dailyPrice: Number(form.dailyPrice),
        ...(form.weekendDailyPrice !== ""
          ? { weekendDailyPrice: Number(form.weekendDailyPrice) }
          : {}),
        ...(form.weeklyDailyPrice !== ""
          ? { weeklyDailyPrice: Number(form.weeklyDailyPrice) }
          : {}),
        differentDropoffFee: Number(form.differentDropoffFee || 0),
        withDriverDailyAddon: Number(form.withDriverDailyAddon || 0),
        securityDeposit: Number(form.securityDeposit || 0),
        images: existingImages,
        imageFiles: uploadedFiles.map((item) => item.payload),
        specifications: {
          engine: form.engine.trim(),
          mileage: form.mileage.trim(),
          airbags: Number(form.airbags || 2),
          abs: Boolean(form.abs),
        },
        features,
        policies: {
          fuelPolicy: form.fuelPolicy.trim(),
          extraKmCharge: Number(form.extraKmCharge || 0),
          lateReturnPenaltyPerHour: Number(form.lateReturnPenaltyPerHour || 0),
          minDriverAge: Number(form.minDriverAge || 21),
          smokingAllowed: Boolean(form.smokingAllowed),
          petsAllowed: Boolean(form.petsAllowed),
        },
      };

      if (editingId) {
        await updateVendorVehicle(token, editingId, payload);
        setSuccess("Car details updated successfully.");
      } else {
        await createVendorVehicle(token, payload);
        setSuccess("Car added and submitted for admin approval.");
      }
      setShowForm(false);
      setEditingId(null);
      await reloadCars();
    } catch (err) {
      setError(err.message || "Failed to save car.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (carId) => {
    setError("");
    setSuccess("");
    try {
      const res = await toggleVendorVehicle(token, carId);
      setSuccess(res?.message || "Car availability status updated.");
      await reloadCars();
    } catch (err) {
      setError(err.message || "Unable to update car status.");
    }
  };

  const handleDelete = async (car) => {
    if (!window.confirm(`Delete ${car.brand} ${car.name} (${car.year}) from your fleet?`)) {
      return;
    }
    setError("");
    setSuccess("");
    try {
      await deleteVendorVehicle(token, car.id);
      setSuccess(`Deleted ${car.brand} ${car.name}.`);
      await reloadCars();
    } catch (err) {
      setError(err.message || "Unable to delete car.");
    }
  };

  const vendorStatus = config.vendorStatus || {};
  const isVendorApproved =
    !vendorStatus.approvalStatus || vendorStatus.approvalStatus === "approved";

  const currencySymbol = config.currency?.symbol || "₹";

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-7xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <CarFront size={14} />
              <span>Fleet Inventory &amp; Pricing Control</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Car Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Add new cars, edit specifications &amp; INR rates, deactivate temporarily, or remove idle vehicles.
            </p>
          </div>

          <button
            type="button"
            disabled={!isVendorApproved}
            onClick={openAddForm}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={16} />
            <span>Add New Car</span>
          </button>
        </div>

        {!isVendorApproved && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
              <div>
                <p className="font-bold">
                  Vendor Approval Required to Add Car Listings (Current Status:{" "}
                  <span className="uppercase">{vendorStatus.approvalStatus}</span> · KYC:{" "}
                  <span className="uppercase">
                    {String(vendorStatus.kycOverallStatus || "not_submitted").replace(/_/g, " ")}
                  </span>
                  )
                </p>
                <p className="mt-0.5 text-amber-800">
                  {vendorStatus.rejectionReason
                    ? `Admin Note: ${vendorStatus.rejectionReason}`
                    : "Complete Step 2 (Submit KYC & Business Docs) and wait for Admin document verification & vendor approval before adding cars."}
                </p>
              </div>
            </div>
            <Link
              to="/kyc"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
            >
              <ShieldCheck size={14} />
              <span>Go to KYC &amp; Docs</span>
            </Link>
          </div>
        )}

        {/* Summary Strip */}
        <section className="mb-6 grid gap-3 sm:grid-cols-5">
          {[
            { label: "Total Cars", value: summary.total, tone: "text-slate-900" },
            { label: "Active", value: summary.active, tone: "text-emerald-700" },
            { label: "Deactivated", value: summary.inactive, tone: "text-amber-700" },
            { label: "Approved", value: summary.approved, tone: "text-blue-700" },
            { label: "Pending Review", value: summary.pending, tone: "text-indigo-700" },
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

        {/* Add / Edit Car Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mb-8 rounded-2xl border border-blue-200 bg-white p-6 shadow-sm"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingId ? "Edit Car Details" : "Add Car to Fleet"}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Brand *</label>
                <input
                  type="text"
                  required
                  value={form.brand}
                  onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
                  placeholder="Hyundai"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Model Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Creta SX"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Year *</label>
                <input
                  type="number"
                  required
                  min={1995}
                  max={CURRENT_YEAR + 1}
                  value={form.year}
                  onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Registration Plate</label>
                <input
                  type="text"
                  value={form.registrationNumber}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      registrationNumber: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="KA01AB1234"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Category *</label>
                <select
                  required
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                >
                  <option value="">Select Category</option>
                  {config.categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Fuel Type *</label>
                <select
                  required
                  value={form.fuel}
                  onChange={(e) => setForm((p) => ({ ...p, fuel: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                >
                  <option value="">Select Fuel</option>
                  {config.fuelTypes.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Transmission *</label>
                <select
                  required
                  value={form.transmission}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, transmission: e.target.value }))
                  }
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                >
                  <option value="">Select Transmission</option>
                  {config.transmissions.map((tr) => (
                    <option key={tr} value={tr}>
                      {tr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">Seats *</label>
                <input
                  type="number"
                  required
                  min={2}
                  max={12}
                  value={form.seats}
                  onChange={(e) => setForm((p) => ({ ...p, seats: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>

              {config.branches?.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-800">
                    Assigned Branch (Optional)
                  </label>
                  <select
                    value={form.branchId}
                    onChange={(e) => handleBranchSelect(e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                  >
                    <option value="">No Specific Branch</option>
                    {config.branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.branchName} ({b.city})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">City *</label>
                <select
                  required
                  value={form.city}
                  onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                >
                  <option value="">Select City</option>
                  {config.cities.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-800">
                  Pickup Points (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.pickupPointsText}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, pickupPointsText: e.target.value }))
                  }
                  placeholder="BLR Airport, Indiranagar Hub"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>
            </div>

            {/* Pricing */}
            <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Daily Price ({currencySymbol}) *
                </label>
                <input
                  type="number"
                  required
                  min={100}
                  value={form.dailyPrice}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, dailyPrice: e.target.value }))
                  }
                  placeholder="2499"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Weekend Price ({currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.weekendDailyPrice}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, weekendDailyPrice: e.target.value }))
                  }
                  placeholder="Optional"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Security Deposit ({currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.securityDeposit}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, securityDeposit: e.target.value }))
                  }
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Driver Add-on / Day ({currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.withDriverDailyAddon}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, withDriverDailyAddon: e.target.value }))
                  }
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Extra Km Charge ({currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.extraKmCharge}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, extraKmCharge: e.target.value }))
                  }
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>
            </div>

            {/* Rental Modes & Options */}
            <div className="mt-5 flex flex-wrap items-center gap-6 border-t border-slate-100 pt-5 text-xs font-semibold text-slate-700">
              <div className="flex items-center gap-3">
                <span className="text-slate-500">Rental Modes:</span>
                {config.rentalModes.map((mode) => (
                  <label
                    key={mode.id}
                    className="inline-flex cursor-pointer items-center gap-1.5"
                  >
                    <input
                      type="checkbox"
                      checked={form.rentalModes.includes(mode.id)}
                      onChange={() => toggleRentalMode(mode.id)}
                    />
                    <span>{mode.label}</span>
                  </label>
                ))}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.ac}
                  onChange={(e) => setForm((p) => ({ ...p, ac: e.target.checked }))}
                />
                <span>Air Conditioned (AC)</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.abs}
                  onChange={(e) => setForm((p) => ({ ...p, abs: e.target.checked }))}
                />
                <span>ABS Brakes</span>
              </label>
            </div>

            {/* Car Images */}
            <div className="mt-5 border-t border-slate-100 pt-5">
              <label className="mb-2 block text-xs font-semibold text-slate-800">
                Car Photos (JPG, PNG, WebP · Max 2MB each)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:bg-blue-50">
                  <Upload size={15} className="text-blue-600" />
                  <span>Upload Photos</span>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleImagePick}
                  />
                </label>

                {existingImages.map((src, idx) => (
                  <div key={`${src.slice(0, 24)}-${idx}`} className="relative h-14 w-20 overflow-hidden rounded-lg border border-slate-200">
                    <img src={src} alt="Car" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setExistingImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute top-0.5 right-0.5 cursor-pointer rounded-full bg-slate-900/70 p-0.5 text-white"
                    >
                      <X size={10} />
                    </button>
                  </div>
                ))}

                {uploadedFiles.map((file, idx) => (
                  <div key={`${file.name}-${idx}`} className="relative h-14 w-20 overflow-hidden rounded-lg border border-blue-300">
                    <img
                      src={file.payload.dataBase64}
                      alt={file.name}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setUploadedFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute top-0.5 right-0.5 cursor-pointer rounded-full bg-slate-900/70 p-0.5 text-white"
                    >
                      <X size={10} />
                    </button>
                  </div>
                ))}
              </div>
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
                  ? "Saving Car..."
                  : editingId
                  ? "Save Car Changes"
                  : "Add Car to Fleet"}
              </button>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <select
            value={filters.approvalStatus}
            onChange={(e) =>
              setFilters((p) => ({ ...p, approvalStatus: e.target.value }))
            }
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600"
          >
            <option value="">All Approval Statuses</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending Review</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            value={filters.isActive}
            onChange={(e) =>
              setFilters((p) => ({ ...p, isActive: e.target.value }))
            }
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600"
          >
            <option value="">Active &amp; Deactivated</option>
            <option value="true">Active Only</option>
            <option value="false">Deactivated Only</option>
          </select>

          <select
            value={filters.city}
            onChange={(e) => setFilters((p) => ({ ...p, city: e.target.value }))}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600"
          >
            <option value="">All Cities</option>
            {config.cities.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Cars Grid */}
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading fleet vehicles...
          </div>
        ) : vehicles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <CarFront size={34} className="mx-auto mb-2 text-slate-400" />
            <h2 className="text-base font-bold text-slate-900">
              No vehicles match your view
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Add cars to your fleet to make them discoverable to customers after admin approval.
            </p>
            <button
              type="button"
              onClick={openAddForm}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Plus size={15} />
              <span>Add First Car</span>
            </button>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((car) => (
              <div
                key={car.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div>
                  <div className="relative h-40 bg-slate-100">
                    {car.images?.[0] ? (
                      <img
                        src={car.images[0]}
                        alt={`${car.brand} ${car.name}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="grid h-full w-full place-items-center text-slate-400">
                        <CarFront size={38} />
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase shadow-xs ${
                          car.approvalStatus === "approved"
                            ? "bg-emerald-600 text-white"
                            : car.approvalStatus === "rejected"
                            ? "bg-red-600 text-white"
                            : "bg-amber-500 text-white"
                        }`}
                      >
                        {car.approvalStatus}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase shadow-xs ${
                          car.isActive
                            ? "bg-white/95 text-emerald-700"
                            : "bg-slate-800/90 text-white"
                        }`}
                      >
                        {car.isActive ? "Active" : "Deactivated"}
                      </span>
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {car.brand} {car.name} ({car.year})
                        </h3>
                        <p className="text-xs text-slate-500">
                          {car.category}
                          {car.registrationNumber ? ` · ${car.registrationNumber}` : ""}
                        </p>
                      </div>
                      <p className="text-right text-sm font-extrabold text-blue-700">
                        {currencySymbol}
                        {Number(car.dailyPrice || 0).toLocaleString("en-IN")}
                        <span className="block text-[10px] font-medium text-slate-400">
                          / day
                        </span>
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Fuel size={13} className="text-blue-600" />
                        {car.fuel}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Settings2 size={13} className="text-blue-600" />
                        {car.transmission}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users size={13} className="text-blue-600" />
                        {car.seats} Seats
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={13} className="text-blue-600" />
                        {car.city}
                      </span>
                    </div>

                    {car.rejectionReason && (
                      <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                        Rejection reason: {car.rejectionReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => handleToggle(car.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-600"
                  >
                    {car.isActive ? (
                      <>
                        <PauseCircle size={13} />
                        <span>Deactivate</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle size={13} />
                        <span>Activate</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <Link
                      to={`/cars/${car.id}/photos`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:border-indigo-500 hover:bg-indigo-50"
                    >
                      <Camera size={13} />
                      <span>Photos</span>
                    </Link>
                    <Link
                      to={`/cars/${car.id}/documents`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:border-blue-600 hover:bg-blue-50"
                    >
                      <FileText size={13} />
                      <span>Docs</span>
                    </Link>
                    <Link
                      to={`/cars/${car.id}/availability`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:border-emerald-500 hover:bg-emerald-50"
                    >
                      <Calendar size={13} />
                      <span>Dates</span>
                    </Link>
                    <Link
                      to={`/cars/${car.id}/maintenance`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-violet-700 hover:border-violet-500 hover:bg-violet-50"
                    >
                      <Wrench size={13} />
                      <span>Service</span>
                    </Link>
                    <Link
                      to={`/cars/${car.id}/pricing`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:border-amber-500 hover:bg-amber-50"
                    >
                      <IndianRupee size={13} />
                      <span>Rates</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => openEditForm(car)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-600"
                    >
                      <Edit3 size={13} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(car)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:border-red-300 hover:bg-red-50"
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

export default VendorCarsPage;
