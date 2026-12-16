import { randomUUID } from "node:crypto";
import { ValidationError } from "./errors";

const IMAGES = new Set(["jpg", "jpeg", "png", "webp", "heic"]);
const DOCUMENTS = new Set([...IMAGES, "pdf"]);

/**
 * Takes the file extension from a client-supplied file name, but only if it is an allowed type.
 * A name with no extension counts as a JPG (camera photos). Anything else (.html, .svg, .exe) is refused.
 */
export function safeExtension(fileName: string, allowPdf = false): string {
  const dot = fileName.lastIndexOf(".");
  const ext = dot < 0 ? "" : fileName.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!ext) return "jpg";
  if (!(allowPdf ? DOCUMENTS : IMAGES).has(ext))
    throw new ValidationError(
      allowPdf
        ? "Upload a JPG, PNG, WEBP, HEIC or PDF file."
        : "Upload a JPG, PNG, WEBP or HEIC photo.",
    );
  return ext;
}

/** `<userId>/<prefix><random>.<ext>`: the folder is the owner, the name can't be guessed. */
export function uploadPath(userId: string, ext: string, prefix = ""): string {
  return `${userId}/${prefix}${randomUUID()}.${ext}`;
}
