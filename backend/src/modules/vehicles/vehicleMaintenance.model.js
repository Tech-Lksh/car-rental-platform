import mongoose from "mongoose";
import { decryptField, encryptField } from "../../utils/crypto.js";

const vehicleMaintenanceSchema = new mongoose.Schema(
  {
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true,
    },
    vendorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      index: true,
    },
    availabilityBlockId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "VehicleAvailability",
      default: null,
    },
    serviceTitle: {
      type: String,
      required: true,
      trim: true,
    },
    maintenanceType: {
      type: String,
      required: true,
      trim: true,
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
      index: true,
    },
    status: {
      type: String,
      enum: ["scheduled", "in_progress", "completed", "cancelled"],
      default: "scheduled",
      index: true,
    },
    scheduledDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    expectedEndDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    completedDate: {
      type: String,
      default: "",
    },
    odometerKm: {
      type: Number,
      default: 0,
      min: 0,
    },
    nextServiceDueKm: {
      type: Number,
      default: 0,
      min: 0,
    },
    nextServiceDueDate: {
      type: String,
      default: "",
    },
    estimatedCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    actualCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    blockVehicleDates: {
      type: Boolean,
      default: true,
    },
    workshopName: {
      type: String,
      default: "",
      trim: true,
    },
    workshopContactPhone: {
      type: String,
      default: "",
      trim: true,
    },
    invoiceReference: {
      type: String,
      default: "",
      trim: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
    partsReplaced: [{ type: String, trim: true }],
  },
  { timestamps: true }
);

vehicleMaintenanceSchema.index({
  vendorUserId: 1,
  status: 1,
  scheduledDate: -1,
});

vehicleMaintenanceSchema.pre("save", function encryptSensitiveMaintenanceFields() {
  if (this.isModified("workshopName") && this.workshopName) {
    this.workshopName = encryptField(this.workshopName);
  }
  if (this.isModified("workshopContactPhone") && this.workshopContactPhone) {
    this.workshopContactPhone = encryptField(this.workshopContactPhone);
  }
  if (this.isModified("invoiceReference") && this.invoiceReference) {
    this.invoiceReference = encryptField(this.invoiceReference);
  }
  if (this.isModified("notes") && this.notes) {
    this.notes = encryptField(this.notes);
  }
});

vehicleMaintenanceSchema.methods.toSafeObject = function toSafeObject() {
  const vehicleDoc =
    this.vehicleId && typeof this.vehicleId === "object" && this.vehicleId.name
      ? this.vehicleId
      : null;

  return {
    id: this._id.toString(),
    vehicleId: vehicleDoc
      ? vehicleDoc._id.toString()
      : this.vehicleId?.toString() || "",
    vehicle: vehicleDoc
      ? {
          id: vehicleDoc._id.toString(),
          brand: vehicleDoc.brand,
          name: vehicleDoc.name,
          year: vehicleDoc.year,
          category: vehicleDoc.category,
          city: vehicleDoc.city,
          registrationNumber: vehicleDoc.registrationNumber || "",
          isActive: Boolean(vehicleDoc.isActive),
        }
      : null,
    vendorUserId: this.vendorUserId?.toString() || "",
    vendorId: this.vendorId?.toString() || null,
    availabilityBlockId: this.availabilityBlockId
      ? this.availabilityBlockId.toString()
      : null,
    serviceTitle: this.serviceTitle,
    maintenanceType: this.maintenanceType,
    priority: this.priority,
    status: this.status,
    scheduledDate: this.scheduledDate,
    expectedEndDate: this.expectedEndDate,
    completedDate: this.completedDate || "",
    odometerKm: Number(this.odometerKm || 0),
    nextServiceDueKm: Number(this.nextServiceDueKm || 0),
    nextServiceDueDate: this.nextServiceDueDate || "",
    estimatedCost: Number(this.estimatedCost || 0),
    actualCost: Number(this.actualCost || 0),
    blockVehicleDates: Boolean(this.blockVehicleDates),
    workshopName: decryptField(this.workshopName || ""),
    workshopContactPhone: decryptField(this.workshopContactPhone || ""),
    invoiceReference: decryptField(this.invoiceReference || ""),
    notes: decryptField(this.notes || ""),
    partsReplaced: Array.isArray(this.partsReplaced) ? this.partsReplaced : [],
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const VehicleMaintenance = mongoose.model(
  "VehicleMaintenance",
  vehicleMaintenanceSchema
);
export default VehicleMaintenance;
