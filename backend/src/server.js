import { env } from "./config/env.js";
import app from "./app.js";
import connectDB from "./config/database.js";

const startServer = async () => {
  try {
    await connectDB();

    const server = app.listen(env.PORT, () => {
      console.log("--------------------------------");
      console.log("CAR RENTAL PLATFORM BACKEND");
      console.log("--------------------------------");
      console.log(`Server: http://localhost:${env.PORT}`);
      console.log(`Environment: ${env.NODE_ENV}`);
      console.log(`Health: http://localhost:${env.PORT}/api/health`);
      console.log("--------------------------------");
    });

    const shutdown = (signal) => {
      console.log(`${signal} received. Shutting down...`);
      server.close(async () => {
        const mongoose = await import("mongoose");
        await mongoose.default.connection.close();
        process.exit(0);
      });
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
