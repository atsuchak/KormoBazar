export const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024;
const AVATAR_OUTPUT_PX = 256;
const PHOTO_MAX_PX = 1280;

/** Draws the picture on a canvas and gives it back as a JPEG data URL. */
function redraw(file: File, quality: number, draw: (img: HTMLImageElement, canvas: HTMLCanvasElement) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        draw(img, canvas);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image"));
    };
    img.src = objectUrl;
  });
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  return ctx;
}

/** Crops to a centered square and shrinks it before upload. */
export function compressAvatarImage(file: File): Promise<string> {
  return redraw(file, 0.85, (img, canvas) => {
    const side = Math.min(img.width, img.height);
    const sx = Math.floor((img.width - side) / 2);
    const sy = Math.floor((img.height - side) / 2);
    canvas.width = AVATAR_OUTPUT_PX;
    canvas.height = AVATAR_OUTPUT_PX;
    context(canvas).drawImage(img, sx, sy, side, side, 0, 0, AVATAR_OUTPUT_PX, AVATAR_OUTPUT_PX);
  });
}

/** The picture that the camera shows right now, as a JPEG data URL. */
export function frameToPhoto(video: HTMLVideoElement): string {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, PHOTO_MAX_PX / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  context(canvas).drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.75);
}

/** Shrinks a photo so that its longer side fits, without cropping. */
export function compressPhoto(file: File): Promise<string> {
  return redraw(file, 0.75, (img, canvas) => {
    const scale = Math.min(1, PHOTO_MAX_PX / Math.max(img.width, img.height));
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    context(canvas).drawImage(img, 0, 0, canvas.width, canvas.height);
  });
}
