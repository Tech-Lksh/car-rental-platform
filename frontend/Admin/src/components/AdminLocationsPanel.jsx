import { useState } from "react";
import {
  Download,
  Edit3,
  Globe,
  MapPin,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  createAdminCity,
  deleteAdminCity,
  updateAdminCity,
  updateAdminCityPickupPoints,
} from "../services/adminService";

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function emptyCityForm(nextSortOrder = 0) {
  return {
    name: "",
    state: "",
    country: "India",
    isPopular: true,
    isActive: true,
    sortOrder: nextSortOrder,
    pickupPointsText: "",
  };
}

function parsePickupPointsInput(text) {
  return String(text || "")
    .split(/[\n,]+/)
    .map((pt) => pt.trim())
    .filter(Boolean);
}

function AdminLocationsPanel({
  token,
  locationsData,
  filters,
  onChangeFilters,
  onReload,
  onNotify,
}) {
  const cities = locationsData?.cities || [];
  const summary = locationsData?.summary || {
    totalCities: 0,
    activeCities: 0,
    popularCities: 0,
    totalPickupPoints: 0,
    coveredVehicles: 0,
  };

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState(() => emptyCityForm(1));
  const [newHubByCity, setNewHubByCity] = useState({});
  const [acting, setActing] = useState(false);

  const openCreateForm = () => {
    setEditingId("");
    setForm(emptyCityForm(cities.length + 1));
    setShowForm(true);
  };

  const openEditForm = (city) => {
    setEditingId(city.id);
    setForm({
      name: city.name || "",
      state: city.state || "",
      country: city.country || "India",
      isPopular: Boolean(city.isPopular),
      isActive: Boolean(city.isActive),
      sortOrder: city.sortOrder ?? 0,
      pickupPointsText: (city.pickupPoints || []).join("\n"),
    });
    setShowForm(true);
  };

  const handleSubmitCity = async (e) => {
    e.preventDefault();
    setActing(true);
    try {
      const payload = {
        name: form.name.trim(),
        state: form.state.trim(),
        country: form.country.trim() || "India",
        isPopular: Boolean(form.isPopular),
        isActive: Boolean(form.isActive),
        sortOrder: Number(form.sortOrder || 0),
        pickupPoints: parsePickupPointsInput(form.pickupPointsText),
      };

      const res = editingId
        ? await updateAdminCity(token, editingId, payload)
        : await createAdminCity(token, payload);

      onNotify(
        "success",
        res?.message || (editingId ? "City updated." : "City created.")
      );
      setShowForm(false);
      setEditingId("");
      setForm(emptyCityForm(cities.length + 1));
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to save city location.");
    } finally {
      setActing(false);
    }
  };

  const handleToggleField = async (city, field) => {
    setActing(true);
    try {
      const res = await updateAdminCity(token, city.id, {
        [field]: !city[field],
      });
      onNotify("success", res?.message || `Updated ${city.name}.`);
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to update city.");
    } finally {
      setActing(false);
    }
  };

  const handleAddPickupPoint = async (e, city) => {
    e.preventDefault();
    const raw = (newHubByCity[city.id] || "").trim();
    if (!raw) return;

    const existing = city.pickupPoints || [];
    const additions = parsePickupPointsInput(raw);
    const merged = [...existing, ...additions];

    setActing(true);
    try {
      const res = await updateAdminCityPickupPoints(token, city.id, merged);
      onNotify("success", res?.message || "Pickup point added.");
      setNewHubByCity((prev) => ({ ...prev, [city.id]: "" }));
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to add pickup point.");
    } finally {
      setActing(false);
    }
  };

  const handleRemovePickupPoint = async (city, pointToRemove) => {
    const nextPoints = (city.pickupPoints || []).filter(
      (pt) => pt !== pointToRemove
    );
    setActing(true);
    try {
      const res = await updateAdminCityPickupPoints(token, city.id, nextPoints);
      onNotify("success", res?.message || `Removed "${pointToRemove}".`);
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Failed to remove pickup point.");
    } finally {
      setActing(false);
    }
  };

  const handleDeleteCity = async (city) => {
    setActing(true);
    try {
      const res = await deleteAdminCity(token, city.id);
      onNotify("success", res?.message || `City "${city.name}" deleted.`);
      if (editingId === city.id) {
        setShowForm(false);
        setEditingId("");
      }
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to delete city.");
    } finally {
      setActing(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "City",
      "State",
      "Country",
      "Status",
      "Popular",
      "Sort Order",
      "Pickup Points Count",
      "Pickup Points",
      "Total Vehicles",
      "Approved Vehicles",
      "Vendor Branches",
    ];
    const rows = cities.map((c) => [
      c.name,
      c.state || "",
      c.country || "India",
      c.isActive ? "Active" : "Inactive",
      c.isPopular ? "Popular" : "Standard",
      c.sortOrder ?? 0,
      c.pickupPointsCount ?? 0,
      (c.pickupPoints || []).join(" | "),
      c.vehiclesCount ?? 0,
      c.approvedVehiclesCount ?? 0,
      c.branchesCount ?? 0,
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `driveindia-locations-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      {/* Summary KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Configured Cities</div>
          <div className="kpi-value">{summary.totalCities || 0}</div>
          <div className="kpi-sub">
            {summary.activeCities || 0} active · {summary.popularCities || 0} popular
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Pickup Hubs</div>
          <div className="kpi-value" style={{ color: "#2563eb" }}>
            {summary.totalPickupPoints || 0}
          </div>
          <div className="kpi-sub">Synced with customer search &amp; checkout</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Fleet Vehicles Covered</div>
          <div className="kpi-value" style={{ color: "#059669" }}>
            {summary.coveredVehicles || 0}
          </div>
          <div className="kpi-sub">Cars operating in listed cities</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Popular Destinations</div>
          <div className="kpi-value">{summary.popularCities || 0}</div>
          <div className="kpi-sub">Highlighted on homepage &amp; search</div>
        </div>
      </div>

      {/* Filters & Controls */}
      <div className="admin-card" style={{ padding: "14px 16px" }}>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", flex: 1 }}>
            <select
              className="admin-input"
              style={{ width: "165px" }}
              value={filters.status}
              onChange={(e) => onChangeFilters((prev) => ({ ...prev, status: e.target.value }))}
            >
              <option value="all">All Cities</option>
              <option value="active">Active Only</option>
              <option value="popular">Popular Cities</option>
              <option value="inactive">Inactive / Paused</option>
            </select>

            <div style={{ position: "relative", flex: "1 1 240px", minWidth: "220px" }}>
              <Search
                size={14}
                style={{
                  position: "absolute",
                  left: "11px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#64748b",
                }}
              />
              <input
                type="text"
                className="admin-input"
                style={{ paddingLeft: "32px" }}
                placeholder="Search city, state, or pickup point (e.g. Airport, Railway)..."
                value={filters.search}
                onChange={(e) => onChangeFilters((prev) => ({ ...prev, search: e.target.value }))}
              />
            </div>

            <button
              type="button"
              className="btn"
              onClick={() => onChangeFilters({ status: "all", search: "" })}
            >
              Reset
            </button>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button type="button" className="btn" onClick={handleExportCsv} disabled={cities.length === 0}>
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => (showForm ? setShowForm(false) : openCreateForm())}
            >
              <Plus size={14} />
              <span>{showForm ? "Close Form" : "Add City & Pickup Points"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit City Form */}
      {showForm && (
        <form onSubmit={handleSubmitCity} className="admin-card" style={{ borderColor: "#93c5fd", background: "#f8fafc" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Globe size={17} color="#2563eb" />
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
                {editingId ? `Edit City (${form.name})` : "Add Operating City & Pickup Points"}
              </h3>
            </div>
            <button type="button" className="btn" onClick={() => setShowForm(false)}>
              <X size={14} />
            </button>
          </div>

          <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                City Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                className="admin-input"
                placeholder="e.g. Jaipur"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                State / Region
              </label>
              <input
                type="text"
                maxLength={80}
                className="admin-input"
                placeholder="e.g. Rajasthan"
                value={form.state}
                onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Country
              </label>
              <input
                type="text"
                maxLength={80}
                className="admin-input"
                value={form.country}
                onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Display Order
              </label>
              <input
                type="number"
                min="0"
                className="admin-input"
                value={form.sortOrder}
                onChange={(e) => setForm((p) => ({ ...p, sortOrder: e.target.value }))}
              />
            </div>

            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, marginBottom: "4px" }}>
                Pickup &amp; Drop-off Points (one per line or comma-separated)
              </label>
              <textarea
                rows={3}
                className="admin-input"
                placeholder={"Jaipur Airport Terminal 2\nSindhi Camp Bus Stand\nMI Road Central Hub"}
                value={form.pickupPointsText}
                onChange={(e) => setForm((p) => ({ ...p, pickupPointsText: e.target.value }))}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginTop: "12px", fontSize: "12px" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <input
                type="checkbox"
                checked={form.isPopular}
                onChange={(e) => setForm((p) => ({ ...p, isPopular: e.target.checked }))}
              />
              <span>Mark as Popular Destination</span>
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              />
              <span>Active for customer search &amp; vendor listings</span>
            </label>
          </div>

          <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
            <button type="submit" disabled={acting} className="btn btn-primary">
              {acting ? "Saving..." : editingId ? "Update City & Hubs" : "Add City & Hubs"}
            </button>
            <button type="button" className="btn" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Cities & Pickup Points Cards */}
      {cities.length === 0 ? (
        <div className="admin-card" style={{ textAlign: "center", color: "#64748b", fontSize: "13px" }}>
          No cities match these filters.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "12px" }}>
          {cities.map((city) => (
            <article key={city.id} className="admin-card">
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ flex: "1 1 380px" }}>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                    <MapPin size={16} color="#2563eb" />
                    <strong style={{ fontSize: "16px" }}>{city.name}</strong>
                    <span className={city.isActive ? "badge badge-approved" : "badge badge-rejected"}>
                      {city.isActive ? "active" : "inactive"}
                    </span>
                    {city.isPopular && (
                      <span className="badge badge-pending">
                        <Star size={11} style={{ marginRight: "4px" }} />
                        Popular
                      </span>
                    )}
                    <span className="badge badge-neutral">
                      Order #{city.sortOrder ?? 0}
                    </span>
                  </div>

                  <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#64748b" }}>
                    {[city.state, city.country].filter(Boolean).join(", ")} · Slug: <code>{city.slug}</code> ·{" "}
                    <strong>{city.approvedVehiclesCount}</strong> live / {city.vehiclesCount} total vehicles ·{" "}
                    {city.branchesCount} vendor branch(es)
                  </p>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "flex-start" }}>
                  <button type="button" className="btn" onClick={() => openEditForm(city)}>
                    <Edit3 size={14} />
                    <span>Edit City</span>
                  </button>

                  <button
                    type="button"
                    className="btn"
                    disabled={acting}
                    onClick={() => handleToggleField(city, "isPopular")}
                  >
                    <Star size={14} />
                    <span>{city.isPopular ? "Unfeature" : "Mark Popular"}</span>
                  </button>

                  <button
                    type="button"
                    className={`btn ${city.isActive ? "" : "btn-success"}`}
                    disabled={acting}
                    onClick={() => handleToggleField(city, "isActive")}
                  >
                    {city.isActive ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                    <span>{city.isActive ? "Deactivate" : "Activate"}</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={acting}
                    onClick={() => handleDeleteCity(city)}
                  >
                    <Trash2 size={14} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              {/* Pickup Points Manager */}
              <div
                style={{
                  marginTop: "12px",
                  paddingTop: "12px",
                  borderTop: "1px dashed #e2e8f0",
                  display: "grid",
                  gap: "10px",
                }}
              >
                <div style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>
                  Pickup &amp; Drop-off Points ({city.pickupPointsCount || 0})
                </div>

                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {(city.pickupPoints || []).length === 0 ? (
                    <span style={{ fontSize: "12px", color: "#64748b" }}>
                      No pickup points configured for {city.name} yet.
                    </span>
                  ) : (
                    city.pickupPoints.map((pt) => (
                      <span
                        key={pt}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "4px 10px",
                          borderRadius: "999px",
                          border: "1px solid #cbd5e1",
                          background: "#f8fafc",
                          fontSize: "12px",
                          fontWeight: 600,
                          color: "#0f172a",
                        }}
                      >
                        <MapPin size={12} color="#2563eb" />
                        <span>{pt}</span>
                        <button
                          type="button"
                          disabled={acting}
                          onClick={() => handleRemovePickupPoint(city, pt)}
                          aria-label={`Remove ${pt}`}
                          style={{
                            border: "none",
                            background: "transparent",
                            color: "#dc2626",
                            cursor: "pointer",
                            padding: 0,
                            display: "inline-flex",
                            alignItems: "center",
                          }}
                        >
                          <X size={13} />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                <form
                  onSubmit={(e) => handleAddPickupPoint(e, city)}
                  style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}
                >
                  <input
                    type="text"
                    className="admin-input"
                    style={{ maxWidth: "380px" }}
                    placeholder={`Add pickup point in ${city.name} (comma-separated for multiple)...`}
                    value={newHubByCity[city.id] || ""}
                    onChange={(e) =>
                      setNewHubByCity((prev) => ({ ...prev, [city.id]: e.target.value }))
                    }
                  />
                  <button
                    type="submit"
                    disabled={acting || !(newHubByCity[city.id] || "").trim()}
                    className="btn btn-primary"
                  >
                    <Plus size={14} />
                    <span>Add Pickup Point</span>
                  </button>
                </form>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdminLocationsPanel;
