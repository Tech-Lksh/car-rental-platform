import mongoose from "mongoose";

const vehicleAvailabilitySchema = new mongoose.Schema(
  {
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true,
    },
    startDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    endDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    status: {
      type: String,
      enum: ["booked", "blocked", "maintenance"],
      default: "blocked",
    },
    reason: { type: String, default: "", trim: true },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

vehicleAvailabilitySchema.index({
  vehicleId: 1,
  isActive: 1,
  startDate: 1,
  endDate: 1,
});

const VehicleAvailability = mongoose.model(
  "VehicleAvailability",
  vehicleAvailabilitySchema
);
export default VehicleAvailability;
