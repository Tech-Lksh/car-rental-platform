import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Calculator,
  CarFront,
  CheckCircle2,
  IndianRupee,
  Percent,
  Save,
  Sparkles,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  bulkUpdateFleetPricing,
  fetchFleetPricing,
  updateCarPricing,
} from "../services/vendorService";

function formatMoney(amount, symbol = "₹") {
  return `${symbol}${Number(amount || 0).toLocaleString("en-IN")}`;
}

function buildFormFromCar(car) {
  return {
    dailyPrice: car.dailyPrice ?? 0,
    weekendDailyPrice: car.weekendDailyPrice ?? 0,
    weeklyDailyPrice: car.weeklyDailyPrice ?? 0,
    withDriverDailyAddon: car.withDriverDailyAddon ?? 0,
    differentDropoffFee: car.differentDropoffFee ?? 0,
    securityDeposit: car.securityDeposit ?? 0,
    extraKmCharge: car.extraKmCharge ?? 0,
    lateReturnPenaltyPerHour: car.lateReturnPenaltyPerHour ?? 0,
  };
}

function VendorPricingPage({ health }) {
  const { token } = useAuth();
  const { vehicleId: routeVehicleId } = useParams();
  const navigate = useNavigate();

  const [cars, setCars] = useState([]);
  const [currency, setCurrency] = useState({ code: "INR", symbol: "₹" });
  const [platformDefaults, setPlatformDefaults] = useState({
    taxLabel: "GST",
    taxPercent: 18,
    platformFee: 0,
    differentDropoffFee: 0,
  });
  const [selectedId, setSelectedId] = useState(routeVehicleId || "");
  const [form, setForm] = useState({
    dailyPrice: 0,
    weekendDailyPrice: 0,
    weeklyDailyPrice: 0,
    withDriverDailyAddon: 0,
    differentDropoffFee: 0,
    securityDeposit: 0,
    extraKmCharge: 0,
    lateReturnPenaltyPerHour: 0,
  });
  const [bulkConfig, setBulkConfig] = useState({
    selectedIds: [],
    targetField: "weekendDailyPrice",
    percentChange: 10,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    fetchFleetPricing(token)
      .then((res) => {
        if (!mounted || !res?.data) return;
        const list = res.data.vehicles || [];
        setCars(list);
        if (res.data.currency) setCurrency(res.data.currency);
        if (res.data.platformDefaults) {
          setPlatformDefaults(res.data.platformDefaults);
        }
        const initialCar =
          list.find((c) => c.id === routeVehicleId) || list[0] || null;
        if (initialCar) {
          setSelectedId(initialCar.id);
          setForm(buildFormFromCar(initialCar));
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load fleet pricing.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, routeVehicleId]);

  const handleSelectCar = (car) => {
    setError("");
    setSuccess("");
    setSelectedId(car.id);
    setForm(buildFormFromCar(car));
    navigate(`/cars/${car.id}/pricing`, { replace: true });
  };

  const selectedCar = cars.find((c) => c.id === selectedId) || null;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedId) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await updateCarPricing(token, selectedId, {
        dailyPrice: Number(form.dailyPrice),
        weekendDailyPrice: Number(form.weekendDailyPrice || 0),
        weeklyDailyPrice: Number(form.weeklyDailyPrice || 0),
        withDriverDailyAddon: Number(form.withDriverDailyAddon || 0),
        differentDropoffFee: Number(form.differentDropoffFee || 0),
        securityDeposit: Number(form.securityDeposit || 0),
        extraKmCharge: Number(form.extraKmCharge || 0),
        lateReturnPenaltyPerHour: Number(form.lateReturnPenaltyPerHour || 0),
      });
      const updated = res?.data;
      if (updated) {
        setCars((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
        setForm(buildFormFromCar(updated));
      }
      setSuccess(
        "Daily, weekend, and weekly pricing saved. Live customer quotes will use these rates immediately."
      );
    } catch (err) {
      setError(err.message || "Failed to update car pricing.");
    } finally {
      setSaving(false);
    }
  };

  const toggleBulkCar = (id) => {
    setBulkConfig((prev) => {
      const exists = prev.selectedIds.includes(id);
      return {
        ...prev,
        selectedIds: exists
          ? prev.selectedIds.filter((item) => item !== id)
          : [...prev.selectedIds, id],
      };
    });
  };

  const handleBulkApply = async (e) => {
    e.preventDefault();
    if (bulkConfig.selectedIds.length === 0) {
      setError("Select at least one car for bulk rate adjustment.");
      return;
    }
    setBulkSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await bulkUpdateFleetPricing(token, {
        vehicleIds: bulkConfig.selectedIds,
        targetField: bulkConfig.targetField,
        percentChange: Number(bulkConfig.percentChange),
      });
      const updatedList = res?.data || [];
      const updatedMap = new Map(updatedList.map((u) => [u.id, u]));
      setCars((prev) => prev.map((c) => updatedMap.get(c.id) || c));
      if (updatedMap.has(selectedId)) {
        setForm(buildFormFromCar(updatedMap.get(selectedId)));
      }
      setSuccess(res?.message || "Bulk pricing updated.");
    } catch (err) {
      setError(err.message || "Bulk pricing update failed.");
    } finally {
      setBulkSaving(false);
    }
  };

  const daily = Number(form.dailyPrice || 0);
  const weekend =
    Number(form.weekendDailyPrice || 0) > 0
      ? Number(form.weekendDailyPrice)
      : daily;
  const weekly =
    Number(form.weeklyDailyPrice || 0) > 0
      ? Number(form.weeklyDailyPrice)
      : daily;
  const taxPct = Number(platformDefaults.taxPercent || 0);
  const platformFee = Number(platformDefaults.platformFee || 0);

  const calcSampleWithTax = (base) => {
    const taxable = base + platformFee;
    const tax = Math.round((taxable * taxPct) / 100);
    return { base, tax, total: taxable + tax };
  };

  const oneDayPreview = calcSampleWithTax(daily);
  const twoDayWeekendPreview = calcSampleWithTax(weekend * 2);
  const sevenDayWeeklyPreview = calcSampleWithTax(weekly * 7);
  const weeklySavingsPct =
    daily > 0 && weekly < daily
      ? Math.round(((daily - weekly) / daily) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <IndianRupee size={14} />
              <span>Dynamic Fleet Tariff &amp; Rate Simulator</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Pricing Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Configure Daily (Mon–Thu), Weekend (Fri–Sun), and Weekly (7+ Days) pricing plus deposits, driver add-ons, and extra charges.
            </p>
          </div>

          <Link
            to="/cars"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:text-blue-600"
          >
            <CarFront size={14} className="text-blue-600" />
            <span>Back to Cars</span>
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading fleet pricing rules...
          </div>
        ) : cars.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <IndianRupee size={34} className="mx-auto mb-2 text-slate-400" />
            <h2 className="text-base font-bold text-slate-900">
              Add a car first to configure pricing
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Once a vehicle is listed in Car Management, configure its daily, weekend, and weekly rates here.
            </p>
            <Link
              to="/cars"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              <span>Go to Car Management</span>
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Sidebar: Car Rate List */}
            <aside className="lg:col-span-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Fleet Rate Cards ({cars.length})
                </h2>
                <div className="flex flex-col gap-2">
                  {cars.map((car) => {
                    const active = car.id === selectedId;
                    return (
                      <button
                        key={car.id}
                        type="button"
                        onClick={() => handleSelectCar(car)}
                        className={`flex cursor-pointer flex-col items-start rounded-xl border p-3 text-left transition ${
                          active
                            ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15"
                            : "border-slate-200 bg-white hover:border-blue-300"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {car.brand} {car.name} ({car.year})
                          </span>
                          <span className="text-xs font-extrabold text-blue-700">
                            {formatMoney(car.dailyPrice, currency.symbol)}/d
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-2 text-[10px] font-semibold text-slate-500">
                          <span>
                            Wknd:{" "}
                            {car.weekendDailyPrice > 0
                              ? formatMoney(car.weekendDailyPrice, currency.symbol)
                              : "Same"}
                          </span>
                          <span>·</span>
                          <span>
                            Weekly:{" "}
                            {car.weeklyDailyPrice > 0
                              ? `${formatMoney(car.weeklyDailyPrice, currency.symbol)}/d`
                              : "Same"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* Right Main Panel */}
            <section className="flex flex-col gap-5 lg:col-span-8">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                  {error}
                </div>
              )}
              {success && (
                <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 size={15} />
                  <span>{success}</span>
                </div>
              )}

              {/* Live Quote Preview Strip */}
              {selectedCar && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Calculator size={17} className="text-blue-600" />
                      <h2 className="text-sm font-bold text-slate-900">
                        Live Quote Preview — {selectedCar.brand} {selectedCar.name}
                      </h2>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Includes {platformDefaults.taxLabel} ({taxPct}%) + Platform Fee ({formatMoney(platformFee, currency.symbol)})
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <p className="text-[11px] font-semibold text-slate-500">
                        1-Day Weekday Trip
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-slate-900">
                        {formatMoney(oneDayPreview.total, currency.symbol)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Base {formatMoney(oneDayPreview.base, currency.symbol)} + Tax {formatMoney(oneDayPreview.tax, currency.symbol)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
                      <p className="text-[11px] font-semibold text-amber-800">
                        2-Day Weekend Trip
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-amber-900">
                        {formatMoney(twoDayWeekendPreview.total, currency.symbol)}
                      </p>
                      <p className="text-[11px] text-amber-700">
                        {formatMoney(weekend, currency.symbol)}/day × 2 + Tax {formatMoney(twoDayWeekendPreview.tax, currency.symbol)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-semibold text-emerald-800">
                          7-Day Weekly Trip
                        </p>
                        {weeklySavingsPct > 0 && (
                          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            {weeklySavingsPct}% OFF
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-lg font-extrabold text-emerald-900">
                        {formatMoney(sevenDayWeeklyPreview.total, currency.symbol)}
                      </p>
                      <p className="text-[11px] text-emerald-700">
                        {formatMoney(weekly, currency.symbol)}/day × 7 + Tax {formatMoney(sevenDayWeeklyPreview.tax, currency.symbol)}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Pricing Form */}
              <form
                onSubmit={handleSave}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="mb-4 flex items-center gap-2">
                  <Sparkles size={18} className="text-blue-600" />
                  <h3 className="text-base font-bold text-slate-900">
                    Daily, Weekend &amp; Weekly Tariff ({currency.code})
                  </h3>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Daily Price (Mon–Thu) *
                    </label>
                    <input
                      type="number"
                      required
                      min={100}
                      value={form.dailyPrice}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, dailyPrice: e.target.value }))
                      }
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-blue-600"
                    />
                    <span className="text-[10px] text-slate-400">
                      Standard 24-hour base rental tariff
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Weekend Daily Price (Fri–Sun)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.weekendDailyPrice}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          weekendDailyPrice: e.target.value,
                        }))
                      }
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-blue-600"
                    />
                    <span className="text-[10px] text-slate-400">
                      Set 0 to match weekday daily price
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Weekly Daily Price (7+ Days)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.weeklyDailyPrice}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          weeklyDailyPrice: e.target.value,
                        }))
                      }
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-blue-600"
                    />
                    <span className="text-[10px] text-slate-400">
                      Discounted per-day rate for 7+ day trips
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Refundable Security Deposit
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.securityDeposit}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          securityDeposit: e.target.value,
                        }))
                      }
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      With Driver Add-on / Day
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.withDriverDailyAddon}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          withDriverDailyAddon: e.target.value,
                        }))
                      }
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Different Drop-off Fee
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.differentDropoffFee}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          differentDropoffFee: e.target.value,
                        }))
                      }
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Extra Km Charge (/km)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.extraKmCharge}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          extraKmCharge: e.target.value,
                        }))
                      }
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Late Return Penalty (/hour)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.lateReturnPenaltyPerHour}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          lateReturnPenaltyPerHour: e.target.value,
                        }))
                      }
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="mt-5 inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-6 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                >
                  <Save size={15} />
                  <span>{saving ? "Saving Rates..." : "Save Car Pricing"}</span>
                </button>
              </form>

              {/* Bulk Percentage Adjuster */}
              <form
                onSubmit={handleBulkApply}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="mb-3 flex items-center gap-2">
                  <Percent size={17} className="text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Bulk Fleet Rate Adjustment
                  </h3>
                </div>
                <p className="mb-4 text-xs text-slate-500">
                  Quickly apply a seasonal percentage increase or discount across multiple vehicles.
                </p>

                <div className="mb-4 flex flex-wrap gap-2">
                  {cars.map((car) => {
                    const checked = bulkConfig.selectedIds.includes(car.id);
                    return (
                      <label
                        key={car.id}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          checked
                            ? "border-blue-600 bg-blue-50 text-blue-700"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleBulkCar(car.id)}
                        />
                        <span>
                          {car.brand} {car.name}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-semibold text-slate-700">
                      Target Rate
                    </label>
                    <select
                      value={bulkConfig.targetField}
                      onChange={(e) =>
                        setBulkConfig((p) => ({
                          ...p,
                          targetField: e.target.value,
                        }))
                      }
                      className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none focus:border-blue-600"
                    >
                      <option value="dailyPrice">Daily Price</option>
                      <option value="weekendDailyPrice">Weekend Price</option>
                      <option value="weeklyDailyPrice">Weekly Price</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-semibold text-slate-700">
                      Adjustment (%)
                    </label>
                    <input
                      type="number"
                      min={-50}
                      max={200}
                      value={bulkConfig.percentChange}
                      onChange={(e) =>
                        setBulkConfig((p) => ({
                          ...p,
                          percentChange: e.target.value,
                        }))
                      }
                      className="h-9 w-28 rounded-xl border border-slate-200 px-3 text-xs font-semibold outline-none focus:border-blue-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={bulkSaving}
                    className="h-9 cursor-pointer rounded-xl border border-blue-600 bg-blue-50 px-4 text-xs font-bold text-blue-700 hover:bg-blue-600 hover:text-white disabled:opacity-60"
                  >
                    {bulkSaving ? "Applying..." : "Apply to Selected Cars"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default VendorPricingPage;
