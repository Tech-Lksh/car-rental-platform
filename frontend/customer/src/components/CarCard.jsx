import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BadgeCheck, Fuel, Heart, MapPin, Settings2, Star, Users } from "lucide-react";
import { useWishlist } from "../context/useWishlist";
import { formatINR } from "../utils/formatters";
import CarIllustration from "./CarIllustration";

function CarCard({ car, onSelect, showTripEstimate = false }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isWishlisted, toggleFavourite } = useWishlist();
  const [toggling, setToggling] = useState(false);

  const wishlisted = isWishlisted(car.id);

  const detailParams = new URLSearchParams();
  ["pickupDate", "returnDate", "pickupLocation", "dropoffLocation", "rentalMode"].forEach(
    (key) => {
      const val = searchParams.get(key);
      if (val) detailParams.set(key, val);
    }
  );
  const queryString = detailParams.toString();
  const detailUrl = `/cars/${car.id}${queryString ? `?${queryString}` : ""}`;

  const handleToggleHeart = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (toggling) return;
    setToggling(true);
    try {
      const result = await toggleFavourite(car.id);
      if (result?.requiresAuth) {
        navigate("/login", {
          state: { notice: "Please sign in to save favourite cars." },
        });
      }
    } finally {
      setToggling(false);
    }
  };

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg">
      <Link to={detailUrl} className="relative block">
        {car.images?.[0] ? (
          <img
            src={car.images[0]}
            alt={`${car.brand} ${car.name}`}
            className="h-44 w-full object-cover"
          />
        ) : (
          <CarIllustration category={car.category} accentColor={car.accentColor} />
        )}
        {car.featuredTag && (
          <span className="absolute top-3 left-3 rounded-full bg-slate-900/85 px-2.5 py-1 text-[11px] font-bold text-white">
            {car.featuredTag}
          </span>
        )}
        {car.verified && (
          <span
            className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700"
            title="RC & Insurance Verified"
          >
            <BadgeCheck size={14} />
            Verified
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-2.5">
          <div>
            <span className="text-[11px] font-bold tracking-wider text-blue-600 uppercase">
              {car.category}
            </span>
            <h3 className="mt-0.5 text-lg font-bold text-slate-900">
              <Link to={detailUrl} className="hover:text-blue-600">
                {car.brand} {car.name}
              </Link>
            </h3>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-900">
              <Star size={14} fill="#f59e0b" color="#f59e0b" />
              <span>{Number(car.rating || 0).toFixed(1)}</span>
              <span className="font-medium text-slate-500">
                ({car.reviewsCount || 0})
              </span>
            </div>

            <button
              type="button"
              disabled={toggling}
              onClick={handleToggleHeart}
              aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
              title={wishlisted ? "Remove from favourites" : "Save to favourites"}
              className={`grid h-7 w-7 cursor-pointer place-items-center rounded-lg border transition ${
                wishlisted
                  ? "border-rose-200 bg-rose-50 text-rose-600"
                  : "border-slate-200 bg-white text-slate-400 hover:border-rose-200 hover:text-rose-500"
              }`}
            >
              <Heart
                size={15}
                fill={wishlisted ? "currentColor" : "none"}
              />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <MapPin size={14} />
          <span>
            {car.city} · {car.vendorName}
          </span>
        </div>

        <div className="flex flex-wrap gap-3 border-y border-slate-100 py-2.5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Fuel size={14} className="text-slate-400" />
            {car.fuel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Settings2 size={14} className="text-slate-400" />
            {car.transmission}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users size={14} className="text-slate-400" />
            {car.seats} Seats
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {(car.rentalModes || []).includes("self_drive") && (
              <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600">
                Self Drive
              </span>
            )}
            {(car.rentalModes || []).includes("with_driver") && (
              <span className="rounded-md bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700">
                With Driver
              </span>
            )}
          </div>

          {onSelect && (
            <button
              type="button"
              onClick={() => onSelect(car)}
              className="cursor-pointer text-xs font-semibold text-slate-500 hover:text-blue-600"
            >
              Quick View
            </button>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 pt-1">
          <div>
            <div className="text-xl font-extrabold text-slate-900">
              {formatINR(car.dailyPrice)}
              <span className="text-xs font-medium text-slate-500">/day</span>
            </div>
            {showTripEstimate && car.estimatedTotal ? (
              <div className="text-[11px] font-semibold text-blue-600">
                Est. {car.rentalDays} day{car.rentalDays > 1 ? "s" : ""}:{" "}
                {formatINR(car.estimatedTotal)}
              </div>
            ) : (
              <div className="text-[11px] text-slate-500">
                Deposit: {formatINR(car.securityDeposit)} (refundable)
              </div>
            )}
          </div>

          <Link
            to={detailUrl}
            className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            View Details
          </Link>
        </div>
      </div>
    </article>
  );
}

export default CarCard;
