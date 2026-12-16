import mongoose from "mongoose";

function slugifyCity(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const citySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    state: {
      type: String,
      default: "",
      trim: true,
      maxlength: 80,
    },
    country: {
      type: String,
      default: "India",
      trim: true,
      maxlength: 80,
    },
    isPopular: {
      type: Boolean,
      default: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

citySchema.pre("validate", function ensureSlug() {
  if (!this.slug && this.name) {
    this.slug = slugifyCity(this.name);
  }
});

citySchema.methods.toPublicObject = function toPublicObject() {
  return {
    id: this._id.toString(),
    name: this.name,
    slug: this.slug,
    state: this.state || "",
    country: this.country || "India",
    isPopular: Boolean(this.isPopular),
    isActive: Boolean(this.isActive),
    sortOrder: this.sortOrder ?? 0,
  };
};

const City = mongoose.model("City", citySchema);
export default City;
