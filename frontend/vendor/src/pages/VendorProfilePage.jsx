import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Landmark,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  User,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  fetchMyVendorProfile,
  fetchVendorConfig,
  updateMyVendorProfile,
} from "../services/vendorService";

function VendorProfilePage({ health }) {
  const { token, user } = useAuth();
  const [vendor, setVendor] = useState(null);
  const [config, setConfig] = useState({ cities: [], states: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    businessName: "",
    legalName: "",
    contactPersonName: "",
    businessEmail: "",
    businessPhone: "",
    alternatePhone: "",
    city: "",
    state: "",
    address: "",
    pincode: "",
    fleetSizeEstimate: 1,
    bankAccountHolderName: "",
    bankName: "",
    bankAccountNumber: "",
    bankIfscCode: "",
  });

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    Promise.all([fetchMyVendorProfile(token), fetchVendorConfig()])
      .then(([profileRes, configRes]) => {
        if (!mounted) return;
        const v = profileRes?.data || null;
        const cfg = configRes?.data || { cities: [], states: [] };
        setVendor(v);
        setConfig(cfg);
        if (v) {
          setForm({
            businessName: v.businessName || "",
            legalName: v.legalName || "",
            contactPersonName: v.contactPersonName || "",
            businessEmail: v.businessEmail || "",
            businessPhone: v.businessPhone || "",
            alternatePhone: v.alternatePhone || "",
            city: v.city || "",
            state: v.state || "",
            address: v.address || "",
            pincode: v.pincode || "",
            fleetSizeEstimate: v.fleetSizeEstimate || 1,
            bankAccountHolderName: v.bankAccountHolderName || "",
            bankName: v.bankName || "",
            bankAccountNumber: "",
            bankIfscCode: v.bankIfscCode || "",
          });
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load vendor profile.");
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
      const payload = {
        businessName: form.businessName.trim(),
        legalName: form.legalName.trim(),
        contactPersonName: form.contactPersonName.trim(),
        businessEmail: form.businessEmail.trim(),
        businessPhone: form.businessPhone.trim(),
        alternatePhone: form.alternatePhone.trim(),
        city: form.city,
        state: form.state,
        address: form.address.trim(),
        pincode: form.pincode.trim(),
        fleetSizeEstimate: Number(form.fleetSizeEstimate || 1),
        bankAccountHolderName: form.bankAccountHolderName.trim(),
        bankName: form.bankName.trim(),
        bankIfscCode: form.bankIfscCode.trim().toUpperCase(),
      };
      if (form.bankAccountNumber.trim()) {
        payload.bankAccountNumber = form.bankAccountNumber.trim();
      }

      const res = await updateMyVendorProfile(token, payload);
      setVendor(res?.data || null);
      setForm((prev) => ({ ...prev, bankAccountNumber: "" }));
      setSuccess("Business profile, address, and contact details saved successfully.");
    } catch (err) {
      setError(err.message || "Failed to update vendor profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-5xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <ShieldCheck size={14} />
              <span>Encrypted Business &amp; Contact Profile</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Profile Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage your business name, operating address, primary contacts, and bank payout details.
            </p>
          </div>

          <Link
            to="/kyc"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:text-blue-600"
          >
            <ShieldCheck size={14} className="text-blue-600" />
            <span>Manage KYC Documents</span>
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading vendor profile...
          </div>
        ) : !vendor ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
            No vendor registration profile found for this account.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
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

            {/* 1. Business Name & Identity */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 size={18} className="text-blue-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    1. Business Identity
                  </h2>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase text-slate-700">
                  {vendor.registrationType} Account
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-bname" className="text-xs font-semibold text-slate-800">
                    Business / Fleet Name *
                  </label>
                  <input
                    id="vp-bname"
                    type="text"
                    required
                    value={form.businessName}
                    onChange={(e) => updateField("businessName", e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-lname" className="text-xs font-semibold text-slate-800">
                    Legal / Registered Name *
                  </label>
                  <input
                    id="vp-lname"
                    type="text"
                    required
                    value={form.legalName}
                    onChange={(e) => updateField("legalName", e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-fleet" className="text-xs font-semibold text-slate-800">
                    Estimated Fleet Size *
                  </label>
                  <input
                    id="vp-fleet"
                    type="number"
                    min={1}
                    max={5000}
                    required
                    value={form.fleetSizeEstimate}
                    onChange={(e) => updateField("fleetSizeEstimate", e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-slate-800">
                    Partner Account Login
                  </span>
                  <div className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-600">
                    <User size={14} className="text-slate-400" />
                    <span>
                      {user?.email} · {user?.phone}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Contact Information */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <Phone size={18} className="text-blue-600" />
                <h2 className="text-base font-bold text-slate-900">
                  2. Contact Information
                </h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-cperson" className="text-xs font-semibold text-slate-800">
                    Primary Contact Person *
                  </label>
                  <input
                    id="vp-cperson"
                    type="text"
                    required
                    value={form.contactPersonName}
                    onChange={(e) => updateField("contactPersonName", e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-bemail" className="text-xs font-semibold text-slate-800">
                    Business Email *
                  </label>
                  <div className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-blue-600">
                    <Mail size={14} className="text-slate-400" />
                    <input
                      id="vp-bemail"
                      type="email"
                      required
                      value={form.businessEmail}
                      onChange={(e) => updateField("businessEmail", e.target.value)}
                      className="w-full bg-transparent text-sm text-slate-900 outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-bphone" className="text-xs font-semibold text-slate-800">
                    Business Phone *
                  </label>
                  <input
                    id="vp-bphone"
                    type="tel"
                    required
                    value={form.businessPhone}
                    onChange={(e) => updateField("businessPhone", e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-aphone" className="text-xs font-semibold text-slate-800">
                    Alternate / Support Phone (Optional)
                  </label>
                  <input
                    id="vp-aphone"
                    type="tel"
                    value={form.alternatePhone}
                    onChange={(e) => updateField("alternatePhone", e.target.value)}
                    placeholder="Optional secondary number"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            </section>

            {/* 3. Business Address */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <MapPin size={18} className="text-blue-600" />
                <h2 className="text-base font-bold text-slate-900">
                  3. Business Address &amp; City
                </h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-city" className="text-xs font-semibold text-slate-800">
                    Operating City *
                  </label>
                  <select
                    id="vp-city"
                    required
                    value={form.city}
                    onChange={(e) => handleCityChange(e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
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
                  <label htmlFor="vp-state" className="text-xs font-semibold text-slate-800">
                    State *
                  </label>
                  <select
                    id="vp-state"
                    required
                    value={form.state}
                    onChange={(e) => updateField("state", e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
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
                  <label htmlFor="vp-addr" className="text-xs font-semibold text-slate-800">
                    Full Office / Fleet Hub Address *
                  </label>
                  <input
                    id="vp-addr"
                    type="text"
                    required
                    value={form.address}
                    onChange={(e) => updateField("address", e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-pin" className="text-xs font-semibold text-slate-800">
                    Pincode *
                  </label>
                  <input
                    id="vp-pin"
                    type="text"
                    required
                    maxLength={6}
                    value={form.pincode}
                    onChange={(e) => updateField("pincode", e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            </section>

            {/* 4. Bank Settlement Account */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <Landmark size={18} className="text-blue-600" />
                <h2 className="text-base font-bold text-slate-900">
                  4. Bank Payout Details (Optional)
                </h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-bholder" className="text-xs font-semibold text-slate-800">
                    Account Holder Name
                  </label>
                  <input
                    id="vp-bholder"
                    type="text"
                    value={form.bankAccountHolderName}
                    onChange={(e) =>
                      updateField("bankAccountHolderName", e.target.value)
                    }
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-bname2" className="text-xs font-semibold text-slate-800">
                    Bank Name
                  </label>
                  <input
                    id="vp-bname2"
                    type="text"
                    value={form.bankName}
                    onChange={(e) => updateField("bankName", e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-bacct" className="text-xs font-semibold text-slate-800">
                    Account Number {vendor.bankAccountNumberMasked ? `(Saved: ${vendor.bankAccountNumberMasked})` : ""}
                  </label>
                  <input
                    id="vp-bacct"
                    type="text"
                    value={form.bankAccountNumber}
                    onChange={(e) =>
                      updateField("bankAccountNumber", e.target.value)
                    }
                    placeholder={
                      vendor.bankAccountNumberMasked
                        ? "Leave blank to keep existing account"
                        : "9 to 18 digit account number"
                    }
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-bifsc" className="text-xs font-semibold text-slate-800">
                    IFSC Code
                  </label>
                  <input
                    id="vp-bifsc"
                    type="text"
                    maxLength={11}
                    value={form.bankIfscCode}
                    onChange={(e) =>
                      updateField("bankIfscCode", e.target.value.toUpperCase())
                    }
                    placeholder="HDFC0001234"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            </section>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              <Save size={16} />
              <span>
                {saving
                  ? "Encrypting & Saving Profile..."
                  : "Save Business Profile & Contact Details"}
              </span>
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

export default VendorProfilePage;
