const IMAGE_MAX = 480_000;
const VIDEO_MAX = 900_000;

export type PreparedFile = {
  dataUrl: string;
  mime: string;
  kind: "image" | "video";
  name: string;
};

export async function prepareUpload(
  file: File,
  onProgress?: (ratio: number) => void,
): Promise<PreparedFile> {
  if (file.type.startsWith("image/")) {
    onProgress?.(0.2);
    const dataUrl = await compressImage(file, file.type === "image/png" ? 1200 : 1400);
    onProgress?.(1);
    if (dataUrl.length > IMAGE_MAX) {
      throw new Error("too-large");
    }
    return { dataUrl, mime: "image/jpeg", kind: "image", name: file.name };
  }
  if (file.type.startsWith("video/")) {
    if (file.size > VIDEO_MAX) throw new Error("too-large");
    const dataUrl = await readWithProgress(file, onProgress);
    if (!/^data:video\/(mp4|webm|quicktime);base64,/.test(dataUrl)) {
      throw new Error("bad-type");
    }
    return { dataUrl, mime: file.type, kind: "video", name: file.name };
  }
  throw new Error("bad-type");
}

async function compressImage(file: File, maxPx: number) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxPx / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("bad-type");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  let quality = 0.72;
  let url = canvas.toDataURL("image/jpeg", quality);
  while (url.length > IMAGE_MAX && quality > 0.45) {
    quality -= 0.08;
    url = canvas.toDataURL("image/jpeg", quality);
  }
  return url;
}

function readWithProgress(file: File, onProgress?: (ratio: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("bad-type"));
    reader.readAsDataURL(file);
  });
}
