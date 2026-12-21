// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The export window's preview of a plot (OPEN-189) or an image (OPEN-213): the bytes that are written, made by the same
// maker the export uses, shown as an image, with the final size. No canvas here and no import of main.ts, so it is tested with a
// fake maker under node --test.
import type { ExportPreview } from "forge-shell/app/export-files";
import { EXPORT_FORMATS } from "../engine/export";

/** The formats a plot previews and exports in. */
export type PlotPreviewFormat = "png" | "jpeg" | "svg";

/** Keeps the one object URL a preview shows: a new one revokes the one before, and `close` revokes the last. */
export class PreviewUrls {
  private current: string | null = null;
  /** An object URL of `bytes`, the previous one revoked. */
  next(bytes: Uint8Array, mime: string): string {
    this.close();
    this.current = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
    return this.current;
  }
  /** Revoke the URL shown, when the window closes. */
  close(): void {
    if (this.current) URL.revokeObjectURL(this.current);
    this.current = null;
  }
}

/** The keeper of the export window's preview URL. */
export const previewUrls = new PreviewUrls();

/** The sentence a preview that cannot be made says: the error's own sentence, or a plain one. */
function failure(error: unknown, what: "plot" | "image"): Error {
  const message = error instanceof Error ? error.message.trim() : "";
  return new Error(message || `The ${what} could not be drawn.`);
}

/**
 * The preview of a plot: `make`'s bytes (the export's own maker, so what is shown is what is written) as an image, the
 * figure's size in millimetres, its resolution for PNG and JPEG (an SVG has none), and whether it has no paper behind it. Throws one sentence on failure.
 */
export async function plotPreview(
  make: () => Promise<Uint8Array> | Uint8Array, format: PlotPreviewFormat, widthMm: number, heightMm: number, dpi: number, transparent = false, urls: PreviewUrls = previewUrls,
): Promise<ExportPreview> {
  let bytes: Uint8Array;
  try { bytes = await make(); } catch (error) { throw failure(error, "plot"); }
  const src = urls.next(bytes, EXPORT_FORMATS[format].mime);
  return { content: { kind: "image", src }, width: widthMm, height: heightMm, dpi: format === "svg" ? undefined : dpi, ...(transparent ? { transparent } : {}) };
}

/** The preview of an image: `make`'s bytes, and its size in pixels alone, as an image has no print size. Throws one sentence on failure. */
export async function imagePreview(
  make: () => Promise<Uint8Array> | Uint8Array, format: "png" | "jpeg", widthPx: number, heightPx: number, urls: PreviewUrls = previewUrls,
): Promise<ExportPreview> {
  let bytes: Uint8Array;
  try { bytes = await make(); } catch (error) { throw failure(error, "image"); }
  return { content: { kind: "image", src: urls.next(bytes, EXPORT_FORMATS[format].mime) }, px: { width: widthPx, height: heightPx } };
}
