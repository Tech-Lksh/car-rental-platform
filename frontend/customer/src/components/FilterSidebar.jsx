import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { formatINR } from "../utils/formatters";

function FilterCheckboxGroup({ title, options, selected, onToggle }) {
  if (!options || options.length === 0) return null;

  return (
    <div className="border-t border-slate-100 pt-4">
      <h3 className="mb-2.5 text-xs font-bold tracking-wider text-slate-800 uppercase">
        {title}
      </h3>
      <div className="flex flex-col gap-2">
        {options.map((option) => {
          const checked = selected.includes(option);
          return (
            <label
              key={option}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 text-sm text-slate-700 transition hover:bg-slate-50"
            >
              <span className="inline-flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(option)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className={checked ? "font-semibold text-slate-900" : ""}>
                  {option}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

function FilterSidebar({
  facets,
  filters,
  onToggleMulti,
  onPriceChange,
  onApplyPrice,
  onClearAll,
  mobileOpen,
  onCloseMobile,
}) {
  const {
    brands = [],
    fuelTypes = [],
    transmissions = [],
    categories = [],
    priceRange = { min: 0, max: 0 },
  } = facets || {};

  const hasActiveFilters =
    filters.categories.length > 0 ||
    filters.brands.length > 0 ||
    filters.fuels.length > 0 ||
    filters.transmissions.length > 0 ||
    Boolean(filters.minPrice) ||
    Boolean(filters.maxPrice);

  const content = (
    <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
          <SlidersHorizontal size={16} className="text-blue-600" />
          <span>Filters</span>
        </div>

        <div className="flex items-center gap-2">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              <RotateCcw size={12} />
              <span>Clear All</span>
            </button>
          )}

          {mobileOpen && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close filters"
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Price Filter */}
      <div className="border-t border-slate-100 pt-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
            Daily Price (INR)
          </h3>
          {priceRange.max > 0 && (
            <span className="text-[11px] text-slate-400">
              {formatINR(priceRange.min)} – {formatINR(priceRange.max)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-min-price" className="text-[11px] text-slate-500">
              Min (₹)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min={0}
              placeholder={priceRange.min ? String(priceRange.min) : "Min"}
              value={filters.minPrice}
              onChange={(e) => onPriceChange("minPrice", e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="text-[11px] text-slate-500">
              Max (₹)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min={0}
              placeholder={priceRange.max ? String(priceRange.max) : "Max"}
              value={filters.maxPrice}
              onChange={(e) => onPriceChange("maxPrice", e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onApplyPrice}
          className="mt-2.5 w-full cursor-pointer rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:bg-blue-50 hover:text-blue-600"
        >
          Apply Price
        </button>
      </div>

      <FilterCheckboxGroup
        title="Category"
        options={categories}
        selected={filters.categories}
        onToggle={(val) => onToggleMulti("categories", val)}
      />

      <FilterCheckboxGroup
        title="Brand"
        options={brands}
        selected={filters.brands}
        onToggle={(val) => onToggleMulti("brands", val)}
      />

      <FilterCheckboxGroup
        title="Fuel Type"
        options={fuelTypes}
        selected={filters.fuels}
        onToggle={(val) => onToggleMulti("fuels", val)}
      />

      <FilterCheckboxGroup
        title="Transmission"
        options={transmissions}
        selected={filters.transmissions}
        onToggle={(val) => onToggleMulti("transmissions", val)}
      />

      {!categories.length &&
        !brands.length &&
        !fuelTypes.length &&
        !transmissions.length && (
          <p className="border-t border-slate-100 pt-3 text-xs text-slate-400">
            Filter options appear automatically once vehicles are available.
          </p>
        )}
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-72 lg:shrink-0">{content}</aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        >
          <div
            className="h-full w-full max-w-xs overflow-y-auto bg-slate-50 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            {content}
          </div>
        </div>
      )}
    </>
  );
}

export default FilterSidebar;
