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

/**
 * Normalizes a user-supplied thumbnail string so empty values persist as null
 * and only valid local paths, http(s) URLs, or image data URIs are kept.
 */
export function normalizeThumbnailUrl(value?: string | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const isAllowed =
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:image/");

  if (!isAllowed || /["'\r\n]/.test(trimmed)) {
    return null;
  }

  return trimmed;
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
