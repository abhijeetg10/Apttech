/**
 * Parses an optional non-negative integer field (e.g. lecture duration in minutes).
 */
export function parseOptionalNonNegativeInt(raw: unknown): {
  valid: boolean;
  value: number | null;
} {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return { valid: true, value: null };
  }
  const parsed = Number.parseInt(String(raw), 10);
  if (Number.isNaN(parsed) || parsed < 0) {
    return { valid: false, value: null };
  }
  return { valid: true, value: parsed };
}
