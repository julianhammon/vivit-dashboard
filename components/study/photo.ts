// A photo of notes, made small enough to send: turned the right way up,
// shrunk to 1600 px on its long side and re-encoded as a JPEG, as base64. A
// phone photo is often 4 to 12 MB; this is usually 200 to 600 KB, which is
// still plenty for Claude to read a page of handwriting or print.

export type Photo = { base64: string; width: number; height: number };

/** The long side a photo is sent at. */
export const PHOTO_EDGE = 1600;

type Decoded = { source: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(file: Blob): Promise<Decoded> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
  } catch {
    // Some browsers decode more kinds of photo through an <img>, which also turns it the right way up.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
    } catch {
      URL.revokeObjectURL(url);
      throw new Error("That file could not be opened as a photo.");
    }
  }
}

function draw(image: Decoded, edge: number): HTMLCanvasElement {
  const scale = Math.min(1, edge / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot get photos ready to send.");
  // A photo with see-through parts (a PNG) would turn black as a JPEG.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image.source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function jpegBase64(canvas: HTMLCanvasElement, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error("Could not get the photo ready to send."));
        const reader = new FileReader();
        reader.onload = () => {
          const url = String(reader.result);
          resolve(url.slice(url.indexOf(",") + 1));
        };
        reader.onerror = () => reject(new Error("Could not get the photo ready to send."));
        reader.readAsDataURL(blob);
      },
      "image/jpeg",
      quality,
    );
  });
}

/**
 * A picked photo as a JPEG of at most 1600 px on its long side. A very
 * detailed page that is still over `maxBase64` gets a lower quality, then a
 * smaller size.
 */
export async function photoToJpeg(file: Blob, maxBase64: number): Promise<Photo> {
  const image = await decode(file);
  try {
    for (const [edge, quality] of [
      [PHOTO_EDGE, 0.85],
      [PHOTO_EDGE, 0.7],
      [1280, 0.7],
    ]) {
      const canvas = draw(image, edge);
      const base64 = await jpegBase64(canvas, quality);
      if (base64.length <= maxBase64) return { base64, width: canvas.width, height: canvas.height };
    }
    throw new Error("That photo is too large to send. Try a photo of half the page.");
  } finally {
    image.release();
  }
}
