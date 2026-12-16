import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  ShieldCheck,
  Tag,
  UserCheck,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import CarIllustration from "../components/CarIllustration";
import { useAuth } from "../context/useAuth";
import { useNotifications } from "../context/useNotifications";
import { fetchVehicleDetails } from "../services/catalogService";
import { createBooking, fetchBookingQuote } from "../services/bookingService";
import { formatINR, getDefaultSearchDates } from "../utils/formatters";

function BookingPage() {
  const { vehicleId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { token } = useAuth();
  const { refreshUnreadCount } = useNotifications();
  const defaults = getDefaultSearchDates();

  const [car, setCar] = useState(null);
  const [loadingCar, setLoadingCar] = useState(true);
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [couponMessage, setCouponMessage] = useState("");

  const [form, setForm] = useState(() => {
    const initialPickup = searchParams.get("pickupLocation") || "";
    const initialReturn = searchParams.get("dropoffLocation") || "";
    return {
      rentalMode: searchParams.get("rentalMode") || "self_drive",
      pickupDate: searchParams.get("pickupDate") || defaults.pickupDate,
      pickupTime: searchParams.get("pickupTime") || "09:00",
      returnDate: searchParams.get("returnDate") || defaults.returnDate,
      returnTime: searchParams.get("returnTime") || "09:00",
      pickupLocation: initialPickup,
      returnLocation: initialReturn,
      sameAsPickup: !initialReturn || initialReturn === initialPickup,
      tripNotes: "",
      couponCode: "",
      selectedAddOns: [],
    };
  });

  useEffect(() => {
    if (!vehicleId) return undefined;
    let mounted = true;
    fetchVehicleDetails(vehicleId)
      .then((res) => {
        if (!mounted) return;
        const data = res?.data;
        setCar(data);
        if (data) {
          setForm((prev) => {
            const validMode = (data.rentalModes || []).includes(prev.rentalMode)
              ? prev.rentalMode
              : data.rentalModes?.[0] || "self_drive";
            const defaultHub = data.pickupPoints?.[0] || data.city || "";
            return {
              ...prev,
              rentalMode: validMode,
              pickupLocation: prev.pickupLocation || defaultHub,
              returnLocation: prev.returnLocation || defaultHub,
            };
          });
        }
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Unable to load vehicle.");
      })
      .finally(() => {
        if (mounted) setLoadingCar(false);
      });

    return () => {
      mounted = false;
    };
  }, [vehicleId]);

  const effectiveReturnLocation = form.sameAsPickup
    ? form.pickupLocation
    : form.returnLocation;

  const selectedAddOnsKey = form.selectedAddOns.join(",");

  const requestQuote = async (overrides = {}) => {
    if (!car || !token) return;
    const current = { ...form, ...overrides };
    const nextReturn = current.sameAsPickup
      ? current.pickupLocation
      : current.returnLocation;

    if (!current.pickupLocation.trim() || !nextReturn.trim()) {
      return;
    }

    setQuoting(true);
    setError("");
    try {
      const res = await fetchBookingQuote(token, {
        vehicleId: car.id,
        rentalMode: current.rentalMode,
        pickupDate: current.pickupDate,
        pickupTime: current.pickupTime,
        returnDate: current.returnDate,
        returnTime: current.returnTime,
        pickupLocation: current.pickupLocation.trim(),
        returnLocation: nextReturn.trim(),
        tripNotes: current.tripNotes.trim(),
        couponCode: current.couponCode.trim(),
        selectedAddOns: current.selectedAddOns,
      });
      setQuote(res?.data || null);
      if (overrides.couponCode !== undefined) {
        setCouponMessage(
          res?.data?.pricing?.discountAmount > 0
            ? `Coupon ${res.data.pricing.couponCode} applied!`
            : ""
        );
      }
    } catch (err) {
      setError(err.message);
      setQuote(null);
    } finally {
      setQuoting(false);
    }
  };

  useEffect(() => {
    if (!car?.id || !token) return undefined;
    if (!form.pickupLocation.trim() || !effectiveReturnLocation.trim()) {
      return undefined;
    }

    let mounted = true;
    const timer = setTimeout(() => {
      setQuoting(true);
      fetchBookingQuote(token, {
        vehicleId: car.id,
        rentalMode: form.rentalMode,
        pickupDate: form.pickupDate,
        pickupTime: form.pickupTime,
        returnDate: form.returnDate,
        returnTime: form.returnTime,
        pickupLocation: form.pickupLocation.trim(),
        returnLocation: effectiveReturnLocation.trim(),
        tripNotes: form.tripNotes.trim(),
        couponCode: form.couponCode.trim(),
        selectedAddOns: form.selectedAddOns,
      })
        .then((res) => {
          if (!mounted) return;
          setQuote(res?.data || null);
          setError("");
        })
        .catch((err) => {
          if (!mounted) return;
          setError(err.message);
          setQuote(null);
        })
        .finally(() => {
          if (mounted) setQuoting(false);
        });
    }, 150);

    return () => {
      mounted = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    car?.id,
    token,
    form.rentalMode,
    form.pickupDate,
    form.pickupTime,
    form.returnDate,
    form.returnTime,
    form.pickupLocation,
    effectiveReturnLocation,
    selectedAddOnsKey,
  ]);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const toggleAddOn = (code) => {
    setForm((prev) => {
      const exists = prev.selectedAddOns.includes(code);
      return {
        ...prev,
        selectedAddOns: exists
          ? prev.selectedAddOns.filter((c) => c !== code)
          : [...prev.selectedAddOns, code],
      };
    });
  };

  const handleConfirmBooking = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.pickupLocation.trim() || !effectiveReturnLocation.trim()) {
      setError("Pickup and return locations are required.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await createBooking(token, {
        vehicleId: car.id,
        rentalMode: form.rentalMode,
        pickupDate: form.pickupDate,
        pickupTime: form.pickupTime,
        returnDate: form.returnDate,
        returnTime: form.returnTime,
        pickupLocation: form.pickupLocation.trim(),
        returnLocation: effectiveReturnLocation.trim(),
        tripNotes: form.tripNotes.trim(),
        couponCode: form.couponCode.trim(),
        selectedAddOns: form.selectedAddOns,
      });

      const bookingId = res?.data?.id;
      refreshUnreadCount();
      navigate(bookingId ? `/checkout/${bookingId}` : "/bookings", {
        replace: true,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const supportsSelfDrive = (car?.rentalModes || []).includes("self_drive");
  const supportsWithDriver = (car?.rentalModes || []).includes("with_driver");
  const extraCharges = quote?.pricing?.extraCharges;
  const extraPolicy = quote?.extraChargesPolicySnapshot;

  return (
    <>
      <Navbar />

      <main className="flex-1 bg-slate-50 py-10">
        <div className="mx-auto max-w-6xl px-5">
          <Link
            to={`/cars/${vehicleId}`}
            className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-blue-600"
          >
            <ArrowLeft size={14} />
            <span>Back to Car Details</span>
          </Link>

          <h1 className="mb-1 text-2xl font-bold text-slate-900 sm:text-3xl">
            Complete Your Booking
          </h1>
          <p className="mb-6 text-sm text-slate-500">
            Select pickup &amp; return date, time, locations, and review full pricing breakdown.
          </p>

          {loadingCar ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading booking details...
            </div>
          ) : !car ? (
            <div className="rounded-2xl border border-red-200 bg-white p-8 text-center text-sm text-red-700">
              {error || "Vehicle not found."}
            </div>
          ) : (
            <form
              onSubmit={handleConfirmBooking}
              className="grid gap-8 lg:grid-cols-12 lg:items-start"
            >
              {/* Left Column */}
              <div className="flex flex-col gap-6 lg:col-span-7">
                {/* Rental Mode */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="mb-3 text-base font-bold text-slate-900">
                    1. Rental Mode
                  </h2>
                  <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-100 p-1.5">
                    <button
                      type="button"
                      disabled={!supportsSelfDrive}
                      onClick={() => updateField("rentalMode", "self_drive")}
                      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        form.rentalMode === "self_drive"
                          ? "bg-white text-blue-600 shadow-sm"
                          : "text-slate-600"
                      }`}
                    >
                      <Car size={16} />
                      <span>Self Drive</span>
                    </button>
                    <button
                      type="button"
                      disabled={!supportsWithDriver}
                      onClick={() => updateField("rentalMode", "with_driver")}
                      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        form.rentalMode === "with_driver"
                          ? "bg-white text-blue-600 shadow-sm"
                          : "text-slate-600"
                      }`}
                    >
                      <UserCheck size={16} />
                      <span>With Driver</span>
                    </button>
                  </div>

                  {form.rentalMode === "self_drive" &&
                    quote &&
                    !quote.kycEligible && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                        <AlertCircle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                        <span>
                          {quote.kycMessage}{" "}
                          <Link to="/kyc" className="font-bold text-blue-700 underline">
                            Go to KYC Verification →
                          </Link>
                        </span>
                      </div>
                    )}
                </section>

                {/* Date & Time */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="mb-4 text-base font-bold text-slate-900">
                    2. Pickup &amp; Return Date and Time
                  </h2>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="bk-pdate" className="text-xs font-semibold text-slate-800">
                        Pickup Date
                      </label>
                      <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3">
                        <Calendar size={15} className="text-slate-400" />
                        <input
                          id="bk-pdate"
                          type="date"
                          min={defaults.pickupDate}
                          value={form.pickupDate}
                          onChange={(e) => updateField("pickupDate", e.target.value)}
                          required
                          className="w-full bg-transparent text-sm text-slate-900 outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="bk-ptime" className="text-xs font-semibold text-slate-800">
                        Pickup Time
                      </label>
                      <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3">
                        <Clock size={15} className="text-slate-400" />
                        <input
                          id="bk-ptime"
                          type="time"
                          value={form.pickupTime}
                          onChange={(e) => updateField("pickupTime", e.target.value)}
                          required
                          className="w-full bg-transparent text-sm text-slate-900 outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="bk-rdate" className="text-xs font-semibold text-slate-800">
                        Return Date
                      </label>
                      <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3">
                        <Calendar size={15} className="text-slate-400" />
                        <input
                          id="bk-rdate"
                          type="date"
                          min={form.pickupDate || defaults.pickupDate}
                          value={form.returnDate}
                          onChange={(e) => updateField("returnDate", e.target.value)}
                          required
                          className="w-full bg-transparent text-sm text-slate-900 outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="bk-rtime" className="text-xs font-semibold text-slate-800">
                        Return Time
                      </label>
                      <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3">
                        <Clock size={15} className="text-slate-400" />
                        <input
                          id="bk-rtime"
                          type="time"
                          value={form.returnTime}
                          onChange={(e) => updateField("returnTime", e.target.value)}
                          required
                          className="w-full bg-transparent text-sm text-slate-900 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </section>

                {/* Locations */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="mb-4 text-base font-bold text-slate-900">
                    3. Pickup &amp; Return Location
                  </h2>

                  <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="bk-ploc" className="text-xs font-semibold text-slate-800">
                        Pickup Location
                      </label>
                      <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3">
                        <MapPin size={15} className="text-slate-400" />
                        <input
                          id="bk-ploc"
                          type="text"
                          list="booking-pickup-hubs"
                          placeholder="Select hub or enter pickup address"
                          value={form.pickupLocation}
                          onChange={(e) =>
                            updateField("pickupLocation", e.target.value)
                          }
                          required
                          className="w-full bg-transparent text-sm text-slate-900 outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="bk-rloc" className="text-xs font-semibold text-slate-800">
                          Return Location
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                          <input
                            type="checkbox"
                            checked={form.sameAsPickup}
                            onChange={(e) =>
                              updateField("sameAsPickup", e.target.checked)
                            }
                          />
                          Same as pickup location
                        </label>
                      </div>
                      <div
                        className={`flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 ${
                          form.sameAsPickup ? "bg-slate-50" : "bg-white"
                        }`}
                      >
                        <MapPin size={15} className="text-slate-400" />
                        <input
                          id="bk-rloc"
                          type="text"
                          list="booking-pickup-hubs"
                          disabled={form.sameAsPickup}
                          placeholder="Return hub or drop-off location"
                          value={
                            form.sameAsPickup
                              ? form.pickupLocation
                              : form.returnLocation
                          }
                          onChange={(e) =>
                            updateField("returnLocation", e.target.value)
                          }
                          required
                          className="w-full bg-transparent text-sm text-slate-900 outline-none disabled:text-slate-400"
                        />
                      </div>
                    </div>

                    <datalist id="booking-pickup-hubs">
                      {(car.pickupPoints || []).map((pt) => (
                        <option key={pt} value={pt} />
                      ))}
                    </datalist>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="bk-notes" className="text-xs font-semibold text-slate-800">
                        Trip / Destination Notes (Optional)
                      </label>
                      <textarea
                        id="bk-notes"
                        rows={2}
                        placeholder={
                          form.rentalMode === "with_driver"
                            ? "Share destination city, airport flight number, or trip stops..."
                            : "Any special handover instructions..."
                        }
                        value={form.tripNotes}
                        onChange={(e) => updateField("tripNotes", e.target.value)}
                        className="rounded-xl border border-slate-200 p-3 text-sm text-slate-900 outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>
                </section>

                {/* Dynamic Optional Add-ons (when configured in DB) */}
                {quote?.availableAddOns?.length > 0 && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h2 className="mb-3 text-base font-bold text-slate-900">
                      4. Optional Extra Add-ons
                    </h2>
                    <div className="flex flex-col gap-2.5">
                      {quote.availableAddOns.map((addOn) => {
                        const checked = form.selectedAddOns.includes(addOn.code);
                        return (
                          <label
                            key={addOn.code}
                            className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                              checked
                                ? "border-blue-600 bg-blue-50/50"
                                : "border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleAddOn(addOn.code)}
                                className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
                              />
                              <div>
                                <div className="text-sm font-semibold text-slate-900">
                                  {addOn.name}
                                </div>
                                {addOn.description && (
                                  <div className="text-xs text-slate-500">
                                    {addOn.description}
                                  </div>
                                )}
                              </div>
                            </div>
                            <span className="shrink-0 text-sm font-bold text-slate-900">
                              +{formatINR(addOn.computedAmount)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>

              {/* Right Column: Pricing Breakdown */}
              <aside className="lg:sticky lg:top-24 lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-900/5">
                  <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-4">
                    <div className="w-24 shrink-0 overflow-hidden rounded-xl border border-slate-100">
                      {car.images?.[0] ? (
                        <img
                          src={car.images[0]}
                          alt={car.name}
                          className="h-16 w-full object-cover"
                        />
                      ) : (
                        <CarIllustration
                          category={car.category}
                          accentColor={car.accentColor}
                        />
                      )}
                    </div>
                    <div>
                      <span className="text-[11px] font-bold tracking-wider text-blue-600 uppercase">
                        {car.year} · {car.category}
                      </span>
                      <h2 className="text-base font-bold text-slate-900">
                        {car.brand} {car.name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {car.city} · {car.vendorName}
                      </p>
                    </div>
                  </div>

                  {/* Coupon Input */}
                  <div className="mb-4 flex gap-2">
                    <div className="flex h-10 flex-1 items-center gap-2 rounded-xl border border-slate-200 px-3">
                      <Tag size={14} className="text-slate-400" />
                      <input
                        type="text"
                        placeholder="Promo / Coupon code"
                        value={form.couponCode}
                        onChange={(e) =>
                          updateField("couponCode", e.target.value.toUpperCase())
                        }
                        className="w-full bg-transparent text-xs font-semibold uppercase text-slate-900 outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={quoting}
                      onClick={() => requestQuote({ couponCode: form.couponCode })}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-800 hover:border-blue-600 hover:text-blue-600"
                    >
                      Apply
                    </button>
                  </div>

                  {couponMessage && (
                    <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 size={14} />
                      <span>{couponMessage}</span>
                    </p>
                  )}

                  {quote && (
                    <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 text-sm">
                      {/* 1. Rental Amount */}
                      <div>
                        <div className="mb-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                          Rental Amount
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>
                            Base Rental ({quote.billableDays}d ×{" "}
                            {formatINR(quote.pricing.dailyRate)})
                          </span>
                          <span className="font-semibold text-slate-900">
                            {formatINR(quote.pricing.baseAmount)}
                          </span>
                        </div>

                        {quote.pricing.weekendDays > 0 && (
                          <div className="text-[11px] text-slate-400">
                            Includes {quote.pricing.weekendDays} weekend day rate(s)
                          </div>
                        )}

                        {quote.pricing.driverAllowance > 0 && (
                          <div className="mt-1 flex justify-between text-slate-600">
                            <span>Driver Allowance ({quote.billableDays}d)</span>
                            <span className="font-semibold text-slate-900">
                              {formatINR(quote.pricing.driverAllowance)}
                            </span>
                          </div>
                        )}

                        {quote.pricing.discountAmount > 0 && (
                          <div className="mt-1 flex justify-between text-emerald-700">
                            <span>Coupon Discount ({quote.pricing.couponCode})</span>
                            <span className="font-semibold">
                              −{formatINR(quote.pricing.discountAmount)}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* 2. Extra Charges */}
                      {extraCharges && extraCharges.totalExtraCharges > 0 && (
                        <div className="border-t border-slate-100 pt-2.5">
                          <div className="mb-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                            Extra Charges
                          </div>
                          {extraCharges.differentDropoffFee > 0 && (
                            <div className="flex justify-between text-slate-600">
                              <span>Different Drop-off Fee</span>
                              <span className="font-semibold text-slate-900">
                                {formatINR(extraCharges.differentDropoffFee)}
                              </span>
                            </div>
                          )}
                          {extraCharges.platformFee > 0 && (
                            <div className="mt-1 flex justify-between text-slate-600">
                              <span>Platform Service Fee</span>
                              <span className="font-semibold text-slate-900">
                                {formatINR(extraCharges.platformFee)}
                              </span>
                            </div>
                          )}
                          {(extraCharges.selectedAddOns || []).map((item) => (
                            <div
                              key={item.code}
                              className="mt-1 flex justify-between text-slate-600"
                            >
                              <span>{item.name}</span>
                              <span className="font-semibold text-slate-900">
                                {formatINR(item.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 3. Taxes */}
                      <div className="border-t border-slate-100 pt-2.5">
                        <div className="mb-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                          Taxes
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>
                            {quote.pricing.taxLabel || "GST"} ({quote.pricing.taxPercent}%)
                          </span>
                          <span className="font-semibold text-slate-900">
                            {formatINR(quote.pricing.taxAmount)}
                          </span>
                        </div>
                      </div>

                      {/* 4. Deposit */}
                      <div className="border-t border-slate-100 pt-2.5">
                        <div className="mb-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                          Security Deposit
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Refundable Security Deposit</span>
                          <span className="font-semibold text-slate-900">
                            {formatINR(quote.pricing.securityDeposit)}
                          </span>
                        </div>
                      </div>

                      {/* Total Payable */}
                      <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-slate-900">
                        <span>Total Payable</span>
                        <span>{formatINR(quote.pricing.totalPayable)}</span>
                      </div>

                      {/* Variable Extra Charges Policy */}
                      {extraPolicy &&
                        (extraPolicy.extraKmCharge > 0 ||
                          extraPolicy.lateReturnPenaltyPerHour > 0 ||
                          extraPolicy.fuelPolicy) && (
                          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                            <div className="mb-1 inline-flex items-center gap-1.5 font-bold text-slate-800">
                              <Info size={14} className="text-blue-600" />
                              <span>Post-Trip Extra Charge Schedule</span>
                            </div>
                            <ul className="flex flex-col gap-1">
                              {extraPolicy.extraKmCharge > 0 && (
                                <li>
                                  Extra Km: <strong>{formatINR(extraPolicy.extraKmCharge)}/km</strong>
                                </li>
                              )}
                              {extraPolicy.lateReturnPenaltyPerHour > 0 && (
                                <li>
                                  Late Return: <strong>{formatINR(extraPolicy.lateReturnPenaltyPerHour)}/hr</strong>
                                </li>
                              )}
                              {extraPolicy.fuelPolicy && (
                                <li>Fuel Policy: {extraPolicy.fuelPolicy}</li>
                              )}
                            </ul>
                          </div>
                        )}

                      <div className="rounded-xl bg-blue-50/70 p-3 text-xs text-slate-600">
                        <div className="mb-1 inline-flex items-center gap-1.5 font-bold text-slate-800">
                          <ShieldCheck size={14} className="text-blue-600" />
                          <span>Cancellation Policy Snapshot</span>
                        </div>
                        <p>{quote.cancellationPolicySnapshot?.summary}</p>
                      </div>
                    </div>
                  )}

                  {error && (
                    <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      quoting ||
                      (form.rentalMode === "self_drive" &&
                        quote &&
                        !quote.kycEligible)
                    }
                    className="mt-5 inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting
                      ? "Creating Booking..."
                      : quoting
                      ? "Calculating Quote..."
                      : "Proceed to Checkout"}
                  </button>
                </div>
              </aside>
            </form>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default BookingPage;
