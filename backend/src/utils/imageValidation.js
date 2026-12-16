import { AppError } from "./AppError.js";

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export function hasValidImageMagicBytes(buffer, mimeType) {
  if (buffer.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export function validateAndNormalizeBase64Image(imageInput, label = "Image") {
  if (!imageInput || typeof imageInput !== "object") {
    throw new AppError(`${label} payload is required`, 400, "INVALID_IMAGE");
  }

  const { mimeType, dataBase64 } = imageInput;
  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    throw new AppError(
      `${label} must be JPG, PNG, or WebP`,
      400,
      "INVALID_IMAGE_TYPE"
    );
  }

  const cleanBase64 = String(dataBase64 || "").replace(
    /^data:[^;]+;base64,/,
    ""
  );
  const buffer = Buffer.from(cleanBase64, "base64");

  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw new AppError(
      `${label} must be smaller than 2 MB`,
      400,
      "INVALID_FILE_SIZE"
    );
  }

  if (!hasValidImageMagicBytes(buffer, mimeType)) {
    throw new AppError(
      `Invalid ${label.toLowerCase()} file signature. Only real JPG, PNG, or WebP files are allowed.`,
      400,
      "INVALID_IMAGE_SIGNATURE"
    );
  }

  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}
