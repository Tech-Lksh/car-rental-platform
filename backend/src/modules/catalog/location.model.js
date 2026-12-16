import mongoose from "mongoose";

const locationSchema = new mongoose.Schema(
  {
    cityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "City",
      index: true,
    },
    city: { type: String, required: true, unique: true, trim: true },
    state: { type: String, default: "", trim: true },
    pickupPoints: [{ type: String, trim: true }],
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const Location = mongoose.model("Location", locationSchema);
export default Location;
