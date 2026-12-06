"use client";

import { ChangeEvent, useState } from "react";
import styles from "./ThumbnailField.module.css";
import {
  THUMBNAIL_PRESETS,
  resolveLectureThumbnail,
  validateThumbnailInput,
} from "@/lib/thumbnail";

interface ThumbnailFieldProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  inheritedUrl?: string | null;
  inheritedLabel?: string;
  helperText?: string;
}

const MAX_WIDTH = 1280;
const MAX_HEIGHT = 720;
const MAX_DATA_URL_LENGTH = 700_000;

/**
 * Downscales an uploaded image file on a canvas into a compact WebP (or JPEG) data URL
 * so custom thumbnails preserve transparency and stay lightweight without external storage.
 */
function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const scale = Math.min(1, MAX_WIDTH / img.width, MAX_HEIGHT / img.height);
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported in this browser."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL("image/webp", 0.85);
        if (!dataUrl.startsWith("data:image/webp")) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        }
        if (dataUrl.length > MAX_DATA_URL_LENGTH) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.68);
        }
        if (dataUrl.length > MAX_DATA_URL_LENGTH * 2) {
          reject(new Error("Image is too large even after compression. Please choose a smaller image."));
          return;
        }

        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function ThumbnailField({
  label = "Thumbnail (Optional)",
  value,
  onChange,
  inheritedUrl,
  inheritedLabel = "Use Default",
  helperText,
}: ThumbnailFieldProps) {
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const trimmed = value.trim();
  const validation = validateThumbnailInput(trimmed);
  const previewUrl = resolveLectureThumbnail(
    validation.valid ? validation.normalized : null,
    inheritedUrl
  );
  const matchedPreset = THUMBNAIL_PRESETS.find((p) => p.url === trimmed);

  const statusText = trimmed
    ? matchedPreset
      ? matchedPreset.label
      : trimmed.startsWith("data:image/")
      ? "Uploaded Custom Image"
      : validation.valid
      ? "Custom URL / Path"
      : "Invalid URL"
    : inheritedUrl
    ? "Inherited from Batch"
    : "Portal Default";

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setUploadError("Please select an image file (JPG, PNG, or WebP).");
      return;
    }

    setUploadError(null);
    setProcessing(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      onChange(dataUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to process image."
      );
    } finally {
      setProcessing(false);
    }
  };

  const validationError = uploadError || (!validation.valid ? validation.error : null);

  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <div className={styles.wrapper}>
        <div className={styles.previewRow}>
          <div
            className={styles.previewBox}
            style={{ backgroundImage: `url("${previewUrl}")` }}
            aria-label="Thumbnail preview"
          />
          <div className={styles.previewMeta}>
            <span className={styles.statusTag}>{statusText}</span>
            <div className={styles.presets}>
              <button
                type="button"
                className={`${styles.presetBtn} ${!trimmed ? styles.presetActive : ""}`}
                onClick={() => {
                  setUploadError(null);
                  onChange("");
                }}
              >
                {inheritedLabel}
              </button>
              {THUMBNAIL_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`${styles.presetBtn} ${
                    trimmed === preset.url ? styles.presetActive : ""
                  }`}
                  onClick={() => {
                    setUploadError(null);
                    onChange(preset.url);
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={styles.inputRow}>
          <input
            type="text"
            className="form-input"
            value={value.startsWith("data:image/") ? "" : value}
            onChange={(e) => {
              setUploadError(null);
              onChange(e.target.value);
            }}
            placeholder={
              value.startsWith("data:image/")
                ? "Custom image uploaded (or paste URL to replace)"
                : "/images/genai-thumbnail.jpg or https://..."
            }
          />
          <label className={styles.uploadBtn}>
            {processing ? "Processing..." : "Upload Image"}
            <input
              type="file"
              accept="image/*"
              className={styles.hiddenInput}
              onChange={handleFileChange}
              disabled={processing}
            />
          </label>
        </div>

        {validationError && <p className={styles.error}>{validationError}</p>}
        {helperText && <p className={styles.hint}>{helperText}</p>}
      </div>
    </div>
  );
}
