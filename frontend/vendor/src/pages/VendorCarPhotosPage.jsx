import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CarFront,
  CheckCircle2,
  Eye,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import VendorNavbar from "../components/VendorNavbar";
import { useAuth } from "../context/useAuth";
import {
  deleteCarPhoto,
  fetchCarPhotos,
  fetchVendorVehicles,
  readFileAsImagePayload,
  reorderCarPhotos,
  setPrimaryCarPhoto,
  uploadCarPhotos,
} from "../services/vendorService";

function VendorCarPhotosPage({ health }) {
  const { token } = useAuth();
  const { vehicleId: routeVehicleId } = useParams();
  const navigate = useNavigate();

  const [fleetCars, setFleetCars] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState(
    routeVehicleId || ""
  );
  const [photoData, setPhotoData] = useState(null);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [makeFirstCover, setMakeFirstCover] = useState(false);
  const [previewSrc, setPreviewSrc] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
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

    fetchCarPhotos(token, selectedVehicleId)
      .then((res) => {
        if (!mounted || !res?.data) return;
        setPhotoData(res.data);
        setPendingFiles([]);
        setError("");
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || "Unable to load car photos.");
      });

    return () => {
      mounted = false;
    };
  }, [token, selectedVehicleId]);

  const handleSelectCar = (id) => {
    setError("");
    setSuccess("");
    setSelectedVehicleId(id);
    navigate(`/cars/${id}/photos`, { replace: true });
  };

  const syncSidebarThumbnail = (carId, nextImages) => {
    setFleetCars((prev) =>
      prev.map((c) => (c.id === carId ? { ...c, images: nextImages } : c))
    );
  };

  const handleFilePick = async (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;
    setError("");
    const currentCount = photoData?.images?.length || 0;
    const maxPhotos = photoData?.maxPhotos || 8;
    const remainingSlots = Math.max(0, maxPhotos - currentCount);

    if (remainingSlots === 0) {
      setError(`Maximum ${maxPhotos} photos reached. Delete an image to upload another.`);
      return;
    }

    try {
      const picked = await Promise.all(
        files.slice(0, remainingSlots).map(async (file) => ({
          name: file.name,
          payload: await readFileAsImagePayload(file),
        }))
      );
      setPendingFiles((prev) => [...prev, ...picked].slice(0, remainingSlots));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedVehicleId || pendingFiles.length === 0) return;
    setUploading(true);
    setError("");
    setSuccess("");
    try {
      const res = await uploadCarPhotos(token, selectedVehicleId, {
        imageFiles: pendingFiles.map((p) => p.payload),
        makeFirstCover,
      });
      setPhotoData(res?.data || null);
      syncSidebarThumbnail(selectedVehicleId, res?.data?.images || []);
      setPendingFiles([]);
      setMakeFirstCover(false);
      setSuccess("Car photos uploaded and saved.");
    } catch (err) {
      setError(err.message || "Failed to upload photos.");
    } finally {
      setUploading(false);
    }
  };

  const handleSetPrimary = async (index) => {
    setBusyAction(true);
    setError("");
    setSuccess("");
    try {
      const res = await setPrimaryCarPhoto(token, selectedVehicleId, index);
      setPhotoData(res?.data || null);
      syncSidebarThumbnail(selectedVehicleId, res?.data?.images || []);
      setSuccess("Cover photo updated.");
    } catch (err) {
      setError(err.message || "Unable to set cover photo.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleReorder = async (fromIndex, toIndex) => {
    setBusyAction(true);
    setError("");
    setSuccess("");
    try {
      const res = await reorderCarPhotos(
        token,
        selectedVehicleId,
        fromIndex,
        toIndex
      );
      setPhotoData(res?.data || null);
      syncSidebarThumbnail(selectedVehicleId, res?.data?.images || []);
      setSuccess("Photo gallery order updated.");
    } catch (err) {
      setError(err.message || "Unable to reorder photos.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleDelete = async (index) => {
    if (!window.confirm("Delete this car photo?")) return;
    setBusyAction(true);
    setError("");
    setSuccess("");
    try {
      const res = await deleteCarPhoto(token, selectedVehicleId, index);
      setPhotoData(res?.data || null);
      syncSidebarThumbnail(selectedVehicleId, res?.data?.images || []);
      setSuccess("Car photo deleted.");
    } catch (err) {
      setError(err.message || "Unable to delete photo.");
    } finally {
      setBusyAction(false);
    }
  };

  const loadingCar = Boolean(
    selectedVehicleId && photoData?.vehicle?.id !== selectedVehicleId && !error
  );
  const images = photoData?.images || [];
  const maxPhotos = photoData?.maxPhotos || 8;
  const remainingSlots = Math.max(0, maxPhotos - images.length);

  return (
    <div className="min-h-screen bg-slate-50">
      <VendorNavbar health={health} />

      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <Camera size={14} />
              <span>Exterior, Interior &amp; Cover Photo Gallery</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Car Photos
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Upload up to {maxPhotos} high-quality photos per car, reorder slides, and choose the primary cover photo shown to customers.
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
            Loading fleet vehicles...
          </div>
        ) : fleetCars.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Camera size={34} className="mx-auto mb-2 text-slate-400" />
            <h2 className="text-base font-bold text-slate-900">
              Add a car first to manage photos
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Once a vehicle is added in Car Management, upload and organize its gallery here.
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
            {/* Left Sidebar: Car Picker */}
            <aside className="lg:col-span-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Select Car ({fleetCars.length})
                </h2>
                <div className="flex flex-col gap-2">
                  {fleetCars.map((car) => {
                    const active = car.id === selectedVehicleId;
                    const count = car.images?.length || 0;
                    return (
                      <button
                        key={car.id}
                        type="button"
                        onClick={() => handleSelectCar(car.id)}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                          active
                            ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15"
                            : "border-slate-200 bg-white hover:border-blue-300"
                        }`}
                      >
                        <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                          {car.images?.[0] ? (
                            <img
                              src={car.images[0]}
                              alt={car.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="grid h-full w-full place-items-center text-slate-400">
                              <CarFront size={18} />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-slate-900">
                            {car.brand} {car.name} ({car.year})
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {car.city} · {count}/{maxPhotos} photos
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* Right Main Panel */}
            <section className="lg:col-span-8">
              {loadingCar ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                  Loading photo gallery...
                </div>
              ) : (
                <div className="flex flex-col gap-5">
                  {photoData?.vehicle && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div>
                        <h2 className="text-lg font-extrabold text-slate-900">
                          {photoData.vehicle.brand} {photoData.vehicle.name} (
                          {photoData.vehicle.year})
                        </h2>
                        <p className="text-xs text-slate-500">
                          {photoData.vehicle.category} · {photoData.vehicle.city}
                          {photoData.vehicle.registrationNumber
                            ? ` · ${photoData.vehicle.registrationNumber}`
                            : ""}
                        </p>
                      </div>
                      <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 ring-1 ring-blue-200">
                        {images.length} / {maxPhotos} Photos Uploaded
                      </span>
                    </div>
                  )}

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

                  {/* Upload Box */}
                  <form
                    onSubmit={handleUploadSubmit}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">
                        Upload New Photos
                      </h3>
                      <span className="text-xs text-slate-500">
                        {remainingSlots} slot{remainingSlots === 1 ? "" : "s"} remaining
                      </span>
                    </div>

                    <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-blue-500 hover:bg-blue-50/40">
                      <Upload size={22} className="mb-2 text-blue-600" />
                      <span className="text-xs font-bold text-slate-800">
                        Click to choose car photos (Exterior, Interior, Boot, Dashboard)
                      </span>
                      <span className="mt-1 text-[11px] text-slate-500">
                        JPG, PNG, or WebP · Max 2 MB per image · Up to {maxPhotos} total photos
                      </span>
                      <input
                        type="file"
                        multiple
                        disabled={remainingSlots === 0}
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handleFilePick}
                      />
                    </label>

                    {pendingFiles.length > 0 && (
                      <div className="mt-4">
                        <p className="mb-2 text-xs font-semibold text-slate-700">
                          Ready to upload ({pendingFiles.length}):
                        </p>
                        <div className="flex flex-wrap gap-3">
                          {pendingFiles.map((item, idx) => (
                            <div
                              key={`${item.name}-${idx}`}
                              className="relative h-20 w-28 overflow-hidden rounded-xl border border-blue-200"
                            >
                              <img
                                src={item.payload.dataBase64}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingFiles((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="absolute top-1 right-1 cursor-pointer rounded-full bg-slate-900/75 p-0.5 text-white"
                              >
                                <X size={11} />
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                            <input
                              type="checkbox"
                              checked={makeFirstCover}
                              onChange={(e) =>
                                setMakeFirstCover(e.target.checked)
                              }
                            />
                            <span>Set first uploaded image as Cover Photo</span>
                          </label>
                          <button
                            type="submit"
                            disabled={uploading}
                            className="h-10 cursor-pointer rounded-xl bg-blue-600 px-5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                          >
                            {uploading
                              ? "Uploading..."
                              : `Upload ${pendingFiles.length} Photo${
                                  pendingFiles.length === 1 ? "" : "s"
                                }`}
                          </button>
                        </div>
                      </div>
                    )}
                  </form>

                  {/* Existing Gallery Grid */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h3 className="mb-4 text-sm font-bold text-slate-900">
                      Current Car Gallery
                    </h3>

                    {images.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
                        No photos uploaded for this car yet.
                      </div>
                    ) : (
                      <div className="grid gap-4 sm:grid-cols-2">
                        {images.map((src, idx) => (
                          <div
                            key={`${src.slice(0, 28)}-${idx}`}
                            className={`overflow-hidden rounded-2xl border bg-white ${
                              idx === 0
                                ? "border-blue-600 ring-2 ring-blue-600/15"
                                : "border-slate-200"
                            }`}
                          >
                            <div className="relative h-44 bg-slate-100">
                              <img
                                src={src}
                                alt={`Car view ${idx + 1}`}
                                className="h-full w-full object-cover"
                              />
                              <span
                                className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase shadow-xs ${
                                  idx === 0
                                    ? "bg-blue-600 text-white"
                                    : "bg-slate-900/75 text-white"
                                }`}
                              >
                                {idx === 0 ? "Cover Photo" : `Photo #${idx + 1}`}
                              </span>
                              <button
                                type="button"
                                onClick={() => setPreviewSrc(src)}
                                className="absolute top-2.5 right-2.5 cursor-pointer rounded-lg bg-white/90 p-1.5 text-slate-700 shadow-xs hover:text-blue-600"
                                title="Preview full size"
                              >
                                <Eye size={14} />
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-3 py-2.5">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyAction || idx === 0}
                                  onClick={() => handleReorder(idx, idx - 1)}
                                  className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:border-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                                  title="Move left"
                                >
                                  <ArrowLeft size={13} />
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    busyAction || idx === images.length - 1
                                  }
                                  onClick={() => handleReorder(idx, idx + 1)}
                                  className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:border-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                                  title="Move right"
                                >
                                  <ArrowRight size={13} />
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {idx > 0 && (
                                  <button
                                    type="button"
                                    disabled={busyAction}
                                    onClick={() => handleSetPrimary(idx)}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:border-blue-600 hover:bg-blue-50 disabled:opacity-50"
                                  >
                                    <Star size={12} />
                                    <span>Set Cover</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleDelete(idx)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:border-red-300 hover:bg-red-50 disabled:opacity-50"
                                >
                                  <Trash2 size={12} />
                                  <span>Delete</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {previewSrc && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 p-4"
          onClick={() => setPreviewSrc("")}
        >
          <div
            className="relative max-h-[88vh] max-w-4xl overflow-hidden rounded-2xl bg-white p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewSrc("")}
              className="absolute top-3 right-3 cursor-pointer rounded-full bg-slate-900/80 p-1.5 text-white"
            >
              <X size={16} />
            </button>
            <img
              src={previewSrc}
              alt="Car preview"
              className="max-h-[82vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default VendorCarPhotosPage;
