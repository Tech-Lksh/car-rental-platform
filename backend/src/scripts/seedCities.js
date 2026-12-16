import mongoose from "mongoose";
import "../config/env.js";
import connectDB from "../config/database.js";
import City from "../modules/catalog/city.model.js";
import Location from "../modules/catalog/location.model.js";

const INITIAL_CITIES = [
  {
    name: "Bengaluru",
    slug: "bengaluru",
    state: "Karnataka",
    country: "India",
    isPopular: true,
    isActive: true,
    sortOrder: 1,
    pickupPoints: [
      "Kempegowda International Airport (BLR)",
      "Indiranagar Metro Hub",
      "Koramangala 4th Block Hub",
      "Whitefield ITPL Hub",
    ],
  },
  {
    name: "Mumbai",
    slug: "mumbai",
    state: "Maharashtra",
    country: "India",
    isPopular: true,
    isActive: true,
    sortOrder: 2,
    pickupPoints: [
      "Chhatrapati Shivaji Maharaj International Airport (BOM)",
      "Bandra Kurla Complex (BKC)",
      "Andheri West Hub",
      "Lower Parel Station Hub",
    ],
  },
  {
    name: "Delhi NCR",
    slug: "delhi-ncr",
    state: "Delhi",
    country: "India",
    isPopular: true,
    isActive: true,
    sortOrder: 3,
    pickupPoints: [
      "Indira Gandhi International Airport T3 (DEL)",
      "Connaught Place Hub",
      "Gurugram Cyber City Hub",
      "Noida Sector 18 Hub",
    ],
  },
  {
    name: "Hyderabad",
    slug: "hyderabad",
    state: "Telangana",
    country: "India",
    isPopular: true,
    isActive: true,
    sortOrder: 4,
    pickupPoints: [
      "Rajiv Gandhi International Airport (HYD)",
      "HITEC City Hub",
      "Banjara Hills Hub",
      "Gachibowli Hub",
    ],
  },
  {
    name: "Pune",
    slug: "pune",
    state: "Maharashtra",
    country: "India",
    isPopular: true,
    isActive: true,
    sortOrder: 5,
    pickupPoints: [
      "Pune International Airport (PNQ)",
      "Koregaon Park Hub",
      "Hinjewadi Phase 1 Hub",
      "Shivajinagar Hub",
    ],
  },
  {
    name: "Chennai",
    slug: "chennai",
    state: "Tamil Nadu",
    country: "India",
    isPopular: true,
    isActive: true,
    sortOrder: 6,
    pickupPoints: [
      "Chennai International Airport (MAA)",
      "T. Nagar Hub",
      "OMR Thoraipakkam Hub",
      "Anna Nagar Hub",
    ],
  },
  {
    name: "Jaipur",
    slug: "jaipur",
    state: "Rajasthan",
    country: "India",
    isPopular: true,
    isActive: true,
    sortOrder: 7,
    pickupPoints: [
      "Jaipur International Airport (JAI)",
      "MI Road Hub",
      "Malviya Nagar Hub",
      "Jaipur Junction Railway Station",
    ],
  },
  {
    name: "Kolkata",
    slug: "kolkata",
    state: "West Bengal",
    country: "India",
    isPopular: true,
    isActive: true,
    sortOrder: 8,
    pickupPoints: [
      "Netaji Subhas Chandra Bose Airport (CCU)",
      "Salt Lake Sector V Hub",
      "Park Street Hub",
    ],
  },
  {
    name: "Ahmedabad",
    slug: "ahmedabad",
    state: "Gujarat",
    country: "India",
    isPopular: true,
    isActive: true,
    sortOrder: 9,
    pickupPoints: [
      "Sardar Vallabhbhai Patel Airport (AMD)",
      "SG Highway Hub",
      "Navrangpura Hub",
    ],
  },
  {
    name: "Goa",
    slug: "goa",
    state: "Goa",
    country: "India",
    isPopular: true,
    isActive: true,
    sortOrder: 10,
    pickupPoints: [
      "Goa International Airport Dabolim (GOI)",
      "Mopa Airport (GOX)",
      "Calangute Beach Hub",
      "Panjim City Hub",
    ],
  },
];

async function run() {
  await connectDB();

  let cityCount = 0;
  let locationCount = 0;

  for (const item of INITIAL_CITIES) {
    const cityDoc = await City.findOneAndUpdate(
      { slug: item.slug },
      {
        $set: {
          name: item.name,
          slug: item.slug,
          state: item.state,
          country: item.country,
          isPopular: item.isPopular,
          isActive: item.isActive,
          sortOrder: item.sortOrder,
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );
    cityCount += 1;

    await Location.findOneAndUpdate(
      { city: item.name },
      {
        $set: {
          cityId: cityDoc._id,
          city: item.name,
          state: item.state,
          pickupPoints: item.pickupPoints,
          isActive: true,
          sortOrder: item.sortOrder,
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );
    locationCount += 1;
  }

  console.log(`Seeded ${cityCount} cities and ${locationCount} location hubs.`);
  await mongoose.connection.close();
}

run().catch(async (error) => {
  console.error("Failed to seed cities:", error.message);
  await mongoose.connection.close();
  process.exit(1);
});
