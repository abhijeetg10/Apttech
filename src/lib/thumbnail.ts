export const DEFAULT_THUMBNAIL_URL = "/images/thumbnail.jpeg";
export const GENAI_THUMBNAIL_URL = "/images/genai-thumbnail.jpg";

export interface ThumbnailPreset {
  id: string;
  label: string;
  url: string;
}

export const THUMBNAIL_PRESETS: ThumbnailPreset[] = [
  {
    id: "default",
    label: "Standard Lectures",
    url: DEFAULT_THUMBNAIL_URL,
  },
  {
    id: "genai",
    label: "GenAI Lectures (JDBC-06)",
    url: GENAI_THUMBNAIL_URL,
  },
];

export interface ThumbnailValidationResult {
  valid: boolean;
  normalized: string | null;
  error?: string;
}

/**
 * Validates and normalizes a user-supplied thumbnail string.
 * Empty values normalize to null; invalid non-empty values return an error
 * instead of being silently dropped.
 */
export function validateThumbnailInput(
  value?: string | null
): ThumbnailValidationResult {
  if (value === undefined || value === null) {
    return { valid: true, normalized: null };
  }
  if (typeof value !== "string") {
    return { valid: false, normalized: null, error: "Invalid thumbnail value." };
  }

  let trimmed = value.trim();
  if (!trimmed) {
    return { valid: true, normalized: null };
  }

  // Help admins who enter "images/foo.jpg" without a leading slash
  if (trimmed.startsWith("images/")) {
    trimmed = `/${trimmed}`;
  }

  if (/["'\r\n]/.test(trimmed)) {
    return {
      valid: false,
      normalized: null,
      error: "Thumbnail URL cannot contain quotes or line breaks.",
    };
  }

  const isAllowed =
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:image/");

  if (!isAllowed) {
    return {
      valid: false,
      normalized: null,
      error: "Thumbnail must start with /, http://, https://, or be an uploaded image.",
    };
  }

  return { valid: true, normalized: trimmed };
}

/**
 * Normalizes a thumbnail string to null if invalid or empty.
 */
export function normalizeThumbnailUrl(value?: string | null): string | null {
  const result = validateThumbnailInput(value);
  return result.valid ? result.normalized : null;
}

/**
 * Resolves the effective lecture thumbnail with lecture override > batch default > portal default.
 */
export function resolveLectureThumbnail(
  lectureThumbnail?: string | null,
  batchThumbnail?: string | null
): string {
  return (
    normalizeThumbnailUrl(lectureThumbnail) ||
    normalizeThumbnailUrl(batchThumbnail) ||
    DEFAULT_THUMBNAIL_URL
  );
}
