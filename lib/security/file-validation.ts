export const CUSTOMER_DESIGN_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
] as const;

export const ADMIN_MEDIA_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
] as const;

export const PRODUCT_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  sanitizedFileName?: string;
}

export function sanitizeFileName(name: string): string {
  const base = name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_{2,}/g, "_");
  return base.slice(0, 120) || "upload";
}

export function validateUploadFile(
  file: { name: string; type: string; size: number },
  options: {
    allowedMimeTypes: readonly string[];
    maxSizeMb: number;
  }
): FileValidationResult {
  if (!file || !file.name) {
    return { valid: false, error: "File is missing" };
  }

  if (!options.allowedMimeTypes.includes(file.type)) {
    return {
      valid: false,
      error: `Unsupported file type (${file.type || "unknown"}). Allowed: ${options.allowedMimeTypes.join(", ")}`,
    };
  }

  const maxBytes = options.maxSizeMb * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) {
    return {
      valid: false,
      error: `File exceeds maximum allowed size of ${options.maxSizeMb} MB`,
    };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const validExts = new Set(["jpg", "jpeg", "png", "pdf", "webp", "mp4"]);
  if (!validExts.has(ext)) {
    return { valid: false, error: `Invalid file extension .${ext}` };
  }

  return {
    valid: true,
    sanitizedFileName: sanitizeFileName(file.name),
  };
}
