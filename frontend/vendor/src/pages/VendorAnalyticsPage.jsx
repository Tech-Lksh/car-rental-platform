import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  BarChart3,
  Calendar,
  CarFront,
  Download,
  IndianRupee,
  MapPin,
  Star,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import { fetchVendorAnalytics } from "../services/vendorService";

const WINDOW_OPTIONS = [
  { value: 6, label: "Last 6 Months" },
  { value: 12, label: "Last 12 Months" },
  { value: 24, label: "Last 24 Months" },
];

const CHART_METRICS = [
  { id: "grossRevenue", label: "Gross Revenue" },
  { id: "netRevenue", label: "Net Revenue" },
  { id: "bookingsCount", label: "Bookings Count" },
];

const CAR_SORT_OPTIONS = [
  { id: "bookings", label: "Most Bookings" },
  { id: "days", label: "Most Days Rented" },
  { id: "revenue", label: "Highest Revenue" },
];

function formatMoney(amount, symbol = "₹") {
  return `${symbol}${Number(amount || 0).toLocaleString("en-IN")}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function VendorAnalyticsPage({ health }) {
  const { token } = useAuth();

  const [analytics, setAnalytics] = useState(null);
  const [months, setMonths] = useState(12);
  const [city, setCity] = useState("all");
  const [category, setCategory] = useState("all");
  const [rentalMode, setRentalMode] = useState("all");
  const [chartMetric, setChartMetric] = useState("grossRevenue");
  const [carSort, setCarSort] = useState("bookings");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    fetchVendorAnalytics(token, { months, city, category, rentalMode })
      .then((res) => {
        if (!mounted || !res?.data) return;
        setAnalytics(res.data);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load fleet analytics.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, months, city, category, rentalMode]);

  const currencySymbol = analytics?.currency?.symbol || "₹";
  const commissionPercent = analytics?.commissionPercent ?? 15;
  const filterOptions = analytics?.filterOptions || { cities: [], categories: [] };
  const summary = analytics?.summary || {
    fleetSize: 0,
    totalBookings: 0,
    totalDaysRented: 0,
    totalGrossRevenue: 0,
    totalCommission: 0,
    totalNetRevenue: 0,
    avgBookingValue: 0,
    avgTripDays: 0,
    currentMonthRevenue: 0,
    previousMonthRevenue: 0,
    revenueGrowthPercent: 0,
    peakMonth: null,
    topCar: null,
  };
  const monthlyRevenue = analytics?.monthlyRevenue || [];
  const rawCars = analytics?.mostRentedCars || [];
  const byCategory = analytics?.byCategory || [];
  const byCity = analytics?.byCity || [];
  const byRentalMode = analytics?.byRentalMode || {
    selfDrive: { bookingsCount: 0, totalDaysRented: 0, grossRevenue: 0, sharePercent: 0 },
    withDriver: { bookingsCount: 0, totalDaysRented: 0, grossRevenue: 0, sharePercent: 0 },
  };

  const sortedCars = [...rawCars].sort((a, b) => {
    if (carSort === "days") {
      return (
        b.totalDaysRented - a.totalDaysRented ||
        b.bookingsCount - a.bookingsCount ||
        b.grossRevenue - a.grossRevenue
      );
    }
    if (carSort === "revenue") {
      return (
        b.grossRevenue - a.grossRevenue ||
        b.bookingsCount - a.bookingsCount ||
        b.totalDaysRented - a.totalDaysRented
      );
    }
    return (
      b.bookingsCount - a.bookingsCount ||
      b.totalDaysRented - a.totalDaysRented ||
      b.grossRevenue - a.grossRevenue
    );
  });

  const maxChartValue = Math.max(
    1,
    ...monthlyRevenue.map((m) => Number(m[chartMetric] || 0))
  );

  const handleExportCsv = () => {
    if (monthlyRevenue.length === 0 && sortedCars.length === 0) return;

    const lines = [
      "SECTION: MONTHLY REVENUE",
      ["Month", "Label", "Gross Revenue", "Commission", "Net Revenue", "Bookings", "Days Rented", "Cancelled", "Avg Booking Value"]
        .map(escapeCsvCell)
        .join(","),
      ...monthlyRevenue.map((m) =>
        [
          m.month,
          m.label,
          m.grossRevenue,
          m.commissionAmount,
          m.netRevenue,
          m.bookingsCount,
          m.totalDaysRented,
          m.cancelledCount,
          m.avgBookingValue,
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
      "",
      "SECTION: MOST RENTED CARS",
      ["Rank", "Car", "Category", "City", "Reg Plate", "Bookings", "Days Rented", "Utilization %", "Gross Revenue", "Net Revenue", "Avg Rating"]
        .map(escapeCsvCell)
        .join(","),
      ...sortedCars.map((car, index) =>
        [
          index + 1,
          `${car.brand} ${car.name} (${car.year})`,
          car.category,
          car.city,
          car.registrationNumber,
          car.bookingsCount,
          car.totalDaysRented,
          car.utilizationPercent,
          car.grossRevenue,
          car.netRevenue,
          car.avgRating,
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `driveindia-analytics-${months}m.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-7xl px-5 py-10">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <BarChart3 size={14} />
              <span>Fleet Demand, Utilization &amp; Monthly Revenue Trends</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Fleet Analytics &amp; Insights
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Identify your most rented cars, compare monthly revenue trends, and analyze demand by category, city, and rental mode.
            </p>
          </div>

          <button
            type="button"
            disabled={loading || !analytics}
            onClick={handleExportCsv}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm hover:border-blue-600 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={15} />
            <span>Export Analytics CSV</span>
          </button>
        </div>

        {/* Filters */}
        <section className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {WINDOW_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setMonths(opt.value)}
                className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  months === opt.value
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
            >
              <option value="all">All Cities</option>
              {filterOptions.cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
            >
              <option value="all">All Categories</option>
              {filterOptions.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={rentalMode}
              onChange={(e) => setRentalMode(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
            >
              <option value="all">All Rental Modes</option>
              <option value="self_drive">Self Drive</option>
              <option value="with_driver">With Driver</option>
            </select>
          </div>
        </section>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {loading && !analytics ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* 5 KPI Summary Cards */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">
                  Window Gross Revenue
                </p>
                <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                  {formatMoney(summary.totalGrossRevenue, currencySymbol)}
                </p>
                <p className="mt-1 text-xs text-emerald-700">
                  Net: <strong>{formatMoney(summary.totalNetRevenue, currencySymbol)}</strong>{" "}
                  ({100 - commissionPercent}%)
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">
                  Monthly Growth (MoM)
                </p>
                <p
                  className={`mt-1.5 flex items-center gap-1 text-2xl font-extrabold ${
                    summary.revenueGrowthPercent >= 0 ? "text-emerald-700" : "text-rose-600"
                  }`}
                >
                  {summary.revenueGrowthPercent >= 0 ? (
                    <TrendingUp size={18} />
                  ) : (
                    <TrendingDown size={18} />
                  )}
                  <span>
                    {summary.revenueGrowthPercent > 0 ? "+" : ""}
                    {summary.revenueGrowthPercent}%
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Peak:{" "}
                  <strong className="text-slate-700">
                    {summary.peakMonth?.label || "—"}
                  </strong>{" "}
                  ({formatMoney(summary.peakMonth?.grossRevenue || 0, currencySymbol)})
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">
                  Total Rentals &amp; Days
                </p>
                <p className="mt-1.5 text-2xl font-extrabold text-blue-700">
                  {summary.totalBookings} Trips
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  <strong className="text-slate-700">{summary.totalDaysRented}</strong> billable
                  rental days
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">
                  Avg. Booking Value
                </p>
                <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                  {formatMoney(summary.avgBookingValue, currencySymbol)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Avg duration: <strong className="text-slate-700">{summary.avgTripDays} days</strong>
                </p>
              </div>

              <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-blue-800">Top Rented Car</span>
                  <Award size={15} className="text-amber-500" />
                </div>
                <p className="mt-1.5 truncate text-base font-extrabold text-slate-900">
                  {summary.topCar
                    ? `${summary.topCar.brand} ${summary.topCar.name}`
                    : "No rentals yet"}
                </p>
                <p className="mt-1 text-xs text-blue-800">
                  {summary.topCar
                    ? `${summary.topCar.bookingsCount} trips · ${formatMoney(summary.topCar.grossRevenue, currencySymbol)}`
                    : "Add cars & accept bookings"}
                </p>
              </div>
            </section>

            {/* Monthly Revenue Chart + Breakdown Table */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Monthly Revenue &amp; Booking Volume ({months} Months)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Switch chart metric to compare gross revenue, net payout after {commissionPercent}% commission, or monthly bookings.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {CHART_METRICS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setChartMetric(m.id)}
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        chartMetric === m.id
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto pb-2">
                <div
                  className="grid items-end gap-2 pt-4"
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(1, monthlyRevenue.length)}, minmax(44px, 1fr))`,
                  }}
                >
                  {monthlyRevenue.map((bucket) => {
                    const val = Number(bucket[chartMetric] || 0);
                    const pct = Math.max(val > 0 ? 10 : 4, Math.round((val / maxChartValue) * 100));
                    const barColor =
                      chartMetric === "netRevenue"
                        ? "bg-emerald-600"
                        : chartMetric === "bookingsCount"
                        ? "bg-indigo-600"
                        : "bg-blue-600";

                    return (
                      <div key={bucket.month} className="flex flex-col items-center gap-1.5">
                        <span className="text-[10px] font-bold text-slate-700">
                          {chartMetric === "bookingsCount"
                            ? val
                            : formatMoney(val, currencySymbol)}
                        </span>
                        <div className="flex h-40 w-full items-end justify-center rounded-xl bg-slate-50 p-1.5">
                          <div
                            title={`${bucket.label}: ${formatMoney(bucket.grossRevenue, currencySymbol)} gross, ${bucket.bookingsCount} trips`}
                            className={`w-full max-w-[28px] rounded-t-md transition-all ${barColor}`}
                            style={{ height: `${pct}%`, opacity: val > 0 ? 1 : 0.18 }}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500">
                          {bucket.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Monthly Numeric Breakdown */}
              <div className="mt-6 overflow-x-auto border-t border-slate-100 pt-4">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="pb-2 pr-3 font-semibold">Month</th>
                      <th className="pb-2 pr-3 text-right font-semibold">Bookings</th>
                      <th className="pb-2 pr-3 text-right font-semibold">Days Rented</th>
                      <th className="pb-2 pr-3 text-right font-semibold">Cancelled</th>
                      <th className="pb-2 pr-3 text-right font-semibold">Avg Booking</th>
                      <th className="pb-2 pr-3 text-right font-semibold">Gross Revenue</th>
                      <th className="pb-2 pr-3 text-right font-semibold">Commission</th>
                      <th className="pb-2 text-right font-semibold">Net Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...monthlyRevenue].reverse().map((bucket) => (
                      <tr key={bucket.month} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-3 font-bold text-slate-900">
                          {bucket.label}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-semibold text-slate-700">
                          {bucket.bookingsCount}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-slate-600">
                          {bucket.totalDaysRented}d
                        </td>
                        <td className="py-2.5 pr-3 text-right text-rose-600">
                          {bucket.cancelledCount}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-slate-600">
                          {formatMoney(bucket.avgBookingValue, currencySymbol)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-bold text-slate-900">
                          {formatMoney(bucket.grossRevenue, currencySymbol)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-semibold text-amber-700">
                          -{formatMoney(bucket.commissionAmount, currencySymbol)}
                        </td>
                        <td className="py-2.5 text-right font-extrabold text-emerald-700">
                          {formatMoney(bucket.netRevenue, currencySymbol)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Most Rented Cars Leaderboard */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CarFront size={18} className="text-blue-600" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Most Rented Cars Leaderboard
                    </h2>
                    <p className="text-xs text-slate-500">
                      Performance ranking across your fleet with utilization, trip volume, and revenue earned.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {CAR_SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCarSort(opt.id)}
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        carSort === opt.id
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {sortedCars.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-xs text-slate-500">
                  No cars match the selected filters yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="pb-3 pr-3 font-semibold">Rank</th>
                        <th className="pb-3 pr-3 font-semibold">Vehicle</th>
                        <th className="pb-3 pr-3 text-right font-semibold">Bookings</th>
                        <th className="pb-3 pr-3 text-right font-semibold">Days Rented</th>
                        <th className="pb-3 pr-3 font-semibold">Demand Share / Util.</th>
                        <th className="pb-3 pr-3 text-right font-semibold">Rating</th>
                        <th className="pb-3 pr-3 text-right font-semibold">Gross Revenue</th>
                        <th className="pb-3 text-right font-semibold">Net Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sortedCars.map((car, index) => (
                        <tr key={car.vehicleId || index} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-3">
                            <span
                              className={`inline-grid h-6 w-6 place-items-center rounded-full text-[11px] font-extrabold ${
                                index === 0
                                  ? "bg-amber-100 text-amber-800"
                                  : index === 1
                                  ? "bg-slate-200 text-slate-800"
                                  : index === 2
                                  ? "bg-orange-100 text-orange-800"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {index + 1}
                            </span>
                          </td>
                          <td className="py-3 pr-3">
                            <p className="font-bold text-slate-900">
                              {car.brand} {car.name} ({car.year})
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {car.category} · {car.city}
                              {car.registrationNumber ? ` · ${car.registrationNumber}` : ""}
                            </p>
                            <div className="mt-1 flex items-center gap-2 text-[10px] font-semibold text-blue-600">
                              <Link to={`/cars/${car.vehicleId}/pricing`} className="hover:underline">
                                Adjust Pricing
                              </Link>
                              <span>·</span>
                              <Link
                                to={`/cars/${car.vehicleId}/availability`}
                                className="hover:underline"
                              >
                                Calendar
                              </Link>
                            </div>
                          </td>
                          <td className="py-3 pr-3 text-right">
                            <span className="font-extrabold text-blue-700">
                              {car.bookingsCount}
                            </span>
                            {car.cancelledTripsCount > 0 && (
                              <span className="block text-[10px] text-rose-600">
                                {car.cancelledTripsCount} cancelled
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-3 text-right font-semibold text-slate-800">
                            {car.totalDaysRented}d
                          </td>
                          <td className="py-3 pr-3" style={{ minWidth: "145px" }}>
                            <div className="flex justify-between text-[10px] font-semibold text-slate-500">
                              <span>{car.shareOfBookingsPercent}% share</span>
                              <span>{car.utilizationPercent}% util</span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-blue-600"
                                style={{ width: `${Math.min(100, car.shareOfBookingsPercent)}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3 pr-3 text-right">
                            <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                              <Star size={12} className="fill-amber-400 text-amber-500" />
                              <span>{car.avgRating || "—"}</span>
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-right font-bold text-slate-900">
                            {formatMoney(car.grossRevenue, currencySymbol)}
                          </td>
                          <td className="py-3 text-right font-extrabold text-emerald-700">
                            {formatMoney(car.netRevenue, currencySymbol)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Bottom 3 Breakdowns: Category, City & Rental Mode */}
            <section className="grid gap-6 lg:grid-cols-3">
              {/* By Category */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <IndianRupee size={16} className="text-blue-600" />
                  <span>Revenue by Category</span>
                </div>
                {byCategory.length === 0 ? (
                  <p className="text-xs text-slate-500">No category data yet.</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {byCategory.map((cat) => (
                      <div key={cat.category} className="text-xs">
                        <div className="flex justify-between font-semibold text-slate-800">
                          <span>
                            {cat.category} ({cat.bookingsCount} trips)
                          </span>
                          <span>
                            {formatMoney(cat.grossRevenue, currencySymbol)} ({cat.sharePercent}%)
                          </span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${Math.min(100, cat.sharePercent)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* By City */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <MapPin size={16} className="text-emerald-600" />
                  <span>Demand by City</span>
                </div>
                {byCity.length === 0 ? (
                  <p className="text-xs text-slate-500">No city rental data in this window.</p>
                ) : (
                  <div className="flex flex-col gap-2.5 text-xs">
                    {byCity.map((ct) => (
                      <div
                        key={ct.city}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                      >
                        <div>
                          <p className="font-bold text-slate-900">{ct.city}</p>
                          <p className="text-[11px] text-slate-500">
                            {ct.bookingsCount} bookings · {ct.totalDaysRented} days
                          </p>
                        </div>
                        <span className="font-extrabold text-emerald-700">
                          {formatMoney(ct.grossRevenue, currencySymbol)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Self Drive vs With Driver */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Users size={16} className="text-indigo-600" />
                  <span>Rental Mode Split</span>
                </div>
                <div className="flex flex-col gap-3 text-xs">
                  <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-blue-900">Self Drive</span>
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-800">
                        {byRentalMode.selfDrive.sharePercent}% of trips
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">
                      {byRentalMode.selfDrive.bookingsCount} trips ·{" "}
                      {byRentalMode.selfDrive.totalDaysRented} days ·{" "}
                      <strong className="text-slate-900">
                        {formatMoney(byRentalMode.selfDrive.grossRevenue, currencySymbol)}
                      </strong>
                    </p>
                  </div>

                  <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-indigo-900">With Driver (Chauffeur)</span>
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                        {byRentalMode.withDriver.sharePercent}% of trips
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">
                      {byRentalMode.withDriver.bookingsCount} trips ·{" "}
                      {byRentalMode.withDriver.totalDaysRented} days ·{" "}
                      <strong className="text-slate-900">
                        {formatMoney(byRentalMode.withDriver.grossRevenue, currencySymbol)}
                      </strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1 text-[11px] text-slate-500">
                    <Calendar size={13} className="text-slate-400" />
                    <span>
                      Active fleet: <strong className="text-slate-700">{summary.fleetSize} cars</strong>
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default VendorAnalyticsPage;
