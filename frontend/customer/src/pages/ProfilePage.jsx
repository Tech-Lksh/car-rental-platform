import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BadgeCheck,
  Camera,
  CheckCircle2,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useAuth } from "../context/useAuth";
import { fetchHomeCatalog } from "../services/catalogService";
import {
  fetchProfile,
  removeProfilePhoto,
  updateProfile,
  uploadProfilePhoto,
} from "../services/profileService";

const getInitials = (name = "") => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CU";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const toFormState = (user) => ({
  fullName: user?.fullName || "",
  email: user?.email || "",
  phone: user?.phone || "",
  dateOfBirth: user?.dateOfBirth || "",
  gender: user?.gender || "",
  city: user?.city || "",
  address: user?.address || "",
  pincode: user?.pincode || "",
  emergencyContactName: user?.emergencyContactName || "",
  emergencyContactPhone: user?.emergencyContactPhone || "",
});

function ProfilePage() {
  const { user, token, updateUser } = useAuth();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState(() => toFormState(user));
  const [cities, setCities] = useState([]);
  const [genders, setGenders] = useState([]);
  const [photoUrl, setPhotoUrl] = useState(user?.profilePhoto || "");
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let mounted = true;
    Promise.all([fetchProfile(token), fetchHomeCatalog().catch(() => null)])
      .then(([profileRes, catalogRes]) => {
        if (!mounted) return;
        if (profileRes?.user) {
          setForm(toFormState(profileRes.user));
          setPhotoUrl(profileRes.user.profilePhoto || "");
          updateUser(profileRes.user);
        }
        if (catalogRes?.data) {
          setCities(catalogRes.data.cities || []);
          setGenders(catalogRes.data.config?.genders || []);
        }
      })
      .catch(() => {
        // Keep current session data if profile fetch is unavailable.
      })
      .finally(() => {
        if (mounted) setLoadingProfile(false);
      });

    return () => {
      mounted = false;
    };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handlePhotoSelect = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError("");
    setSuccess("");
    setUploadingPhoto(true);
    try {
      const result = await uploadProfilePhoto(token, file);
      const nextPhoto = result.photoUrl || "";
      setPhotoUrl(nextPhoto);
      updateUser({ ...(result.user || {}), profilePhoto: nextPhoto });
      setSuccess(result.message || "Profile photo updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setError("");
    setSuccess("");
    setUploadingPhoto(true);
    try {
      await removeProfilePhoto(token);
      setPhotoUrl("");
      updateUser({ profilePhoto: "" });
      setSuccess("Profile photo removed.");
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (form.fullName.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(form.phone.trim())) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (form.pincode && !/^\d{6}$/.test(form.pincode.trim())) {
      setError("Pincode must be 6 digits.");
      return;
    }
    if (
      form.emergencyContactPhone &&
      !/^[6-9]\d{9}$/.test(form.emergencyContactPhone.trim())
    ) {
      setError("Emergency contact phone must be a valid 10-digit mobile number.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        dateOfBirth: form.dateOfBirth,
        gender: form.gender,
        city: form.city,
        address: form.address.trim(),
        pincode: form.pincode.trim(),
        emergencyContactName: form.emergencyContactName.trim(),
        emergencyContactPhone: form.emergencyContactPhone.trim(),
      };
      const result = await updateProfile(token, payload);
      updateUser(result.user || payload);
      setSuccess(result.message || "Personal information updated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Navbar />

      <main className="flex-1 bg-slate-50 py-10">
        <div className="mx-auto max-w-5xl px-5">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <Link
                to="/"
                className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-blue-600"
              >
                <ArrowLeft size={14} />
                <span>Back to Home</span>
              </Link>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                My Profile
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Manage your personal information, emergency contact, and profile photo.
              </p>
            </div>
          </div>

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

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Profile Photo & Account Summary */}
            <aside className="lg:col-span-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col items-center text-center">
                  <div className="relative mb-4">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={form.fullName || "Customer avatar"}
                        className="h-28 w-28 rounded-full border-4 border-blue-50 object-cover shadow-sm"
                      />
                    ) : (
                      <div className="grid h-28 w-28 place-items-center rounded-full border-4 border-blue-50 bg-blue-600 text-2xl font-bold text-white shadow-sm">
                        {getInitials(form.fullName || user?.fullName)}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Upload profile photo"
                      className="absolute right-0 bottom-0 grid h-9 w-9 cursor-pointer place-items-center rounded-full border-2 border-white bg-slate-900 text-white shadow transition hover:bg-blue-600 disabled:opacity-60"
                    >
                      <Camera size={16} />
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoSelect}
                      className="hidden"
                    />
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    {form.fullName || user?.fullName || "Customer"}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {form.email || user?.email}
                  </p>

                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {user?.verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        <BadgeCheck size={14} />
                        OTP Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                        <ShieldAlert size={14} />
                        Verification Pending
                      </span>
                    )}
                  </div>

                  <div className="mt-5 flex w-full flex-col gap-2">
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:text-blue-600 disabled:opacity-60"
                    >
                      <Camera size={15} />
                      <span>
                        {uploadingPhoto
                          ? "Updating Photo..."
                          : photoUrl
                          ? "Change Profile Photo"
                          : "Upload Profile Photo"}
                      </span>
                    </button>

                    {photoUrl && (
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={handleRemovePhoto}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                      >
                        <Trash2 size={14} />
                        <span>Remove Photo</span>
                      </button>
                    )}
                  </div>

                  <p className="mt-3 text-[11px] text-slate-400">
                    JPG, PNG, or WebP up to 2 MB.
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <Link
                    to="/kyc"
                    className="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-3 text-xs font-semibold text-blue-700 transition hover:bg-blue-100/70"
                  >
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck size={16} />
                      <span>Identity &amp; Driving Licence KYC</span>
                    </span>
                    <span>Manage →</span>
                  </Link>
                </div>
              </div>
            </aside>

            {/* Personal Information Form */}
            <section className="lg:col-span-8">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                <div className="mb-5 border-b border-slate-100 pb-4">
                  <h2 className="text-lg font-bold text-slate-900">
                    Personal Information
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Keep your contact and address details accurate for smooth pickup and KYC verification.
                  </p>
                </div>

                {loadingProfile ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    Loading profile details...
                  </p>
                ) : (
                  <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="profile-name"
                          className="text-xs font-semibold text-slate-800"
                        >
                          Full Name
                        </label>
                        <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
                          <User size={16} className="shrink-0 text-slate-400" />
                          <input
                            id="profile-name"
                            type="text"
                            value={form.fullName}
                            onChange={(e) => updateField("fullName", e.target.value)}
                            required
                            className="w-full bg-transparent text-sm text-slate-900 outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="profile-email"
                          className="text-xs font-semibold text-slate-800"
                        >
                          Email Address
                        </label>
                        <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3">
                          <Mail size={16} className="shrink-0 text-slate-400" />
                          <input
                            id="profile-email"
                            type="email"
                            value={form.email}
                            readOnly
                            className="w-full cursor-not-allowed bg-transparent text-sm text-slate-500 outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="profile-phone"
                          className="text-xs font-semibold text-slate-800"
                        >
                          Mobile Number (+91)
                        </label>
                        <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
                          <Phone size={16} className="shrink-0 text-slate-400" />
                          <input
                            id="profile-phone"
                            type="tel"
                            maxLength={10}
                            value={form.phone}
                            onChange={(e) =>
                              updateField("phone", e.target.value.replace(/\D/g, ""))
                            }
                            required
                            className="w-full bg-transparent text-sm text-slate-900 outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="profile-dob"
                          className="text-xs font-semibold text-slate-800"
                        >
                          Date of Birth
                        </label>
                        <input
                          id="profile-dob"
                          type="date"
                          value={form.dateOfBirth}
                          onChange={(e) => updateField("dateOfBirth", e.target.value)}
                          className="h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="profile-gender"
                          className="text-xs font-semibold text-slate-800"
                        >
                          Gender
                        </label>
                        <select
                          id="profile-gender"
                          value={form.gender}
                          onChange={(e) => updateField("gender", e.target.value)}
                          className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                        >
                          <option value="">Prefer not to say</option>
                          {genders.map((genderOption) => (
                            <option key={genderOption} value={genderOption}>
                              {genderOption}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="profile-city"
                          className="text-xs font-semibold text-slate-800"
                        >
                          City
                        </label>
                        <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
                          <MapPin size={16} className="shrink-0 text-slate-400" />
                          <select
                            id="profile-city"
                            value={form.city}
                            onChange={(e) => updateField("city", e.target.value)}
                            className="w-full bg-transparent text-sm text-slate-900 outline-none"
                          >
                            <option value="">Select city</option>
                            {cities.map((cityName) => (
                              <option key={cityName} value={cityName}>
                                {cityName}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5 sm:col-span-2">
                        <label
                          htmlFor="profile-address"
                          className="text-xs font-semibold text-slate-800"
                        >
                          Residential Address
                        </label>
                        <input
                          id="profile-address"
                          type="text"
                          placeholder="Flat / Street / Locality"
                          value={form.address}
                          onChange={(e) => updateField("address", e.target.value)}
                          className="h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="profile-pincode"
                          className="text-xs font-semibold text-slate-800"
                        >
                          Pincode
                        </label>
                        <input
                          id="profile-pincode"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="400001"
                          value={form.pincode}
                          onChange={(e) =>
                            updateField("pincode", e.target.value.replace(/\D/g, ""))
                          }
                          className="h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="profile-emergency-name"
                          className="text-xs font-semibold text-slate-800"
                        >
                          Emergency Contact Name
                        </label>
                        <input
                          id="profile-emergency-name"
                          type="text"
                          placeholder="Relative or friend"
                          value={form.emergencyContactName}
                          onChange={(e) =>
                            updateField("emergencyContactName", e.target.value)
                          }
                          className="h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="profile-emergency-phone"
                          className="text-xs font-semibold text-slate-800"
                        >
                          Emergency Contact Phone
                        </label>
                        <input
                          id="profile-emergency-phone"
                          type="tel"
                          maxLength={10}
                          placeholder="9876543210"
                          value={form.emergencyContactPhone}
                          onChange={(e) =>
                            updateField(
                              "emergencyContactPhone",
                              e.target.value.replace(/\D/g, "")
                            )
                          }
                          className="h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end border-t border-slate-100 pt-4">
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Save size={16} />
                        <span>{saving ? "Saving Changes..." : "Save Changes"}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}

export default ProfilePage;
