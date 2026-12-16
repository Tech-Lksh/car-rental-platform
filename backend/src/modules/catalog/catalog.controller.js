import { AppError } from "../../utils/AppError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import Vehicle from "../vehicles/vehicle.model.js";
import VehicleAvailability from "../vehicles/vehicleAvailability.model.js";
import Vendor from "../vendors/vendor.model.js";
import Category from "./category.model.js";
import City from "./city.model.js";
import Coupon from "./coupon.model.js";
import Location from "./location.model.js";
import PlatformConfig from "./platformConfig.model.js";

function computeRentalDays(pickupDate, returnDate) {
  if (!pickupDate || !returnDate) return 1;
  const start = new Date(`${pickupDate}T00:00:00Z`);
  const end = new Date(`${returnDate}T00:00:00Z`);
  const diffDays = Math.ceil((end - start) / 86400000);
  return Math.max(1, diffDays);
}

function parseCsvFilter(value) {
  if (!value) return [];
  return String(value)
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item && item !== "All");
}

function getSortOrder(sortBy) {
  switch (sortBy) {
    case "price_asc":
      return { dailyPrice: 1, rating: -1 };
    case "price_desc":
      return { dailyPrice: -1, rating: -1 };
    case "newest":
      return { year: -1, createdAt: -1 };
    case "rating":
    default:
      return { rating: -1, reviewsCount: -1, dailyPrice: 1 };
  }
}

export const getCities = asyncHandler(async (req, res) => {
  const { includeInactive, popularOnly } = req.validatedQuery || {};
  const filter = {};
  if (!includeInactive) {
    filter.isActive = true;
  }
  if (popularOnly) {
    filter.isPopular = true;
  }

  const cities = await City.find(filter)
    .sort({ sortOrder: 1, name: 1 })
    .lean();

  res.status(200).json({
    success: true,
    data: cities.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      slug: c.slug,
      state: c.state || "",
      country: c.country || "India",
      isPopular: Boolean(c.isPopular),
      isActive: Boolean(c.isActive),
      sortOrder: c.sortOrder ?? 0,
    })),
  });
});

