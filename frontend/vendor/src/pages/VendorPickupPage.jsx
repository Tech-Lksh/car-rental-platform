import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Flag,
  Fuel,
  Gauge,
  KeyRound,
  MapPin,
  Navigation,
  Phone,
  User,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  fetchVendorPickupQueue,
  recordPickupHandover,
  recordReturnInspection,
  updatePickupCoordination,
} from "../services/vendorService";

const FOCUS_TABS = [
  { id: "all", label: "All Active & Recent" },
  { id: "pickups", label: "Pickup Queue" },
  { id: "returns", label: "Return Queue (On-Road)" },
  { id: "completed", label: "Returned History" },
];

const STAGE_STYLE = {
  pending_coordination: "border-slate-200 bg-slate-100 text-slate-700",
  coordinator_assigned: "border-blue-200 bg-blue-50 text-blue-700",
  ready_for_pickup: "border-emerald-200 bg-emerald-50 text-emerald-700",
  handed_over: "border-indigo-200 bg-indigo-50 text-indigo-700",
  return_scheduled: "border-amber-200 bg-amber-50 text-amber-700",
  returned: "border-emerald-200 bg-emerald-50 text-emerald-700",
};

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

function VendorPickupPage({ health }) {
  const { token } = useAuth();
  const [items, setItems] = useState([]);
  const [branches, setBranches] = useState([]);
  const [fuelLevels, setFuelLevels] = useState([]);
  const [summary, setSummary] = useState({
    awaitingPickup: 0,
    readyForPickup: 0,
    activeOnRoad: 0,
    completedReturns: 0,
  });
  const [focus, setFocus] = useState("all");
  const [activePanel, setActivePanel] = useState({ id: "", type: "" });
  const [coordForm, setCoordForm] = useState({});
  const [handoverForm, setHandoverForm] = useState({});
  const [returnForm, setReturnForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    fetchVendorPickupQueue(token, focus)
      .then((res) => {
        if (!mounted || !res?.data) return;
        setItems(res.data.items || []);
        setBranches(res.data.branches || []);
        setFuelLevels(res.data.fuelLevelOptions || []);
        if (res.data.summary) setSummary(res.data.summary);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load pickup coordination queue.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, focus]);

  const reloadQueue = async () => {
    const res = await fetchVendorPickupQueue(token, focus);
    if (res?.data) {
      setItems(res.data.items || []);
      setBranches(res.data.branches || []);
      setFuelLevels(res.data.fuelLevelOptions || []);
      if (res.data.summary) setSummary(res.data.summary);
    }
  };

  const openCoordEditor = (b) => {
    setError("");
    setSuccess("");
    const c = b.coordination || {};
    setCoordForm({
      pickupStage: c.pickupStage || "coordinator_assigned",
      pickupCoordinatorName: c.pickupCoordinatorName || "",
      pickupCoordinatorPhone: c.pickupCoordinatorPhone || "",
      pickupInstructions: c.pickupInstructions || "",
      returnCoordinatorName: c.returnCoordinatorName || "",
      returnCoordinatorPhone: c.returnCoordinatorPhone || "",
      returnInstructions: c.returnInstructions || "",
      generateHandoverOtp: !c.handoverOtp,
    });
    setActivePanel({ id: b.id, type: "coord" });
  };

  const openHandoverForm = (b) => {
    setError("");
    setSuccess("");
    setHandoverForm({
      handoverOtp: "",
      odometerStartKm: b.coordination?.odometerStartKm || 0,
      fuelLevelStart: b.coordination?.fuelLevelStart || fuelLevels[0] || "",
      pickupInspectionNotes: b.coordination?.pickupInspectionNotes || "",
    });
    setActivePanel({ id: b.id, type: "handover" });
  };

  const openReturnForm = (b) => {
    setError("");
    setSuccess("");
    setReturnForm({
      odometerEndKm: b.coordination?.odometerStartKm || 0,
      fuelLevelEnd: b.coordination?.fuelLevelStart || fuelLevels[0] || "",
      returnInspectionNotes: "",
      damageReported: false,
      lateHours: 0,
      extraChargesDeducted: 0,
    });
    setActivePanel({ id: b.id, type: "return" });
  };

  const applyBranchPreset = (branchId) => {
    const branch = branches.find((br) => br.id === branchId);
    if (!branch) return;
    setCoordForm((prev) => ({
      ...prev,
      pickupCoordinatorName: branch.contactPerson,
      pickupCoordinatorPhone: branch.contactPhone,
      pickupInstructions:
        prev.pickupInstructions ||
        `Report to ${branch.branchName} (${branch.address})`,
      returnCoordinatorName: prev.returnCoordinatorName || branch.contactPerson,
      returnCoordinatorPhone: prev.returnCoordinatorPhone || branch.contactPhone,
      returnInstructions:
        prev.returnInstructions ||
        `Return vehicle at ${branch.branchName} (${branch.address})`,
    }));
  };

  const handleSaveCoordination = async (e, bookingId) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await updatePickupCoordination(token, bookingId, coordForm);
      setSuccess(
        res?.message || "Pickup and return coordination updated and customer notified."
      );
      setActivePanel({ id: "", type: "" });
      await reloadQueue();
    } catch (err) {
      setError(err.message || "Failed to update coordination.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmHandover = async (e, bookingId) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await recordPickupHandover(token, bookingId, {
        handoverOtp: handoverForm.handoverOtp.trim(),
        odometerStartKm: Number(handoverForm.odometerStartKm || 0),
        fuelLevelStart: handoverForm.fuelLevelStart,
        pickupInspectionNotes: handoverForm.pickupInspectionNotes.trim(),
      });
      setSuccess(res?.message || "Vehicle handover recorded.");
      setActivePanel({ id: "", type: "" });
      await reloadQueue();
    } catch (err) {
      setError(err.message || "Failed to record handover.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReturn = async (e, bookingId) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await recordReturnInspection(token, bookingId, {
        odometerEndKm: Number(returnForm.odometerEndKm || 0),
        fuelLevelEnd: returnForm.fuelLevelEnd,
        returnInspectionNotes: returnForm.returnInspectionNotes.trim(),
        damageReported: Boolean(returnForm.damageReported),
        lateHours: Number(returnForm.lateHours || 0),
        extraChargesDeducted: Number(returnForm.extraChargesDeducted || 0),
      });
      setSuccess(res?.message || "Return inspection saved and trip completed.");
      setActivePanel({ id: "", type: "" });
      await reloadQueue();
    } catch (err) {
      setError(err.message || "Failed to save return inspection.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-7xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <Navigation size={14} />
              <span>Pickup Handover, OTP Verification &amp; Return Inspection</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Pickup &amp; Return Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Assign hub coordinators, share handover instructions &amp; OTPs, log odometer/fuel readings at pickup, and complete return inspections.
            </p>
          </div>
        </div>

        {/* KPI Strip */}
        <section className="mb-6 grid gap-3 sm:grid-cols-4">
          {[
            { label: "Awaiting Pickup", value: summary.awaitingPickup, tone: "text-blue-700" },
            { label: "Ready for Handover", value: summary.readyForPickup, tone: "text-emerald-700" },
            { label: "Active (Awaiting Return)", value: summary.activeOnRoad, tone: "text-indigo-700" },
            { label: "Returned & Settled", value: summary.completedReturns, tone: "text-slate-900" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
              <p className={`mt-1 text-2xl font-extrabold ${stat.tone}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </section>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 inline-flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
            <CheckCircle2 size={15} />
            <span>{success}</span>
          </div>
        )}

        {/* Focus Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {FOCUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFocus(tab.id)}
              className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
                focus === tab.id
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-blue-600"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading pickup and return coordination queue...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Navigation size={34} className="mx-auto mb-2 text-slate-400" />
            <h2 className="text-base font-bold text-slate-900">
              No pickups or returns in this queue
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Paid confirmed and ongoing bookings will appear here for pickup and return coordination.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {items.map((b) => {
              const coord = b.coordination || {};
              const stage = coord.pickupStage || "pending_coordination";
              const isCoordOpen =
                activePanel.id === b.id && activePanel.type === "coord";
              const isHandoverOpen =
                activePanel.id === b.id && activePanel.type === "handover";
              const isReturnOpen =
                activePanel.id === b.id && activePanel.type === "return";

              return (
                <div
                  key={b.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          {b.bookingCode}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            STAGE_STYLE[stage] || STAGE_STYLE.pending_coordination
                          }`}
                        >
                          {stage.replace(/_/g, " ")}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                          {b.status}
                        </span>
                        {coord.handoverOtp && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700 ring-1 ring-blue-200">
                            <KeyRound size={10} />
                            <span>OTP: {coord.handoverOtp}</span>
                          </span>
                        )}
                      </div>
                      <h2 className="mt-2 text-lg font-bold text-slate-900">
                        {b.vehicleSnapshot?.brand} {b.vehicleSnapshot?.name} (
                        {b.vehicleSnapshot?.year})
                      </h2>
                      <p className="text-xs text-slate-500">
                        {b.rentalMode === "with_driver" ? "With Driver" : "Self Drive"} ·{" "}
                        {b.vehicleSnapshot?.city}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {["confirmed", "ongoing"].includes(b.status) && (
                        <button
                          type="button"
                          onClick={() =>
                            isCoordOpen
                              ? setActivePanel({ id: "", type: "" })
                              : openCoordEditor(b)
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-blue-600 hover:text-blue-600"
                        >
                          <ClipboardCheck size={14} />
                          <span>
                            {isCoordOpen
                              ? "Close Coordination"
                              : "Assign Coordinator & Instructions"}
                          </span>
                        </button>
                      )}
                      {b.status === "confirmed" && (
                        <button
                          type="button"
                          onClick={() =>
                            isHandoverOpen
                              ? setActivePanel({ id: "", type: "" })
                              : openHandoverForm(b)
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
                        >
                          <KeyRound size={14} />
                          <span>Pickup Handover</span>
                        </button>
                      )}
                      {b.status === "ongoing" && (
                        <button
                          type="button"
                          onClick={() =>
                            isReturnOpen
                              ? setActivePanel({ id: "", type: "" })
                              : openReturnForm(b)
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                        >
                          <Flag size={14} />
                          <span>Return Inspection</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Summary Info Grid */}
                  <div className="mt-4 grid gap-4 md:grid-cols-3 text-xs">
                    <div className="rounded-xl bg-slate-50 p-3.5">
                      <p className="mb-1.5 font-bold text-slate-800">
                        Pickup Coordination
                      </p>
                      <p className="inline-flex items-center gap-1.5 text-slate-600">
                        <Clock size={13} className="text-blue-600" />
                        <span>
                          {b.pickupDate} at {b.pickupTime}
                        </span>
                      </p>
                      <p className="mt-1 inline-flex items-start gap-1.5 text-slate-600">
                        <MapPin size={13} className="mt-0.5 shrink-0 text-blue-600" />
                        <span>{b.pickupLocation}</span>
                      </p>
                      {coord.pickupCoordinatorName && (
                        <p className="mt-1.5 font-semibold text-slate-800">
                          Staff: {coord.pickupCoordinatorName} (
                          {coord.pickupCoordinatorPhone || "—"})
                        </p>
                      )}
                      {coord.pickupInstructions && (
                        <p className="mt-1 text-[11px] text-slate-500">
                          {coord.pickupInstructions}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3.5">
                      <p className="mb-1.5 font-bold text-slate-800">
                        Return Coordination
                      </p>
                      <p className="inline-flex items-center gap-1.5 text-slate-600">
                        <Clock size={13} className="text-blue-600" />
                        <span>
                          {b.returnDate} at {b.returnTime}
                        </span>
                      </p>
                      <p className="mt-1 inline-flex items-start gap-1.5 text-slate-600">
                        <MapPin size={13} className="mt-0.5 shrink-0 text-blue-600" />
                        <span>{b.returnLocation}</span>
                      </p>
                      {coord.returnCoordinatorName && (
                        <p className="mt-1.5 font-semibold text-slate-800">
                          Staff: {coord.returnCoordinatorName} (
                          {coord.returnCoordinatorPhone || "—"})
                        </p>
                      )}
                      {coord.returnInstructions && (
                        <p className="mt-1 text-[11px] text-slate-500">
                          {coord.returnInstructions}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3.5">
                      <p className="mb-1.5 font-bold text-slate-800">
                        Customer &amp; Inspection Log
                      </p>
                      {b.customer && (
                        <>
                          <p className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                            <User size={13} className="text-blue-600" />
                            <span>{b.customer.fullName}</span>
                          </p>
                          <p className="mt-1 inline-flex items-center gap-1.5 text-slate-600">
                            <Phone size={13} className="text-blue-600" />
                            <span>{b.customer.phone}</span>
                          </p>
                        </>
                      )}
                      {coord.odometerStartKm > 0 && (
                        <p className="mt-1.5 inline-flex items-center gap-1.5 text-slate-700">
                          <Gauge size={13} className="text-emerald-600" />
                          <span>
                            Start: {coord.odometerStartKm} km ({coord.fuelLevelStart})
                          </span>
                        </p>
                      )}
                      {coord.odometerEndKm > 0 && (
                        <p className="mt-1 inline-flex items-center gap-1.5 text-slate-700">
                          <Fuel size={13} className="text-indigo-600" />
                          <span>
                            Return: {coord.odometerEndKm} km ({coord.fuelLevelEnd}) · Deposit Refund:{" "}
                            {formatINR(b.tripTimeline?.depositRefundedAmount)}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Panel 1: Coordinator & Instructions Form */}
                  {isCoordOpen && (
                    <form
                      onSubmit={(e) => handleSaveCoordination(e, b.id)}
                      className="mt-5 rounded-xl border border-blue-200 bg-blue-50/40 p-5"
                    >
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          Pickup &amp; Return Staff Coordination
                        </h3>
                        {branches.length > 0 && (
                          <select
                            defaultValue=""
                            onChange={(e) => applyBranchPreset(e.target.value)}
                            className="h-8 rounded-lg border border-blue-200 bg-white px-2.5 text-xs font-semibold text-slate-700 outline-none"
                          >
                            <option value="">Quick-fill from Branch...</option>
                            {branches.map((br) => (
                              <option key={br.id} value={br.id}>
                                {br.branchName} ({br.contactPerson})
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <input
                          type="text"
                          value={coordForm.pickupCoordinatorName || ""}
                          onChange={(e) =>
                            setCoordForm((p) => ({
                              ...p,
                              pickupCoordinatorName: e.target.value,
                            }))
                          }
                          placeholder="Pickup Coordinator Name"
                          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-600"
                        />
                        <input
                          type="tel"
                          value={coordForm.pickupCoordinatorPhone || ""}
                          onChange={(e) =>
                            setCoordForm((p) => ({
                              ...p,
                              pickupCoordinatorPhone: e.target.value,
                            }))
                          }
                          placeholder="Pickup Coordinator Phone (10 digits)"
                          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-600"
                        />
                        <select
                          value={coordForm.pickupStage || "coordinator_assigned"}
                          onChange={(e) =>
                            setCoordForm((p) => ({
                              ...p,
                              pickupStage: e.target.value,
                            }))
                          }
                          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold outline-none focus:border-blue-600"
                        >
                          <option value="pending_coordination">
                            Pending Coordination
                          </option>
                          <option value="coordinator_assigned">
                            Coordinator Assigned
                          </option>
                          <option value="ready_for_pickup">
                            Ready for Pickup
                          </option>
                          <option value="return_scheduled">
                            Return Scheduled
                          </option>
                        </select>

                        <input
                          type="text"
                          value={coordForm.pickupInstructions || ""}
                          onChange={(e) =>
                            setCoordForm((p) => ({
                              ...p,
                              pickupInstructions: e.target.value,
                            }))
                          }
                          placeholder="Pickup Instructions (Gate, Bay, Landmark)"
                          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-600 sm:col-span-2 lg:col-span-3"
                        />

                        <input
                          type="text"
                          value={coordForm.returnCoordinatorName || ""}
                          onChange={(e) =>
                            setCoordForm((p) => ({
                              ...p,
                              returnCoordinatorName: e.target.value,
                            }))
                          }
                          placeholder="Return Coordinator Name"
                          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-600"
                        />
                        <input
                          type="tel"
                          value={coordForm.returnCoordinatorPhone || ""}
                          onChange={(e) =>
                            setCoordForm((p) => ({
                              ...p,
                              returnCoordinatorPhone: e.target.value,
                            }))
                          }
                          placeholder="Return Coordinator Phone (10 digits)"
                          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-600"
                        />
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            checked={Boolean(coordForm.generateHandoverOtp)}
                            onChange={(e) =>
                              setCoordForm((p) => ({
                                ...p,
                                generateHandoverOtp: e.target.checked,
                              }))
                            }
                          />
                          <span>Generate / Refresh Handover OTP</span>
                        </label>

                        <input
                          type="text"
                          value={coordForm.returnInstructions || ""}
                          onChange={(e) =>
                            setCoordForm((p) => ({
                              ...p,
                              returnInstructions: e.target.value,
                            }))
                          }
                          placeholder="Return Drop-off Instructions"
                          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-600 sm:col-span-2 lg:col-span-3"
                        />
                      </div>

                      <div className="mt-4 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActivePanel({ id: "", type: "" })}
                          className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={saving}
                          className="h-9 cursor-pointer rounded-lg bg-blue-600 px-5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {saving
                            ? "Saving..."
                            : "Save Coordination & Notify Customer"}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Panel 2: Pickup Handover Form */}
                  {isHandoverOpen && (
                    <form
                      onSubmit={(e) => handleConfirmHandover(e, b.id)}
                      className="mt-5 rounded-xl border border-blue-200 bg-blue-50/40 p-5"
                    >
                      <h3 className="mb-3 text-sm font-bold text-slate-900">
                        Pickup Handover Checklist ({b.bookingCode})
                      </h3>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Odometer Start (km) *
                          </label>
                          <input
                            type="number"
                            required
                            min={0}
                            value={handoverForm.odometerStartKm ?? 0}
                            onChange={(e) =>
                              setHandoverForm((p) => ({
                                ...p,
                                odometerStartKm: e.target.value,
                              }))
                            }
                            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Fuel Level at Handover *
                          </label>
                          <select
                            required
                            value={handoverForm.fuelLevelStart || ""}
                            onChange={(e) =>
                              setHandoverForm((p) => ({
                                ...p,
                                fuelLevelStart: e.target.value,
                              }))
                            }
                            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                          >
                            <option value="">Select Fuel Level</option>
                            {fuelLevels.map((lvl) => (
                              <option key={lvl} value={lvl}>
                                {lvl}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Handover OTP (if generated)
                          </label>
                          <input
                            type="text"
                            value={handoverForm.handoverOtp || ""}
                            onChange={(e) =>
                              setHandoverForm((p) => ({
                                ...p,
                                handoverOtp: e.target.value,
                              }))
                            }
                            placeholder={coord.handoverOtp || "Optional"}
                            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                          />
                        </div>

                        <div className="flex flex-col gap-1 sm:col-span-3">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Pickup Condition / Inspection Notes
                          </label>
                          <input
                            type="text"
                            value={handoverForm.pickupInspectionNotes || ""}
                            onChange={(e) =>
                              setHandoverForm((p) => ({
                                ...p,
                                pickupInspectionNotes: e.target.value,
                              }))
                            }
                            placeholder="No dents, spare tyre & jack verified, documents inside glovebox"
                            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActivePanel({ id: "", type: "" })}
                          className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={saving}
                          className="h-9 cursor-pointer rounded-lg bg-blue-600 px-5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {saving
                            ? "Recording..."
                            : "Confirm Handover & Start Trip"}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Panel 3: Return Inspection Form */}
                  {isReturnOpen && (
                    <form
                      onSubmit={(e) => handleConfirmReturn(e, b.id)}
                      className="mt-5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-5"
                    >
                      <h3 className="mb-3 text-sm font-bold text-slate-900">
                        Return Inspection &amp; Deposit Settlement ({b.bookingCode})
                      </h3>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Odometer End (km) *
                          </label>
                          <input
                            type="number"
                            required
                            min={coord.odometerStartKm || 0}
                            value={returnForm.odometerEndKm ?? 0}
                            onChange={(e) =>
                              setReturnForm((p) => ({
                                ...p,
                                odometerEndKm: e.target.value,
                              }))
                            }
                            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Return Fuel Level *
                          </label>
                          <select
                            required
                            value={returnForm.fuelLevelEnd || ""}
                            onChange={(e) =>
                              setReturnForm((p) => ({
                                ...p,
                                fuelLevelEnd: e.target.value,
                              }))
                            }
                            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                          >
                            <option value="">Select Fuel Level</option>
                            {fuelLevels.map((lvl) => (
                              <option key={lvl} value={lvl}>
                                {lvl}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Late Hours
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={returnForm.lateHours ?? 0}
                            onChange={(e) =>
                              setReturnForm((p) => ({
                                ...p,
                                lateHours: e.target.value,
                              }))
                            }
                            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Extra Deduction (Deposit: {formatINR(b.pricing?.securityDeposit)})
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={b.pricing?.securityDeposit || 0}
                            value={returnForm.extraChargesDeducted ?? 0}
                            onChange={(e) =>
                              setReturnForm((p) => ({
                                ...p,
                                extraChargesDeducted: e.target.value,
                              }))
                            }
                            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                          />
                        </div>

                        <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-3">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Return Inspection Notes
                          </label>
                          <input
                            type="text"
                            value={returnForm.returnInspectionNotes || ""}
                            onChange={(e) =>
                              setReturnForm((p) => ({
                                ...p,
                                returnInspectionNotes: e.target.value,
                              }))
                            }
                            placeholder="Vehicle returned clean, fuel level verified"
                            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                          />
                        </div>

                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-red-700">
                          <input
                            type="checkbox"
                            checked={Boolean(returnForm.damageReported)}
                            onChange={(e) =>
                              setReturnForm((p) => ({
                                ...p,
                                damageReported: e.target.checked,
                              }))
                            }
                          />
                          <span>Damage Reported</span>
                        </label>
                      </div>

                      <div className="mt-4 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActivePanel({ id: "", type: "" })}
                          className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={saving}
                          className="h-9 cursor-pointer rounded-lg bg-indigo-600 px-5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          {saving
                            ? "Completing..."
                            : "Confirm Return & Complete Trip"}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default VendorPickupPage;
