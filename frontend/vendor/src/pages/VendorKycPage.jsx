import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  ShieldCheck,
  Upload,
  UserCheck,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  fetchVendorKyc,
  readFileAsImagePayload,
  submitVendorKyc,
} from "../services/vendorService";

const STATUS_BADGE = {
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  under_review: "border-blue-200 bg-blue-50 text-blue-700",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rejected: "border-red-200 bg-red-50 text-red-700",
  not_applicable: "border-slate-200 bg-slate-100 text-slate-600",
};

function StatusChip({ status }) {
  const label = String(status || "pending").replace(/_/g, " ");
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
        STATUS_BADGE[status] || STATUS_BADGE.pending
      }`}
    >
      {status === "approved" ? (
        <CheckCircle2 size={12} />
      ) : status === "rejected" ? (
        <AlertTriangle size={12} />
      ) : (
        <Clock size={12} />
      )}
      <span>{label}</span>
    </span>
  );
}

function VendorKycPage({ health }) {
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [kyc, setKyc] = useState(null);
  const [vendorSummary, setVendorSummary] = useState(null);
  const [docConfig, setDocConfig] = useState({
    identityDocTypes: [],
    businessDocTypes: [],
  });
  const [form, setForm] = useState({
    identityDocType: "",
    identityDocNumber: "",
    panNumber: "",
    businessDocType: "",
    businessDocNumber: "",
    gstNumber: "",
    addressProofType: "",
  });
  const [uploads, setUploads] = useState({
    identityFrontImage: null,
    identityBackImage: null,
    panCardImage: null,
    selfieOrLivePhoto: null,
    businessDocImage: null,
    gstCertificateImage: null,
    addressProofImage: null,
  });
  const [fileLabels, setFileLabels] = useState({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    fetchVendorKyc(token)
      .then((res) => {
        if (!mounted || !res?.data) return;
        const { kyc: kycData, vendorSummary: summary, config } = res.data;
        setKyc(kycData);
        setVendorSummary(summary);
        setDocConfig(config || { identityDocTypes: [], businessDocTypes: [] });
        setForm({
          identityDocType:
            kycData?.identityDocType || config?.identityDocTypes?.[0] || "",
          identityDocNumber: kycData?.identityDocNumber || "",
          panNumber: kycData?.panNumber || summary?.panNumber || "",
          businessDocType:
            kycData?.businessDocType ||
            (summary?.registrationType === "company"
              ? config?.businessDocTypes?.[0] || ""
              : ""),
          businessDocNumber:
            kycData?.businessDocNumber ||
            summary?.companyRegistrationNumber ||
            "",
          gstNumber: kycData?.gstNumber || summary?.gstNumber || "",
          addressProofType: kycData?.addressProofType || "",
        });
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load Vendor KYC details.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token]);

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
    setSaving(true);
    try {
      const payload = {
        identityDocType: form.identityDocType,
        identityDocNumber: form.identityDocNumber.trim(),
        panNumber: form.panNumber.trim().toUpperCase(),
        businessDocType: form.businessDocType.trim(),
        businessDocNumber: form.businessDocNumber.trim(),
        gstNumber: form.gstNumber.trim().toUpperCase(),
        addressProofType: form.addressProofType.trim(),
      };
      for (const [key, val] of Object.entries(uploads)) {
        if (val) payload[key] = val;
      }

      const res = await submitVendorKyc(token, payload);
      setKyc(res?.data || null);
      setUploads({
        identityFrontImage: null,
        identityBackImage: null,
        panCardImage: null,
        selfieOrLivePhoto: null,
        businessDocImage: null,
        gstCertificateImage: null,
        addressProofImage: null,
      });
      setFileLabels({});
      setSuccess(
        "Identity & business documents encrypted and submitted for verification."
      );
    } catch (err) {
      setError(err.message || "Failed to submit Vendor KYC.");
    } finally {
      setSaving(false);
    }
  };

  const isCompany = vendorSummary?.registrationType === "company";

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-5xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <ShieldCheck size={14} />
              <span>Encrypted Vendor Identity &amp; Business KYC</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              KYC Verification
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Verify your Identity and Business registration documents for{" "}
              <strong className="text-slate-800">
                {vendorSummary?.businessName || "your vendor account"}
              </strong>
              .
            </p>
          </div>

          {kyc ? (
            <StatusChip status={kyc.overallStatus} />
          ) : (
            <StatusChip status={vendorSummary?.approvalStatus || "pending"} />
          )}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading encrypted KYC verification records...
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* Verification Status Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                    <UserCheck size={17} className="text-blue-600" />
                    <span>Identity Verification</span>
                  </span>
                  <StatusChip status={kyc?.identityStatus || "pending"} />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  PAN + Owner / Authorized Signatory Government Photo ID
                </p>
                {kyc?.identityRemarks && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    Reviewer note: {kyc.identityRemarks}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Building2 size={17} className="text-blue-600" />
                    <span>Business Documents</span>
                  </span>
                  <StatusChip
                    status={
                      kyc?.businessDocStatus ||
                      (isCompany ? "pending" : "not_applicable")
                    }
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {isCompany
                    ? "COI / MSME / Shop Act, GSTIN & Registered Hub Address Proof"
                    : "Optional Trade / Fleet Permit & Hub Address Proof"}
                </p>
                {kyc?.businessRemarks && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    Reviewer note: {kyc.businessRemarks}
                  </p>
                )}
              </div>
            </div>

            {kyc?.rejectionReason && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
                <strong>Rejection Reason:</strong> {kyc.rejectionReason}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
                {success}
              </div>
            )}

            {/* KYC Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-6">
              {/* Section A: Identity Documents */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2">
                  <FileCheck2 size={18} className="text-blue-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    1. Identity Documents
                  </h2>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Identity Document Type *
                    </label>
                    <select
                      required
                      value={form.identityDocType}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, identityDocType: e.target.value }))
                      }
                      className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                    >
                      <option value="">Select Document Type</option>
                      {docConfig.identityDocTypes.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Identity Document Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.identityDocNumber}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, identityDocNumber: e.target.value }))
                      }
                      placeholder="Enter Aadhaar / Passport / ID number"
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      PAN Number *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={10}
                      value={form.panNumber}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          panNumber: e.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="ABCDE1234F"
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      key: "panCardImage",
                      label: "PAN Card Image *",
                      existing: Boolean(
                        kyc?.panCardImage || vendorSummary?.hasRegistrationPanCard
                      ),
                    },
                    {
                      key: "identityFrontImage",
                      label: "Identity Front Image *",
                      existing: Boolean(
                        kyc?.identityFrontImage ||
                          (!isCompany &&
                            vendorSummary?.hasRegistrationBusinessOrIdDoc)
                      ),
                    },
                    {
                      key: "identityBackImage",
                      label: "Identity Back (Optional)",
                      existing: Boolean(kyc?.identityBackImage),
                    },
                    {
                      key: "selfieOrLivePhoto",
                      label: "Signatory Photo (Optional)",
                      existing: Boolean(kyc?.selfieOrLivePhoto),
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-blue-500 hover:bg-blue-50/40"
                    >
                      <Upload size={17} className="mb-1 text-blue-600" />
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
              </section>

              {/* Section B: Business Documents */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2">
                  <Building2 size={18} className="text-blue-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    2. Business Documents {isCompany ? "(Required for Company)" : "(Optional for Individual)"}
                  </h2>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Business Registration Document Type {isCompany ? "*" : ""}
                    </label>
                    <select
                      required={isCompany}
                      value={form.businessDocType}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, businessDocType: e.target.value }))
                      }
                      className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                    >
                      <option value="">Select Business Doc Type</option>
                      {docConfig.businessDocTypes.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Registration / Permit Number {isCompany ? "*" : ""}
                    </label>
                    <input
                      type="text"
                      required={isCompany}
                      value={form.businessDocNumber}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          businessDocNumber: e.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="CIN / UDYAM / Shop Act No."
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      GSTIN (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={15}
                      value={form.gstNumber}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          gstNumber: e.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="29ABCDE1234F1Z5"
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Office / Hub Address Proof Type (Optional)
                    </label>
                    <input
                      type="text"
                      value={form.addressProofType}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, addressProofType: e.target.value }))
                      }
                      placeholder="Utility Bill / Lease Agreement"
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-3">
                  {[
                    {
                      key: "businessDocImage",
                      label: isCompany
                        ? "Business Registration Doc *"
                        : "Business / Fleet Permit",
                      existing: Boolean(
                        kyc?.businessDocImage ||
                          (isCompany &&
                            vendorSummary?.hasRegistrationBusinessOrIdDoc)
                      ),
                    },
                    {
                      key: "gstCertificateImage",
                      label: "GST Certificate (Optional)",
                      existing: Boolean(
                        kyc?.gstCertificateImage ||
                          vendorSummary?.hasRegistrationGstDoc
                      ),
                    },
                    {
                      key: "addressProofImage",
                      label: "Address Proof Image (Optional)",
                      existing: Boolean(kyc?.addressProofImage),
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-blue-500 hover:bg-blue-50/40"
                    >
                      <Upload size={17} className="mb-1 text-blue-600" />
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
              </section>

              <button
                type="submit"
                disabled={saving}
                className="h-12 w-full cursor-pointer rounded-xl bg-blue-600 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
              >
                {saving
                  ? "Encrypting & Submitting KYC Documents..."
                  : "Save & Submit Vendor KYC Documents"}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

export default VendorKycPage;
