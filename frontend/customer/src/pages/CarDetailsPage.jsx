import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Flag,
  Fuel,
  Gauge,
  Heart,
  MapPin,
  Settings2,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Star,
  UserCheck,
  Users,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import CarIllustration from "../components/CarIllustration";
import { useAuth } from "../context/useAuth";
import { useWishlist } from "../context/useWishlist";
import { fetchHealthStatus } from "../services/apiClient";
import { fetchVehicleDetails } from "../services/catalogService";
import { fetchMyKyc } from "../services/kycService";
import { fetchVehicleReviews, reportReview } from "../services/reviewService";
import { formatINR, getDefaultSearchDates } from "../utils/formatters";

function CarDetailsPage() {
  const { vehicleId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, token } = useAuth();
  const { isWishlisted, toggleFavourite } = useWishlist();
  const defaults = getDefaultSearchDates();

  const [health, setHealth] = useState(null);
  const [car, setCar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [imageBroken, setImageBroken] = useState(false);

  const [pickupDate, setPickupDate] = useState(
    searchParams.get("pickupDate") || defaults.pickupDate
  );
  const [pickupTime, setPickupTime] = useState(
    searchParams.get("pickupTime") || "09:00"
  );
  const [returnDate, setReturnDate] = useState(
    searchParams.get("returnDate") || defaults.returnDate
  );
  const [returnTime, setReturnTime] = useState(
    searchParams.get("returnTime") || "09:00"
  );
  const [pickupLocation, setPickupLocation] = useState(
    searchParams.get("pickupLocation") || ""
  );
  const [dropoffLocation, setDropoffLocation] = useState(
    searchParams.get("dropoffLocation") || ""
  );
  const [rentalMode, setRentalMode] = useState(
    searchParams.get("rentalMode") || ""
  );
  const [kycInfo, setKycInfo] = useState(null);
  const [bookingNotice, setBookingNotice] = useState("");
  const [reviewsData, setReviewsData] = useState({
    reviews: [],
    summary: { total: 0, averageRating: 0, distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } },
  });
  const [reportMessage, setReportMessage] = useState("");

  useEffect(() => {
    let mounted = true;
    fetchHealthStatus()
      .then((res) => {
        if (mounted && res?.data) setHealth(res.data);
      })
      .catch(() => {});

    if (isAuthenticated && token) {
      fetchMyKyc(token)
        .then((res) => {
          if (mounted && res?.kyc) setKycInfo(res.kyc);
        })
        .catch(() => {});
    }

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, token]);

  useEffect(() => {
    if (!vehicleId) return undefined;
    let mounted = true;
    fetchVehicleReviews(vehicleId)
      .then((res) => {
        if (!mounted) return;
        setReviewsData({
          reviews: res?.data || [],
          summary: res?.summary || {
            total: 0,
            averageRating: 0,
            distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
          },
        });
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [vehicleId]);

  useEffect(() => {
    if (!vehicleId) return undefined;
    if (pickupDate && returnDate && returnDate < pickupDate) {
      return undefined;
    }

    let mounted = true;
    fetchVehicleDetails(vehicleId, { pickupDate, returnDate })
      .then((res) => {
        if (!mounted) return;
        const data = res?.data;
        setCar(data);
        setError("");
        if (data) {
          setRentalMode((prev) => {
            if (prev && (data.rentalModes || []).includes(prev)) return prev;
            return data.rentalModes?.[0] || "self_drive";
          });
          setPickupLocation((prev) => prev || data.pickupPoints?.[0] || data.city);
          setDropoffLocation(
            (prev) => prev || data.pickupPoints?.[0] || data.city
          );
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Failed to load vehicle details.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [vehicleId, pickupDate, returnDate]);

  const images = useMemo(() => {
    if (!car?.images) return [];
    return car.images.filter(Boolean);
  }, [car]);

  const supportsSelfDrive = (car?.rentalModes || []).includes("self_drive");
  const supportsWithDriver = (car?.rentalModes || []).includes("with_driver");

  const rentalDays = car?.rentalDays || 1;
  const baseRental = (car?.dailyPrice || 0) * rentalDays;
  const driverAddon =
    rentalMode === "with_driver"
      ? (car?.withDriverDailyAddon || 0) * rentalDays
      : 0;
  const estimatedRentalSubtotal = baseRental + driverAddon;

  const activeModeConfig = (car?.rentalModeConfig || []).find(
    (item) => item.id === rentalMode
  );

  const specItems = useMemo(() => {
    if (!car) return [];
    const specs = car.specifications || {};
    return [
      { label: "Fuel Type", value: car.fuel, Icon: Fuel },
      { label: "Transmission", value: car.transmission, Icon: Settings2 },
      { label: "Seating", value: `${car.seats} Seats`, Icon: Users },
      { label: "Air Conditioning", value: car.ac ? "AC Available" : "Non-AC", Icon: Snowflake },
      specs.engine ? { label: "Engine", value: specs.engine, Icon: Gauge } : null,
      specs.mileage ? { label: "Mileage", value: specs.mileage, Icon: Gauge } : null,
      specs.bootSpace ? { label: "Boot Space", value: specs.bootSpace, Icon: Car } : null,
      specs.fuelTankCapacity
        ? { label: "Fuel Tank", value: specs.fuelTankCapacity, Icon: Fuel }
        : null,
      specs.airbags
        ? { label: "Airbags", value: `${specs.airbags} Airbags`, Icon: ShieldCheck }
        : null,
      typeof specs.abs === "boolean"
        ? { label: "ABS", value: specs.abs ? "Standard" : "No", Icon: ShieldCheck }
        : null,
    ].filter(Boolean);
  }, [car]);

  const policyRows = useMemo(() => {
    if (!car) return [];
    const pol = car.policies || {};
    return [
      pol.fuelPolicy ? { label: "Fuel Policy", value: pol.fuelPolicy } : null,
      pol.extraKmCharge
        ? { label: "Extra Km Charge", value: `${formatINR(pol.extraKmCharge)} / km` }
        : null,
      pol.lateReturnPenaltyPerHour
        ? {
            label: "Late Return Fee",
            value: `${formatINR(pol.lateReturnPenaltyPerHour)} / hour`,
          }
        : null,
      pol.minDriverAge
        ? { label: "Minimum Driver Age", value: `${pol.minDriverAge} years` }
        : null,
      pol.securityDepositPolicy
        ? { label: "Security Deposit", value: pol.securityDepositPolicy }
        : null,
      pol.cancellationPolicySummary
        ? { label: "Cancellation Policy", value: pol.cancellationPolicySummary }
        : null,
      {
        label: "Smoking / Pets",
        value: `${pol.smokingAllowed ? "Smoking Allowed" : "No Smoking"} · ${
          pol.petsAllowed ? "Pets Allowed" : "No Pets"
        }`,
      },
    ].filter(Boolean);
  }, [car]);

  const handleProceed = () => {
    setBookingNotice("");
    if (pickupDate && returnDate && returnDate < pickupDate) {
      setBookingNotice("Return date must be on or after pickup date.");
      return;
    }
    if (car && !car.isAvailableForDates) {
      setBookingNotice("Selected dates are unavailable. Please pick another range.");
      return;
    }
    const params = new URLSearchParams({
      pickupDate,
      pickupTime,
      returnDate,
      returnTime,
      pickupLocation,
      dropoffLocation,
      rentalMode,
    });
    navigate(`/book/${car.id}?${params.toString()}`);
  };

  return (
    <>
      <Navbar health={health} />

      <main className="flex-1 bg-slate-50 py-8">
        <div className="mx-auto max-w-7xl px-5">
          <Link
            to="/cars"
            className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-blue-600"
          >
            <ArrowLeft size={14} />
            <span>Back to Available Cars</span>
          </Link>

          {loading ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-7" />
              <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-5" />
            </div>
          ) : error || !car ? (
            <div className="rounded-2xl border border-red-200 bg-white p-10 text-center">
              <h1 className="text-xl font-bold text-slate-900">
                {error || "Car not found"}
              </h1>
              <Link
                to="/cars"
                className="mt-4 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
              >
                Browse Available Cars
              </Link>
            </div>
          ) : (
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              {/* Left Column: Gallery + Specs + Features + Policies */}
              <div className="flex flex-col gap-6 lg:col-span-7">
                {/* Images Gallery */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="relative">
                    {images.length > 0 && !imageBroken ? (
                      <img
                        src={images[activeImageIdx] || images[0]}
                        alt={`${car.brand} ${car.name}`}
                        onError={() => setImageBroken(true)}
                        className="h-72 w-full object-cover sm:h-96"
                      />
                    ) : (
                      <div className="py-6">
                        <CarIllustration
                          category={car.category}
                          accentColor={car.accentColor}
                        />
                      </div>
                    )}

                    {car.featuredTag && (
                      <span className="absolute top-4 left-4 rounded-full bg-slate-900/85 px-3 py-1 text-xs font-bold text-white">
                        {car.featuredTag}
                      </span>
                    )}
                    {car.verified && (
                      <span className="absolute top-4 right-4 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                        <BadgeCheck size={15} />
                        RC &amp; Insurance Verified
                      </span>
                    )}
                  </div>

                  {images.length > 1 && !imageBroken && (
                    <div className="flex gap-2.5 overflow-x-auto border-t border-slate-100 p-3">
                      {images.map((imgUrl, idx) => (
                        <button
                          key={imgUrl}
                          type="button"
                          onClick={() => setActiveImageIdx(idx)}
                          className={`h-16 w-24 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 transition ${
                            activeImageIdx === idx
                              ? "border-blue-600"
                              : "border-transparent opacity-70 hover:opacity-100"
                          }`}
                        >
                          <img
                            src={imgUrl}
                            alt={`${car.name} view ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-slate-100 p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold tracking-wider text-blue-600 uppercase">
                          {car.year} · {car.category}
                        </span>
                        <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                          {car.brand} {car.name}
                        </h1>
                        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-500">
                          <MapPin size={15} className="text-blue-600" />
                          <span>
                            {car.city} · Operated by{" "}
                            <strong className="text-slate-800">{car.vendorName}</strong>
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-900">
                          <Star size={16} fill="#f59e0b" color="#f59e0b" />
                          <span>{Number(car.rating || 0).toFixed(1)}</span>
                          <span className="font-medium text-slate-500">
                            ({car.reviewsCount || 0} reviews)
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={async () => {
                            const res = await toggleFavourite(car.id);
                            if (res?.requiresAuth) {
                              navigate("/login", {
                                state: { notice: "Please sign in to save favourite cars." },
                              });
                            }
                          }}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                            isWishlisted(car.id)
                              ? "border-rose-200 bg-rose-50 text-rose-600"
                              : "border-slate-200 bg-white text-slate-600 hover:border-rose-200 hover:text-rose-600"
                          }`}
                        >
                          <Heart
                            size={15}
                            fill={isWishlisted(car.id) ? "currentColor" : "none"}
                          />
                          <span>{isWishlisted(car.id) ? "Saved" : "Save"}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Specifications */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="mb-4 text-lg font-bold text-slate-900">
                    Specifications
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                    {specItems.map((spec) => {
                      const Icon = spec.Icon;
                      return (
                        <div
                          key={spec.label}
                          className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                        >
                          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-blue-600 shadow-xs">
                            <Icon size={17} />
                          </div>
                          <div>
                            <div className="text-[11px] font-medium text-slate-500">
                              {spec.label}
                            </div>
                            <div className="text-sm font-bold text-slate-900">
                              {spec.value}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Features */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 flex items-center gap-2">
                    <Sparkles size={18} className="text-blue-600" />
                    <h2 className="text-lg font-bold text-slate-900">Features</h2>
                  </div>

                  {(car.features || []).length > 0 ? (
                    <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                      {car.features.map((feat) => (
                        <div
                          key={feat}
                          className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-800"
                        >
                          <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      Standard safety and comfort features included.
                    </p>
                  )}
                </section>

                {/* Policies */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 flex items-center gap-2">
                    <ShieldCheck size={18} className="text-blue-600" />
                    <h2 className="text-lg font-bold text-slate-900">
                      Rental Policies
                    </h2>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {policyRows.map((row) => (
                      <div
                        key={row.label}
                        className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center"
                      >
                        <span className="text-xs font-semibold text-slate-500">
                          {row.label}
                        </span>
                        <span className="text-sm font-semibold text-slate-900">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Customer Ratings & Feedback */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Ratings &amp; Customer Feedback
                      </h2>
                      <p className="text-xs text-slate-500">
                        Verified reviews from completed trips.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2 text-amber-900">
                      <Star size={18} fill="#f59e0b" color="#f59e0b" />
                      <span className="text-lg font-extrabold">
                        {Number(reviewsData.summary.averageRating || car.rating || 0).toFixed(1)}
                      </span>
                      <span className="text-xs text-amber-700">
                        ({reviewsData.summary.total} reviews)
                      </span>
                    </div>
                  </div>

                  {reviewsData.summary.total > 0 && (
                    <div className="mb-6 flex flex-col gap-1.5">
                      {[5, 4, 3, 2, 1].map((star) => {
                        const count = reviewsData.summary.distribution?.[star] || 0;
                        const pct = Math.round((count / reviewsData.summary.total) * 100);
                        return (
                          <div key={star} className="flex items-center gap-3 text-xs">
                            <span className="w-8 font-semibold text-slate-600">{star}★</span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-amber-400"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="w-8 text-right text-slate-500">{count}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {reportMessage && (
                    <div className="mb-4 rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-800">
                      {reportMessage}
                    </div>
                  )}

                  {reviewsData.reviews.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No customer reviews yet for this car. Complete a booking to leave the first review.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-4">
                      {reviewsData.reviews.map((rev) => (
                        <article
                          key={rev.id}
                          className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-sm font-bold text-slate-900">
                                {rev.customerName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {rev.rentalMode === "self_drive" ? "Self Drive" : "With Driver"} ·{" "}
                                {new Date(rev.createdAt).toLocaleDateString("en-IN")}
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-slate-900 shadow-2xs">
                                <Star size={13} fill="#f59e0b" color="#f59e0b" />
                                {rev.rating}.0
                              </span>
                              {isAuthenticated && (
                                <button
                                  type="button"
                                  title="Report review"
                                  onClick={async () => {
                                    try {
                                      const res = await reportReview(
                                        token,
                                        rev.id,
                                        "Reported by customer"
                                      );
                                      setReportMessage(res?.message || "Reported.");
                                    } catch {
                                      setReportMessage("Could not report review.");
                                    }
                                  }}
                                  className="cursor-pointer rounded-lg p-1 text-slate-400 hover:text-red-600"
                                >
                                  <Flag size={13} />
                                </button>
                              )}
                            </div>
                          </div>

                          {rev.title && (
                            <h3 className="mt-2 text-sm font-semibold text-slate-900">
                              {rev.title}
                            </h3>
                          )}
                          <p className="mt-1 text-sm text-slate-600">{rev.comment}</p>

                          {rev.vendorReply && (
                            <div className="mt-3 rounded-lg border border-blue-100 bg-white p-3 text-xs text-slate-700">
                              <strong className="text-blue-700">Vendor Reply:</strong>{" "}
                              {rev.vendorReply}
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Right Column: Rental Mode + Booking Estimator */}
              <aside className="lg:sticky lg:top-24 lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-900/5">
                  <div className="mb-5 flex items-baseline justify-between border-b border-slate-100 pb-4">
                    <div>
                      <span className="text-xs font-semibold text-slate-500">
                        Daily Base Rate
                      </span>
                      <div className="text-3xl font-extrabold text-slate-900">
                        {formatINR(car.dailyPrice)}
                        <span className="text-sm font-medium text-slate-500">
                          /day
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-slate-500">Refundable Deposit</span>
                      <div className="text-sm font-bold text-slate-900">
                        {formatINR(car.securityDeposit)}
                      </div>
                    </div>
                  </div>

                  {/* Rental Mode Selector */}
                  <div className="mb-4">
                    <span className="mb-2 block text-xs font-bold tracking-wider text-slate-800 uppercase">
                      Select Rental Mode
                    </span>
                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1.5">
                      <button
                        type="button"
                        disabled={!supportsSelfDrive}
                        onClick={() => setRentalMode("self_drive")}
                        className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                          rentalMode === "self_drive"
                            ? "bg-white text-blue-600 shadow-sm"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Car size={16} />
                        <span>Self Drive</span>
                      </button>

                      <button
                        type="button"
                        disabled={!supportsWithDriver}
                        onClick={() => setRentalMode("with_driver")}
                        className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                          rentalMode === "with_driver"
                            ? "bg-white text-blue-600 shadow-sm"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <UserCheck size={16} />
                        <span>With Driver</span>
                      </button>
                    </div>

                    {activeModeConfig?.hint && (
                      <p className="mt-2 text-xs text-slate-500">
                        {activeModeConfig.hint}
                      </p>
                    )}

                    {rentalMode === "self_drive" && (
                      <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
                        {isAuthenticated ? (
                          kycInfo?.selfDriveEligible ? (
                            <span className="font-semibold text-emerald-700">
                              ✓ Your Driving Licence KYC is verified for Self Drive.
                            </span>
                          ) : (
                            <span>
                              Self Drive requires valid Driving Licence verification.{" "}
                              <Link to="/kyc" className="font-bold underline">
                                Complete KYC →
                              </Link>
                            </span>
                          )
                        ) : (
                          <span>
                            Valid Driving Licence KYC is compulsory for Self Drive.{" "}
                            <Link to="/login" className="font-bold underline">
                              Sign in
                            </Link>{" "}
                            to verify.
                          </span>
                        )}
                      </div>
                    )}

                    {rentalMode === "with_driver" && (
                      <div className="mt-3 rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2.5 text-xs text-purple-900">
                        Vendor assigns a verified driver after booking confirmation.
                        {car.withDriverDailyAddon > 0 && (
                          <> Driver allowance: {formatINR(car.withDriverDailyAddon)}/day.</>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Dates, Times & Pickup / Drop-off */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="detail-pickup-date" className="text-xs font-semibold text-slate-700">
                        Pickup Date
                      </label>
                      <div className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3">
                        <Calendar size={14} className="text-slate-400" />
                        <input
                          id="detail-pickup-date"
                          type="date"
                          min={defaults.pickupDate}
                          value={pickupDate}
                          onChange={(e) => setPickupDate(e.target.value)}
                          className="w-full bg-transparent text-xs text-slate-900 outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label htmlFor="detail-pickup-time" className="text-xs font-semibold text-slate-700">
                        Pickup Time
                      </label>
                      <div className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3">
                        <Clock size={14} className="text-slate-400" />
                        <input
                          id="detail-pickup-time"
                          type="time"
                          value={pickupTime}
                          onChange={(e) => setPickupTime(e.target.value)}
                          className="w-full bg-transparent text-xs text-slate-900 outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label htmlFor="detail-return-date" className="text-xs font-semibold text-slate-700">
                        Return Date
                      </label>
                      <div className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3">
                        <Calendar size={14} className="text-slate-400" />
                        <input
                          id="detail-return-date"
                          type="date"
                          min={pickupDate || defaults.pickupDate}
                          value={returnDate}
                          onChange={(e) => setReturnDate(e.target.value)}
                          className="w-full bg-transparent text-xs text-slate-900 outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label htmlFor="detail-return-time" className="text-xs font-semibold text-slate-700">
                        Return Time
                      </label>
                      <div className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3">
                        <Clock size={14} className="text-slate-400" />
                        <input
                          id="detail-return-time"
                          type="time"
                          value={returnTime}
                          onChange={(e) => setReturnTime(e.target.value)}
                          className="w-full bg-transparent text-xs text-slate-900 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="detail-pickup-hub" className="text-xs font-semibold text-slate-700">
                        Pickup Location
                      </label>
                      <select
                        id="detail-pickup-hub"
                        value={pickupLocation}
                        onChange={(e) => setPickupLocation(e.target.value)}
                        className="h-10 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900 outline-none"
                      >
                        {(car.pickupPoints?.length ? car.pickupPoints : [car.city]).map(
                          (pt) => (
                            <option key={pt} value={pt}>
                              {pt}
                            </option>
                          )
                        )}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label htmlFor="detail-dropoff-hub" className="text-xs font-semibold text-slate-700">
                        Drop-off Location
                      </label>
                      <input
                        id="detail-dropoff-hub"
                        type="text"
                        value={dropoffLocation}
                        onChange={(e) => setDropoffLocation(e.target.value)}
                        className="h-10 rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none"
                      />
                    </div>
                  </div>

                  {/* Availability Status */}
                  <div
                    className={`mt-4 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                      car.isAvailableForDates
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {car.isAvailableForDates ? (
                      <>
                        <CheckCircle2 size={15} />
                        <span>Available for selected dates ({rentalDays} day{rentalDays > 1 ? "s" : ""})</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle size={15} />
                        <span>Unavailable on selected dates</span>
                      </>
                    )}
                  </div>

                  {/* Pricing Breakdown */}
                  <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>
                        Rental ({rentalDays} day{rentalDays > 1 ? "s" : ""} ×{" "}
                        {formatINR(car.dailyPrice)})
                      </span>
                      <span className="font-semibold text-slate-900">
                        {formatINR(baseRental)}
                      </span>
                    </div>

                    {driverAddon > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>Driver Allowance ({rentalDays}d)</span>
                        <span className="font-semibold text-slate-900">
                          {formatINR(driverAddon)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between text-slate-600">
                      <span>Refundable Security Deposit</span>
                      <span className="font-semibold text-slate-900">
                        {formatINR(car.securityDeposit)}
                      </span>
                    </div>

                    <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-extrabold text-slate-900">
                      <span>Estimated Payable</span>
                      <span>{formatINR(estimatedRentalSubtotal + car.securityDeposit)}</span>
                    </div>
                  </div>

                  {bookingNotice && (
                    <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-900">
                      {bookingNotice}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!car.isAvailableForDates}
                    onClick={handleProceed}
                    className="mt-5 inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Continue with{" "}
                    {rentalMode === "self_drive" ? "Self Drive" : "With Driver"}
                  </button>
                </div>
              </aside>
            </div>
          )}
        </div>
      </main>

      <Footer health={health} />
    </>
  );
}

export default CarDetailsPage;
