import fs from "node:fs";
import path from "node:path";

import { resolveDatabasePath } from "@/lib/server/db";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const IMAGE_TYPES = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
} as const;

export type ImageExtension = keyof typeof IMAGE_TYPES;

const EXTENSION_PATTERN = /^[a-f0-9]{32}\.(?:jpg|jpeg|png|webp|gif|avif)$/;

export function getUploadsDirectory() {
  return path.join(path.dirname(resolveDatabasePath()), "uploads");
}

export function isManagedUploadName(name: string) {
  return EXTENSION_PATTERN.test(name);
}

export function uploadPath(name: string) {
  if (!isManagedUploadName(name)) {
    throw new Error("نام فایل نامعتبر است.");
  }

  return path.join(getUploadsDirectory(), name);
}

export function extensionFromMime(mime: string): ImageExtension | null {
  switch (mime.toLowerCase()) {
    case "image/jpeg":
    case "image/jpg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    case "image/avif":
      return "avif";
    default:
      return null;
  }
}

export function contentMatchesExtension(buffer: Buffer, extension: ImageExtension) {
  if (extension === "jpg" || extension === "jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (extension === "png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }

  if (extension === "webp") {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    );
  }

  if (extension === "gif") {
    const header = buffer.toString("ascii", 0, 6);
    return header === "GIF87a" || header === "GIF89a";
  }

  if (extension === "avif") {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 4, 8) === "ftyp" &&
      /^avi[fs]$/.test(buffer.toString("ascii", 8, 12))
    );
  }

  return false;
}

export function deleteUploadFile(filename: string | null | undefined) {
  if (!filename || !isManagedUploadName(filename)) {
    return;
  }

  try {
    fs.rmSync(path.join(getUploadsDirectory(), filename), { force: true });
  } catch {
    // Deleting an image should never break saving settings.
  }
}

export function uploadExists(filename: string) {
  if (!isManagedUploadName(filename)) {
    return false;
  }

  try {
    return fs.statSync(path.join(getUploadsDirectory(), filename)).isFile();
  } catch {
    return false;
  }
}
