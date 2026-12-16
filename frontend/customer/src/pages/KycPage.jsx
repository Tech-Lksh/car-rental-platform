import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  FileImage,
  ShieldCheck,
  Upload,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useAuth } from "../context/useAuth";
import { fetchMyKyc, submitMyKyc } from "../services/kycService";
import { readImageAsPayload } from "../utils/fileReader";

const STATUS_BADGES = {
  approved: {
    label: "Verified & Approved",
    classes: "border-emerald-200 bg-emerald-50 text-emerald-800",
    Icon: BadgeCheck,
  },
  pending: {
    label: "Under Verification",
    classes: "border-amber-200 bg-amber-50 text-amber-800",
    Icon: Clock,
  },
  rejected: {
    label: "Action Required (Rejected)",
    classes: "border-red-200 bg-red-50 text-red-800",
    Icon: AlertTriangle,
  },
  not_submitted: {
    label: "KYC Not Submitted",
    classes: "border-slate-200 bg-slate-100 text-slate-700",
    Icon: ShieldCheck,
  },
};

function DocumentUploadBox({ label, required, previewUrl, disabled, onSelect }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-slate-800">
        {label} {required && <span className="text-red-500">*</span>}
      </span>

      <label
        className={`flex min-h-36 flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed p-3 text-center transition ${
          disabled
            ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-75"
            : "cursor-pointer border-slate-300 bg-slate-50/70 hover:border-blue-500 hover:bg-blue-50/40"
        }`}
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={label}
            className="max-h-32 w-full rounded-lg object-contain"
          />
        ) : (
          <>
            <FileImage size={24} className="text-slate-400" />
            <span className="text-xs font-medium text-slate-600">
              Click to upload JPG, PNG, or WebP (max 2 MB)
            </span>
          </>
        )}

        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled}
          onChange={onSelect}
          className="hidden"
        />
      </label>
    </div>
  );
}

