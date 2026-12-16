import { useMemo, useState } from "react";
import CarCard from "./CarCard";
import CarDetailModal from "./CarDetailModal";

function FeaturedCars({
  cars = [],
  categories = [],
  loading = false,
  error = "",
  searchCriteria,
  onResetSearch,
}) {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedCar, setSelectedCar] = useState(null);

  const categoryTabs = useMemo(() => {
    const unique = Array.from(new Set(categories.filter(Boolean)));
    return ["All", ...unique.filter((item) => item !== "All")];
  }, [categories]);

  const filteredCars = useMemo(() => {
    if (selectedCategory === "All") return cars;
    return cars.filter((car) => car.category === selectedCategory);
  }, [cars, selectedCategory]);

  return (
    <section id="featured-cars" className="py-16">
      <div className="mx-auto max-w-7xl px-5">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="mb-2 inline-block text-xs font-bold tracking-wider text-blue-600 uppercase">
              Curated Fleet
            </span>
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Featured Cars
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Live vehicles loaded directly from approved vendors in MongoDB.
            </p>
          </div>

          {categoryTabs.length > 1 && (
            <div
              className="flex flex-wrap gap-2"
              role="tablist"
              aria-label="Car Categories"
            >
              {categoryTabs.map((category) => (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === category}
                  onClick={() => setSelectedCategory(category)}
                  className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                    selectedCategory === category
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
          )}
        </div>

        {searchCriteria && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-slate-700">
            <div>
              <strong className="text-slate-900">Showing results for:</strong>{" "}
              <span>
                {searchCriteria.rentalMode === "self_drive"
                  ? "Self Drive"
                  : "With Driver"}
              </span>{" "}
              · <span>{searchCriteria.city}</span>
              {searchCriteria.pickupLocation && (
                <>
                  {" "}
                  · <span>Pickup: {searchCriteria.pickupLocation}</span>
                </>
              )}
              {searchCriteria.dropoffLocation && (
                <>
                  {" "}
                  · <span>Drop-off: {searchCriteria.dropoffLocation}</span>
                </>
              )}
              {searchCriteria.pickupDate && searchCriteria.returnDate && (
                <>
                  {" "}
                  ·{" "}
                  <span>
                    {searchCriteria.pickupDate} → {searchCriteria.returnDate}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={onResetSearch}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:text-blue-600"
            >
              Reset Search
            </button>
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="mb-4 h-40 rounded-xl bg-slate-100" />
                <div className="mb-2 h-5 w-2/3 rounded bg-slate-100" />
                <div className="h-4 w-1/2 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : filteredCars.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <h3 className="text-lg font-bold text-slate-900">
              No vehicles available right now
            </h3>
            <p className="mb-2 text-sm text-slate-500">
              Approved vehicles added by vendors will appear here automatically.
            </p>
            {(selectedCategory !== "All" || searchCriteria) && (
              <button
                type="button"
                className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                onClick={() => {
                  setSelectedCategory("All");
                  onResetSearch();
                }}
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredCars.map((car) => (
              <CarCard key={car.id} car={car} onSelect={setSelectedCar} />
            ))}
          </div>
        )}
      </div>

      <CarDetailModal car={selectedCar} onClose={() => setSelectedCar(null)} />
    </section>
  );
}

export default FeaturedCars;