export const createCity = asyncHandler(async (req, res) => {
  const { name, state, country, isPopular, isActive, sortOrder } =
    req.body;

  const existing = await City.findOne({
    name: { $regex: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
  }).lean();

  if (existing) {
    throw new AppError("City already exists", 409, "CITY_EXISTS");
  }

  const city = await City.create({
    name,
    state: state || "",
    country: country || "India",
    isPopular: isPopular ?? true,
    isActive: isActive ?? true,
    sortOrder: sortOrder ?? 0,
  });

  res.status(201).json({
    success: true,
    message: "City created successfully",
    data: city.toPublicObject(),
  });
});

export const updateCity = asyncHandler(async (req, res) => {
  const { cityId } = req.params;
  const updates = req.body;

  const city = await City.findById(cityId);
  if (!city) {
    throw new AppError("City not found", 404, "CITY_NOT_FOUND");
  }

  if (updates.name !== undefined) {
    city.name = updates.name;
    city.slug = undefined;
  }
  if (updates.state !== undefined) city.state = updates.state;
  if (updates.country !== undefined) city.country = updates.country;
  if (updates.isPopular !== undefined) city.isPopular = updates.isPopular;
  if (updates.isActive !== undefined) city.isActive = updates.isActive;
  if (updates.sortOrder !== undefined) city.sortOrder = updates.sortOrder;

  await city.save();

  res.status(200).json({
    success: true,
    message: "City updated successfully",
    data: city.toPublicObject(),
  });
});

export const getCategories = asyncHandler(async (req, res) => {
  const { includeInactive } = req.validatedQuery || {};
  const filter = {};
  if (!includeInactive) {
    filter.isActive = true;
  }

  const [categories, vehicleCounts] = await Promise.all([
    Category.find(filter).sort({ sortOrder: 1, name: 1 }).lean(),
    Vehicle.aggregate([
      {
        $group: {
          _id: "$category",
          total: { $sum: 1 },
          approved: {
            $sum: { $cond: [{ $eq: ["$approvalStatus", "approved"] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const countsMap = new Map(
    vehicleCounts.map((item) => [
      String(item._id || "").toLowerCase(),
      {
        vehiclesCount: item.total || 0,
        approvedVehiclesCount: item.approved || 0,
      },
    ])
  );

  res.status(200).json({
    success: true,
    data: categories.map((c) => {
      const counts = countsMap.get(String(c.name || "").toLowerCase()) || {
        vehiclesCount: 0,
        approvedVehiclesCount: 0,
      };
      return {
        id: c._id.toString(),
        name: c.name,
        slug: c.slug,
        description: c.description || "",
        iconKey: c.iconKey || "car",
        isActive: Boolean(c.isActive),
        sortOrder: c.sortOrder ?? 0,
        vehiclesCount: counts.vehiclesCount,
        approvedVehiclesCount: counts.approvedVehiclesCount,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      };
    }),
  });
});

export const createCategory = asyncHandler(async (req, res) => {
  const { name, description, iconKey, isActive, sortOrder } = req.body;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const existing = await Category.findOne({
    name: { $regex: new RegExp(`^${escaped}$`, "i") },
  }).lean();

  if (existing) {
    throw new AppError("Category already exists", 409, "CATEGORY_EXISTS");
  }

  const category = await Category.create({
    name,
    description: description || "",
    iconKey: iconKey || "car",
    isActive: isActive ?? true,
    sortOrder: sortOrder ?? 0,
  });

  res.status(201).json({
    success: true,
    message: `Category "${category.name}" added successfully`,
    data: {
      ...category.toPublicObject(),
      vehiclesCount: 0,
      approvedVehiclesCount: 0,
    },
  });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const { categoryId } = req.params;
  const updates = req.body;

  const category = await Category.findById(categoryId);
  if (!category) {
    throw new AppError("Category not found", 404, "CATEGORY_NOT_FOUND");
  }

  const previousName = category.name;

  if (updates.name !== undefined && updates.name !== previousName) {
    const escaped = updates.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const duplicate = await Category.findOne({
      _id: { $ne: category._id },
      name: { $regex: new RegExp(`^${escaped}$`, "i") },
    }).lean();
    if (duplicate) {
      throw new AppError("Another category already uses this name", 409, "CATEGORY_EXISTS");
    }
    category.name = updates.name;
    category.slug = undefined;
  }

  if (updates.description !== undefined) category.description = updates.description;
  if (updates.iconKey !== undefined) category.iconKey = updates.iconKey;
  if (updates.isActive !== undefined) category.isActive = updates.isActive;
  if (updates.sortOrder !== undefined) category.sortOrder = updates.sortOrder;

  await category.save();

  if (updates.name !== undefined && updates.name !== previousName) {
    await Vehicle.updateMany(
      { category: previousName },
      { $set: { category: category.name } }
    );
  }

  res.status(200).json({
    success: true,
    message: `Category "${category.name}" updated successfully`,
    data: category.toPublicObject(),
  });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const { categoryId } = req.params;
  const category = await Category.findById(categoryId);
  if (!category) {
    throw new AppError("Category not found", 404, "CATEGORY_NOT_FOUND");
  }

  const assignedCount = await Vehicle.countDocuments({ category: category.name });
  if (assignedCount > 0) {
    throw new AppError(
      `Cannot delete "${category.name}" while ${assignedCount} vehicle(s) use this category. Deactivate it instead.`,
      409,
      "CATEGORY_IN_USE"
    );
  }

  await Category.deleteOne({ _id: category._id });

  res.status(200).json({
    success: true,
    message: `Category "${category.name}" deleted`,
    data: { deletedId: categoryId },
  });
});

export const getLocations = asyncHandler(async (req, res) => {
  const locations = await Location.find({ isActive: true })
    .sort({ sortOrder: 1, city: 1 })
    .lean();

  res.status(200).json({
    success: true,
    data: locations.map((loc) => ({
      id: loc._id.toString(),
      cityId: loc.cityId ? loc.cityId.toString() : null,
      city: loc.city,
      state: loc.state || "",
      pickupPoints: loc.pickupPoints || [],
    })),
  });
});

export const getHomeCatalog = asyncHandler(async (req, res) => {
  const blockedVendors = await Vendor.find({
    $or: [{ approvalStatus: { $ne: "approved" } }, { isActive: false }],
  })
    .select("_id")
    .lean();
  const blockedVendorIds = blockedVendors.map((v) => v._id);

  const featuredVehicleFilter = {
    approvalStatus: "approved",
    isActive: true,
    isFeatured: true,
  };
  if (blockedVendorIds.length > 0) {
    featuredVehicleFilter.vendorId = { $nin: blockedVendorIds };
  }

  const [cityDocs, locations, categories, vehicles, coupons, config] =
    await Promise.all([
      City.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
      Location.find({ isActive: true }).sort({ sortOrder: 1, city: 1 }).lean(),
      Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
      Vehicle.find(featuredVehicleFilter)
        .sort({ rating: -1, createdAt: -1 })
        .limit(12)
        .lean(),
      Coupon.find({
        isActive: true,
        showOnHome: { $ne: false },
        $and: [
          { $or: [{ startsAt: null }, { startsAt: { $exists: false } }, { startsAt: { $lte: new Date() } }] },
          { $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }] },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      PlatformConfig.findOne({ key: "customer_site" }).lean(),
    ]);

  const cityNames = Array.from(
    new Set([
      ...cityDocs.map((c) => c.name),
      ...locations.map((loc) => loc.city).filter(Boolean),
    ])
  );

  res.status(200).json({
    success: true,
    data: {
      cities: cityNames,
      cityDetails: cityDocs.map((c) => ({
        id: c._id.toString(),
        name: c.name,
        slug: c.slug,
        state: c.state || "",
        country: c.country || "India",
        isPopular: Boolean(c.isPopular),
      })),
      locations: locations.map((loc) => ({
        id: loc._id.toString(),
        cityId: loc.cityId ? loc.cityId.toString() : null,
        city: loc.city,
        state: loc.state || "",
        pickupPoints: loc.pickupPoints || [],
      })),
      categories: categories.map((cat) => cat.name),
      featuredCars: vehicles.map((car) => ({
        ...car,
        id: car._id.toString(),
      })),
      offers: coupons.map((coupon) => ({
        ...coupon,
        id: coupon._id.toString(),
      })),
      config: config
        ? {
            currencyCode: config.currencyCode,
            currencySymbol: config.currencySymbol,
            rentalModes: config.rentalModes || [],
            genders: config.genders || [],
            kycIdentityTypes: config.kycIdentityTypes || [],
            kycIssuingStates: config.kycIssuingStates || [],
            rentalModeHighlights: config.rentalModeHighlights || [],
          }
        : {
            currencyCode: "",
            currencySymbol: "",
            rentalModes: [],
            genders: [],
            kycIdentityTypes: [],
            kycIssuingStates: [],
            rentalModeHighlights: [],
          },
    },
  });
});

export const searchVehicles = asyncHandler(async (req, res) => {
  const {
    city,
    category,
    brand,
    fuel,
    transmission,
    minPrice,
    maxPrice,
    sortBy = "rating",
    rentalMode,
    pickupLocation,
    dropoffLocation,
    pickupDate,
    returnDate,
    page = 1,
    limit = 9,
  } = req.validatedQuery || {};

  if (pickupDate && returnDate && returnDate < pickupDate) {
    throw new AppError(
      "Return date must be on or after pickup date",
      400,
      "INVALID_DATE_RANGE"
    );
  }

  if (
    minPrice !== undefined &&
    maxPrice !== undefined &&
    Number(minPrice) > Number(maxPrice)
  ) {
    throw new AppError(
      "Minimum price cannot exceed maximum price",
      400,
      "INVALID_PRICE_RANGE"
    );
  }

  const blockedVendors = await Vendor.find({
    $or: [{ approvalStatus: { $ne: "approved" } }, { isActive: false }],
  })
    .select("_id")
    .lean();
  const blockedVendorIds = blockedVendors.map((v) => v._id);

  const baseFilter = {
    approvalStatus: "approved",
    isActive: true,
  };
  if (blockedVendorIds.length > 0) {
    baseFilter.vendorId = { $nin: blockedVendorIds };
  }

  if (pickupDate && returnDate) {
    const blockedRecords = await VehicleAvailability.find({
      isActive: true,
      startDate: { $lte: returnDate },
      endDate: { $gte: pickupDate },
    })
      .select("vehicleId")
      .lean();

    if (blockedRecords.length > 0) {
      baseFilter._id = { $nin: blockedRecords.map((item) => item.vehicleId) };
    }
  }

  const filter = { ...baseFilter };

  if (city && city !== "All Cities") {
    filter.city = city;
  }
  if (rentalMode) {
    filter.rentalModes = rentalMode;
  }

  const categoriesList = parseCsvFilter(category);
  if (categoriesList.length > 0) {
    filter.category = { $in: categoriesList };
  }

  const brandsList = parseCsvFilter(brand);
  if (brandsList.length > 0) {
    filter.brand = { $in: brandsList };
  }

  const fuelsList = parseCsvFilter(fuel);
  if (fuelsList.length > 0) {
    filter.fuel = { $in: fuelsList };
  }

  const transmissionsList = parseCsvFilter(transmission);
  if (transmissionsList.length > 0) {
    filter.transmission = { $in: transmissionsList };
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.dailyPrice = {};
    if (minPrice !== undefined) filter.dailyPrice.$gte = Number(minPrice);
    if (maxPrice !== undefined) filter.dailyPrice.$lte = Number(maxPrice);
  }

  const [matchingVehicles, facetStats] = await Promise.all([
    Vehicle.find(filter).sort(getSortOrder(sortBy)).lean(),
    Vehicle.aggregate([
      { $match: baseFilter },
      {
        $group: {
          _id: null,
          brands: { $addToSet: "$brand" },
          fuelTypes: { $addToSet: "$fuel" },
          transmissions: { $addToSet: "$transmission" },
          categories: { $addToSet: "$category" },
          minPrice: { $min: "$dailyPrice" },
          maxPrice: { $max: "$dailyPrice" },
        },
      },
    ]),
  ]);

  let vehicles = matchingVehicles;

  if (pickupLocation) {
    const pickupQuery = pickupLocation.trim().toLowerCase();
    vehicles = vehicles.filter(
      (car) =>
        car.city.toLowerCase().includes(pickupQuery) ||
        (car.pickupPoints || []).some((pt) =>
          pt.toLowerCase().includes(pickupQuery)
        )
    );
  }

  if (dropoffLocation && dropoffLocation.trim()) {
    const dropoffQuery = dropoffLocation.trim().toLowerCase();
    const sameAsPickup =
      pickupLocation &&
      dropoffQuery === pickupLocation.trim().toLowerCase();
    if (!sameAsPickup) {
      vehicles = vehicles.filter(
        (car) =>
          car.city.toLowerCase().includes(dropoffQuery) ||
          (car.pickupPoints || []).some((pt) =>
            pt.toLowerCase().includes(dropoffQuery)
          ) ||
          (car.rentalModes || []).includes("with_driver")
      );
    }
  }

  const total = vehicles.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * limit;
  const paginated = vehicles.slice(startIndex, startIndex + limit);
  const rentalDays = computeRentalDays(pickupDate, returnDate);

  const rawFacets = facetStats[0] || {};
  const facets = {
    brands: (rawFacets.brands || []).filter(Boolean).sort(),
    fuelTypes: (rawFacets.fuelTypes || []).filter(Boolean).sort(),
    transmissions: (rawFacets.transmissions || []).filter(Boolean).sort(),
    categories: (rawFacets.categories || []).filter(Boolean).sort(),
    priceRange: {
      min: rawFacets.minPrice ?? 0,
      max: rawFacets.maxPrice ?? 0,
    },
  };

  res.status(200).json({
    success: true,
    data: paginated.map((car) => ({
      ...car,
      id: car._id.toString(),
      rentalDays,
      estimatedTotal: rentalDays * car.dailyPrice,
    })),
    meta: {
      total,
      page: safePage,
      limit,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
      rentalDays,
      facets,
      search: {
        city: city || "All Cities",
        pickupLocation: pickupLocation || "",
        dropoffLocation: dropoffLocation || "",
        pickupDate: pickupDate || "",
        returnDate: returnDate || "",
        rentalMode: rentalMode || "",
        category: category || "",
        brand: brand || "",
        fuel: fuel || "",
        transmission: transmission || "",
        minPrice: minPrice ?? "",
        maxPrice: maxPrice ?? "",
        sortBy,
      },
    },
  });
});

export const getVehicleDetails = asyncHandler(async (req, res) => {
  const { vehicleId } = req.params;
  const { pickupDate, returnDate } = req.validatedQuery || {};

  if (pickupDate && returnDate && returnDate < pickupDate) {
    throw new AppError(
      "Return date must be on or after pickup date",
      400,
      "INVALID_DATE_RANGE"
    );
  }

  const blockedVendors = await Vendor.find({
    $or: [{ approvalStatus: { $ne: "approved" } }, { isActive: false }],
  })
    .select("_id")
    .lean();
  const blockedVendorIds = blockedVendors.map((v) => v._id);

  const vehicleFilter = {
    _id: vehicleId,
    approvalStatus: "approved",
    isActive: true,
  };
  if (blockedVendorIds.length > 0) {
    vehicleFilter.vendorId = { $nin: blockedVendorIds };
  }

  const [vehicle, config] = await Promise.all([
    Vehicle.findOne(vehicleFilter).lean(),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  if (!vehicle) {
    throw new AppError("Vehicle not found or unavailable", 404, "VEHICLE_NOT_FOUND");
  }

  const todayIso = new Date().toISOString().split("T")[0];
  const upcomingBlocks = await VehicleAvailability.find({
    vehicleId: vehicle._id,
    isActive: true,
    endDate: { $gte: todayIso },
  })
    .select("startDate endDate status")
    .sort({ startDate: 1 })
    .lean();

  let isAvailableForDates = true;
  if (pickupDate && returnDate) {
    isAvailableForDates = !upcomingBlocks.some(
      (block) => block.startDate <= returnDate && block.endDate >= pickupDate
    );
  }

  const rentalDays = computeRentalDays(pickupDate, returnDate);

  res.status(200).json({
    success: true,
    data: {
      ...vehicle,
      id: vehicle._id.toString(),
      rentalDays,
      isAvailableForDates,
      blockedDates: upcomingBlocks.map((b) => ({
        startDate: b.startDate,
        endDate: b.endDate,
        status: b.status,
      })),
      rentalModeConfig: config?.rentalModes || [],
    },
  });
});
