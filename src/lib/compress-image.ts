/**
 * Shrinks a photo in the browser before upload.
 *
 * Phone cameras produce 4-12MB images; Claude downsamples anything over about
 * 1568px on its long edge anyway, so sending the full thing costs the reader
 * upload time and gains nothing.
 *
 * PDFs are passed through untouched - they are already compressed, and
 * re-encoding one in a canvas would lose the text layer that makes extraction
 * reliable.
 */

export class ImageDecodeError extends Error {
  constructor() {
    super("The browser could not decode this image.");
    this.name = "ImageDecodeError";
  }
}

const MAX_EDGE = 1568;
const JPEG_QUALITY = 0.82;

export async function compressImage(
  file: File,
  {maxEdge = MAX_EDGE, quality = JPEG_QUALITY} = {},
): Promise<File> {
  if (file.type === "application/pdf") return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    // Covers formats the browser can't read, most often HEIC off a phone.
    throw new ImageDecodeError();
  }

  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return file;
  }

  // Letters are dark text on white; a white backdrop keeps any transparency
  // from rendering as black once flattened into JPEG.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", quality);
  });

  // If re-encoding didn't actually help, keep the original.
  if (!blob || blob.size >= file.size) return file;

  return new File([blob], replaceExtension(file.name, "jpg"), {
    type: "image/jpeg",
    lastModified: Date.now(),
  });
}

function replaceExtension(name: string, extension: string): string {
  const base = name.replace(/\.[^.]+$/, "");
  return `${base || "letter"}.${extension}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
