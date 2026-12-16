import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowUpDown,
  Calendar,
  Car,
  MapPin,
  Search,
  SlidersHorizontal,
  UserCheck,
  X,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import CarCard from "../components/CarCard";
import CarDetailModal from "../components/CarDetailModal";
import FilterSidebar from "../components/FilterSidebar";
import PaginationBar from "../components/PaginationBar";
import { fetchHealthStatus } from "../services/apiClient";
import {
  fetchHomeCatalog,
  searchCatalogVehicles,
} from "../services/catalogService";
import { getDefaultSearchDates } from "../utils/formatters";

const parseCsv = (val) =>
  val
    ? val
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const defaults = getDefaultSearchDates();

  const [health, setHealth] = useState(null);
  const [cities, setCities] = useState([]);
  const [locations, setLocations] = useState([]);
  const [cars, setCars] = useState([]);
  const [meta, setMeta] = useState({
    total: 0,
    page: 1,
    limit: 9,
    totalPages: 1,
    rentalDays: 1,
    facets: {
      brands: [],
      fuelTypes: [],
      transmissions: [],
      categories: [],
      priceRange: { min: 0, max: 0 },
    },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCar, setSelectedCar] = useState(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [form, setForm] = useState(() => ({
    city: searchParams.get("city") || "All Cities",
    pickupLocation: searchParams.get("pickupLocation") || "",
    dropoffLocation: searchParams.get("dropoffLocation") || "",
    pickupDate: searchParams.get("pickupDate") || defaults.pickupDate,
    returnDate: searchParams.get("returnDate") || defaults.returnDate,
    rentalMode: searchParams.get("rentalMode") || "",
    sameAsPickup:
      !searchParams.get("dropoffLocation") ||
      searchParams.get("dropoffLocation") === searchParams.get("pickupLocation"),
  }));

  const [priceInputs, setPriceInputs] = useState(() => ({
    minPrice: searchParams.get("minPrice") || "",
    maxPrice: searchParams.get("maxPrice") || "",
  }));

  const [dateError, setDateError] = useState("");

  const activeFilters = useMemo(
    () => ({
      categories: parseCsv(searchParams.get("category")),
      brands: parseCsv(searchParams.get("brand")),
      fuels: parseCsv(searchParams.get("fuel")),
      transmissions: parseCsv(searchParams.get("transmission")),
      minPrice: priceInputs.minPrice,
      maxPrice: priceInputs.maxPrice,
    }),
    [searchParams, priceInputs.minPrice, priceInputs.maxPrice]
  );

  const activeSort = searchParams.get("sortBy") || "rating";
  const activePage = Number(searchParams.get("page") || 1);
  const activeLimit = Number(searchParams.get("limit") || 9);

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
    if (form.city === "All Cities") {
      return Array.from(
        new Set(locations.flatMap((loc) => loc.pickupPoints || []))
      );
    }
    const matched = locations.find((loc) => loc.city === form.city);
    return matched?.pickupPoints || [];
  }, [locations, form.city]);

  useEffect(() => {
    let mounted = true;
    fetchHealthStatus()
      .then((res) => {
        if (mounted && res?.data) setHealth(res.data);
      })
      .catch(() => {});

    fetchHomeCatalog()
      .then((res) => {
        if (!mounted || !res?.data) return;
        setCities(res.data.cities || []);
        setLocations(res.data.locations || []);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const query = {
      city: searchParams.get("city") || "All Cities",
      pickupLocation: searchParams.get("pickupLocation") || "",
      dropoffLocation: searchParams.get("dropoffLocation") || "",
      pickupDate: searchParams.get("pickupDate") || defaults.pickupDate,
      returnDate: searchParams.get("returnDate") || defaults.returnDate,
      rentalMode: searchParams.get("rentalMode") || "",
      category: searchParams.get("category") || "",
      brand: searchParams.get("brand") || "",
      fuel: searchParams.get("fuel") || "",
      transmission: searchParams.get("transmission") || "",
      minPrice: searchParams.get("minPrice") || "",
      maxPrice: searchParams.get("maxPrice") || "",
      sortBy: searchParams.get("sortBy") || "rating",
      page: Number(searchParams.get("page") || 1),
      limit: Number(searchParams.get("limit") || 9),
    };

    searchCatalogVehicles(query)
      .then((res) => {
        if (!mounted) return;
        setCars(res?.data || []);
        if (res?.meta) {
          setMeta(res.meta);
        }
        setError("");
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Failed to load vehicles.");
        setCars([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [searchParams, defaults.pickupDate, defaults.returnDate]);

  const updateQueryParams = (updates) => {
    const nextParams = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, val]) => {
      if (val === undefined || val === null || val === "" || val === "All Cities") {
        nextParams.delete(key);
      } else {
        nextParams.set(key, String(val));
      }
    });
    setLoading(true);
    setSearchParams(nextParams);
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    if (form.pickupDate && form.returnDate && form.returnDate < form.pickupDate) {
      setDateError("Return date must be on or after pickup date.");
      return;
    }
    setDateError("");
    const effectiveDropoff = form.sameAsPickup
      ? form.pickupLocation
      : form.dropoffLocation;

    updateQueryParams({
      city: form.city,
      pickupLocation: form.pickupLocation.trim(),
      dropoffLocation: effectiveDropoff.trim(),
      pickupDate: form.pickupDate,
      returnDate: form.returnDate,
      rentalMode: form.rentalMode,
      page: 1,
    });
  };

  const handleToggleMultiFilter = (groupKey, value) => {
    const paramMap = {
      categories: "category",
      brands: "brand",
      fuels: "fuel",
      transmissions: "transmission",
    };
    const paramName = paramMap[groupKey];
    const current = parseCsv(searchParams.get(paramName));
    const next = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    updateQueryParams({ [paramName]: next.join(","), page: 1 });
  };

  const handleApplyPrice = () => {
    if (
      priceInputs.minPrice !== "" &&
      priceInputs.maxPrice !== "" &&
      Number(priceInputs.minPrice) > Number(priceInputs.maxPrice)
    ) {
      setError("Minimum daily price cannot exceed maximum daily price.");
      return;
    }
    setError("");
    updateQueryParams({
      minPrice: priceInputs.minPrice,
      maxPrice: priceInputs.maxPrice,
      page: 1,
    });
  };

  const handleClearAllFilters = () => {
    setPriceInputs({ minPrice: "", maxPrice: "" });
    updateQueryParams({
      category: "",
      brand: "",
      fuel: "",
      transmission: "",
      minPrice: "",
      maxPrice: "",
      page: 1,
    });
  };

  const filterChips = [
    ...activeFilters.categories.map((v) => ({ group: "categories", label: v })),
    ...activeFilters.brands.map((v) => ({ group: "brands", label: v })),
    ...activeFilters.fuels.map((v) => ({ group: "fuels", label: v })),
    ...activeFilters.transmissions.map((v) => ({ group: "transmissions", label: v })),
  ];

  return (
    <>
      <Navbar health={health} />

      <main className="flex-1 bg-slate-50 py-8">
        <div className="mx-auto max-w-7xl px-5">
          {/* Top Search Bar */}
          <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  Available Cars
                </h1>
                <p className="text-xs text-slate-500">
                  Filter by price, brand, fuel, transmission, category, and real-time date availability.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { id: "", label: "All Modes" },
                  { id: "self_drive", label: "Self Drive", Icon: Car },
                  { id: "with_driver", label: "With Driver", Icon: UserCheck },
                ].map((mode) => (
                  <button
                    key={mode.id || "all"}
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, rentalMode: mode.id }));
                      updateQueryParams({ rentalMode: mode.id, page: 1 });
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      form.rentalMode === mode.id
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {mode.Icon && <mode.Icon size={14} />}
                    <span>{mode.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSearchSubmit} className="grid gap-3 md:grid-cols-6">
              <div className="flex flex-col gap-1">
                <label htmlFor="s-city" className="text-[11px] font-semibold text-slate-700">
                  City
                </label>
                <div className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 focus-within:border-blue-600">
                  <MapPin size={14} className="shrink-0 text-slate-400" />
                  <select
                    id="s-city"
                    value={form.city}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, city: e.target.value }))
                    }
                    className="w-full bg-transparent text-xs text-slate-900 outline-none"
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

              <div className="flex flex-col gap-1">
                <label htmlFor="s-pickup" className="text-[11px] font-semibold text-slate-700">
                  Pickup Location
                </label>
                <input
                  id="s-pickup"
                  type="text"
                  list="search-pickup-points"
                  placeholder="Airport / Hub"
                  value={form.pickupLocation}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, pickupLocation: e.target.value }))
                  }
                  className="h-10 rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label htmlFor="s-dropoff" className="text-[11px] font-semibold text-slate-700">
                    Drop-off Location
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-slate-500">
                    <input
                      type="checkbox"
                      checked={form.sameAsPickup}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          sameAsPickup: e.target.checked,
                        }))
                      }
                    />
                    Same
                  </label>
                </div>
                <input
                  id="s-dropoff"
                  type="text"
                  list="search-pickup-points"
                  disabled={form.sameAsPickup}
                  placeholder={
                    form.sameAsPickup ? "Same as pickup" : "Drop-off hub / city"
                  }
                  value={form.sameAsPickup ? form.pickupLocation : form.dropoffLocation}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, dropoffLocation: e.target.value }))
                  }
                  className="h-10 rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-400"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="s-from" className="text-[11px] font-semibold text-slate-700">
                  Pickup Date
                </label>
                <div className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 focus-within:border-blue-600">
                  <Calendar size={14} className="shrink-0 text-slate-400" />
                  <input
                    id="s-from"
                    type="date"
                    min={defaults.pickupDate}
                    value={form.pickupDate}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, pickupDate: e.target.value }))
                    }
                    className="w-full bg-transparent text-xs text-slate-900 outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="s-to" className="text-[11px] font-semibold text-slate-700">
                  Return Date
                </label>
                <div className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 focus-within:border-blue-600">
                  <Calendar size={14} className="shrink-0 text-slate-400" />
                  <input
                    id="s-to"
                    type="date"
                    min={form.pickupDate || defaults.pickupDate}
                    value={form.returnDate}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, returnDate: e.target.value }))
                    }
                    className="w-full bg-transparent text-xs text-slate-900 outline-none"
                  />
                </div>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition hover:bg-blue-700"
                >
                  <Search size={15} />
                  <span>Search</span>
                </button>
              </div>
            </form>

            <datalist id="search-pickup-points">
              {pickupSuggestions.map((point) => (
                <option key={point} value={point} />
              ))}
            </datalist>

            {dateError && (
              <p className="mt-2 text-xs font-medium text-red-600">{dateError}</p>
            )}
          </section>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            {/* Filters Sidebar */}
            <FilterSidebar
              facets={meta.facets}
              filters={activeFilters}
              onToggleMulti={handleToggleMultiFilter}
              onPriceChange={(field, val) =>
                setPriceInputs((prev) => ({ ...prev, [field]: val }))
              }
              onApplyPrice={handleApplyPrice}
              onClearAll={handleClearAllFilters}
              mobileOpen={mobileFiltersOpen}
              onCloseMobile={() => setMobileFiltersOpen(false)}
            />

            {/* Main Listing Area */}
            <div className="min-w-0 flex-1">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-slate-600">
                    <strong className="text-slate-900">{meta.total}</strong> available car
                    {meta.total === 1 ? "" : "s"} ·{" "}
                    <strong className="text-slate-900">{meta.rentalDays}</strong> day
                    {meta.rentalDays > 1 ? "s" : ""} trip
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 lg:hidden"
                  >
                    <SlidersHorizontal size={14} />
                    <span>Filters</span>
                  </button>

                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs">
                    <ArrowUpDown size={14} className="text-slate-400" />
                    <label htmlFor="sort-cars" className="sr-only">
                      Sort cars
                    </label>
                    <select
                      id="sort-cars"
                      value={activeSort}
                      onChange={(e) =>
                        updateQueryParams({ sortBy: e.target.value, page: 1 })
                      }
                      className="bg-transparent font-semibold text-slate-800 outline-none"
                    >
                      <option value="rating">Top Rated</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="price_desc">Price: High to Low</option>
                      <option value="newest">Newest Models</option>
                    </select>
                  </div>
                </div>
              </div>

              {filterChips.length > 0 && (
                <div className="mb-5 flex flex-wrap items-center gap-2">
                  {filterChips.map((chip) => (
                    <button
                      key={`${chip.group}-${chip.label}`}
                      type="button"
                      onClick={() => handleToggleMultiFilter(chip.group, chip.label)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      <span>{chip.label}</span>
                      <X size={12} />
                    </button>
                  ))}
                </div>
              )}

              {error && (
                <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              {loading ? (
                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {[1, 2, 3, 4, 5, 6].map((item) => (
                    <div
                      key={item}
                      className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                    />
                  ))}
                </div>
              ) : cars.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                  <h2 className="text-lg font-bold text-slate-900">
                    No available cars match these filters
                  </h2>
                  <p className="mt-1 mb-4 text-sm text-slate-500">
                    Adjust your price range, brand, fuel, transmission, or travel dates.
                  </p>
                  <button
                    type="button"
                    onClick={handleClearAllFilters}
                    className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                    {cars.map((car) => (
                      <CarCard
                        key={car.id}
                        car={car}
                        onSelect={setSelectedCar}
                        showTripEstimate
                      />
                    ))}
                  </div>

                  <PaginationBar
                    page={meta.page || activePage}
                    totalPages={meta.totalPages || 1}
                    total={meta.total || 0}
                    limit={meta.limit || activeLimit}
                    onPageChange={(nextPage) =>
                      updateQueryParams({ page: nextPage })
                    }
                    onLimitChange={(nextLimit) =>
                      updateQueryParams({ limit: nextLimit, page: 1 })
                    }
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      <CarDetailModal car={selectedCar} onClose={() => setSelectedCar(null)} />
      <Footer health={health} />
    </>
  );
}

export default SearchPage;
