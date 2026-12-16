import { Link } from "react-router-dom";
import { MapPin, X } from "lucide-react";
import { formatINR } from "../utils/formatters";
import CarIllustration from "./CarIllustration";

function CarDetailModal({ car, onClose }) {
  if (!car) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="car-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="absolute top-3 right-3 z-10 grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
          aria-label="Close car preview"
          onClick={onClose}
        >
          <X size={18} />
        </button>

        <CarIllustration category={car.category} accentColor={car.accentColor} />

        <div className="flex flex-col gap-3.5 p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold tracking-wider text-blue-600 uppercase">
                {car.year} · {car.category}
              </span>
              <h3 id="car-modal-title" className="text-xl font-bold text-slate-900">
                {car.brand} {car.name}
              </h3>
            </div>
            <div className="text-right">
              <div className="text-xl font-extrabold text-slate-900">
                {formatINR(car.dailyPrice)}
                <span className="text-xs font-medium text-slate-500">/day</span>
              </div>
              {car.estimatedTotal && (
                <div className="text-xs font-semibold text-blue-600">
                  {car.rentalDays}d total: {formatINR(car.estimatedTotal)}
                </div>
              )}
            </div>
          </div>

          <p className="text-sm text-slate-500">
            Operated by <strong className="text-slate-800">{car.vendorName}</strong> in{" "}
            <strong className="text-slate-800">{car.city}</strong>
          </p>

          {(car.pickupPoints || []).length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-bold tracking-wide text-slate-700 uppercase">
                Available Pickup Locations
              </h4>
              <ul className="flex flex-col gap-1.5 text-sm text-slate-700">
                {car.pickupPoints.map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <MapPin size={14} className="text-blue-600" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-xl bg-blue-50 px-3.5 py-2.5 text-xs text-slate-700">
            {(car.rentalModes || []).includes("self_drive") ? (
              <>
                Self Drive requires valid driving licence{" "}
                <Link to="/kyc" className="font-semibold text-blue-700 underline">
                  KYC verification
                </Link>
                . Refundable deposit:{" "}
              </>
            ) : (
              "Chauffeur-driven booking includes verified vendor driver. Refundable deposit: "
            )}
            <strong className="text-slate-900">
              {formatINR(car.securityDeposit)}
            </strong>
            .
          </div>

          <div className="mt-1 flex justify-end gap-2.5">
            <button
              type="button"
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              onClick={onClose}
            >
              Close
            </button>
            <Link
              to={`/cars/${car.id}`}
              onClick={onClose}
              className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              View Full Details &amp; Policies
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CarDetailModal;