function KycPage() {
  const { token } = useAuth();

  const [kycStatus, setKycStatus] = useState("not_submitted");
  const [selfDriveEligible, setSelfDriveEligible] = useState(false);
  const [dlExpired, setDlExpired] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [kycConfig, setKycConfig] = useState({
    identityTypes: [],
    issuingStates: [],
  });

  const [form, setForm] = useState({
    identityType: "",
    identityNumber: "",
    drivingLicenseNumber: "",
    dlFullName: "",
    dlIssueDate: "",
    dlExpiryDate: "",
    dlIssuingState: "",
  });

  const [docs, setDocs] = useState({
    identityFrontImage: null,
    identityBackImage: null,
    dlFrontImage: null,
    dlBackImage: null,
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let mounted = true;
    fetchMyKyc(token)
      .then((res) => {
        if (!mounted) return;
        const kyc = res?.kyc || {};
        setKycStatus(kyc.status || "not_submitted");
        setSelfDriveEligible(Boolean(kyc.selfDriveEligible));
        setDlExpired(Boolean(kyc.dlExpired));
        setRejectionReason(kyc.rejectionReason || "");
        if (res?.config) {
          setKycConfig(res.config);
        }

        if (kyc.status && kyc.status !== "not_submitted") {
          setForm({
            identityType: kyc.identityType || "",
            identityNumber: kyc.identityNumber || "",
            drivingLicenseNumber: kyc.drivingLicenseNumber || "",
            dlFullName: kyc.dlFullName || "",
            dlIssueDate: kyc.dlIssueDate || "",
            dlExpiryDate: kyc.dlExpiryDate || "",
            dlIssuingState: kyc.dlIssuingState || "",
          });
          setDocs({
            identityFrontImage: kyc.identityFrontImage
              ? { previewUrl: kyc.identityFrontImage, existing: true }
              : null,
            identityBackImage: kyc.identityBackImage
              ? { previewUrl: kyc.identityBackImage, existing: true }
              : null,
            dlFrontImage: kyc.dlFrontImage
              ? { previewUrl: kyc.dlFrontImage, existing: true }
              : null,
            dlBackImage: kyc.dlBackImage
              ? { previewUrl: kyc.dlBackImage, existing: true }
              : null,
          });
        }
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load KYC status.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token]);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleFileChange = (docKey, label) => async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError("");
    try {
      const payload = await readImageAsPayload(file, label);
      setDocs((prev) => ({ ...prev, [docKey]: payload }));
    } catch (err) {
      setError(err.message);
    }
  };

  const serializeDoc = (doc) => {
    if (!doc) return "";
    if (doc.dataBase64 && doc.mimeType) {
      return { mimeType: doc.mimeType, dataBase64: doc.dataBase64 };
    }
    return doc.previewUrl || "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!docs.identityFrontImage) {
      setError("Identity document front image is required.");
      return;
    }
    if (!docs.dlFrontImage) {
      setError("Driving licence front image is required for Self Drive verification.");
      return;
    }
    if (form.dlIssueDate >= form.dlExpiryDate) {
      setError("Driving licence issue date must be earlier than expiry date.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitMyKyc(token, {
        identityType: form.identityType.trim(),
        identityNumber: form.identityNumber.trim(),
        identityFrontImage: serializeDoc(docs.identityFrontImage),
        identityBackImage: serializeDoc(docs.identityBackImage),
        drivingLicenseNumber: form.drivingLicenseNumber.trim(),
        dlFullName: form.dlFullName.trim(),
        dlIssueDate: form.dlIssueDate,
        dlExpiryDate: form.dlExpiryDate,
        dlIssuingState: form.dlIssuingState.trim(),
        dlFrontImage: serializeDoc(docs.dlFrontImage),
        dlBackImage: serializeDoc(docs.dlBackImage),
      });

      const updated = result.kyc || {};
      setKycStatus(updated.status || "pending");
      setSelfDriveEligible(Boolean(updated.selfDriveEligible));
      setDlExpired(Boolean(updated.dlExpired));
      setRejectionReason("");
      setSuccess(
        result.message || "KYC documents encrypted and submitted for verification."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const badge = STATUS_BADGES[kycStatus] || STATUS_BADGES.not_submitted;
  const BadgeIcon = badge.Icon;
  const isApprovedActive = kycStatus === "approved" && !dlExpired;

  return (
    <>
      <Navbar />

      <main className="flex-1 bg-slate-50 py-10">
        <div className="mx-auto max-w-5xl px-5">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <Link
                to="/profile"
                className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-blue-600"
              >
                <ArrowLeft size={14} />
                <span>Back to Profile</span>
              </Link>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                KYC &amp; Driving Licence Verification
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                All document numbers and images are encrypted end-to-end and stored encrypted in MongoDB.
              </p>
            </div>

            <div
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold ${badge.classes}`}
            >
              <BadgeIcon size={16} />
              <span>{badge.label}</span>
            </div>
          </div>

          {/* Self Drive Eligibility Callout */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                  selfDriveEligible
                    ? "bg-emerald-50 text-emerald-600"
                    : "bg-blue-50 text-blue-600"
                }`}
              >
                <Car size={20} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {selfDriveEligible
                    ? "Self Drive Unlocked"
                    : "Self Drive Requires Approved Driving Licence"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selfDriveEligible
                    ? "Your identity and driving licence are verified. You can book Self Drive vehicles."
                    : dlExpired
                    ? "Your driving licence on file has expired. Submit a renewed driving licence to restore Self Drive bookings."
                    : "With Driver bookings do not require a driving licence, but valid driving licence verification is mandatory for Self Drive."}
                </p>
              </div>
            </div>
          </div>

          {kycStatus === "rejected" && rejectionReason && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <strong>Rejection Reason:</strong> {rejectionReason}
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
              <CheckCircle2 size={18} />
              <span>{success}</span>
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading encrypted KYC details...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-6">
              {/* Identity Verification Card */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
                  <CreditCard size={18} className="text-blue-600" />
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      1. Identity Verification
                    </h2>
                    <p className="text-xs text-slate-500">
                      Government-issued photo ID for customer identity verification.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="identity-type"
                      className="text-xs font-semibold text-slate-800"
                    >
                      Document Type <span className="text-red-500">*</span>
                    </label>
                    {kycConfig.identityTypes.length > 0 ? (
                      <select
                        id="identity-type"
                        value={form.identityType}
                        disabled={isApprovedActive}
                        onChange={(e) => updateField("identityType", e.target.value)}
                        required
                        className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50"
                      >
                        <option value="">Select ID document type</option>
                        {kycConfig.identityTypes.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id="identity-type"
                        type="text"
                        placeholder="e.g. Aadhaar / Passport / PAN"
                        value={form.identityType}
                        disabled={isApprovedActive}
                        onChange={(e) => updateField("identityType", e.target.value)}
                        required
                        className="h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50"
                      />
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="identity-number"
                      className="text-xs font-semibold text-slate-800"
                    >
                      Document Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="identity-number"
                      type="text"
                      placeholder="Enter ID number"
                      value={form.identityNumber}
                      disabled={isApprovedActive}
                      onChange={(e) => updateField("identityNumber", e.target.value)}
                      required
                      className="h-11 rounded-xl border border-slate-200 px-3 text-sm uppercase text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50"
                    />
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <DocumentUploadBox
                    label="Identity Front Side"
                    required
                    previewUrl={docs.identityFrontImage?.previewUrl}
                    disabled={isApprovedActive}
                    onSelect={handleFileChange(
                      "identityFrontImage",
                      "Identity front image"
                    )}
                  />
                  <DocumentUploadBox
                    label="Identity Back Side (Optional)"
                    previewUrl={docs.identityBackImage?.previewUrl}
                    disabled={isApprovedActive}
                    onSelect={handleFileChange(
                      "identityBackImage",
                      "Identity back image"
                    )}
                  />
                </div>
              </section>

              {/* Driving Licence Verification Card */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
                  <Car size={18} className="text-blue-600" />
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      2. Driving Licence Verification
                    </h2>
                    <p className="text-xs text-slate-500">
                      Compulsory for all Self Drive car rentals.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="dl-number"
                      className="text-xs font-semibold text-slate-800"
                    >
                      Driving Licence Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="dl-number"
                      type="text"
                      placeholder="e.g. MH0220200012345"
                      value={form.drivingLicenseNumber}
                      disabled={isApprovedActive}
                      onChange={(e) =>
                        updateField("drivingLicenseNumber", e.target.value)
                      }
                      required
                      className="h-11 rounded-xl border border-slate-200 px-3 text-sm uppercase text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="dl-name"
                      className="text-xs font-semibold text-slate-800"
                    >
                      Full Name (as on Licence) <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="dl-name"
                      type="text"
                      placeholder="Name printed on DL"
                      value={form.dlFullName}
                      disabled={isApprovedActive}
                      onChange={(e) => updateField("dlFullName", e.target.value)}
                      required
                      className="h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50"
                    />
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="dl-state"
                      className="text-xs font-semibold text-slate-800"
                    >
                      Issuing State / RTO <span className="text-red-500">*</span>
                    </label>
                    {kycConfig.issuingStates.length > 0 ? (
                      <select
                        id="dl-state"
                        value={form.dlIssuingState}
                        disabled={isApprovedActive}
                        onChange={(e) => updateField("dlIssuingState", e.target.value)}
                        required
                        className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50"
                      >
                        <option value="">Select state</option>
                        {kycConfig.issuingStates.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id="dl-state"
                        type="text"
                        placeholder="e.g. Maharashtra"
                        value={form.dlIssuingState}
                        disabled={isApprovedActive}
                        onChange={(e) => updateField("dlIssuingState", e.target.value)}
                        required
                        className="h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50"
                      />
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="dl-issue"
                      className="text-xs font-semibold text-slate-800"
                    >
                      Issue Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="dl-issue"
                      type="date"
                      value={form.dlIssueDate}
                      disabled={isApprovedActive}
                      onChange={(e) => updateField("dlIssueDate", e.target.value)}
                      required
                      className="h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="dl-expiry"
                      className="text-xs font-semibold text-slate-800"
                    >
                      Valid Till (Expiry Date) <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="dl-expiry"
                      type="date"
                      value={form.dlExpiryDate}
                      disabled={isApprovedActive}
                      onChange={(e) => updateField("dlExpiryDate", e.target.value)}
                      required
                      className="h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50"
                    />
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <DocumentUploadBox
                    label="Driving Licence Front Side"
                    required
                    previewUrl={docs.dlFrontImage?.previewUrl}
                    disabled={isApprovedActive}
                    onSelect={handleFileChange(
                      "dlFrontImage",
                      "Driving licence front image"
                    )}
                  />
                  <DocumentUploadBox
                    label="Driving Licence Back Side (Optional)"
                    previewUrl={docs.dlBackImage?.previewUrl}
                    disabled={isApprovedActive}
                    onSelect={handleFileChange(
                      "dlBackImage",
                      "Driving licence back image"
                    )}
                  />
                </div>
              </section>

              {!isApprovedActive && (
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Upload size={16} />
                    <span>
                      {submitting
                        ? "Encrypting & Submitting..."
                        : kycStatus === "pending"
                        ? "Update Submitted KYC"
                        : "Submit KYC for Verification"}
                    </span>
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default KycPage;
