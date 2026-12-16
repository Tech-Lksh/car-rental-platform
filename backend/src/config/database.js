import mongoose from "mongoose";
import { env } from "./env.js";

const connectDB = async () => {
  try {
    const connection = await mongoose.connect(env.MONGODB_URI);
    const dbName = connection.connection.name;
    if (!dbName || dbName.startsWith("/")) {
      throw new Error(
        `Invalid MongoDB database name "${dbName}". Check MONGODB_URI for extra slashes.`
      );
    }
    console.log(
      `MongoDB Connected: ${connection.connection.host} (db: ${dbName})`
    );
  } catch (error) {
    console.error("MongoDB Connection Failed:", error.message);
    process.exit(1);
  }
};

export default connectDB;
