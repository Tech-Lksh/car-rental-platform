import { useState } from "react";
import {
  CheckCircle2,
  Edit3,
  PauseCircle,
  PlayCircle,
  Plus,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import {
  createAdminCategory,
  deleteAdminCategory,
  updateAdminCategory,
} from "../services/adminService";

function AdminCategoriesPanel({
  token,
  categories,
  onReload,
  onNotify,
}) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState({
    name: "",
    description: "",
    iconKey: "car",
    sortOrder: 0,
    isActive: true,
  });
  const [saving, setSaving] = useState(false);

  const totalCount = categories.length;
  const activeCount = categories.filter((c) => c.isActive).length;
  const inactiveCount = totalCount - activeCount;
  const totalAssignedCars = categories.reduce(
    (sum, c) => sum + Number(c.vehiclesCount || 0),
    0
  );

  const openAddForm = () => {
    setEditingId("");
    setForm({
      name: "",
      description: "",
      iconKey: "car",
      sortOrder: categories.length + 1,
      isActive: true,
    });
    setShowForm(true);
  };

  const openEditForm = (cat) => {
    setEditingId(cat.id);
    setForm({
      name: cat.name || "",
      description: cat.description || "",
      iconKey: cat.iconKey || "car",
      sortOrder: cat.sortOrder ?? 0,
      isActive: Boolean(cat.isActive),
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        iconKey: form.iconKey.trim() || "car",
        sortOrder: Number(form.sortOrder || 0),
        isActive: Boolean(form.isActive),
      };

      const res = editingId
        ? await updateAdminCategory(token, editingId, payload)
        : await createAdminCategory(token, payload);

      onNotify(
        "success",
        res?.message || (editingId ? "Category updated." : "Category added.")
      );
      setShowForm(false);
      setEditingId("");
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to save category.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (cat) => {
    setSaving(true);
    try {
      const res = await updateAdminCategory(token, cat.id, {
        isActive: !cat.isActive,
      });
      onNotify(
        "success",
        res?.message ||
          `Category "${cat.name}" ${!cat.isActive ? "activated" : "deactivated"}.`
      );
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to update category status.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) {
      return;
    }
    setSaving(true);
    try {
      const res = await deleteAdminCategory(token, cat.id);
      onNotify("success", res?.message || `Category "${cat.name}" deleted.`);
      await onReload();
    } catch (err) {
      onNotify("error", err.message || "Unable to delete category.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      {/* KPI Summary Strip */}
      <section className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <p className="kpi-label">Total Categories</p>
          <p className="kpi-value">{totalCount}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Active in Catalog</p>
          <p className="kpi-value" style={{ color: "#047857" }}>{activeCount}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Hidden / Inactive</p>
          <p className="kpi-value" style={{ color: "#b45309" }}>{inactiveCount}</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Categorized Vehicles</p>
          <p className="kpi-value" style={{ color: "#1d4ed8" }}>{totalAssignedCars}</p>
        </div>
      </section>

      {/* Header Action Bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 800 }}>
            Marketplace Vehicle Categories
          </h2>
          <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#64748b" }}>
            Active categories automatically populate the Vendor Car Listing form and Customer Search filters.
          </p>
        </div>
        <button type="button" onClick={openAddForm} className="btn btn-primary">
          <Plus size={14} />
          <span>Add Category</span>
        </button>
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="admin-card"
          style={{ borderColor: "#93c5fd", background: "#f8fafc" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Tags size={16} color="#2563eb" />
              <strong style={{ fontSize: "15px" }}>
                {editingId ? "Edit Category" : "Create New Category"}
              </strong>
            </div>
            <button type="button" className="btn" onClick={() => setShowForm(false)}>
              <X size={14} />
              <span>Cancel</span>
            </button>
          </div>

          <div className="two-col" style={{ gap: "12px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                Category Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                className="admin-input"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g., Convertible, Electric SUV, Tempo Traveller"
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                Display Sort Order
              </label>
              <input
                type="number"
                min={0}
                className="admin-input"
                value={form.sortOrder}
                onChange={(e) => setForm((p) => ({ ...p, sortOrder: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                Description (optional)
              </label>
              <input
                type="text"
                maxLength={240}
                className="admin-input"
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Compact city hatchbacks & daily commuters"
              />
            </div>

            <div style={{ display: "flex", alignItems: "center", paddingTop: "18px" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={Boolean(form.isActive)}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, isActive: e.target.checked }))
                  }
                />
                <span>Active &amp; visible to Vendors and Customers</span>
              </label>
            </div>
          </div>

          <div style={{ marginTop: "14px", display: "flex", justifyContent: "flex-end" }}>
            <button type="submit" disabled={saving} className="btn btn-success">
              <CheckCircle2 size={14} />
              <span>{saving ? "Saving..." : editingId ? "Save Category" : "Create Category"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Categories Table */}
      <section className="admin-card">
        {categories.length === 0 ? (
          <div style={{ textAlign: "center", padding: "30px", color: "#64748b", fontSize: "13px" }}>
            No vehicle categories created yet.
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Category Name &amp; Slug</th>
                  <th>Description</th>
                  <th>Assigned Cars</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td>
                      <strong>#{cat.sortOrder ?? 0}</strong>
                    </td>
                    <td>
                      <strong>{cat.name}</strong>
                      <div style={{ fontSize: "11px", color: "#64748b" }}>
                        slug: {cat.slug}
                      </div>
                    </td>
                    <td style={{ maxWidth: "280px", color: "#475569" }}>
                      {cat.description || "—"}
                    </td>
                    <td>
                      <strong>{cat.vehiclesCount || 0} total</strong>
                      <div style={{ fontSize: "11px", color: "#64748b" }}>
                        {cat.approvedVehiclesCount || 0} approved
                      </div>
                    </td>
                    <td>
                      <span className={cat.isActive ? "badge badge-approved" : "badge badge-rejected"}>
                        {cat.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          onClick={() => openEditForm(cat)}
                          className="btn"
                        >
                          <Edit3 size={13} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleToggleActive(cat)}
                          className="btn"
                        >
                          {cat.isActive ? (
                            <>
                              <PauseCircle size={13} />
                              <span>Hide</span>
                            </>
                          ) : (
                            <>
                              <PlayCircle size={13} />
                              <span>Activate</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleDelete(cat)}
                          className="btn btn-danger"
                        >
                          <Trash2 size={13} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default AdminCategoriesPanel;
