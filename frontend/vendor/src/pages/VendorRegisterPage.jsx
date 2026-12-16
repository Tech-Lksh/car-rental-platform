import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  FileCheck2,
  Landmark,
  ShieldCheck,
  Upload,
  User,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import {
  fetchVendorConfig,
  readFileAsImagePayload,
  registerVendor,
} from "../services/vendorService";

const INITIAL_FORM = {
  registrationType: "individual",
  fullName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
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
  panNumber: "",
  gstNumber: "",
  companyType: "",
  companyRegistrationNumber: "",
  aadhaarOrIdNumber: "",
  fleetSizeEstimate: 1,
  bankAccountHolderName: "",
  bankAccountNumber: "",
  bankIfscCode: "",
  bankName: "",
};

function VendorRegisterPage({ health }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState({
    registrationTypes: [],
    companyTypes: [],
    states: [],
    cities: [],
  });
  const [configLoading, setConfigLoading] = useState(true);
  const [form, setForm] = useState(INITIAL_FORM);
  const [docs, setDocs] = useState({
    panCardImage: null,
    identityOrBusinessDocImage: null,
    gstCertificateImage: null,
  });
  const [docNames, setDocNames] = useState({
    panCardImage: "",
    identityOrBusinessDocImage: "",
    gstCertificateImage: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    fetchVendorConfig()
      .then((res) => {
        if (!mounted || !res?.data) return;
        const data = res.data;
        setConfig(data);
        setForm((prev) => ({
          ...prev,
          registrationType: data.registrationTypes?.[0]?.id || "individual",
          city: prev.city || data.cities?.[0]?.name || "",
          state: prev.state || data.cities?.[0]?.state || data.states?.[0] || "",
          companyType: prev.companyType || data.companyTypes?.[0] || "",
        }));
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load vendor registration configuration.");
      })
      .finally(() => {
        if (mounted) setConfigLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleCityChange = (selectedCity) => {
    const matchedCity = config.cities.find((c) => c.name === selectedCity);
    setForm((prev) => ({
      ...prev,
      city: selectedCity,
      state: matchedCity?.state || prev.state,
    }));
  };

  const handleFileChange = async (docKey, event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const payload = await readFileAsImagePayload(file);
      setDocs((prev) => ({ ...prev, [docKey]: payload }));
      setDocNames((prev) => ({ ...prev, [docKey]: file.name }));
    } catch (err) {
      setError(err.message);
    }
  };

  const activeTypeMeta = config.registrationTypes.find(
    (item) => item.id === form.registrationType
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!docs.panCardImage) {
      setError("Please upload your PAN Card image (JPG/PNG/WebP).");
      return;
    }
    if (!docs.identityOrBusinessDocImage) {
      setError(
        form.registrationType === "company"
          ? "Please upload your Company registration certificate image."
          : "Please upload your Aadhaar / Government ID image."
      );
      return;
    }

    setLoading(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        registrationType: form.registrationType,
        businessName: form.businessName.trim(),
        legalName: form.legalName.trim(),
        contactPersonName: (form.contactPersonName || form.fullName).trim(),
        businessEmail: (form.businessEmail || form.email).trim(),
        businessPhone: (form.businessPhone || form.phone).trim(),
        alternatePhone: form.alternatePhone.trim(),
        city: form.city,
        state: form.state,
        address: form.address.trim(),
        pincode: form.pincode.trim(),
        panNumber: form.panNumber.trim().toUpperCase(),
        gstNumber: form.gstNumber.trim().toUpperCase(),
        companyType:
          form.registrationType === "company" ? form.companyType : "",
        companyRegistrationNumber:
          form.registrationType === "company"
            ? form.companyRegistrationNumber.trim().toUpperCase()
            : "",
        aadhaarOrIdNumber:
          form.registrationType === "individual"
            ? form.aadhaarOrIdNumber.trim()
            : "",
        fleetSizeEstimate: Number(form.fleetSizeEstimate || 1),
        panCardImage: docs.panCardImage,
        identityOrBusinessDocImage: docs.identityOrBusinessDocImage,
        ...(docs.gstCertificateImage
          ? { gstCertificateImage: docs.gstCertificateImage }
          : {}),
        bankAccountHolderName: form.bankAccountHolderName.trim(),
        bankAccountNumber: form.bankAccountNumber.trim(),
        bankIfscCode: form.bankIfscCode.trim().toUpperCase(),
        bankName: form.bankName.trim(),
      };

      const res = await registerVendor(payload);
      navigate("/verify-otp", {
        state: {
          identifier: form.email.trim(),
          phone: form.phone.trim(),
          purpose: "register",
          businessName: res?.vendor?.businessName || form.businessName.trim(),
          registrationType: form.registrationType,
        },
      });
    } catch (err) {
      setError(err.message || "Vendor registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-5xl px-5 py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <ShieldCheck size={14} />
              <span>End-to-End Encrypted Partner Onboarding</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Vendor Registration
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Register as an Individual Car Owner or a Company / Fleet Agency to start listing vehicles and drivers.
            </p>
          </div>
          <p className="text-sm text-slate-500">
            Already registered?{" "}
            <Link to="/login" className="font-semibold text-blue-600 hover:underline">
              Vendor Login
            </Link>
          </p>
        </div>

        {configLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
            Loading dynamic registration configuration...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            {/* 1. Registration Type Selector (Individual / Company) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">
                1. Choose Registration Type
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Select whether you are onboarding as an Individual car owner or a registered Company / Fleet Agency.
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {config.registrationTypes.map((type) => {
                  const selected = form.registrationType === type.id;
                  const Icon = type.id === "company" ? Building2 : User;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => updateField("registrationType", type.id)}
                      className={`flex cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition ${
                        selected
                          ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/20"
                          : "border-slate-200 bg-white hover:border-blue-300"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                          <span
                            className={`grid h-8 w-8 place-items-center rounded-xl ${
                              selected
                                ? "bg-blue-600 text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            <Icon size={16} />
                          </span>
                          <span>{type.label}</span>
                        </span>
                        {selected && (
                          <CheckCircle2 size={18} className="text-blue-600" />
                        )}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        {type.description}
                      </p>
                      {type.requiredDocs?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {type.requiredDocs.map((docLabel) => (
                            <span
                              key={docLabel}
                              className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200"
                            >
                              {docLabel}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Account Credentials */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-base font-bold text-slate-900">
                2. Partner Login Credentials
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-fullname" className="text-xs font-semibold text-slate-800">
                    Account Holder Full Name *
                  </label>
                  <input
                    id="v-fullname"
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => updateField("fullName", e.target.value)}
                    placeholder="Rajesh Mehta"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-phone" className="text-xs font-semibold text-slate-800">
                    Mobile Number *
                  </label>
                  <input
                    id="v-phone"
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    placeholder="9876543210"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label htmlFor="v-email" className="text-xs font-semibold text-slate-800">
                    Login Email Address *
                  </label>
                  <input
                    id="v-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    placeholder="partner@company.com"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-pass" className="text-xs font-semibold text-slate-800">
                    Password *
                  </label>
                  <input
                    id="v-pass"
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => updateField("password", e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-cpass" className="text-xs font-semibold text-slate-800">
                    Confirm Password *
                  </label>
                  <input
                    id="v-cpass"
                    type="password"
                    required
                    minLength={6}
                    value={form.confirmPassword}
                    onChange={(e) => updateField("confirmPassword", e.target.value)}
                    placeholder="Re-enter password"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            </section>

            {/* 3. Business / Individual Details */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-base font-bold text-slate-900">
                3.{" "}
                {form.registrationType === "company"
                  ? "Company & Fleet Details"
                  : "Individual Operator & Address Details"}
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-bname" className="text-xs font-semibold text-slate-800">
                    {form.registrationType === "company"
                      ? "Brand / Trade Name *"
                      : "Display / Fleet Name *"}
                  </label>
                  <input
                    id="v-bname"
                    type="text"
                    required
                    value={form.businessName}
                    onChange={(e) => updateField("businessName", e.target.value)}
                    placeholder={
                      form.registrationType === "company"
                        ? "Apex Mobility Pvt Ltd"
                        : "Rajesh Self Drive Fleet"
                    }
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-lname" className="text-xs font-semibold text-slate-800">
                    {form.registrationType === "company"
                      ? "Registered Legal Entity Name *"
                      : "Legal Full Name (as per PAN) *"}
                  </label>
                  <input
                    id="v-lname"
                    type="text"
                    required
                    value={form.legalName}
                    onChange={(e) => updateField("legalName", e.target.value)}
                    placeholder="As per PAN / Incorporation record"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-cperson" className="text-xs font-semibold text-slate-800">
                    Primary Contact Person *
                  </label>
                  <input
                    id="v-cperson"
                    type="text"
                    required
                    value={form.contactPersonName}
                    onChange={(e) => updateField("contactPersonName", e.target.value)}
                    placeholder="Operations Manager / Owner"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-fleet" className="text-xs font-semibold text-slate-800">
                    Estimated Fleet Size *
                  </label>
                  <input
                    id="v-fleet"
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
                  <label htmlFor="v-bemail" className="text-xs font-semibold text-slate-800">
                    Business Email *
                  </label>
                  <input
                    id="v-bemail"
                    type="email"
                    required
                    value={form.businessEmail}
                    onChange={(e) => updateField("businessEmail", e.target.value)}
                    placeholder="ops@fleet.in"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-bphone" className="text-xs font-semibold text-slate-800">
                    Business Phone *
                  </label>
                  <input
                    id="v-bphone"
                    type="tel"
                    required
                    value={form.businessPhone}
                    onChange={(e) => updateField("businessPhone", e.target.value)}
                    placeholder="9876543210"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-city" className="text-xs font-semibold text-slate-800">
                    Operating City *
                  </label>
                  <select
                    id="v-city"
                    required
                    value={form.city}
                    onChange={(e) => handleCityChange(e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  >
                    <option value="">Select City</option>
                    {config.cities.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-state" className="text-xs font-semibold text-slate-800">
                    State *
                  </label>
                  <select
                    id="v-state"
                    required
                    value={form.state}
                    onChange={(e) => updateField("state", e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  >
                    <option value="">Select State</option>
                    {config.states.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-address" className="text-xs font-semibold text-slate-800">
                    Registered Office / Hub Address *
                  </label>
                  <input
                    id="v-address"
                    type="text"
                    required
                    value={form.address}
                    onChange={(e) => updateField("address", e.target.value)}
                    placeholder="Street, Area, Landmark"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-pincode" className="text-xs font-semibold text-slate-800">
                    Pincode *
                  </label>
                  <input
                    id="v-pincode"
                    type="text"
                    required
                    maxLength={6}
                    value={form.pincode}
                    onChange={(e) => updateField("pincode", e.target.value)}
                    placeholder="560038"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            </section>

            {/* 4. KYC & Registration Documents (Individual vs Company) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    4. Tax, Identity &amp; Verification Documents
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {activeTypeMeta?.label}: All ID numbers and uploaded documents are encrypted with AES-256-GCM at rest.
                  </p>
                </div>
                <FileCheck2 size={20} className="text-blue-600" />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="v-pan" className="text-xs font-semibold text-slate-800">
                    {form.registrationType === "company"
                      ? "Company / Entity PAN Number *"
                      : "Personal PAN Number *"}
                  </label>
                  <input
                    id="v-pan"
                    type="text"
                    required
                    maxLength={10}
                    value={form.panNumber}
                    onChange={(e) => updateField("panNumber", e.target.value.toUpperCase())}
                    placeholder="ABCDE1234F"
                    className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                {form.registrationType === "individual" ? (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="v-aadhaar" className="text-xs font-semibold text-slate-800">
                      Aadhaar / Govt ID Number *
                    </label>
                    <input
                      id="v-aadhaar"
                      type="text"
                      required
                      value={form.aadhaarOrIdNumber}
                      onChange={(e) => updateField("aadhaarOrIdNumber", e.target.value)}
                      placeholder="12-digit Aadhaar or Passport/Voter ID"
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="v-ctype" className="text-xs font-semibold text-slate-800">
                        Company Entity Type *
                      </label>
                      <select
                        id="v-ctype"
                        required
                        value={form.companyType}
                        onChange={(e) => updateField("companyType", e.target.value)}
                        className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                      >
                        <option value="">Select Entity Type</option>
                        {config.companyTypes.map((ct) => (
                          <option key={ct} value={ct}>
                            {ct}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="v-creg" className="text-xs font-semibold text-slate-800">
                        CIN / LLPIN / MSME / Shop Act No. *
                      </label>
                      <input
                        id="v-creg"
                        type="text"
                        required
                        value={form.companyRegistrationNumber}
                        onChange={(e) =>
                          updateField(
                            "companyRegistrationNumber",
                            e.target.value.toUpperCase()
                          )
                        }
                        placeholder="U74999KA2022PTC123456"
                        className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase text-slate-900 outline-none focus:border-blue-600"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="v-gst" className="text-xs font-semibold text-slate-800">
                        GSTIN (Optional)
                      </label>
                      <input
                        id="v-gst"
                        type="text"
                        maxLength={15}
                        value={form.gstNumber}
                        onChange={(e) => updateField("gstNumber", e.target.value.toUpperCase())}
                        placeholder="29ABCDE1234F1Z5"
                        className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase text-slate-900 outline-none focus:border-blue-600"
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Document Upload Tiles */}
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-blue-500 hover:bg-blue-50/40">
                  <Upload size={18} className="mb-1.5 text-blue-600" />
                  <span className="text-xs font-bold text-slate-800">
                    PAN Card Image *
                  </span>
                  <span className="mt-1 text-[11px] text-slate-500">
                    {docNames.panCardImage || "JPG, PNG, WebP (Max 2MB)"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleFileChange("panCardImage", e)}
                  />
                </label>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-blue-500 hover:bg-blue-50/40">
                  <Upload size={18} className="mb-1.5 text-blue-600" />
                  <span className="text-xs font-bold text-slate-800">
                    {form.registrationType === "company"
                      ? "Incorporation / MSME Doc *"
                      : "Aadhaar / Govt ID Image *"}
                  </span>
                  <span className="mt-1 text-[11px] text-slate-500">
                    {docNames.identityOrBusinessDocImage || "JPG, PNG, WebP (Max 2MB)"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleFileChange("identityOrBusinessDocImage", e)}
                  />
                </label>

                {form.registrationType === "company" && (
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-blue-500 hover:bg-blue-50/40">
                    <Upload size={18} className="mb-1.5 text-slate-500" />
                    <span className="text-xs font-bold text-slate-800">
                      GST Certificate (Optional)
                    </span>
                    <span className="mt-1 text-[11px] text-slate-500">
                      {docNames.gstCertificateImage || "JPG, PNG, WebP (Max 2MB)"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleFileChange("gstCertificateImage", e)}
                    />
                  </label>
                )}
              </div>
            </section>

            {/* 5. Optional Payout Bank Details */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <Landmark size={18} className="text-blue-600" />
                <h2 className="text-base font-bold text-slate-900">
                  5. Bank Settlement Account (Optional)
                </h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  value={form.bankAccountHolderName}
                  onChange={(e) => updateField("bankAccountHolderName", e.target.value)}
                  placeholder="Account Holder Name"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                />
                <input
                  type="text"
                  value={form.bankName}
                  onChange={(e) => updateField("bankName", e.target.value)}
                  placeholder="Bank Name (e.g., HDFC Bank)"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                />
                <input
                  type="text"
                  value={form.bankAccountNumber}
                  onChange={(e) => updateField("bankAccountNumber", e.target.value)}
                  placeholder="Account Number (9-18 digits)"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                />
                <input
                  type="text"
                  maxLength={11}
                  value={form.bankIfscCode}
                  onChange={(e) => updateField("bankIfscCode", e.target.value.toUpperCase())}
                  placeholder="IFSC Code (e.g., HDFC0001234)"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase text-slate-900 outline-none focus:border-blue-600"
                />
              </div>
            </section>

            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="h-12 w-full cursor-pointer rounded-xl bg-blue-600 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading
                ? "Encrypting & Submitting Registration..."
                : `Submit ${
                    form.registrationType === "company" ? "Company" : "Individual"
                  } Vendor Registration`}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

export default VendorRegisterPage;
