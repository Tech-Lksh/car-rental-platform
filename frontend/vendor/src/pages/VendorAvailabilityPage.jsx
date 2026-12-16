import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Ban,
  Calendar,
  CarFront,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LockOpen,
  Wrench,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  blockCarDates,
  fetchCarAvailability,
  fetchVendorVehicles,
  unblockCarDates,
} from "../services/vendorService";

const NOW = new Date();
const TODAY_ISO = NOW.toISOString().split("T")[0];
const INITIAL_MONTH = `${NOW.getUTCFullYear()}-${String(
  NOW.getUTCMonth() + 1
).padStart(2, "0")}`;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const DAY_STYLE = {
  available:
    "border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:border-emerald-500",
  booked: "border-blue-200 bg-blue-100 text-blue-900",
  blocked: "border-amber-200 bg-amber-100 text-amber-900",
  maintenance: "border-red-200 bg-red-100 text-red-900",
};

function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}`;
}

function formatMonthLabel(monthStr) {
  const [y, m] = monthStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return dt.toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function VendorAvailabilityPage({ health }) {
  const { token } = useAuth();
  const { vehicleId: routeVehicleId } = useParams();
  const navigate = useNavigate();

  const [fleetCars, setFleetCars] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState(
    routeVehicleId || ""
  );
  const [month, setMonth] = useState(INITIAL_MONTH);
  const [availability, setAvailability] = useState(null);
  const [blockForm, setBlockForm] = useState({
    startDate: TODAY_ISO,
    endDate: TODAY_ISO,
    status: "blocked",
    reason: "",
  });
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    fetchVendorVehicles(token)
      .then((res) => {
        if (!mounted || !res?.data) return;
        const list = res.data.vehicles || [];
        setFleetCars(list);
        const initialId = routeVehicleId || list?.[0]?.id || "";
        setSelectedVehicleId(initialId);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load fleet cars.");
      })
      .finally(() => {
        if (mounted) setLoadingList(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, routeVehicleId]);

  useEffect(() => {
    if (!token || !selectedVehicleId) return undefined;
    let mounted = true;

    fetchCarAvailability(token, selectedVehicleId, { month })
      .then((res) => {
        if (!mounted || !res?.data) return;
        setAvailability(res.data);
        setError("");
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load car availability.");
      });

    return () => {
      mounted = false;
    };
  }, [token, selectedVehicleId, month]);

  const leadingBlankDays = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  }, [month]);

  const handleSelectCar = (id) => {
    setError("");
    setSuccess("");
    setSelectedVehicleId(id);
    navigate(`/cars/${id}/availability`, { replace: true });
  };

  const reloadAvailability = async (targetMonth = month) => {
    const res = await fetchCarAvailability(token, selectedVehicleId, {
      month: targetMonth,
    });
    if (res?.data) setAvailability(res.data);
  };

  const handleBlockSubmit = async (e) => {
    e.preventDefault();
    if (!selectedVehicleId) return;
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await blockCarDates(token, selectedVehicleId, {
        startDate: blockForm.startDate,
        endDate: blockForm.endDate,
        status: blockForm.status,
        reason: blockForm.reason.trim(),
      });
      setSuccess(res?.message || "Dates blocked successfully.");
      setBlockForm((p) => ({ ...p, reason: "" }));
      await reloadAvailability();
    } catch (err) {
      setError(err.message || "Failed to block dates.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnblock = async (blockId) => {
    setError("");
    setSuccess("");
    try {
      const res = await unblockCarDates(token, selectedVehicleId, blockId);
      setSuccess(res?.message || "Dates unblocked and marked available.");
      await reloadAvailability();
    } catch (err) {
      setError(err.message || "Failed to unblock dates.");
    }
  };

  const handleDayClick = (dayObj) => {
    if (dayObj.date < TODAY_ISO || dayObj.state !== "available") return;
    setBlockForm((prev) => ({
      ...prev,
      startDate: dayObj.date,
      endDate: dayObj.date >= prev.endDate ? dayObj.date : prev.endDate,
    }));
  };

  const loadingCar = Boolean(
    selectedVehicleId &&
      (availability?.vehicle?.id !== selectedVehicleId ||
        availability?.month !== month) &&
      !error
  );

  const summary = availability?.summary || {
    availableDays: 0,
    bookedDays: 0,
    blockedDays: 0,
    maintenanceDays: 0,
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <Calendar size={14} />
              <span>Real-Time Fleet Calendar</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Availability &amp; Blocked Dates
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              View available dates, customer bookings, and block or unblock maintenance and hold windows for each car.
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

        {loadingList ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading fleet cars...
          </div>
        ) : fleetCars.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Calendar size={34} className="mx-auto mb-2 text-slate-400" />
            <h2 className="text-base font-bold text-slate-900">
              Add a car first to manage availability
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Once a car is added in Car Management, you can manage its available and blocked dates here.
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
            {/* Left Sidebar: Fleet Cars */}
            <aside className="lg:col-span-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Select Car ({fleetCars.length})
                </h2>
                <div className="flex flex-col gap-2">
                  {fleetCars.map((car) => {
                    const active = car.id === selectedVehicleId;
                    return (
                      <button
                        key={car.id}
                        type="button"
                        onClick={() => handleSelectCar(car.id)}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-3 text-left transition ${
                          active
                            ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15"
                            : "border-slate-200 bg-white hover:border-blue-300"
                        }`}
                      >
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            {car.brand} {car.name} ({car.year})
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {car.city}
                            {car.registrationNumber
                              ? ` · ${car.registrationNumber}`
                              : ""}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            car.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {car.isActive ? "Active" : "Paused"}
                        </span>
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

              {/* Month Summary Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                  <p className="text-[11px] font-semibold text-emerald-700">
                    Available Days
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-emerald-800">
                    {summary.availableDays}
                  </p>
                </div>
                <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5">
                  <p className="text-[11px] font-semibold text-blue-700">
                    Booked Days
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-blue-800">
                    {summary.bookedDays}
                  </p>
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
                  <p className="text-[11px] font-semibold text-amber-700">
                    Blocked Days
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-amber-800">
                    {summary.blockedDays}
                  </p>
                </div>
                <div className="rounded-2xl border border-red-200 bg-red-50/70 p-3.5">
                  <p className="text-[11px] font-semibold text-red-700">
                    Maintenance
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-red-800">
                    {summary.maintenanceDays}
                  </p>
                </div>
              </div>

              {/* Monthly Calendar */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {formatMonthLabel(month)}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Click any green available date to pre-fill the block dates form.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMonth((m) => shiftMonth(m, -1))}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:border-blue-600"
                      aria-label="Previous month"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setMonth(INITIAL_MONTH)}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-600"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setMonth((m) => shiftMonth(m, 1))}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:border-blue-600"
                      aria-label="Next month"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>

                {loadingCar ? (
                  <div className="py-12 text-center text-xs text-slate-500">
                    Loading calendar dates...
                  </div>
                ) : (
                  <>
                    <div className="mb-2 grid grid-cols-7 gap-2 text-center text-[11px] font-bold text-slate-400">
                      {WEEKDAYS.map((wd) => (
                        <div key={wd}>{wd}</div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-2">
                      {Array.from({ length: leadingBlankDays }).map((_, i) => (
                        <div key={`blank-${i}`} className="h-14" />
                      ))}
                      {(availability?.days || []).map((d) => {
                        const isPast = d.date < TODAY_ISO;
                        return (
                          <button
                            key={d.date}
                            type="button"
                            onClick={() => handleDayClick(d)}
                            disabled={isPast || d.state !== "available"}
                            title={
                              d.bookingCode
                                ? `Booked (${d.bookingCode})`
                                : d.reason || d.state
                            }
                            className={`flex h-14 flex-col items-center justify-center rounded-xl border p-1 text-xs transition ${
                              DAY_STYLE[d.state] || DAY_STYLE.available
                            } ${
                              isPast
                                ? "opacity-45"
                                : d.state === "available"
                                ? "cursor-pointer"
                                : "cursor-default"
                            }`}
                          >
                            <span className="font-bold">{d.day}</span>
                            <span className="max-w-full truncate text-[9px] font-semibold uppercase">
                              {d.state}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* Block Dates Form */}
              <form
                onSubmit={handleBlockSubmit}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="mb-4 flex items-center gap-2">
                  <Ban size={18} className="text-amber-600" />
                  <h3 className="text-base font-bold text-slate-900">
                    Block Dates / Schedule Maintenance
                  </h3>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Start Date *
                    </label>
                    <input
                      type="date"
                      required
                      min={TODAY_ISO}
                      value={blockForm.startDate}
                      onChange={(e) =>
                        setBlockForm((p) => ({
                          ...p,
                          startDate: e.target.value,
                          endDate:
                            p.endDate < e.target.value
                              ? e.target.value
                              : p.endDate,
                        }))
                      }
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      End Date *
                    </label>
                    <input
                      type="date"
                      required
                      min={blockForm.startDate || TODAY_ISO}
                      value={blockForm.endDate}
                      onChange={(e) =>
                        setBlockForm((p) => ({ ...p, endDate: e.target.value }))
                      }
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-800">
                      Block Type *
                    </label>
                    <select
                      value={blockForm.status}
                      onChange={(e) =>
                        setBlockForm((p) => ({ ...p, status: e.target.value }))
                      }
                      className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-600"
                    >
                      <option value="blocked">Blocked (Hold / Unavailable)</option>
                      <option value="maintenance">Maintenance / Servicing</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5 sm:col-span-3">
                    <label className="text-xs font-semibold text-slate-800">
                      Reason (Optional)
                    </label>
                    <input
                      type="text"
                      value={blockForm.reason}
                      onChange={(e) =>
                        setBlockForm((p) => ({ ...p, reason: e.target.value }))
                      }
                      placeholder="Periodic 20,000 km servicing / Owner personal use"
                      className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-4 h-10 cursor-pointer rounded-xl bg-blue-600 px-5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting ? "Blocking Dates..." : "Block Selected Dates"}
                </button>
              </form>

              {/* Upcoming Blocks List */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="mb-4 text-base font-bold text-slate-900">
                  Upcoming Blocked &amp; Booked Windows
                </h3>

                {(availability?.upcomingBlocks || []).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                    No blocked or booked dates ahead — this car is completely open for booking.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {(availability?.upcomingBlocks || []).map((block) => (
                      <div
                        key={block.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs"
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`mt-0.5 grid h-8 w-8 place-items-center rounded-lg ${
                              block.status === "booked"
                                ? "bg-blue-100 text-blue-700"
                                : block.status === "maintenance"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {block.status === "maintenance" ? (
                              <Wrench size={15} />
                            ) : block.status === "booked" ? (
                              <Calendar size={15} />
                            ) : (
                              <Ban size={15} />
                            )}
                          </span>
                          <div>
                            <p className="font-bold text-slate-900">
                              {block.startDate} → {block.endDate}{" "}
                              <span className="ml-1.5 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700 ring-1 ring-slate-200">
                                {block.status}
                              </span>
                            </p>
                            <p className="mt-0.5 text-slate-500">
                              {block.booking
                                ? `Customer Booking ${block.booking.bookingCode} (${block.booking.status})`
                                : block.reason || "Manually blocked by vendor"}
                            </p>
                          </div>
                        </div>

                        {!block.isBookingBlock && (
                          <button
                            type="button"
                            onClick={() => handleUnblock(block.id)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:border-emerald-400 hover:bg-emerald-50"
                          >
                            <LockOpen size={13} />
                            <span>Unblock</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default VendorAvailabilityPage;
