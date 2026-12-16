import { useMemo, useState } from "react";
import {
  Calendar,
  Car,
  CheckCircle2,
  MapPin,
  Search,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { getDefaultSearchDates } from "../utils/formatters";

function HeroSection({ cities = [], locations = [], rentalModes = [], onSearch }) {
  const defaults = getDefaultSearchDates();
  const [rentalMode, setRentalMode] = useState("self_drive");
  const [city, setCity] = useState("All Cities");
  const [pickupLocation, setPickupLocation] = useState("");
  const [dropoffLocation, setDropoffLocation] = useState("");
  const [sameAsPickup, setSameAsPickup] = useState(true);
  const [pickupDate, setPickupDate] = useState(defaults.pickupDate);
  const [returnDate, setReturnDate] = useState(defaults.returnDate);
  const [dateError, setDateError] = useState("");

  const activeModeMeta = rentalModes.find((m) => m.id === rentalMode);

  const cityOptions = useMemo(() => {
    const normalized = cities
      .map((item) => (typeof item === "string" ? item : item?.name || item?.city))
      .filter(Boolean);
    if (normalized.length > 0) {
      return Array.from(new Set(normalized));
    }
    return Array.from(
      new Set(locations.map((loc) => loc.city).filter(Boolean))
    );
  }, [cities, locations]);

  const pickupSuggestions = useMemo(() => {
    if (city === "All Cities") {
      return Array.from(
        new Set(locations.flatMap((loc) => loc.pickupPoints || []))
      );
    }
    const matched = locations.find((loc) => loc.city === city);
    return matched?.pickupPoints || [];
  }, [locations, city]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (pickupDate && returnDate && returnDate < pickupDate) {
      setDateError("Return date must be on or after pickup date.");
      return;
    }
    setDateError("");
    const effectiveDropoff = sameAsPickup
      ? pickupLocation.trim()
      : dropoffLocation.trim();

    onSearch({
      rentalMode,
      city,
      pickupLocation: pickupLocation.trim(),
      dropoffLocation: effectiveDropoff,
      pickupDate,
      returnDate,
    });
  };

  return (
    <section
      id="top"
      className="border-b border-slate-200 bg-gradient-to-b from-white via-blue-50/40 to-slate-50 py-14 lg:py-16"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-600 ring-1 ring-blue-100">
            <ShieldCheck size={16} />
            <span>Verified Multi-Vendor Fleet · City &amp; Outstation</span>
          </div>

          <h1 className="mb-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
            Rent Verified Cars for{" "}
            <span className="text-blue-600">Self Drive</span> or{" "}
            <span className="text-blue-600">With Driver</span>
          </h1>

          <p className="mb-7 max-w-xl text-base leading-relaxed text-slate-500 sm:text-lg">
            Compare inspected hatchbacks, sedans, SUVs, EVs, and luxury cars
            across cities with transparent INR pricing and instant online
            booking.
          </p>

          <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-slate-800">
            <div className="inline-flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span>KYC &amp; RC Verified Cars</span>
            </div>
            <div className="inline-flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span>End-to-End Encrypted Data</span>
            </div>
            <div className="inline-flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span>Razorpay Secure Checkout</span>
            </div>
          </div>
        </div>

        <div
          id="search-panel"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 lg:col-span-6"
        >
          <div
            className="mb-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1.5"
            role="tablist"
            aria-label="Rental Mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={rentalMode === "self_drive"}
              onClick={() => setRentalMode("self_drive")}
              className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                rentalMode === "self_drive"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Car size={17} />
              <span>Self Drive</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={rentalMode === "with_driver"}
              onClick={() => setRentalMode("with_driver")}
              className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                rentalMode === "with_driver"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <UserCheck size={17} />
              <span>With Driver</span>
            </button>
          </div>

          {activeModeMeta?.hint && (
            <p className="mb-4 rounded-lg bg-blue-50 px-3 py-2 text-xs text-slate-600">
              {activeModeMeta.hint}
            </p>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="search-city" className="text-xs font-semibold text-slate-800">
                City
              </label>
              <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
                <MapPin size={16} className="shrink-0 text-slate-400" />
                <select
                  id="search-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full bg-transparent text-sm text-slate-900 outline-none"
                >
                  <option value="All Cities">All Cities</option>
                  {cityOptions.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pickup-location" className="text-xs font-semibold text-slate-800">
                  Pickup Location
                </label>
                <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
                  <MapPin size={16} className="shrink-0 text-slate-400" />
                  <input
                    id="pickup-location"
                    type="text"
                    list="hero-pickup-suggestions"
                    placeholder="Airport, hub, or landmark"
                    value={pickupLocation}
                    onChange={(e) => setPickupLocation(e.target.value)}
                    className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="dropoff-location" className="text-xs font-semibold text-slate-800">
                    Drop-off Location
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-slate-500">
                    <input
                      type="checkbox"
                      checked={sameAsPickup}
                      onChange={(e) => setSameAsPickup(e.target.checked)}
                    />
                    Same as pickup
                  </label>
                </div>
                <div
                  className={`flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15 ${
                    sameAsPickup ? "bg-slate-50" : "bg-white"
                  }`}
                >
                  <MapPin size={16} className="shrink-0 text-slate-400" />
                  <input
                    id="dropoff-location"
                    type="text"
                    list="hero-pickup-suggestions"
                    disabled={sameAsPickup}
                    placeholder={
                      sameAsPickup ? "Same as pickup location" : "Destination hub"
                    }
                    value={sameAsPickup ? pickupLocation : dropoffLocation}
                    onChange={(e) => setDropoffLocation(e.target.value)}
                    className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none disabled:text-slate-400"
                  />
                </div>
              </div>
            </div>

            <datalist id="hero-pickup-suggestions">
              {pickupSuggestions.map((point) => (
                <option key={point} value={point} />
              ))}
            </datalist>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pickup-date" className="text-xs font-semibold text-slate-800">
                  Pickup Date
                </label>
                <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
                  <Calendar size={16} className="shrink-0 text-slate-400" />
                  <input
                    id="pickup-date"
                    type="date"
                    min={defaults.pickupDate}
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    required
                    className="w-full bg-transparent text-sm text-slate-900 outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="return-date" className="text-xs font-semibold text-slate-800">
                  Return Date
                </label>
                <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
                  <Calendar size={16} className="shrink-0 text-slate-400" />
                  <input
                    id="return-date"
                    type="date"
                    min={pickupDate || defaults.pickupDate}
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    required
                    className="w-full bg-transparent text-sm text-slate-900 outline-none"
                  />
                </div>
              </div>
            </div>

            {dateError && (
              <p className="text-xs font-medium text-red-600">{dateError}</p>
            )}

            <button
              type="submit"
              className="mt-1 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 active:translate-y-px"
            >
              <Search size={18} />
              <span>Search Available Cars</span>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

export default HeroSection;
