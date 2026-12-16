const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export function readImageAsPayload(file, label = "Image") {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return Promise.reject(
      new Error(`${label} must be a JPG, PNG, or WebP image.`)
    );
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return Promise.reject(
      new Error(`${label} must be smaller than 2 MB.`)
    );
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const dataBase64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
      resolve({
        mimeType: file.type,
        dataBase64,
        previewUrl: dataUrl,
      });
    };
    reader.onerror = () => reject(new Error(`Could not read ${label.toLowerCase()}.`));
    reader.readAsDataURL(file);
  });
}
