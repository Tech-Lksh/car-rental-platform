import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  CarFront,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  fetchCarDocuments,
  fetchFleetDocuments,
  readFileAsImagePayload,
  submitCarDocuments,
} from "../services/vendorService";

const STATUS_BADGE = {
  not_submitted: "border-slate-200 bg-slate-100 text-slate-600",
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  under_review: "border-blue-200 bg-blue-50 text-blue-700",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rejected: "border-red-200 bg-red-50 text-red-700",
  not_applicable: "border-slate-200 bg-slate-100 text-slate-600",
};

function DocStatusPill({ status }) {
  const label = String(status || "not_submitted").replace(/_/g, " ");
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
        STATUS_BADGE[status] || STATUS_BADGE.pending
      }`}
    >
      {status === "approved" ? (
        <CheckCircle2 size={11} />
      ) : status === "rejected" ? (
        <AlertTriangle size={11} />
      ) : (
        <Clock size={11} />
      )}
      <span>{label}</span>
    </span>
  );
}

const EMPTY_DOC_FORM = {
  rcNumber: "",
  rcOwnerName: "",
  rcIssueDate: "",
  rcExpiryDate: "",
  insuranceProvider: "",
  insurancePolicyNumber: "",
  insuranceType: "",
  insuranceStartDate: "",
  insuranceExpiryDate: "",
  permitType: "",
  permitNumber: "",
  permitExpiryDate: "",
  pucNumber: "",
  pucExpiryDate: "",
};

function VendorCarDocumentsPage({ health }) {
  const { token } = useAuth();
  const { vehicleId: routeVehicleId } = useParams();
  const navigate = useNavigate();

  const [fleetItems, setFleetItems] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState(
    routeVehicleId || ""
  );
  const [selectedCar, setSelectedCar] = useState(null);
  const [docRecord, setDocRecord] = useState(null);
  const [docConfig, setDocConfig] = useState({
    insuranceTypes: [],
    permitTypes: [],
  });
  const [form, setForm] = useState(EMPTY_DOC_FORM);
  const [uploads, setUploads] = useState({});
  const [fileLabels, setFileLabels] = useState({});
  const [loadingList, setLoadingList] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    fetchFleetDocuments(token)
      .then((res) => {
        if (!mounted || !res?.data) return;
        const items = res.data.items || [];
        setFleetItems(items);
        if (res.data.config) {
          setDocConfig(res.data.config);
        }
        const initialId =
          routeVehicleId || items?.[0]?.vehicle?.id || "";
        setSelectedVehicleId(initialId);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load fleet documents.");
      })
      .finally(() => {
        if (mounted) setLoadingList(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, routeVehicleId]);

  useEffect(() => {
    if (!token || !selectedVehicleId) return undefined;
    let mounted = true;

    fetchCarDocuments(token, selectedVehicleId)
      .then((res) => {
        if (!mounted || !res?.data) return;
        const { vehicle, documents, config } = res.data;
        setSelectedCar(vehicle);
        setDocRecord(documents);
        if (config) setDocConfig(config);

        setForm({
          rcNumber:
            documents?.rcNumber || vehicle?.registrationNumber || "",
          rcOwnerName: documents?.rcOwnerName || "",
          rcIssueDate: documents?.rcIssueDate || "",
          rcExpiryDate: documents?.rcExpiryDate || "",
          insuranceProvider: documents?.insuranceProvider || "",
          insurancePolicyNumber: documents?.insurancePolicyNumber || "",
          insuranceType:
            documents?.insuranceType || config?.insuranceTypes?.[0] || "",
          insuranceStartDate: documents?.insuranceStartDate || "",
          insuranceExpiryDate: documents?.insuranceExpiryDate || "",
          permitType:
            documents?.permitType || config?.permitTypes?.[0] || "",
          permitNumber: documents?.permitNumber || "",
          permitExpiryDate: documents?.permitExpiryDate || "",
          pucNumber: documents?.pucNumber || "",
          pucExpiryDate: documents?.pucExpiryDate || "",
        });
        setUploads({});
        setFileLabels({});
        setError("");
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load car documents.");
      });

    return () => {
      mounted = false;
    };
  }, [token, selectedVehicleId]);

  const handleSelectVehicle = (id) => {
    setError("");
    setSuccess("");
    setSelectedVehicleId(id);
    navigate(`/cars/${id}/documents`, { replace: true });
  };

  const loadingCar = Boolean(
    selectedVehicleId && selectedCar?.id !== selectedVehicleId && !error
  );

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
    if (!selectedVehicleId) return;
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const payload = {
        rcNumber: form.rcNumber.trim().toUpperCase(),
        rcOwnerName: form.rcOwnerName.trim(),
        rcIssueDate: form.rcIssueDate,
        rcExpiryDate: form.rcExpiryDate,
        insuranceProvider: form.insuranceProvider.trim(),
        insurancePolicyNumber: form.insurancePolicyNumber.trim().toUpperCase(),
        insuranceType: form.insuranceType,
        insuranceStartDate: form.insuranceStartDate,
        insuranceExpiryDate: form.insuranceExpiryDate,
        permitType: form.permitType,
        permitNumber: form.permitNumber.trim().toUpperCase(),
        permitExpiryDate: form.permitExpiryDate,
        pucNumber: form.pucNumber.trim().toUpperCase(),
        pucExpiryDate: form.pucExpiryDate,
        ...uploads,
      };

      const res = await submitCarDocuments(token, selectedVehicleId, payload);
      setDocRecord(res?.data || null);
      setUploads({});
      setFileLabels({});
      setFleetItems((prev) =>
        prev.map((item) =>
          item.vehicle.id === selectedVehicleId
            ? {
                ...item,
                vehicle: {
                  ...item.vehicle,
                  documentsStatus: res?.data?.overallStatus || "pending",
                },
                documents: res?.data || item.documents,
              }
            : item
        )
      );
      setSuccess(
        "Car RC, insurance, and permit documents encrypted and submitted for verification."
      );
    } catch (err) {
      setError(err.message || "Failed to save car documents.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <FileText size={14} />
              <span>Encrypted Fleet Compliance (RC, Insurance &amp; Permits)</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Car Documents
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Upload and track Registration Certificate (RC), Motor Insurance, Commercial/Tourist Permits, and PUC certificates for every car.
            </p>
          </div>

          <Link
            to="/cars"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:text-blue-600"
          >
            <CarFront size={14} className="text-blue-600" />
            <span>Back to Cars</span>
          </Link>
        </div>

        {loadingList ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading fleet vehicles &amp; document statuses...
          </div>
        ) : fleetItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <CarFront size={34} className="mx-auto mb-2 text-slate-400" />
            <h2 className="text-base font-bold text-slate-900">
              Add a car first to upload documents
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Once you add a car in Car Management, you can upload its RC, insurance policy, and permits here.
            </p>
            <Link
              to="/cars"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              <span>Go to Car Management</span>
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Sidebar: Fleet Vehicle Selector */}
            <aside className="lg:col-span-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Select Fleet Car ({fleetItems.length})
                </h2>
                <div className="flex flex-col gap-2">
                  {fleetItems.map(({ vehicle, documents }) => {
                    const active = vehicle.id === selectedVehicleId;
                    const hasExpired = Boolean(
                      documents?.rcExpired ||
                        documents?.insuranceExpired ||
                        documents?.permitExpired
                    );
                    return (
                      <button
                        key={vehicle.id}
                        type="button"
                        onClick={() => handleSelectVehicle(vehicle.id)}
                        className={`flex cursor-pointer flex-col items-start rounded-xl border p-3 text-left transition ${
                          active
                            ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15"
                            : "border-slate-200 bg-white hover:border-blue-300"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {vehicle.brand} {vehicle.name} ({vehicle.year})
                          </span>
                          <DocStatusPill status={vehicle.documentsStatus} />
                        </div>
                        <span className="mt-1 text-[11px] text-slate-500">
                          {vehicle.registrationNumber || "Plate pending"} · {vehicle.city}
                        </span>
                        {hasExpired && (
                          <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-red-600">
                            <ShieldAlert size={11} />
                            <span>Document Expired — Renewal Required</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* Right Main Panel: Selected Car Documents */}
            <section className="lg:col-span-8">
              {loadingCar ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                  Decrypting car documents...
                </div>
              ) : (
                <div className="flex flex-col gap-5">
                  {/* Selected Car Status Summary */}
                  {selectedCar && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-lg font-extrabold text-slate-900">
                            {selectedCar.brand} {selectedCar.name} ({selectedCar.year})
                          </h2>
                          <p className="text-xs text-slate-500">
                            {selectedCar.category} · {selectedCar.city}
                            {selectedCar.registrationNumber
                              ? ` · ${selectedCar.registrationNumber}`
                              : ""}
                          </p>
                        </div>
                        <DocStatusPill
                          status={
                            docRecord?.overallStatus ||
                            selectedCar.documentsStatus
                          }
                        />
                      </div>

                      <div className="mt-4 grid gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-800">
                              RC Book / Smart Card
                            </span>
                            <DocStatusPill
                              status={docRecord?.rcStatus || "not_submitted"}
                            />
                          </div>
                          {docRecord?.rcExpired && (
                            <p className="mt-1 text-[11px] font-semibold text-red-600">
                              RC/Fitness expired ({docRecord.rcExpiryDate})
                            </p>
                          )}
                          {docRecord?.rcRemarks && (
                            <p className="mt-1 text-[11px] text-slate-600">
                              Note: {docRecord.rcRemarks}
                            </p>
                          )}
                        </div>

                        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-800">
                              Motor Insurance
                            </span>
                            <DocStatusPill
                              status={
                                docRecord?.insuranceStatus || "not_submitted"
                              }
                            />
                          </div>
                          {docRecord?.insuranceExpired && (
                            <p className="mt-1 text-[11px] font-semibold text-red-600">
                              Policy expired ({docRecord.insuranceExpiryDate})
                            </p>
                          )}
                          {docRecord?.insuranceRemarks && (
                            <p className="mt-1 text-[11px] text-slate-600">
                              Note: {docRecord.insuranceRemarks}
                            </p>
                          )}
                        </div>

                        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-800">
                              Permits &amp; PUC
                            </span>
                            <DocStatusPill
                              status={
                                docRecord?.permitStatus || "not_submitted"
                              }
                            />
                          </div>
                          {docRecord?.permitExpired && (
                            <p className="mt-1 text-[11px] font-semibold text-red-600">
                              Permit expired ({docRecord.permitExpiryDate})
                            </p>
                          )}
                          {docRecord?.permitRemarks && (
                            <p className="mt-1 text-[11px] text-slate-600">
                              Note: {docRecord.permitRemarks}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {docRecord?.rejectionReason && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                      <strong>Admin Rejection Note:</strong> {docRecord.rejectionReason}
                    </div>
                  )}

                  {error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                      {error}
                    </div>
                  )}
                  {success && (
                    <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 size={15} />
                      <span>{success}</span>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                    {/* 1. RC Section */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <div className="mb-4 flex items-center gap-2">
                        <FileCheck2 size={18} className="text-blue-600" />
                        <h3 className="text-base font-bold text-slate-900">
                          1. Registration Certificate (RC)
                        </h3>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-slate-800">
                            RC Registration Number *
                          </label>
                          <input
                            type="text"
                            required
                            value={form.rcNumber}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                rcNumber: e.target.value.toUpperCase(),
                              }))
                            }
                            placeholder="KA01AB1234"
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase outline-none focus:border-blue-600"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-slate-800">
                            Registered Owner Name (as per RC) *
                          </label>
                          <input
                            type="text"
                            required
                            value={form.rcOwnerName}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                rcOwnerName: e.target.value,
                              }))
                            }
                            placeholder="Owner / Company Name"
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-slate-800">
                            RC Registration / Issue Date *
                          </label>
                          <input
                            type="date"
                            required
                            value={form.rcIssueDate}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                rcIssueDate: e.target.value,
                              }))
                            }
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-slate-800">
                            RC / Fitness Valid Until *
                          </label>
                          <input
                            type="date"
                            required
                            value={form.rcExpiryDate}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                rcExpiryDate: e.target.value,
                              }))
                            }
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                          />
                        </div>
                      </div>

                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        {[
                          {
                            key: "rcFrontImage",
                            label: "RC Front Image *",
                            existing: Boolean(docRecord?.rcFrontImage),
                          },
                          {
                            key: "rcBackImage",
                            label: "RC Back Image (Optional)",
                            existing: Boolean(docRecord?.rcBackImage),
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
                    </div>

                    {/* 2. Motor Insurance Section */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <div className="mb-4 flex items-center gap-2">
                        <ShieldCheck size={18} className="text-blue-600" />
                        <h3 className="text-base font-bold text-slate-900">
                          2. Motor Insurance Policy
                        </h3>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-slate-800">
                            Insurance Provider *
                          </label>
                          <input
                            type="text"
                            required
                            value={form.insuranceProvider}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                insuranceProvider: e.target.value,
                              }))
                            }
                            placeholder="ICICI Lombard / HDFC ERGO / New India"
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-slate-800">
                            Policy Number *
                          </label>
                          <input
                            type="text"
                            required
                            value={form.insurancePolicyNumber}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                insurancePolicyNumber:
                                  e.target.value.toUpperCase(),
                              }))
                            }
                            placeholder="POL-2026-998811"
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase outline-none focus:border-blue-600"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5 sm:col-span-2">
                          <label className="text-xs font-semibold text-slate-800">
                            Insurance Policy Type *
                          </label>
                          <select
                            required
                            value={form.insuranceType}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                insuranceType: e.target.value,
                              }))
                            }
                            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                          >
                            <option value="">Select Policy Type</option>
                            {docConfig.insuranceTypes.map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-slate-800">
                            Policy Start Date *
                          </label>
                          <input
                            type="date"
                            required
                            value={form.insuranceStartDate}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                insuranceStartDate: e.target.value,
                              }))
                            }
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-slate-800">
                            Policy Expiry Date *
                          </label>
                          <input
                            type="date"
                            required
                            value={form.insuranceExpiryDate}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                insuranceExpiryDate: e.target.value,
                              }))
                            }
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                          />
                        </div>
                      </div>

                      <div className="mt-4">
                        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-blue-500 hover:bg-blue-50/40">
                          <Upload size={16} className="mb-1 text-blue-600" />
                          <span className="text-xs font-bold text-slate-800">
                            Insurance Policy Schedule Image *
                          </span>
                          <span className="mt-1 text-[11px] text-slate-500">
                            {fileLabels.insuranceDocImage ||
                              (docRecord?.insuranceDocImage
                                ? "Already uploaded (click to replace)"
                                : "JPG, PNG, WebP (Max 2MB)")}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) =>
                              handleFilePick("insuranceDocImage", e)
                            }
                          />
                        </label>
                      </div>
                    </div>

                    {/* 3. Permits & PUC Section */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <div className="mb-4 flex items-center gap-2">
                        <FileText size={18} className="text-blue-600" />
                        <h3 className="text-base font-bold text-slate-900">
                          3. Commercial / Tourist Permits &amp; PUC
                        </h3>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="flex flex-col gap-1.5 sm:col-span-3">
                          <label className="text-xs font-semibold text-slate-800">
                            Permit Type
                          </label>
                          <select
                            value={form.permitType}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                permitType: e.target.value,
                              }))
                            }
                            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                          >
                            <option value="">Select Permit Type</option>
                            {docConfig.permitTypes.map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1.5 sm:col-span-2">
                          <label className="text-xs font-semibold text-slate-800">
                            Permit Number
                          </label>
                          <input
                            type="text"
                            value={form.permitNumber}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                permitNumber: e.target.value.toUpperCase(),
                              }))
                            }
                            placeholder="KA-AITP-2026-4412"
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase outline-none focus:border-blue-600"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-slate-800">
                            Permit Valid Until
                          </label>
                          <input
                            type="date"
                            value={form.permitExpiryDate}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                permitExpiryDate: e.target.value,
                              }))
                            }
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5 sm:col-span-2">
                          <label className="text-xs font-semibold text-slate-800">
                            PUC Certificate Number (Optional)
                          </label>
                          <input
                            type="text"
                            value={form.pucNumber}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                pucNumber: e.target.value.toUpperCase(),
                              }))
                            }
                            placeholder="PUC-2026-8891"
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase outline-none focus:border-blue-600"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-slate-800">
                            PUC Valid Until
                          </label>
                          <input
                            type="date"
                            value={form.pucExpiryDate}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                pucExpiryDate: e.target.value,
                              }))
                            }
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                          />
                        </div>
                      </div>

                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        {[
                          {
                            key: "permitDocImage",
                            label: "Permit Certificate Image",
                            existing: Boolean(docRecord?.permitDocImage),
                          },
                          {
                            key: "pucDocImage",
                            label: "PUC Certificate Image (Optional)",
                            existing: Boolean(docRecord?.pucDocImage),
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
                    </div>

                    <button
                      type="submit"
                      disabled={saving}
                      className="h-12 w-full cursor-pointer rounded-xl bg-blue-600 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
                    >
                      {saving
                        ? "Encrypting & Submitting Car Documents..."
                        : "Save & Submit Car RC, Insurance & Permits"}
                    </button>
                  </form>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default VendorCarDocumentsPage;
