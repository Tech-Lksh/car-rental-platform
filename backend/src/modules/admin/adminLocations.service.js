import { AppError } from "../../utils/AppError.js";
import City from "../catalog/city.model.js";
import Location from "../catalog/location.model.js";
import Vehicle from "../vehicles/vehicle.model.js";
import VendorBranch from "../vendors/vendorBranch.model.js";

function normalizePickupPoints(points = []) {
  const seen = new Set();
  const result = [];
  for (const raw of points) {
    const cleaned = String(raw || "").trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

async function syncLocationDocumentForCity(city, pickupPointsOverride = undefined) {
  const existingLoc =
    (await Location.findOne({ cityId: city._id })) ||
    (await Location.findOne({
      city: {
        $regex: new RegExp(
          `^${city.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          "i"
        ),
      },
    }));

  const nextPickupPoints =
    pickupPointsOverride !== undefined
      ? normalizePickupPoints(pickupPointsOverride)
      : existingLoc?.pickupPoints || [`${city.name} City Center`];

  if (existingLoc) {
    existingLoc.cityId = city._id;
    existingLoc.city = city.name;
    existingLoc.state = city.state || "";
    existingLoc.isActive = Boolean(city.isActive);
    existingLoc.sortOrder = city.sortOrder ?? 0;
    existingLoc.pickupPoints = nextPickupPoints;
    await existingLoc.save();
    return existingLoc;
  }

  return Location.create({
    cityId: city._id,
    city: city.name,
    state: city.state || "",
    pickupPoints: nextPickupPoints,
    isActive: Boolean(city.isActive),
    sortOrder: city.sortOrder ?? 0,
  });
}

function serializeCityWithLocation(city, locationDoc, vehicleStats, branchCount) {
  const pickupPoints = locationDoc?.pickupPoints || [];
  return {
    id: city._id.toString(),
    locationId: locationDoc?._id ? locationDoc._id.toString() : null,
    name: city.name,
    slug: city.slug,
    state: city.state || locationDoc?.state || "",
    country: city.country || "India",
    isPopular: Boolean(city.isPopular),
    isActive: Boolean(city.isActive),
    sortOrder: city.sortOrder ?? 0,
    pickupPoints,
    pickupPointsCount: pickupPoints.length,
    vehiclesCount: vehicleStats?.total || 0,
    approvedVehiclesCount: vehicleStats?.approved || 0,
    branchesCount: branchCount || 0,
    createdAt: city.createdAt,
    updatedAt: city.updatedAt,
  };
}

export async function listLocationsForAdmin(query = {}) {
  const [cities, locations, vehicleCounts, branchCounts] = await Promise.all([
    City.find().sort({ sortOrder: 1, name: 1 }).lean(),
    Location.find().sort({ sortOrder: 1, city: 1 }).lean(),
    Vehicle.aggregate([
      {
        $group: {
          _id: { $toLower: "$city" },
          total: { $sum: 1 },
          approved: {
            $sum: { $cond: [{ $eq: ["$approvalStatus", "approved"] }, 1, 0] },
          },
        },
      },
    ]),
    VendorBranch.aggregate([
      {
        $group: {
          _id: { $toLower: "$city" },
          total: { $sum: 1 },
        },
      },
    ]),
  ]);

  const locByCityId = new Map();
  const locByCityName = new Map();
  for (const loc of locations) {
    if (loc.cityId) locByCityId.set(loc.cityId.toString(), loc);
    if (loc.city) locByCityName.set(String(loc.city).trim().toLowerCase(), loc);
  }

  const vehicleMap = new Map(
    vehicleCounts.map((item) => [
      String(item._id || "").trim(),
      { total: item.total || 0, approved: item.approved || 0 },
    ])
  );
  const branchMap = new Map(
    branchCounts.map((item) => [String(item._id || "").trim(), item.total || 0])
  );

  const allItems = cities.map((city) => {
    const key = String(city.name || "").trim().toLowerCase();
    const loc = locByCityId.get(city._id.toString()) || locByCityName.get(key) || null;
    return serializeCityWithLocation(
      city,
      loc,
      vehicleMap.get(key),
      branchMap.get(key)
    );
  });

  const summary = {
    totalCities: allItems.length,
    activeCities: allItems.filter((c) => c.isActive).length,
    popularCities: allItems.filter((c) => c.isPopular).length,
    totalPickupPoints: allItems.reduce((sum, c) => sum + c.pickupPointsCount, 0),
    coveredVehicles: allItems.reduce((sum, c) => sum + c.vehiclesCount, 0),
  };

  let filtered = allItems;
  if (query.status === "active") {
    filtered = filtered.filter((c) => c.isActive);
  } else if (query.status === "inactive") {
    filtered = filtered.filter((c) => !c.isActive);
  } else if (query.status === "popular") {
    filtered = filtered.filter((c) => c.isPopular);
  }

  const searchLower = String(query.search || "").trim().toLowerCase();
  if (searchLower) {
    filtered = filtered.filter((c) => {
      const haystack = [
        c.name,
        c.state,
        c.country,
        ...(c.pickupPoints || []),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(searchLower);
    });
  }

  return {
    cities: filtered,
    summary,
  };
}

export async function createCityWithPickupPoints(payload) {
  const escaped = payload.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const existing = await City.findOne({
    name: { $regex: new RegExp(`^${escaped}$`, "i") },
  }).lean();

  if (existing) {
    throw new AppError(
      `City "${existing.name}" already exists`,
      409,
      "CITY_EXISTS"
    );
  }

  const city = await City.create({
    name: payload.name,
    state: payload.state || "",
    country: payload.country || "India",
    isPopular: payload.isPopular ?? true,
    isActive: payload.isActive ?? true,
    sortOrder: payload.sortOrder ?? 0,
  });

  const locationDoc = await syncLocationDocumentForCity(
    city,
    payload.pickupPoints?.length ? payload.pickupPoints : [`${city.name} City Center`]
  );

  return serializeCityWithLocation(city, locationDoc, { total: 0, approved: 0 }, 0);
}

export async function updateCityWithPickupPoints(cityId, payload) {
  const city = await City.findById(cityId);
  if (!city) {
    throw new AppError("City not found", 404, "CITY_NOT_FOUND");
  }

  const previousName = city.name;

  if (payload.name !== undefined && payload.name !== previousName) {
    const escaped = payload.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const duplicate = await City.findOne({
      _id: { $ne: city._id },
      name: { $regex: new RegExp(`^${escaped}$`, "i") },
    }).lean();
    if (duplicate) {
      throw new AppError(
        `Another city already uses the name "${duplicate.name}"`,
        409,
        "CITY_EXISTS"
      );
    }
    city.name = payload.name;
    city.slug = undefined;
  }

  if (payload.state !== undefined) city.state = payload.state;
  if (payload.country !== undefined) city.country = payload.country;
  if (payload.isPopular !== undefined) city.isPopular = payload.isPopular;
  if (payload.isActive !== undefined) city.isActive = payload.isActive;
  if (payload.sortOrder !== undefined) city.sortOrder = payload.sortOrder;

  await city.save();

  if (payload.name !== undefined && payload.name !== previousName) {
    await Promise.all([
      Vehicle.updateMany({ city: previousName }, { $set: { city: city.name } }),
      VendorBranch.updateMany(
        { $or: [{ cityId: city._id }, { city: previousName }] },
        { $set: { cityId: city._id, city: city.name } }
      ),
    ]);
  }

  const locationDoc = await syncLocationDocumentForCity(city, payload.pickupPoints);
  return serializeCityWithLocation(city, locationDoc, { total: 0, approved: 0 }, 0);
}

export async function updateCityPickupPoints(cityId, pickupPoints) {
  const city = await City.findById(cityId);
  if (!city) {
    throw new AppError("City not found", 404, "CITY_NOT_FOUND");
  }

  const locationDoc = await syncLocationDocumentForCity(city, pickupPoints);
  return serializeCityWithLocation(city, locationDoc, { total: 0, approved: 0 }, 0);
}

export async function deleteCityByAdmin(cityId) {
  const city = await City.findById(cityId);
  if (!city) {
    throw new AppError("City not found", 404, "CITY_NOT_FOUND");
  }

  const escaped = city.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const assignedVehicles = await Vehicle.countDocuments({
    city: { $regex: new RegExp(`^${escaped}$`, "i") },
  });

  if (assignedVehicles > 0) {
    throw new AppError(
      `Cannot delete "${city.name}" while ${assignedVehicles} vehicle(s) operate there. Deactivate it instead.`,
      409,
      "CITY_IN_USE"
    );
  }

  await Promise.all([
    Location.deleteMany({
      $or: [
        { cityId: city._id },
        { city: { $regex: new RegExp(`^${escaped}$`, "i") } },
      ],
    }),
    City.deleteOne({ _id: city._id }),
  ]);

  return { deletedId: cityId, name: city.name };
}
